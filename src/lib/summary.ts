/*
 * Counts for the log: how many objects of which type, how many places of which kind, how many
 * files of which adapter were read.
 */

import type { ExcludeHit } from './exclude';
import type { FileGaps, SkipReason, StorageCount } from './files';

/**
 * Number of each value, the most frequent first
 *
 * @param values - values to count
 */
export function countBy(values: Iterable<string>): [string, number][] {
    const counts = new Map<string, number>();
    for (const v of values) {
        counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    return [...counts.entries()].sort(([a, x], [b, y]) => y - x || a.localeCompare(b));
}

/**
 * Counts as text for the log: `state 1200, channel 80, … and 3 more`
 *
 * @param counts - counts, the most frequent first
 * @param max - most entries named, the rest summed up
 */
export function formatCounts(counts: [string, number][], max = 10): string {
    if (!counts.length) {
        return 'none';
    }
    const shown = counts.slice(0, max).map(([name, n]) => `${name} ${n}`);
    const rest = counts.slice(max);
    if (rest.length) {
        shown.push(`${rest.length} more with ${rest.reduce((sum, [, n]) => sum + n, 0)}`);
    }
    return shown.join(', ');
}

/**
 * Duration for the log: `850 ms`, `12.3 s`, `2 min 5 s`
 *
 * @param ms - milliseconds
 */
export function duration(ms: number): string {
    if (ms < 1000) {
        return `${Math.round(ms)} ms`;
    }
    if (ms < 60_000) {
        return `${(ms / 1000).toFixed(1)} s`;
    }
    const s = Math.round(ms / 1000);
    return `${Math.floor(s / 60)} min ${s % 60} s`;
}

/**
 * Size for the log: `850 B`, `12 KB`, `3.4 MB`
 *
 * @param bytes - bytes
 */
export function size(bytes: number): string {
    if (bytes < 1024) {
        return `${bytes} B`;
    }
    if (bytes < 1024 * 1024) {
        return `${Math.round(bytes / 1024)} KB`;
    }
    return `${(bytes / 1048576).toFixed(1)} MB`;
}

/** Most lines in the log that name single files - the rest is counted */
export const MAX_LOG_LINES = 20;
/** Storages named one by one in the log - the rest is summed up */
export const MAX_LOG_STORAGES = 5;

/** Labels of the settings as the settings page shows them */
const SETTING_FILE = '"Skip files larger than … KB"';
const SETTING_TOTAL = '"Stop reading files at … MB for all files together"';

/**
 * A long list for the log in lines of `perLine` names: `- storages 1-10 of 33: a, b, …`
 *
 * @param what - what the names are
 * @param names - names
 * @param perLine - names per line
 */
export function listLines(what: string, names: string[], perLine = 10): string[] {
    if (names.length <= perLine) {
        return names.length ? [`- ${what}: ${names.join(', ')}`] : [];
    }
    const lines: string[] = [];
    for (let i = 0; i < names.length; i += perLine) {
        const part = names.slice(i, i + perLine);
        lines.push(`- ${what} ${i + 1}-${i + part.length} of ${names.length}: ${part.join(', ')}`);
    }
    return lines;
}

/**
 * Log lines after reading the objects: one line with the numbers, then one per kind of count
 *
 * @param ms - time of reading
 * @param blocks - blocks read
 * @param types - objects by type
 * @param kinds - searchable places by kind
 */
export function objectsLog(ms: number, blocks: number, types: [string, number][], kinds: [string, number][]): string[] {
    const objects = types.reduce((sum, [, n]) => sum + n, 0);
    const searchable = kinds.reduce((sum, [, n]) => sum + n, 0);
    return [
        `Objects read in ${duration(ms)} (${blocks} blocks): ${objects} objects, ${searchable} searchable`,
        `- objects by type: ${formatCounts(types)}`,
        `- searchable by kind: ${formatCounts(kinds)}`,
    ];
}

/** What the reading of the files found and missed */
export interface FilesSummary {
    /** time of reading */
    ms: number;
    /** files read */
    files: number;
    /** their size in bytes */
    bytes: number;
    /** files and bytes per storage */
    perStorage: Map<string, StorageCount>;
    /** what was not read */
    gaps: FileGaps;
    /** setting: largest file in KB */
    maxFileKb: number;
    /** highest value the setting for one file allows */
    maxFileKbLimit: number;
    /** setting: all files together in MB, 0 = no limit */
    maxTotalMb: number;
}

/**
 * What one pattern left out: `1 storage, 140 files` or `matched nothing`
 *
 * @param hit - counts of the pattern
 */
function excludedText(hit: ExcludeHit): string {
    const parts = [
        [hit.storages, 'storage', 'storages'],
        [hit.folders, 'folder', 'folders'],
        [hit.files, 'file', 'files'],
    ] as const;
    const text = parts.filter(([n]) => n > 0).map(([n, one, many]) => `${n} ${n === 1 ? one : many}`);
    return text.length ? text.join(', ') : 'matched nothing';
}

const SKIP_TEXT: Record<SkipReason, { line: string; more: string }> = {
    tooLarge: { line: 'skipped as too large', more: 'files too large' },
    unreadable: { line: 'not readable', more: 'not readable' },
    tooDeep: { line: 'folder nested too deeply, not searched', more: 'folders nested too deeply' },
};

/**
 * Log lines after reading the files: the numbers, the largest storages, every skipped file (up to
 * MAX_LOG_LINES) and what to set so they are read
 *
 * @param s - what was read and missed
 */
export function filesLog(s: FilesSummary): { info: string[]; warn: string[] } {
    const { gaps } = s;
    const info = [
        `Files read in ${duration(s.ms)}: ${s.files} files, ${size(s.bytes)} from ${s.perStorage.size} storages`,
    ];
    // the largest first - they decide the time and the memory
    const storages = [...s.perStorage.entries()].sort(([a, x], [b, y]) => y.bytes - x.bytes || a.localeCompare(b));
    for (const [storage, count] of storages.slice(0, MAX_LOG_STORAGES)) {
        info.push(`- storage ${storage}: ${count.files} files, ${size(count.bytes)}`);
    }
    const rest = storages.slice(MAX_LOG_STORAGES);
    if (rest.length) {
        const files = rest.reduce((sum, [, c]) => sum + c.files, 0);
        const bytes = rest.reduce((sum, [, c]) => sum + c.bytes, 0);
        info.push(`- ${rest.length} more storages: ${files} files, ${size(bytes)}`);
    }

    for (const hit of gaps.excluded ?? []) {
        info.push(`- left out by setting: ${hit.pattern} (${excludedText(hit)})`);
    }

    let lines = 0;
    for (const reason of ['tooLarge', 'unreadable', 'tooDeep'] as SkipReason[]) {
        const listed = gaps.skipped.filter(f => f.reason === reason);
        const shown = listed.slice(0, Math.max(0, MAX_LOG_LINES - lines));
        lines += shown.length;
        for (const f of shown) {
            info.push(`- ${SKIP_TEXT[reason].line}: ${f.location}${f.size === undefined ? '' : ` (${size(f.size)})`}`);
        }
        if (gaps[reason] > shown.length) {
            info.push(`- … and ${gaps[reason] - shown.length} more ${SKIP_TEXT[reason].more}`);
        }
    }
    if (gaps.tooLarge > 0) {
        const largest = Math.max(0, ...gaps.skipped.filter(f => f.reason === 'tooLarge').map(f => f.size ?? 0));
        const kb = Math.ceil(largest / 1024);
        if (!largest) {
            info.push(`- to read them, raise ${SETTING_FILE} in the settings of the instance (now ${s.maxFileKb})`);
        } else if (kb <= s.maxFileKbLimit) {
            info.push(
                `- to read them, set ${SETTING_FILE} in the settings of the instance to at least ${kb} (now ${s.maxFileKb})`,
            );
        } else {
            info.push(`- the largest has ${size(largest)} - more than ${SETTING_FILE} allows (${s.maxFileKbLimit})`);
        }
    }

    const warn: string[] = [];
    if (gaps.limitReached) {
        warn.push(
            `Reading the files stopped at the limit of ${s.maxTotalMb} MB for all files${gaps.limitAt ? `, at ${gaps.limitAt}` : ''} - the files after it are not searched`,
            `- to search them, set ${SETTING_TOTAL} in the settings of the instance higher or to 0 (no limit)`,
        );
    }
    return { info, warn };
}
