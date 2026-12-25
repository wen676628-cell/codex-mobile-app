export type PairingSetupMode = "desktop" | "terminal" | "claude";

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

export const CLAUDE_MOBILE_PLUGIN_REPO =
	"wen676628-cell/claude-mobile-plugin";

export const CODEX_PAIRING_GUIDES: Record<
	PairingSetupMode,
	PairingSetupGuide
> = {
	desktop: {
		eyebrow: "CODEX 桌面插件",
		title: "安装一次，在 Codex 里直接配对",
		summary:
			"插件会启动 Codex Bridge，打开配对页面，并把所有可用网络路线合并进一个二维码或链接。",
		steps: [
			{
				id: "install-plugin",
				title: "安装 Codex Mobile 插件",
				description:
					"在电脑上运行一次下面两条命令，然后打开 Codex 桌面端，确认 Plugins 里已启用 Codex Mobile。",
				command:
					"codex plugin marketplace add wen676628-cell/codex-mobile-plugin\ncodex plugin add codex-mobile@codex-mobile",
				note: "需要 Node.js 22+ 和已登录的 Codex 桌面端或 CLI。",
			},
			{
				id: "start-pairing",
				title: "在 Codex 里启动配对",
				description:
					"在 Codex 里发送下面这条命令，也可以说“启动 Codex Mobile 手机配对”。",
				command: "$codex-mobile-pair",
				note: "Codex 会启动 Bridge，选择所有可用的远程路线，并打开 http://127.0.0.1:8788 显示当前二维码和链接。",
			},
			{
				id: "pair-phone",
				title: "扫描二维码或粘贴链接",
				description:
					"回到 Codex Mobile 扫描配对页的二维码；不方便扫码时点“粘贴配对链接”。",
				note: "使用手机期间保持 Codex 会话或插件进程运行。",
			},
		],
	},
	terminal: {
		eyebrow: "终端 CLI",
		title: "一条命令，然后扫码",
		summary:
			"给 Codex CLI 用户：独立启动器使用与桌面插件相同的 Bridge、配对页面和自动选路。",
		steps: [
			{
				id: "prepare-codex",
				title: "确认 Codex CLI 已就绪",
				description:
					"使用 Node.js 22+，并确保这台电脑上的 Codex 已登录。",
				command: "node --version\ncodex login",
				note: "如果还没安装 Codex，先运行 npm install -g @openai/codex。",
			},
			{
				id: "start-bridge",
				title: "启动配对启动器",
				description:
					"在终端、PowerShell 或任意 shell 里运行下面的命令；它会启动 Codex Bridge 并打开本机配对页面。",
				command:
					"npx -y github:wen676628-cell/codex-mobile-plugin pair --remote --tunnel",
				note: "优先使用 OpenTunnel，其次 Cloudflare，再其次 Serveo；同一 Wi-Fi、Tailscale、Relay 和已配置的 HTTPS 也会在可用时一并带上。",
			},
			{
				id: "pair-phone",
				title: "扫描二维码或粘贴链接",
				description:
					"扫描启动器或配对页显示的二维码；手机端无需再做额外选择。",
				note: "使用 Codex Mobile 时保持终端窗口打开。",
			},
		],
	},
	claude: {
		eyebrow: "CLAUDE CODE 插件",
		title: "把 Claude Code 接到手机",
		summary:
			"插件会启动 Claude Code Bridge（Claude 后端）；手机端看到的就是这台电脑上真实的 Claude Code 会话。",
		steps: [
			{
				id: "add-marketplace",
				title: "添加插件市场",
				description:
					"在 Claude Code 中输入下面这条命令，添加 Claude Mobile 的插件市场。",
				command: "/plugin marketplace add wen676628-cell/claude-mobile-plugin",
				note: "需要 Node.js 22+ 和已登录的 Claude Code；Bridge 复用同一份登录凭据。",
			},
			{
				id: "install-plugin",
				title: "安装插件",
				description: "再输入这条命令安装插件，安装一次即可。",
				command: "/plugin install claude-mobile@claude-mobile",
			},
			{
				id: "start-pairing",
				title: "在 Claude Code 里启动配对",
				description:
					"输入斜杠命令，或直接说“启动 Claude Mobile 配对”。",
				command: "/claude-mobile:pair",
				note: "插件会启动 Claude Code Bridge 并打开 http://127.0.0.1:8788 显示二维码和链接。",
			},
			{
				id: "pair-phone",
				title: "扫描二维码或粘贴链接",
				description:
					"回到 Codex Mobile 扫描配对页的二维码；不方便扫码时点“粘贴配对链接”。",
				note: "使用手机期间保持 Claude Code 会话或插件进程运行。",
			},
		],
	},
};

export const CODEX_NETWORK_ROUTES: NetworkRoute[] = [
	{
		id: "lan",
		label: "同一 Wi-Fi",
		description: "在局域网内直连这台电脑。",
	},
	{
		id: "opentunnel",
		label: "OpenTunnel",
		description: "服务可用时的固定公网 HTTPS 地址。",
	},
	{
		id: "cloudflare",
		label: "Cloudflare",
		description: "同一启动器的备用临时 HTTPS 隧道。",
	},
	{
		id: "serveo",
		label: "Serveo",
		description: "Cloudflare 被限流时的 SSH 隧道回退。",
	},
	{
		id: "tailscale",
		label: "Tailscale",
		description: "存在时自动发现的 100.x 私有地址。",
	},
	{
		id: "relay",
		label: "Relay / HTTPS",
		description: "Alma Relay、自建 Relay、frp、ngrok 或固定域名 HTTPS。",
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
