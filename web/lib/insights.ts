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

/** Every 100 customers (or rupees) as [regulars, drifting, new, the rest]. */
export function hundred(totals: Totals, of: (total: Totals[Group]) => number): number[] {
  return outOf100([of(totals.regular), of(totals.drifting), of(totals.new), of(totals.occasional) + of(totals.gone)]);
}

/** Per cent of a month's sales that came from people who had bought before. */
export function returningShare({ fresh, back }: Report['months'][number]): number {
  return fresh + back > 0 ? Math.round((Math.max(0, back) / (Math.max(0, fresh) + Math.max(0, back))) * 100) : 0;
}

/**
 * A file cannot know who was a customer before it begins, so its first months make returning customers look new.
 * On a real shop's orders (analysis/backtest.py) their share came out 27 points too low with one earlier month in the
 * file, 10 with three and 5 with five.
 */
const MONTHS_TO_TRUST = 5;
const CLOSE = 5; // points out of 100 that are not worth calling a difference

export function returningSentence(months: Report['months']): string {
  if (months.every(({ back }) => back <= 0)) return 'Nobody in this file has come back a second time yet.';
  const latest = months.length - 1;
  const now = returningShare(months[latest]);
  const about = (amount: string) => `Returning customers bring in ${amount} of a month’s sales.`;
  if (latest < MONTHS_TO_TRUST) return about(now === 0 || now === 100 ? `${now}%` : `at least ${now}%`);

  const [year, month] = months[latest].month.split('-');
  const lastYear = months.findIndex((m) => m.month === `${Number(year) - 1}-${month}`);
  if (lastYear < MONTHS_TO_TRUST) return about(`${now}%`);
  const before = returningShare(months[lastYear]);
  return `${about(`${now}%`)} ${Math.abs(now - before) < CLOSE ? 'That is about the same as a year ago.' : `A year ago it was ${before}%.`}`;
}

/** What the regulars are worth to the shop. */
export function regularsSentence(totals: Totals, months: Report['months'], word?: string): string {
  const regulars = totals.regular.customers;
  const everyone = groups.reduce((sum, group) => sum + totals[group].customers, 0);
  if (regulars === 0) {
    const sum = (kind: 'fresh' | 'back') => months.reduce((total, month) => total + month[kind], 0);
    return sum('back') < sum('fresh') ? 'No regulars yet. Most of your sales come from first visits.' : 'Nobody is coming on a steady rhythm right now.';
  }
  const [people] = hundred(totals, (total) => total.customers);
  const [sales] = hundred(totals, (total) => total.sales);
  if (regulars === everyone) return 'Every one of your customers is a regular.';
  if (people === 0) return `Only ${regulars} of your ${everyone.toLocaleString('en-US')} customers come regularly.`;
  if (Math.abs(sales - people) < CLOSE) return 'Your regulars spend about as much as everyone else.';
  return `${people} of every 100 customers bring in ${sales < people ? 'only ' : ''}${word ? `${sales} of every 100 ${word}` : `${sales}% of your sales`}`;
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
