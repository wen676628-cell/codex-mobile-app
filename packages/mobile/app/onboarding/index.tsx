import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import {
	Image,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
	CheckIcon,
	ChevronRightIcon,
	CommandIcon,
	GlobeIcon,
	QrCodeIcon,
	SparkleIcon,
	TerminalIcon,
} from "@/components/icons";
import { Button } from "@/components/ui";
import brandIcon from "../../assets/icon.png";
import { Spacing, typography, useTheme } from "../../src/theme";

function BrandLogo({ size = 60 }: { size?: number }) {
	return (
		<Image
			source={brandIcon}
			style={{
				width: size,
				height: size,
				borderRadius: size * 0.24,
			}}
			resizeMode="cover"
		/>
	);
}

interface SetupChoiceProps {
	kind: "desktop" | "terminal" | "claude";
	recommended?: boolean;
	onPress: () => void;
}

function SetupChoice({ kind, recommended, onPress }: SetupChoiceProps) {
	const { colors, glass } = useTheme();
	const desktop = kind === "desktop";
	const claude = kind === "claude";
	const accent = claude ? "#D97757" : desktop ? colors.primary : colors.info;

	return (
		<Pressable
			onPress={onPress}
			accessibilityRole="button"
			accessibilityLabel={
				claude
					? "Claude Code 插件配对设置，打开详细安装步骤。"
					: desktop
						? "Codex 桌面插件配对设置，打开详细安装步骤。"
						: "终端 CLI 配对设置，打开详细安装步骤。"
			}
			style={({ pressed }) => [
				styles.choiceCard,
				{
					backgroundColor: colors.card,
					borderColor: glass.borderSubtle,
					transform: [{ scale: pressed ? 0.992 : 1 }],
					opacity: pressed ? 0.9 : 1,
				},
			]}
		>
			<View style={styles.choiceTopRow}>
				<View
					style={[
						styles.choiceIcon,
						{ backgroundColor: `${accent}1A` },
					]}
				>
					{claude ? (
						<CommandIcon size={24} color={accent} />
					) : desktop ? (
						<SparkleIcon size={24} color={accent} />
					) : (
						<TerminalIcon size={24} color={accent} />
					)}
				</View>
				<View style={styles.choiceCopy}>
					<View style={styles.choiceTitleRow}>
						<Text
							style={[
								typography.uiLabel,
								{
									color: colors.foreground,
									fontWeight: "700",
									fontSize: 16,
								},
							]}
						>
							{claude ? "Claude Code 插件" : desktop ? "Codex 桌面插件" : "终端 CLI"}
						</Text>
						{recommended ? (
							<View
								style={[
									styles.badge,
									{ backgroundColor: `${colors.success}1A` },
								]}
							>
								<Text
									style={[
										typography.micro,
										{
											color: colors.success,
											fontWeight: "700",
											fontSize: 10,
											letterSpacing: 0.3,
										},
									]}
								>
									推荐
								</Text>
							</View>
						) : null}
					</View>
					<Text
						style={[
							typography.meta,
							{
								color: colors.mutedForeground,
								lineHeight: 19,
								marginTop: 4,
							},
						]}
					>
						{claude
							? "安装一次后，在 Claude Code 里输入 /claude-mobile:pair 即可开始配对。"
							: desktop
								? "安装一次后，在 Codex 里输入 $codex-mobile-pair 即可开始配对。"
								: "运行一条命令，Bridge 会打印二维码并打开同一个配对页面。"}
					</Text>
				</View>
				<ChevronRightIcon size={18} color={colors.mutedForeground} />
			</View>

			<View
				style={[
					styles.choiceDivider,
					{ backgroundColor: glass.borderSubtle },
				]}
			/>

			<View style={styles.choiceFacts}>
				<View style={styles.factRow}>
					<CheckIcon size={14} color={colors.success} />
					<Text
						style={[
							typography.micro,
							{ color: colors.mutedForeground, flex: 1, lineHeight: 17 },
						]}
					>
						{claude
							? "把手机接到本机真实的 Claude Code 会话"
							: desktop
								? "详细的插件安装与一行命令启动步骤"
								: "需要 Node.js 22+ 和已登录的 Codex CLI"}
					</Text>
				</View>
				<View style={styles.factRow}>
					<CheckIcon size={14} color={colors.success} />
					<Text
						style={[
							typography.micro,
							{ color: colors.mutedForeground, flex: 1, lineHeight: 17 },
						]}
					>
						{claude ? "启动 Claude Code Bridge 并打开本机配对页" : "启动 Codex Bridge 并打开本机配对页"}
					</Text>
				</View>
				<View style={styles.factRow}>
					<CheckIcon size={14} color={colors.success} />
					<Text
						style={[
							typography.micro,
							{ color: colors.mutedForeground, flex: 1, lineHeight: 17 },
						]}
					>
						二维码和链接包含所有可用网络路线
					</Text>
				</View>
			</View>
		</Pressable>
	);
}

export default function OnboardingIndex() {
	const insets = useSafeAreaInsets();
	const { colors, glass } = useTheme();

	function openSetup(mode: "desktop" | "terminal" | "claude") {
		Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
		router.push({
			pathname: "/onboarding/computer",
			params: { mode },
		} as never);
	}

	return (
		<View style={[styles.container, { backgroundColor: colors.background }]}>
			<ScrollView
				contentContainerStyle={{
					paddingTop: insets.top + Spacing[4],
					paddingBottom: insets.bottom + Spacing[5],
					paddingHorizontal: Spacing[5],
				}}
				showsVerticalScrollIndicator={false}
			>
				<View style={styles.header}>
					<BrandLogo />
					<View style={{ flex: 1, minWidth: 0 }}>
						<Text
							style={[
								typography.h2,
								{ color: colors.foreground, fontSize: 24, lineHeight: 30 },
							]}
						>
							Codex Mobile
						</Text>
						<Text
							style={[
								typography.meta,
								{
									color: colors.mutedForeground,
									lineHeight: 19,
									marginTop: 4,
								},
							]}
						>
							让手机连接电脑上的 Codex 或 Claude Code。
						</Text>
					</View>
				</View>

				<View
					style={[
						styles.bridgePill,
						{
							backgroundColor: glass.thin,
							borderColor: glass.borderSubtle,
						},
					]}
				>
					<GlobeIcon size={14} color={colors.info} />
					<Text
						style={[
							typography.micro,
							{ color: colors.mutedForeground, flex: 1, lineHeight: 16 },
						]}
					>
						同一 Wi-Fi、OpenTunnel、Cloudflare、Serveo、Tailscale 与 Relay
						网络方案都合并在一个配对二维码里。
					</Text>
				</View>

				<Text
					style={[
						typography.micro,
						{
							color: colors.foreground,
							fontWeight: "700",
							letterSpacing: 0.7,
							marginTop: Spacing[5],
							marginBottom: Spacing[2],
						},
					]}
				>
					先在电脑上启动
				</Text>

				<View style={styles.choiceList}>
					<SetupChoice
						kind="desktop"
						recommended
						onPress={() => openSetup("desktop")}
					/>
					<SetupChoice
						kind="terminal"
						onPress={() => openSetup("terminal")}
					/>
					<SetupChoice
						kind="claude"
						onPress={() => openSetup("claude")}
					/>
				</View>

				<View
					style={[
						styles.existingCard,
						{
							backgroundColor: colors.card,
							borderColor: glass.borderSubtle,
						},
					]}
				>
					<Text
						style={[
							typography.uiLabel,
							{ color: colors.foreground, fontWeight: "600" },
						]}
					>
						电脑端已经启动了？
					</Text>
					<Text
						style={[
							typography.micro,
							{
								color: colors.mutedForeground,
								lineHeight: 17,
								marginTop: 4,
							},
						]}
					>
						扫描插件或终端显示的二维码，或粘贴它的配对链接。
					</Text>

					<View style={styles.quickActions}>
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
							variant="outline"
							size="md"
							onPress={() => router.push("/onboarding/codex")}
							style={{ width: "100%" }}
						>
							<Button.Label>粘贴配对链接或 URL</Button.Label>
						</Button>
					</View>
				</View>

				<Pressable
					onPress={() => {
						Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
						router.push("/onboarding/manual");
					}}
					style={({ pressed }) => [
						styles.legacyLink,
						pressed && { opacity: 0.55 },
					]}
					hitSlop={8}
					accessibilityRole="button"
					accessibilityLabel="使用旧版 OpenChamber 服务器"
				>
					<Text
						style={[
							typography.micro,
							{ color: colors.mutedForeground, textAlign: "center" },
						]}
					>
						使用旧版 OpenChamber 服务器
					</Text>
				</Pressable>
			</ScrollView>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
	},
	header: {
		flexDirection: "row",
		alignItems: "center",
		gap: Spacing[3],
	},
	bridgePill: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 8,
		borderWidth: 1,
		borderRadius: 14,
		paddingHorizontal: 12,
		paddingVertical: 10,
		marginTop: Spacing[4],
	},
	choiceList: {
		gap: 12,
	},
	choiceCard: {
		borderWidth: 1,
		borderRadius: 20,
		padding: 15,
		shadowColor: "#000",
		shadowOffset: { width: 0, height: 5 },
		shadowOpacity: 0.05,
		shadowRadius: 16,
		elevation: 2,
	},
	choiceTopRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
	},
	choiceIcon: {
		width: 46,
		height: 46,
		borderRadius: 14,
		alignItems: "center",
		justifyContent: "center",
	},
	choiceCopy: {
		flex: 1,
		minWidth: 0,
	},
	choiceTitleRow: {
		flexDirection: "row",
		alignItems: "center",
		flexWrap: "wrap",
		gap: 7,
	},
	badge: {
		borderRadius: 999,
		paddingHorizontal: 7,
		paddingVertical: 3,
	},
	choiceDivider: {
		height: StyleSheet.hairlineWidth,
		marginVertical: 12,
	},
	choiceFacts: {
		gap: 7,
	},
	factRow: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 8,
	},
	existingCard: {
		borderWidth: 1,
		borderRadius: 18,
		padding: 15,
		marginTop: Spacing[4],
	},
	quickActions: {
		gap: 8,
		marginTop: Spacing[3],
	},
	legacyLink: {
		alignItems: "center",
		paddingVertical: Spacing[4],
	},
});
