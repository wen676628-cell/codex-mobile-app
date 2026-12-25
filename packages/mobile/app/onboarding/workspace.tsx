import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
	ActivityIndicator,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeftIcon } from "@/components/icons";
import { codexRemoteApi } from "../../src/api/codexRemote";
import type { CodexWorkspace } from "../../src/api/codexRemoteCore";
import { agentLabel, bridgeLabel } from "../../src/lib/agentBrand";
import { useConnectionStore } from "../../src/stores/useConnectionStore";
import { Spacing, typography, useTheme } from "../../src/theme";

export default function WorkspaceScreen() {
	const insets = useSafeAreaInsets();
	const { colors } = useTheme();
	const { directory, setDirectory, isConnected, backend } = useConnectionStore();
	const [workspaces, setWorkspaces] = useState<CodexWorkspace[]>([]);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const loadWorkspaces = useCallback(async () => {
		setIsLoading(true);
		setError(null);
		try {
			setWorkspaces(await codexRemoteApi.getWorkspaces());
		} catch (err) {
			setError(
				err instanceof Error ? err.message : "加载工作区失败",
			);
		} finally {
			setIsLoading(false);
		}
	}, []);

	useEffect(() => {
		if (isConnected) {
			loadWorkspaces();
		} else {
			setIsLoading(false);
			setError(`请先连接 ${bridgeLabel(backend)}`);
		}
	}, [isConnected, loadWorkspaces]);

	const handleSelect = useCallback(
		async (workspace: CodexWorkspace) => {
			Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
			await setDirectory(workspace.path);
			Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
			router.replace("/(tabs)/chat");
		},
		[setDirectory],
	);

	return (
		<View style={[styles.container, { backgroundColor: colors.background }]}>
			<ScrollView
				contentContainerStyle={{
					paddingTop: insets.top + Spacing.md,
					paddingBottom: insets.bottom + Spacing.xl,
					paddingHorizontal: Spacing.lg,
				}}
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
					选择工作区
				</Text>
				<Text
					style={[
						typography.meta,
						{ color: colors.mutedForeground, marginTop: 8, lineHeight: 20 },
					]}
				>
					{`新的 ${agentLabel(backend)} 会话会在所选工作区中创建。`}
				</Text>

				{isLoading ? (
					<View style={styles.center}>
						<ActivityIndicator size="small" color={colors.primary} />
					</View>
				) : error ? (
					<View style={styles.center}>
						<Text
							style={[
								typography.meta,
								{ color: colors.destructive, textAlign: "center" },
							]}
						>
							{error}
						</Text>
					</View>
				) : workspaces.length === 0 ? (
					<View style={styles.center}>
						<Text
							style={[
								typography.meta,
								{ color: colors.mutedForeground, textAlign: "center" },
							]}
						>
							Bridge 暂时没有可用的工作区。
						</Text>
					</View>
				) : (
					<View style={styles.list}>
						{workspaces.map((workspace) => {
							const selected = workspace.path === directory;
							return (
								<Pressable
									key={workspace.id}
									onPress={() => handleSelect(workspace)}
									style={({ pressed }) => [
										styles.card,
										{
											backgroundColor: colors.card,
											borderColor: selected ? colors.primary : `${colors.border}66`,
										},
										pressed && { opacity: 0.75 },
									]}
								>
									<View style={styles.cardHeader}>
										<Text
											style={[
												typography.uiLabel,
												{ color: colors.foreground, fontWeight: "600", flex: 1 },
											]}
											numberOfLines={1}
										>
											{workspace.name}
										</Text>
										{selected && (
											<Text
												style={[
													typography.micro,
													{ color: colors.primary, fontWeight: "600" },
												]}
											>
												当前
											</Text>
										)}
									</View>
									<Text
										style={[
											typography.micro,
											{ color: colors.mutedForeground, marginTop: 6 },
										]}
										numberOfLines={2}
									>
										{workspace.path}
									</Text>
									<Text
										style={[
											typography.micro,
											{ color: colors.mutedForeground, marginTop: 8 },
										]}
									>
										{workspace.isGit
											? `${workspace.branch ?? "detached"}${workspace.dirty ? " · 有改动" : ""}`
											: "非 Git 工作区"}
									</Text>
								</Pressable>
							);
						})}
					</View>
				)}
			</ScrollView>
		</View>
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
	center: {
		minHeight: 180,
		alignItems: "center",
		justifyContent: "center",
	},
	list: {
		marginTop: 24,
		gap: 12,
	},
	card: {
		borderWidth: 1,
		borderRadius: 12,
		padding: 14,
	},
	cardHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
});
