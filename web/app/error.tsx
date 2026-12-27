'use client';

export default function Problem({ reset }: { reset: () => void }) {
  return (
    <section className="reports wrap">
      <h1>That didn&rsquo;t load.</h1>
      <p>Something went wrong on our side. Your order files aren&rsquo;t affected.</p>
      <button type="button" className="button" onClick={reset}>
        Try again
      </button>
    </section>
  );
}
