'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';

import type { Column, Mapping } from '@/lib/analyse';

import { Modal } from './Modal';

export type Upload =
  | { step: 'idle' }
  | { step: 'reading'; name: string }
  | { step: 'problem'; message: string; name: string }
  | { step: 'choose'; name: string; columns: Column[]; guess: Mapping; sure: boolean };

interface Props {
  upload: Upload;
  onClose: () => void;
  onChooseFile: () => void;
  onColumns: (columns: Mapping) => void;
}

/** Everything between dropping a file and seeing its report. */
export function UploadDialog({ upload, onClose, onChooseFile, onColumns }: Props) {
  return (
    <Modal open={upload.step !== 'idle'} onClose={onClose} label="Your order file">
      {upload.step === 'reading' && (
        <div className="reading" role="status">
          <span className="reading-stamps" aria-hidden="true">
            <i /> <i /> <i /> <i />
          </span>
          <h2>Stamping the cards</h2>
          <p>Reading {upload.name}. This takes a few seconds.</p>
        </div>
      )}
      {upload.step === 'problem' && (
        <div className="trouble">
          <h2>This file didn&rsquo;t work</h2>
          <p role="alert">{upload.message}</p>
          <button type="button" className="button" onClick={onChooseFile}>
            Choose another file
          </button>
        </div>
      )}
      {upload.step === 'choose' && <ColumnForm key={upload.name} {...upload} onColumns={onColumns} />}
    </Modal>
  );
}

const asked = [
  { role: 'customer', label: 'Customer', required: true },
  { role: 'date', label: 'Order date', required: true },
  { role: 'amount', label: 'Amount paid', required: true },
  { role: 'order', label: 'Order number', required: false },
  { role: 'phone', label: 'Phone number', required: false },
] as const;
const TIMES = 'price × quantity';

function ColumnForm({ columns, guess, sure, onColumns }: { columns: Column[]; guess: Mapping; sure: boolean; onColumns: (columns: Mapping) => void }) {
  const canMultiply = guess.quantity !== null && guess.unit_price !== null;
  const [picked, setPicked] = useState<Record<string, string>>(() => ({
    customer: String(guess.customer ?? ''),
    date: String(guess.date ?? ''),
    amount: guess.amount === null && canMultiply ? TIMES : String(guess.amount ?? ''),
    order: String(guess.order ?? ''),
    phone: String(guess.phone ?? ''),
  }));

  // The dialog was already open while the file was being read, so say that something new is in it.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  function submit(event: FormEvent) {
    event.preventDefault();
    const number = (role: string) => (picked[role] === '' || picked[role] === TIMES ? null : Number(picked[role]));
    onColumns({ ...guess, customer: number('customer'), date: number('date'), amount: number('amount'), order: number('order'), phone: number('phone') });
  }

  return (
    <form className="columns" onSubmit={submit}>
      <h2 ref={heading} tabIndex={-1}>
        {sure ? 'Change the columns' : 'Which column is which?'}
      </h2>
      <p>{sure ? 'These are the columns this report was made from.' : "The column names in this file aren't clear, so check these before the cards are stamped."}</p>
      {asked.map(({ role, label, required }) => (
        <label key={role}>
          <span>
            {label}
            {!required && <small> (optional)</small>}
          </span>
          <select required={required} value={picked[role]} onChange={(event) => setPicked({ ...picked, [role]: event.target.value })}>
            <option value="">{required ? 'Choose a column' : 'None'}</option>
            {role === 'amount' && canMultiply && (
              <option value={TIMES}>
                {columns[guess.unit_price!].name} × {columns[guess.quantity!].name}
              </option>
            )}
            {columns.map((column, i) => (
              <option key={i} value={i}>
                {column.name}
                {column.samples.length > 0 && `: ${column.samples.slice(0, 2).join(', ')}`}
              </option>
            ))}
          </select>
        </label>
      ))}
      <button type="submit" className="button">
        Stamp the cards
      </button>
    </form>
  );
}
