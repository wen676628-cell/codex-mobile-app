export interface SearchableSession {
	id: string;
	title?: string;
	directory?: string;
	path?: string;
	model?: string;
	time?: {
		created?: number;
		updated?: number;
	};
	createdAt?: number;
	updatedAt?: number;
}

function normalizeTimestamp(value: number | undefined): number {
	if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
		return 0;
	}
	return value < 1e12 ? value * 1000 : value;
}

export function getSessionActivityTimestamp(
	session: SearchableSession,
): number {
	const candidates = [
		session.time?.updated,
		session.updatedAt,
		session.time?.created,
		session.createdAt,
	];
	let newest = 0;
	for (const candidate of candidates) {
		newest = Math.max(newest, normalizeTimestamp(candidate));
	}
	return newest;
}

export function sortSessionsByRecentActivity<T extends SearchableSession>(
	sessions: readonly T[],
	priorityIds?: ReadonlySet<string>,
): T[] {
	return [...sessions].sort((left, right) => {
		const leftPriority = priorityIds?.has(left.id) ? 1 : 0;
		const rightPriority = priorityIds?.has(right.id) ? 1 : 0;
		if (leftPriority !== rightPriority) return rightPriority - leftPriority;
		return (
			getSessionActivityTimestamp(right) - getSessionActivityTimestamp(left)
		);
	});
}

function getSessionSearchText(session: SearchableSession): string {
	return [
		session.title,
		session.directory,
		session.path,
		session.model,
		session.id,
	]
		.filter(Boolean)
		.join(" ")
		.toLowerCase();
}

export function filterSessionsByQuery<T extends SearchableSession>(
	sessions: readonly T[],
	query: string,
): T[] {
	const tokens = query
		.trim()
		.toLowerCase()
		.split(/\s+/)
		.filter(Boolean);
	if (tokens.length === 0) return [...sessions];

	return sessions.filter((session) => {
		const haystack = getSessionSearchText(session);
		return tokens.every((token) => haystack.includes(token));
	});
}
