import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useState } from "react";
import {
	Alert,
	KeyboardAvoidingView,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
	ChevronLeftIcon,
	ChevronRightIcon,
	TerminalIcon,
} from "@/components/icons";
import { Button, Input } from "@/components/ui";
import { codexRemoteApi } from "../../src/api/codexRemote";
import { hostBackend } from "../../src/lib/agentBrand";
import { useConnectionStore } from "../../src/stores/useConnectionStore";
import { Spacing, typography, useTheme } from "../../src/theme";

export default function CodexConnectScreen() {
	const insets = useSafeAreaInsets();
	const { colors } = useTheme();
	const setConnection = useConnectionStore((state) => state.setConnection);
	const setBackend = useConnectionStore((state) => state.setBackend);
	const [link, setLink] = useState("");
	const [token, setToken] = useState("");
	const [isConnecting, setIsConnecting] = useState(false);

	async function handleConnect() {
		if (!link.trim()) {
			Alert.alert("Codex Bridge", "请粘贴配对链接或 Bridge 地址");
			return;
		}
		setIsConnecting(true);
		try {
			Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
			const isPairingLink = link.trim().toLowerCase().startsWith("codexremote://");
			const target = codexRemoteApi.resolveConnection({
				pairingLink: isPairingLink ? link : undefined,
				directUrl: isPairingLink ? undefined : link,
				token,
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
			Alert.alert(
				"已连接",
				`${host.name} · ${hostBackend(host) === "claude" ? "Claude Code" : "Codex"}`,
			);
			router.replace(
				workspaces.length > 1 ? "/onboarding/workspace" : "/(tabs)/chat",
			);
		} catch (error) {
			Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
			Alert.alert(
				"连接失败",
				error instanceof Error ? error.message : "无法连接 Codex Bridge",
			);
		} finally {
			setIsConnecting(false);
		}
	}

	return (
		<KeyboardAvoidingView
			behavior={Platform.OS === "ios" ? "position" : "height"}
			style={[styles.container, { backgroundColor: colors.background }]}
			keyboardVerticalOffset={insets.top + Spacing.sm}
		>
			<ScrollView
				contentContainerStyle={{
					paddingTop: insets.top + Spacing.md,
					paddingBottom: insets.bottom + Spacing.xl,
					paddingHorizontal: Spacing.lg,
					flexGrow: 1,
				}}
				keyboardShouldPersistTaps="handled"
				showsVerticalScrollIndicator={false}
			>
				<Pressable
					onPress={() => router.back()}
					style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.6 }]}
					hitSlop={8}
				>
					<ChevronLeftIcon size={18} color={colors.foreground} />
					<Text style={[typography.uiLabel, { color: colors.foreground }]}>
						返回
					</Text>
				</Pressable>

				<Text
					style={[
						typography.h2,
						{ color: colors.foreground, marginTop: Spacing.md },
					]}
				>
					连接 Codex Mobile
				</Text>
				<Text
					style={[
						typography.meta,
						{ color: colors.mutedForeground, marginTop: 8, lineHeight: 20 },
					]}
				>
					先在 Codex 桌面插件、Claude Code 插件或终端启动器里开始配对，然后粘贴复制好的配对链接。链接里已包含最佳可达路线，不需要再选网络。
				</Text>

				<Pressable
					onPress={() => router.push("/onboarding/computer" as never)}
					style={({ pressed }) => [
						styles.helpRow,
						{
							backgroundColor: colors.card,
							borderColor: `${colors.border}88`,
						},
						pressed && { opacity: 0.7 },
					]}
					accessibilityRole="button"
					accessibilityLabel="打开电脑端设置命令"
				>
					<TerminalIcon size={18} color={colors.primary} />
					<View style={styles.helpCopy}>
						<Text
							style={[
								typography.uiLabel,
								{ color: colors.foreground, fontWeight: "600" },
							]}
						>
						电脑端如何开始配对
						</Text>
						<Text
							style={[
								typography.micro,
								{ color: colors.mutedForeground, marginTop: 3 },
							]}
						>
							桌面插件与一行终端命令设置
						</Text>
					</View>
					<ChevronRightIcon size={16} color={colors.mutedForeground} />
				</Pressable>

				<View style={styles.field}>
					<Input
						label="配对链接或 Bridge 地址"
						value={link}
						onChangeText={setLink}
						placeholder="codexremote://pair?... 或 https://..."
						autoCapitalize="none"
						autoCorrect={false}
						keyboardType="url"
					/>
				</View>

				{!link.trim().toLowerCase().startsWith("codexremote://") && (
					<View style={styles.field}>
						<Input
							label="Bridge token"
							value={token}
							onChangeText={setToken}
							placeholder="Bridge 或配对链接里显示的 token"
							autoCapitalize="none"
							autoCorrect={false}
							secureTextEntry
						/>
					</View>
				)}

				<Text
					style={[
						typography.micro,
						{
							color: colors.mutedForeground,
							marginTop: 14,
							lineHeight: 18,
						},
					]}
				>
					插件或 CLI 生成的配对链接已能覆盖所有网络路线；如果只有直接的服务器地址、没有配对链接，请填电脑上显示的 Bridge token。
				</Text>

				<View style={styles.actionArea}>
					<Button
						variant="primary"
						size="lg"
						onPress={handleConnect}
						isDisabled={isConnecting}
						isLoading={isConnecting}
						style={{ width: "100%" }}
					>
						<Button.Label>
							{isConnecting ? "连接中…" : "连接 Codex"}
						</Button.Label>
					</Button>
				</View>
			</ScrollView>
		</KeyboardAvoidingView>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
	},
	backBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		alignSelf: "flex-start",
		paddingVertical: 8,
		paddingRight: 12,
	},
	field: {
		marginTop: 24,
	},
	helpRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		borderWidth: 1,
		borderRadius: 12,
		padding: 12,
		marginTop: 16,
	},
	helpCopy: {
		flex: 1,
		minWidth: 0,
	},
	actionArea: {
		marginTop: 32,
	},
});
