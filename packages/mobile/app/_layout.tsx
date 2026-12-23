import "../src/styles/index.css";

import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFonts } from "expo-font";
import * as Linking from "expo-linking";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Alert, Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import packageJson from "../package.json";
import { fetchAvailableUpdate } from "../src/lib/appUpdates";
import { ThemeProvider, useTheme } from "../src/theme";

// Keep the splash screen visible until we explicitly hide it
// This MUST be called at module level (not inside components) to work reliably in preview builds
SplashScreen.preventAutoHideAsync();

function RootLayoutContent() {
	const { colors, isDark } = useTheme();

	useEffect(() => {
		let active = true;
		const timer = setTimeout(() => {
			void (async () => {
				const platform = Platform.OS === "ios" ? "ios" : "android";
				const update = await fetchAvailableUpdate(packageJson.version, platform);
				if (!active || !update) return;

				const dismissedKey = `@codex-mobile/dismissed-update:${update.version}`;
				const dismissed = await AsyncStorage.getItem(dismissedKey).catch(
					() => null,
				);
				if (!active || dismissed) return;

				const targetUrl =
					platform === "android" ? update.downloadUrl : update.releaseUrl;
				Alert.alert(
					`Update available: v${update.version}`,
					platform === "android"
						? "A newer signed Android build is available. Install it over this app to keep your data."
						: "A newer iOS release is available on GitHub. Open the release page to download and re-sign the updated IPA.",
					[
						{
							text: "Later",
							style: "cancel",
							onPress: () => {
								void AsyncStorage.setItem(dismissedKey, "1").catch(() => {});
							},
						},
						{
							text: "Update",
							onPress: () => {
								void Linking.openURL(targetUrl).catch(() => {});
							},
						},
					],
				);
			})();
		}, 1500);

		return () => {
			active = false;
			clearTimeout(timer);
		};
	}, []);

	return (
		<>
			<Stack
				screenOptions={{
					headerShown: false,
					contentStyle: {
						backgroundColor: colors.background,
					},
					animation: "slide_from_right",
				}}
			>
				<Stack.Screen name="index" />
				<Stack.Screen name="pair" />
				<Stack.Screen name="onboarding" />
				<Stack.Screen name="(tabs)" options={{ headerShown: false }} />
				<Stack.Screen
					name="settings"
					options={{
						presentation: "fullScreenModal",
						animation: "slide_from_bottom",
					}}
				/>
			</Stack>
			<StatusBar style={isDark ? "light" : "dark"} />
		</>
	);
}

export default function RootLayout() {
	/* eslint-disable @typescript-eslint/no-require-imports -- Metro bundler requires static require() for assets */
	const [fontsLoaded, fontError] = useFonts({
		// Sans fonts - for UI text (headers, labels, buttons, settings)
		"IBMPlexSans-Regular": require("../assets/fonts/IBMPlexSans-Regular.ttf"),
		"IBMPlexSans-Medium": require("../assets/fonts/IBMPlexSans-Medium.ttf"),
		"IBMPlexSans-SemiBold": require("../assets/fonts/IBMPlexSans-SemiBold.ttf"),
		"IBMPlexSans-Bold": require("../assets/fonts/IBMPlexSans-Bold.ttf"),
		// Mono fonts - for code blocks and technical content
		"IBMPlexMono-Regular": require("../assets/fonts/IBMPlexMono-Regular.ttf"),
		"IBMPlexMono-Medium": require("../assets/fonts/IBMPlexMono-Medium.ttf"),
		"IBMPlexMono-SemiBold": require("../assets/fonts/IBMPlexMono-SemiBold.ttf"),
		"IBMPlexMono-Bold": require("../assets/fonts/IBMPlexMono-Bold.ttf"),
	});
	/* eslint-enable @typescript-eslint/no-require-imports */

	useEffect(() => {
		if (fontError) {
			console.error("Font loading error:", fontError);
		}
		if (fontsLoaded) {
			console.log("Fonts loaded successfully");
		}
		if (fontsLoaded || fontError) {
			SplashScreen.hideAsync();
		}
	}, [fontsLoaded, fontError]);

	// Don't render until fonts are loaded
	if (!fontsLoaded && !fontError) {
		return null;
	}

	return (
		<GestureHandlerRootView style={{ flex: 1 }}>
			<BottomSheetModalProvider>
				<SafeAreaProvider>
					<ThemeProvider>
						<RootLayoutContent />
					</ThemeProvider>
				</SafeAreaProvider>
			</BottomSheetModalProvider>
		</GestureHandlerRootView>
	);
}
