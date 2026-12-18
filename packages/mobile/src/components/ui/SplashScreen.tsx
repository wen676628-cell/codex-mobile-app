import * as ExpoSplashScreen from "expo-splash-screen";
import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { Image, View } from "react-native";
import { useTheme } from "../../theme";

interface SplashScreenProps {
	isReady: boolean;
	onComplete?: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
	isReady,
	onComplete,
}) => {
	const { colors } = useTheme();
	const [isVisible, setIsVisible] = useState(true);

	const finish = useCallback(async () => {
		if (!isReady) return;
		setIsVisible(false);
		await ExpoSplashScreen.hideAsync();
		onComplete?.();
	}, [isReady, onComplete]);

	useEffect(() => {
		if (isReady) {
			void finish();
		}
	}, [finish, isReady]);

	if (!isVisible && isReady) return null;

	return (
		<View
			onLayout={() => {
				if (isReady) void finish();
			}}
			style={{
				flex: 1,
				alignItems: "center",
				justifyContent: "center",
				backgroundColor: colors.background,
			}}
		>
			<Image
				source={require("../../../assets/icon.png")}
				style={{ width: 116, height: 116, borderRadius: 27 }}
				resizeMode="cover"
			/>
		</View>
	);
};

export default SplashScreen;
