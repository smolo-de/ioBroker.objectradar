/*
 * Values of the instance settings, checked in code - the limits of the settings page alone are not
 * enough (the native part can be changed by hand or by a script).
 */

/** Largest delay setInterval accepts: 2^31-1 ms, in whole minutes */
export const MAX_RESCAN_MINUTES = Math.floor(2_147_483_647 / 60_000);

/** Largest file that is read, in KB (100 MB) */
export const MAX_FILE_KB = 100 * 1024;

/**
 * Minutes between two readings of the files: 0 = only on start and by hand
 *
 * @param value - fileRescanMinutes of the settings
 */
export function rescanMinutes(value: unknown): number {
    const n = Number(value ?? 60);
    if (!Number.isFinite(n) || n < 0) {
        return 60;
    }
    return Math.min(Math.floor(n), MAX_RESCAN_MINUTES);
}

/**
 * Files larger than this are skipped, in KB
 *
 * @param value - maxFileKb of the settings
 */
export function maxFileKb(value: unknown): number {
    const n = Number(value ?? 5120);
    if (!Number.isFinite(n) || n <= 0) {
        return 5120;
    }
    return Math.min(Math.floor(n), MAX_FILE_KB);
}
