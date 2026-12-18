const path = require("path");

const expoPackage = require.resolve("expo/package.json");
const { withAndroidManifest } = require(
	require.resolve("@expo/config-plugins", {
		paths: [path.dirname(expoPackage)],
	}),
);

/**
 * Codex Bridge can be reached over local LAN or tunnel URLs that use HTTP.
 * Keep cleartext enabled in release builds, not only debug builds.
 */
module.exports = function withAndroidCleartext(config) {
	return withAndroidManifest(config, (modConfig) => {
		const application =
			modConfig.modResults.manifest.application &&
			modConfig.modResults.manifest.application[0];

		if (application) {
			application.$["android:usesCleartextTraffic"] = "true";
		}

		return modConfig;
	});
};
