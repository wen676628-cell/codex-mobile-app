export const MOBILE_RELEASE_REPO = "wen676628-cell/codex-mobile-app";

export interface MobileReleaseAsset {
	name: string;
	browser_download_url: string;
}

export interface MobileRelease {
	tag_name: string;
	html_url: string;
	body?: string;
	draft?: boolean;
	prerelease?: boolean;
	published_at?: string;
	assets?: MobileReleaseAsset[];
}

export interface AppUpdateInfo {
	version: string;
	tagName: string;
	releaseUrl: string;
	downloadUrl: string;
	publishedAt?: string;
}

export type MobilePlatform = "android" | "ios";

function parseVersionParts(input: string): [number, number, number] {
	const match = input.match(/(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
	if (!match) return [0, 0, 0];
	return [Number(match[1]), Number(match[2] ?? 0), Number(match[3] ?? 0)];
}

export function normalizeReleaseVersion(input: string): string {
	const [major, minor, patch] = parseVersionParts(input);
	return `${major}.${minor}.${patch}`;
}

export function compareVersions(a: string, b: string): number {
	const left = parseVersionParts(a);
	const right = parseVersionParts(b);
	for (let index = 0; index < 3; index += 1) {
		if (left[index] !== right[index]) return left[index] - right[index];
	}
	return 0;
}

export function isNewerVersion(candidate: string, current: string): boolean {
	return compareVersions(candidate, current) > 0;
}

function findDownloadUrl(release: MobileRelease, platform: MobilePlatform): string {
	const assets = release.assets ?? [];
	if (platform === "android") {
		return (
			assets.find((asset) => /android\.apk$/i.test(asset.name))
				?.browser_download_url ?? release.html_url
		);
	}
	return (
		assets.find((asset) => /ios-unsigned\.ipa$/i.test(asset.name))
			?.browser_download_url ??
		assets.find((asset) => /ios-simulator\.zip$/i.test(asset.name))
			?.browser_download_url ??
		release.html_url
	);
}

export function selectAvailableUpdate(
	releases: MobileRelease[],
	currentVersion: string,
	platform: MobilePlatform,
): AppUpdateInfo | null {
	const candidates = releases
		.filter(
			(release) =>
				!release.draft &&
				!release.prerelease &&
				typeof release.tag_name === "string" &&
				release.tag_name.startsWith("codex-mobile-v"),
		)
		.map((release) => ({
			release,
			version: normalizeReleaseVersion(release.tag_name),
		}))
		.filter(({ version }) => isNewerVersion(version, currentVersion))
		.sort((a, b) => compareVersions(b.version, a.version));

	const latest = candidates[0];
	if (!latest) return null;
	return {
		version: latest.version,
		tagName: latest.release.tag_name,
		releaseUrl: latest.release.html_url,
		downloadUrl: findDownloadUrl(latest.release, platform),
		publishedAt: latest.release.published_at,
	};
}

export async function fetchAvailableUpdate(
	currentVersion: string,
	platform: MobilePlatform,
): Promise<AppUpdateInfo | null> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), 8000);
	try {
		const response = await fetch(
			`https://api.github.com/repos/${MOBILE_RELEASE_REPO}/releases?per_page=20`,
			{
				signal: controller.signal,
				headers: {
					Accept: "application/vnd.github+json",
				},
			},
		);
		if (!response.ok) return null;
		const releases = (await response.json()) as MobileRelease[];
		if (!Array.isArray(releases)) return null;
		return selectAvailableUpdate(releases, currentVersion, platform);
	} catch {
		return null;
	} finally {
		clearTimeout(timer);
	}
}
