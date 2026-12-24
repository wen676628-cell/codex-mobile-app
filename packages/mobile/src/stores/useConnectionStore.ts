import * as SecureStore from "expo-secure-store";
import { create } from "zustand";

const STORAGE_KEYS = {
	SERVER_URL: "openchamber_server_url",
	AUTH_TOKEN: "openchamber_auth_token",
	DIRECTORY: "openchamber_directory",
	PINNED_DIRECTORIES: "openchamber_pinned_directories",
	MODE: "codex_remote_mode",
	ROUTE_URLS: "codex_remote_route_urls",
	BACKEND: "codex_remote_backend",
} as const;

export type ConnectionMode = "opencode" | "codex";
export type AgentBackend = "codex" | "claude";

interface ConnectionState {
	serverUrl: string | null;
	authToken: string | null;
	routeUrls: string[];
	mode: ConnectionMode;
	directory: string | null;
	homeDirectory: string | null;
	pinnedDirectories: string[];
	isConnected: boolean;
	isInitialized: boolean;
	/** Whether the Bridge actually answered recently (not just "we have a token"). */
	serverReachable: boolean;
	/** Agent runtime behind the bridge: Codex or Claude Code. */
	backend: AgentBackend;
}

interface ConnectionActions {
	initialize: () => Promise<void>;
	setConnection: (
		serverUrl: string,
		authToken: string,
		mode?: ConnectionMode,
		routeUrls?: string[],
	) => Promise<void>;
	refreshRoutesFromBridge: () => Promise<void>;
	ensureReachableRoute: () => Promise<string | null>;
	markServerReachable: (reachable: boolean) => void;
	setBackend: (backend: AgentBackend) => Promise<void>;
	setDirectory: (directory: string) => Promise<void>;
	syncServerDirectory: () => Promise<void>;
	loadPinnedDirectories: () => Promise<void>;
	togglePinnedDirectory: (path: string) => Promise<void>;
	disconnect: () => Promise<void>;
}

type ConnectionStore = ConnectionState & ConnectionActions;

export const useConnectionStore = create<ConnectionStore>((set, get) => ({
	serverUrl: null,
	authToken: null,
	routeUrls: [],
	mode: "opencode",
	directory: null,
	homeDirectory: null,
	pinnedDirectories: [],
	isConnected: false,
	isInitialized: false,
	serverReachable: true,
	backend: "codex",

	initialize: async () => {
		try {
			const [serverUrl, authToken, directory, pinnedDirectoriesRaw, storedMode, routeUrlsRaw, storedBackend] = await Promise.all([
				SecureStore.getItemAsync(STORAGE_KEYS.SERVER_URL),
				SecureStore.getItemAsync(STORAGE_KEYS.AUTH_TOKEN),
				SecureStore.getItemAsync(STORAGE_KEYS.DIRECTORY),
				SecureStore.getItemAsync(STORAGE_KEYS.PINNED_DIRECTORIES),
				SecureStore.getItemAsync(STORAGE_KEYS.MODE),
				SecureStore.getItemAsync(STORAGE_KEYS.ROUTE_URLS),
				SecureStore.getItemAsync(STORAGE_KEYS.BACKEND),
			]);

			let pinnedDirectories: string[] = [];
			if (pinnedDirectoriesRaw) {
				try {
					pinnedDirectories = JSON.parse(pinnedDirectoriesRaw);
				} catch {
					pinnedDirectories = [];
				}
			}

			const mode: ConnectionMode = storedMode === "codex" ? "codex" : "opencode";
			let routeUrls: string[] = [];
			if (routeUrlsRaw) {
				try {
					const parsed = JSON.parse(routeUrlsRaw);
					if (Array.isArray(parsed)) {
						routeUrls = parsed.filter((item): item is string => typeof item === "string");
					}
				} catch {
					routeUrls = [];
				}
			}

			set({
				serverUrl,
				authToken,
				routeUrls,
				mode,
				directory,
				pinnedDirectories,
				backend: storedBackend === "claude" ? "claude" : "codex",
				isConnected: Boolean(serverUrl && authToken),
				isInitialized: true,
			});
			if (mode === "codex" && serverUrl && authToken) {
				// Do not block startup on the network: the chat screen shows
				// "offline" until the first probe/WS frame succeeds.
				void (async () => {
					await get().refreshRoutesFromBridge();
					await get().syncServerDirectory();
				})();
			}
		} catch {
			set({ isInitialized: true, isConnected: false });
		}
	},

	setConnection: async (
		serverUrl: string,
		authToken: string,
		mode: ConnectionMode = "opencode",
		routeUrls: string[] = [],
	) => {
		const previous = get();
		const normalizedRouteUrls = Array.from(
			new Set([serverUrl, ...routeUrls].filter(Boolean)),
		);
		await Promise.all([
			SecureStore.setItemAsync(STORAGE_KEYS.SERVER_URL, serverUrl),
			SecureStore.setItemAsync(STORAGE_KEYS.AUTH_TOKEN, authToken),
			SecureStore.setItemAsync(STORAGE_KEYS.MODE, mode),
			SecureStore.setItemAsync(
				STORAGE_KEYS.ROUTE_URLS,
				JSON.stringify(normalizedRouteUrls),
			),
		]);

		set({
			serverUrl,
			authToken,
			routeUrls: normalizedRouteUrls,
			mode,
			isConnected: true,
			...(previous.mode !== mode ? { directory: null } : {}),
		});

		// After connecting, sync the server's working directory
		const state = get();
		if (mode === "codex") {
			await state.refreshRoutesFromBridge();
		}
		if (mode === "codex" || !state.directory) {
			await state.syncServerDirectory();
		}
	},

	refreshRoutesFromBridge: async () => {
		const { serverUrl, authToken, routeUrls } = get();
		if (!serverUrl || !authToken) return;
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), 4000);
		try {
			const response = await fetch(`${serverUrl.replace(/\/+$/, "")}/api/info`, {
				headers: {
					Authorization: `Bearer ${authToken}`,
					Accept: "application/json",
				},
				signal: controller.signal,
			});
			if (!response.ok) {
				if (response.status === 401 || response.status === 403) {
					set({ serverReachable: false });
				}
				return;
			}
			set({ serverReachable: true });
			const data = await response.json();
			const reported = Array.isArray(data?.urls)
				? data.urls.filter((item: unknown): item is string => typeof item === "string")
				: [];
			const next = Array.from(
				new Set([serverUrl, ...routeUrls, ...reported].filter(Boolean)),
			);
			if (next.length === routeUrls.length && next.every((value) => routeUrls.includes(value))) {
				return;
			}
			await SecureStore.setItemAsync(STORAGE_KEYS.ROUTE_URLS, JSON.stringify(next));
			set({ routeUrls: next });
		} catch {
			// Keep the last known routes when the bridge is temporarily unreachable.
			set({ serverReachable: false });
		} finally {
			clearTimeout(timer);
		}
	},

	markServerReachable: (reachable: boolean) => {
		if (get().serverReachable !== reachable) set({ serverReachable: reachable });
	},

	setBackend: async (backend: AgentBackend) => {
		if (get().backend !== backend) set({ backend });
		try {
			await SecureStore.setItemAsync(STORAGE_KEYS.BACKEND, backend);
		} catch {
			// Persisting the label is best-effort.
		}
	},

	ensureReachableRoute: async () => {
		const { serverUrl, authToken, routeUrls } = get();
		if (!serverUrl || !authToken) return null;
		const candidates = Array.from(new Set([serverUrl, ...routeUrls]));
		for (const candidate of candidates) {
			const controller = new AbortController();
			const timer = setTimeout(
				() => controller.abort(),
				candidate === serverUrl ? 1500 : 4000,
			);
			try {
				const response = await fetch(
					`${candidate.replace(/\/+$/, "")}/v1/info`,
					{
						headers: {
							Authorization: `Bearer ${authToken}`,
							Accept: "application/json",
						},
						signal: controller.signal,
					},
				);
				if (!response.ok) continue;
				if (candidate !== serverUrl) {
					await SecureStore.setItemAsync(STORAGE_KEYS.SERVER_URL, candidate);
					set({ serverUrl: candidate });
				}
				set({ serverReachable: true });
				return candidate;
			} catch {
				// Try the next route.
			} finally {
				clearTimeout(timer);
			}
		}
		set({ serverReachable: false });
		return null;
	},

	setDirectory: async (directory: string) => {
		await SecureStore.setItemAsync(STORAGE_KEYS.DIRECTORY, directory);
		set({ directory });
	},

	/**
	 * Sync the directory from the server's current working directory.
	 * This is called when no local directory is set to initialize with
	 * the directory where the server is running.
	 */
	syncServerDirectory: async () => {
		const { serverUrl, authToken, mode, directory } = get();
		if (!serverUrl || !authToken) return;

		if (mode === "codex") {
			const controller = new AbortController();
			const timer = setTimeout(() => controller.abort(), 6000);
			try {
				const response = await fetch(`${serverUrl.replace(/\/+$/, "")}/v1/workspaces`, {
					headers: {
						Authorization: `Bearer ${authToken}`,
						Accept: "application/json",
					},
					signal: controller.signal,
				});
				if (response.ok) {
					const workspaces = await response.json();
					const list = Array.isArray(workspaces) ? workspaces : [];
					const selected =
						list.find((workspace) => workspace?.path === directory) ?? list[0];
					if (selected?.path) {
						await SecureStore.setItemAsync(STORAGE_KEYS.DIRECTORY, selected.path);
						set({
							directory: selected.path,
							homeDirectory: selected.path,
						});
					}
				}
			} catch (error) {
				console.warn("Failed to sync Codex workspace:", error);
			} finally {
				clearTimeout(timer);
			}
			return;
		}

		try {
			const response = await fetch(`${serverUrl}/api/fs/cwd`, {
				headers: {
					Authorization: `Bearer ${authToken}`,
				},
			});

			if (response.ok) {
				const data = await response.json();
				if (data.cwd) {
					await SecureStore.setItemAsync(STORAGE_KEYS.DIRECTORY, data.cwd);
					set({
						directory: data.cwd,
						homeDirectory: data.home || null,
					});
				}
			}
		} catch (error) {
			console.warn("Failed to sync server directory:", error);
		}
	},

	loadPinnedDirectories: async () => {
		const { serverUrl, authToken, mode } = get();
		if (!serverUrl || !authToken || mode === "codex") return;

		try {
			// Try to fetch from server
			const response = await fetch(`${serverUrl}/api/config/settings`, {
				headers: {
					Authorization: `Bearer ${authToken}`,
					Accept: "application/json",
				},
			});

			if (response.ok) {
				const data = await response.json();
				const pinnedDirectories = Array.isArray(data?.pinnedDirectories)
					? data.pinnedDirectories
					: [];

				// Cache locally
				await SecureStore.setItemAsync(
					STORAGE_KEYS.PINNED_DIRECTORIES,
					JSON.stringify(pinnedDirectories)
				);

				set({ pinnedDirectories });
			}
		} catch (error) {
			console.warn("Failed to load pinned directories:", error);
			// Fall back to cached data (already loaded in initialize)
		}
	},

	togglePinnedDirectory: async (path: string) => {
		const { serverUrl, authToken, pinnedDirectories, mode } = get();
		if (!serverUrl || !authToken || mode === "codex") return;

		// Toggle the path in the array
		const isPinned = pinnedDirectories.includes(path);
		const newPinnedDirectories = isPinned
			? pinnedDirectories.filter((p) => p !== path)
			: [...pinnedDirectories, path];

		// Optimistically update local state
		set({ pinnedDirectories: newPinnedDirectories });

		// Cache locally
		await SecureStore.setItemAsync(
			STORAGE_KEYS.PINNED_DIRECTORIES,
			JSON.stringify(newPinnedDirectories)
		);

		// Sync to server
		try {
			await fetch(`${serverUrl}/api/config/settings`, {
				method: "PUT",
				headers: {
					Authorization: `Bearer ${authToken}`,
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					pinnedDirectories: newPinnedDirectories,
				}),
			});
		} catch (error) {
			console.warn("Failed to sync pinned directories to server:", error);
			// Keep local state even if server sync fails
		}
	},

	disconnect: async () => {
		await Promise.all([
			SecureStore.deleteItemAsync(STORAGE_KEYS.SERVER_URL),
			SecureStore.deleteItemAsync(STORAGE_KEYS.AUTH_TOKEN),
			SecureStore.deleteItemAsync(STORAGE_KEYS.DIRECTORY),
			SecureStore.deleteItemAsync(STORAGE_KEYS.PINNED_DIRECTORIES),
			SecureStore.deleteItemAsync(STORAGE_KEYS.MODE),
			SecureStore.deleteItemAsync(STORAGE_KEYS.ROUTE_URLS),
		]);

		set({
			serverUrl: null,
			authToken: null,
			routeUrls: [],
			mode: "opencode",
			directory: null,
			homeDirectory: null,
			pinnedDirectories: [],
			isConnected: false,
		});
	},
}));

export const getConnectionState = () => useConnectionStore.getState();
