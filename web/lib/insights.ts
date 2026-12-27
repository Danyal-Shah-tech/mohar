import { groups, type Customer, type Group, type Report } from './report-schema.ts';

export type Totals = Record<Group, { customers: number; sales: number; year: number }>;

export function totalsOf(customers: Customer[]): Totals {
  const totals = Object.fromEntries(groups.map((group) => [group, { customers: 0, sales: 0, year: 0 }])) as Totals;
  for (const { group, spent, year } of customers) {
    totals[group].customers += 1;
    totals[group].sales += spent;
    totals[group].year += year;
  }
  return totals;
}

/** Split 100 between parts so the pieces always add up to 100 (largest remainder). */
export function outOf100(parts: number[]): number[] {
  const safe = parts.map((part) => Math.max(0, part));
  const sum = safe.reduce((a, b) => a + b, 0);
  if (sum === 0) return parts.map(() => 0);
  const exact = safe.map((part) => (part / sum) * 100);
  const result = exact.map(Math.floor);
  const byRemainder = exact.map((_, i) => i).sort((a, b) => exact[b] - result[b] - (exact[a] - result[a]));
  const left = 100 - result.reduce((a, b) => a + b, 0);
  for (const i of byRemainder.slice(0, left)) result[i] += 1;
  return result;
}

/** Per cent of a month's sales that came from people who had bought before. */
export function returningShare({ fresh, back }: Report['months'][number]): number {
  return fresh + back > 0 ? Math.round((Math.max(0, back) / (Math.max(0, fresh) + Math.max(0, back))) * 100) : 0;
}

/** The latest month, and the same month a year earlier when the file goes back that far. */
export function thisYearAndLast(months: Report['months']): { now: number; before: number | null } {
  const latest = months[months.length - 1];
  const [year, month] = latest.month.split('-');
  const before = months.find((m) => m.month === `${Number(year) - 1}-${month}`);
  return { now: returningShare(latest), before: before ? returningShare(before) : null };
}

/** Four people worth meeting first: two who are drifting, a regular whose visit is due next, and someone new. */
export function introductions(customers: Customer[]): number[] {
  const all = customers.map((customer, i) => ({ customer, i }));
  const of = (group: Group) => all.filter(({ customer }) => customer.group === group);
  const due = of('regular')
    .filter(({ customer }) => customer.visits >= 5 && (customer.gap ?? 0) > customer.days[0])
    .sort((a, b) => a.customer.gap! - a.customer.days[0] - (b.customer.gap! - b.customer.days[0]) || b.customer.year - a.customer.year);
  const picks = [...of('drifting').slice(0, 2), ...due.slice(0, 1), ...of('new').slice(0, 1)];
  const rest = all.filter(({ i }) => !picks.some((pick) => pick.i === i));
  return [...picks, ...rest].slice(0, 4).map(({ i }) => i);
}
