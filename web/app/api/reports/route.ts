import { z } from 'zod';

import { reportSchema } from '@/lib/report-schema';
import { currentUser } from '@/lib/server/auth';
import { MOST_REPORTS, saveReport } from '@/lib/server/reports';
import { fromThisSite } from '@/lib/server/same-origin';

const MAX_BYTES = 4_000_000;
const body = z.strictObject({ name: z.string().trim().min(1).max(80), report: reportSchema });

const problem = (message: string, status: number) => Response.json({ message }, { status });

export async function POST(request: Request): Promise<Response> {
  if (!fromThisSite(request)) return problem('Open Mohar and save from there.', 403);
  const user = await currentUser();
  if (!user) return problem('Sign in to save this report.', 401);
  const text = await request.text();
  if (text.length > MAX_BYTES) return problem('This report is too large to save. Upload a shorter period.', 413);
  const parsed = body.safeParse(parseJson(text));
  if (!parsed.success) return problem("This report couldn't be saved. Upload the file again and retry.", 400);
  const id = await saveReport(user.id, parsed.data.name, parsed.data.report);
  return id ? Response.json({ id }, { status: 201 }) : problem(`You have ${MOST_REPORTS} saved reports, which is the most. Delete one first.`, 409);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
