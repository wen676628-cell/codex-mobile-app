import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontStyle, typography, useTheme } from "@/theme";

interface ReasoningPickerProps {
	visible: boolean;
	options: string[];
	current?: string;
	onSelect: (effort: string) => void;
	onClose: () => void;
}

function effortLabel(effort: string): string {
	return effort.charAt(0).toUpperCase() + effort.slice(1);
}

export function ReasoningPicker({
	visible,
	options,
	current,
	onSelect,
	onClose,
}: ReasoningPickerProps) {
	const insets = useSafeAreaInsets();
	const { colors } = useTheme();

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
							borderColor: colors.border,
							paddingBottom: insets.bottom + 16,
						},
					]}
				>
					<Text
						style={[
							typography.uiLabel,
							fontStyle("600"),
							{ color: colors.foreground, marginBottom: 12 },
						]}
					>
						Reasoning Effort
					</Text>
					{options.map((option) => {
						const selected = option === current;
						return (
							<Pressable
								key={option}
								onPress={() => onSelect(option)}
								style={({ pressed }) => [
									styles.option,
									{
										backgroundColor: selected
											? `${colors.primary}1F`
											: "transparent",
									},
									pressed && { opacity: 0.7 },
								]}
							>
								<Text
									style={[
										typography.body,
										{
											color: selected ? colors.primary : colors.foreground,
											fontWeight: selected ? "600" : "400",
										},
									]}
								>
									{effortLabel(option)}
								</Text>
								{selected && (
									<Text style={{ color: colors.primary }}>✓</Text>
								)}
							</Pressable>
						);
					})}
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
		borderTopLeftRadius: 18,
		borderTopRightRadius: 18,
		borderWidth: 1,
		paddingHorizontal: 18,
		paddingTop: 18,
	},
	option: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 12,
		paddingVertical: 13,
		borderRadius: 10,
	},
});
