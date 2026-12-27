'use client';

import { useDeferredValue, useMemo, useState } from 'react';

import { missedVisits } from '@/lib/card';
import { customersCsv, groupNames } from '@/lib/csv';
import { money, plural, whole } from '@/lib/format';
import type { Totals } from '@/lib/insights';
import type { Customer, Group, Report } from '@/lib/report-schema';

import { Modal } from './Modal';
import { StampCard } from './StampCard';

type Shown = Group | 'everyone';
const order: Shown[] = ['drifting', 'regular', 'new', 'occasional', 'gone', 'everyone'];

const sorts = {
  spent: { label: 'Spent the most', by: (a: Customer, b: Customer) => b.year - a.year || b.spent - a.spent },
  quiet: { label: 'Quiet the longest', by: (a: Customer, b: Customer) => b.days[0] - a.days[0] },
  visits: { label: 'Most visits', by: (a: Customer, b: Customer) => b.visits - a.visits },
  name: { label: 'Name', by: (a: Customer, b: Customer) => a.name.localeCompare(b.name) },
};
const FIRST_ROWS = 6;
const MORE_ROWS = 25;

export function CustomerList({ report, totals }: { report: Report; totals: Totals }) {
  const [tab, setTab] = useState<Shown>(totals.drifting.customers > 0 ? 'drifting' : 'everyone');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<keyof typeof sorts>('spent');
  const [rows, setRows] = useState(FIRST_ROWS);
  const [open, setOpen] = useState<Customer | null>(null);
  const query = useDeferredValue(search.trim().toLowerCase());

  const list = useMemo(() => {
    const digits = query.replace(/\D/g, '').replace(/^0/, '');
    const found = report.customers.filter((customer) => {
      if (query) return customer.name.toLowerCase().includes(query) || (digits.length > 3 && customer.phone?.includes(digits));
      return tab === 'everyone' || customer.group === tab;
    });
    return found.sort(sorts[sort].by);
  }, [report, query, tab, sort]);

  const shown: Shown = query ? 'everyone' : tab;
  const count = (key: Shown) => (key === 'everyone' ? report.customers.length : totals[key].customers);

  function download() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([customersCsv(list, report.asOf)], { type: 'text/csv' }));
    link.download = `mohar-${query ? 'search' : shown === 'everyone' ? 'customers' : groupNames[shown].toLowerCase().replaceAll(' ', '-')}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <section className="list" aria-label="Customers">
      <div className="wrap">
        <div className="list-top">
          <h2 aria-live="polite">{query ? `${plural(list.length, 'customer')} found.` : headline(shown, report, totals)}</h2>
          <button type="button" className="button button-line" onClick={download} disabled={list.length === 0}>
            {list.length === 1 ? 'Download this one' : `Download all ${whole(list.length)}`}
          </button>
        </div>

        <div className="tools">
          <div className="tabs" role="group" aria-label="Which customers to show">
            {order.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={shown === key}
                onClick={() => {
                  setTab(key);
                  setSearch('');
                  setRows(FIRST_ROWS);
                }}
              >
                <i className={`dot dot-${key}`} />
                {key === 'everyone' ? 'Everyone' : groupNames[key]} <b>{whole(count(key))}</b>
              </button>
            ))}
          </div>
          <div className="finders">
            <input type="search" placeholder="Find a customer" aria-label="Find a customer" value={search} onChange={(event) => setSearch(event.target.value)} />
            <select aria-label="Sort by" value={sort} onChange={(event) => setSort(event.target.value as keyof typeof sorts)}>
              {Object.entries(sorts).map(([key, { label }]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {list.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th scope="col">Customer</th>
                <th scope="col" className="wide-only">
                  Visits, and the ones they missed
                </th>
                <th scope="col">Quiet for</th>
                <th scope="col">Spent this past year</th>
              </tr>
            </thead>
            <tbody>
              {list.slice(0, rows).map((customer, i) => (
                <tr key={`${customer.name}-${i}`} onClick={() => setOpen(customer)}>
                  <th scope="row">
                    <button type="button" dir="auto" aria-haspopup="dialog">
                      {customer.name}
                    </button>
                  </th>
                  <td className="wide-only">
                    <Dots customer={customer} />
                  </td>
                  <td>{customer.days[0] === 0 ? 'Just visited' : plural(customer.days[0], 'day')}</td>
                  <td>{money(customer.year, report.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="nothing">{query ? 'Nobody by that name. Check the spelling, or search part of it.' : 'Nobody is in this group right now.'}</p>
        )}
        {list.length > rows && (
          <button type="button" className="button button-line more-rows" onClick={() => setRows(rows + MORE_ROWS)}>
            Show {Math.min(MORE_ROWS, list.length - rows)} more
          </button>
        )}
        <HowItDecides />
      </div>

      <Modal open={open !== null} onClose={() => setOpen(null)} label={open ? `Stamp card for ${open.name}` : 'Stamp card'} wide>
        {open && <StampCard customer={open} report={report} />}
      </Modal>
    </section>
  );
}

function headline(shown: Shown, report: Report, totals: Totals): string {
  if (shown === 'everyone') return `${plural(report.customers.length, 'customer')} in all.`;
  const { customers, year } = totals[shown];
  const one = customers === 1;
  const spent = ` ${one ? 'This one' : 'They'} spent ${money(year, report.currency)} with you this past year.`;
  switch (shown) {
    case 'drifting':
      return customers === 0 ? 'No regulars are drifting away right now.' : `${plural(customers, 'good customer')} ${one ? 'has' : 'have'} missed ${one ? 'the' : 'their'} usual visits.${spent}`;
    case 'regular':
      return customers === 0 ? 'No regulars yet.' : `${plural(customers, 'regular')} ${one ? 'keeps' : 'keep'} coming back.${spent}`;
    case 'new':
      return `${plural(customers, 'customer')} placed ${one ? 'a' : 'their'} first order in the last 30 days.`;
    case 'occasional':
      return `${plural(customers, 'customer')} ${one ? 'comes' : 'come'} now and then.`;
    case 'gone':
      return `${plural(customers, 'customer')} ${one ? "hasn't" : "haven't"} been back in a long time.`;
  }
}

function Dots({ customer }: { customer: Customer }) {
  const missed = missedVisits(customer);
  const stamps = Math.min(customer.visits, 18);
  const rings = Math.min(missed, 6);
  return (
    <span className="dots" role="img" aria-label={`${plural(customer.visits, 'visit')}${missed ? `, ${whole(missed)} missed` : ''}`}>
      {customer.visits > stamps && <small>+{customer.visits - stamps}</small>}
      {Array.from({ length: stamps }, (_, i) => (
        <i key={i} className={`dot dot-${customer.group === 'new' ? 'new' : 'regular'}`} />
      ))}
      {Array.from({ length: rings }, (_, i) => (
        <i key={`missed-${i}`} className="dot dot-missed" />
      ))}
      {missed > rings && <small>+{missed - rings}</small>}
    </span>
  );
}

function HowItDecides() {
  return (
    <details className="how">
      <summary>How does Mohar decide?</summary>
      <p>Everyone is judged by their own rhythm: the usual number of days between their visits. Days are counted up to the last order in the file.</p>
      <dl>
        <dt>Regulars</dt>
        <dd>Came at least three times, and it&rsquo;s been no longer than twice their usual gap.</dd>
        <dt>Drifting away</dt>
        <dd>Used to come steadily and have now been quiet for more than twice their usual gap. Message these first.</dd>
        <dt>New</dt>
        <dd>Placed their first order in the last 30 days.</dd>
        <dt>Now and then</dt>
        <dd>Came once or twice, most recently within four months.</dd>
        <dt>Gone</dt>
        <dd>Quiet for five of their usual gaps or about half a year. For people who came once or twice, four months.</dd>
      </dl>
    </details>
  );
}
