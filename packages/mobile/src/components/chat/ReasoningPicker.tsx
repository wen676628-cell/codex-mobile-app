import {
	Modal,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrainIcon, CheckIcon } from "@/components/icons";
import { fontStyle, Radius, Spacing, typography, useTheme } from "@/theme";
import { withOpacity } from "@/utils/colors";

interface ReasoningPickerProps {
	visible: boolean;
	options: string[];
	current?: string;
	onSelect: (effort: string) => void;
	onClose: () => void;
}

const EFFORT_COPY: Record<string, string> = {
	low: "快速回答，最少的规划。",
	medium: "速度与推理平衡。",
	high: "更多规划，谨慎修改。",
	max: "面向困难任务的深度推理。",
	xhigh: "面向困难任务的最大推理深度。",
	ultra: "更长时间的探索与检查。",
};

const EFFORT_LABELS: Record<string, string> = {
	low: "低",
	medium: "中",
	high: "高",
	max: "最高",
	xhigh: "极高",
	ultra: "极致",
};

function effortLabel(effort: string): string {
	return EFFORT_LABELS[effort] ?? effort;
}

export function ReasoningPicker({
	visible,
	options,
	current,
	onSelect,
	onClose,
}: ReasoningPickerProps) {
	const insets = useSafeAreaInsets();
	const { colors, glass } = useTheme();

	const getEffortColor = (effort: string) => {
		if (effort === "low") return colors.mutedForeground;
		if (effort === "medium") return colors.info;
		if (effort === "max" || effort === "xhigh" || effort === "ultra") {
			return colors.warning;
		}
		return colors.primary;
	};

	return (
		<Modal
			visible={visible}
			transparent
			animationType="fade"
			onRequestClose={onClose}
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
							{ backgroundColor: withOpacity(colors.mutedForeground, 0.5) },
						]}
					/>
					<View style={styles.header}>
						<View
							style={[
								styles.headerIcon,
								{ backgroundColor: colors.primaryMuted },
							]}
						>
							<BrainIcon size={20} color={colors.primary} />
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
								推理强度
							</Text>
							<Text
								style={[
									typography.micro,
									{ color: colors.mutedForeground, marginTop: 2 },
								]}
							>
								选择 Codex 回答前投入多少思考。
							</Text>
						</View>
					</View>

					<ScrollView
						style={styles.optionsScroll}
						contentContainerStyle={styles.options}
						showsVerticalScrollIndicator={false}
					>
						{options.map((option) => {
							const selected = option === current;
							const effortColor = getEffortColor(option);
							return (
								<Pressable
									key={option}
									onPress={() => onSelect(option)}
									accessibilityRole="button"
									accessibilityLabel={`${effortLabel(option)}推理强度。${
										EFFORT_COPY[option] ?? "自定义推理强度。"
									}`}
									accessibilityState={{ selected }}
									style={({ pressed }) => [
										styles.option,
										{
											backgroundColor: selected
												? glass.pillActive
												: pressed
													? glass.thin
													: "transparent",
											borderColor: selected
												? glass.border
												: "transparent",
											opacity: pressed ? 0.76 : 1,
										},
									]}
								>
									<View
										style={[
											styles.optionIcon,
											{
												backgroundColor: withOpacity(effortColor, 0.12),
											},
										]}
									>
										<BrainIcon size={18} color={effortColor} />
									</View>
									<View style={styles.optionCopy}>
										<Text
											style={[
												typography.uiLabel,
												fontStyle(selected ? "600" : "500"),
												{ color: colors.foreground },
											]}
										>
											{effortLabel(option)}
										</Text>
										<Text
											style={[
												typography.micro,
												{
													color: colors.mutedForeground,
													marginTop: 2,
													lineHeight: 16,
												},
											]}
										>
											{EFFORT_COPY[option] ??
												"该模型的自定义推理强度。"}
										</Text>
									</View>
									{selected && (
										<CheckIcon size={18} color={effortColor} />
									)}
								</Pressable>
							);
						})}
					</ScrollView>
				</Pressable>
			</Pressable>
		</Modal>
	);
}

const styles = StyleSheet.create({
	backdrop: {
		flex: 1,
		backgroundColor: "rgba(0,0,0,0.45)",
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
	options: {
		gap: Spacing[1.5],
	},
	optionsScroll: {
		maxHeight: 330,
	},
	option: {
		flexDirection: "row",
		alignItems: "center",
		gap: Spacing[3],
		minHeight: 54,
		paddingHorizontal: Spacing[2.5],
		paddingVertical: Spacing[2],
		borderRadius: Radius.xl,
		borderWidth: 1,
	},
	optionIcon: {
		width: 36,
		height: 36,
		borderRadius: Radius.lg,
		alignItems: "center",
		justifyContent: "center",
	},
	optionCopy: {
		flex: 1,
		minWidth: 0,
	},
});
