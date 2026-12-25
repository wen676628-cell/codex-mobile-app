import type BottomSheet from "@gorhom/bottom-sheet";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
	gitApi,
	type Session,
	sessionsApi,
	setCodexActiveSessionId,
} from "../../src/api";
import type { ContextUsage } from "../../src/components/chat";
import { Header } from "../../src/components/layout/Header";
import { SessionSheet } from "../../src/components/session";
import type { SessionCacheInfo } from "../../src/components/session/SessionListItem";
import {
	ContextUsageContext,
	SessionSheetContext,
} from "../../src/contexts/tabs-context";
import { useEdgeSwipe } from "../../src/hooks/useEdgeSwipe";
import type { CachedSession } from "../../src/lib/offlineCache";
import {
	fetchSessionsWithCache,
	getSessionCacheInfo,
	initializeSessionSync,
} from "../../src/lib/sessionSync";
import { useConnectionStore } from "../../src/stores/useConnectionStore";
import { useTheme } from "../../src/theme";
import ChatScreen from "./chat";
import DiffScreen from "./diff";
import FilesScreen from "./files";
import GitScreen from "./git";
import TerminalScreen from "./terminal";

type MainTab = "chat" | "diff" | "files" | "terminal" | "git";

export default function TabsLayout() {
	const { colors } = useTheme();
	const { isConnected, directory, mode, setDirectory, serverReachable } = useConnectionStore();
	const [activeTab, setActiveTab] = useState<MainTab>("chat");
	const [contextUsage, setContextUsage] = useState<ContextUsage | null>(null);
	const [diffFileCount, setDiffFileCount] = useState(0);

	// Session management state (shared across all tabs)
	const [sessions, setSessions] = useState<Session[]>([]);
	const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
	const [isLoadingSessions, setIsLoadingSessions] = useState(false);
	const [isGitRepo, setIsGitRepo] = useState(false);
	const [streamingSessionIds, setStreamingSessionIds] = useState<Set<string>>(
		new Set(),
	);
	const [sessionCacheInfo, setSessionCacheInfo] = useState<
		Map<string, SessionCacheInfo>
	>(new Map());
	const [sessionsError, setSessionsError] = useState<string | null>(null);

	const sheetRef = useRef<BottomSheet>(null);

	useEffect(() => {
		initializeSessionSync().catch(console.error);
	}, []);

	// Redirect to directory selection if connected but no directory set.
	// In Codex mode the bridge always exposes a workspace (defaults to its cwd),
	// so a null directory there means the bridge is not reachable yet; stay on
	// the chat screen (it shows the offline state) instead of bouncing back to
	// the pairing form.
	useEffect(() => {
		if (isConnected && !directory && mode !== "codex") {
			router.replace("/onboarding/directory");
		}
	}, [isConnected, directory, mode]);

	// Callbacks for chat screen to sync streaming state
	// Use refs that get updated each render to avoid stale closures
	const updateStreamingSessionsRef = useRef<(ids: Set<string>) => void>(
		() => {},
	);
	updateStreamingSessionsRef.current = (ids) => setStreamingSessionIds(ids);

	const setCurrentSessionIdRef = useRef<(id: string | null) => void>(() => {});
	setCurrentSessionIdRef.current = (id) => setCurrentSessionId(id);

	// Fetch git status to show file count indicator on git tab
	useEffect(() => {
		if (mode === "codex") {
			setCodexActiveSessionId(currentSessionId ?? null);
			if (!isConnected || !directory || !currentSessionId) {
				setDiffFileCount(0);
				setIsGitRepo(false);
				return;
			}
			const fetchCodexDiff = async () => {
				try {
					const status = await gitApi.getStatus();
					setDiffFileCount(status?.files?.length ?? 0);
					setIsGitRepo(Boolean(status?.current && status.current !== "HEAD"));
				} catch {
					setDiffFileCount(0);
					setIsGitRepo(false);
				}
			};
			fetchCodexDiff();
			const interval = setInterval(fetchCodexDiff, 10000);
			return () => clearInterval(interval);
		}
		if (!isConnected || !directory) {
			setDiffFileCount(0);
			setIsGitRepo(false);
			return;
		}

		const fetchGitStatus = async () => {
			try {
				const status = await gitApi.getStatus();
				setDiffFileCount(status?.files?.length ?? 0);
				setIsGitRepo(Boolean(status?.current));
			} catch {
				setDiffFileCount(0);
				setIsGitRepo(false);
			}
		};

		fetchGitStatus();
		// Poll for changes every 10 seconds
		const interval = setInterval(fetchGitStatus, 10000);
		return () => clearInterval(interval);
	}, [isConnected, directory, mode, currentSessionId]);

	const fetchSessions = useCallback(async () => {
		setIsLoadingSessions(true);
		try {
			if (mode === "codex") {
				await useConnectionStore.getState().refreshRoutesFromBridge();
			}
			const { sessions: data } = await fetchSessionsWithCache();
			setSessions(data);
			setSessionsError(null);

			const cacheInfoMap = new Map<string, SessionCacheInfo>();
			for (const session of data) {
				const cachedSession = session as CachedSession;
				if (cachedSession.isFullCache !== undefined) {
					cacheInfoMap.set(session.id, getSessionCacheInfo(cachedSession));
				}
			}
			setSessionCacheInfo(cacheInfoMap);
		} catch (error) {
			console.error("Failed to fetch sessions:", error);
			setSessionsError(
				error instanceof Error && error.message
					? error.message
					: "请检查网络或隧道后重试",
			);
		} finally {
			setIsLoadingSessions(false);
		}
	}, [mode]);

	// Load sessions on connect
	useEffect(() => {
		if (isConnected) {
			fetchSessions();
		}
	}, [isConnected, fetchSessions]);

	const openSessionSheet = useCallback(() => {
		fetchSessions();
		sheetRef.current?.expand();
	}, [fetchSessions]);

	// Edge swipe to open session sheet
	useEdgeSwipe({
		enabled: true,
		onSwipe: openSessionSheet,
	});

	const selectSession = useCallback((session: Session) => {
		console.log("[TabsLayout] selectSession called, session:", session.id);
		setCurrentSessionIdRef.current(session.id);
		sheetRef.current?.close();
		// Navigate to chat tab when selecting a session
		setActiveTab("chat");
		console.log("[TabsLayout] selectSession completed");
		// ChatScreen will handle loading messages via its own effect
	}, []);

	const createNewSession = useCallback(
		(newDirectory?: string | null) => {
			if (mode === "codex" && newDirectory) {
				void setDirectory(newDirectory);
			}
			setCurrentSessionIdRef.current(null);
			sheetRef.current?.close();
		},
		[mode, setDirectory],
	);

	const renameSession = useCallback(
		async (targetSessionId: string, title: string) => {
			try {
				await sessionsApi.updateTitle(targetSessionId, title);
				setSessions((prev) =>
					prev.map((s) => (s.id === targetSessionId ? { ...s, title } : s)),
				);
			} catch (error) {
				console.error("Failed to rename session:", error);
			}
		},
		[],
	);

	const shareSession = useCallback(
		async (targetSessionId: string): Promise<Session | null> => {
			try {
				const updated = await sessionsApi.share(targetSessionId);
				setSessions((prev) =>
					prev.map((s) => (s.id === targetSessionId ? updated : s)),
				);
				return updated;
			} catch (error) {
				console.error("Failed to share session:", error);
				return null;
			}
		},
		[],
	);

	const unshareSession = useCallback(
		async (targetSessionId: string): Promise<boolean> => {
			try {
				const updated = await sessionsApi.unshare(targetSessionId);
				setSessions((prev) =>
					prev.map((s) => (s.id === targetSessionId ? updated : s)),
				);
				return true;
			} catch (error) {
				console.error("Failed to unshare session:", error);
				return false;
			}
		},
		[],
	);

	const deleteSession = useCallback(
		async (targetSessionId: string): Promise<boolean> => {
			try {
				await sessionsApi.delete(targetSessionId);
				setSessions((prev) => prev.filter((s) => s.id !== targetSessionId));

				// If we deleted the current session, clear it
				if (targetSessionId === currentSessionId) {
					setCurrentSessionIdRef.current(null);
				}
				return true;
			} catch (error) {
				console.error("Failed to delete session:", error);
				return false;
			}
		},
		[currentSessionId],
	);

	const handleChangeDirectory = useCallback(() => {
		router.push(
			mode === "codex" ? "/onboarding/workspace" : "/onboarding/directory",
		);
	}, [mode]);

	// TODO: Implement worktree manager and multi-run launcher for mobile
	// const handleOpenWorktreeManager = useCallback(() => {}, []);
	// const handleOpenMultiRunLauncher = useCallback(() => {}, []);

	const handleMenuPress = useCallback(() => {
		openSessionSheet();
	}, [openSessionSheet]);

	const handleSettingsPress = useCallback(() => {
		router.push("/settings");
	}, []);

	const handleTabChange = useCallback((tab: MainTab) => {
		setActiveTab(tab);
	}, []);

	const contextUsageValue = useMemo(
		() => ({
			contextUsage,
			setContextUsage,
		}),
		[contextUsage],
	);

	const sessionSheetValue = useMemo(
		() => ({
			sessions,
			currentSessionId,
			isLoadingSessions,
			isGitRepo,
			streamingSessionIds,
			openSessionSheet,
			selectSession,
			createNewSession,
			renameSession,
			shareSession,
			unshareSession,
			deleteSession,
			changeDirectory: handleChangeDirectory,
			// Internal refs for ChatScreen to sync state
			_updateStreamingSessions: updateStreamingSessionsRef.current,
			_setCurrentSessionId: setCurrentSessionIdRef.current,
			_refreshSessions: fetchSessions,
		}),
		[
			sessions,
			currentSessionId,
			isLoadingSessions,
			isGitRepo,
			streamingSessionIds,
			openSessionSheet,
			selectSession,
			createNewSession,
			renameSession,
			shareSession,
			unshareSession,
			deleteSession,
			handleChangeDirectory,
			fetchSessions,
		],
	);

	const renderContent = () => {
		switch (activeTab) {
			case "chat":
				return <ChatScreen />;
			case "git":
				return <GitScreen />;
			case "diff":
				return <DiffScreen />;
			case "files":
				return <FilesScreen />;
			case "terminal":
				return <TerminalScreen />;
			default:
				return <ChatScreen />;
		}
	};

	return (
		<SessionSheetContext.Provider value={sessionSheetValue}>
			<ContextUsageContext.Provider value={contextUsageValue}>
				<View
					style={[styles.container, { backgroundColor: colors.background }]}
				>
					<Header
						activeTab={activeTab}
						onTabChange={handleTabChange}
						visibleTabs={
							mode === "codex"
								? ["chat", "diff", "files"]
								: ["chat", "diff", "terminal", "git"]
						}
						onMenuPress={handleMenuPress}
						onSettingsPress={handleSettingsPress}
						onSessionsPress={openSessionSheet}
						contextUsage={contextUsage}
						diffFileCount={diffFileCount}
						sessionTitle={
							activeTab === "chat"
								? sessions.find((item) => item.id === currentSessionId)?.title?.trim() ||
									(currentSessionId ? "未命名会话" : "新会话")
								: undefined
						}
						sessionWorking={Boolean(
							currentSessionId &&
								(streamingSessionIds.has(currentSessionId) ||
									(() => {
										const status = sessions.find(
											(item) => item.id === currentSessionId,
										)?.status;
										return status === "running" || status === "waiting_approval";
									})()),
						)}
						sessionOnline={isConnected && serverReachable}
					/>
					<View style={styles.content}>{renderContent()}</View>

					<SessionSheet
						ref={sheetRef}
						sessions={sessions}
						currentSessionId={currentSessionId}
						currentDirectory={directory}
						isLoading={isLoadingSessions}
						isGitRepo={isGitRepo}
						streamingSessionIds={streamingSessionIds}
						sessionCacheInfo={sessionCacheInfo}
						onSelectSession={selectSession}
						onNewSession={createNewSession}
						onRenameSession={renameSession}
						onShareSession={shareSession}
						onUnshareSession={unshareSession}
						onDeleteSession={deleteSession}
						onChangeDirectory={handleChangeDirectory}
						onRefresh={fetchSessions}
						isRefreshing={isLoadingSessions}
						sessionsError={sessionsError}
						onRetrySessions={fetchSessions}
						supportsSessionManagement={mode !== "codex"}
						supportsPerDirectoryCreate={mode === "codex"}
					/>
				</View>
			</ContextUsageContext.Provider>
		</SessionSheetContext.Provider>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
	},
	content: {
		flex: 1,
	},
	placeholder: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
	},
});
