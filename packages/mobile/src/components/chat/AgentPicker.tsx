import * as Haptics from "expo-haptics";
import { useCallback, useMemo } from "react";
import {
	Modal,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
	AiAgentIcon,
	CheckIcon,
	ChevronRightIcon,
	XIcon,
} from "@/components/icons";
import { fontStyle, Radius, Spacing, typography, useTheme } from "@/theme";
import { withOpacity } from "@/utils/colors";

export interface Agent {
	name: string;
	description?: string;
	mode?: "primary" | "subagent" | "all";
}

interface AgentPickerProps {
	agents: Agent[];
	currentAgentName?: string;
	onAgentChange: (agentName: string) => void;
	visible: boolean;
	onClose: () => void;
}

function getAgentColor(name: string, palette: string[]): string {
	let hash = 0;
	for (let i = 0; i < name.length; i++) {
		hash = name.charCodeAt(i) + ((hash << 5) - hash);
	}
	return palette[Math.abs(hash) % palette.length];
}

export function AgentPicker({
	agents,
	currentAgentName,
	onAgentChange,
	visible,
	onClose,
}: AgentPickerProps) {
	const { colors, glass } = useTheme();
	const insets = useSafeAreaInsets();
	const agentPalette = [
		colors.info,
		colors.success,
		colors.warning,
		colors.destructive,
		colors.primary,
	];

	const primaryAgents = useMemo(
		() =>
			agents.filter(
				(agent) =>
					agent.mode === "primary" || agent.mode === "all" || !agent.mode,
			),
		[agents],
	);

	const handleAgentSelect = useCallback(
		(agentName: string) => {
			Haptics.selectionAsync().catch(() => {});
			onAgentChange(agentName);
			onClose();
		},
		[onAgentChange, onClose],
	);

	return (
		<Modal
			visible={visible}
			transparent
			animationType="fade"
			onRequestClose={onClose}
			statusBarTranslucent
		>
			<Pressable style={styles.backdrop} onPress={onClose}>
				<Pressable
					onPress={(event) => event.stopPropagation()}
					style={[
						styles.sheet,
						{
							backgroundColor: colors.card,
							borderColor: glass.border,
							paddingBottom: insets.bottom + 16,
						},
					]}
				>
					<View
						style={[
							styles.handle,
							{
								backgroundColor: withOpacity(
									colors.mutedForeground,
									0.5,
								),
							},
						]}
					/>

					<View style={styles.header}>
						<View
							style={[
								styles.headerIcon,
								{ backgroundColor: colors.primaryMuted },
							]}
						>
							<AiAgentIcon size={20} color={colors.primary} />
						</View>
						<View style={styles.headerCopy}>
							<Text
								accessibilityRole="header"
								style={[
									typography.uiLabel,
									fontStyle("600"),
									{ color: colors.foreground },
								]}
							>
								Select agent
							</Text>
							<Text
								style={[
									typography.micro,
									{ color: colors.mutedForeground, marginTop: 2 },
								]}
							>
								Choose which agent should handle this session.
							</Text>
						</View>
						<Pressable
							onPress={onClose}
							hitSlop={10}
							accessibilityRole="button"
							accessibilityLabel="Close agent picker"
							style={({ pressed }) => ({
								width: 40,
								height: 40,
								borderRadius: 20,
								alignItems: "center",
								justifyContent: "center",
								backgroundColor: pressed ? glass.pill : glass.thin,
								borderWidth: 1,
								borderColor: glass.borderSubtle,
							})}
						>
							<XIcon size={18} color={colors.mutedForeground} />
						</Pressable>
					</View>

					<ScrollView
						style={styles.list}
						contentContainerStyle={styles.listContent}
						showsVerticalScrollIndicator={false}
					>
						{primaryAgents.length === 0 ? (
							<View
								style={[
									styles.empty,
									{
										backgroundColor: glass.thin,
										borderColor: glass.borderSubtle,
									},
								]}
							>
								<Text
									style={[
										typography.meta,
										{ color: colors.mutedForeground },
									]}
								>
									No agents are available for this session.
								</Text>
							</View>
						) : (
							primaryAgents.map((agent) => {
								const isSelected = agent.name === currentAgentName;
								const agentColor = getAgentColor(
									agent.name,
									agentPalette,
								);
								const displayName =
									agent.name.charAt(0).toUpperCase() +
									agent.name.slice(1);
								return (
									<Pressable
										key={agent.name}
										onPress={() => handleAgentSelect(agent.name)}
										accessibilityRole="button"
										accessibilityLabel={`${displayName} agent${
											agent.description
												? `. ${agent.description}`
												: ""
										}`}
										accessibilityState={{ selected: isSelected }}
										style={({ pressed }) => ({
											flexDirection: "row",
											alignItems: "center",
											gap: Spacing[3],
											minHeight: 62,
											paddingHorizontal: Spacing[3],
											paddingVertical: Spacing[2.5],
											borderRadius: Radius.xl,
											borderWidth: 1,
											borderColor: isSelected
												? agentColor
												: glass.borderSubtle,
											backgroundColor: isSelected
												? withOpacity(agentColor, 0.1)
												: pressed
													? glass.pill
													: glass.thin,
											opacity: pressed ? 0.78 : 1,
										})}
									>
										<View
											style={{
												width: 38,
												height: 38,
												borderRadius: Radius.lg,
												alignItems: "center",
												justifyContent: "center",
												backgroundColor: withOpacity(
													agentColor,
													0.12,
												),
											}}
										>
											<AiAgentIcon
												size={19}
												color={agentColor}
											/>
										</View>
										<View style={styles.agentCopy}>
											<Text
												style={[
													typography.uiLabel,
													fontStyle(isSelected ? "600" : "500"),
													{ color: colors.foreground },
												]}
											>
												{displayName}
											</Text>
											{agent.description && (
												<Text
													style={[
														typography.micro,
														{
															color: colors.mutedForeground,
															marginTop: 2,
															lineHeight: 16,
														},
													]}
													numberOfLines={2}
												>
													{agent.description}
												</Text>
											)}
										</View>
										{isSelected ? (
											<CheckIcon size={18} color={agentColor} />
										) : (
											<ChevronRightIcon
												size={16}
												color={colors.mutedForeground}
											/>
										)}
									</Pressable>
								);
							})
						)}
					</ScrollView>
				</Pressable>
			</Pressable>
		</Modal>
	);
}

const styles = StyleSheet.create({
	backdrop: {
		flex: 1,
		backgroundColor: "rgba(15, 18, 24, 0.42)",
		justifyContent: "flex-end",
	},
	sheet: {
		borderTopLeftRadius: Radius["3xl"],
		borderTopRightRadius: Radius["3xl"],
		borderWidth: 1,
		paddingHorizontal: Spacing[4],
		paddingTop: Spacing[2],
	},
	handle: {
		alignSelf: "center",
		width: 44,
		height: 4,
		borderRadius: Radius.full,
		marginBottom: Spacing[3],
	},
	header: {
		flexDirection: "row",
		alignItems: "center",
		gap: Spacing[3],
		marginBottom: Spacing[3],
	},
	headerIcon: {
		width: 40,
		height: 40,
		borderRadius: Radius.xl,
		alignItems: "center",
		justifyContent: "center",
	},
	headerCopy: {
		flex: 1,
		minWidth: 0,
	},
	list: {
		maxHeight: 390,
	},
	listContent: {
		gap: Spacing[2],
		paddingBottom: 2,
	},
	agentCopy: {
		flex: 1,
		minWidth: 0,
	},
	empty: {
		borderWidth: 1,
		borderRadius: Radius.xl,
		padding: Spacing[4],
		alignItems: "center",
	},
});
