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
	kind: "desktop" | "terminal";
	recommended?: boolean;
	onPress: () => void;
}

function SetupChoice({ kind, recommended, onPress }: SetupChoiceProps) {
	const { colors, glass } = useTheme();
	const desktop = kind === "desktop";
	const accent = desktop ? colors.primary : colors.info;

	return (
		<Pressable
			onPress={onPress}
			accessibilityRole="button"
			accessibilityLabel={
				desktop
					? "Codex desktop plugin setup. Opens detailed installation steps."
					: "Terminal CLI setup. Opens detailed installation steps."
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
					{desktop ? (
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
							{desktop ? "Codex desktop plugin" : "Terminal CLI"}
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
									RECOMMENDED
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
						{desktop
							? "Install once. Run $codex-mobile-pair inside Codex to start pairing."
							: "Run one command. The Bridge prints the QR code and opens the same dashboard."}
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
						{desktop
							? "Detailed plugin install and one-line start"
							: "Node.js 22+ and a signed-in Codex CLI"}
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
						Starts Codex Bridge and opens the local pairing page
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
						QR and link include all available network routes
					</Text>
				</View>
			</View>
		</Pressable>
	);
}

export default function OnboardingIndex() {
	const insets = useSafeAreaInsets();
	const { colors, glass } = useTheme();

	function openSetup(mode: "desktop" | "terminal") {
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
							Pair this phone with Codex on your computer.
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
						Same Wi-Fi, OpenTunnel, Cloudflare, Serveo, Tailscale and Relay
						are bundled into one pairing QR.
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
					START ON YOUR COMPUTER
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
						Already started on the computer?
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
						Scan the QR shown by the plugin or terminal, or paste its pairing
						link.
					</Text>

					<View style={styles.quickActions}>
						<Button
							variant="primary"
							size="lg"
							onPress={() => router.push("/onboarding/scan")}
							style={{ width: "100%", flexDirection: "row", gap: 8 }}
						>
							<QrCodeIcon size={18} color={colors.primaryForeground} />
							<Button.Label>Scan pairing QR</Button.Label>
						</Button>
						<Button
							variant="outline"
							size="md"
							onPress={() => router.push("/onboarding/codex")}
							style={{ width: "100%" }}
						>
							<Button.Label>Paste pairing link or URL</Button.Label>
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
					accessibilityLabel="Use a legacy OpenChamber server"
				>
					<Text
						style={[
							typography.micro,
							{ color: colors.mutedForeground, textAlign: "center" },
						]}
					>
						Use a legacy OpenChamber server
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
