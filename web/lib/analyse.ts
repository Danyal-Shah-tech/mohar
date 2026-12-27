import type { Report } from './report-schema.ts';

export const MAX_BYTES = 4_000_000;
export const ACCEPT = '.csv,.tsv,.txt,.xlsx,.xlsm,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Column numbers counted from 0, as the analysis service names them. */
export type Role = 'customer' | 'date' | 'amount' | 'order' | 'phone' | 'email' | 'quantity' | 'unit_price' | 'currency' | 'status' | 'cancelled';
export type Mapping = Record<Role, number | null>;
export interface Column {
  name: string;
  samples: string[];
}
export interface Choice {
  columns?: Mapping;
  dayFirst?: boolean;
}

export type Answer =
  | { status: 'ready'; report: Report; columns: Column[]; guess: Mapping }
  | { status: 'choose'; columns: Column[]; guess: Mapping }
  | { status: 'problem'; message: string };

const TOO_BIG = 'This file is over 4 MB. Export a shorter period, or save an Excel file as CSV.';

/** Send the file to the analysis service. Never throws: every failure comes back in words. */
export async function analyse(file: File, choice: Choice, signal: AbortSignal): Promise<Answer> {
  if (file.size > MAX_BYTES) return { status: 'problem', message: TOO_BIG };
  const form = new FormData();
  form.set('file', file);
  if (choice.columns) form.set('columns', JSON.stringify(choice.columns));
  if (choice.dayFirst !== undefined) form.set('day_first', String(choice.dayFirst));
  try {
    const response = await fetch('/api/analyse', { method: 'POST', body: form, signal });
    if (response.status === 413) return { status: 'problem', message: TOO_BIG };
    const answer = (await response.json()) as Answer;
    if (answer.status) return answer;
  } catch {
    if (signal.aborted) return { status: 'problem', message: 'Stopped.' };
    return { status: 'problem', message: "Mohar couldn't be reached. Check your connection and try again." };
  }
  return { status: 'problem', message: 'Something went wrong on our side. Try again in a minute.' };
}

let awake = false;

/** The analysis service sleeps when nobody uses it. Call this when someone reaches for a file, so it's up in time. */
export function wakeAnalysis(): void {
  if (awake) return;
  awake = true;
  fetch('/api/analyse').catch(() => (awake = false));
}
