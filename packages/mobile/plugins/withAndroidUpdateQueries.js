const path = require("path");

const expoPackage = require.resolve("expo/package.json");
const { withAndroidManifest } = require(
	require.resolve("@expo/config-plugins", {
		paths: [path.dirname(expoPackage)],
	}),
);

const APK_MIME = "application/vnd.android.package-archive";

function toArray(value) {
	if (Array.isArray(value)) return value;
	return value ? [value] : [];
}

/**
 * Android 11+ package visibility: allow resolving the system package installer
 * (content:// apk mime) and the "install unknown apps" settings screen used by
 * the in-app updater. A manifest may only contain one <queries> element, so
 * every intent is merged into the existing one.
 */
module.exports = function withAndroidUpdateQueries(config) {
	return withAndroidManifest(config, (modConfig) => {
		const manifest = modConfig.modResults.manifest;
		const queriesList = toArray(manifest.queries);
		const primary = queriesList[0] ?? {};
		const intents = toArray(primary.intent);

		const serialized = JSON.stringify(intents);
		if (!serialized.includes(APK_MIME)) {
			intents.push({
				action: [{ $: { "android:name": "android.intent.action.VIEW" } }],
				data: [{ $: { "android:mimeType": APK_MIME } }],
			});
		}
		if (!serialized.includes("android.settings.MANAGE_UNKNOWN_APP_SOURCES")) {
			intents.push({
				action: [
					{
						$: {
							"android:name":
								"android.settings.MANAGE_UNKNOWN_APP_SOURCES",
						},
					},
				],
				data: [{ $: { "android:scheme": "package" } }],
			});
		}

		primary.intent = intents;
		manifest.queries = [primary];
		return modConfig;
	});
};
