/*
 * Files and folders left out on purpose (setting "Leave out these files and folders"): one pattern
 * per line, checked against storage/path as the log names the files.
 *   vis                 the whole storage vis (not vis.0)
 *   icons-*             all storages that start with icons-
 *   home3d/vendor/**    a folder with everything in it (home3d/vendor alone does the same)
 *   **\/*.min.js        all minified files, in any folder
 * `*` stands for any characters within one name, `**` for any number of folders, `?` for one
 * character. Empty lines and lines starting with # are ignored. A pattern matches a path itself
 * and everything below it, so a matching folder is not opened at all.
 */

/** Value of the setting for a new instance - the program files of adapters, no files of the user */
export const DEFAULT_EXCLUDE = 'vis\nvis-2\nicons-*\n**/*.min.js';

/** Most patterns read from the setting - more are ignored */
export const MAX_PATTERNS = 100;

/** A pattern of the setting */
export interface ExcludePattern {
    /** as written in the setting */
    text: string;
    /** compiled */
    re: RegExp;
}

/** What one pattern left out */
export interface ExcludeHit {
    /** the pattern as written */
    pattern: string;
    /** whole storages */
    storages: number;
    /** folders, with everything in them */
    folders: number;
    /** single files */
    files: number;
}

/**
 * A pattern as a regular expression: matches the path itself and everything below it
 *
 * @param pattern - pattern without leading and trailing slashes
 */
function compile(pattern: string): RegExp {
    let re = '';
    for (let i = 0; i < pattern.length; i++) {
        const c = pattern[i];
        if (c === '*' && pattern[i + 1] === '*') {
            const atStart = i === 0 || pattern[i - 1] === '/';
            const slashAfter = pattern[i + 2] === '/';
            if (atStart && slashAfter) {
                // **/ = no folder or any number of folders
                re += '(?:[^/]+/)*';
                i += 2;
            } else {
                re += '.*';
                i += 1;
            }
        } else if (c === '*') {
            re += '[^/]*';
        } else if (c === '?') {
            re += '[^/]';
        } else {
            re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
        }
    }
    return new RegExp(`^${re}(?:/.*)?$`);
}

/**
 * The patterns of the setting; undefined (never saved) gives the default
 *
 * @param value - excludeFiles of the settings
 */
export function parseExclude(value: unknown): ExcludePattern[] {
    const text = typeof value === 'string' ? value : value == null ? DEFAULT_EXCLUDE : '';
    const patterns: ExcludePattern[] = [];
    const seen = new Set<string>();
    for (const line of text.split(/\r?\n/)) {
        const p = line
            .trim()
            .replace(/\\/g, '/')
            .replace(/^\/+|\/+$/g, '');
        if (!p || p.startsWith('#') || seen.has(p)) {
            continue;
        }
        seen.add(p);
        // folder/** is the folder itself: it is then left out without opening it
        patterns.push({ text: p, re: compile(p.replace(/(^|\/)\*\*$/, '$1').replace(/\/$/, '') || '**') });
        if (patterns.length >= MAX_PATTERNS) {
            break;
        }
    }
    return patterns;
}

/**
 * The first pattern that leaves this path out
 *
 * @param patterns - patterns of the setting
 * @param location - storage and path, e.g. vis.0/main/vis-views.json
 */
export function excludedBy(patterns: ExcludePattern[], location: string): ExcludePattern | undefined {
    return patterns.find(p => p.re.test(location));
}
