import { searchPastes, searchFiles } from '@/lib/api';
import { SearchView } from './SearchView';
export const metadata = { title: 'Search' };

export const dynamic = 'force-dynamic';

interface PasteRow {
  slug: string;
  title?: string;
  language?: string;
  created_at?: string;
}
interface FileRow {
  slug: string;
  filename?: string;
  mime_type?: string;
  size_bytes?: number;
  created_at?: string;
}

interface SearchPageProps {
  searchParams: Promise<{ q?: string }>;
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q } = await searchParams;
  const query = q?.trim() || '';

  let pastes: PasteRow[] = [];
  let files: FileRow[] = [];
  let errorMsg = '';

  if (query) {
    try {
      const [pastesResult, filesResult] = await Promise.all([searchPastes(query), searchFiles(query)]);
      pastes = pastesResult ?? [];
      files = filesResult ?? [];
    } catch (err) {
      console.error('Search failed:', err);
      errorMsg = 'Search failed. Please try again.';
    }
  }

  return <SearchView query={query} pastes={pastes} files={files} errorMsg={errorMsg} />;
}