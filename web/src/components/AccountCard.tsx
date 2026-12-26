import {
	AlertCircleIcon,
	CheckmarkCircle02Icon,
	Clock01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Badge } from '@/components/ui/badge';
import {
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import {
	formatCountdown,
	formatLocalDateTime,
	formatPercent,
	formatProviderName,
	formatSummaryValue,
} from '@/lib/format';
import type { AccountQuota, QuotaEntry } from '@/lib/prometheus';
import { getProviderDotClass } from '@/lib/provider-colors';
import { cn } from '@/lib/utils';

interface AccountCardProps {
	account: AccountQuota;
	nowMs: number;
}

function QuotaRow({ entry, nowMs }: { entry: QuotaEntry; nowMs: number }) {
	const ratio = entry.remainingRatio;
	const clampedPercent =
		ratio !== null ? Math.max(0, Math.min(100, ratio * 100)) : null;
	const isLow = clampedPercent !== null && clampedPercent < 20;

	return (
		<div className="space-y-2">
			<div className="flex items-start justify-between gap-2">
				<div className="flex min-w-0 flex-wrap items-center gap-1.5">
					<span className="text-sm font-medium leading-snug break-words">
						{entry.quota || 'default'}
					</span>
					{entry.window && (
						<Badge variant="outline" className="font-mono text-[11px]">
							{entry.window}
						</Badge>
					)}
				</div>
				<span
					className={cn(
						'shrink-0 text-sm font-semibold tabular-nums',
						isLow ? 'text-destructive' : 'text-foreground',
					)}
				>
					{ratio !== null ? formatPercent(ratio) : '—'}
				</span>
			</div>

			{clampedPercent !== null && (
				<Progress
					value={clampedPercent}
					className={cn(
						isLow && '[&_[data-slot=progress-indicator]]:bg-destructive',
					)}
				/>
			)}

			{entry.resetAtSeconds !== null && (
				<div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
					<span className="inline-flex items-center gap-1 tabular-nums">
						<HugeiconsIcon
							icon={Clock01Icon}
							strokeWidth={2}
							className="size-3.5 shrink-0"
						/>
						{formatCountdown(entry.resetAtSeconds, nowMs)}
					</span>
					<span
						className="shrink-0 tabular-nums"
						title={new Date(entry.resetAtSeconds * 1000).toLocaleString()}
					>
						{formatLocalDateTime(entry.resetAtSeconds, nowMs)}
					</span>
				</div>
			)}
		</div>
	);
}

export function AccountCard({ account, nowMs }: AccountCardProps) {
	const hasMetadata =
		account.resetsAvailable !== null || account.summaryValues.length > 0;

	return (
		<Card className="h-full">
			<CardHeader>
				<CardTitle className="flex items-center gap-2">
					<span
						aria-hidden="true"
						className={cn(
							'size-2.5 shrink-0 rounded-full',
							getProviderDotClass(account.provider),
						)}
					/>
					<span className="truncate">
						{formatProviderName(account.provider)}
					</span>
				</CardTitle>
				<CardDescription
					className="truncate font-mono text-xs"
					title={account.account}
				>
					{account.account}
				</CardDescription>
				<CardAction>
					{account.fetchSuccess ? (
						<Badge variant="secondary">
							<HugeiconsIcon icon={CheckmarkCircle02Icon} strokeWidth={2} />
							OK
						</Badge>
					) : (
						<Badge variant="destructive">
							<HugeiconsIcon icon={AlertCircleIcon} strokeWidth={2} />
							Fetch failed
						</Badge>
					)}
				</CardAction>
			</CardHeader>

			<CardContent className="flex-1">
				{!account.fetchSuccess && account.quotas.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						Latest quota fetch failed for this account.
					</p>
				) : account.quotas.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						No quota windows reported.
					</p>
				) : (
					<div className="space-y-4">
						{account.quotas.map((entry) => (
							<QuotaRow
								key={`${entry.quota}\0${entry.window}`}
								entry={entry}
								nowMs={nowMs}
							/>
						))}
					</div>
				)}
			</CardContent>

			{hasMetadata && (
				<CardFooter>
					<div className="flex w-full flex-wrap gap-x-4 gap-y-1 rounded-2xl bg-muted/60 px-3.5 py-2.5 text-xs text-muted-foreground">
						{account.resetsAvailable !== null && (
							<span>
								Resets available:{' '}
								<span className="font-medium text-foreground tabular-nums">
									{account.resetsAvailable}
								</span>
							</span>
						)}
						{account.summaryValues.map((item) => (
							<span key={`${item.quota}\0${item.unit}`}>
								{item.quota}:{' '}
								<span className="font-medium text-foreground tabular-nums">
									{formatSummaryValue(item.value, item.unit)}
								</span>
							</span>
						))}
					</div>
				</CardFooter>
			)}
		</Card>
	);
}
