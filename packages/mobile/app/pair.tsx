import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
	ActivityIndicator,
	Image,
	Pressable,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { codexRemoteApi } from "../src/api/codexRemote";
import { useConnectionStore } from "../src/stores/useConnectionStore";
import { Spacing, typography, useTheme } from "../src/theme";

function firstParam(value: string | string[] | undefined): string | undefined {
	return Array.isArray(value) ? value[0] : value;
}

export default function PairScreen() {
	const params = useLocalSearchParams();
	const { colors } = useTheme();
	const setConnection = useConnectionStore((state) => state.setConnection);
	const [error, setError] = useState<string | null>(null);
	const started = useRef(false);

	useEffect(() => {
		if (started.current) return;
		started.current = true;
		async function connect() {
			try {
				const search = new URLSearchParams();
				for (const key of ["v", "relay", "token", "host", "key", "name", "direct"]) {
					const value = firstParam(params[key]);
					if (value) search.set(key, value);
				}
				if (!search.get("relay") && !search.get("direct")) {
					throw new Error("Pairing link is missing a relay or direct URL");
				}
				const target = codexRemoteApi.resolveConnection({
					pairingLink: `codexremote://pair?${search.toString()}`,
				});
				await codexRemoteApi.probeConnection(target);
				await setConnection(target.baseUrl, target.token, "codex");
				const workspaces = await codexRemoteApi
					.getWorkspaces()
					.catch(() => []);
				router.replace(
					workspaces.length > 1 ? "/onboarding/workspace" : "/(tabs)/chat",
				);
			} catch (err) {
				setError(
					err instanceof Error ? err.message : "Could not pair with Codex Bridge",
				);
			}
		}
		void connect();
	}, [params, setConnection]);

	return (
		<View style={[styles.container, { backgroundColor: colors.background }]}>
			<View
				style={[
					styles.card,
					{ backgroundColor: colors.card, borderColor: colors.border },
				]}
			>
				<Image
					source={require("../assets/icon.png")}
					style={styles.logo}
					resizeMode="cover"
				/>
				<Text
					style={[
						typography.h2,
						{ color: colors.foreground, marginTop: 18, textAlign: "center" },
					]}
				>
					Codex Mobile
				</Text>
				{error ? (
					<>
						<Text
							style={[
								typography.meta,
								{
									color: colors.destructive,
									textAlign: "center",
									marginTop: 10,
									lineHeight: 20,
								},
							]}
						>
							{error}
						</Text>
						<Pressable
							onPress={() => router.replace("/onboarding/codex")}
							style={({ pressed }) => [
								styles.button,
								{ backgroundColor: colors.primary },
								pressed && { opacity: 0.75 },
							]}
						>
							<Text
								style={[
									typography.uiLabel,
									{ color: colors.primaryForeground, fontWeight: "600" },
								]}
							>
								Enter pairing details manually
							</Text>
						</Pressable>
					</>
				) : (
					<>
						<Text
							style={[
								typography.meta,
								{
									color: colors.mutedForeground,
									textAlign: "center",
									marginTop: 10,
								},
							]}
						>
							Pairing with Codex Bridge…
						</Text>
						<ActivityIndicator
							size="small"
							color={colors.primary}
							style={{ marginTop: 18 }}
						/>
					</>
				)}
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		padding: Spacing.lg,
	},
	card: {
		width: "100%",
		maxWidth: 340,
		borderWidth: 1,
		borderRadius: 20,
		padding: 24,
		alignItems: "center",
	},
	logo: {
		width: 76,
		height: 76,
		borderRadius: 18,
	},
	button: {
		marginTop: 20,
		borderRadius: 12,
		paddingHorizontal: 18,
		paddingVertical: 13,
	},
});
