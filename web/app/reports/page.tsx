import type { Metadata } from 'next';
import Link from 'next/link';

import { SignOut } from '@/components/Account';
import { DeleteAccount, DeleteReport } from '@/components/Delete';
import { SignInHere } from '@/components/SignInHere';
import { daysBefore, longDate, plural } from '@/lib/format';
import { currentUser } from '@/lib/server/auth';
import { listReports } from '@/lib/server/reports';

export const metadata: Metadata = { title: 'My reports', robots: { index: false } };

export default async function Reports() {
  const user = await currentUser();
  if (!user) return <SignInHere title="My reports" text="Sign in to see the reports you saved." />;
  const reports = await listReports(user.id);

  return (
    <section className="reports wrap">
      <h1>My reports</h1>
      <p>
        Signed in as {user.email}. <SignOut />
      </p>
      {reports.length === 0 ? (
        <div className="no-reports">
          <p>Nothing saved yet. Open a file of orders, then press &ldquo;Save this report&rdquo;.</p>
          <Link className="button" href="/#upload">
            Open a file
          </Link>
        </div>
      ) : (
        <ul>
          {reports.map((report) => (
            <li key={report.id}>
              <Link href={`/reports/${report.id}`}>
                <h2 dir="auto">{report.name}</h2>
                <p>
                  {plural(report.customers, 'customer')}, <strong>{report.drifting} drifting away</strong>
                </p>
                <p className="small">Orders up to {longDate(daysBefore(report.asOf, 0))}</p>
              </Link>
              <DeleteReport id={report.id} name={report.name} />
            </li>
          ))}
        </ul>
      )}
      <DeleteAccount />
    </section>
  );
}
