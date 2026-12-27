import Link from 'next/link';
import type { ReactNode } from 'react';

import { AccountLinks } from './Account';
import { Logo } from './Logo';

/** Header and footer around every page. */
export function Frame({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="top wrap">
        <Link href="/" className="home">
          <Logo />
        </Link>
        <nav aria-label="Main">
          <Link href="/#money" className="wide-only">
            Where sales come from
          </Link>
          <Link href="/#upload" className="wide-only">
            Use your own orders
          </Link>
          <AccountLinks />
        </nav>
      </header>
      <main>{children}</main>
      <footer className="bottom wrap">
        <p>
          Mohar (<span lang="ur">مہر</span>) is Urdu for a stamp. Built by <a href="https://danyal-shah-tech.github.io/">Danyal Shah</a>.
        </p>
        <a href="https://github.com/Danyal-Shah-tech/mohar">See the code on GitHub</a>
      </footer>
    </>
  );
}
