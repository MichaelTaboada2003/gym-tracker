/**
 * Guardar y abrir el archivo de copia en la versión web (PWA).
 *
 * En iPhone, una web añadida a la pantalla de inicio no tiene una carpeta de
 * descargas útil: un enlace de descarga abre el JSON en un visor sin salida.
 * Por eso se intenta primero la hoja de compartir del sistema con el archivo
 * adjunto, que ofrece "Guardar en Archivos", y la descarga queda como reserva
 * para navegadores de escritorio.
 *
 * Ambas funciones deben llamarse directamente desde el toque del usuario:
 * Safari solo permite compartir y abrir el selector de archivos dentro de un
 * gesto.
 */

export type SaveOutcome = 'shared' | 'downloaded' | 'cancelled';

export async function saveBackupFile(fileName: string, json: string): Promise<SaveOutcome> {
    const file = new File([json], fileName, { type: 'application/json' });

    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        try {
            await navigator.share({ files: [file], title: 'Copia de seguridad — Gym Tracker' });
            return 'shared';
        } catch (error) {
            if (error instanceof Error && error.name === 'AbortError') return 'cancelled';
            // NotAllowedError (gesture expired) and friends: fall back to a download.
        }
    }

    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return 'downloaded';
}

export function pickBackupFile(): Promise<string | null> {
    return new Promise((resolve, reject) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'application/json,.json';
        input.style.display = 'none';
        // Older iOS ignores clicks on inputs that are not in the document.
        document.body.appendChild(input);

        const finish = () => input.remove();

        input.addEventListener('change', () => {
            const picked = input.files?.[0];
            finish();
            if (!picked) return resolve(null);
            picked.text().then(resolve, reject);
        });
        input.addEventListener('cancel', () => {
            finish();
            resolve(null);
        });

        input.click();
    });
}
