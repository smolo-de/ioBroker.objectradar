/*
 * Reads the text files of the adapter storages (VIS projects, Lovelace, …). Kept apart from the
 * adapter so it can be tested without ioBroker: reading a folder and a file are handed in.
 */

import type { Place, PlaceKind } from './search';

/** File types that can contain IDs */
export const TEXT_FILE = /\.(json|js|ts|html?|ya?ml|txt|xml|md|csv|cfg|conf)$/i;
/** Max depth of a folder in the files of an adapter */
export const MAX_DEPTH = 6;

/** Entry of a folder as readDir returns it */
export interface DirEntry {
    /** name of the file or folder */
    file: string;
    /** it is a folder */
    isDir: boolean;
    /** size in bytes, if known */
    stats?: { size?: number };
}

/** What could not be read - a missing hit there does not mean the ID is unused */
export interface FileGaps {
    /** files larger than the limit for one file */
    tooLarge: number;
    /** files and folders that could not be read */
    unreadable: number;
    /** folders below the max depth, not searched */
    tooDeep: number;
    /** the limit for all files together was reached - the files after it are missing */
    limitReached: boolean;
}

/** Access to the files and limits */
export interface FileReader {
    /** entries of a folder of a storage */
    readDir(storage: string, dir: string): Promise<DirEntry[]>;
    /** content of a file of a storage */
    readFile(storage: string, path: string): Promise<{ file: Buffer | string }>;
    /** largest file in bytes */
    maxFileBytes: number;
    /** all files together in bytes, 0 = no limit */
    maxTotalBytes: number;
    /** throws when the reading was cancelled */
    checkCancel?: () => void;
    /** a storage starts (index from 1) */
    onStorage?: (storage: string, index: number) => void;
    /** a file was read or skipped */
    onProgress?: (filesRead: number, gaps: FileGaps) => void;
}

/**
 * Kind of the files of a storage
 *
 * @param storage - storage, e.g. vis-2.0
 */
export function kindOfStorage(storage: string): PlaceKind {
    return /^vis(-2)?\./.test(storage) ? 'vis' : /^lovelace\./.test(storage) ? 'lovelace' : 'file';
}

/**
 * Storages with files of the user: not the admin, the web servers, the own one and the
 * `<adapter>.admin` storages - they only hold the UI of the adapters (large bundles, no IDs of the user)
 *
 * @param storages - all storages (meta objects)
 * @param own - own namespace
 */
export function userStorages(storages: string[], own: string): string[] {
    return storages.filter(s => s !== own && !/^(admin|web|objectradar)(\.|$)/.test(s) && !s.endsWith('.admin'));
}

/**
 * Reads all text files of the storages
 *
 * @param storages - storages to read
 * @param io - access to the files and limits
 */
export async function readFiles(
    storages: string[],
    io: FileReader,
): Promise<{ places: Map<string, Place>; gaps: FileGaps; bytes: number }> {
    const places = new Map<string, Place>();
    const gaps: FileGaps = { tooLarge: 0, unreadable: 0, tooDeep: 0, limitReached: false };
    let bytes = 0;
    const progress = (): void => io.onProgress?.(places.size, gaps);

    const walk = async (storage: string, dir: string, depth: number): Promise<void> => {
        io.checkCancel?.();
        let entries: DirEntry[];
        try {
            entries = await io.readDir(storage, dir);
        } catch {
            gaps.unreadable++;
            progress();
            return;
        }
        for (const e of entries) {
            if (gaps.limitReached) {
                return;
            }
            const path = dir ? `${dir}/${e.file}` : e.file;
            if (e.isDir) {
                if (e.file === 'node_modules') {
                    continue;
                }
                if (depth >= MAX_DEPTH) {
                    gaps.tooDeep++;
                    progress();
                    continue;
                }
                await walk(storage, path, depth + 1);
                continue;
            }
            if (!TEXT_FILE.test(e.file)) {
                continue;
            }
            if ((e.stats?.size ?? 0) > io.maxFileBytes) {
                gaps.tooLarge++;
                progress();
                continue;
            }
            io.checkCancel?.();
            let size: number;
            let text: string;
            try {
                const res = await io.readFile(storage, path);
                size = typeof res.file === 'string' ? Buffer.byteLength(res.file) : res.file.length;
                // the size of the folder is missing sometimes - checked again after reading
                if (size > io.maxFileBytes) {
                    gaps.tooLarge++;
                    progress();
                    continue;
                }
                text = res.file.toString();
            } catch {
                gaps.unreadable++;
                progress();
                continue;
            }
            if (io.maxTotalBytes > 0 && bytes + size > io.maxTotalBytes) {
                gaps.limitReached = true;
                progress();
                return;
            }
            bytes += size;
            const location = `${storage}/${path}`;
            places.set(location, { kind: kindOfStorage(storage), location, text });
            progress();
        }
    };

    for (const [index, storage] of storages.entries()) {
        if (gaps.limitReached) {
            break;
        }
        io.checkCancel?.();
        io.onStorage?.(storage, index + 1);
        await walk(storage, '', 0);
    }
    return { places, gaps, bytes };
}
