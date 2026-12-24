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
import { bridgeLabel } from "@/lib/agentBrand";
import { useConnectionStore } from "@/stores/useConnectionStore";
import packageJson from "../../package.json";

export default function SettingsIndexScreen() {
	const { disconnect, mode, isConnected, backend } = useConnectionStore();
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
			"断开连接",
			"确定要断开与服务器的连接吗？",
			[
				{ text: "取消", style: "cancel" },
				{
					text: "断开连接",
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
			Alert.alert("Codex Mobile", "你已经在使用最新版本。");
			return;
		}
		setUpdateInfo(info);
		Alert.alert(
			`发现新版本：v${info.version}`,
			platform === "android"
				? "下载已签名 APK 并覆盖安装，保留现有数据。"
				: "打开发布页下载更新后的 iOS 安装包。",
			[
				{ text: "稍后", style: "cancel" },
				{
					text: "更新",
					onPress: () => openUpdateTarget(info),
				},
			],
		);
	};

	return (
		<SettingsScreen title="设置" showClose>
			<BridgeHealthCard visible={isCodex && isConnected} />

			<SettingsGroup
				footer={
					isCodex
						? "连接信息会自动检查，也可以随时点击上方重新检查。"
						: undefined
				}
			>
				<SettingsRow
					title={isCodex ? bridgeLabel(backend) : "连接"}
					onPress={() =>
						router.push(
							isCodex ? "/onboarding/codex" : "/settings/connection",
						)
					}
				/>
				{!isCodex && (
					<>
						<SettingsRow
							title="智能体"
							onPress={() => router.push("/settings/agents")}
						/>
						<SettingsRow
							title="命令"
							onPress={() => router.push("/settings/commands")}
						/>
						<SettingsRow
							title="技能"
							onPress={() => router.push("/settings/skills")}
						/>
						<SettingsRow
							title="服务商"
							onPress={() => router.push("/settings/providers")}
						/>
						<SettingsRow
							title="Git 身份"
							onPress={() => router.push("/settings/git")}
						/>
					</>
				)}
				<SettingsRow
					title="外观"
					onPress={() => router.push("/settings/appearance")}
				/>
				{!isCodex && (
					<SettingsRow
						title="偏好设置"
						onPress={() => router.push("/settings/preferences")}
					/>
				)}
			</SettingsGroup>

			<SettingsGroup>
				<SettingsRow
					title={updateInfo ? "有可用更新" : "检查更新"}
					value={
						updateInfo
							? `v${updateInfo.version}`
							: checkingUpdate
								? "检查中…"
								: "已是最新版本"
					}
					onPress={() => {
						void handleCheckForUpdates();
					}}
				/>
				<SettingsRow title="版本" value={packageJson.version} />
				<SettingsRow title="GitHub" onPress={handleOpenGitHub} />
			</SettingsGroup>

			<SettingsGroup>
				<SettingsRow
					title="断开连接"
					destructive
					onPress={handleDisconnect}
				/>
			</SettingsGroup>
		</SettingsScreen>
	);
}
