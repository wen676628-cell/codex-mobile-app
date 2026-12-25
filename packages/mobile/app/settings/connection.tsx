import { router } from "expo-router";
import { Alert } from "react-native";
import {
	SettingsGroup,
	SettingsRow,
	SettingsScreen,
} from "@/components/settings";
import { settingsApi } from "@/api";
import { bridgeLabel } from "@/lib/agentBrand";
import { useConnectionStore } from "@/stores/useConnectionStore";

function getConnectionType(url: string | null): {
	type: string;
	label: string;
} {
	if (!url) return { type: "unknown", label: "Not connected" };

	if (url.includes("/c/")) return { type: "relay", label: "via Relay" };
	const isTailscale = url.includes(".ts.net") || /100\.\d+\.\d+\.\d+/.test(url);
	const isCloudflare =
		url.includes(".trycloudflare.com") || url.includes("cloudflare");

	if (isTailscale) return { type: "tailscale", label: "via Tailscale" };
	if (isCloudflare) return { type: "cloudflare", label: "via Cloudflare" };
	return { type: "local", label: "Local Network" };
}

export default function ConnectionScreen() {
	const { serverUrl, directory, mode, backend } = useConnectionStore();
	const isCodex = mode === "codex";

	const serverHost = serverUrl ? new URL(serverUrl).host : "Not connected";
	const connectionInfo = getConnectionType(serverUrl);
	const directoryDisplay = directory
		? directory.split("/").slice(-2).join("/")
		: "Not selected";

	const handleRestartOpenCode = async () => {
		Alert.alert(
			"Restart OpenCode",
			"This will restart the OpenCode server. Continue?",
			[
				{ text: "Cancel", style: "cancel" },
				{
					text: "Restart",
					onPress: async () => {
						try {
							await settingsApi.restartOpenCode();
							Alert.alert("Success", "OpenCode is restarting...");
						} catch (err) {
							Alert.alert(
								"Error",
								err instanceof Error ? err.message : "Failed to restart"
							);
						}
					},
				},
			]
		);
	};

	return (
		<SettingsScreen title={isCodex ? bridgeLabel(backend) : "Connection"}>
			<SettingsGroup
				footer={isCodex ? bridgeLabel(backend) : `Connected ${connectionInfo.label}`}
			>
				<SettingsRow
					title={isCodex ? "Bridge" : "Server"}
					value={serverHost}
				/>
				{isCodex && (
					<SettingsRow title="Connection" value={connectionInfo.label} />
				)}
			</SettingsGroup>

			{isCodex && (
				<SettingsGroup footer="Copyable computer commands for starting Codex Bridge and printing a pairing QR.">
					<SettingsRow
						title="Computer setup"
						value="Commands & QR"
						onPress={() => router.push("/onboarding/computer" as never)}
					/>
				</SettingsGroup>
			)}

			<SettingsGroup>
				{isCodex ? (
					<SettingsRow
						title="Workspace"
						value={directoryDisplay}
						onPress={() => router.push("/onboarding/workspace")}
					/>
				) : (
					<SettingsRow
						title="Directory"
						value={directoryDisplay}
						onPress={() => router.push("/onboarding/directory")}
					/>
				)}
			</SettingsGroup>

			{!isCodex && (
				<SettingsGroup footer="Restart the backend server if you encounter issues.">
					<SettingsRow
						title="Restart OpenCode"
						onPress={handleRestartOpenCode}
					/>
				</SettingsGroup>
			)}
		</SettingsScreen>
	);
}
