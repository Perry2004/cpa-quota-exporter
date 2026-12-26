const PROVIDER_DOT_CLASSES: Record<string, string> = {
	antigravity: 'bg-sky-500',
	codex: 'bg-emerald-500',
	opencode: 'bg-amber-500',
	claude: 'bg-orange-500',
	kimi: 'bg-violet-500',
	xai: 'bg-rose-500',
	devin: 'bg-cyan-500',
	meta: 'bg-indigo-500',
};

const FALLBACK_DOT_PALETTE = [
	'bg-sky-500',
	'bg-emerald-500',
	'bg-amber-500',
	'bg-violet-500',
	'bg-rose-500',
	'bg-cyan-500',
	'bg-orange-500',
	'bg-indigo-500',
] as const;

export function getProviderDotClass(provider: string): string {
	const key = provider.toLowerCase();
	if (key in PROVIDER_DOT_CLASSES) {
		return PROVIDER_DOT_CLASSES[key];
	}
	let hash = 0;
	for (let i = 0; i < key.length; i++) {
		hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
	}
	return FALLBACK_DOT_PALETTE[hash % FALLBACK_DOT_PALETTE.length];
}
