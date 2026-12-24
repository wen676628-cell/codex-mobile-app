import { useCallback, useEffect, useRef } from "react";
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
    };
    socket.onmessage = (raw) => {
      try {
        const message = JSON.parse(String(raw.data)) as CodexWsMessage;
        if (message.type === "hello" && typeof message.seq === "number") {
          cursorRef.current = Math.max(cursorRef.current, message.seq);
        }
        if (message.type === "event" && typeof message.seq === "number") {
          cursorRef.current = Math.max(cursorRef.current, message.seq);
        }
        const mapped = mapCodexStreamMessage(
          message,
          sessionIdRef.current,
          stateRef.current,
        );
        if (mapped) {
          onEventRef.current(mapped as StreamEvent);
        }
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
      scheduleReconnect();
    };
  }, [enabled, scheduleReconnect]);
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
}

