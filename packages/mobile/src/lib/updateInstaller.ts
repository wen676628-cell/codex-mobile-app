import * as FileSystem from "expo-file-system/legacy";
import * as IntentLauncher from "expo-intent-launcher";
import { Platform } from "react-native";
import type { AppUpdateInfo } from "./appUpdates";

export interface ApkDownloadProgress {
	written: number;
	total: number;
}

function updateDirectory(): string {
	const root = FileSystem.cacheDirectory;
	if (!root) throw new Error("设备缓存目录不可用");
	return `${root}codex-mobile-updates/`;
}

let activeTask: FileSystem.DownloadResumable | null = null;

async function ensureDirectory(): Promise<void> {
	const dir = updateDirectory();
	const info = await FileSystem.getInfoAsync(dir);
	if (!info.exists) {
		await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
	}
}

export function apkPathFor(info: AppUpdateInfo): string {
	return `${updateDirectory()}CodexMobile-${info.version}.apk`;
}

/**
 * Downloads the signed APK into the app cache and validates its size.
 * Integrity comes from HTTPS + the exact size GitHub reports + Android
 * refusing to install an APK signed with a different key.
 */
export async function downloadApk(
	info: AppUpdateInfo,
	onProgress: (progress: ApkDownloadProgress) => void,
): Promise<string> {
	if (Platform.OS !== "android") {
		throw new Error("仅 Android 支持应用内安装更新");
	}
	await ensureDirectory();
	const target = apkPathFor(info);
	await FileSystem.deleteAsync(target, { idempotent: true });

	const task = FileSystem.createDownloadResumable(
		info.downloadUrl,
		target,
		{},
		(data) =>
			onProgress({
				written: data.totalBytesWritten,
				total: data.totalBytesExpectedToWrite,
			}),
	);
	activeTask = task;
	try {
		const result = await task.downloadAsync();
		if (!result) throw new Error("下载已取消");
		if (result.status !== 200) {
			throw new Error(`下载失败（HTTP ${result.status}）`);
		}
		const file = await FileSystem.getInfoAsync(target);
		if (!file.exists || typeof file.size !== "number") {
			throw new Error("下载完成但安装包不存在");
		}
		if (
			typeof info.sizeBytes === "number" &&
			info.sizeBytes > 0 &&
			file.size !== info.sizeBytes
		) {
			await FileSystem.deleteAsync(target, { idempotent: true });
			throw new Error("安装包校验失败（大小不一致），请重试");
		}
		return target;
	} finally {
		activeTask = null;
	}
}

export async function cancelApkDownload(): Promise<void> {
	const task = activeTask;
	activeTask = null;
	if (!task) return;
	try {
		await task.cancelAsync();
	} catch {
		// Task may already have finished; nothing left to cancel.
	}
}

/** Hands the downloaded APK to the system package installer. */
export async function installApk(fileUri: string): Promise<void> {
	if (Platform.OS !== "android") {
		throw new Error("仅 Android 支持应用内安装更新");
	}
	const contentUri = await FileSystem.getContentUriAsync(fileUri);
	await IntentLauncher.startActivityAsync("android.intent.action.VIEW", {
		data: contentUri,
		flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
		type: "application/vnd.android.package-archive",
	});
}

/** Opens the "install unknown apps" system screen for this package. */
export async function openUnknownSourcesSettings(
	packageName: string,
): Promise<void> {
	await IntentLauncher.startActivityAsync(
		"android.settings.MANAGE_UNKNOWN_APP_SOURCES",
		{ data: `package:${packageName}` },
	);
}
