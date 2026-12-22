const IS_DEV = process.env.APP_VARIANT === 'development';
const IS_PREVIEW = process.env.APP_VARIANT === 'preview';

const getAppName = () => {
  if (IS_DEV) return 'Codex Mobile Dev';
  if (IS_PREVIEW) return 'Codex Mobile Preview';
  return 'Codex Mobile';
};

const getBundleId = () => {
  if (IS_DEV) return 'dev.ayan.codexmobile.dev';
  if (IS_PREVIEW) return 'dev.ayan.codexmobile.preview';
  return 'dev.ayan.codexmobile';
};

export default {
  expo: {
    name: getAppName(),
    slug: 'codex-mobile-remote',
    version: '1.6.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    scheme: ['codexmobile', 'codexremote', 'opencode'],
    userInterfaceStyle: 'automatic',
    newArchEnabled: true,
    platforms: ['ios', 'android'],
    splash: {
      image: './assets/splash-icon.png',
      resizeMode: 'contain',
      backgroundColor: '#0B0B0C',
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: getBundleId(),
      buildNumber: '3',
      infoPlist: {
        NSCameraUsageDescription:
          'Codex Mobile needs camera access to scan Codex Bridge pairing QR codes',
        NSFaceIDUsageDescription:
          'Codex Mobile uses Face ID to secure your bridge authentication tokens',
        NSLocalNetworkUsageDescription:
          'Codex Mobile connects to Codex Bridge on your local network',
        NSBonjourServices: ['_http._tcp'],
        LSSupportsOpeningDocumentsInPlace: true,
        UIFileSharingEnabled: true,
        NSAppTransportSecurity: {
          NSAllowsArbitraryLoads: true,
          NSAllowsLocalNetworking: true,
        },
      },
      config: {
        usesNonExemptEncryption: false,
      },
    },
    android: {
      package: getBundleId(),
      versionCode: 3,
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#FFFFFF',
      },
      permissions: [
        'android.permission.CAMERA',
        'android.permission.RECORD_AUDIO',
        'android.permission.USE_BIOMETRIC',
      ],
      blockedPermissions: ['android.permission.SYSTEM_ALERT_WINDOW'],
      usesCleartextTraffic: true,
      softwareKeyboardLayoutMode: 'resize',
    },
    plugins: [
      'expo-router',
      './plugins/withAndroidCleartext',
      [
        'expo-splash-screen',
        {
          backgroundColor: '#0B0B0C',
          image: './assets/splash-icon.png',
          imageWidth: 200,
        },
      ],
      [
        'expo-font',
        {
          fonts: [
            './assets/fonts/IBMPlexMono-Regular.ttf',
            './assets/fonts/IBMPlexMono-Medium.ttf',
            './assets/fonts/IBMPlexMono-SemiBold.ttf',
            './assets/fonts/IBMPlexMono-Bold.ttf',
          ],
        },
      ],
      'expo-secure-store',
      [
        'expo-camera',
        {
          cameraPermission:
            'Allow Codex Mobile to access your camera to scan pairing QR codes',
        },
      ],
      [
        'expo-local-authentication',
        {
          faceIDPermission:
            'Allow Codex Mobile to use Face ID for secure authentication',
        },
      ],
      [
        'expo-file-system',
        {
          supportsOpeningDocumentsInPlace: true,
          enableFileSharing: true,
        },
      ],
    ],
    experiments: {
      typedRoutes: true,
    },
    extra: {
      router: {
        origin: false,
      },
    },
  },
};
