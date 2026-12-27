'use client';

import type { CSSProperties } from 'react';

import { describe, slotsFor, type Slot } from '@/lib/card';
import { plural } from '@/lib/format';
import type { Customer, Report } from '@/lib/report-schema';

import { MessageBox } from './MessageBox';
import { usePreferences, type Stamp } from './Preferences';

// No two stamps land at the same angle.
const TURNS = [-14, 8, -5, 17, -21, 3, 11, -9, 19, -16, 6, -3, 14, -11, 9, -18, 5, 12, -7, 15, -13, 2, 10, -6];

export function StampCard({ customer, report }: { customer: Customer; report: Pick<Report, 'asOf' | 'currency'> }) {
  const { stamp } = usePreferences();
  const slots = slotsFor(customer, report.asOf);
  const { rhythm, headline, detail } = describe(customer, report);
  const who = `${customer.name}-${customer.visits}-${customer.days[0]}`; // a new card stamps itself from the start

  return (
    <article className={`card card-${customer.group}`} aria-label={`Stamp card for ${customer.name}`}>
      <header className="card-top">
        <h2 dir="auto">{customer.name}</h2>
        <p>{rhythm}</p>
      </header>
      <div key={`${who}-${stamp}`} className="slots" role="img" aria-label={summary(customer, slots)}>
        {slots.map((slot, i) => (
          <Place key={i} slot={slot} i={i} stamp={stamp} />
        ))}
      </div>
      <p className="card-say">
        <strong>{headline}</strong> {detail}
      </p>
      <MessageBox key={who} customer={customer} />
    </article>
  );
}

function Place({ slot, i, stamp }: { slot: Slot; i: number; stamp: Stamp }) {
  const order = { '--i': i } as CSSProperties;
  switch (slot.kind) {
    case 'stamp': {
      const mask = `url(/stamps/${stamp}-${(i % 2) + 1}.webp)`;
      return <span className="place stamp" title={slot.date} style={{ ...order, '--turn': `${TURNS[i]}deg`, '--fade': slot.ink, maskImage: mask, WebkitMaskImage: mask } as CSSProperties} />;
    }
    case 'missed':
    case 'due':
      return (
        <span className={`place ${slot.kind}`} style={order}>
          <b>{slot.day}</b>
          {slot.month}
        </span>
      );
    case 'more':
      return (
        <span className="place more" style={order}>
          <b>{slot.label}</b>
        </span>
      );
    case 'empty':
      return <span className="place empty" />;
  }
}

function summary(customer: Customer, slots: Slot[]): string {
  const dates = (kind: 'missed' | 'due') => slots.flatMap((slot) => (slot.kind === kind ? [`${slot.day} ${slot.month}`] : [])).join(', ');
  const missed = dates('missed');
  const due = dates('due');
  return [plural(customer.visits, 'visit'), missed && `missed around ${missed}`, due && `next one due ${due}`].filter(Boolean).join('; ');
}
