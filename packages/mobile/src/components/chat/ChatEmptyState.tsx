import { Image, Pressable, ScrollView, Text, View } from "react-native";
import {
	BookOpenIcon,
	ChevronRightIcon,
	CodeIcon,
	ListCheckIcon,
} from "@/components/icons";
import { Radius, Spacing, typography, useTheme } from "@/theme";
import { withOpacity, OPACITY } from "@/utils/colors";
import {
	CODEX_QUICK_STARTS,
	type QuickStart,
	type QuickStartId,
} from "./quickStarts";

export interface ChatEmptyContext {
	workspaceName?: string;
	modelName?: string;
	reasoningEffort?: string;
}

interface ChatEmptyStateProps {
	context?: ChatEmptyContext;
	onQuickStart?: (prompt: string) => void;
}

function QuickStartIcon({
	id,
	color,
}: {
	id: QuickStartId;
	color: string;
}) {
	if (id === "review") return <CodeIcon size={18} color={color} />;
	if (id === "tests") return <ListCheckIcon size={18} color={color} />;
	return <BookOpenIcon size={18} color={color} />;
}

function ContextChip({ label, value }: { label: string; value: string }) {
	const { colors } = useTheme();
	return (
		<View
			style={{
				flexDirection: "row",
				alignItems: "center",
				gap: 5,
				paddingHorizontal: 9,
				paddingVertical: 5,
				borderRadius: Radius.full,
				backgroundColor: withOpacity(colors.foreground, OPACITY.light),
				maxWidth: "100%",
			}}
		>
			<Text
				style={[
					typography.micro,
					{ color: colors.mutedForeground, textTransform: "uppercase" },
				]}
			>
				{label}
			</Text>
			<Text
				style={[typography.micro, { color: colors.foreground, fontWeight: "600" }]}
				numberOfLines={1}
			>
				{value}
			</Text>
		</View>
	);
}

function QuickStartCard({
	item,
	onPress,
}: {
	item: QuickStart;
	onPress: () => void;
}) {
	const { colors } = useTheme();
	const accent =
		item.id === "review"
			? colors.info
			: item.id === "plan"
				? colors.primary
				: colors.success;

	return (
		<Pressable
			onPress={onPress}
			accessibilityRole="button"
			accessibilityLabel={`${item.title}. ${item.description}. Prefills the message composer.`}
			style={({ pressed }) => ({
				flexDirection: "row",
				alignItems: "center",
				gap: Spacing[3],
				padding: Spacing[3],
				borderWidth: 1,
				borderRadius: Radius.lg,
				borderColor: withOpacity(colors.border, OPACITY.strong),
				backgroundColor: pressed ? colors.muted : colors.card,
			})}
		>
			<View
				style={{
					width: 36,
					height: 36,
					borderRadius: Radius.md,
					alignItems: "center",
					justifyContent: "center",
					backgroundColor: withOpacity(accent, OPACITY.emphasized),
				}}
			>
				<QuickStartIcon id={item.id} color={accent} />
			</View>
			<View style={{ flex: 1, minWidth: 0 }}>
				<Text
					style={[
						typography.uiLabel,
						{ color: colors.foreground, fontWeight: "600" },
					]}
					numberOfLines={1}
				>
					{item.title}
				</Text>
				<Text
					style={[
						typography.micro,
						{ color: colors.mutedForeground, marginTop: 2 },
					]}
					numberOfLines={1}
				>
					{item.description}
				</Text>
			</View>
			<ChevronRightIcon size={16} color={colors.mutedForeground} />
		</Pressable>
	);
}

export function ChatEmptyState({
	context,
	onQuickStart,
}: ChatEmptyStateProps) {
	const { colors } = useTheme();
	const contextItems = [
		context?.workspaceName ? { label: "Workspace", value: context.workspaceName } : null,
		context?.modelName ? { label: "Model", value: context.modelName } : null,
		context?.reasoningEffort
			? { label: "Effort", value: context.reasoningEffort }
			: null,
	].filter((item): item is { label: string; value: string } => Boolean(item));

	return (
		<ScrollView
			style={{ flex: 1 }}
			contentContainerStyle={{
				flexGrow: 1,
				paddingHorizontal: Spacing[5],
				paddingTop: Spacing[5],
				paddingBottom: Spacing[5],
			}}
			showsVerticalScrollIndicator={false}
			keyboardShouldPersistTaps="handled"
		>
			<View style={{ alignItems: "center" }}>
				<Image
					source={require("../../../assets/icon.png")}
					style={{ width: 64, height: 64, borderRadius: 16 }}
					resizeMode="cover"
				/>
				<Text
					style={[
						typography.h2,
						{
							color: colors.foreground,
							marginTop: Spacing[3],
							textAlign: "center",
						},
					]}
				>
					What should Codex work on?
				</Text>
				<Text
					style={[
						typography.meta,
						{
							color: colors.mutedForeground,
							marginTop: Spacing[1],
							textAlign: "center",
						},
					]}
				>
					Start a focused task or choose a quick start. You can edit it before sending.
				</Text>
			</View>

			{contextItems.length > 0 && (
				<View
					style={{
						flexDirection: "row",
						flexWrap: "wrap",
						justifyContent: "center",
						gap: Spacing[1.5],
						marginTop: Spacing[4],
					}}
				>
					{contextItems.map((item) => (
						<ContextChip
							key={item.label}
							label={item.label}
							value={item.value}
						/>
					))}
				</View>
			)}

			<View style={{ marginTop: Spacing[5], gap: Spacing[2] }}>
				<View
					style={{
						flexDirection: "row",
						alignItems: "center",
						justifyContent: "space-between",
						marginBottom: 2,
					}}
				>
					<Text
						style={[
							typography.uiLabel,
							{ color: colors.foreground, fontWeight: "600" },
						]}
					>
						Quick starts
					</Text>
					<Text style={[typography.micro, { color: colors.mutedForeground }]}>
						Prefills only
					</Text>
				</View>
				{CODEX_QUICK_STARTS.map((item) => (
					<QuickStartCard
						key={item.id}
						item={item}
						onPress={() => onQuickStart?.(item.prompt)}
					/>
				))}
			</View>
		</ScrollView>
	);
}
