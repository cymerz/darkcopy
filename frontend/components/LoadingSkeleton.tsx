import { NavigationProgress } from './NavigationProgress';

export function Busy({ label, inline = false }: { label: string; inline?: boolean }) {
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
