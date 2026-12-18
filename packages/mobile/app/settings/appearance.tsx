import {
	warmSandDarkTheme,
	warmSandLightTheme,
} from "@openchamber/shared/themes";
import * as Haptics from "expo-haptics";
import {
	Pressable,
	StyleSheet,
	Text,
	useWindowDimensions,
	View,
} from "react-native";
import { SettingsScreen } from "@/components/settings";
import {
	Fonts,
	FontSizes,
	Radius,
	Spacing,
	type ThemeStyle,
	useTheme,
	useThemeMode,
	useThemeStyle,
} from "@/theme";
import type { ThemeMode } from "@/theme/ThemeProvider";
import { getInkPreview } from "@/theme/inkTheme";

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
	{ value: "system", label: "System" },
	{ value: "light", label: "Light" },
	{ value: "dark", label: "Dark" },
];

function ThemeModeSelector() {
	const { colors, glass } = useTheme();
	const { themeMode, setThemeMode } = useThemeMode();

	return (
		<View
			style={[
				styles.segmentedControl,
				{
					backgroundColor: glass.thin,
					borderColor: glass.borderSubtle,
				},
			]}
		>
			{THEME_OPTIONS.map((option) => {
				const isSelected = themeMode === option.value;
				return (
					<Pressable
						key={option.value}
						onPress={() => {
							Haptics.selectionAsync().catch(() => {});
							setThemeMode(option.value);
						}}
						accessibilityRole="button"
						accessibilityLabel={`Use ${option.label} appearance`}
						accessibilityState={{ selected: isSelected }}
						style={[
							styles.segment,
							isSelected && [
								styles.segmentSelected,
								{
									backgroundColor: colors.primary,
									shadowColor: colors.foreground,
								},
							],
						]}
					>
						<Text
							style={[
								styles.segmentLabel,
								{
									color: isSelected ? colors.primaryForeground : colors.foreground,
								},
							]}
						>
							{option.label}
						</Text>
					</Pressable>
				);
			})}
		</View>
	);
}

const STYLE_OPTIONS: {
	value: ThemeStyle;
	label: string;
	description: string;
	badge: string;
}[] = [
	{
		value: "ink",
		label: "Codex Ink",
		description:
			"Neutral ink surfaces, crisp monochrome controls, and layered glass.",
		badge: "Ekko Studio inspired",
	},
	{
		value: "sand",
		label: "Warm Sand",
		description:
			"The original OpenChamber golden-sand palette with warm cards.",
		badge: "Classic",
	},
];

function ThemeStyleSelector({ compact }: { compact: boolean }) {
	const { colors, glass, isDark, themeStyle } = useTheme();
	const { setThemeStyle } = useThemeStyle();
	const inkPreview = getInkPreview(isDark);
	const warm = isDark ? warmSandDarkTheme : warmSandLightTheme;
	const previews = {
		ink: [
			inkPreview.background,
			inkPreview.card,
			inkPreview.primary,
			inkPreview.border,
		],
		sand: [
			warm.colors.surface.background,
			warm.colors.surface.elevated,
			warm.colors.primary.base,
			warm.colors.interactive.border,
		],
	};

	return (
		<View style={styles.styleList}>
			{STYLE_OPTIONS.map((option) => {
				const isSelected = themeStyle === option.value;
				return (
					<Pressable
						key={option.value}
						onPress={() => {
							Haptics.selectionAsync().catch(() => {});
							setThemeStyle(option.value);
						}}
						accessibilityRole="button"
						accessibilityLabel={`${option.label} visual theme. ${option.description}`}
						accessibilityState={{ selected: isSelected }}
						style={({ pressed }) => [
							styles.styleCard,
							{
								gap: compact ? Spacing[2] : Spacing[3],
								minHeight: compact ? 80 : 92,
								padding: compact ? Spacing[2.5] : Spacing[3],
								borderRadius: compact ? 16 : Radius["2xl"],
								backgroundColor: isSelected ? colors.card : glass.thin,
								borderColor: isSelected ? colors.primary : glass.borderSubtle,
								opacity: pressed ? 0.78 : 1,
							},
						]}
					>
						<View
							style={[
								styles.previewTile,
								{
									width: compact ? 48 : 60,
									height: compact ? 48 : 60,
									padding: compact ? 6 : 8,
									borderRadius: compact ? 12 : 14,
									backgroundColor: previews[option.value][0],
									borderColor: previews[option.value][3],
								},
							]}
						>
							<View
								style={[
									styles.previewCard,
									{
										height: compact ? 24 : 28,
										paddingHorizontal: compact ? 5 : 6,
										backgroundColor: previews[option.value][1],
										borderColor: previews[option.value][3],
									},
								]}
							>
								<View
									style={[
										styles.previewLine,
										{ backgroundColor: previews[option.value][3] },
									]}
								/>
								<View
									style={[
										styles.previewLineShort,
										{ backgroundColor: previews[option.value][3] },
									]}
								/>
							</View>
							<View
								style={[
									styles.previewAccent,
									{
										width: compact ? 10 : 12,
										height: compact ? 10 : 12,
										borderRadius: compact ? 5 : 6,
										right: compact ? 5 : 7,
										bottom: compact ? 5 : 7,
										backgroundColor: previews[option.value][2],
									},
								]}
							/>
						</View>

						<View style={styles.styleText}>
							<View style={styles.styleTitleRow}>
								<Text
									style={[
										styles.styleLabel,
										{
											color: colors.foreground,
											fontSize: compact ? 13 : FontSizes.uiLabel,
										},
									]}
								>
									{option.label}
								</Text>
								<View
									style={[
										styles.badge,
										{
											backgroundColor: isSelected
												? colors.primaryMuted
												: glass.pill,
										},
									]}
								>
									<Text
										style={[
											styles.badgeText,
											{ color: isSelected ? colors.foreground : colors.mutedForeground },
										]}
									>
										{option.badge}
									</Text>
								</View>
							</View>
							<Text
								style={[
									styles.styleDescription,
									{
										color: colors.mutedForeground,
										fontSize: compact ? 11 : FontSizes.meta,
										lineHeight: compact ? 15 : 18,
									},
								]}
							>
								{option.description}
							</Text>
						</View>

						<View
							style={[
								styles.radio,
								{ borderColor: isSelected ? colors.primary : colors.border },
							]}
						>
							{isSelected && (
								<View
									style={[
										styles.radioDot,
										{ backgroundColor: colors.primary },
									]}
								/>
							)}
						</View>
					</Pressable>
				);
			})}
		</View>
	);
}

export default function AppearanceScreen() {
	const { colors } = useTheme();
	const { width } = useWindowDimensions();
	const compact = width < 360;

	return (
		<SettingsScreen title="Appearance">
			<View style={styles.section}>
				<Text style={[styles.sectionHeader, { color: colors.mutedForeground }]}>
					Theme Mode
				</Text>
				<ThemeModeSelector />
			</View>

			<View style={styles.section}>
				<Text style={[styles.sectionHeader, { color: colors.mutedForeground }]}>
					Visual Theme
				</Text>
				<Text style={[styles.sectionHint, { color: colors.mutedForeground }]}>
					Surface language for cards, navigation, and the composer. Theme Mode
					still controls light and dark.
				</Text>
				<ThemeStyleSelector compact={compact} />
			</View>
		</SettingsScreen>
	);
}

const styles = StyleSheet.create({
	section: {
		paddingHorizontal: Spacing[4],
		paddingTop: Spacing[6],
	},
	sectionHeader: {
		fontSize: FontSizes.meta,
		fontFamily: Fonts.medium,
		textTransform: "uppercase",
		letterSpacing: 0.5,
		marginBottom: Spacing[3],
	},
	sectionHint: {
		fontSize: FontSizes.meta,
		fontFamily: Fonts.regular,
		lineHeight: 18,
		marginTop: -Spacing[1.5],
		marginBottom: Spacing[3],
	},
	segmentedControl: {
		flexDirection: "row",
		borderRadius: Radius.xl,
		borderWidth: 1,
		padding: 4,
		gap: 4,
	},
	segment: {
		flex: 1,
		minHeight: 44,
		paddingVertical: 8,
		paddingHorizontal: 12,
		alignItems: "center",
		justifyContent: "center",
		borderRadius: 10,
	},
	segmentSelected: {
		shadowOffset: { width: 0, height: 1 },
		shadowOpacity: 0.1,
		shadowRadius: 2,
		elevation: 2,
	},
	segmentLabel: {
		fontSize: FontSizes.uiLabel,
		fontFamily: Fonts.medium,
	},
	styleList: {
		gap: Spacing[3],
	},
	styleCard: {
		flexDirection: "row",
		alignItems: "center",
		gap: Spacing[3],
		minHeight: 92,
		padding: Spacing[3],
		borderWidth: 1,
		borderRadius: Radius["2xl"],
	},
	previewTile: {
		width: 60,
		height: 60,
		borderWidth: 1,
		borderRadius: 14,
		padding: 8,
		justifyContent: "center",
	},
	previewCard: {
		height: 28,
		borderWidth: 1,
		borderRadius: 7,
		paddingHorizontal: 6,
		justifyContent: "center",
		gap: 4,
	},
	previewLine: {
		height: 2,
		width: 24,
		borderRadius: 1,
		opacity: 0.65,
	},
	previewLineShort: {
		height: 2,
		width: 14,
		borderRadius: 1,
		opacity: 0.4,
	},
	previewAccent: {
		position: "absolute",
		right: 7,
		bottom: 7,
		width: 12,
		height: 12,
		borderRadius: 6,
	},
	styleText: {
		flex: 1,
		minWidth: 0,
	},
	styleTitleRow: {
		flexDirection: "row",
		alignItems: "center",
		flexWrap: "wrap",
		gap: 6,
	},
	styleLabel: {
		fontSize: FontSizes.uiLabel,
		fontFamily: Fonts.semiBold,
	},
	badge: {
		paddingHorizontal: 7,
		paddingVertical: 3,
		borderRadius: Radius.full,
	},
	badgeText: {
		fontSize: 10,
		fontFamily: Fonts.medium,
	},
	styleDescription: {
		fontSize: FontSizes.meta,
		fontFamily: Fonts.regular,
		lineHeight: 18,
		marginTop: 4,
	},
	radio: {
		width: 22,
		height: 22,
		borderRadius: 11,
		borderWidth: 1.5,
		alignItems: "center",
		justifyContent: "center",
	},
	radioDot: {
		width: 10,
		height: 10,
		borderRadius: 5,
	},
});
