import { LinearGradient } from "expo-linear-gradient";
import {
	Image,
	Pressable,
	ScrollView,
	Text,
	useWindowDimensions,
	View,
} from "react-native";
import {
	BrainIcon,
	BookOpenIcon,
	ChevronRightIcon,
	CodeIcon,
	FolderIcon,
	ListCheckIcon,
	SparkleIcon,
} from "@/components/icons";
import { Fonts, Radius, Spacing, typography, useTheme } from "@/theme";
import { withOpacity, OPACITY } from "@/utils/colors";
import { agentLabel } from "@/lib/agentBrand";
import { useConnectionStore } from "@/stores/useConnectionStore";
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

function ContextChip({
	label,
	value,
	compact,
}: {
	label: string;
	value: string;
	compact: boolean;
}) {
	const { colors, glass } = useTheme();
	return (
		<View
			style={{
				flexDirection: "row",
				alignItems: "center",
				gap: compact ? 4 : 5,
				paddingHorizontal: compact ? 7 : 10,
				paddingVertical: compact ? 4 : 6,
				borderRadius: Radius.full,
				borderWidth: 1,
				borderColor: glass.borderSubtle,
				backgroundColor: glass.thin,
				maxWidth: "100%",
			}}
		>
			{label === "Workspace" ? (
				<FolderIcon size={12} color={colors.mutedForeground} />
			) : label === "Model" ? (
				<SparkleIcon size={12} color={colors.mutedForeground} />
			) : (
				<BrainIcon size={12} color={colors.mutedForeground} />
			)}
			<Text
				style={[
					typography.micro,
					{ color: colors.mutedForeground, textTransform: "uppercase" },
				]}
			>
				{label === "Workspace" ? "工作区" : label === "Model" ? "模型" : "推理强度"}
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
	compact,
}: {
	item: QuickStart;
	onPress: () => void;
	compact: boolean;
}) {
	const { colors, glass } = useTheme();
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
			accessibilityLabel={`${item.title}。${item.description}。点击后填入输入框。`}
			style={({ pressed }) => ({
				flexDirection: "row",
				alignItems: "center",
				gap: compact ? Spacing[2] : Spacing[3],
				paddingVertical: compact ? Spacing[1.5] : Spacing[3],
				paddingRight: compact ? Spacing[2] : Spacing[3],
				paddingLeft: compact ? Spacing[3] : Spacing[4],
				borderWidth: 1,
				borderRadius: compact ? 14 : 18,
				borderColor: glass.borderSubtle,
				backgroundColor: pressed ? colors.muted : colors.card,
				opacity: pressed ? 0.78 : 1,
				transform: [{ scale: pressed ? 0.992 : 1 }],
				shadowColor: colors.foreground,
				shadowOffset: { width: 0, height: 3 },
				shadowOpacity: 0.05,
				shadowRadius: 10,
				elevation: 2,
			})}
		>
			<View
				style={{
					position: "absolute",
					left: 0,
					top: 12,
					bottom: 12,
					width: 3,
					borderRadius: 2,
					backgroundColor: accent,
				}}
			/>
			<View
				style={{
					width: compact ? 34 : 40,
					height: compact ? 34 : 40,
					borderRadius: compact ? 10 : 12,
					alignItems: "center",
					justifyContent: "center",
					backgroundColor: withOpacity(accent, OPACITY.active),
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
						{
							color: colors.mutedForeground,
							marginTop: 2,
							lineHeight: 16,
						},
					]}
					numberOfLines={compact ? 1 : 2}
				>
					{compact ? item.compactDescription : item.description}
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
	const { colors, glass } = useTheme();
	const backend = useConnectionStore((state) => state.backend);
	const { height } = useWindowDimensions();
	const compact = height < 700;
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
				paddingHorizontal: compact ? Spacing[3] : Spacing[5],
				paddingTop: compact ? Spacing[2] : Spacing[5],
				paddingBottom: compact ? Spacing[2] : Spacing[5],
			}}
			showsVerticalScrollIndicator={false}
			keyboardShouldPersistTaps="handled"
		>
			{compact ? (
				<LinearGradient
					colors={[colors.card, colors.background]}
					start={{ x: 0, y: 0 }}
					end={{ x: 1, y: 1 }}
					style={{
						flexDirection: "row",
						alignItems: "center",
						gap: Spacing[2],
						padding: Spacing[2],
						borderWidth: 1,
						borderColor: glass.borderSubtle,
						borderRadius: Radius["2xl"],
					}}
				>
					<Image
						source={require("../../../assets/icon.png")}
						style={{
							width: 38,
							height: 38,
							borderRadius: 11,
							borderWidth: 1,
							borderColor: glass.border,
						}}
						resizeMode="cover"
					/>
					<View style={{ flex: 1, minWidth: 0 }}>
						<Text
							style={[
								typography.uiLabel,
								{
									color: colors.foreground,
									fontFamily: Fonts.semiBold,
									fontSize: 15,
									lineHeight: 19,
								},
							]}
						>
							想让 {agentLabel(backend)} 做什么？
						</Text>
						<Text
							style={[
								typography.micro,
								{
									color: colors.mutedForeground,
									marginTop: 1,
									fontSize: 11,
									lineHeight: 14,
								},
							]}
						>
							选一个快捷开始，或直接输入。
						</Text>
					</View>
				</LinearGradient>
			) : (
				<LinearGradient
					colors={[colors.card, colors.background]}
					start={{ x: 0, y: 0 }}
					end={{ x: 1, y: 1 }}
					style={{
						alignItems: "center",
						paddingHorizontal: Spacing[4],
						paddingVertical: Spacing[5],
						borderWidth: 1,
						borderColor: glass.borderSubtle,
						borderRadius: 24,
						shadowColor: colors.foreground,
						shadowOffset: { width: 0, height: 8 },
						shadowOpacity: 0.05,
						shadowRadius: 22,
						elevation: 3,
					}}
				>
					<Image
						source={require("../../../assets/icon.png")}
						style={{
							width: 64,
							height: 64,
							borderRadius: 18,
							borderWidth: 1,
							borderColor: glass.border,
						}}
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
						想让 {agentLabel(backend)} 做什么？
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
						开始一项任务，或点下面的快捷开始；发送前都可以继续修改。
					</Text>
				</LinearGradient>
			)}

			{contextItems.length > 0 && (
				<View
					style={{
						flexDirection: "row",
						flexWrap: "wrap",
						justifyContent: compact ? "flex-start" : "center",
						gap: compact ? Spacing[1] : Spacing[1.5],
						marginTop: compact ? Spacing[2] : Spacing[4],
					}}
				>
					{contextItems.map((item) => (
						<ContextChip
							key={item.label}
							label={item.label}
							value={item.value}
							compact={compact}
						/>
					))}
				</View>
			)}

			<View
				style={{
					marginTop: compact ? Spacing[2] : Spacing[5],
					gap: compact ? Spacing[1.5] : Spacing[2],
				}}
			>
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
						快捷开始
					</Text>
					<Text style={[typography.micro, { color: colors.mutedForeground }]}>
						点击填入
					</Text>
				</View>
				{CODEX_QUICK_STARTS.map((item) => (
					<QuickStartCard
						key={item.id}
						item={item}
						compact={compact}
						onPress={() => onQuickStart?.(item.prompt)}
					/>
				))}
			</View>
		</ScrollView>
	);
}
