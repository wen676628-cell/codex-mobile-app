export type PairingSetupMode = "desktop" | "terminal";

export interface PairingSetupStep {
	id: string;
	title: string;
	description: string;
	command?: string;
	note?: string;
}

export interface PairingSetupGuide {
	eyebrow: string;
	title: string;
	summary: string;
	steps: PairingSetupStep[];
}

export interface NetworkRoute {
	id: string;
	label: string;
	description: string;
}

export const CODEX_MOBILE_PLUGIN_REPO =
	"wen676628-cell/codex-mobile-plugin";

export const CODEX_PAIRING_GUIDES: Record<
	PairingSetupMode,
	PairingSetupGuide
> = {
	desktop: {
		eyebrow: "CODEX DESKTOP PLUGIN",
		title: "Install once. Pair from Codex.",
		summary:
			"The plugin starts Codex Bridge, opens the pairing dashboard, and bundles every available network route into one QR code or link.",
		steps: [
			{
				id: "install-plugin",
				title: "Install the Codex Mobile plugin",
				description:
					"Run these two commands once on the computer. Then open Codex desktop and make sure Codex Mobile is enabled under Plugins.",
				command:
					"codex plugin marketplace add wen676628-cell/codex-mobile-plugin\ncodex plugin add codex-mobile@codex-mobile",
				note: "Requires Node.js 22+ and a signed-in Codex desktop or CLI.",
			},
			{
				id: "start-pairing",
				title: "Start pairing from Codex",
				description:
					"Send this command in Codex. You can also say “启动 Codex Mobile 手机配对”.",
				command: "$codex-mobile-pair",
				note: "Codex starts the Bridge, chooses all usable remote routes, and opens http://127.0.0.1:8788 with the current QR code and link.",
			},
			{
				id: "pair-phone",
				title: "Scan the QR or paste the link",
				description:
					"Return to Codex Mobile and scan the dashboard QR code. If scanning is inconvenient, tap Paste pairing link instead.",
				note: "Keep the Codex session or plugin process running while you use the phone.",
			},
		],
	},
	terminal: {
		eyebrow: "TERMINAL CLI",
		title: "One command. Then scan.",
		summary:
			"For Codex CLI users: the standalone launcher uses the same Bridge, pairing dashboard, and automatic network selection as the desktop plugin.",
		steps: [
			{
				id: "prepare-codex",
				title: "Make sure Codex CLI is ready",
				description:
					"Use Node.js 22+ and a Codex installation that is already signed in on this computer.",
				command: "node --version\ncodex login",
				note: "If Codex is not installed yet, run npm install -g @openai/codex first.",
			},
			{
				id: "start-bridge",
				title: "Start the pairing launcher",
				description:
					"Run this command in Terminal, PowerShell, or your shell. It starts Codex Bridge and opens the local pairing dashboard.",
				command:
					"npx -y github:wen676628-cell/codex-mobile-plugin pair --remote --tunnel",
				note: "OpenTunnel is tried first, then Cloudflare, then Serveo. Same-Wi-Fi, Tailscale, Relay, and configured HTTPS routes are included when available.",
			},
			{
				id: "pair-phone",
				title: "Scan the QR or paste the link",
				description:
					"Scan the QR shown by the launcher or dashboard. No extra selection step is needed on the phone.",
				note: "Leave the terminal window open while you use Codex Mobile.",
			},
		],
	},
};

export const CODEX_NETWORK_ROUTES: NetworkRoute[] = [
	{
		id: "lan",
		label: "Same Wi-Fi",
		description: "Direct connection to the computer on the local network.",
	},
	{
		id: "opentunnel",
		label: "OpenTunnel",
		description: "Stable public HTTPS address when the service is available.",
	},
	{
		id: "cloudflare",
		label: "Cloudflare",
		description: "Quick HTTPS tunnel fallback from the same launcher.",
	},
	{
		id: "serveo",
		label: "Serveo",
		description: "SSH tunnel fallback when Cloudflare is rate-limited.",
	},
	{
		id: "tailscale",
		label: "Tailscale",
		description: "Private 100.x address discovered automatically when present.",
	},
	{
		id: "relay",
		label: "Relay / HTTPS",
		description: "Alma Relay, self-hosted Relay, frp, ngrok, or named HTTPS.",
	},
];

export function getPairingSetupGuide(mode: PairingSetupMode): PairingSetupGuide {
	return CODEX_PAIRING_GUIDES[mode];
}

export function buildPairingSetupScript(mode: PairingSetupMode): string {
	return getPairingSetupGuide(mode)
		.steps.flatMap((step) => {
			if (!step.command) return [];
			return [`# ${step.title}`, step.command];
		})
		.join("\n\n");
}
