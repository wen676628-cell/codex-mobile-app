import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useRef, useState } from "react";
import {
	ActivityIndicator,
	Pressable,
	Text,
	View,
} from "react-native";
import {
	AlertCircleIcon,
	CheckIcon,
	RefreshIcon,
} from "@/components/icons";
import { Radius, Spacing, typography, useTheme } from "@/theme";
import { withOpacity, OPACITY } from "@/utils/colors";
import { codexRemoteApi } from "../../api/codexRemote";
import type { CodexHostInfo } from "../../api/codexRemoteCore";
import {
	describeBridgeHealthError,
	formatBridgeCheckedAt,
	formatBridgeLatency,
	getBridgeHealthLabel,
	getBridgeHealthTone,
	type BridgeHealthPhase,
} from "./bridgeHealth";

interface BridgeHealthCardProps {
	visible: boolean;
}

export function BridgeHealthCard({ visible }: BridgeHealthCardProps) {
	const { colors, glass } = useTheme();
	const [phase, setPhase] = useState<BridgeHealthPhase>("idle");
	const [host, setHost] = useState<CodexHostInfo | null>(null);
	const [latencyMs, setLatencyMs] = useState<number | null>(null);
	const [checkedAt, setCheckedAt] = useState<number | null>(null);
	const [error, setError] = useState<string | null>(null);
	const requestIdRef = useRef(0);
	const isCheckingRef = useRef(false);

	const checkBridge = useCallback(async (manual: boolean) => {
		if (isCheckingRef.current) return;
		isCheckingRef.current = true;
		const requestId = ++requestIdRef.current;
		setPhase("checking");
		setError(null);
		const startedAt = Date.now();

		try {
			const nextHost = await codexRemoteApi.getHost();
			if (requestId !== requestIdRef.current) return;
			setHost(nextHost);
			setLatencyMs(Math.max(1, Date.now() - startedAt));
			setCheckedAt(Date.now());
			setPhase("online");
			if (manual) {
				Haptics.notificationAsync(
					Haptics.NotificationFeedbackType.Success,
				).catch(() => {});
			}
		} catch (err) {
			if (requestId !== requestIdRef.current) return;
			setError(
				err instanceof Error ? err.message : "无法连接 Codex Bridge",
			);
			setPhase("error");
			if (manual) {
				Haptics.notificationAsync(
					Haptics.NotificationFeedbackType.Error,
				).catch(() => {});
			}
		} finally {
			if (requestId === requestIdRef.current) {
				isCheckingRef.current = false;
			}
		}
	}, []);

	useEffect(() => {
		if (!visible) return;
		void checkBridge(false);
		return () => {
			requestIdRef.current += 1;
			isCheckingRef.current = false;
		};
	}, [checkBridge, visible]);

	if (!visible) return null;

	const tone = getBridgeHealthTone(phase);
	const toneColor =
		tone === "success"
			? colors.success
			: tone === "danger"
				? colors.destructive
				: tone === "progress"
					? colors.primary
					: colors.mutedForeground;
	const statusLabel = getBridgeHealthLabel(phase);
	const hostDetail = host
		? host.name
		: phase === "error"
			? "无法获取连接信息"
			: "正在连接主机…";
	const chips =
		phase === "error"
			? [
					host ? `上次协议 ${host.protocolVersion}` : null,
					host?.platform ?? null,
					latencyMs !== null
						? `上次正常 ${formatBridgeLatency(latencyMs)}`
						: null,
					checkedAt !== null
						? `上次成功 ${formatBridgeCheckedAt(checkedAt).replace(
								/^检查于 /,
								"",
							)}`
						: "尚未成功检查",
				].filter((item): item is string => Boolean(item))
			: [
					host ? `协议 ${host.protocolVersion}` : null,
					host?.platform ?? null,
					latencyMs !== null ? formatBridgeLatency(latencyMs) : null,
					checkedAt !== null
						? formatBridgeCheckedAt(checkedAt)
						: "等待检查",
				].filter((item): item is string => Boolean(item));
	const statusTextColor =
		tone === "danger" ? colors.destructive : colors.foreground;
	const errorDetail = error ? describeBridgeHealthError(error) : null;

	return (
		<View
			style={{
				marginBottom: Spacing[5],
				padding: Spacing[3.5],
				borderWidth: 1,
				borderRadius: 22,
				borderColor: glass.border,
				backgroundColor: glass.regular,
			}}
		>
			<View
				style={{
					flexDirection: "row",
					alignItems: "flex-start",
					gap: Spacing[3],
				}}
			>
				<View
					style={{
						width: 36,
						height: 36,
						borderRadius: Radius.lg,
						alignItems: "center",
						justifyContent: "center",
						backgroundColor: withOpacity(toneColor, OPACITY.emphasized),
					}}
				>
					{phase === "checking" ? (
						<ActivityIndicator size="small" color={toneColor} />
					) : phase === "error" ? (
						<AlertCircleIcon size={20} color={toneColor} />
					) : (
						<CheckIcon size={20} color={toneColor} />
					)}
				</View>

				<View style={{ flex: 1, minWidth: 0 }}>
					<Text
						accessibilityLiveRegion="polite"
						style={[
							typography.uiLabel,
							{ color: statusTextColor, fontWeight: "600" },
						]}
					>
						{statusLabel}
					</Text>
					<Text
						style={[
							typography.micro,
							{ color: colors.mutedForeground, marginTop: 2 },
						]}
						numberOfLines={2}
					>
						{hostDetail}
					</Text>
				</View>

				<Pressable
					onPress={() => void checkBridge(true)}
					disabled={phase === "checking"}
					accessibilityRole="button"
					accessibilityLabel={
						phase === "checking"
							? "正在检查 Codex Bridge 状态"
							: "重新检查 Codex Bridge 状态"
					}
					accessibilityState={{ disabled: phase === "checking", busy: phase === "checking" }}
					hitSlop={8}
					style={({ pressed }) => ({
						width: 44,
						height: 44,
						marginTop: -4,
						marginRight: -4,
						borderRadius: Radius.lg,
						alignItems: "center",
						justifyContent: "center",
						backgroundColor: pressed
							? withOpacity(colors.mutedForeground, OPACITY.light)
							: glass.thin,
						borderWidth: 1,
						borderColor: glass.borderSubtle,
						opacity: phase === "checking" ? 0.55 : 1,
					})}
				>
					{phase === "checking" ? (
						<ActivityIndicator size="small" color={colors.mutedForeground} />
					) : (
						<RefreshIcon size={18} color={colors.mutedForeground} />
					)}
				</Pressable>
			</View>

			<View
				style={{
					flexDirection: "row",
					flexWrap: "wrap",
					gap: Spacing[1.5],
					marginTop: Spacing[3],
				}}
			>
				{chips.map((chip) => (
					<View
						key={chip}
						style={{
							paddingHorizontal: Spacing[2],
							paddingVertical: Spacing[1],
							borderRadius: Radius.full,
							borderWidth: 1,
							borderColor: glass.borderSubtle,
							backgroundColor: glass.thin,
						}}
					>
						<Text
							style={[typography.micro, { color: colors.mutedForeground }]}
						>
							{chip}
						</Text>
					</View>
				))}
			</View>

			{errorDetail && (
				<Text
					selectable
					style={[
						typography.meta,
						{
							color: colors.destructive,
							marginTop: Spacing[2.5],
							lineHeight: 18,
						},
					]}
				>
					{errorDetail}
				</Text>
			)}
		</View>
	);
}
