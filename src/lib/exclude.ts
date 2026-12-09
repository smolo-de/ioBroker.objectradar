/*
 * Files and folders left out on purpose (setting "Leave out these files and folders"): a table with
 * one pattern per row, switched on or off, with a description. Checked against storage/path as the
 * log names the files.
 *   vis                 the whole storage vis (not vis.0)
 *   icons-*             all storages that start with icons-
 *   home3d/vendor/**    a folder with everything in it (home3d/vendor alone does the same)
 *   **\/*.min.js        all minified files, in any folder
 * `*` stands for any characters within one name, `**` for any number of folders, `?` for one
 * character. A pattern matches a path itself and everything below it, so a matching folder is not
 * opened at all.
 */

/** A row of the setting */
export interface ExcludeRule {
    /** switched on */
    active: boolean;
    /** the pattern */
    pattern: string;
    /** what it leaves out, for the user */
    desc: string;
}

/** Value of the setting for a new instance - the program files of adapters, no files of the user */
export const DEFAULT_EXCLUDE: ExcludeRule[] = [
    { active: true, pattern: 'vis', desc: 'Program files of the vis adapter (your projects are in vis.0)' },
    { active: true, pattern: 'vis-2', desc: 'Program files of the vis-2 adapter (your projects are in vis-2.0)' },
    { active: true, pattern: 'icons-*', desc: 'Icon adapters' },
    { active: true, pattern: '**/*.min.js', desc: 'Minified libraries in any folder' },
];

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
 * The patterns of one value: the rows of the table, or text with one pattern per line (older
 * format, # = comment)
 *
 * @param value - excludeFiles of the settings
 */
function patternsOf(value: unknown): string[] {
    if (typeof value === 'string') {
        return value.split(/\r?\n/).filter(line => !line.trim().startsWith('#'));
    }
    if (Array.isArray(value)) {
        return value
            .filter((r): r is { active?: unknown; pattern?: unknown } => !!r && typeof r === 'object')
            .filter(r => r.active !== false && typeof r.pattern === 'string')
            .map(r => r.pattern as string);
    }
    return [];
}

/**
 * The active patterns of the setting; undefined (never saved) gives the default
 *
 * @param value - excludeFiles of the settings
 */
export function parseExclude(value: unknown): ExcludePattern[] {
    const patterns: ExcludePattern[] = [];
    const seen = new Set<string>();
    for (const line of patternsOf(value == null ? DEFAULT_EXCLUDE : value)) {
        const p = line
            .trim()
            .replace(/\\/g, '/')
            .replace(/^\/+|\/+$/g, '');
        if (!p || seen.has(p)) {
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
