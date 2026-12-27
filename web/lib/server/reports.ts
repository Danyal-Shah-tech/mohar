import 'server-only';

import { reportSchema, type Report } from '../report-schema.ts';
import { pool } from './db.ts';

export const MOST_REPORTS = 20;

export interface SavedReport {
  id: string;
  name: string;
  customers: number;
  drifting: number;
  asOf: string;
  savedOn: string;
}

const isId = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

// Every query names the owner, so a guessed id never opens someone else's report.

export async function listReports(userId: string): Promise<SavedReport[]> {
  const { rows } = await pool.query<SavedReport>(
    `select id, name, customers, drifting, to_char(as_of, 'YYYY-MM-DD') as "asOf", to_char(created_at at time zone 'utc', 'YYYY-MM-DD') as "savedOn"
     from report where user_id = $1 order by created_at desc`,
    [userId],
  );
  return rows;
}

export async function openReport(userId: string, id: string): Promise<{ name: string; report: Report } | null> {
  if (!isId(id)) return null;
  const { rows } = await pool.query('select name, data from report where user_id = $1 and id = $2', [userId, id]);
  return rows.length > 0 ? { name: rows[0].name, report: reportSchema.parse(rows[0].data) } : null;
}

/** Returns the new id, or null when the account is full. */
export async function saveReport(userId: string, name: string, report: Report): Promise<string | null> {
  const drifting = report.customers.filter(({ group }) => group === 'drifting').length;
  const { rows } = await pool.query(
    `insert into report (user_id, name, customers, drifting, as_of, data)
     select $1, $2, $3, $4, $5, $6 where (select count(*) from report where user_id = $1) < $7
     returning id`,
    [userId, name, report.customers.length, drifting, report.asOf, JSON.stringify(report), MOST_REPORTS],
  );
  return rows[0]?.id ?? null;
}

export async function deleteReport(userId: string, id: string): Promise<boolean> {
  if (!isId(id)) return false;
  const { rowCount } = await pool.query('delete from report where user_id = $1 and id = $2', [userId, id]);
  return rowCount === 1;
}
