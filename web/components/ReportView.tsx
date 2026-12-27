'use client';

import { useMemo, useState, type ReactNode } from 'react';

import { introductions, totalsOf } from '@/lib/insights';
import type { Report } from '@/lib/report-schema';

import { CustomerList } from './CustomerList';
import { MoneySection } from './MoneySection';
import { StampCard } from './StampCard';
import { StampPicker } from './StampPicker';

/** One shop's report. `intro` is what stands next to the first stamp card. */
export function ReportView({ report, intro }: { report: Report; intro: ReactNode }) {
  const totals = useMemo(() => totalsOf(report.customers), [report]);
  const faces = useMemo(() => introductions(report.customers), [report]);
  const [face, setFace] = useState(faces[0]);

  return (
    <>
      <section className="hero wrap">
        <div className="hero-copy">{intro}</div>
        <div className="hero-card">
          <div className="stack">
            <StampCard customer={report.customers[face]} report={report} />
          </div>
          <div className="under-card">
            {faces.length > 1 && (
              <div className="faces" role="group" aria-label="Whose card to show">
                {faces.map((i) => (
                  <button key={i} type="button" dir="auto" aria-pressed={face === i} onClick={() => setFace(i)}>
                    {report.customers[i].name}
                  </button>
                ))}
              </div>
            )}
            <StampPicker />
          </div>
        </div>
      </section>
      <CustomerList report={report} totals={totals} />
      <MoneySection report={report} totals={totals} />
    </>
  );
}
