import { fullMonth, monthAndYear } from '@/lib/format';
import { outOf100, returningShare, thisYearAndLast, type Totals } from '@/lib/insights';
import type { Report } from '@/lib/report-schema';

const MONTHS_SHOWN = 13; // a year, plus the same month last year

export function MoneySection({ report, totals }: { report: Report; totals: Totals }) {
  const split = (of: (total: Totals[keyof Totals]) => number) =>
    outOf100([of(totals.regular), of(totals.drifting), of(totals.new), of(totals.occasional) + of(totals.gone)]);
  const people = split((total) => total.customers);
  const sales = split((total) => total.sales);
  const word = report.currency?.word;
  const months = report.months.slice(-MONTHS_SHOWN);
  const { now, before } = thisYearAndLast(report.months);

  return (
    <section id="money" className="money wrap">
      <div className="shares">
        <h2>
          {people[0] === 0
            ? 'No regulars yet. Most of your sales come from first visits.'
            : `${people[0]} of every 100 customers bring in ${word ? `${sales[0]} of every 100 ${word}` : `${sales[0]}% of your sales`}`}
        </h2>
        <div className="hundreds">
          <Hundred title="Of every 100 customers" split={people} />
          <Hundred title={`Of every 100 ${word ?? 'in sales'}`} split={sales} />
        </div>
        <ul className="legend">
          <li><i className="dot dot-regular" />Regulars</li>
          <li><i className="dot dot-drifting" />Drifting away</li>
          <li><i className="dot dot-new" />New</li>
          <li><i className="dot dot-rest" />Now and then, or gone</li>
        </ul>
      </div>

      <div className="receipt">
        <h2>
          Returning customers bring in {now}% of a month&rsquo;s sales.{before !== null && before !== now && ` A year ago it was ${before}%.`}
        </h2>
        <dl>
          {months.map((month, i) => {
            const date = new Date(`${month.month}-01T00:00:00Z`);
            const share = returningShare(month);
            return (
              <div key={month.month}>
                <dt>{i === 0 || date.getUTCMonth() === 0 ? monthAndYear(date) : fullMonth(date)}</dt>
                <dd className="bar"><i style={{ width: `${share}%` }} /></dd>
                <dd>{share}%</dd>
              </div>
            );
          })}
        </dl>
        <p>The rest are first orders. People who bought before this file begins look new in its first months.</p>
      </div>
    </section>
  );
}

function Hundred({ title, split: [regular, drifting, fresh, rest] }: { title: string; split: number[] }) {
  const kinds = [...Array(regular).fill('regular'), ...Array(drifting).fill('drifting'), ...Array(fresh).fill('new'), ...Array(rest).fill('rest')];
  return (
    <figure>
      <figcaption>{title}</figcaption>
      <div className="hundred" role="img" aria-label={`${regular} from regulars, ${drifting} from people drifting away, ${fresh} from new customers, ${rest} from the rest`}>
        {kinds.map((kind, i) => (
          <i key={i} className={`dot dot-${kind}`} />
        ))}
      </div>
    </figure>
  );
}
