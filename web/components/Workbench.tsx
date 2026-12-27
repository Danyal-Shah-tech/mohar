'use client';

import { useEffect, useRef, useState } from 'react';

import { ACCEPT, analyse, wakeAnalysis, type Choice, type Column, type Mapping } from '@/lib/analyse';
import { daysBefore, longDate, money, plural } from '@/lib/format';
import type { Report } from '@/lib/report-schema';

import { ReportView } from './ReportView';
import { SaveButton } from './SaveButton';
import { UploadDialog, type Upload } from './UploadDialog';

interface Opened {
  id: number;
  file: File;
  report: Report;
  columns: Column[];
  used: Mapping;
}

/** The home page: the sample shop until someone opens a file of their own. */
export function Workbench({ sample }: { sample: Report }) {
  const [opened, setOpened] = useState<Opened | null>(null);
  const [upload, setUpload] = useState<Upload>({ step: 'idle' });
  const picker = useRef<HTMLInputElement>(null);
  const file = useRef<File>(null);
  const running = useRef<AbortController>(null);
  const top = useRef<HTMLHeadingElement>(null);

  async function read(next: File, choice: Choice = {}) {
    file.current = next;
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setUpload({ step: 'reading', name: next.name });
    const answer = await analyse(next, choice, controller.signal);
    if (controller.signal.aborted) return;
    if (answer.status === 'problem') return setUpload({ step: 'problem', message: answer.message, name: next.name });
    if (answer.status === 'choose') return setUpload({ step: 'choose', name: next.name, columns: answer.columns, guess: answer.guess, sure: false });
    setOpened({ id: Date.now(), file: next, report: answer.report, columns: answer.columns, used: answer.guess });
    setUpload({ step: 'idle' });
  }

  function close() {
    running.current?.abort();
    setUpload({ step: 'idle' });
  }

  const choose = () => picker.current?.click();
  const dragging = useFileDrop(read);

  // A new report starts at the top, with the focus on its title so screen readers announce it.
  const shown = opened?.id;
  useEffect(() => {
    if (!shown) return;
    window.scrollTo({ top: 0 });
    top.current?.focus({ preventScroll: true });
  }, [shown]);

  return (
    <>
      <input
        ref={picker}
        type="file"
        accept={ACCEPT}
        hidden
        aria-label="Order file"
        onChange={(event) => {
          const [picked] = event.target.files ?? [];
          event.target.value = ''; // so the same file can be picked again after a fix
          if (picked) read(picked);
        }}
      />
      {opened ? (
        <ReportView
          key={opened.id}
          report={opened.report}
          intro={
            <>
              <h1 ref={top} tabIndex={-1}>
                {title(opened.report)}
              </h1>
              <p>
                <bdi className="file-name">{opened.file.name}</bdi> has {plural(opened.report.orders, 'order')} from {plural(opened.report.customers.length, 'customer')}, from{' '}
                {longDate(daysBefore(opened.report.since, 0))} to {longDate(daysBefore(opened.report.asOf, 0))}.
              </p>
              <div className="actions">
                <SaveButton report={opened.report} suggestedName={opened.file.name.replace(/\.[^.]+$/, '')} />
                <button type="button" className="button button-line" onClick={choose}>
                  Open another file
                </button>
              </div>
              <Notes
                report={opened.report}
                onFlip={() => read(opened.file, { columns: opened.used, dayFirst: !opened.report.notes.dayFirst })}
                onColumns={() => setUpload({ step: 'choose', name: opened.file.name, columns: opened.columns, guess: opened.used, sure: true })}
                onSample={() => setOpened(null)}
              />
            </>
          }
        />
      ) : (
        <ReportView
          report={sample}
          intro={
            <>
              <h1>Every customer has a stamp card. See whose has gone quiet.</h1>
              <p>Upload your shop&rsquo;s orders. You&rsquo;ll see who comes back like clockwork, who has missed a few visits, and who is worth a message today.</p>
              <div className="actions">
                <button type="button" className="button" onClick={choose} onPointerEnter={wakeAnalysis} onFocus={wakeAnalysis}>
                  Upload your orders
                </button>
              </div>
              <p className="small">
                You&rsquo;re looking at an invented tea shop with {plural(sample.customers.length, 'customer')} and {plural(sample.orders, 'order')}.
              </p>
            </>
          }
        />
      )}

      <section id="upload" className="wrap">
        <div className="drop">
          <div>
            <h2>{opened ? 'Try another file' : 'Drop your orders file here'}</h2>
            <p>Works with Shopify exports and any Excel or CSV file that has a customer, a date and an amount. Your file is read once and never stored.</p>
            <p>
              No file at hand?{' '}
              <a href="/sample-orders.csv" download>
                Download the tea shop&rsquo;s orders
              </a>{' '}
              and try those.
            </p>
          </div>
          <button type="button" className="button button-pink" onClick={choose} onPointerEnter={wakeAnalysis} onFocus={wakeAnalysis}>
            Choose a file
          </button>
        </div>
      </section>

      <UploadDialog upload={upload} onClose={close} onChooseFile={choose} onColumns={(columns) => file.current && read(file.current, { columns })} />
      {dragging && (
        <div className="drag-over" aria-hidden="true">
          <span>Let go to read this file</span>
        </div>
      )}
    </>
  );
}

function title({ customers }: Report): string {
  const drifting = customers.filter(({ group }) => group === 'drifting').length;
  if (drifting === 0) return customers.some(({ group }) => group === 'regular') ? 'None of your regulars are drifting away.' : 'Nobody comes regularly right now.';
  return drifting === 1 ? 'One good customer has gone quiet.' : `${plural(drifting, 'good customer')} have gone quiet.`;
}

function Notes({ report, onFlip, onColumns, onSample }: { report: Report; onFlip: () => void; onColumns: () => void; onSample: () => void }) {
  const { noCustomer, noDate, noAmount, calledOff, walkIn, walkInSales, dayFirst, dayFirstSure } = report.notes;
  const leftOut = [
    noCustomer > 0 && `${plural(noCustomer, 'order')} without a customer`,
    noDate > 0 && `${plural(noDate, 'order')} without a clear date`,
    noAmount > 0 && `${plural(noAmount, 'order')} without an amount`,
    calledOff > 0 && `${plural(calledOff, 'cancelled or refunded row')}`,
    walkIn > 0 && `${plural(walkIn, 'walk-in sale')} worth ${money(walkInSales, report.currency)}, with nobody's name on ${walkIn === 1 ? 'it' : 'them'}`,
  ].filter((part) => part !== false);
  return (
    <div className="notes">
      {leftOut.length > 0 && <p>Left out: {leftOut.join('; ')}.</p>}
      {!dayFirstSure && (
        <p>
          Dates were read as {dayFirst ? 'day/month/year' : 'month/day/year'}.{' '}
          <button type="button" className="as-link" onClick={onFlip}>
            Read them as {dayFirst ? 'month/day/year' : 'day/month/year'}
          </button>
        </p>
      )}
      <p>
        Something look wrong?{' '}
        <button type="button" className="as-link" onClick={onColumns}>
          Change the columns
        </button>{' '}
        or{' '}
        <button type="button" className="as-link" onClick={onSample}>
          go back to the sample
        </button>
        .
      </p>
    </div>
  );
}

/** A file can be dropped anywhere on the page. True while one is being dragged over it. */
function useFileDrop(onFile: (file: File) => void): boolean {
  const [dragging, setDragging] = useState(false);
  const latest = useRef(onFile);
  useEffect(() => {
    latest.current = onFile;
  });
  useEffect(() => {
    let depth = 0;
    const hasFile = (event: DragEvent) => event.dataTransfer?.types.includes('Files');
    const enter = (event: DragEvent) => {
      if (!hasFile(event)) return;
      depth += 1;
      wakeAnalysis();
      setDragging(true);
    };
    const leave = (event: DragEvent) => {
      if (hasFile(event) && --depth <= 0) setDragging(false);
    };
    const over = (event: DragEvent) => hasFile(event) && event.preventDefault();
    const drop = (event: DragEvent) => {
      if (!hasFile(event)) return;
      event.preventDefault();
      depth = 0;
      setDragging(false);
      const [file] = event.dataTransfer?.files ?? [];
      if (file) latest.current(file);
    };
    const listeners = { dragenter: enter, dragleave: leave, dragover: over, drop } as const;
    for (const [name, listener] of Object.entries(listeners)) window.addEventListener(name as 'drop', listener);
    return () => {
      for (const [name, listener] of Object.entries(listeners)) window.removeEventListener(name as 'drop', listener);
    };
  }, []);
  return dragging;
}
