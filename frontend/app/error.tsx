'use client';
import { Workspace, Icon } from '@/components/event-horizon/Workspace';
export default function Error({ reset }: { reset: () => void }) {
  return (
    <Workspace viewer>
      <section className="dv-card" role="alert">
        <div className="dv-symbol">
          <Icon name="link" />
        </div>
        <h1>Could not load this page</h1>
        <p>Check your connection and try again.</p>
        <button className="dc-primary" onClick={reset}>
          Try again
        </button>
      </section>
    </Workspace>
  );
}
