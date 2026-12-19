'use client';
import { useLegacyView } from '@/components/ViewMode';
import { NavigationProgress } from './NavigationProgress';

export function Busy({ label, inline = false }: { label: string; inline?: boolean }) {
  if (useLegacyView())
    return (
      <span
        role="status"
        aria-label={label}
        className="text-secondary font-mono uppercase motion-safe:animate-pulse"
      >
        {label}...
      </span>
    );
  return (
    <span role="status" aria-label={label} className={inline ? 'eh-busy eh-inline' : 'eh-busy'}>
      <span aria-hidden="true" className="eh-orb" />
      {label}
    </span>
  );
}

type Variant = 'home' | 'editor' | 'upload' | 'file' | 'paste' | 'unlock' | 'list' | 'page' | 'qr';

export function RouteLoading({
  variant = 'home',
  label = 'Loading DarkCopy',
}: {
  variant?: Variant;
  label?: string;
}) {
  if (useLegacyView())
    return (
      <section data-loading={variant} className="space-y-5 py-8">
        <Busy label={label} />
        <div aria-hidden="true" className="space-y-4 motion-safe:animate-pulse">
          <div className="h-7 w-2/5 bg-surface-variant" />
          <div className="h-44 border-2 border-surface-variant bg-surface-container-low" />
        </div>
      </section>
    );
  return (
    <div className="eh-route" data-loading={variant}>
      <NavigationProgress />
      {variant !== 'home' && (
        <div className="eh-placeholder" aria-hidden="true">
          <div className="eh-ghost-title" />
          <div className="eh-ghost-panel">
            <i />
            <i />
            <i />
          </div>
          <div className="eh-ghost-actions">
            <i />
            <i />
          </div>
        </div>
      )}
      <Busy label={label} />
    </div>
  );
}
