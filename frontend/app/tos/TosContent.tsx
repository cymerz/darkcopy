'use client';
import { Page } from '@/components/event-horizon/Page';
import { useLegacyView } from '@/components/ViewMode';

const SECTIONS: { title: string; body: string; items?: string[] }[] = [
  {
    title: '1. Acceptance',
    body: 'By using DARKCOPY, you agree to these terms. If you do not agree, do not use the service.',
  },
  {
    title: '2. User conduct',
    body: 'You agree not to use DARKCOPY to share:',
    items: [
      'Illegal content (child exploitation, terrorism, fraud)',
      'Malware, viruses, or malicious code',
      'Copyrighted material you do not own or have license to share',
      'Personal information of others without consent',
      'Content that promotes hate, violence, or discrimination',
    ],
  },
  {
    title: '3. Content removal',
    body: 'We reserve the right to remove any content without notice. Reports of illegal content will be reviewed and may be forwarded to relevant authorities.',
  },
  {
    title: '4. Disclaimer',
    body: 'DARKCOPY is not responsible for any content uploaded by users. All content is the sole responsibility of the person who uploaded it.',
  },
  {
    title: '5. Technical data, IP processing & rate limiting',
    body: 'To maintain platform stability, prevent abuse, and enforce system boundaries:',
    items: [
      'Our systems process and temporarily log user IP addresses solely for technical operations, including rate limiting (preventing spam/DDoS), security monitoring, and filtering malicious traffic.',
      'We do not use IP addresses for user tracking, profiling, or any form of personal identification.',
      'We do not share IP addresses with third parties, except when legally required or to protect the integrity of our service.',
      'Rate limiting is implemented to ensure fair usage and prevent abuse. Users exceeding the rate limit may experience temporary access restrictions.',
    ],
  },
  {
    title: '6. Reporting abuse / DMCA takedown requests',
    body: 'If you encounter any abusive content or behavior, please report it to us using the reporting tools available within the service.',
  },
  {
    title: '7. Limitation of liability',
    body: 'In no event shall DARKCOPY or its operators be liable for any damages arising from the use or inability to use the service.',
  },
];

export function TosContent() {
  const legacy = useLegacyView();
  if (legacy)
    return (
      <section className="max-w-3xl mx-auto space-y-8 py-6">
        <h1 className="font-display text-headline-lg text-secondary drop-shadow-[0_0_15px_rgba(76,215,246,0.3)]">
          {'>'} TERMS OF SERVICE
        </h1>
        <div className="border-2 border-surface-variant bg-surface-container-lowest p-6 space-y-4 font-mono text-sm text-on-surface leading-relaxed">
          <p>
            DARKCOPY is an anonymous content sharing service provided as-is, without any warranties, express
            or implied.
          </p>
          {SECTIONS.map((s) => (
            <div key={s.title} className="space-y-2">
              <h2 className="text-secondary text-base uppercase tracking-wider font-bold">{s.title}</h2>
              <p>{s.body}</p>
              {s.items && (
                <ul className="list-disc pl-6 space-y-1">
                  {s.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </section>
    );
  return (
    <Page>
      <article className="dc-prose">
        <header className="dc-prose-head">
          <span className="dc-kicker">Legal</span>
          <h1>Terms of Service</h1>
          <p>
            DARKCOPY is an anonymous content sharing service provided as-is, without any warranties, express
            or implied.
          </p>
        </header>
        <div className="dc-terms-layout">
          <nav className="dc-terms-nav" aria-label="Terms sections">
            <p>On this page</p>
            <ol>{SECTIONS.map((section, index) => <li key={section.title}><a href={`#terms-${index + 1}`}>{section.title.slice(3)}</a></li>)}</ol>
          </nav>
          <div className="dc-prose-grid">
          {SECTIONS.map((s, index) => (
            <section key={s.title} id={`terms-${index + 1}`}>
              <h2>{s.title}</h2>
              <p>{s.body}</p>
              {s.items && (
                <ul>
                  {s.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
          </div>
        </div>
      </article>
    </Page>
  );
}
