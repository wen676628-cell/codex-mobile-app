import * as Haptics from "expo-haptics";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import {
	ChevronDownIcon,
	FolderIcon,
} from "@/components/icons";
import { Fonts, typography, useTheme } from "@/theme";
import { OPACITY, withOpacity } from "@/utils/colors";

interface ChatSessionBarProps {
	workspaceName: string;
	sessionTitle: string;
	isConnected: boolean;
	isWorking: boolean;
	onPress: () => void;
}

export function ChatSessionBar({
	workspaceName,
	sessionTitle,
	isConnected,
	isWorking,
	onPress,
}: ChatSessionBarProps) {
	const { colors, glass } = useTheme();
	const statusColor = isWorking
		? colors.primary
		: isConnected
			? colors.success
			: colors.mutedForeground;

	return (
		<Pressable
			onPress={() => {
				Haptics.selectionAsync();
				onPress();
			}}
			accessibilityRole="button"
			accessibilityLabel={`${sessionTitle}. ${workspaceName}. ${isWorking ? "Working" : isConnected ? "Connected" : "Offline"}. Open sessions.`}
			style={({ pressed }) => [
				styles.container,
				{
					borderBottomColor: glass.borderSubtle,
					opacity: pressed ? 0.72 : 1,
				},
			]}
		>
			<View
				style={[
					styles.projectIcon,
					{ backgroundColor: withOpacity(colors.primary, OPACITY.light) },
				]}
			>
				<FolderIcon size={15} color={colors.primary} />
			</View>

			<View style={styles.copy}>
				<Text
					numberOfLines={1}
					style={[
						typography.micro,
						styles.workspace,
						{ color: colors.mutedForeground },
					]}
				>
					{workspaceName}
				</Text>
				<View style={styles.titleRow}>
					<Text
						numberOfLines={1}
						style={[
							typography.uiLabel,
							{
								color: colors.foreground,
								fontFamily: Fonts.semiBold,
								flexShrink: 1,
							},
						]}
					>
						{sessionTitle}
					</Text>
					<ChevronDownIcon size={13} color={colors.mutedForeground} />
				</View>
			</View>

			<View
				style={[
					styles.statusPill,
					{
						backgroundColor: withOpacity(statusColor, OPACITY.light),
						borderColor: withOpacity(statusColor, 0.24),
					},
				]}
			>
				{isWorking ? (
					<ActivityIndicator
						size="small"
						color={statusColor}
						style={styles.spinner}
					/>
				) : (
					<View style={[styles.dot, { backgroundColor: statusColor }]} />
				)}
				<Text
					style={[
						typography.micro,
						{ color: statusColor, fontFamily: Fonts.medium },
					]}
				>
					{isWorking ? "Working" : isConnected ? "Connected" : "Offline"}
				</Text>
			</View>
		</Pressable>
	);
}

const styles = StyleSheet.create({
	container: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		minHeight: 52,
		paddingHorizontal: 14,
		paddingVertical: 8,
		borderBottomWidth: StyleSheet.hairlineWidth,
	},
	projectIcon: {
		width: 32,
		height: 32,
		borderRadius: 10,
		alignItems: "center",
		justifyContent: "center",
	},
	copy: {
		flex: 1,
		minWidth: 0,
		gap: 1,
	},
	workspace: {
		textTransform: "uppercase",
		letterSpacing: 0.55,
		fontSize: 9,
		lineHeight: 12,
	},
	titleRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		minWidth: 0,
	},
	statusPill: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		borderWidth: 1,
		borderRadius: 999,
		paddingHorizontal: 8,
		paddingVertical: 5,
	},
	dot: {
		width: 6,
		height: 6,
		borderRadius: 3,
	},
	spinner: {
		transform: [{ scale: 0.62 }],
		marginHorizontal: -3,
	},
});
