/*
 * Reads the text files of the adapter storages (VIS projects, Lovelace, …). Kept apart from the
 * adapter so it can be tested without ioBroker: reading a folder and a file are handed in.
 */

import { excludedBy, type ExcludeHit, type ExcludePattern } from './exclude';
import type { Place, PlaceKind } from './search';

/** File types that can contain IDs */
export const TEXT_FILE = /\.(json|[cm]?js|ts|html?|ya?ml|txt|xml|md|csv|cfg|conf|ini)$/i;
/** Max depth of a folder in the files of an adapter */
export const MAX_DEPTH = 6;
/** Most skipped files and folders named one by one - the counts stay exact */
export const MAX_LISTED = 100;

/** Why a file or folder was not searched */
export type SkipReason = 'tooLarge' | 'unreadable' | 'tooDeep';

/** A file or folder that was not searched */
export interface SkippedFile {
    /** storage and path, e.g. vis.0/main/vis-views.json */
    location: string;
    /** why */
    reason: SkipReason;
    /** size in bytes, if known (files too large) */
    size?: number;
}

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
    /** the first file that was not read because of the limit */
    limitAt?: string;
    /** the files and folders behind the counts, at most MAX_LISTED */
    skipped: SkippedFile[];
    /** left out on purpose by the setting, per pattern (no gap - not counted above) */
    excluded: ExcludeHit[];
}

/** Files read from one storage */
export interface StorageCount {
    /** files read */
    files: number;
    /** their size in bytes */
    bytes: number;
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
    /** files and folders left out on purpose */
    exclude?: ExcludePattern[];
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
 * Storages with files of the user: not the admin, the web servers, the own one, system.* and the
 * `<adapter>.admin` storages - they only hold the UI of the adapters (large bundles, no IDs of the user)
 *
 * @param storages - all storages (meta objects)
 * @param own - own namespace
 */
export function userStorages(storages: string[], own: string): string[] {
    // system.meta.* are meta objects without files (e.g. system.meta.uuid)
    return storages.filter(s => s !== own && !/^(admin|web|objectradar|system)(\.|$)/.test(s) && !s.endsWith('.admin'));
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
): Promise<{ places: Map<string, Place>; gaps: FileGaps; bytes: number; perStorage: Map<string, StorageCount> }> {
    const places = new Map<string, Place>();
    const exclude = io.exclude ?? [];
    const hits = new Map<ExcludePattern, ExcludeHit>(
        exclude.map(p => [p, { pattern: p.text, storages: 0, folders: 0, files: 0 }]),
    );
    const gaps: FileGaps = {
        tooLarge: 0,
        unreadable: 0,
        tooDeep: 0,
        limitReached: false,
        skipped: [],
        excluded: [...hits.values()],
    };
    /**
     * Counts the path as left out if a pattern matches it
     *
     * @param location - storage/path
     * @param what - what the path is
     */
    const isExcluded = (location: string, what: 'storages' | 'folders' | 'files'): boolean => {
        const p = exclude.length ? excludedBy(exclude, location) : undefined;
        if (p) {
            hits.get(p)![what]++;
        }
        return !!p;
    };
    const perStorage = new Map<string, StorageCount>();
    let bytes = 0;
    const progress = (): void => io.onProgress?.(places.size, gaps);
    const skip = (location: string, reason: SkipReason, size?: number): void => {
        gaps[reason]++;
        if (gaps.skipped.length < MAX_LISTED) {
            gaps.skipped.push(size === undefined ? { location, reason } : { location, reason, size });
        }
        progress();
    };

    const walk = async (storage: string, dir: string, depth: number): Promise<void> => {
        io.checkCancel?.();
        let entries: DirEntry[];
        try {
            entries = await io.readDir(storage, dir);
        } catch {
            skip(dir ? `${storage}/${dir}` : storage, 'unreadable');
            return;
        }
        for (const e of entries) {
            if (gaps.limitReached) {
                return;
            }
            const path = dir ? `${dir}/${e.file}` : e.file;
            if (e.isDir) {
                if (e.file === 'node_modules' || isExcluded(`${storage}/${path}`, 'folders')) {
                    continue;
                }
                if (depth >= MAX_DEPTH) {
                    skip(`${storage}/${path}`, 'tooDeep');
                    continue;
                }
                await walk(storage, path, depth + 1);
                continue;
            }
            if (!TEXT_FILE.test(e.file) || isExcluded(`${storage}/${path}`, 'files')) {
                continue;
            }
            if ((e.stats?.size ?? 0) > io.maxFileBytes) {
                skip(`${storage}/${path}`, 'tooLarge', e.stats?.size);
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
                    skip(`${storage}/${path}`, 'tooLarge', size);
                    continue;
                }
                text = res.file.toString();
            } catch {
                skip(`${storage}/${path}`, 'unreadable');
                continue;
            }
            const location = `${storage}/${path}`;
            if (io.maxTotalBytes > 0 && bytes + size > io.maxTotalBytes) {
                gaps.limitReached = true;
                gaps.limitAt = location;
                progress();
                return;
            }
            bytes += size;
            const count = perStorage.get(storage) ?? { files: 0, bytes: 0 };
            count.files++;
            count.bytes += size;
            perStorage.set(storage, count);
            places.set(location, { kind: kindOfStorage(storage), location, text });
            progress();
        }
    };

    for (const [index, storage] of storages.entries()) {
        if (gaps.limitReached) {
            break;
        }
        io.checkCancel?.();
        if (isExcluded(storage, 'storages')) {
            continue;
        }
        io.onStorage?.(storage, index + 1);
        await walk(storage, '', 0);
    }
    return { places, gaps, bytes, perStorage };
}
