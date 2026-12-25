import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
	CheckIcon,
	ChevronLeftIcon,
	CommandIcon,
	CloudIcon,
	CopyIcon,
	GlobeIcon,
	QrCodeIcon,
	SparkleIcon,
	TerminalIcon,
} from "@/components/icons";
import { Button } from "@/components/ui";
import {
	buildPairingSetupScript,
	CODEX_NETWORK_ROUTES,
	getPairingSetupGuide,
	type PairingSetupMode,
} from "../../src/components/onboarding/codexPairingGuide";
import { FontFamilyMono, Spacing, typography, useTheme } from "../../src/theme";

function BackButton() {
	const { colors } = useTheme();

	return (
		<Pressable
			onPress={() => router.back()}
			style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.6 }]}
			hitSlop={8}
			accessibilityRole="button"
			accessibilityLabel="返回"
		>
			<ChevronLeftIcon size={18} color={colors.foreground} />
			<Text style={[typography.uiLabel, { color: colors.foreground }]}>
				返回
			</Text>
		</Pressable>
	);
}

export default function PairingSetupScreen() {
	const insets = useSafeAreaInsets();
	const { colors, glass } = useTheme();
	const params = useLocalSearchParams<{ mode?: string }>();
	const initialMode: PairingSetupMode =
		params.mode === "terminal"
			? "terminal"
			: params.mode === "claude"
				? "claude"
				: "desktop";
	const [mode, setMode] = useState<PairingSetupMode>(initialMode);
	const [copiedKey, setCopiedKey] = useState<string | null>(null);
	const guide = getPairingSetupGuide(mode);

	async function copyText(key: string, text: string) {
		await Clipboard.setStringAsync(text);
		Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
		setCopiedKey(key);
		setTimeout(() => {
			setCopiedKey((current) => (current === key ? null : current));
		}, 1600);
	}

	function selectMode(nextMode: PairingSetupMode) {
		Haptics.selectionAsync();
		setMode(nextMode);
		setCopiedKey(null);
	}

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
				<BackButton />

				<View
					style={[
						styles.heroIcon,
						{ backgroundColor: `${colors.primary}1A` },
					]}
				>
					{mode === "claude" ? (
						<CommandIcon size={28} color={colors.primary} />
					) : mode === "desktop" ? (
						<SparkleIcon size={28} color={colors.primary} />
					) : (
						<TerminalIcon size={28} color={colors.primary} />
					)}
				</View>

				<Text
					style={[
						typography.micro,
						{
							color: colors.primary,
							fontWeight: "700",
							letterSpacing: 0.9,
							marginTop: Spacing[3],
						},
					]}
				>
					{guide.eyebrow}
				</Text>
				<Text
					style={[
						typography.h2,
						{
							color: colors.foreground,
							marginTop: Spacing[1],
							lineHeight: 32,
						},
					]}
				>
					{guide.title}
				</Text>
				<Text
					style={[
						typography.meta,
						{
							color: colors.mutedForeground,
							marginTop: Spacing[2],
							lineHeight: 21,
						},
					]}
				>
					{guide.summary}
				</Text>

				<View
					style={[
						styles.modeTabs,
						{
							backgroundColor: colors.muted,
							borderColor: glass.borderSubtle,
						},
					]}
					accessibilityRole="tablist"
				>
					{(["desktop", "terminal", "claude"] as const).map((item) => {
						const active = mode === item;
						return (
							<Pressable
								key={item}
								onPress={() => selectMode(item)}
								style={[
									styles.modeTab,
									active && {
										backgroundColor: colors.card,
										borderColor: glass.border,
									},
								]}
								accessibilityRole="tab"
								accessibilityState={{ selected: active }}
								accessibilityLabel={
									item === "claude"
										? "Claude Code 插件"
										: item === "desktop"
											? "Codex 桌面插件"
											: "终端 CLI"
								}
							>
								{item === "claude" ? (
									<CommandIcon
										size={16}
										color={active ? colors.foreground : colors.mutedForeground}
									/>
								) : item === "desktop" ? (
									<SparkleIcon
										size={16}
										color={active ? colors.foreground : colors.mutedForeground}
									/>
								) : (
									<TerminalIcon
										size={16}
										color={active ? colors.foreground : colors.mutedForeground}
									/>
								)}
								<Text
									style={[
										typography.uiLabel,
										{
											color: active
												? colors.foreground
												: colors.mutedForeground,
											fontWeight: active ? "600" : "400",
										},
									]}
								>
									{item === "claude"
										? "Claude Code"
										: item === "desktop"
											? "桌面插件"
											: "终端"}
								</Text>
							</Pressable>
						);
					})}
				</View>

				<View style={styles.stepsHeader}>
					<Text
						style={[
							typography.uiLabel,
							{ color: colors.foreground, fontWeight: "600" },
						]}
					>
						在电脑上完成设置
					</Text>
					<Text style={[typography.micro, { color: colors.mutedForeground }]}>
						{guide.steps.length} 步
					</Text>
				</View>

				<View style={styles.steps}>
					{guide.steps.map((step, index) => {
						const key = `${mode}-${step.id}`;
						const copied = copiedKey === key;
						return (
							<View
								key={step.id}
								style={[
									styles.stepCard,
									{
										backgroundColor: colors.card,
										borderColor: glass.borderSubtle,
									},
								]}
							>
								<View style={styles.stepHeader}>
									<View
										style={[
											styles.stepNumber,
											{ backgroundColor: `${colors.primary}1A` },
										]}
									>
										<Text
											style={[
												typography.uiLabel,
												{
													color: colors.primary,
													fontWeight: "700",
												},
											]}
										>
											{index + 1}
										</Text>
									</View>
									<Text
										style={[
											typography.uiLabel,
											{
												color: colors.foreground,
												fontWeight: "600",
												flex: 1,
											},
										]}
									>
										{step.title}
									</Text>
								</View>
								<Text
									style={[
										typography.micro,
										{
											color: colors.mutedForeground,
											lineHeight: 19,
											marginTop: Spacing[2],
										},
									]}
								>
									{step.description}
								</Text>

								{step.command ? (
									<View
										style={[
											styles.codeBlock,
											{
												backgroundColor: colors.muted,
												borderColor: glass.borderSubtle,
											},
										]}
									>
										<Text
											selectable
											style={[styles.codeText, { color: colors.foreground }]}
										>
											{step.command}
										</Text>
										<Pressable
											onPress={() => copyText(key, step.command ?? "")}
											style={({ pressed }) => [
												styles.copyButton,
												{
													backgroundColor: `${colors.background}CC`,
													borderColor: glass.borderSubtle,
												},
												pressed && { opacity: 0.65 },
											]}
											hitSlop={6}
											accessibilityRole="button"
											accessibilityLabel={`复制第 ${index + 1} 步命令`}
										>
											{copied ? (
												<CheckIcon size={14} color={colors.success} />
											) : (
												<CopyIcon size={14} color={colors.foreground} />
											)}
											<Text
												style={[
													typography.micro,
													{ color: colors.foreground, fontWeight: "600" },
												]}
											>
												{copied ? "已复制" : "复制"}
											</Text>
										</Pressable>
									</View>
								) : null}

								{step.note ? (
									<Text
										style={[
											typography.micro,
											{
												color: colors.mutedForeground,
												lineHeight: 18,
												marginTop: Spacing[2],
											},
										]}
									>
										{step.note}
									</Text>
								) : null}
							</View>
						);
					})}
				</View>

				<View
					style={[
						styles.routesCard,
						{
							backgroundColor: colors.card,
							borderColor: glass.borderSubtle,
						},
					]}
				>
					<View style={styles.routesTitleRow}>
						<View
							style={[
								styles.routesIcon,
								{ backgroundColor: `${colors.info}1A` },
							]}
						>
							<GlobeIcon size={18} color={colors.info} />
						</View>
						<View style={{ flex: 1, minWidth: 0 }}>
							<Text
								style={[
									typography.uiLabel,
									{ color: colors.foreground, fontWeight: "600" },
								]}
							>
								所有网络路线都在一个配对链接里
							</Text>
							<Text
								style={[
									typography.micro,
									{
										color: colors.mutedForeground,
										marginTop: 3,
										lineHeight: 17,
									},
								]}
							>
								扫一次码，手机会自动选择可用路线。
							</Text>
						</View>
					</View>

					<View style={styles.routeList}>
						{CODEX_NETWORK_ROUTES.map((route, index) => (
							<View
								key={route.id}
								style={[
									styles.routeRow,
									index > 0 && {
										borderTopColor: glass.borderSubtle,
										borderTopWidth: StyleSheet.hairlineWidth,
									},
								]}
							>
								{route.id === "cloudflare" || route.id === "serveo" ? (
									<CloudIcon
										size={14}
										color={colors.mutedForeground}
									/>
								) : route.id === "relay" ? (
									<GlobeIcon
										size={14}
										color={colors.mutedForeground}
									/>
								) : (
									<QrCodeIcon
										size={14}
										color={colors.mutedForeground}
									/>
								)}
								<View style={{ flex: 1, minWidth: 0 }}>
									<Text
										style={[
											typography.micro,
											{ color: colors.foreground, fontWeight: "600" },
										]}
									>
										{route.label}
									</Text>
									<Text
										style={[
											typography.micro,
											{
												color: colors.mutedForeground,
												marginTop: 1,
												lineHeight: 16,
											},
										]}
									>
										{route.description}
									</Text>
								</View>
							</View>
						))}
					</View>
				</View>

				{mode !== "claude" && (
				<Button
					variant="outline"
					size="md"
					onPress={() =>
						copyText(`all-${mode}`, buildPairingSetupScript(mode))
					}
					style={styles.copyAllButton}
				>
					{copiedKey === `all-${mode}` ? (
						<CheckIcon size={16} color={colors.success} />
					) : (
						<CopyIcon size={16} color={colors.foreground} />
					)}
					<Button.Label>
						{copiedKey === `all-${mode}`
							? "已复制全部设置命令"
							: `复制全部${mode === "desktop" ? "插件" : "CLI"}命令`}
					</Button.Label>
				</Button>
				)}

				<View style={styles.actionArea}>
					<Button
						variant="primary"
						size="lg"
						onPress={() => router.push("/onboarding/scan")}
						style={{ width: "100%", flexDirection: "row", gap: 8 }}
					>
						<QrCodeIcon size={18} color={colors.primaryForeground} />
						<Button.Label>扫描配对二维码</Button.Label>
					</Button>
					<Button
						variant="ghost"
						size="md"
						onPress={() => router.push("/onboarding/codex")}
						style={{ width: "100%" }}
					>
						<Button.Label>改为粘贴配对链接</Button.Label>
					</Button>
				</View>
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
	heroIcon: {
		width: 54,
		height: 54,
		borderRadius: 16,
		alignItems: "center",
		justifyContent: "center",
		marginTop: Spacing[4],
	},
	modeTabs: {
		flexDirection: "row",
		borderWidth: 1,
		borderRadius: 14,
		padding: 4,
		gap: 4,
		marginTop: Spacing[5],
	},
	modeTab: {
		flex: 1,
		minHeight: 44,
		borderRadius: 10,
		borderWidth: 1,
		borderColor: "transparent",
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 7,
	},
	stepsHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		marginTop: Spacing[5],
		marginBottom: Spacing[2],
	},
	steps: {
		gap: 12,
	},
	stepCard: {
		borderWidth: 1,
		borderRadius: 18,
		padding: 14,
	},
	stepHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
	},
	stepNumber: {
		width: 28,
		height: 28,
		borderRadius: 14,
		alignItems: "center",
		justifyContent: "center",
	},
	codeBlock: {
		borderWidth: 1,
		borderRadius: 12,
		padding: 11,
		marginTop: Spacing[3],
		gap: 9,
	},
	codeText: {
		fontFamily: FontFamilyMono.regular,
		fontSize: 12,
		lineHeight: 18,
	},
	copyButton: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 5,
		alignSelf: "flex-end",
		borderWidth: 1,
		borderRadius: 8,
		paddingHorizontal: 10,
		minHeight: 34,
	},
	routesCard: {
		borderWidth: 1,
		borderRadius: 18,
		padding: 14,
		marginTop: Spacing[4],
	},
	routesTitleRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
	},
	routesIcon: {
		width: 36,
		height: 36,
		borderRadius: 11,
		alignItems: "center",
		justifyContent: "center",
	},
	routeList: {
		marginTop: 12,
	},
	routeRow: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 9,
		paddingVertical: 8,
	},
	copyAllButton: {
		marginTop: Spacing[4],
		flexDirection: "row",
		gap: 8,
	},
	actionArea: {
		gap: 8,
		marginTop: Spacing[4],
	},
});
