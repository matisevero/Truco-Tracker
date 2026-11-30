const CLOUD_NAME = 'dhf6uuftb';
const UPLOAD_PRESET = 'ml_default';

function loadScript(): Promise<void> {
  if ((window as any).cloudinary) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://upload-widget.cloudinary.com/global/all.js';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('No se pudo cargar el widget de fotos'));
    document.head.appendChild(script);
  });
}

/** Abre el widget de Cloudinary con recorte cuadrado y devuelve la URL (o null si se cancela) */
export async function pickAvatarPhoto(): Promise<string | null> {
  await loadScript();
  return new Promise(resolve => {
    let done = false;
    const finish = (v: string | null) => { if (!done) { done = true; resolve(v); } };
    const widget = (window as any).cloudinary.createUploadWidget(
      {
        cloudName: CLOUD_NAME,
        uploadPreset: UPLOAD_PRESET,
        sources: ['local', 'camera'],
        multiple: false,
        cropping: true,
        croppingAspectRatio: 1,
        showSkipCropButton: false,
        folder: 'truco-tracker/avatars',
        transformation: [{ width: 400, height: 400, crop: 'fill', gravity: 'face' }],
        styles: {
          palette: { window: '#FFFFFF', tabIcon: '#C8102E', link: '#C8102E', action: '#C8102E', sourceBg: '#F4F1EA' },
        },
      },
      (err: any, result: any) => {
        if (err) { finish(null); return; }
        if (result?.event === 'success') { finish(result.info.secure_url); widget.close(); }
        if (result?.event === 'close') finish(null);
      }
    );
    widget.open();
  });
}
