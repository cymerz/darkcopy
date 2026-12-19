import { Workspace } from './Workspace';
import { getUploadOptions } from '@/lib/api';
import { FileUploader } from '@/components/FileUploader';

export default async function FileComposer() {
  let data;
  try {
    data = await getUploadOptions();
  } catch (error) {
    console.error('Failed to load file upload options:', error);
    throw error;
  }

  return (
    <Workspace upload>
      <FileUploader
        expiryOptions={data.expiry_options}
        visibilities={data.visibilities}
        maxFileSize={data.max_file_size}
        disabled={data.disable_file_uploads ?? false}
        useDirectUpload={data.use_direct_upload ?? false}
      />
    </Workspace>
  );
}