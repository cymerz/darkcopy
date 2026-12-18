import type { ReactNode } from 'react';

export default function HomeLayout({ children, composer }: { children: ReactNode; composer: ReactNode }) {
  return <>{children}{composer}</>;
}
