import { ViewSwitch } from '../ViewSwitch';
import Link from 'next/link';
import type { PasteListResponse } from '@/lib/types';
import { ThemeToggle } from '../ThemeToggle';
import { Background } from './Background';
import { PublicFeed } from './PublicFeed';

export function HorizonHome({ pastes, files }: PasteListResponse) {
  return (
    <div className="horizon">
      <section className="eh-scene" aria-labelledby="eh-title">
        <Background />
        <nav aria-label="Main navigation">
          <Link className="eh-logo" href="/">
            <svg aria-hidden="true" viewBox="0 0 36 36" width="33" height="33">
              <path fill="currentColor" d="M4 11 18 3l14 8-14 8Z" />
              <path
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinejoin="round"
                fill="none"
                d="m4 18 14 8 14-8M4 25l14 8 14-8"
              />
            </svg>
            DarkCopy
          </Link>
          <Link href="/docs">API Docs</Link>
          <a className="eh-repo" href="https://github.com/cymerz/darkcopy">
            GitHub ↗
          </a>
          <ThemeToggle />
        </nav>
        <div className="eh-intro">
          <div className="eh-label">Anonymous sharing</div>
          <h1 id="eh-title">DarkCopy</h1>
          <p>
            Share text and files without an account.
            <br />
            Decide when they disappear.
          </p>
          <div className="eh-actions">
            <Link href="/new">
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18" />
              </svg>
              Create paste
            </Link>
            <Link href="/upload">
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M12 16V3m-5 5 5-5 5 5M3 15v5h18v-5" />
              </svg>
              Upload file
            </Link>
          </div>
        </div>
        <div className="eh-rail">
          <a href="#public-feed">
            <span aria-hidden="true">↓</span> Public feed
          </a>
          <span>01 / Event horizon</span>
        </div>
      </section>
      <section id="public-feed" aria-labelledby="feed-title">
        <div className="eh-feed-heading">
          <h2 id="feed-title">Recent public shares</h2>
          <form role="search" action="/search">
            <input
              type="search"
              name="q"
              placeholder="Search public shares"
              aria-label="Search public shares"
              required
              pattern=".*\S.*"
            />
            <button aria-label="Search">↗</button>
          </form>
        </div>
        <PublicFeed pastes={pastes} files={files} />
      </section>
      <footer>
        <p>
          DarkCopy is an anonymous sharing service. We are not responsible for user uploads. Illegal content
          may be reported for removal.
        </p>
        <ViewSwitch to="legacy" />
        <Link href="/tos">Terms of service</Link>
        <Link href="/admin">Admin</Link>
      </footer>
    </div>
  );
}