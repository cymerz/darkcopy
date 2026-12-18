'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { PasteListResponse } from '@/lib/types';
import { formatFileSize } from '@/lib/utils';

const filters = ['All', 'Text', 'Files'] as const;
const date = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
});

export function PublicFeed({ pastes, files }: PasteListResponse) {
  const [filter, setFilter] = useState<typeof filters[number]>('All');
  const items = [...(filter === 'Files' ? [] : pastes), ...(filter === 'Text' ? [] : files)]
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

  return (
    <>
      <div className="eh-filters" role="group" aria-label="Filter public shares">
        {filters.map(label => (
          <button key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}>
            {label}
          </button>
        ))}
      </div>
      {!items.length && <p role="status">No public {filter === 'All' ? 'shares' : filter === 'Text' ? 'pastes' : 'files'} yet</p>}
      <ul>
        {items.map(item => {
          const file = 'filename' in item;
          const name = file ? item.filename.trim() || 'Unnamed file' : item.title.trim() || 'Untitled';
          const href = `${file ? '/f/' : '/'}${encodeURIComponent(item.slug)}`;
          return (
            <li key={href}>
              <Link href={href} prefetch={false} title={name}>
                <span className="eh-kind">{file ? 'File' : 'Text'}</span>
                <span className="eh-name" dir="auto">{name}</span>
                <span className="eh-meta">{file ? formatFileSize(item.size_bytes) : item.language || 'Plain text'}</span>
                <time dateTime={item.created_at}>{date.format(new Date(item.created_at))}</time>
                <span aria-hidden="true">↗</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
