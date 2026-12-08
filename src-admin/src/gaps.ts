/*
 * What the reading of the files could not read - shown next to the result and in the status line,
 * so a missing hit is not taken for "unused".
 */

/** What the reading of the files could not read (from the adapter) */
export interface FileGaps {
    /** files larger than the limit for one file */
    tooLarge: number;
    /** files and folders that could not be read */
    unreadable: number;
    /** folders too deep, not searched */
    tooDeep: number;
    /** the limit for all files together was reached */
    limitReached: boolean;
    /** the first file not read because of the limit */
    limitAt?: string;
    /** the files and folders behind the counts (at most 100) */
    skipped?: SkippedFile[];
    /** left out on purpose by the setting, per pattern - no gap */
    excluded?: ExcludeHit[];
}

/** What one pattern of the setting "Leave out these files and folders" left out */
export interface ExcludeHit {
    /** the pattern */
    pattern: string;
    /** whole storages */
    storages: number;
    /** folders */
    folders: number;
    /** single files */
    files: number;
}

/** A file or folder that was not searched */
export interface SkippedFile {
    /** storage and path */
    location: string;
    /** why */
    reason: 'tooLarge' | 'unreadable' | 'tooDeep';
    /** size in bytes, if known */
    size?: number;
}

/** Fewer skipped files than this are named in the notice */
export const NAME_BELOW = 5;
/** Highest value of the setting "Skip files larger than … KB" (lib/config.ts of the adapter) */
const MAX_FILE_KB = 100 * 1024;

/** One part of the notice: text key and number */
export type GapPart = { key: 'gapLarge' | 'gapUnreadable' | 'gapDeep'; n: number } | { key: 'gapLimit'; n?: undefined };

/**
 * The parts of the notice, only those that happened
 *
 * @param gaps - gaps of the last reading
 */
export function gapParts(gaps: FileGaps | undefined): GapPart[] {
    if (!gaps) {
        return [];
    }
    const parts: GapPart[] = [];
    if (gaps.limitReached) {
        parts.push({ key: 'gapLimit' });
    }
    if (gaps.tooLarge > 0) {
        parts.push({ key: 'gapLarge', n: gaps.tooLarge });
    }
    if (gaps.unreadable > 0) {
        parts.push({ key: 'gapUnreadable', n: gaps.unreadable });
    }
    if (gaps.tooDeep > 0) {
        parts.push({ key: 'gapDeep', n: gaps.tooDeep });
    }
    return parts;
}

/**
 * The skipped files and folders by name - only when there are fewer than NAME_BELOW, else the
 * counts say enough (the log names them all)
 *
 * @param gaps - gaps of the last reading
 */
export function namedSkips(gaps: FileGaps | undefined): SkippedFile[] {
    if (!gaps?.skipped) {
        return [];
    }
    const total = gaps.tooLarge + gaps.unreadable + gaps.tooDeep;
    return total > 0 && total < NAME_BELOW && gaps.skipped.length === total ? gaps.skipped : [];
}

/**
 * Value the setting "Skip files larger than … KB" needs so the skipped files are read; undefined if
 * no size is known or no value is high enough
 *
 * @param gaps - gaps of the last reading
 */
export function neededKb(gaps: FileGaps | undefined): number | undefined {
    const largest = Math.max(0, ...(gaps?.skipped ?? []).filter(f => f.reason === 'tooLarge').map(f => f.size ?? 0));
    const kb = Math.ceil(largest / 1024);
    return largest > 0 && kb <= MAX_FILE_KB ? kb : undefined;
}

/**
 * Size of a file: `850 B`, `12 KB`, `3.4 MB`
 *
 * @param bytes - bytes
 */
export function fileSize(bytes: number): string {
    if (bytes < 1024) {
        return `${bytes} B`;
    }
    return bytes < 1048576 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1048576).toFixed(1)} MB`;
}

/** One part of the note on what the setting left out */
export interface ExcludedPart {
    /** text key */
    key: 'exStorages' | 'exFolders' | 'exFiles';
    /** count */
    n: number;
}

/**
 * What the setting left out, summed over all patterns - only the parts that happened
 *
 * @param gaps - gaps of the last reading
 */
export function excludedParts(gaps: FileGaps | undefined): ExcludedPart[] {
    const sum = (what: 'storages' | 'folders' | 'files'): number =>
        (gaps?.excluded ?? []).reduce((n, h) => n + (h[what] || 0), 0);
    const parts: ExcludedPart[] = [
        { key: 'exStorages', n: sum('storages') },
        { key: 'exFolders', n: sum('folders') },
        { key: 'exFiles', n: sum('files') },
    ];
    return parts.filter(p => p.n > 0);
}
