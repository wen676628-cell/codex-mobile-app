import * as Linking from "expo-linking";
import {
	Modal,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import packageJson from "../../../package.json";
import { AlertCircleIcon, DownloadIcon, XIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useAppUpdateStore } from "@/stores/useAppUpdateStore";
import {
	getShadowColor,
	RadiusTokens,
	ShadowTokens,
	Spacing,
	typography,
	useTheme,
} from "@/theme";
import { withOpacity } from "@/utils/colors";

function formatBytes(bytes: number): string {
	if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
	const mb = bytes / (1024 * 1024);
	return mb >= 100 ? `${Math.round(mb)} MB` : `${mb.toFixed(1)} MB`;
}

function dialogTitle(hasUpdate: boolean, upToDate: boolean, errorKind: string | null): string {
	if (hasUpdate) return "发现新版本";
	if (errorKind === "check") return "检查更新失败";
	if (upToDate) return "已是最新版本";
	return "检查更新";
}

/**
 * In-app update sheet: check -> download with progress -> system installer.
 * The user never leaves the app for a browser page.
 */
export function AppUpdateDialog() {
	const { colors, isDark } = useTheme();
	const visible = useAppUpdateStore((state) => state.dialogVisible);
	const status = useAppUpdateStore((state) => state.status);
	const update = useAppUpdateStore((state) => state.update);
	const written = useAppUpdateStore((state) => state.written);
	const total = useAppUpdateStore((state) => state.total);
	const error = useAppUpdateStore((state) => state.error);
	const errorKind = useAppUpdateStore((state) => state.errorKind);
	const upToDate = useAppUpdateStore((state) => state.upToDate);
	const closeDialog = useAppUpdateStore((state) => state.closeDialog);
	const dismiss = useAppUpdateStore((state) => state.dismiss);
	const startDownload = useAppUpdateStore((state) => state.startDownload);
	const cancelDownload = useAppUpdateStore((state) => state.cancelDownload);
	const install = useAppUpdateStore((state) => state.install);
	const openInstallSettings = useAppUpdateStore(
		(state) => state.openInstallSettings,
	);
	const check = useAppUpdateStore((state) => state.check);

	const downloading = status === "downloading";
	const installing = status === "installing";
	const isIos = Platform.OS === "ios";
	const totalBytes = total > 0 ? total : (update?.sizeBytes ?? 0);
	const percent =
		totalBytes > 0
			? Math.min(100, Math.round((written / totalBytes) * 100))
			: null;
	const canInstallInApp =
		!isIos && Boolean(update?.directDownload) && update !== null;

	const openReleasePage = () => {
		if (!update) return;
		void Linking.openURL(update.releaseUrl).catch(() => {});
	};

	const renderActions = () => {
		if (update) {
			if (downloading) {
				return (
					<Button
						variant="secondary"
						size="md"
						style={styles.flexButton}
						onPress={() => void cancelDownload()}
					>
						取消下载
					</Button>
				);
			}
			if (installing) {
				return (
					<Button
						variant="primary"
						size="md"
						isLoading
						style={styles.flexButton}
					>
						正在打开安装器
					</Button>
				);
			}
			if (errorKind === "install") {
				return (
					<>
						<Button
							variant="secondary"
							size="md"
							style={styles.flexButton}
							onPress={() => void openInstallSettings()}
						>
							前往授权
						</Button>
						<Button
							variant="primary"
							size="md"
							style={styles.flexButton}
							onPress={() => void install()}
						>
							重试安装
						</Button>
					</>
				);
			}
			if (status === "ready") {
				return (
					<>
						<Button
							variant="secondary"
							size="md"
							style={styles.flexButton}
							onPress={closeDialog}
						>
							稍后
						</Button>
						<Button
							variant="primary"
							size="md"
							style={styles.flexButton}
							onPress={() => void install()}
						>
							立即安装
						</Button>
					</>
				);
			}
			if (status === "error") {
				return (
					<>
						<Button
							variant="secondary"
							size="md"
							style={styles.flexButton}
							onPress={() => void dismiss()}
						>
							稍后
						</Button>
						<Button
							variant="primary"
						size="md"
							style={styles.flexButton}
							onPress={() => void startDownload()}
						>
							重试
						</Button>
					</>
				);
			}
			if (!canInstallInApp) {
				return (
					<>
						<Button
							variant="secondary"
							size="md"
							style={styles.flexButton}
							onPress={() => void dismiss()}
						>
							稍后
						</Button>
						<Button
							variant="primary"
							size="md"
							style={styles.flexButton}
							onPress={openReleasePage}
						>
							打开发布页
						</Button>
					</>
				);
			}
			return (
				<>
					<Button
						variant="secondary"
						size="md"
						style={styles.flexButton}
						onPress={() => void dismiss()}
					>
						稍后
					</Button>
					<Button
						variant="primary"
						size="md"
						style={styles.flexButton}
						onPress={() => void startDownload()}
					>
						下载并安装
					</Button>
				</>
			);
		}

		if (errorKind === "check") {
			return (
				<>
					<Button
						variant="secondary"
						size="md"
						style={styles.flexButton}
						onPress={closeDialog}
					>
						关闭
					</Button>
					<Button
						variant="primary"
						size="md"
						style={styles.flexButton}
						onPress={() => void check({ manual: true })}
					>
						重试
					</Button>
				</>
			);
		}

		return (
			<Button
				variant="primary"
				size="md"
				style={styles.flexButton}
				onPress={closeDialog}
			>
				好
			</Button>
		);
	};

	return (
		<Modal
			visible={visible}
			transparent
			animationType="fade"
			statusBarTranslucent
			onRequestClose={closeDialog}
		>
			<View style={styles.backdrop}>
				<Pressable
					style={StyleSheet.absoluteFill}
					onPress={closeDialog}
					accessibilityLabel="关闭更新对话框"
				/>
				<View
					style={[
						styles.card,
						{
							backgroundColor: colors.card,
							borderColor: withOpacity(colors.border, 0.6),
							shadowColor: getShadowColor(isDark),
						},
						ShadowTokens.menu,
					]}
				>
					<View style={styles.header}>
						<View
							style={[
								styles.iconWrap,
								{ backgroundColor: withOpacity(colors.primary, 0.12) },
							]}
						>
							<DownloadIcon size={20} color={colors.primary} />
						</View>
						<View style={styles.headerText}>
							<Text style={[typography.uiHeader, { color: colors.foreground }]}>
								{update
									? `${dialogTitle(true, false, null)} v${update.version}`
									: dialogTitle(false, upToDate, errorKind)}
							</Text>
							<Text style={[typography.meta, { color: colors.mutedForeground }]}>
								{update
									? `当前 v${packageJson.version} · 新版本保留全部数据`
									: `当前版本 v${packageJson.version}`}
							</Text>
						</View>
						{!downloading && (
							<Pressable
								onPress={closeDialog}
								hitSlop={12}
								accessibilityLabel="关闭"
							>
								<XIcon size={18} color={colors.mutedForeground} />
							</Pressable>
						)}
					</View>

					{update?.releaseNotes ? (
						<ScrollView
							style={styles.notesScroll}
							contentContainerStyle={styles.notesContent}
							nestedScrollEnabled
						>
							<Text style={[typography.meta, { color: colors.mutedForeground }]}>
								{update.releaseNotes}
							</Text>
						</ScrollView>
					) : null}

					{update && !update.releaseNotes ? (
						<Text style={[typography.meta, { color: colors.mutedForeground }]}>
							{isIos
								? "iOS 版需要 TestFlight 或重新签名安装，将打开 GitHub 发布页。"
								: "下载完成后会直接拉起系统安装器，覆盖安装即可完成更新。"}
						</Text>
					) : null}

					{!update && upToDate ? (
						<Text style={[typography.meta, { color: colors.mutedForeground }]}>
							你已经在使用最新版本。
						</Text>
					) : null}

					{downloading ? (
						<View style={styles.progressBlock}>
							<View
								style={[
									styles.progressTrack,
									{ backgroundColor: withOpacity(colors.foreground, 0.1) },
								]}
							>
								<View
									style={[
										styles.progressFill,
										{
											backgroundColor: colors.primary,
											width: `${percent ?? 0}%`,
										},
									]}
								/>
							</View>
							<Text
								style={[typography.micro, { color: colors.mutedForeground }]}
							>
								{percent !== null ? `正在下载 ${percent}%` : "正在下载…"}
								{totalBytes > 0
									? ` · ${formatBytes(written)} / ${formatBytes(totalBytes)}`
									: ""}
							</Text>
						</View>
					) : null}

					{error ? (
						<View style={styles.errorRow}>
							<AlertCircleIcon size={16} color={colors.error} />
							<Text
								style={[typography.meta, styles.errorText, { color: colors.error }]}
							>
								{error}
							</Text>
						</View>
					) : null}

					<View style={styles.actions}>{renderActions()}</View>
				</View>
			</View>
		</Modal>
	);
}

const styles = StyleSheet.create({
	backdrop: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: Spacing[6],
		backgroundColor: "rgba(0,0,0,0.45)",
	},
	card: {
		width: "100%",
		maxWidth: 400,
		borderRadius: RadiusTokens["2xl"],
		borderWidth: 1,
		padding: Spacing[5],
		gap: Spacing[3],
	},
	header: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: Spacing[3],
	},
	headerText: {
		flex: 1,
		gap: 2,
	},
	iconWrap: {
		width: 36,
		height: 36,
		borderRadius: RadiusTokens.full,
		alignItems: "center",
		justifyContent: "center",
	},
	notesScroll: {
		maxHeight: 180,
	},
	notesContent: {
		gap: Spacing[2],
	},
	progressBlock: {
		gap: Spacing[2],
	},
	progressTrack: {
		height: 6,
		borderRadius: 999,
		overflow: "hidden",
	},
	progressFill: {
		height: "100%",
		borderRadius: 999,
	},
	errorRow: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: Spacing[2],
	},
	errorText: {
		flex: 1,
	},
	actions: {
		flexDirection: "row",
		gap: Spacing[3],
		marginTop: Spacing[1],
	},
	flexButton: {
		flex: 1,
	},
});
