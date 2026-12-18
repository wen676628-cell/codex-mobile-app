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
import { ChevronLeftIcon } from "@/components/icons";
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
			const host = await codexRemoteApi.probeConnection(target);
			await setConnection(target.baseUrl, target.token, "codex");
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
					Connect Codex Bridge
				</Text>
				<Text
					style={[
						typography.meta,
						{ color: colors.mutedForeground, marginTop: 8, lineHeight: 20 },
					]}
				>
					On the computer, run npm run dev:bridge:lan and keep that terminal
					open. Scan the QR code there, or paste its codexremote:// pairing link
					or LAN URL plus token. Use a private tunnel or Alma Relay when away
					from the same Wi-Fi.
				</Text>

				<View style={styles.field}>
					<Input
						label="Pairing link or bridge URL"
						value={link}
						onChangeText={setLink}
						placeholder="codexremote://pair?... or http://192.168.1.20:8787"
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
							placeholder="Token from the bridge or pairing link"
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
					Same Wi-Fi: paste the LAN address printed by the bridge. Remote:
					set BRIDGE_PUBLIC_URL to a private tunnel or configure ALMA_RELAY_URL
					on the computer, then paste the new pairing link.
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
	actionArea: {
		marginTop: 32,
	},
});
