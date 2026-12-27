import { z } from 'zod';

/** What the analysis service sends and what a saved report must look like. */
export const groups = ['regular', 'drifting', 'new', 'occasional', 'gone'] as const;

const count = z.int().min(0);

const customer = z.strictObject({
  name: z.string().min(1).max(200),
  phone: z.string().regex(/^\d{10,15}$/).nullable(),
  group: z.enum(groups),
  visits: z.int().min(1),
  /** Days before `asOf` of the latest visits, newest first. */
  days: z.array(count).min(1).max(24),
  /** Usual days between visits, known after three visits. */
  gap: z.number().min(0).nullable(),
  spent: z.number(),
  /** Spent in the 365 days before `asOf`. */
  year: z.number(),
});

export const reportSchema = z.strictObject({
  version: z.literal(1),
  /** The last day in the file. Every "days ago" is counted from here, not from today. */
  asOf: z.iso.date(),
  since: z.iso.date(),
  currency: z.strictObject({ symbol: z.string().max(5), word: z.string().max(20) }).nullable(),
  orders: z.int().min(1),
  sales: z.number(),
  customers: z.array(customer).min(1).max(20_000),
  /** Sales from first orders (`fresh`) and from people who came back (`back`). */
  months: z.array(z.strictObject({ month: z.string().regex(/^\d{4}-\d{2}$/), fresh: z.number(), back: z.number() })).min(1).max(600),
  notes: z.strictObject({
    rows: count,
    noCustomer: count,
    noDate: count,
    noAmount: count,
    calledOff: count,
    walkIn: count,
    walkInSales: z.number(),
    dayFirst: z.boolean(),
    dayFirstSure: z.boolean(),
  }),
});

export type Report = z.infer<typeof reportSchema>;
export type Customer = Report['customers'][number];
export type Group = Customer['group'];
