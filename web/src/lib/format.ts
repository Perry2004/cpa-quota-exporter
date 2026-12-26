const PROVIDER_DISPLAY_NAMES: Record<string, string> = {
	antigravity: 'Antigravity',
	claude: 'Claude',
	codex: 'Codex',
	devin: 'Devin',
	kimi: 'Kimi',
	meta: 'Meta',
	opencode: 'OpenCode',
	xai: 'xAI',
};

export function formatProviderName(provider: string): string {
	const key = provider.toLowerCase();
	if (key in PROVIDER_DISPLAY_NAMES) {
		return PROVIDER_DISPLAY_NAMES[key];
	}
	return provider
		.split(/[-_]+/)
		.filter(Boolean)
		.map((part) => part.charAt(0).toUpperCase() + part.slice(1))
		.join(' ');
}

export function formatPercent(ratio: number): string {
	const pct = Math.max(0, Math.min(100, ratio * 100));
	return pct === 0 || pct === 100
		? `${pct.toFixed(0)}%`
		: `${Number(pct.toFixed(1))}%`;
}

export function formatRelativeReset(
	resetAtSeconds: number,
	nowMs: number,
): string {
	const diff = Math.floor(resetAtSeconds - nowMs / 1000);
	if (diff <= 0) return 'now';
	const days = Math.floor(diff / 86400);
	const hours = Math.floor((diff % 86400) / 3600);
	const minutes = Math.floor((diff % 3600) / 60);
	const seconds = diff % 60;

	if (days > 0) return hours > 0 ? `in ${days}d ${hours}h` : `in ${days}d`;
	if (hours > 0)
		return minutes > 0 ? `in ${hours}h ${minutes}m` : `in ${hours}h`;
	if (minutes > 0) return `in ${minutes}m ${seconds}s`;
	return `in ${seconds}s`;
}

export function formatCountdown(resetAtSeconds: number, nowMs: number): string {
	const rel = formatRelativeReset(resetAtSeconds, nowMs);
	return rel === 'now' ? 'Resetting now' : `Resets ${rel}`;
}

export function formatLocalDateTime(
	unixSeconds: number,
	nowMs: number,
): string {
	const date = new Date(unixSeconds * 1000);
	const now = new Date(nowMs);
	const sameDay =
		date.getFullYear() === now.getFullYear() &&
		date.getMonth() === now.getMonth() &&
		date.getDate() === now.getDate();

	if (sameDay) {
		return date.toLocaleTimeString([], {
			hour: '2-digit',
			minute: '2-digit',
		});
	}
	return date.toLocaleString([], {
		month: 'short',
		day: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
	});
}

export function formatSummaryValue(value: number, unit: string): string {
	if (unit === 'USD_cents') {
		return `$${(value / 100).toFixed(2)}`;
	}
	if (unit === 'USD') {
		return `$${value.toFixed(2)}`;
	}
	const formatted = Number.isInteger(value)
		? value.toLocaleString()
		: Number(value.toFixed(2)).toLocaleString();
	return unit ? `${formatted} ${unit}` : formatted;
}
