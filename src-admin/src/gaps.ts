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
}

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
