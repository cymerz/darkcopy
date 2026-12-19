import { cookies } from 'next/headers';
import { VIEW_COOKIE } from './view';

export async function isLegacyView() {
  return (await cookies()).get(VIEW_COOKIE)?.value === 'legacy';
}
