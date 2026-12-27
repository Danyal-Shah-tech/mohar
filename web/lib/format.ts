import type { Report } from './report-schema.ts';

const NBSP = '\u00a0';

/** Rs 63,270 or $12.50. The space never breaks, so the symbol stays with its number. */
export function money(amount: number, currency: Report['currency']): string {
  const small = Math.abs(amount) < 1000 && !Number.isInteger(amount);
  const digits = Math.abs(amount).toLocaleString('en-US', { minimumFractionDigits: small ? 2 : 0, maximumFractionDigits: small ? 2 : 0 });
  const symbol = currency ? currency.symbol + (/[A-Za-z]$/.test(currency.symbol) ? NBSP : '') : '';
  return (amount < 0 ? '−' : '') + symbol + digits;
}

export const whole = (n: number): string => n.toLocaleString('en-US');

/** 1 visit, 4 visits */
export const plural = (n: number, one: string, many = `${one}s`): string => `${whole(n)}${NBSP}${n === 1 ? one : many}`;

/** The date `days` days before an ISO date. Dates have no time zone here, so everything stays in UTC. */
export function daysBefore(iso: string, days: number): Date {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date;
}

const show = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' });
  return (date: Date): string => format.format(date);
};
export const longDate = show({ day: 'numeric', month: 'short', year: 'numeric' });
export const shortDate = show({ day: 'numeric', month: 'short' });
export const dayNumber = show({ day: 'numeric' });
export const monthName = show({ month: 'short' });
export const fullMonth = show({ month: 'long' });
export const monthAndYear = show({ month: 'short', year: 'numeric' });
export const isoDate = (date: Date): string => date.toISOString().slice(0, 10);

/** every 18 days, every week, every day */
export function every(gap: number): string {
  const days = Math.max(1, Math.round(gap));
  return days === 1 ? 'every day' : days === 7 ? 'every week' : `every ${days} days`;
}
