import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ReportView } from '@/components/ReportView';
import { SignInHere } from '@/components/SignInHere';
import { daysBefore, longDate, plural } from '@/lib/format';
import { currentUser } from '@/lib/server/auth';
import { openReport } from '@/lib/server/reports';

export const metadata: Metadata = { title: 'Saved report', robots: { index: false } };

export default async function SavedReport({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return <SignInHere title="Saved report" text="Sign in with the account that saved this report to open it." />;
  const saved = await openReport(user.id, id);
  if (!saved) notFound();
  const { name, report } = saved;

  return (
    <ReportView
      report={report}
      intro={
        <>
          <h1 dir="auto">{name}</h1>
          <p>
            {plural(report.orders, 'order')} from {plural(report.customers.length, 'customer')}, from {longDate(daysBefore(report.since, 0))} to{' '}
            {longDate(daysBefore(report.asOf, 0))}.
          </p>
          <div className="actions">
            <Link className="button" href="/#upload">
              Open a newer file
            </Link>
            <Link className="button button-line" href="/reports">
              All my reports
            </Link>
          </div>
        </>
      }
    />
  );
}
