import type { ConfigContext, ExpoConfig } from "expo/config";

// Native + Expo identifiers — keep stable so existing EAS builds / installs keep working.
// Display name above can change; these must match the project on expo.dev (owner: daly22).
const bundleIdentifier = "com.marion.chat";
// From `eas init` / expo.dev → Project settings. Do not invent a new UUID.
// To bind a NEW Expo project named Custom-Support-Marion, run `pnpm --filter chatmarion eas:init`
// and replace this value (and update EAS_PROJECT_ID in GitHub secrets if set).
const easProjectId = "139a9b31-49f3-496c-b072-ed8abab9a653";


export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "Custom-Support-Marion",
  // URL slug on expo.dev; changing it without updating the linked EAS project breaks builds.
  slug: "marion-chat",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/images/icon.png",
  scheme: "marionchat",
  userInterfaceStyle: "automatic",
  runtimeVersion: {
    policy: "appVersion",
  },
  updates: {
    url: `https://u.expo.dev/${easProjectId}`,
  },
  ios: {
    ...config.ios,
    icon: "./assets/expo.icon",
    bundleIdentifier,
    supportsTablet: true,
    buildNumber: "1",
    infoPlist: {
      ...config.ios?.infoPlist,
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    ...config.android,
    package: bundleIdentifier,
    adaptiveIcon: {
      backgroundColor: "#E6F4FE",
      foregroundImage: "./assets/images/android-icon-foreground.png",
      backgroundImage: "./assets/images/android-icon-background.png",
      monochromeImage: "./assets/images/android-icon-monochrome.png",
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: "static",
    favicon: "./assets/images/favicon.png",
  },
  plugins: [
    "expo-router",
    [
      "expo-splash-screen",
      {
        backgroundColor: "#208AEF",
        image: "./assets/images/splash-icon.png",
        imageWidth: 76,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    ...config.extra,
    eas: {
      ...config.extra?.eas,
      projectId: easProjectId,
    },
  },
  owner: "daly22",
});
