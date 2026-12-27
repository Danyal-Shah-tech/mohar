'use client';

import Link from 'next/link';
import { useState } from 'react';

import type { Report } from '@/lib/report-schema';

import { useAccount } from './Account';

type State = { step: 'ready' | 'saving' } | { step: 'saved'; id: string } | { step: 'problem'; message: string };

export function SaveButton({ report, suggestedName }: { report: Report; suggestedName: string }) {
  const { available, signedIn, ask } = useAccount();
  const [state, setState] = useState<State>({ step: 'ready' });
  if (!available) return null;

  async function save() {
    if (!signedIn && !(await ask('Create a free account to keep this report. It takes ten seconds.'))) return;
    setState({ step: 'saving' });
    try {
      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: suggestedName.slice(0, 80) || 'My shop', report }),
      });
      const answer = await response.json();
      setState(response.ok ? { step: 'saved', id: answer.id } : { step: 'problem', message: answer.message });
    } catch {
      setState({ step: 'problem', message: "The report couldn't be saved. Check your connection and try again." });
    }
  }

  if (state.step === 'saved') {
    return (
      <Link className="button button-saved" href={`/reports/${state.id}`}>
        Saved. Open it
      </Link>
    );
  }
  return (
    <>
      <button type="button" className="button" onClick={save} disabled={state.step === 'saving'}>
        {state.step === 'saving' ? 'Saving' : 'Save this report'}
      </button>
      {state.step === 'problem' && (
        <p className="problem" role="alert">
          {state.message}
        </p>
      )}
    </>
  );
}
