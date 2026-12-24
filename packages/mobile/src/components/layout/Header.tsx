import { selectionAsync } from "expo-haptics";
import { useCallback } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { type ContextUsage, ContextUsageDisplay } from "@/components/chat";
import {
	ChatIcon,
	ChevronDownIcon,
	CodeIcon,
	FileIcon,
	GitBranchIcon,
	PlaylistAddIcon,
	SettingsIcon,
	TerminalIcon,
} from "@/components/icons";
import { IconButton } from "@/components/ui";
import { typography, useTheme } from "@/theme";
import { headerStyles } from "./Header.styles";

type MainTab = "chat" | "diff" | "files" | "terminal" | "git";

interface TabConfig {
	id: MainTab;
	label: string;
}

const tabs: TabConfig[] = [
	{ id: "chat", label: "聊天" },
	{ id: "diff", label: "差异" },
	{ id: "files", label: "文件" },
	{ id: "terminal", label: "终端" },
	{ id: "git", label: "Git" },
];

interface HeaderProps {
	activeTab: MainTab;
	onTabChange: (tab: MainTab) => void;
	visibleTabs?: MainTab[];
	onMenuPress: () => void;
	onSettingsPress: () => void;
	onSessionsPress?: () => void;
	hasUpdate?: boolean;
	contextUsage?: ContextUsage | null;
	diffFileCount?: number;
	/** Session title shown in the chat tab's single header bar. */
	sessionTitle?: string;
	sessionWorking?: boolean;
	sessionOnline?: boolean;
}

function getTabIcon(tabId: MainTab, color: string, size: number) {
	switch (tabId) {
		case "chat":
			return <ChatIcon color={color} size={size} />;
		case "diff":
			return <CodeIcon color={color} size={size} />;
		case "files":
			return <FileIcon color={color} size={size} />;
		case "terminal":
			return <TerminalIcon color={color} size={size} />;
		case "git":
			return <GitBranchIcon color={color} size={size} />;
	}
}

export function Header({
	activeTab,
	onTabChange,
	visibleTabs,
	onMenuPress,
	onSettingsPress,
	onSessionsPress,
	hasUpdate = false,
	contextUsage,
	diffFileCount = 0,
	sessionTitle,
	sessionWorking = false,
	sessionOnline = true,
}: HeaderProps) {
	const insets = useSafeAreaInsets();
	const { colors, glass } = useTheme();
	const sessionDotColor = sessionWorking
		? colors.primary
		: sessionOnline
			? colors.success
			: colors.mutedForeground;
	const tabsToShow = tabs.filter(
		(tab) => !visibleTabs || visibleTabs.includes(tab.id),
	);
	// When the session pill takes the left side, drop the active tab label so a
	// narrow phone never squeezes the tabs off screen.
	const showActiveTabLabel = tabsToShow.length <= 3 && !sessionTitle;

	const showContextUsage =
		activeTab === "chat" && contextUsage && contextUsage.totalTokens > 0;

	const handleTabPress = useCallback(
		(tabId: MainTab) => {
			selectionAsync().catch(() => {});
			onTabChange(tabId);
		},
		[onTabChange],
	);

	return (
		<View
			className={headerStyles.container({})}
			style={{
				backgroundColor: glass.regular,
				borderBottomColor: glass.borderSubtle,
				borderBottomWidth: 1,
				paddingTop: insets.top,
			}}
		>
			<View className={headerStyles.content({})}>
				{/* Left section: Sessions button + context usage */}
				<View
				className={headerStyles.leftSection({})}
				style={{ flexShrink: 1, minWidth: 0 }}
			>
					{sessionTitle ? (
						<Pressable
							onPress={onSessionsPress || onMenuPress}
							accessibilityRole="button"
							accessibilityLabel={`当前会话：${sessionTitle}。打开会话列表。`}
							style={({ pressed }) => ({
								flexDirection: "row",
								alignItems: "center",
								gap: 6,
								height: 36,
								paddingHorizontal: 10,
								borderRadius: 14,
								backgroundColor: glass.thin,
								maxWidth: 130, flexShrink: 1,
								opacity: pressed ? 0.7 : 1,
							})}
						>
							<View
								style={{
									width: 7,
									height: 7,
									borderRadius: 4,
									backgroundColor: sessionDotColor,
								}}
							/>
							<Text
								numberOfLines={1}
								style={[
									typography.uiLabel,
									{ color: colors.foreground, flexShrink: 1 },
								]}
							>
								{sessionTitle}
							</Text>
							<ChevronDownIcon size={12} color={colors.mutedForeground} />
						</Pressable>
					) : (
						<IconButton
							icon={<PlaylistAddIcon color={colors.mutedForeground} size={20} />}
							variant="ghost"
							size="icon-sm"
							onPress={onSessionsPress || onMenuPress}
							accessibilityLabel="会话"
							style={{
								backgroundColor: glass.thin,
								borderRadius: 14,
							}}
						/>
					)}
					{showContextUsage && (
						<ContextUsageDisplay usage={contextUsage} size="compact" />
					)}
				</View>

				{/* Right section: Tabs + settings */}
				<View className={headerStyles.rightSection({})}>
					{/* Tabs group */}
					<View className="flex-row items-center" style={{ gap: 2 }}>
						{tabsToShow.map((tab) => {
							const isActive = activeTab === tab.id;
							const showDiffDot = tab.id === "diff" && diffFileCount > 0;
							const showLabel = isActive && showActiveTabLabel;

							return (
								<Pressable
									key={tab.id}
									onPress={() => handleTabPress(tab.id)}
									className={headerStyles.tabButton({ isActive })}
									style={({ pressed }) => [
										{
											// Icon (20) + gap (5) + label + padding; CJK glyphs are ~14px wide.
											width: showLabel
												? 41 + tab.label.length * 14
												: 40,
											borderRadius: 12,
											backgroundColor: isActive
												? glass.pillActive
												: pressed
													? glass.pill
													: "transparent",
											borderWidth: isActive ? 1 : 0,
											borderColor: glass.borderSubtle,
										},
									]}
									hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
									accessibilityLabel={tab.label}
									accessibilityRole="tab"
									accessibilityState={{ selected: isActive }}
								>
									<View
										className={headerStyles.tabContent({})}
										style={{
											flexDirection: "row",
											alignItems: "center",
											gap: 5,
										}}
									>
										{getTabIcon(
											tab.id,
											isActive ? colors.foreground : colors.mutedForeground,
											20,
										)}
										{showLabel ? (
											<Text
												style={[
													typography.micro,
													{
														color: colors.foreground,
														fontWeight: "600",
													},
												]}
												numberOfLines={1}
											>
												{tab.label}
											</Text>
										) : null}
										{/* Dot indicator for diff tab when there are changes */}
										{showDiffDot && (
											<View
												className={headerStyles.changeDot({})}
												style={{ backgroundColor: colors.primary }}
											/>
										)}
									</View>
									{isActive && (
										<View
											style={{
												position: "absolute",
												bottom: 3,
												width: 16,
												height: 2.5,
												borderRadius: 2,
												backgroundColor: colors.primary,
											}}
										/>
									)}
								</Pressable>
							);
						})}
					</View>

					{/* Settings button */}
					<View className={headerStyles.tabContent({})}>
						<IconButton
							icon={<SettingsIcon color={colors.mutedForeground} size={20} />}
							variant="ghost"
							size="icon-sm"
							onPress={onSettingsPress}
							accessibilityLabel="设置"
						/>
						{hasUpdate && (
							<View
								className={headerStyles.updateDot({})}
								style={{ backgroundColor: colors.primary }}
							/>
						)}
					</View>
				</View>
			</View>
		</View>
	);
}

export default Header;
