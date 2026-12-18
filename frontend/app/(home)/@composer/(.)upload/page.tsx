import FileComposer from '@/components/event-horizon/FileComposer';
import { ComposerDialog } from '@/components/event-horizon/ComposerDialog';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Upload file' };

export default function InterceptedFileComposer() {
  return <ComposerDialog title="Upload file"><FileComposer /></ComposerDialog>;
}
