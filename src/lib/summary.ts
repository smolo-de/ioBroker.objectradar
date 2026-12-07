/*
 * Counts for the log: how many objects of which type, how many places of which kind, how many
 * files of which adapter were read.
 */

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
 * Storage of a file place: `vis-2.0/main/vis-views.json` -> `vis-2.0`
 *
 * @param location - location of the file place
 */
export function storageOf(location: string): string {
    const slash = location.indexOf('/');
    return slash < 0 ? location : location.slice(0, slash);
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
