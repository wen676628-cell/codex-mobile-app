export const MOBILE_RELEASE_REPO = "wen676628-cell/codex-mobile-app";

export interface MobileReleaseAsset {
	name: string;
	browser_download_url: string;
	size?: number;
	digest?: string;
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
	/** Release notes from the GitHub release body, shown inside the app. */
	releaseNotes?: string;
	/** Exact APK/IPA size reported by GitHub, used to validate the download. */
	sizeBytes?: number;
	/** SHA-256 from the release asset digest when GitHub provides one. */
	sha256?: string;
	/** Whether a platform installer file exists (otherwise only the release page). */
	directDownload: boolean;
}

export interface AppUpdateCheckResult {
	update: AppUpdateInfo | null;
	/** True when the check itself could not run (offline, API error). */
	failed: boolean;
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

export function parseSha256Digest(digest?: string): string | undefined {
	if (typeof digest !== "string") return undefined;
	const match = digest.match(/^sha256:([a-f0-9]{64})$/i);
	return match ? match[1].toLowerCase() : undefined;
}

function findDownloadAsset(
	release: MobileRelease,
	platform: MobilePlatform,
): MobileReleaseAsset | undefined {
	const assets = release.assets ?? [];
	if (platform === "android") {
		return assets.find((asset) => /android\.apk$/i.test(asset.name));
	}
	return (
		assets.find((asset) => /ios-unsigned\.ipa$/i.test(asset.name)) ??
		assets.find((asset) => /ios-simulator\.zip$/i.test(asset.name))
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
	const asset = findDownloadAsset(latest.release, platform);
	return {
		version: latest.version,
		tagName: latest.release.tag_name,
		releaseUrl: latest.release.html_url,
		downloadUrl: asset?.browser_download_url ?? latest.release.html_url,
		publishedAt: latest.release.published_at,
		releaseNotes: latest.release.body?.trim() || undefined,
		sizeBytes:
			typeof asset?.size === "number" && asset.size > 0
				? asset.size
				: undefined,
		sha256: parseSha256Digest(asset?.digest),
		directDownload: Boolean(asset),
	};
}

export async function fetchAvailableUpdate(
	currentVersion: string,
	platform: MobilePlatform,
): Promise<AppUpdateCheckResult> {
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
		if (!response.ok) return { update: null, failed: true };
		const releases = (await response.json()) as MobileRelease[];
		if (!Array.isArray(releases)) return { update: null, failed: true };
		return {
			update: selectAvailableUpdate(releases, currentVersion, platform),
			failed: false,
		};
	} catch {
		return { update: null, failed: true };
	} finally {
		clearTimeout(timer);
	}
}
