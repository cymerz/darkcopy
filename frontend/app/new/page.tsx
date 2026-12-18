import { getNewPasteOptions } from '@/lib/api';
import { PasteForm } from '@/components/PasteForm';
export const metadata = { title: 'Create Paste' };

export const dynamic = 'force-dynamic';

export default async function NewPastePage() {
  let languages;
  let expiryOptions;
  let disableNewPastes = false;
  try {
    const data = await getNewPasteOptions();
    languages = data.languages;
    expiryOptions = data.expiryOptions;
    disableNewPastes = data.disable_new_pastes ?? false;
  } catch (error) {
    console.error('Failed to load paste creation options:', error);
    throw error;
  }

  return (
    <section className="eh-compose">
      <h1>Create paste</h1>
      <PasteForm languages={languages} expiryOptions={expiryOptions} disabled={disableNewPastes} />
    </section>
  );
}
