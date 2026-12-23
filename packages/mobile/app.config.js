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
    version: '1.6.2',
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
      buildNumber: '5',
      infoPlist: {
        NSCameraUsageDescription:
          'Codex Mobile 需要相机权限来扫描 Codex Bridge 配对二维码',
        NSFaceIDUsageDescription:
          'Codex Mobile 使用面容 ID 保护你的 Bridge 登录令牌',
        NSLocalNetworkUsageDescription:
          'Codex Mobile 需要访问本地网络来连接同一网络中的 Codex Bridge',
        NSMicrophoneUsageDescription:
          'Codex Mobile 需要使用麦克风进行语音输入',
        NSPhotoLibraryUsageDescription:
          'Codex Mobile 需要访问照片以便选择要发送的图片附件',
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
      versionCode: 5,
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
            '允许 Codex Mobile 使用相机扫描配对二维码',
        },
      ],
      [
        'expo-local-authentication',
        {
          faceIDPermission:
            '允许 Codex Mobile 使用面容 ID 进行安全验证',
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
