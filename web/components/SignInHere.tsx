'use client';

import { useRouter } from 'next/navigation';

import { useAccount } from './Account';

/** Stands in for a page that needs an account. */
export function SignInHere({ title, text }: { title: string; text: string }) {
  const { available, ask } = useAccount();
  const router = useRouter();
  return (
    <section className="reports wrap">
      <h1>{title}</h1>
      <p>{available ? text : 'Accounts are switched off on this copy of Mohar.'}</p>
      {available && (
        <button type="button" className="button" onClick={() => ask(text).then((done) => done && router.refresh())}>
          Sign in
        </button>
      )}
    </section>
  );
}
