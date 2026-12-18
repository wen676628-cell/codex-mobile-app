import { apiDelete, apiGet, apiPatch, apiPost } from "../lib/httpClient";
import { getConnectionState } from "../stores/useConnectionStore";
import { codexRemoteApi } from "./codexRemote";

export interface MessageAttachment {
	name: string;
	type: string;
	base64?: string;
	uri?: string;
}

export interface Session {
	id: string;
	projectID?: string;
	directory?: string;
	parentID?: string;
	title?: string;
	model?: string;
	summary?: {
		additions: number;
		deletions: number;
		files: number;
	};
	share?: {
		url: string;
	};
	time?: {
		created: number;
		updated: number;
	};
	// Legacy compatibility
	createdAt?: number;
	updatedAt?: number;
	path?: string;
}

export interface TokenBreakdown {
	input?: number;
	output?: number;
	reasoning?: number;
	cache?: { read?: number; write?: number };
}

export interface MessageInfo {
	id: string;
	role: "user" | "assistant";
	createdAt?: number;
	// Model/agent info for restoring session state
	providerID?: string;
	modelID?: string;
	mode?: string; // agent name
	// Token usage info
	tokens?: number | TokenBreakdown;
}

export interface MessagePart {
	type: string;
	text?: string;
	toolName?: string;
	state?: string;
	content?: string;
	[key: string]: unknown;
}

export interface SessionMessage {
	info: MessageInfo;
	parts: MessagePart[];
}

type SessionListResponse =
	| Session[]
	| { data?: Session[]; sessions?: Session[] }
	| Session;
type MessagesResponse =
	| SessionMessage[]
	| { data?: SessionMessage[]; messages?: SessionMessage[] };
type CreateResponse = { id: string } | { data?: { id: string } } | Session;

function unwrapArray<T>(response: unknown): T[] {
	if (Array.isArray(response)) {
		return response;
	}
	if (response && typeof response === "object") {
		const obj = response as Record<string, unknown>;
		if (Array.isArray(obj.data)) {
			return obj.data as T[];
		}
	}
	return [];
}

function codexMode(): boolean {
	return getConnectionState().mode === "codex";
}

function unsupportedCodexFeature(name: string): never {
	throw new Error(`${name} is not available through the Codex Bridge yet`);
}

export const sessionsApi = {
	async list(): Promise<Session[]> {
		if (codexMode()) {
			return (await codexRemoteApi.listSessions()) as Session[];
		}
		const response = await apiGet<SessionListResponse>(
			"/api/session",
			{},
			true,
		);
		return unwrapArray<Session>(response);
	},

	async get(sessionId: string): Promise<Session | null> {
		if (codexMode()) {
			try {
				return (await codexRemoteApi.getSession(sessionId)) as Session | null;
			} catch {
				return null;
			}
		}
		try {
			const response = await apiGet<Session | { data?: Session }>(
				`/api/session/${sessionId}`,
				{},
				true,
			);
			if (response && typeof response === "object") {
				const obj = response as Record<string, unknown>;
				if (typeof obj.id === "string") {
					return response as Session;
				}
				if (obj.data && typeof obj.data === "object") {
					return obj.data as Session;
				}
			}
			return null;
		} catch {
			return null;
		}
	},

	async create(): Promise<{ id: string }> {
		if (codexMode()) {
			return codexRemoteApi.createSession(getConnectionState().directory);
		}
		const response = await apiPost<CreateResponse>("/api/session", {}, true);
		if (response && typeof response === "object") {
			const obj = response as Record<string, unknown>;
			if (typeof obj.id === "string") {
				return { id: obj.id };
			}
			if (obj.data && typeof obj.data === "object") {
				const data = obj.data as Record<string, unknown>;
				if (typeof data.id === "string") {
					return { id: data.id };
				}
			}
		}
		throw new Error("Failed to create session: invalid response");
	},

	async getMessages(sessionId: string): Promise<SessionMessage[]> {
		if (codexMode()) {
			return (await codexRemoteApi.getMessages(sessionId)) as SessionMessage[];
		}
		const response = await apiGet<MessagesResponse>(
			`/api/session/${sessionId}/message`,
			{},
			true,
		);
		return unwrapArray<SessionMessage>(response);
	},

	async delete(sessionId: string): Promise<{ success: boolean }> {
		if (codexMode()) unsupportedCodexFeature("Deleting sessions");
		return apiDelete<{ success: boolean }>(
			`/api/session/${sessionId}`,
			{},
			true,
		);
	},

	async sendMessage(
		sessionId: string,
		text: string,
		providerID?: string,
		modelID?: string,
		agentName?: string,
		attachments?: MessageAttachment[],
		reasoningEffort?: string,
	): Promise<void> {
		if (codexMode()) {
			if (attachments && attachments.length > 0) {
				throw new Error("File attachments are not available through the Codex Bridge yet");
			}
			return codexRemoteApi.sendMessage(
				sessionId,
				text,
				providerID,
				modelID,
				reasoningEffort,
			);
		}
		// Build parts array - files first, then text
		const parts: Array<Record<string, unknown>> = [];

		// Add file parts first
		if (attachments && attachments.length > 0) {
			for (const attachment of attachments) {
				if (attachment.base64) {
					// Create data URL format: data:mime;base64,...
					const dataUrl = `data:${attachment.type};base64,${attachment.base64}`;
					parts.push({
						type: "file",
						mime: attachment.type,
						filename: attachment.name,
						url: dataUrl,
					});
				}
			}
		}

		// Add text part
		if (text.trim()) {
			parts.push({ type: "text", text });
		}

		const body: Record<string, unknown> = { parts };

		if (providerID && modelID) {
			body.model = { providerID, modelID };
		}

		if (agentName) {
			body.agent = agentName;
		}

		await apiPost(`/api/session/${sessionId}/prompt_async`, body, true);
	},

	async respondToPermission(
		sessionId: string,
		permissionId: string,
		response: "once" | "always" | "reject",
	): Promise<void> {
		if (codexMode()) {
			return codexRemoteApi.respondToPermission(
				sessionId,
				permissionId,
				response,
			);
		}
		await apiPost(
			`/api/session/${sessionId}/permission/${permissionId}/respond`,
			{ response },
			true,
		);
	},

	async interrupt(sessionId: string): Promise<void> {
		if (!codexMode()) {
			unsupportedCodexFeature("Interrupting turns");
		}
		await codexRemoteApi.interrupt(sessionId);
	},

	async updateTitle(sessionId: string, title: string): Promise<Session> {
		if (codexMode()) unsupportedCodexFeature("Renaming sessions");
		return apiPatch<Session>(
			`/api/session/${sessionId}`,
			{ title },
			true,
		);
	},

	async share(sessionId: string): Promise<Session> {
		if (codexMode()) unsupportedCodexFeature("Sharing sessions");
		return apiPost<Session>(
			`/api/session/${sessionId}/share`,
			{},
			true,
		);
	},

	async unshare(sessionId: string): Promise<Session> {
		if (codexMode()) unsupportedCodexFeature("Session sharing");
		return apiDelete<Session>(
			`/api/session/${sessionId}/share`,
			{},
			true,
		);
	},

	async fork(sessionId: string, messageId: string): Promise<Session> {
		if (codexMode()) unsupportedCodexFeature("Forking sessions");
		return apiPost<Session>(
			`/api/session/${sessionId}/fork`,
			{ messageId },
			true,
		);
	},

	async revert(sessionId: string, messageId?: string): Promise<void> {
		if (codexMode()) unsupportedCodexFeature("Reverting messages");
		await apiPost(
			`/api/session/${sessionId}/revert`,
			messageId ? { messageId } : {},
			true,
		);
	},

	async unrevert(sessionId: string): Promise<void> {
		if (codexMode()) unsupportedCodexFeature("Unreverting messages");
		await apiPost(
			`/api/session/${sessionId}/unrevert`,
			{},
			true,
		);
	},
};
