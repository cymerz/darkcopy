/** @jest-environment node */
import { renderToStaticMarkup } from 'react-dom/server';
import { Expiry } from './Expiry';
import PastePage from '@/app/[slug]/page';

jest.mock('@/lib/api', () => ({ getPaste: async () => ({ remaining_seconds: 0, content: 'private-paste-body' }) }));
jest.mock('@/components/PasteViewer', () => ({ PasteViewer: () => null }));

test('the server route does not serialize expired paste data into client props', async () => {
  const element = await PastePage({ params: Promise.resolve({slug: 'old'}) });
  expect(element.props).not.toHaveProperty('paste');
  expect(element.props).toMatchObject({kind: 'Paste', seconds: 0});
});

test.each([null, 3600])('past absolute expiry wins over remaining seconds: %s', seconds => {
  const html = renderToStaticMarkup(
    <Expiry seconds={seconds} expiresAt="2000-01-01T00:00:00.000Z" kind="Paste">private-paste-body</Expiry>,
  );
  expect(html).not.toContain('private-paste-body');
  expect(html).toContain('Paste Expired');
});

test.each([0, -1])('server HTML omits expired content before effects run (%i)', seconds => {
  const html = renderToStaticMarkup(<Expiry seconds={seconds} kind="Paste">private-paste-body</Expiry>);
  expect(html).not.toContain('private-paste-body');
  expect(html).toContain('Paste Expired');
});
