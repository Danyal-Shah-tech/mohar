import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="reports wrap">
      <h1>This card is blank.</h1>
      <p>There is no page here. If you were looking for a saved report, it may have been deleted.</p>
      <Link className="button" href="/">
        Go to the start
      </Link>
    </section>
  );
}
