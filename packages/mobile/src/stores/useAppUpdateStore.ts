import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { create } from "zustand";
import packageJson from "../../package.json";
import {
	type AppUpdateInfo,
	fetchAvailableUpdate,
	type MobilePlatform,
} from "@/lib/appUpdates";
import {
	apkPathFor,
	cancelApkDownload,
	downloadApk,
	installApk,
	openUnknownSourcesSettings,
} from "@/lib/updateInstaller";

export type UpdateStatus =
	| "idle"
	| "checking"
	| "available"
	| "downloading"
	| "ready"
	| "installing"
	| "error";

export type UpdateErrorKind = "check" | "download" | "install" | null;

const mobilePlatform: MobilePlatform =
	Platform.OS === "ios" ? "ios" : "android";

function dismissedKey(version: string): string {
	return `@codex-mobile/dismissed-update:${version}`;
}

interface AppUpdateState {
	status: UpdateStatus;
	update: AppUpdateInfo | null;
	/** Bytes written while downloading the installer. */
	written: number;
	/** Total bytes, 0 when unknown. */
	total: number;
	error: string | null;
	errorKind: UpdateErrorKind;
	dialogVisible: boolean;
	/** True when a manual check finished and no newer version exists. */
	upToDate: boolean;
	check: (options?: { manual?: boolean }) => Promise<void>;
	openDialog: () => void;
	closeDialog: () => void;
	dismiss: () => Promise<void>;
	startDownload: () => Promise<void>;
	cancelDownload: () => Promise<void>;
	install: () => Promise<void>;
	openInstallSettings: () => Promise<void>;
}

export const useAppUpdateStore = create<AppUpdateState>((set, get) => ({
	status: "idle",
	update: null,
	written: 0,
	total: 0,
	error: null,
	errorKind: null,
	dialogVisible: false,
	upToDate: false,

	check: async ({ manual = false } = {}) => {
		const current = get().status;
		if (
			current === "checking" ||
			current === "downloading" ||
			current === "installing"
		) {
			return;
		}
		set({ status: "checking", error: null, errorKind: null, upToDate: false });
		const result = await fetchAvailableUpdate(
			packageJson.version,
			mobilePlatform,
		);

		if (result.failed) {
			set({
				status: get().update ? "available" : "idle",
				error: manual ? "检查更新失败，请检查网络后重试。" : null,
				errorKind: manual ? "check" : null,
				dialogVisible: manual,
			});
			return;
		}

		if (!result.update) {
			set({
				status: "idle",
				update: null,
				upToDate: manual,
				dialogVisible: manual,
			});
			return;
		}

		set({ update: result.update, status: "available" });
		if (manual) {
			set({ dialogVisible: true });
			return;
		}

		const dismissed = await AsyncStorage.getItem(
			dismissedKey(result.update.version),
		).catch(() => null);
		if (!dismissed) {
			set({ dialogVisible: true });
		}
	},

	openDialog: () => set({ dialogVisible: true }),

	closeDialog: () => {
		// Never hide an in-flight download silently: the dialog owns cancel.
		if (get().status === "downloading") return;
		set({ dialogVisible: false });
	},

	dismiss: async () => {
		const update = get().update;
		if (update) {
			await AsyncStorage.setItem(dismissedKey(update.version), "1").catch(
				() => {},
			);
		}
		set({ dialogVisible: false });
	},

	startDownload: async () => {
		const update = get().update;
		if (!update) return;
		if (Platform.OS !== "android" || !update.directDownload) {
			set({
				error: "当前平台暂不支持应用内安装，请打开发布页下载。",
				errorKind: "download",
			});
			return;
		}
		set({
			status: "downloading",
			written: 0,
			total: update.sizeBytes ?? 0,
			error: null,
			errorKind: null,
			dialogVisible: true,
		});
		try {
			await downloadApk(update, ({ written, total }) => {
				set({
					written,
					total: total > 0 ? total : (update.sizeBytes ?? 0),
				});
			});
			set({ status: "ready" });
			await get().install();
		} catch (error) {
			const message =
				error instanceof Error ? error.message : "下载安装包失败，请重试。";
			if (message === "下载已取消") {
				set({
					status: "available",
					written: 0,
					total: 0,
					error: null,
					errorKind: null,
				});
				return;
			}
			set({
				status: get().status === "ready" ? "ready" : "error",
				error: message,
				errorKind: "download",
			});
		}
	},

	cancelDownload: async () => {
		await cancelApkDownload();
		set({
			status: "available",
			written: 0,
			total: 0,
			error: null,
			errorKind: null,
		});
	},

	install: async () => {
		const update = get().update;
		if (!update) return;
		set({ status: "installing", error: null, errorKind: null });
		try {
			await installApk(apkPathFor(update));
			// The system installer is now in front; hide our dialog behind it.
			set({ status: "ready", dialogVisible: false });
		} catch {
			set({
				status: "error",
				error: "无法拉起系统安装器，请允许本应用安装未知应用后重试。",
				errorKind: "install",
			});
		}
	},

	openInstallSettings: async () => {
		const packageName =
			Constants.expoConfig?.android?.package ?? "dev.ayan.codexmobile";
		try {
			await openUnknownSourcesSettings(packageName);
		} catch {
			set({
				error: "无法打开系统设置，请手动前往“安装未知应用”授权。",
				errorKind: "install",
			});
		}
	},
}));
