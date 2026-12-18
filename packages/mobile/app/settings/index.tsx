import * as Linking from "expo-linking";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert } from "react-native";
import {
	SettingsGroup,
	SettingsRow,
	SettingsScreen,
} from "@/components/settings";
import { useConnectionStore } from "@/stores/useConnectionStore";
import { codexRemoteApi } from "../../src/api/codexRemote";
import packageJson from "../../package.json";

export default function SettingsIndexScreen() {
	const { disconnect, mode, isConnected } = useConnectionStore();
	const isCodex = mode === "codex";
	const [hostLabel, setHostLabel] = useState<string | null>(null);

	useEffect(() => {
		if (!isCodex || !isConnected) {
			setHostLabel(null);
			return;
		}
		let active = true;
		codexRemoteApi
			.getHost()
			.then((host) => {
				if (active) setHostLabel(`${host.name} · ${host.platform}`);
			})
			.catch(() => {
				if (active) setHostLabel(null);
			});
		return () => {
			active = false;
		};
	}, [isCodex, isConnected]);

	const handleDisconnect = () => {
		Alert.alert(
			"Disconnect",
			"Are you sure you want to disconnect from the server?",
			[
				{ text: "Cancel", style: "cancel" },
				{
					text: "Disconnect",
					style: "destructive",
					onPress: async () => {
						await disconnect();
						router.replace("/onboarding");
					},
				},
			],
		);
	};

	const handleOpenGitHub = () => {
		Linking.openURL(
			typeof packageJson.repository === "object" && packageJson.repository?.url
				? packageJson.repository.url.replace(/^git\+/, "").replace(/\.git$/, "")
				: "https://github.com/Shahfarzane/opencode-mobile",
		);
	};

	return (
		<SettingsScreen title="Settings" showClose>
			<SettingsGroup
				footer={
					isCodex
						? hostLabel
							? `Connected to ${hostLabel}`
							: "Codex Bridge connected"
						: undefined
				}
			>
				<SettingsRow
					title={isCodex ? "Codex Bridge" : "Connection"}
					onPress={() =>
						router.push(
							isCodex ? "/onboarding/codex" : "/settings/connection",
						)
					}
				/>
				{!isCodex && (
					<>
						<SettingsRow
							title="Agents"
							onPress={() => router.push("/settings/agents")}
						/>
						<SettingsRow
							title="Commands"
							onPress={() => router.push("/settings/commands")}
						/>
						<SettingsRow
							title="Skills"
							onPress={() => router.push("/settings/skills")}
						/>
						<SettingsRow
							title="Providers"
							onPress={() => router.push("/settings/providers")}
						/>
						<SettingsRow
							title="Git Identities"
							onPress={() => router.push("/settings/git")}
						/>
					</>
				)}
				<SettingsRow
					title="Appearance"
					onPress={() => router.push("/settings/appearance")}
				/>
				{!isCodex && (
					<SettingsRow
						title="Preferences"
						onPress={() => router.push("/settings/preferences")}
					/>
				)}
			</SettingsGroup>

			<SettingsGroup>
				<SettingsRow title="Version" value={packageJson.version} />
				<SettingsRow title="GitHub" onPress={handleOpenGitHub} />
			</SettingsGroup>

			<SettingsGroup>
				<SettingsRow
					title="Disconnect"
					destructive
					onPress={handleDisconnect}
				/>
			</SettingsGroup>
		</SettingsScreen>
	);
}
