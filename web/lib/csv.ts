import { missedVisits } from './card.ts';
import { daysBefore, isoDate } from './format.ts';
import { messageFor } from './message.ts';
import type { Customer, Group } from './report-schema.ts';

export const groupNames: Record<Group, string> = { regular: 'Regulars', drifting: 'Drifting away', new: 'New', occasional: 'Now and then', gone: 'Gone' };

/** A cell that starts with = + - or @ would run as a formula in Excel, so it gets a quote mark in front. */
function cell(value: string | number | null): string {
  if (value === null) return '';
  if (typeof value === 'number') return String(value);
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function customersCsv(customers: Customer[], asOf: string): string {
  const rows: (string | number | null)[][] = [
    ['Customer', 'Phone', 'Group', 'Visits', 'Usual days between visits', 'Last order', 'Days quiet', 'Visits missed', 'Spent this past year', 'Spent in total', 'Message'],
    ...customers.map((c) => [
      c.name, c.phone, groupNames[c.group], c.visits, c.gap, isoDate(daysBefore(asOf, c.days[0])), c.days[0], missedVisits(c), c.year, c.spent, messageFor(c, 'english'),
    ]),
  ];
  return '\ufeff' + rows.map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'; // the mark tells Excel it is UTF-8
}
