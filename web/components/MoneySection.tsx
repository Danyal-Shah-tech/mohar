import { fullMonth, monthAndYear } from '@/lib/format';
import { hundred, regularsSentence, returningSentence, returningShare, type Totals } from '@/lib/insights';
import type { Report } from '@/lib/report-schema';

const MONTHS_SHOWN = 13; // a year, plus the same month last year

export function MoneySection({ report, totals }: { report: Report; totals: Totals }) {
  const word = report.currency?.word;
  const months = report.months.slice(-MONTHS_SHOWN);

  return (
    <section id="money" className="money wrap">
      <div className="shares">
        <h2>{regularsSentence(totals, report.months, word)}</h2>
        <div className="hundreds">
          <Hundred title="Of every 100 customers" split={hundred(totals, (total) => total.customers)} />
          <Hundred title={`Of every 100 ${word ?? 'in sales'}`} split={hundred(totals, (total) => total.sales)} />
        </div>
        <ul className="legend">
          <li><i className="dot dot-regular" />Regulars</li>
          <li><i className="dot dot-drifting" />Drifting away</li>
          <li><i className="dot dot-new" />New</li>
          <li><i className="dot dot-rest" />Now and then, or gone</li>
        </ul>
      </div>

      <div className="receipt">
        <h2>{returningSentence(report.months)}</h2>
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
