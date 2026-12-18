import { apiGet, apiPost, apiPut } from "../lib/httpClient";
import { getConnectionState } from "../stores/useConnectionStore";
import { codexRemoteApi } from "./codexRemote";

export interface SettingsPayload {
	themeId?: string;
	useSystemTheme?: boolean;
	themeVariant?: "light" | "dark";
	lightThemeId?: string;
	darkThemeId?: string;
	lastDirectory?: string;
	homeDirectory?: string;
	approvedDirectories?: string[];
	pinnedDirectories?: string[];
	showReasoningTraces?: boolean;
	autoDeleteEnabled?: boolean;
	autoDeleteAfterDays?: number;
	queueModeEnabled?: boolean;
	// OpenChamber defaults - used for default agent/model selection
	defaultAgent?: string;
	defaultModel?: string;
	[key: string]: unknown;
}

export interface SettingsLoadResult {
	settings: SettingsPayload;
	source: "web" | "desktop";
}

const sanitizePayload = (data: unknown): SettingsPayload => {
	if (!data || typeof data !== "object") {
		return {};
	}
	return data as SettingsPayload;
};

export const settingsApi = {
	async load(): Promise<SettingsLoadResult> {
		if (getConnectionState().mode === "codex") {
			try {
				const models = await codexRemoteApi.getModels();
				const first = models[0];
				return {
					settings: first
						? {
								defaultModel: `${first.provider || "codex"}/${first.id}`,
							}
						: {},
					source: "web",
				};
			} catch {
				return { settings: {}, source: "web" };
			}
		}
		const data = await apiGet<SettingsPayload>("/api/config/settings");
		return {
			settings: sanitizePayload(data),
			source: "web",
		};
	},

	async save(changes: Partial<SettingsPayload>): Promise<SettingsPayload> {
		const data = await apiPut<SettingsPayload>("/api/config/settings", changes);
		return sanitizePayload(data);
	},

	async restartOpenCode(): Promise<{ restarted: boolean }> {
		await apiPost("/api/config/reload", {});
		return { restarted: true };
	},
};
