import { Text, View } from "react-native";
import { XIcon } from "@/components/icons";
import { IconButton } from "@/components/ui";
import { fontStyle, typography, useTheme } from "@/theme";

interface SheetHeaderProps {
	title?: string;
	onClose: () => void;
}

export function SheetHeader({ title, onClose }: SheetHeaderProps) {
	const { colors } = useTheme();

	return (
		<View className="flex-row justify-between items-center px-3 pt-1 pb-1">
			<View style={{ width: 36 }} />
			<Text
				style={[
					typography.uiHeader,
					fontStyle("600"),
					{ color: colors.foreground },
				]}
				numberOfLines={1}
			>
				{title ?? ""}
			</Text>
			<IconButton
				icon={<XIcon color={colors.mutedForeground} size={18} />}
				variant="ghost"
				size="icon-sm"
				onPress={onClose}
				accessibilityLabel="Close"
			/>
		</View>
	);
}
