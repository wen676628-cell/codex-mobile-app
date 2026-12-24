import { useCallback, useEffect, useRef } from "react";
import { AppState, type AppStateStatus } from "react-native";
import {
  buildCodexWsUrl,
  createStreamMappingState,
  mapCodexStreamMessage,
  type CodexWsMessage,
  type StreamMappingState,
} from "../api/codexRemoteCore";
import { useConnectionStore } from "../stores/useConnectionStore";
import type { StreamEvent } from "./useEventStream";

const INITIAL_RECONNECT_MS = 1000;
const MAX_RECONNECT_MS = 30000;
const HEARTBEAT_MS = 25000;
const STALE_AFTER_MS = 70000;
const UNREACHABLE_AFTER_FAILURES = 3;

export function useCodexEventStream(
  sessionId: string | null,
  onEvent: (event: StreamEvent) => void,
  enabled: boolean,
) {
  const { serverUrl, authToken, isConnected } = useConnectionStore();
  const socketRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const delayRef = useRef(INITIAL_RECONNECT_MS);
  const cursorRef = useRef(0);
  const stateRef = useRef<StreamMappingState>(createStreamMappingState());
  const onEventRef = useRef(onEvent);
  const sessionIdRef = useRef(sessionId);
  const activeRef = useRef(true);
  const connectRef = useRef<() => void>(() => {});
  const lastMessageAtRef = useRef(0);
  const failCountRef = useRef(0);
  onEventRef.current = onEvent;
  sessionIdRef.current = sessionId;

  const scheduleReconnect = useCallback(() => {
    if (!activeRef.current || !enabled || !isConnected) return;
    if (reconnectRef.current) return;
    const delay = Math.min(MAX_RECONNECT_MS, delayRef.current);
    delayRef.current = Math.min(MAX_RECONNECT_MS, delay * 2);
    reconnectRef.current = setTimeout(() => {
      reconnectRef.current = null;
      void useConnectionStore
        .getState()
        .ensureReachableRoute()
        .catch(() => null)
        .finally(() => {
          connectRef.current();
        });
    }, delay);
  }, [enabled, isConnected]);

  const emitMapped = useCallback((message: CodexWsMessage) => {
    const mapped = mapCodexStreamMessage(
      message,
      sessionIdRef.current,
      stateRef.current,
    );
    if (mapped) onEventRef.current(mapped as StreamEvent);
  }, []);

  const connect = useCallback(() => {
    const live = useConnectionStore.getState();
    if (!enabled || !live.serverUrl || !live.authToken || !live.isConnected) return;
    if (!activeRef.current) return;
    if (socketRef.current) return;
    let socket: WebSocket;
    try {
      socket = new WebSocket(
        buildCodexWsUrl(live.serverUrl, live.authToken, cursorRef.current),
      );
    } catch {
      scheduleReconnect();
      return;
    }
    socketRef.current = socket;
    socket.onopen = () => {
      delayRef.current = INITIAL_RECONNECT_MS;
      failCountRef.current = 0;
      lastMessageAtRef.current = Date.now();
      useConnectionStore.getState().markServerReachable(true);
    };
    socket.onmessage = (raw) => {
      try {
        const message = JSON.parse(String(raw.data)) as CodexWsMessage;
        lastMessageAtRef.current = Date.now();
        failCountRef.current = 0;
        if (message.type === "hello") {
          // Do not advance the cursor from hello.seq: the server replays events
          // up to that seq next, and a drop mid-replay must not skip them.
          if (Array.isArray(message.approvals)) {
            for (const approval of message.approvals) {
              emitMapped({
                type: "event",
                event: { type: "approval.requested", approval },
              });
            }
          }
        } else if (message.type === "ready") {
          if (typeof message.seq === "number") {
            cursorRef.current = Math.max(cursorRef.current, message.seq);
          }
        } else if (message.type === "event" && typeof message.seq === "number") {
          cursorRef.current = Math.max(cursorRef.current, message.seq);
        }
        emitMapped(message);
      } catch {
        // Ignore malformed bridge frames; the socket stays usable.
      }
    };
    socket.onerror = () => {
      // onclose handles reconnect.
    };
    socket.onclose = () => {
      if (socketRef.current === socket) socketRef.current = null;
      if (!activeRef.current) return;
      failCountRef.current += 1;
      if (failCountRef.current >= UNREACHABLE_AFTER_FAILURES) {
        useConnectionStore.getState().markServerReachable(false);
      }
      scheduleReconnect();
    };
  }, [enabled, scheduleReconnect, emitMapped]);
  connectRef.current = connect;

  useEffect(() => {
    activeRef.current = true;
    connectRef.current();
    return () => {
      activeRef.current = false;
      if (reconnectRef.current) {
        clearTimeout(reconnectRef.current);
        reconnectRef.current = null;
      }
      const socket = socketRef.current;
      socketRef.current = null;
      if (socket) {
        socket.onclose = null;
        socket.close();
      }
    };
  }, [enabled, serverUrl, authToken, isConnected]);

  // Heartbeat: detect half-open sockets, and reconnect when returning to the app.
  useEffect(() => {
    if (!enabled) return;
    const heartbeat = setInterval(() => {
      const socket = socketRef.current;
      if (!socket) return;
      if (Date.now() - lastMessageAtRef.current > STALE_AFTER_MS) {
        // No pong or event for a while: drop the socket so onclose reconnects.
        try {
          socket.close();
        } catch {
          // Ignore; onclose still fires.
        }
        return;
      }
      try {
        socket.send(JSON.stringify({ type: "ping" }));
      } catch {
        // Ignore; onclose handles reconnect.
      }
    }, HEARTBEAT_MS);
    const onAppState = (next: AppStateStatus) => {
      if (next === "active" && !socketRef.current) {
        delayRef.current = INITIAL_RECONNECT_MS;
        connectRef.current();
      }
    };
    const subscription = AppState.addEventListener("change", onAppState);
    return () => {
      clearInterval(heartbeat);
      subscription.remove();
    };
  }, [enabled]);
}
