/**
 * Copia de seguridad en JSON.
 *
 * Todo vive solo en el dispositivo (AsyncStorage en el móvil, `localStorage`
 * en la versión web), así que este archivo es la única forma de pasar los
 * datos a otro teléfono o de recuperarlos si se borra la app.
 *
 * Formato:
 *   { app: 'gym-tracker', format: 2, schemaVersion, exportedAt, data: { …tablas } }
 *
 * Las copias del botón de exportar anterior no tienen `format` ni
 * `schemaVersion` ni `analyses`; se aceptan igual y pasan por todas las
 * migraciones al importarse.
 */

import {
    BACKUP_TABLES,
    BackupTableName,
    BackupTables,
    SCHEMA_VERSION,
    readBackupTables,
    replaceAllData,
} from './localDatabase';

const APP_ID = 'gym-tracker';
const FORMAT = 2;

/** Tablas que una copia válida tiene que traer; el resto son opcionales. */
const REQUIRED: BackupTableName[] = ['exercises', 'routines', 'sessions', 'logs'];

export interface Backup {
    exportedAt: string | null;
    schemaVersion: number;
    tables: BackupTables;
}

export interface BackupSummary {
    exportedAt: string | null;
    exercises: number;
    routines: number;
    sessions: number;
    weights: number;
}

/** Serialises everything into the JSON that gets saved to a file. */
export async function createBackupJson(): Promise<string> {
    const tables = await readBackupTables();
    return JSON.stringify(
        {
            app: APP_ID,
            format: FORMAT,
            schemaVersion: SCHEMA_VERSION,
            exportedAt: new Date().toISOString(),
            data: tables,
        },
        null,
        2
    );
}

/** `gym-tracker-2026-12-14.json`, in local time. */
export function backupFileName(date = new Date()): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `gym-tracker-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Checks a file's text and turns it into a `Backup`. Throws an `Error` whose
 * message can be shown to the user as is.
 */
export function parseBackup(text: string): Backup {
    let parsed: unknown;
    try {
        parsed = JSON.parse(text);
    } catch {
        throw new Error('El archivo no es un JSON válido.');
    }

    if (!isRecord(parsed) || parsed.app !== APP_ID || !isRecord(parsed.data)) {
        throw new Error('El archivo no es una copia de seguridad de Gym Tracker.');
    }
    if (typeof parsed.format === 'number' && parsed.format > FORMAT) {
        throw new Error('La copia es de una versión más nueva de la app. Actualiza la app e inténtalo de nuevo.');
    }

    const data = parsed.data;
    const tables = {} as BackupTables;
    for (const name of Object.keys(BACKUP_TABLES) as BackupTableName[]) {
        const rows = data[name];
        if (rows === undefined && !REQUIRED.includes(name)) {
            tables[name] = [];
            continue;
        }
        if (!Array.isArray(rows) || !rows.every((row) => isRecord(row) && typeof row.id === 'string')) {
            throw new Error('La copia está incompleta o dañada.');
        }
        tables[name] = rows;
    }

    const schemaVersion =
        typeof parsed.schemaVersion === 'number' && Number.isFinite(parsed.schemaVersion)
            ? parsed.schemaVersion
            : 0;

    return {
        exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : null,
        schemaVersion,
        tables,
    };
}

export function summariseBackup(backup: Backup): BackupSummary {
    return {
        exportedAt: backup.exportedAt,
        exercises: backup.tables.exercises.length,
        routines: backup.tables.routines.length,
        sessions: backup.tables.sessions.length,
        weights: backup.tables.weights.length,
    };
}

/** Replaces all current data with the backup's. */
export async function restoreBackup(backup: Backup): Promise<void> {
    await replaceAllData(backup.tables, backup.schemaVersion);
}
