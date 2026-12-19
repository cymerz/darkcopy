// Mode is read by the root layout. A client-side Link would reuse its old provider.
export function ViewSwitch({ to, className }: { to: 'modern' | 'legacy'; className?: string }) {
  return (
    <a href={`/?view=${to}`} className={className}>
      {to === 'legacy' ? 'Legacy UI' : 'Event Horizon'}
    </a>
  );
}
