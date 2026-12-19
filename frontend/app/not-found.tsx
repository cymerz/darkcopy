import Link from 'next/link';
import { Workspace, Icon } from '@/components/event-horizon/Workspace';
export default function NotFound() {
  return (
    <Workspace viewer>
      <section className="dv-card" role="alert">
        <div className="dv-symbol">
          <Icon name="link" />
        </div>
        <h1>Link unavailable</h1>
        <p>Check the address or ask the sender for a new link. This page or share could not be found.</p>
        <Link className="dc-primary" href="/">
          Back to Home
        </Link>
      </section>
    </Workspace>
  );
}
