'use client';
import { Page } from '@/components/event-horizon/Page';
import { Icon } from '@/components/event-horizon/Workspace';
import { useLegacyView } from '@/components/ViewMode';
import { formatRelativeTime, formatFileSize } from '@/lib/utils';

type PasteHit = { slug: string; title?: string; language?: string; created_at?: string };
type FileHit = {
  slug: string;
  filename?: string;
  mime_type?: string;
  size_bytes?: number;
  created_at?: string;
};

interface Props {
  query: string;
  pastes: PasteHit[];
  files: FileHit[];
  errorMsg: string;
}

export function SearchView({ query, pastes, files, errorMsg }: Props) {
  const legacy = useLegacyView();
  if (legacy)
    return (
      <div className="space-y-8">
        <div className="border-b border-surface-variant pb-4">
          <h1 className="font-mono text-xl font-bold text-secondary flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-secondary animate-terminal-blink" />
            SEARCH_RESULTS
          </h1>
          {query && (
            <p className="text-sm text-on-surface-variant font-mono mt-1">
              Query: <span className="text-secondary font-bold">&quot;{query}&quot;</span>
            </p>
          )}
        </div>
        {errorMsg ? (
          <div className="border-2 border-danger-red/50 bg-surface-container-low px-6 py-8 text-center">
            <p className="text-danger-red font-mono text-sm">{errorMsg}</p>
          </div>
        ) : !query ? (
          <div className="border-2 border-dashed border-surface-variant bg-surface-container-low px-6 py-12 text-center">
            <p className="text-on-surface font-mono text-sm">No query provided</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <section className="space-y-4">
              <h2 className="text-label-caps text-secondary font-mono text-sm">PASTES ({pastes.length})</h2>
              {pastes.length > 0 ? (
                <div className="space-y-2">
                  {pastes.map((p) => (
                    <a
                      key={p.slug}
                      href={`/${p.slug}`}
                      className="block border-2 border-surface-variant bg-surface-container-lowest px-4 py-3 hover:border-secondary transition-colors"
                    >
                      <p className="font-mono text-sm text-on-surface font-bold">{p.title || 'untitled'}</p>
                      <p className="font-mono text-xs text-on-surface-variant mt-1">
                        {p.language} • {p.slug}
                      </p>
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-on-surface-variant font-mono text-sm">No pastes found</p>
              )}
            </section>
            <section className="space-y-4">
              <h2 className="text-label-caps text-secondary font-mono text-sm">FILES ({files.length})</h2>
              {files.length > 0 ? (
                <div className="space-y-2">
                  {files.map((f) => (
                    <a
                      key={f.slug}
                      href={`/f/${f.slug}`}
                      className="block border-2 border-surface-variant bg-surface-container-lowest px-4 py-3 hover:border-secondary transition-colors"
                    >
                      <p className="font-mono text-sm text-on-surface font-bold">{f.filename}</p>
                      <p className="font-mono text-xs text-on-surface-variant mt-1">
                        {f.mime_type} • {f.slug}
                      </p>
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-on-surface-variant font-mono text-sm">No files found</p>
              )}
            </section>
          </div>
        )}
      </div>
    );

  return (
    <Page>
      <div className="dc-find">
        <header>
          <span className="dc-kicker">Public library</span>
          <h1>Search</h1>
          <form action="/search" role="search" className="dc-find-form">
            <Icon name="search" />
            <input
              key={query}
              type="search"
              name="q"
              defaultValue={query}
              placeholder="Search public pastes and files"
              aria-label="Search public pastes and files"
              autoComplete="off"
            />
            <button type="submit" className="dc-primary">
              Search
            </button>
          </form>
        </header>
        {errorMsg ? (
          <p role="alert" className="dc-find-note">
            {errorMsg}
          </p>
        ) : !query ? (
          <p className="dc-find-note">Type a keyword to search public pastes and files.</p>
        ) : pastes.length === 0 && files.length === 0 ? (
          <p className="dc-find-note">No results for &ldquo;{query}&rdquo;.</p>
        ) : (
          <div className="dc-find-results">
          <p className="dc-find-summary"><strong>{pastes.length + files.length} {pastes.length + files.length === 1 ? 'result' : 'results'}</strong> for &ldquo;{query}&rdquo;</p>
          <div className="dc-find-cols">
            <section aria-label="Pastes">
              <h2>
                Pastes <span>{pastes.length}</span>
              </h2>
              <ul>
                {pastes.map((p) => (
                  <li key={p.slug}>
                    <a href={`/${p.slug}`}>
                      <span className="dc-find-icon">
                        <Icon name="code" />
                      </span>
                      <span className="dc-find-text">
                        <strong>{p.title || 'Untitled'}</strong>
                        <small>
                          {p.language || 'plaintext'} ·{' '}
                          {p.created_at ? formatRelativeTime(p.created_at) : p.slug}
                        </small>
                      </span>
                      <Icon name="go" />
                    </a>
                  </li>
                ))}
                {pastes.length === 0 && <li className="dc-find-empty">No pastes found.</li>}
              </ul>
            </section>
            <section aria-label="Files">
              <h2>
                Files <span>{files.length}</span>
              </h2>
              <ul>
                {files.map((f) => (
                  <li key={f.slug}>
                    <a href={`/f/${f.slug}`}>
                      <span className="dc-find-icon">
                        <Icon name="file" />
                      </span>
                      <span className="dc-find-text">
                        <strong>{f.filename || f.slug}</strong>
                        <small>
                          {f.mime_type || 'File'}
                          {f.size_bytes ? ` · ${formatFileSize(f.size_bytes)}` : ''}
                        </small>
                      </span>
                      <Icon name="go" />
                    </a>
                  </li>
                ))}
                {files.length === 0 && <li className="dc-find-empty">No files found.</li>}
              </ul>
            </section>
          </div>
          </div>
        )}
      </div>
    </Page>
  );
}
