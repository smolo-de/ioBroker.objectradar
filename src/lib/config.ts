/*
 * Values of the instance settings, checked in code - the limits of the settings page alone are not
 * enough (the native part can be changed by hand or by a script).
 */

/** Largest delay setTimeout accepts: 2^31-1 ms, in whole minutes */
export const MAX_KEEP_MINUTES = Math.floor(2_147_483_647 / 60_000);

/** Largest file that is read, in KB (100 MB) */
export const MAX_FILE_KB = 100 * 1024;

/** Largest limit for all files together, in MB (4 GB) */
export const MAX_TOTAL_MB = 4096;

/** Most lines shown per hit */
export const MAX_PLACES = 50;

/**
 * Minutes after reading after which the read data is dropped: 0 = keep until the instance stops
 *
 * @param value - keepMinutes of the settings
 */
export function keepMinutes(value: unknown): number {
    const n = Number(value ?? 30);
    if (!Number.isFinite(n) || n < 0) {
        return 30;
    }
    return Math.min(Math.floor(n), MAX_KEEP_MINUTES);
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

/**
 * All files read together may hold at most this much, in MB: 0 = no limit
 *
 * @param value - maxTotalMb of the settings
 */
export function maxTotalMb(value: unknown): number {
    const n = Number(value ?? 200);
    if (!Number.isFinite(n) || n < 0) {
        return 200;
    }
    return Math.min(Math.floor(n), MAX_TOTAL_MB);
}

/**
 * Lines shown per hit (paths in an object, lines of a script or file)
 *
 * @param value - maxPlaces of the settings
 */
export function maxPlaces(value: unknown): number {
    const n = Number(value ?? 5);
    if (!Number.isFinite(n) || n < 1) {
        return 5;
    }
    return Math.min(Math.floor(n), MAX_PLACES);
}
