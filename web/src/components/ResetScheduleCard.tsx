import { Clock01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { memo, useMemo, useState } from 'react';
import type { DayButtonProps } from 'react-day-picker';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar, CalendarDayButton } from '@/components/ui/calendar';
import {
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
	formatLocalDateTime,
	formatProviderName,
	formatRelativeReset,
} from '@/lib/format';
import type { AccountQuota } from '@/lib/prometheus';
import { getProviderDotClass } from '@/lib/provider-colors';
import { cn } from '@/lib/utils';

interface ResetScheduleCardProps {
	accounts: AccountQuota[];
	nowMs: number;
}

interface ScheduledReset {
	key: string;
	provider: string;
	account: string;
	quota: string;
	window: string;
	resetAtSeconds: number;
	dayKey: string;
}

function toDayKey(date: Date): string {
	return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function parseDayKey(dayKey: string): Date {
	const [year, month, day] = dayKey.split('-').map(Number);
	return new Date(year, month, day);
}

interface ResetCalendarPaneProps {
	todayDate: Date;
	providersByDay: Map<string, string[]>;
	activeProviders: string[];
	selectedDate: Date | undefined;
	onSelectDate: (date: Date | undefined) => void;
}

const ResetCalendarPane = memo(function ResetCalendarPane({
	todayDate,
	providersByDay,
	activeProviders,
	selectedDate,
	onSelectDate,
}: ResetCalendarPaneProps) {
	const calendarComponents = useMemo(
		() => ({
			DayButton: ({
				children,
				className,
				day,
				modifiers,
				...props
			}: DayButtonProps) => {
				const providers = providersByDay.get(toDayKey(day.date));
				return (
					<CalendarDayButton
						day={day}
						modifiers={modifiers}
						data-today={modifiers.today || undefined}
						className={cn(
							providers && 'pb-2 font-semibold',
							modifiers.today &&
								!modifiers.selected &&
								'bg-muted font-semibold text-foreground ring-2 ring-inset ring-primary hover:bg-muted',
							modifiers.today &&
								modifiers.selected &&
								'ring-2 ring-primary ring-offset-2 ring-offset-card',
							'[&>span]:opacity-100',
							className,
						)}
						{...props}
					>
						{children}
						{providers && (
							<span
								aria-hidden="true"
								className="pointer-events-none absolute bottom-1.5 flex items-center justify-center gap-0.5"
							>
								{providers.map((provider) => (
									<span
										key={provider}
										className={cn(
											'size-1.5 rounded-full',
											getProviderDotClass(provider),
										)}
									/>
								))}
							</span>
						)}
					</CalendarDayButton>
				);
			},
		}),
		[providersByDay],
	);

	return (
		<div className="mx-auto flex flex-col gap-3 md:mx-0">
			<Calendar
				mode="single"
				today={todayDate}
				defaultMonth={todayDate}
				selected={selectedDate}
				onSelect={onSelectDate}
				classNames={{
					today: 'bg-transparent',
				}}
				components={calendarComponents}
				className="p-0 [--cell-size:--spacing(9)]"
			/>

			{activeProviders.length > 0 && (
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-1">
					{activeProviders.map((provider) => (
						<span
							key={provider}
							className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
						>
							<span
								aria-hidden="true"
								className={cn(
									'size-2 shrink-0 rounded-full',
									getProviderDotClass(provider),
								)}
							/>
							{formatProviderName(provider)}
						</span>
					))}
				</div>
			)}
		</div>
	);
});

export function ResetScheduleCard({ accounts, nowMs }: ResetScheduleCardProps) {
	const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
	const todayDayKey = toDayKey(new Date(nowMs));
	const todayDate = useMemo(() => parseDayKey(todayDayKey), [todayDayKey]);

	const { resets, providersByDay, activeProviders } = useMemo(() => {
		const list: ScheduledReset[] = [];
		const dayProviders = new Map<string, Set<string>>();
		const presentProviders = new Set<string>();

		for (const acc of accounts) {
			presentProviders.add(acc.provider);
			for (const q of acc.quotas) {
				if (q.resetAtSeconds === null) continue;
				const date = new Date(q.resetAtSeconds * 1000);
				const dayKey = toDayKey(date);
				let providers = dayProviders.get(dayKey);
				if (!providers) {
					providers = new Set<string>();
					dayProviders.set(dayKey, providers);
				}
				providers.add(acc.provider);

				list.push({
					key: `${acc.provider}\0${acc.account}\0${q.quota}\0${q.window}`,
					provider: acc.provider,
					account: acc.account,
					quota: q.quota,
					window: q.window,
					resetAtSeconds: q.resetAtSeconds,
					dayKey,
				});
			}
		}

		list.sort(
			(a, b) =>
				a.resetAtSeconds - b.resetAtSeconds ||
				a.provider.localeCompare(b.provider) ||
				a.quota.localeCompare(b.quota) ||
				a.window.localeCompare(b.window),
		);

		const sortedProvidersByDay = new Map<string, string[]>();
		for (const [dayKey, providers] of dayProviders) {
			sortedProvidersByDay.set(
				dayKey,
				Array.from(providers).sort((a, b) => a.localeCompare(b)),
			);
		}

		return {
			resets: list,
			providersByDay: sortedProvidersByDay,
			activeProviders: Array.from(presentProviders).sort((a, b) =>
				a.localeCompare(b),
			),
		};
	}, [accounts]);

	const selectedDayKey = selectedDate ? toDayKey(selectedDate) : null;
	const visibleResets = selectedDayKey
		? resets.filter((item) => item.dayKey === selectedDayKey)
		: resets;

	const selectedLabel = selectedDate
		? selectedDate.toLocaleDateString([], {
				month: 'short',
				day: 'numeric',
				year: 'numeric',
			})
		: null;

	return (
		<Card>
			<CardHeader>
				<CardTitle>Reset Schedule</CardTitle>
				<CardDescription>
					Upcoming quota window resets across active accounts
				</CardDescription>
				<CardAction>
					<Badge variant="secondary" className="tabular-nums">
						{resets.length} scheduled
					</Badge>
				</CardAction>
			</CardHeader>

			<CardContent>
				{resets.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						No upcoming reset timestamps reported.
					</p>
				) : (
					<div className="grid gap-6 md:grid-cols-[auto_1fr] md:items-start">
						<ResetCalendarPane
							todayDate={todayDate}
							providersByDay={providersByDay}
							activeProviders={activeProviders}
							selectedDate={selectedDate}
							onSelectDate={setSelectedDate}
						/>

						<div className="min-w-0 space-y-3">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<span className="text-xs font-medium text-muted-foreground">
									{selectedLabel
										? `Resets on ${selectedLabel}`
										: 'All upcoming resets'}
								</span>
								{selectedDate && (
									<Button
										variant="ghost"
										size="xs"
										onClick={() => setSelectedDate(undefined)}
									>
										All
									</Button>
								)}
							</div>

							<Separator />

							{visibleResets.length === 0 ? (
								<p className="py-4 text-sm text-muted-foreground">
									No resets scheduled on {selectedLabel}.
								</p>
							) : (
								<ul className="divide-y divide-border/70">
									{visibleResets.map((item) => (
										<li
											key={item.key}
											className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-2.5 first:pt-0 last:pb-0"
										>
											<div className="flex min-w-0 flex-wrap items-center gap-1.5">
												<span
													aria-hidden="true"
													className={cn(
														'size-2 shrink-0 rounded-full',
														getProviderDotClass(item.provider),
													)}
												/>
												<span className="text-sm font-medium">
													{formatProviderName(item.provider)}
												</span>
												{item.quota && (
													<span className="truncate text-xs text-muted-foreground">
														{item.quota}
													</span>
												)}
												{item.window && (
													<Badge
														variant="outline"
														className="font-mono text-[11px]"
													>
														{item.window}
													</Badge>
												)}
											</div>

											<div className="flex shrink-0 items-center gap-3 text-xs tabular-nums">
												<span className="inline-flex items-center gap-1 font-medium text-foreground">
													<HugeiconsIcon
														icon={Clock01Icon}
														strokeWidth={2}
														className="size-3.5 text-muted-foreground"
													/>
													{formatRelativeReset(item.resetAtSeconds, nowMs)}
												</span>
												<span
													className="text-muted-foreground"
													title={new Date(
														item.resetAtSeconds * 1000,
													).toLocaleString()}
												>
													{formatLocalDateTime(item.resetAtSeconds, nowMs)}
												</span>
											</div>
										</li>
									))}
								</ul>
							)}
						</div>
					</div>
				)}
			</CardContent>
		</Card>
	);
}
