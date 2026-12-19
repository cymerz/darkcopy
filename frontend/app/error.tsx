'use client';
import { useLegacyView } from '@/components/ViewMode';

import { Workspace, Icon } from '@/components/event-horizon/Workspace';
export default function Error({ reset }: { reset: () => void }) {
  if (useLegacyView())
    return (
      <section role="alert" className="py-20 text-center space-y-5 uppercase font-mono">
        <h1 className="text-secondary text-xl">Could not load this page</h1>
        <button onClick={reset} className="text-secondary border-2 px-4 py-2">
          Try again
        </button>
      </section>
    );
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
