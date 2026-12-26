import {
	AlertCircleIcon,
	Moon02Icon,
	RefreshIcon,
	Sun01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccountCard } from '@/components/AccountCard';
import { ResetScheduleCard } from '@/components/ResetScheduleCard';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { type ParsedMetrics, parseQuotaMetrics } from '@/lib/prometheus';
import { cn } from '@/lib/utils';

const METRICS_URL = import.meta.env.VITE_METRICS_URL || '/metrics';
const AUTO_REFRESH_MS = 60_000;
const THEME_STORAGE_KEY = 'theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

type Theme = 'light' | 'dark';

function readStoredTheme(): Theme | null {
	try {
		const value = window.localStorage.getItem(THEME_STORAGE_KEY);
		return value === 'light' || value === 'dark' ? value : null;
	} catch {
		return null;
	}
}

function getSystemTheme(): Theme {
	return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

async function loadMetrics(signal: AbortSignal): Promise<ParsedMetrics> {
	const response = await fetch(METRICS_URL, {
		cache: 'no-store',
		signal,
	});
	if (!response.ok) {
		throw new Error(`HTTP ${response.status} ${response.statusText}`.trim());
	}
	const text = await response.text();
	return parseQuotaMetrics(text);
}

function LoadingGrid() {
	return (
		<div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
			{['s1', 's2', 's3'].map((key) => (
				<Card key={key}>
					<CardHeader>
						<Skeleton className="h-5 w-28" />
						<Skeleton className="h-3.5 w-48" />
					</CardHeader>
					<CardContent className="space-y-4">
						<div className="space-y-2">
							<div className="flex justify-between">
								<Skeleton className="h-4 w-36" />
								<Skeleton className="h-4 w-10" />
							</div>
							<Skeleton className="h-3 w-full rounded-full" />
							<Skeleton className="h-3 w-32" />
						</div>
						<div className="space-y-2">
							<div className="flex justify-between">
								<Skeleton className="h-4 w-28" />
								<Skeleton className="h-4 w-10" />
							</div>
							<Skeleton className="h-3 w-full rounded-full" />
							<Skeleton className="h-3 w-28" />
						</div>
					</CardContent>
				</Card>
			))}
		</div>
	);
}

export default function App() {
	const [data, setData] = useState<ParsedMetrics | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [isLoading, setIsLoading] = useState(true);
	const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
	const [autoRefresh, setAutoRefresh] = useState(true);
	const [nowMs, setNowMs] = useState(() => Date.now());
	const [themeOverride, setThemeOverride] = useState<Theme | null>(
		readStoredTheme,
	);
	const [systemTheme, setSystemTheme] = useState<Theme>(getSystemTheme);

	const theme: Theme = themeOverride ?? systemTheme;

	useEffect(() => {
		const mql = window.matchMedia(DARK_QUERY);
		const onChange = (event: MediaQueryListEvent) => {
			setSystemTheme(event.matches ? 'dark' : 'light');
		};
		mql.addEventListener('change', onChange);
		return () => mql.removeEventListener('change', onChange);
	}, []);

	useEffect(() => {
		document.documentElement.classList.toggle('dark', theme === 'dark');
	}, [theme]);

	const toggleTheme = useCallback(() => {
		const next: Theme = theme === 'dark' ? 'light' : 'dark';
		setThemeOverride(next);
		try {
			window.localStorage.setItem(THEME_STORAGE_KEY, next);
		} catch {}
	}, [theme]);

	const abortRef = useRef<AbortController | null>(null);

	const runFetch = useCallback(async () => {
		abortRef.current?.abort();
		const controller = new AbortController();
		abortRef.current = controller;

		try {
			const parsed = await loadMetrics(controller.signal);
			setData(parsed);
			setError(null);
			const now = Date.now();
			setLastUpdated(new Date(now));
			setNowMs(now);
		} catch (err) {
			if (err instanceof DOMException && err.name === 'AbortError') {
				return;
			}
			setError(
				err instanceof Error ? err.message : 'Unable to fetch quota metrics',
			);
		} finally {
			if (abortRef.current === controller) {
				setIsLoading(false);
			}
		}
	}, []);

	const handleRefresh = useCallback(() => {
		setIsLoading(true);
		void runFetch();
	}, [runFetch]);

	useEffect(() => {
		const controller = new AbortController();
		abortRef.current = controller;

		loadMetrics(controller.signal)
			.then((parsed) => {
				setData(parsed);
				setError(null);
				const now = Date.now();
				setLastUpdated(new Date(now));
				setNowMs(now);
			})
			.catch((err: unknown) => {
				if (err instanceof DOMException && err.name === 'AbortError') {
					return;
				}
				setError(
					err instanceof Error ? err.message : 'Unable to fetch quota metrics',
				);
			})
			.finally(() => {
				if (abortRef.current === controller) {
					setIsLoading(false);
				}
			});

		return () => {
			controller.abort();
		};
	}, []);

	useEffect(() => {
		if (!autoRefresh) {
			return;
		}
		const id = window.setInterval(() => {
			setIsLoading(true);
			void runFetch();
		}, AUTO_REFRESH_MS);
		return () => window.clearInterval(id);
	}, [autoRefresh, runFetch]);

	const hasResetTimestamps =
		data?.accounts.some((acc) =>
			acc.quotas.some((q) => q.resetAtSeconds !== null),
		) ?? false;

	useEffect(() => {
		if (!hasResetTimestamps) {
			return;
		}
		const id = window.setInterval(() => {
			setNowMs(Date.now());
		}, 1000);
		return () => window.clearInterval(id);
	}, [hasResetTimestamps]);

	const allHealthy = data !== null && data.healthyCount === data.totalCount;

	return (
		<div className="min-h-screen bg-muted text-foreground dark:bg-background">
			<div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6">
				<header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-1.5">
						<h1 className="font-heading text-2xl font-semibold tracking-tight">
							LLM Quota
						</h1>
						<div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
							{data ? (
								<Badge
									variant={allHealthy ? 'outline' : 'destructive'}
									className={cn('tabular-nums', allHealthy && 'bg-card')}
								>
									{data.healthyCount}/{data.totalCount} healthy
								</Badge>
							) : (
								<Skeleton className="h-5 w-20 rounded-full" />
							)}
							{lastUpdated && (
								<span className="tabular-nums">
									Updated {lastUpdated.toLocaleTimeString()}
								</span>
							)}
						</div>
					</div>

					<div className="flex flex-wrap items-center gap-4">
						<div className="flex items-center gap-2">
							<Switch
								id="auto-refresh"
								checked={autoRefresh}
								onCheckedChange={setAutoRefresh}
							/>
							<Label
								htmlFor="auto-refresh"
								className="cursor-pointer text-xs text-muted-foreground"
							>
								Auto-refresh (60s)
							</Label>
						</div>

						<Button
							variant="outline"
							size="icon-sm"
							onClick={toggleTheme}
							aria-label={
								theme === 'dark'
									? 'Switch to light mode'
									: 'Switch to dark mode'
							}
							title={
								theme === 'dark'
									? 'Switch to light mode'
									: 'Switch to dark mode'
							}
						>
							<HugeiconsIcon
								icon={theme === 'dark' ? Sun01Icon : Moon02Icon}
								strokeWidth={2}
								className="size-4"
							/>
						</Button>

						<Button size="sm" onClick={handleRefresh} disabled={isLoading}>
							<HugeiconsIcon
								icon={RefreshIcon}
								strokeWidth={2}
								className={cn('size-3.5', isLoading && 'animate-spin')}
							/>
							Refresh
						</Button>
					</div>
				</header>

				{error && (
					<Alert variant="destructive">
						<HugeiconsIcon icon={AlertCircleIcon} strokeWidth={2} />
						<AlertTitle>Failed to refresh metrics</AlertTitle>
						<AlertDescription>
							{error}
							{data
								? ' — showing the last loaded snapshot.'
								: ' — check that the exporter is reachable.'}
						</AlertDescription>
					</Alert>
				)}

				<main>
					{isLoading && !data ? (
						<LoadingGrid />
					) : data && data.accounts.length > 0 ? (
						<div className="space-y-6">
							<div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
								{data.accounts.map((account) => (
									<AccountCard
										key={`${account.provider}\0${account.account}`}
										account={account}
										nowMs={nowMs}
									/>
								))}
							</div>
							<ResetScheduleCard accounts={data.accounts} nowMs={nowMs} />
						</div>
					) : !error ? (
						<Alert>
							<AlertTitle>No quota metrics available</AlertTitle>
							<AlertDescription>
								The exporter returned an empty metrics payload.
							</AlertDescription>
						</Alert>
					) : null}
				</main>
			</div>
		</div>
	);
}
