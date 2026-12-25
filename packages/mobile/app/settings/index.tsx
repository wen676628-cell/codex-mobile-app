import * as Linking from "expo-linking";
import { router } from "expo-router";
import { useEffect } from "react";
import { Alert } from "react-native";
import {
	SettingsGroup,
	SettingsRow,
	SettingsScreen,
} from "@/components/settings";
import { BridgeHealthCard } from "@/components/settings/BridgeHealthCard";
import { bridgeLabel } from "@/lib/agentBrand";
import { useAppUpdateStore } from "@/stores/useAppUpdateStore";
import { useConnectionStore } from "@/stores/useConnectionStore";
import packageJson from "../../package.json";

export default function SettingsIndexScreen() {
	const { disconnect, mode, isConnected, backend } = useConnectionStore();
	const isCodex = mode === "codex";
	const updateInfo = useAppUpdateStore((state) => state.update);
	const updateStatus = useAppUpdateStore((state) => state.status);
	const upToDate = useAppUpdateStore((state) => state.upToDate);
	const checkForUpdates = useAppUpdateStore((state) => state.check);
	const openUpdateDialog = useAppUpdateStore((state) => state.openDialog);

	useEffect(() => {
		const state = useAppUpdateStore.getState();
		if (!state.update) {
			void state.check();
		}
	}, []);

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

	const handleCheckForUpdates = async () => {
		if (updateInfo) {
			openUpdateDialog();
			return;
		}
		await checkForUpdates({ manual: true });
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
							: updateStatus === "checking"
								? "检查中…"
								: updateStatus === "downloading"
									? "下载中…"
									: upToDate
										? "已是最新版本"
										: undefined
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
