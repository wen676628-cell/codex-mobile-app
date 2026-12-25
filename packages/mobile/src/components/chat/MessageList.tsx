import { FlashList, type FlashListRef } from "@shopify/flash-list";
import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
	NativeScrollEvent,
	NativeSyntheticEvent,
} from "react-native";
import { ActivityIndicator, Text, View } from "react-native";
import { ArrowDownIcon } from "@/components/icons";
import { IconButton } from "@/components/ui";
import { getShadowColor, ShadowTokens, useTheme } from "@/theme";
import { ChatEmptyState, type ChatEmptyContext } from "./ChatEmptyState";
import { ChatMessage } from "./ChatMessage";
import { messageListStyles } from "./MessageList.styles";
import type { Message } from "./types";

type MessageListProps = {
	messages: Message[];
	sessionId?: string | null;
	scrollSignal?: number;
	isLoading?: boolean;
	isLoadingHistory?: boolean;
	onRevert?: (messageId: string) => void;
	onFork?: (messageId: string) => void;
	onSelectSession?: (sessionId: string) => void;
	hasMore?: boolean;
	onLoadMore?: () => void;
	emptyContext?: ChatEmptyContext;
	onQuickStart?: (prompt: string) => void;
};

export function MessageList({
	messages,
	sessionId,
	scrollSignal,
	isLoading,
	isLoadingHistory,
	onRevert,
	onFork,
	onSelectSession,
	hasMore,
	onLoadMore,
	emptyContext,
	onQuickStart,
}: MessageListProps) {
	const { colors, isDark } = useTheme();
	const listRef = useRef<FlashListRef<Message>>(null);
	const [showScrollButton, setShowScrollButton] = useState(false);
	const loadMorePendingRef = useRef(false);
	const lastContentHeightRef = useRef(0);
	const lastScrollOffsetRef = useRef(0);

	const messagesRef = useRef(messages);
	messagesRef.current = messages;
	// Changes only when the user/assistant shape changes (new message or
	// pagination), not when a streaming delta rewrites the last message.
	const roleSignature = useMemo(
		() => messages.map((message) => (message.role === "user" ? "u" : "a")).join(""),
		[messages],
	);

	const extraData = useMemo(
		() => ({
			messageCount: messages.length,
			isLoading,
			roleSignature,
		}),
		[messages.length, isLoading, roleSignature],
	);

	const hasMoreRef = useRef(hasMore);
	const onLoadMoreRef = useRef(onLoadMore);

	hasMoreRef.current = hasMore;
	onLoadMoreRef.current = onLoadMore;

	const renderItem = useCallback(
		({ item, index }: { item: Message; index: number }) => {
			// Read the previous message through a ref so renderItem keeps a stable
			// identity while a turn streams.
			const previousMessage =
				index > 0 ? messagesRef.current[index - 1] : null;
			const showHeader = !previousMessage || previousMessage.role === "user";

			return (
				<ChatMessage
					message={item}
					showHeader={showHeader}
					onRevert={onRevert}
					onBranchSession={onFork}
					onSelectSession={onSelectSession}
				/>
			);
		},
		[onRevert, onFork, onSelectSession],
	);

	const keyExtractor = useCallback((item: Message) => item.id, []);

	const handleContentSizeChange = useCallback(
		(_: number, height: number) => {
			const previousHeight = lastContentHeightRef.current;
			lastContentHeightRef.current = height;

			if (loadMorePendingRef.current) {
				const delta = height - previousHeight;
				if (delta > 0) {
					listRef.current?.scrollToOffset({
						offset: lastScrollOffsetRef.current + delta,
						animated: false,
					});
				}
				loadMorePendingRef.current = false;
				return;
			}

			if (messages.length > 0 && !showScrollButton) {
				listRef.current?.scrollToEnd({ animated: true });
			}
		},
		[messages.length, showScrollButton],
	);

	const handleScroll = useCallback(
		(event: NativeSyntheticEvent<NativeScrollEvent>) => {
			const { contentOffset, contentSize, layoutMeasurement } =
				event.nativeEvent;
			const distanceFromBottom =
				contentSize.height - layoutMeasurement.height - contentOffset.y;
			const isNearTop = contentOffset.y < 120;

			lastScrollOffsetRef.current = contentOffset.y;
			// Show button when scrolled more than 100px from bottom
			setShowScrollButton(distanceFromBottom > 100);

			if (
				isNearTop &&
				hasMoreRef.current &&
				onLoadMoreRef.current &&
				!loadMorePendingRef.current
			) {
				loadMorePendingRef.current = true;
				onLoadMoreRef.current();
			}
		},
		[],
	);

	// Opening another session or sending a message always returns to the latest
	// messages instead of keeping the previous scroll position / button.
	useEffect(() => {
		setShowScrollButton(false);
		const timer = setTimeout(() => {
			listRef.current?.scrollToEnd({ animated: false });
		}, 40);
		return () => clearTimeout(timer);
	}, [sessionId, scrollSignal]);

	const scrollToBottom = useCallback(() => {
		Haptics.selectionAsync();
		listRef.current?.scrollToEnd({ animated: true });
	}, []);

	if (messages.length === 0 && isLoadingHistory) {
		return (
			<View
				style={{
					flex: 1,
					alignItems: "center",
					justifyContent: "center",
					gap: 10,
				}}
			>
				<ActivityIndicator size="small" color={colors.primary} />
				<Text style={{ color: colors.mutedForeground, fontSize: 14 }}>
					正在加载会话…
				</Text>
			</View>
		);
	}

	if (messages.length === 0 && !isLoading) {
		return (
			<ChatEmptyState context={emptyContext} onQuickStart={onQuickStart} />
		);
	}

	return (
		<View className={messageListStyles.container({})}>
		<FlashList
			ref={listRef}
			data={messages}
			renderItem={renderItem}
			keyExtractor={keyExtractor}
			extraData={extraData}
			{...({ estimatedItemSize: 120 } as object)}
			contentContainerStyle={{ paddingTop: 12, paddingBottom: 16 }}
			onContentSizeChange={handleContentSizeChange}
			onScroll={handleScroll}
			scrollEventThrottle={16}
			showsVerticalScrollIndicator={false}
			keyboardShouldPersistTaps="always"
			keyboardDismissMode="none"
			removeClippedSubviews={false}
		/>

			{/* Scroll-to-bottom button */}
			{showScrollButton && messages.length > 0 && (
				<View
					className={messageListStyles.scrollToBottomButton({})}
					style={{
						backgroundColor: colors.background,
						borderColor: colors.border,
						borderWidth: 1,
						shadowColor: getShadowColor(isDark),
						...ShadowTokens.card,
					}}
				>
					<IconButton
						icon={<ArrowDownIcon color={colors.foreground} size={16} />}
						variant="ghost"
						size="icon-sm"
						onPress={scrollToBottom}
						accessibilityLabel="滚动到底部"
					/>
				</View>
			)}
		</View>
	);
}
