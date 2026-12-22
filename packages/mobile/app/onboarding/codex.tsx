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
import { useConnectionStore } from "../../src/stores/useConnectionStore";
import { Spacing, typography, useTheme } from "../../src/theme";

export default function CodexConnectScreen() {
	const insets = useSafeAreaInsets();
	const { colors } = useTheme();
	const setConnection = useConnectionStore((state) => state.setConnection);
	const [link, setLink] = useState("");
	const [token, setToken] = useState("");
	const [isConnecting, setIsConnecting] = useState(false);

	async function handleConnect() {
		if (!link.trim()) {
			Alert.alert("Codex Bridge", "Paste a pairing link or bridge URL");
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
			await setConnection(
				selectedTarget.baseUrl,
				selectedTarget.token,
				"codex",
			);
			const workspaces = await codexRemoteApi
				.getWorkspaces()
				.catch(() => []);
			Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
			Alert.alert(
				"Connected",
				`${host.name} · ${host.platform} · protocol ${host.protocolVersion}`,
			);
			router.replace(
				workspaces.length > 1 ? "/onboarding/workspace" : "/(tabs)/chat",
			);
		} catch (error) {
			Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
			Alert.alert(
				"Connection failed",
				error instanceof Error ? error.message : "Could not reach the Codex Bridge",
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
						Back
					</Text>
				</Pressable>

				<Text
					style={[
						typography.h2,
						{ color: colors.foreground, marginTop: Spacing.md },
					]}
				>
					Connect Codex Mobile
				</Text>
				<Text
					style={[
						typography.meta,
						{ color: colors.mutedForeground, marginTop: 8, lineHeight: 20 },
					]}
				>
					Start pairing from the Codex desktop plugin or the terminal launcher.
					Then paste the copied pairing link. The link already contains the
					best reachable route, so no extra network selection is needed.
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
					accessibilityLabel="Open computer setup commands"
				>
					<TerminalIcon size={18} color={colors.primary} />
					<View style={styles.helpCopy}>
						<Text
							style={[
								typography.uiLabel,
								{ color: colors.foreground, fontWeight: "600" },
							]}
						>
						How to start pairing on the computer
						</Text>
						<Text
							style={[
								typography.micro,
								{ color: colors.mutedForeground, marginTop: 3 },
							]}
						>
							Desktop plugin and one-command terminal setup
						</Text>
					</View>
					<ChevronRightIcon size={16} color={colors.mutedForeground} />
				</Pressable>

				<View style={styles.field}>
					<Input
						label="Pairing link or Bridge URL"
						value={link}
						onChangeText={setLink}
						placeholder="codexremote://pair?... or https://..."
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
							placeholder="Token shown by the Bridge or pairing link"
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
					A pairing link from the plugin or CLI is enough for every network
					route. For a direct server URL without a link, enter the Bridge token
					shown on the computer.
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
							{isConnecting ? "Connecting..." : "Connect Codex"}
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
