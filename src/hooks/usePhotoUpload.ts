import { useState } from 'react';
import { updateProfile } from 'firebase/auth';
import { auth } from '../firebase';
import { notifyUserUpdated } from './useAuthState';
import { pickAvatarPhoto } from '../utils/cloudinary';

/** Cambia la foto de perfil de la cuenta (Google) */
export function usePhotoUpload() {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const uploadPhoto = async (): Promise<string | null> => {
    setError(null);
    setUploading(true);
    try {
      const url = await pickAvatarPhoto();
      if (url && auth.currentUser) {
        await updateProfile(auth.currentUser, { photoURL: url });
        await auth.currentUser.reload();
        notifyUserUpdated();
      }
      return url;
    } catch (err) {
      setError('Hubo un problema al subir la foto. Intentá de nuevo.');
      console.error(err);
      return null;
    } finally {
      setUploading(false);
    }
  };

  return { uploadPhoto, uploading, error };
}
