import PasteComposer from '@/components/event-horizon/PasteComposer';
import { ComposerDialog } from '@/components/event-horizon/ComposerDialog';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Create paste' };

export default function InterceptedPasteComposer() {
  return <ComposerDialog title="Create paste"><PasteComposer /></ComposerDialog>;
}
