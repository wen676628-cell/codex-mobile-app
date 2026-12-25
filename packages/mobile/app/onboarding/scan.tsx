import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
	ActivityIndicator,
	Alert,
	Pressable,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CameraIcon, ChevronLeftIcon } from "@/components/icons";
import { Button } from "@/components/ui";
import { useServerConnection } from "@/hooks/useServerConnection";
import { codexRemoteApi } from "../../src/api/codexRemote";
import { hostBackend } from "../../src/lib/agentBrand";
import { useConnectionStore } from "../../src/stores/useConnectionStore";
import { Spacing, typography, useTheme } from "../../src/theme";

function BackButton({ light }: { light?: boolean }) {
	const { colors } = useTheme();
	const color = light ? "#fff" : colors.foreground;

	return (
		<Pressable
			onPress={() => {
				Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
				router.back();
			}}
			style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.6 }]}
			hitSlop={8}
		>
			<ChevronLeftIcon size={18} color={color} />
			<Text style={[typography.uiLabel, { color }]}>返回</Text>
		</Pressable>
	);
}

function ScannerFrame() {
	const { colors } = useTheme();

	return (
		<View style={styles.frame}>
			<View style={[styles.cornerTL, { borderColor: colors.primary }]} />
			<View style={[styles.cornerTR, { borderColor: colors.primary }]} />
			<View style={[styles.cornerBL, { borderColor: colors.primary }]} />
			<View style={[styles.cornerBR, { borderColor: colors.primary }]} />
		</View>
	);
}

export default function ScanScreen() {
	const insets = useSafeAreaInsets();
	const { colors } = useTheme();
	const [permission, requestPermission] = useCameraPermissions();
	const [scanned, setScanned] = useState(false);
	const { pairWithQRCode, isConnecting } = useServerConnection();
	const setConnection = useConnectionStore((state) => state.setConnection);
	const setBackend = useConnectionStore((state) => state.setBackend);

	useEffect(() => {
		if (!permission?.granted) {
			requestPermission();
		}
	}, [permission, requestPermission]);

	async function handleBarCodeScanned({ data }: { data: string }) {
		if (scanned || isConnecting) return;

		setScanned(true);
		await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

		try {
			if (!data.startsWith("openchamber://pair")) {
				if (data.startsWith("codexremote://")) {
					const target = codexRemoteApi.resolveConnection({
						pairingLink: data,
					});
					const { host, target: selectedTarget } =
						await codexRemoteApi.probeConnection(target);
					await setBackend(hostBackend(host));
					await setConnection(
						selectedTarget.baseUrl,
						selectedTarget.token,
						"codex",
						selectedTarget.candidates?.map((candidate) => candidate.baseUrl) ?? [
							selectedTarget.baseUrl,
						],
					);
					const workspaces = await codexRemoteApi
						.getWorkspaces()
						.catch(() => []);
					Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
					router.replace(
						workspaces.length > 1 ? "/onboarding/workspace" : "/(tabs)/chat",
					);
					return;
				}
				Alert.alert(
					"二维码无效",
					"请扫描桌面插件、Claude Code 插件或终端启动器显示的配对二维码。",
				);
				setScanned(false);
				return;
			}

			await pairWithQRCode(data);

			// Navigate to directory selection so user can choose their project directory
			Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
			router.replace("/onboarding/directory");
		} catch (error) {
			Alert.alert(
				"连接失败",
				error instanceof Error ? error.message : "无法连接服务器",
			);
			setScanned(false);
		}
	}

	if (!permission) {
		return (
			<View style={[styles.centered, { backgroundColor: colors.background }]}>
				<ActivityIndicator size="small" color={colors.primary} />
			</View>
		);
	}

	if (!permission.granted) {
		return (
			<View style={[styles.container, { backgroundColor: colors.background }]}>
				<View
					style={{
						paddingTop: insets.top + Spacing.md,
						paddingHorizontal: Spacing.lg,
					}}
				>
					<BackButton />
				</View>

				<View style={styles.permissionContent}>
					<CameraIcon size={48} color={colors.mutedForeground} />

					<Text
						style={[
							typography.h2,
							{ color: colors.foreground, marginTop: 24, textAlign: "center" },
						]}
					>
						需要相机权限
					</Text>
					<Text
						style={[
							typography.meta,
							styles.permissionText,
							{ color: colors.mutedForeground },
						]}
					>
						Codex Mobile 需要相机权限来扫描配对二维码
					</Text>

					<Button
						variant="primary"
						size="lg"
						onPress={() => {
							Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
							requestPermission();
						}}
						style={{ marginTop: 24 }}
					>
						<Button.Label>授予权限</Button.Label>
					</Button>
				</View>
			</View>
		);
	}

	return (
		<View
			style={[styles.cameraContainer, { backgroundColor: colors.background }]}
		>
			<View style={[styles.cameraHeader, { top: insets.top + Spacing.md }]}>
				<BackButton light />
			</View>

			<CameraView
				style={styles.camera}
				facing="back"
				barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
				onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
			/>

			<View style={styles.overlay}>
				<ScannerFrame />
			</View>

			<View
				style={[
					styles.bottomPanel,
					{
						backgroundColor: colors.background,
						paddingBottom: insets.bottom + Spacing.lg,
					},
				]}
			>
				<Text
					style={[
						typography.uiLabel,
						{
							color: colors.foreground,
							fontWeight: "600",
							textAlign: "center",
						},
					]}
				>
					扫描二维码
				</Text>
				<Text
					style={[
						typography.meta,
						{
							color: colors.mutedForeground,
							textAlign: "center",
							marginTop: 8,
						},
					]}
				>
					扫描 Codex Mobile 插件或终端启动器显示的二维码；旧版 OpenChamber 配对码也支持。
				</Text>

				{scanned && (
					<Text
						style={[
							typography.meta,
							{ color: colors.primary, textAlign: "center", marginTop: 12 },
						]}
					>
						{isConnecting ? "连接中…" : "处理中…"}
					</Text>
				)}
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
	},
	centered: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
	},
	backBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		alignSelf: "flex-start",
		paddingVertical: 8,
		paddingRight: 12,
	},
	permissionContent: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: Spacing.lg,
	},
	permissionText: {
		textAlign: "center",
		marginTop: 12,
		maxWidth: 280,
		lineHeight: 20,
	},
	grantBtn: {
		marginTop: 32,
		borderRadius: 8,
		paddingHorizontal: 24,
		paddingVertical: 14,
	},
	cameraContainer: {
		flex: 1,
	},

	cameraHeader: {
		position: "absolute",
		left: 0,
		right: 0,
		zIndex: 10,
		paddingHorizontal: Spacing.lg,
	},
	camera: {
		flex: 1,
	},
	overlay: {
		...StyleSheet.absoluteFillObject,
		alignItems: "center",
		justifyContent: "center",
	},
	frame: {
		width: 256,
		height: 256,
	},
	cornerTL: {
		position: "absolute",
		left: 0,
		top: 0,
		width: 40,
		height: 40,
		borderLeftWidth: 3,
		borderTopWidth: 3,
		borderTopLeftRadius: 12,
	},
	cornerTR: {
		position: "absolute",
		right: 0,
		top: 0,
		width: 40,
		height: 40,
		borderRightWidth: 3,
		borderTopWidth: 3,
		borderTopRightRadius: 12,
	},
	cornerBL: {
		position: "absolute",
		left: 0,
		bottom: 0,
		width: 40,
		height: 40,
		borderLeftWidth: 3,
		borderBottomWidth: 3,
		borderBottomLeftRadius: 12,
	},
	cornerBR: {
		position: "absolute",
		right: 0,
		bottom: 0,
		width: 40,
		height: 40,
		borderRightWidth: 3,
		borderBottomWidth: 3,
		borderBottomRightRadius: 12,
	},
	bottomPanel: {
		position: "absolute",
		bottom: 0,
		left: 0,
		right: 0,
		borderTopLeftRadius: 20,
		borderTopRightRadius: 20,
		paddingHorizontal: Spacing.lg,
		paddingTop: Spacing.lg,
	},
});
