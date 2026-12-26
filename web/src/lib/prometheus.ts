import parsePrometheusTextFormat from 'parse-prometheus-text-format';

export interface QuotaEntry {
	quota: string;
	window: string;
	remainingRatio: number | null;
	resetAtSeconds: number | null;
}

export interface SummaryValue {
	quota: string;
	unit: string;
	value: number;
}

export interface AccountQuota {
	provider: string;
	account: string;
	fetchSuccess: boolean;
	quotas: QuotaEntry[];
	resetsAvailable: number | null;
	summaryValues: SummaryValue[];
}

export interface ParsedMetrics {
	accounts: AccountQuota[];
	healthyCount: number;
	totalCount: number;
}

const WINDOW_SECS: Record<string, number> = {
	five_hour: 18_000,
	rolling: 21_600,
	daily: 86_400,
	weekly: 604_800,
	seven_day: 604_800,
	monthly: 2_592_000,
};
const UNIT_SECS: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86_400 };

const cmp = (a: string, b: string) =>
	a.localeCompare(b, undefined, { sensitivity: 'base' }) || a.localeCompare(b);

const windowRank = (label: string) => {
	const key = label.toLowerCase();
	if (key in WINDOW_SECS) return WINDOW_SECS[key];
	const m = /^(\d+(?:\.\d+)?)([smhd])$/.exec(key);
	return m ? Number(m[1]) * UNIT_SECS[m[2]] : Number.POSITIVE_INFINITY;
};

export function parseQuotaMetrics(text: string): ParsedMetrics {
	const accountsMap = new Map<
		string,
		AccountQuota & {
			quotaMap: Map<string, QuotaEntry>;
			summaryMap: Map<string, SummaryValue>;
		}
	>();

	const getAccount = (provider: string, account: string) => {
		const key = `${provider}\0${account}`;
		let acc = accountsMap.get(key);
		if (!acc) {
			acc = {
				provider,
				account,
				fetchSuccess: true,
				quotas: [],
				resetsAvailable: null,
				summaryValues: [],
				quotaMap: new Map(),
				summaryMap: new Map(),
			};
			accountsMap.set(key, acc);
		}
		return acc;
	};

	const getQuota = (
		acc: ReturnType<typeof getAccount>,
		quota: string,
		window: string,
	) => {
		const key = `${quota}\0${window}`;
		let q = acc.quotaMap.get(key);
		if (!q) {
			q = { quota, window, remainingRatio: null, resetAtSeconds: null };
			acc.quotaMap.set(key, q);
		}
		return q;
	};

	for (const family of parsePrometheusTextFormat(text)) {
		for (const metric of family.metrics) {
			const value = Number(metric.value);
			const labels = metric.labels;
			if (!Number.isFinite(value) || !labels?.provider || !labels.account) {
				continue;
			}
			const { provider, account, quota = '', window = '', unit = '' } = labels;
			if (family.name === 'llm_quota_fetch_success') {
				getAccount(provider, account).fetchSuccess = value === 1;
			} else if (family.name === 'llm_quota_remaining_ratio') {
				getQuota(getAccount(provider, account), quota, window).remainingRatio =
					value;
			} else if (family.name === 'llm_quota_reset_timestamp_seconds') {
				getQuota(getAccount(provider, account), quota, window).resetAtSeconds =
					value;
			} else if (family.name === 'llm_quota_resets_available') {
				getAccount(provider, account).resetsAvailable = value;
			} else if (family.name === 'llm_quota_summary_value') {
				getAccount(provider, account).summaryMap.set(`${quota}\0${unit}`, {
					quota,
					unit,
					value,
				});
			}
		}
	}

	const accounts: AccountQuota[] = Array.from(accountsMap.values())
		.map(({ quotaMap, summaryMap, ...acc }) => ({
			...acc,
			quotas: Array.from(quotaMap.values()).sort(
				(a, b) =>
					cmp(a.quota, b.quota) ||
					windowRank(a.window) - windowRank(b.window) ||
					a.window.localeCompare(b.window),
			),
			summaryValues: Array.from(summaryMap.values()).sort(
				(a, b) =>
					a.quota.localeCompare(b.quota) || a.unit.localeCompare(b.unit),
			),
		}))
		.sort(
			(a, b) =>
				cmp(a.provider, b.provider) || a.account.localeCompare(b.account),
		);

	return {
		accounts,
		healthyCount: accounts.filter((a) => a.fetchSuccess).length,
		totalCount: accounts.length,
	};
}
