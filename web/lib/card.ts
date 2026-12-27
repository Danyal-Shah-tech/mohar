import { dayNumber, daysBefore, every, longDate, money, monthName, plural, shortDate } from './format.ts';
import type { Customer, Report } from './report-schema.ts';

export const PLACES = 24;
const MOST_MISSED = 8;

export type Slot =
  | { kind: 'stamp'; date: string; ink: number }
  | { kind: 'missed' | 'due'; day: string; month: string }
  | { kind: 'more'; label: string }
  | { kind: 'empty' };

/** Visits that should have happened since the last one, going by the customer's own rhythm. */
export function missedVisits({ group, gap, days }: Customer): number {
  if (!gap || (group !== 'drifting' && group !== 'gone')) return 0;
  return Math.floor(days[0] / gap);
}

/** The 24 places on a card: earlier visits, stamps, then the dates that came and went. */
export function slotsFor(customer: Customer, asOf: string): Slot[] {
  const { gap, days, visits, group } = customer;
  const missed = missedVisits(customer);
  const expected = (n: number) => {
    const date = daysBefore(asOf, days[0] - Math.round((gap ?? 0) * n));
    return { day: dayNumber(date), month: monthName(date) };
  };

  const after: Slot[] = [];
  for (let n = 1; n <= Math.min(missed, MOST_MISSED); n++) {
    const last = n === MOST_MISSED && missed > MOST_MISSED;
    after.push(last ? { kind: 'more', label: `+${missed - MOST_MISSED + 1}` } : { kind: 'missed', ...expected(n) });
  }
  if (group === 'regular' && gap) after.push({ kind: 'due', ...expected(1) });

  const room = PLACES - after.length;
  const shown = visits > room ? room - 1 : visits;
  const stamps: Slot[] = days
    .slice(0, shown)
    .reverse()
    .map((ago, i, all) => ({ kind: 'stamp', date: longDate(daysBefore(asOf, ago)), ink: 0.5 + (0.5 * (i + 1)) / all.length }));
  const before: Slot[] = visits > shown ? [{ kind: 'more', label: `+${visits - shown}` }] : [];
  const slots = [...before, ...stamps, ...after];
  return [...slots, ...Array.from({ length: PLACES - slots.length }, (): Slot => ({ kind: 'empty' }))];
}

/** What the card says about someone, in one short line each. */
export function describe(customer: Customer, report: Pick<Report, 'asOf' | 'currency'>): { rhythm: string; headline: string; detail: string } {
  const { group, gap, visits, days, year } = customer;
  const quiet = days[0];
  const last = quiet === 0 ? `Last order was on ${shortDate(daysBefore(report.asOf, 0))}, the last day in this file.` : `Last order was ${plural(quiet, 'day')} ago.`;
  const spent = year > 0 ? ` Spent ${money(year, report.currency)} with you this past year.` : '';
  const used = gap === null ? (visits === 1 ? 'Came once' : 'Came twice') : `Used to come ${every(gap)}`;

  switch (group) {
    case 'drifting':
      return { rhythm: used, headline: `${plural(missedVisits(customer), 'visit')} missed.`, detail: last + spent };
    case 'gone':
      return { rhythm: used, headline: 'Away for a long time.', detail: last + spent };
    case 'new':
      return { rhythm: 'New customer', headline: visits === 1 ? 'First order.' : 'Already back for more.', detail: last + spent };
    case 'occasional':
      return { rhythm: 'Comes now and then', headline: 'No clear rhythm yet.', detail: last + spent };
    case 'regular': {
      const left = Math.round((gap ?? 0) - quiet);
      const next = left > 1 ? ` The next one is due in about ${plural(left, 'day')}.` : left >= -1 ? ' The next one is due about now.' : '';
      return { rhythm: `Comes ${every(gap ?? 0)}`, headline: left >= -1 ? 'Right on time.' : 'A little late.', detail: last + next + spent };
    }
  }
}
