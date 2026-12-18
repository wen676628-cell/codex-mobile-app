import { apiGet, apiPost } from "../lib/httpClient";
import { getConnectionState } from "../stores/useConnectionStore";
import { codexRemoteApi } from "./codexRemote";

export interface FileListEntry {
	name: string;
	path: string;
	isDirectory: boolean;
	size?: number;
	modifiedTime?: number;
}

export interface DirectoryListResult {
	path: string;
	entries: FileListEntry[];
}

export interface FileSearchResult {
	path: string;
	score?: number;
	preview?: string[];
}

interface FileSearchResponse {
	root: string;
	count: number;
	files: Array<{
		name: string;
		path: string;
		relativePath: string;
		extension?: string;
	}>;
}

const normalizePath = (path: string): string => path.replace(/\\/g, "/");
const codexMode = () => getConnectionState().mode === "codex";

export const filesApi = {
	/**
	 * Get the server's current working directory.
	 * This returns the directory where OpenCode is running.
	 */
	async getServerCwd(): Promise<{ cwd: string; home: string }> {
		if (codexMode()) {
			const directory = getConnectionState().directory ?? "";
			return { cwd: normalizePath(directory), home: normalizePath(directory) };
		}
		const response = await apiGet<{ cwd: string; home: string }>("/api/fs/cwd");
		return {
			cwd: normalizePath(response.cwd),
			home: normalizePath(response.home),
		};
	},

	/**
	 * Get the user's home directory on the server.
	 */
	async getHome(): Promise<string> {
		if (codexMode()) {
			return normalizePath(getConnectionState().directory ?? "");
		}
		const response = await apiGet<{ home: string }>("/api/fs/home");
		return normalizePath(response.home);
	},

	async listDirectory(dirPath: string): Promise<DirectoryListResult> {
		if (codexMode()) {
			const response = await codexRemoteApi.listFiles(
				dirPath || getConnectionState().directory || undefined,
			);
			return {
				path: normalizePath(response.path),
				entries: response.entries.map((entry) => ({
					name: entry.name,
					path: normalizePath(entry.path),
					isDirectory: entry.isDirectory,
					...(entry.size !== undefined ? { size: entry.size } : {}),
					...(entry.modifiedTime !== undefined
						? { modifiedTime: entry.modifiedTime }
						: {}),
				})),
			};
		}
		const response = await apiGet<DirectoryListResult | { error?: string }>(
			"/api/fs/list",
			{ path: normalizePath(dirPath) },
		);

		if (response && "error" in response) {
			throw new Error(response.error || "Failed to list directory");
		}

		if (!response || !("entries" in response)) {
			return { path: dirPath, entries: [] };
		}

		return response as DirectoryListResult;
	},

	async search(
		directory: string,
		query: string,
		maxResults = 50,
	): Promise<FileSearchResult[]> {
		if (codexMode()) {
			const response = await codexRemoteApi.searchFiles(
				normalizePath(directory),
				query,
				maxResults,
			);
			return response.files.map((item) => ({
				path: normalizePath(item.path),
			}));
		}
		const response = await apiGet<FileSearchResponse>("/api/fs/search", {
			root: normalizePath(directory),
			q: query,
			limit: maxResults,
		});

		if (!response?.files) {
			return [];
		}

		return response.files.map((item) => ({
			path: normalizePath(item.path),
		}));
	},

	async createDirectory(
		path: string,
	): Promise<{ success: boolean; path: string }> {
		if (codexMode()) {
			throw new Error("Creating directories is not available through Codex Bridge yet");
		}
		const result = await apiPost<{ success: boolean; path: string }>(
			"/api/fs/mkdir",
			{ path: normalizePath(path) },
		);

		return {
			success: result.success,
			path: normalizePath(result.path),
		};
	},
};
