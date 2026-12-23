import * as Linking from "expo-linking";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Platform } from "react-native";
import {
	SettingsGroup,
	SettingsRow,
	SettingsScreen,
} from "@/components/settings";
import { BridgeHealthCard } from "@/components/settings/BridgeHealthCard";
import {
	fetchAvailableUpdate,
	type AppUpdateInfo,
} from "@/lib/appUpdates";
import { useConnectionStore } from "@/stores/useConnectionStore";
import packageJson from "../../package.json";

export default function SettingsIndexScreen() {
	const { disconnect, mode, isConnected } = useConnectionStore();
	const isCodex = mode === "codex";
	const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
	const [checkingUpdate, setCheckingUpdate] = useState(true);
	const platform = Platform.OS === "ios" ? "ios" : "android";

	useEffect(() => {
		let active = true;
		fetchAvailableUpdate(packageJson.version, platform)
			.then((info) => {
				if (active) setUpdateInfo(info);
			})
			.finally(() => {
				if (active) setCheckingUpdate(false);
			});
		return () => {
			active = false;
		};
	}, [platform]);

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

	const openUpdateTarget = (info: AppUpdateInfo) => {
		const targetUrl =
			platform === "android" ? info.downloadUrl : info.releaseUrl;
		void Linking.openURL(targetUrl).catch(() => {});
	};

	const handleCheckForUpdates = async () => {
		if (updateInfo) {
			openUpdateTarget(updateInfo);
			return;
		}
		setCheckingUpdate(true);
		const info = await fetchAvailableUpdate(packageJson.version, platform);
		setCheckingUpdate(false);
		if (!info) {
			Alert.alert("Codex Mobile", "You're running the latest version.");
			return;
		}
		setUpdateInfo(info);
		Alert.alert(
			`Update available: v${info.version}`,
			platform === "android"
				? "Download the signed APK and install it over this app to keep your data."
				: "Open the release page to download the updated iOS build.",
			[
				{ text: "Later", style: "cancel" },
				{
					text: "Update",
					onPress: () => openUpdateTarget(info),
				},
			],
		);
	};

	return (
		<SettingsScreen title="Settings" showClose>
			<BridgeHealthCard visible={isCodex && isConnected} />

			<SettingsGroup
				footer={
					isCodex
						? "Connection details are checked automatically. Recheck any time above."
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
				<SettingsRow
					title={updateInfo ? "Update available" : "Check for updates"}
					value={
						updateInfo
							? `v${updateInfo.version}`
							: checkingUpdate
								? "Checking..."
								: "Up to date"
					}
					onPress={() => {
						void handleCheckForUpdates();
					}}
				/>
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
