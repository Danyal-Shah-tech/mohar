import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe as suite, test } from 'node:test';

import { describe, missedVisits, PLACES, slotsFor } from './card.ts';
import { customersCsv } from './csv.ts';
import { every, money, plural } from './format.ts';
import { hundred, introductions, outOf100, regularsSentence, returningSentence, returningShare, totalsOf } from './insights.ts';
import { greetingName, messageFor, whatsAppLink } from './message.ts';
import { reportSchema, type Customer } from './report-schema.ts';
import { databaseUrl } from './server/database-url.ts';
import { siteUrl } from './site.ts';

const rupees = { symbol: 'Rs', word: 'rupees' };
const person = (over: Partial<Customer> = {}): Customer => ({
  name: 'Uzma Raza', phone: null, group: 'drifting', visits: 4, days: [40, 50, 60, 70], gap: 10, spent: 900, year: 900, ...over,
});
const sample = reportSchema.parse(JSON.parse(readFileSync(new URL('../data/sample-report.json', import.meta.url), 'utf8')));

suite('money and words', () => {
  test('money keeps its symbol and drops needless decimals', () => {
    assert.equal(money(63270, rupees), 'Rs\u00a063,270');
    assert.equal(money(12.5, { symbol: '$', word: 'dollars' }), '$12.50');
    assert.equal(money(1234.56, { symbol: '€', word: 'euros' }), '€1,235');
    assert.equal(money(-450, null), '−450');
  });
  test('plurals and rhythms read like speech', () => {
    assert.equal(plural(1, 'visit'), '1\u00a0visit');
    assert.equal(plural(1200, 'visit'), '1,200\u00a0visits');
    assert.deepEqual([1, 7, 17.5].map(every), ['every day', 'every week', 'every 18 days']);
  });
});

suite('the stamp card', () => {
  test('always has 24 places', () => {
    for (const customer of sample.customers) assert.equal(slotsFor(customer, sample.asOf).length, PLACES);
  });
  test('shows a stamp per visit and the dates that were missed', () => {
    const slots = slotsFor(person(), '2026-12-27');
    assert.equal(slots.filter((s) => s.kind === 'stamp').length, 4);
    assert.deepEqual(slots.filter((s) => s.kind === 'missed'), [
      { kind: 'missed', day: '27', month: 'Nov' }, { kind: 'missed', day: '7', month: 'Dec' }, { kind: 'missed', day: '17', month: 'Dec' }, { kind: 'missed', day: '27', month: 'Dec' },
    ]);
  });
  test('a regular gets the date of the next visit instead', () => {
    const slots = slotsFor(person({ group: 'regular', days: [3, 13, 23, 33] }), '2026-12-27');
    assert.deepEqual(slots.find((s) => s.kind === 'due'), { kind: 'due', day: '3', month: 'Jan' });
    assert.equal(missedVisits(person({ group: 'regular', days: [12] })), 0);
  });
  test('counts what does not fit', () => {
    const many = person({ visits: 40, days: Array.from({ length: 24 }, (_, i) => 100 + i * 5), gap: 5, group: 'gone' });
    const slots = slotsFor(many, '2026-12-27');
    assert.deepEqual(slots[0], { kind: 'more', label: '+25' });
    assert.equal(slots.filter((s) => s.kind === 'stamp').length, 15);
    assert.deepEqual(slots[23], { kind: 'more', label: '+13' }); // 20 missed: 7 dates, then 13 more
  });
  test('ink is fresher for recent visits', () => {
    const inks = slotsFor(person(), '2026-12-27').flatMap((s) => (s.kind === 'stamp' ? [s.ink] : []));
    assert.deepEqual(inks, [0.625, 0.75, 0.875, 1]);
  });
  test('says something true for every customer in the sample', () => {
    for (const customer of sample.customers) {
      const { rhythm, headline, detail } = describe(customer, sample);
      assert.ok(rhythm && headline && detail);
      assert.doesNotMatch(rhythm + headline + detail, /undefined|NaN|null|\b0 visits|\b1\u00a0\w+s\b/);
    }
  });
});

suite('messages', () => {
  test('greets people the way a shopkeeper would', () => {
    assert.equal(greetingName('Uzma Raza'), 'Uzma');
    assert.equal(greetingName('Muhammad Arslan Khalid'), 'Muhammad Arslan');
    assert.equal(greetingName('Dr. Kaleem'), 'Dr. Kaleem');
    assert.equal(greetingName('Al-Noor Traders'), 'Al-Noor Traders');
    assert.equal(greetingName('عظمیٰ رضا'), 'عظمیٰ');
    assert.equal(greetingName('uzma@example.com'), null);
    assert.equal(greetingName('17850'), null);
  });
  test('every group has a message in both languages', () => {
    for (const group of ['regular', 'drifting', 'new', 'occasional', 'gone'] as const) {
      assert.match(messageFor({ name: 'Uzma Raza', group }, 'english'), /^Hi Uzma, /);
      assert.match(messageFor({ name: 'Uzma Raza', group }, 'romanUrdu'), /^Assalam o alaikum Uzma! /);
      assert.match(messageFor({ name: '17850', group }, 'english'), /^Hello, /);
    }
  });
  test('WhatsApp links carry the text safely', () => {
    assert.equal(whatsAppLink('923001234567', 'Hi & welcome?'), 'https://wa.me/923001234567?text=Hi%20%26%20welcome%3F');
    assert.equal(whatsAppLink(null, 'Hi'), 'https://wa.me/?text=Hi');
  });
});

suite('totals', () => {
  test('groups add up to the whole shop', () => {
    const totals = Object.values(totalsOf(sample.customers));
    assert.equal(totals.reduce((n, t) => n + t.customers, 0), sample.customers.length);
    assert.ok(Math.abs(totals.reduce((n, t) => n + t.sales, 0) - sample.sales) < 0.01);
  });
  test('100 dots are always 100 dots', () => {
    assert.deepEqual(outOf100([1, 1, 1]), [34, 33, 33]);
    assert.deepEqual(outOf100([0, 0]), [0, 0]);
    assert.deepEqual(outOf100([5, -1]), [100, 0]);
    const totals = totalsOf(sample.customers);
    assert.equal(outOf100(Object.values(totals).map((t) => t.sales)).reduce((a, b) => a + b), 100);
  });
  test('returning customers: compares with last year only when the file goes back far enough', () => {
    assert.equal(returningShare({ month: '2026-01', fresh: 25, back: 75 }), 75);
    assert.equal(returningShare({ month: '2026-01', fresh: 0, back: 0 }), 0);
    assert.equal(returningSentence(sample.months), 'Returning customers bring in 87% of a month’s sales. A year ago it was 59%.');
    // The same shop, but the file starts later: last December is now too close to the start to be trusted.
    assert.equal(returningSentence(sample.months.slice(1)), 'Returning customers bring in 87% of a month’s sales.');
    assert.equal(returningSentence(sample.months.slice(-3)), 'Returning customers bring in at least 87% of a month’s sales.');
    const short = (fresh: number, back: number) => returningSentence([{ month: '2026-12', fresh, back }]);
    assert.equal(short(90, 0), 'Nobody in this file has come back a second time yet.');
    assert.equal(short(0, 90), 'Returning customers bring in 100% of a month\u2019s sales.');
    const steady = sample.months.map((m) => ({ ...m, fresh: 20, back: 80 }));
    assert.equal(returningSentence(steady), 'Returning customers bring in 80% of a month’s sales. That is about the same as a year ago.');
  });
  test('what the regulars are worth, in words that fit the shop', () => {
    const shop = (regular: [number, number], rest: [number, number], group: 'gone' | 'drifting' = 'gone') => {
      const totals = totalsOf([]);
      totals.regular = { customers: regular[0], sales: regular[1], year: 0 };
      totals[group] = { customers: rest[0], sales: rest[1], year: 0 };
      return totals;
    };
    const say = (totals: ReturnType<typeof shop>, months = sample.months) => regularsSentence(totals, months, 'rupees');
    const totals = totalsOf(sample.customers);
    assert.equal(say(totals), '30 of every 100 customers bring in 62 of every 100 rupees');
    assert.equal(hundred(totals, (t) => t.customers)[0], 30);
    assert.equal(regularsSentence(totals, sample.months), '30 of every 100 customers bring in 62% of your sales');
    assert.equal(say(shop([60, 590], [40, 410])), 'Your regulars spend about as much as everyone else.');
    assert.equal(say(shop([60, 300], [40, 700])), '60 of every 100 customers bring in only 30 of every 100 rupees');
    assert.equal(say(shop([2, 50], [1500, 950])), 'Only 2 of your 1,502 customers come regularly.');
    assert.equal(say(shop([10, 100], [0, 0])), 'Every one of your customers is a regular.');
    assert.equal(say(shop([0, 0], [9, 100])), 'Nobody is coming on a steady rhythm right now.');
    assert.equal(say(shop([0, 0], [9, 100]), [{ month: '2026-12', fresh: 90, back: 10 }]), 'No regulars yet. Most of your sales come from first visits.');
  });
  test('introduces four different people, drifting ones first', () => {
    const picks = introductions(sample.customers);
    assert.equal(new Set(picks).size, 4);
    assert.deepEqual(picks.map((i) => sample.customers[i].group), ['drifting', 'drifting', 'regular', 'new']);
    assert.equal(introductions([person()]).length, 1);
  });
});

suite('the download', () => {
  test('opens cleanly in Excel and cannot run formulas', () => {
    const csv = customersCsv([person({ name: '=HYPERLINK("http://bad")', phone: '923001234567' })], '2026-12-27');
    assert.ok(csv.startsWith('\ufeffCustomer,Phone,Group'));
    assert.ok(csv.includes(`"'=HYPERLINK(""http://bad"")",923001234567,Drifting away,4,10,2026-11-17,40,4,900,900,`));
  });
});

suite('settings', () => {
  const env = (values: Record<string, string>) => values as NodeJS.ProcessEnv;
  test('the public address is used in production only', () => {
    assert.equal(siteUrl(env({ VERCEL_ENV: 'production', VERCEL_URL: 'mohar-abc.vercel.app' })), 'https://mohar-cards.vercel.app');
    assert.equal(siteUrl(env({ VERCEL_ENV: 'preview', VERCEL_URL: 'mohar-abc.vercel.app' })), 'https://mohar-abc.vercel.app');
    assert.equal(siteUrl(env({ SITE_URL: 'https://shop.example' })), 'https://shop.example');
    assert.equal(siteUrl(env({})), 'http://localhost:3000');
  });
  test('the database address is optional and always checked', () => {
    assert.equal(databaseUrl(env({})), null);
    assert.equal(databaseUrl(env({ POSTGRES_URL: 'postgres://a' })), 'postgres://a');
    assert.equal(databaseUrl(env({ DATABASE_URL: 'postgres://a/b?sslmode=require&x=1' })), 'postgres://a/b?sslmode=verify-full&x=1');
  });
});
