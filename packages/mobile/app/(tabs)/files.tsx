import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
	ActivityIndicator,
	FlatList,
	Pressable,
	RefreshControl,
	StyleSheet,
	Text,
	TextInput,
	View,
} from "react-native";
import { Button } from "@/components/ui";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
	type FileListEntry,
	type FileSearchResult,
	filesApi,
} from "../../src/api";
import {
	ArrowUpIcon,
	CheckIcon,
	ChevronRightIcon,
	CopyIcon,
	FileIcon,
	FolderIcon,
	SearchIcon,
	XIcon,
} from "../../src/components/icons";
import { IconButton } from "../../src/components/ui";
import { useConnectionStore } from "../../src/stores/useConnectionStore";
import { typography, useTheme } from "../../src/theme";

function getFileColor(
	extension: string | undefined,
	colors: { code: string; config: string; doc: string; default: string },
): string {
	const isCode = [
		"ts",
		"tsx",
		"js",
		"jsx",
		"py",
		"go",
		"rs",
		"rb",
		"java",
		"c",
		"cpp",
		"h",
	].includes(extension || "");
	const isConfig = ["json", "yaml", "yml", "toml", "xml", "env"].includes(
		extension || "",
	);
	const isDoc = ["md", "txt", "doc", "pdf"].includes(extension || "");

	return isCode
		? colors.code
		: isConfig
			? colors.config
			: isDoc
				? colors.doc
				: colors.default;
}

function getPathName(path: string): string {
	const normalized = path.replace(/\\/g, "/").replace(/\/+$/, "");
	return normalized.split("/").pop() || path;
}

function getRelativePath(path: string, root: string): string {
	const normalizedPath = path.replace(/\\/g, "/");
	const normalizedRoot = root.replace(/\\/g, "/").replace(/\/+$/, "");
	if (normalizedPath === normalizedRoot) return "";
	if (normalizedPath.startsWith(`${normalizedRoot}/`)) {
		return normalizedPath.slice(normalizedRoot.length + 1);
	}
	return normalizedPath;
}

function getParentDirectory(path: string, fallback: string): string {
	const normalized = path.replace(/\\/g, "/").replace(/\/+$/, "");
	const slashIndex = normalized.lastIndexOf("/");
	if (slashIndex <= 0) return fallback;
	const parent = normalized.slice(0, slashIndex);
	return parent.endsWith(":") ? `${parent}/` : parent;
}

function FileItem({
	item,
	onPress,
}: {
	item: FileListEntry;
	onPress: () => void;
}) {
	const { colors } = useTheme();
	const extension = item.name.split(".").pop()?.toLowerCase();

	const fileColors = {
		code: colors.info,
		config: colors.primary,
		doc: colors.success,
		default: colors.mutedForeground,
	};

	return (
		<Pressable
			onPress={onPress}
			style={({ pressed }) => [
				styles.fileItem,
				{ borderBottomColor: colors.border },
				pressed && { backgroundColor: colors.muted },
			]}
		>
			{item.isDirectory ? (
				<FolderIcon size={20} color={colors.primary} />
			) : (
				<FileIcon size={20} color={getFileColor(extension, fileColors)} />
			)}
			<Text
				style={[typography.uiLabel, { color: colors.foreground, flex: 1 }]}
				numberOfLines={1}
			>
				{item.name}
			</Text>
			{item.isDirectory && (
				<ChevronRightIcon size={16} color={colors.mutedForeground} />
			)}
		</Pressable>
	);
}

function FileSearchItem({
	item,
	rootPath,
	isCopied,
	onOpen,
	onCopy,
}: {
	item: FileSearchResult;
	rootPath: string;
	isCopied: boolean;
	onOpen: () => void;
	onCopy: () => void;
}) {
	const { colors } = useTheme();
	const name = getPathName(item.path);
	const extension = name.split(".").pop()?.toLowerCase();
	const fileColors = {
		code: colors.info,
		config: colors.primary,
		doc: colors.success,
		default: colors.mutedForeground,
	};

	return (
		<View
			style={[
				styles.searchResult,
				{ borderBottomColor: colors.border },
			]}
		>
			<Pressable
				onPress={onOpen}
				style={({ pressed }) => [
					styles.searchResultMain,
					pressed && { backgroundColor: colors.muted },
				]}
				accessibilityLabel={`打开 ${name} 所在文件夹`}
			>
				<FileIcon size={20} color={getFileColor(extension, fileColors)} />
				<View style={{ flex: 1, minWidth: 0 }}>
					<Text
						style={[
							typography.uiLabel,
							{ color: colors.foreground, fontWeight: "600" },
						]}
						numberOfLines={1}
					>
						{name}
					</Text>
					<Text
						style={[
							typography.micro,
							{ color: colors.mutedForeground, marginTop: 2 },
						]}
						numberOfLines={1}
					>
						{getRelativePath(item.path, rootPath)}
					</Text>
				</View>
				<ChevronRightIcon size={16} color={colors.mutedForeground} />
			</Pressable>
			<IconButton
				icon={
					isCopied ? (
						<CheckIcon size={16} color={colors.success} />
					) : (
						<CopyIcon size={16} color={colors.mutedForeground} />
					)
				}
				variant="ghost"
				size="icon-sm"
				onPress={onCopy}
				accessibilityLabel={isCopied ? "路径已复制" : `复制 ${name} 的路径`}
			/>
		</View>
	);
}

function PathBreadcrumb({
	path,
	rootPath,
	onNavigate,
}: {
	path: string;
	rootPath: string;
	onNavigate: (path: string) => void;
}) {
	const { colors } = useTheme();
	const relativePath = path.startsWith(rootPath)
		? path.slice(rootPath.length)
		: path;

	const parts = relativePath.split("/").filter(Boolean);

	return (
		<View style={[styles.breadcrumb, { borderBottomColor: colors.border }]}>
			<Pressable onPress={() => onNavigate(rootPath)}>
				<Text style={[typography.meta, { color: colors.primary }]}>~</Text>
			</Pressable>
			{parts.map((part, index) => {
				const fullPath = rootPath + "/" + parts.slice(0, index + 1).join("/");

				return (
					<View key={fullPath} style={styles.breadcrumbPart}>
						<Text style={[typography.meta, { color: colors.mutedForeground }]}>
							/
						</Text>
						<Pressable onPress={() => onNavigate(fullPath)}>
							<Text style={[typography.meta, { color: colors.primary }]}>
								{part}
							</Text>
						</Pressable>
					</View>
				);
			})}
		</View>
	);
}

export default function FilesScreen() {
	const insets = useSafeAreaInsets();
	const { colors } = useTheme();
	const { isConnected, directory, mode } = useConnectionStore();
	const directoryRoute: "/onboarding/workspace" | "/onboarding/directory" =
		mode === "codex" ? "/onboarding/workspace" : "/onboarding/directory";

	const [currentPath, setCurrentPath] = useState<string>(directory || "/");
	const [entries, setEntries] = useState<FileListEntry[]>([]);
	const [isLoading, setIsLoading] = useState(true);
	const [isRefreshing, setIsRefreshing] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [isSearchMode, setIsSearchMode] = useState(false);
	const [searchQuery, setSearchQuery] = useState("");
	const [searchResults, setSearchResults] = useState<FileSearchResult[]>([]);
	const [isSearching, setIsSearching] = useState(false);
	const [searchError, setSearchError] = useState<string | null>(null);
	const [searchAttempt, setSearchAttempt] = useState(0);
	const [copiedPath, setCopiedPath] = useState<string | null>(null);
	const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	const loadDirectory = useCallback(
		async (path: string) => {
			if (!isConnected) {
				setError("未连接");
				setIsLoading(false);
				return;
			}

			try {
				setError(null);
				const result = await filesApi.listDirectory(path);

				const ignored = new Set([
					"node_modules",
					"dist",
					"build",
					"target",
					".next",
					".expo",
				]);
				const sorted = result.entries
					.filter(
						(entry) =>
							!entry.name.startsWith(".") && !ignored.has(entry.name),
					)
					.sort((a, b) => {
					if (a.isDirectory && !b.isDirectory) return -1;
					if (!a.isDirectory && b.isDirectory) return 1;
					return a.name.localeCompare(b.name);
				});

				setEntries(sorted);
				setCurrentPath(result.path);
			} catch (err) {
				setError(
					err instanceof Error ? err.message : "加载目录失败",
				);
			} finally {
				setIsLoading(false);
				setIsRefreshing(false);
			}
		},
		[isConnected],
	);

	useEffect(() => {
		if (directory) {
			loadDirectory(directory);
		}
	}, [directory, loadDirectory]);

	const handleNavigate = useCallback(
		(path: string) => {
			setIsLoading(true);
			loadDirectory(path);
		},
		[loadDirectory],
	);

	const handleRefresh = useCallback(() => {
		setIsRefreshing(true);
		loadDirectory(currentPath);
	}, [currentPath, loadDirectory]);

	const handleGoUp = useCallback(() => {
		if (!directory || currentPath === directory) return;
		const parentPath = currentPath.split("/").slice(0, -1).join("/") || "/";
		handleNavigate(parentPath);
	}, [currentPath, directory, handleNavigate]);

	const handleItemPress = useCallback(
		(item: FileListEntry) => {
			if (item.isDirectory) {
				handleNavigate(item.path);
			}
		},
		[handleNavigate],
	);

	useEffect(() => {
		if (!isSearchMode || !directory) return;
		const query = searchQuery.trim();
		if (!query) {
			setSearchResults([]);
			setSearchError(null);
			setIsSearching(false);
			return;
		}

		let cancelled = false;
		setIsSearching(true);
		setSearchError(null);

		const timer = setTimeout(async () => {
			try {
				const results = await filesApi.search(directory, query, 40);
				if (!cancelled) setSearchResults(results);
			} catch (err) {
				if (!cancelled) {
					setSearchResults([]);
					setSearchError(
						err instanceof Error ? err.message : "搜索文件失败",
					);
				}
			} finally {
				if (!cancelled) setIsSearching(false);
			}
		}, 180);

		return () => {
			cancelled = true;
			clearTimeout(timer);
		};
	}, [directory, isSearchMode, searchAttempt, searchQuery]);

	useEffect(() => {
		return () => {
			if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
		};
	}, []);

	const openSearch = useCallback(() => {
		Haptics.selectionAsync().catch(() => {});
		setIsSearchMode(true);
	}, []);

	const closeSearch = useCallback(() => {
		setIsSearchMode(false);
		setSearchQuery("");
		setSearchResults([]);
		setSearchError(null);
		setIsSearching(false);
	}, []);

	const handleOpenSearchResult = useCallback(
		(result: FileSearchResult) => {
			if (!directory) return;
			Haptics.selectionAsync().catch(() => {});
			const parent = getParentDirectory(result.path, directory);
			closeSearch();
			handleNavigate(parent);
		},
		[closeSearch, directory, handleNavigate],
	);

	const handleCopySearchPath = useCallback(async (path: string) => {
		try {
			await Clipboard.setStringAsync(path);
			Haptics.notificationAsync(
				Haptics.NotificationFeedbackType.Success,
			).catch(() => {});
			setCopiedPath(path);
			if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
			copiedTimerRef.current = setTimeout(() => setCopiedPath(null), 1800);
		} catch {
			setSearchError("复制文件路径失败");
		}
	}, []);

	const canGoUp = directory && currentPath !== directory;

	const directoryName =
		directory
			?.replace(/\\/g, "/")
			.replace(/\/+$/, "")
			.split("/")
			.pop() || "选择目录";

	if (!directory) {
		return (
			<View
				style={[
					styles.container,
					{ backgroundColor: colors.background, paddingTop: insets.top },
				]}
			>
				<View style={styles.emptyStateContainer}>
					<FolderIcon size={48} color={colors.primary} />
					<Text
						style={[
							typography.uiHeader,
							{ color: colors.foreground, marginTop: 16 },
						]}
					>
						未选择目录
					</Text>
					<Text
						style={[
							typography.body,
							{
								color: colors.mutedForeground,
								textAlign: "center",
								marginTop: 8,
							},
						]}
					>
						选择一个项目目录来浏览文件
					</Text>
				<Button
					variant="primary"
					size="lg"
					onPress={() => router.push(directoryRoute)}
					style={{ marginTop: 24 }}
				>
					<Button.Label>选择目录</Button.Label>
				</Button>
				</View>
			</View>
		);
	}

	return (
		<View
			style={[
				styles.container,
				{ backgroundColor: colors.background, paddingTop: insets.top },
			]}
		>
			<View style={[styles.header, { borderBottomColor: colors.border }]}>
				<Pressable
					onPress={() => router.push(directoryRoute)}
					style={[styles.directoryButton, { backgroundColor: colors.muted }]}
				>
					<FolderIcon color={colors.primary} />
					<Text
						style={[typography.meta, { color: colors.foreground, flex: 1 }]}
						numberOfLines={1}
					>
						{directoryName}
					</Text>
					<Text style={[typography.micro, { color: colors.mutedForeground }]}>
						更改
					</Text>
				</Pressable>
				<View style={styles.headerTitleRow}>
					<Text style={[typography.uiHeader, { color: colors.foreground }]}>
						文件
					</Text>
					<IconButton
						icon={<SearchIcon size={18} color={colors.mutedForeground} />}
						variant="ghost"
						size="icon-sm"
						onPress={openSearch}
						accessibilityLabel="搜索文件"
					/>
				</View>
			</View>

			{isSearchMode ? (
				<View style={styles.searchContainer}>
					<View
						style={[
							styles.searchInputContainer,
							{ borderColor: colors.border, backgroundColor: colors.muted },
						]}
					>
						<SearchIcon size={17} color={colors.mutedForeground} />
						<TextInput
							value={searchQuery}
							onChangeText={setSearchQuery}
							placeholder="在此工作区中搜索文件"
							placeholderTextColor={colors.mutedForeground}
							autoCapitalize="none"
							autoCorrect={false}
							autoFocus
							returnKeyType="search"
							accessibilityLabel="搜索工作区文件"
							style={[
								typography.uiLabel,
								{
									flex: 1,
									minWidth: 0,
									color: colors.foreground,
									paddingVertical: 8,
								},
							]}
						/>
						<IconButton
							icon={<XIcon size={16} color={colors.mutedForeground} />}
							variant="ghost"
							size="icon-sm"
							onPress={closeSearch}
							accessibilityLabel="关闭文件搜索"
						/>
					</View>

					{!searchQuery.trim() ? (
						<View style={styles.searchHint}>
							<SearchIcon size={28} color={colors.mutedForeground} />
							<Text
								style={[
									typography.uiLabel,
									{ color: colors.foreground, fontWeight: "600" },
								]}
							>
								快速查找文件
							</Text>
							<Text
								style={[
									typography.meta,
									{ color: colors.mutedForeground, textAlign: "center" },
								]}
							>
								按文件名或路径搜索；可以打开所在文件夹，或复制路径发到聊天里。
							</Text>
						</View>
					) : isSearching && searchResults.length === 0 ? (
						<View style={styles.loadingContainer}>
							<ActivityIndicator size="small" color={colors.primary} />
						</View>
					) : searchError ? (
						<View style={styles.errorContainer}>
							<Text
								style={[
									typography.body,
									{ color: colors.destructive, textAlign: "center" },
								]}
							>
								{searchError}
							</Text>
							<Button
								variant="muted"
								size="md"
								onPress={() => setSearchAttempt((value) => value + 1)}
								style={{ marginTop: 16 }}
							>
								<Button.Label>重试</Button.Label>
							</Button>
						</View>
					) : searchResults.length === 0 ? (
						<View style={styles.searchHint}>
							<FileIcon size={28} color={colors.mutedForeground} />
							<Text
								style={[
									typography.uiLabel,
									{ color: colors.foreground, fontWeight: "600" },
								]}
							>
								没有找到文件
							</Text>
							<Text
								style={[
									typography.meta,
									{ color: colors.mutedForeground, textAlign: "center" },
								]}
							>
								检查拼写，或试试更短的路径片段。
							</Text>
						</View>
					) : (
						<FlatList
							data={searchResults}
							keyExtractor={(item) => item.path}
							keyboardShouldPersistTaps="handled"
							showsVerticalScrollIndicator={false}
							contentContainerStyle={{ paddingBottom: 28 }}
							ListHeaderComponent={
								<Text
									style={[
										typography.micro,
										{
											color: colors.mutedForeground,
											paddingHorizontal: 16,
											paddingVertical: 8,
										},
									]}
								>
									{searchResults.length}{" "}
									个文件 · 点击打开所在文件夹
								</Text>
							}
							renderItem={({ item }) => (
								<FileSearchItem
									item={item}
									rootPath={directory}
									isCopied={copiedPath === item.path}
									onOpen={() => handleOpenSearchResult(item)}
									onCopy={() => void handleCopySearchPath(item.path)}
								/>
							)}
						/>
					)}
				</View>
			) : (
				<>
					<PathBreadcrumb
						path={currentPath}
						rootPath={directory}
						onNavigate={handleNavigate}
					/>

					{isLoading && !isRefreshing ? (
						<View style={styles.loadingContainer}>
							<ActivityIndicator size="large" color={colors.primary} />
						</View>
					) : error ? (
						<View style={styles.errorContainer}>
							<Text
								style={[
									typography.body,
									{ color: colors.destructive, textAlign: "center" },
								]}
							>
								{error}
							</Text>
							<Button
								variant="muted"
								size="md"
								onPress={() => loadDirectory(currentPath)}
								style={{ marginTop: 16 }}
							>
								<Button.Label>重试</Button.Label>
							</Button>
						</View>
					) : (
						<FlatList
					data={entries}
					keyExtractor={(item) => item.path}
					refreshControl={
						<RefreshControl
							refreshing={isRefreshing}
							onRefresh={handleRefresh}
						/>
					}
					initialNumToRender={24}
					maxToRenderPerBatch={24}
					updateCellsBatchingPeriod={50}
					windowSize={7}
					removeClippedSubviews={true}
					ListHeaderComponent={
						canGoUp ? (
							<Pressable
								onPress={handleGoUp}
								style={({ pressed }) => [
									styles.fileItem,
									{ borderBottomColor: colors.border },
									pressed && { backgroundColor: colors.muted },
								]}
							>
								<ArrowUpIcon size={20} color={colors.mutedForeground} />
								<Text
									style={[
										typography.uiLabel,
										{ color: colors.mutedForeground },
									]}
								>
									..
								</Text>
							</Pressable>
						) : null
					}
					renderItem={({ item }) => (
						<FileItem item={item} onPress={() => handleItemPress(item)} />
					)}
					ListEmptyComponent={
						<View style={styles.emptyList}>
							<Text
								style={[typography.body, { color: colors.mutedForeground }]}
							>
								空目录
							</Text>
						</View>
					}
						/>
					)}
				</>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
	},
	header: {
		borderBottomWidth: 1,
		paddingHorizontal: 16,
		paddingVertical: 8,
	},
	headerTitleRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		minHeight: 34,
	},
	directoryButton: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		borderRadius: 8,
		paddingHorizontal: 12,
		paddingVertical: 8,
		marginBottom: 8,
	},
	searchContainer: {
		flex: 1,
	},
	searchInputContainer: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		marginHorizontal: 16,
		marginTop: 10,
		marginBottom: 6,
		paddingLeft: 12,
		paddingRight: 2,
		minHeight: 42,
		borderWidth: 1,
		borderRadius: 12,
	},
	searchHint: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		paddingHorizontal: 36,
		paddingBottom: 48,
	},
	searchResult: {
		flexDirection: "row",
		alignItems: "center",
		borderBottomWidth: 1,
		paddingRight: 6,
	},
	searchResultMain: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		minWidth: 0,
		paddingLeft: 16,
		paddingVertical: 11,
	},
	breadcrumb: {
		flexDirection: "row",
		flexWrap: "wrap",
		alignItems: "center",
		gap: 4,
		borderBottomWidth: 1,
		paddingHorizontal: 16,
		paddingVertical: 8,
	},
	breadcrumbPart: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
	},
	loadingContainer: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
	},
	errorContainer: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 32,
	},
	retryButton: {
		marginTop: 16,
		borderRadius: 8,
		paddingHorizontal: 16,
		paddingVertical: 8,
	},
	fileItem: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		borderBottomWidth: 1,
		paddingHorizontal: 16,
		paddingVertical: 12,
	},
	emptyList: {
		alignItems: "center",
		paddingVertical: 32,
	},
	emptyStateContainer: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 32,
	},
	selectButton: {
		marginTop: 24,
		borderRadius: 8,
		paddingHorizontal: 24,
		paddingVertical: 12,
	},
});
