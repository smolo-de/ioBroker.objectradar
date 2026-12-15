/*
 * Where is an object ID used? The places (scripts, objects, files) are kept as plain text; an ID
 * is only found as a whole ID - `x.1` is not found in `x.10` or `ax.1`.
 */

import { redactObject, redactText } from './redact';

/** Kind of a place that can contain IDs */
export type PlaceKind =
    'custom' | 'script' | 'instance' | 'alias' | 'enum' | 'vis' | 'lovelace' | 'scene' | 'chart' | 'object' | 'file';

/** Text of one place */
export interface Place {
    /** Kind */
    kind: PlaceKind;
    /** Object ID or `<adapter>/<file path>` */
    location: string;
    /** Readable name, e.g. of the script */
    name?: string;
    /** Content that is searched */
    text: string;
}

/** One found place */
export interface Hit {
    /** Kind */
    kind: PlaceKind;
    /** Object ID or file */
    location: string;
    /** Readable name */
    name?: string;
    /** Number of uses */
    count: number;
    /** Lines around the first uses (line number from 1) */
    snippets: { line: number; text: string }[];
    /** Only a parent path in a dynamically built ID or a pattern - maybe it means the object */
    possible?: string;
    /** Found by another name of the object, e.g. its Lovelace entity */
    via?: string;
    /** Uses inside an object: path and values next to it */
    paths?: {
        path: string;
        info?: string;
        excerpt?: string;
        source?: string;
        /** Lovelace: page and cards */
        lovelace?: { view: { index: number; title?: string; path?: string }; cards: string[] };
    }[];
    /** More uses inside the object than `paths` shows */
    morePaths?: number;
    /** Settings of an adapter at the object itself (kind `custom`) */
    settings?: Record<string, unknown>;
}

const ID_CHAR = /[\p{L}\p{N}_\-.]/u;
const SNIPPET_LEN = 160;

/**
 * Positions of an ID in a text - only as a whole ID
 *
 * @param text - text
 * @param id - object ID
 */
export function idPositions(text: string, id: string): number[] {
    const list: number[] = [];
    if (!id) {
        return list;
    }
    for (let i = text.indexOf(id); i !== -1; i = text.indexOf(id, i + id.length)) {
        const before = i > 0 ? text[i - 1] : '';
        const after = text[i + id.length] ?? '';
        // a dot after the ID is fine at the end of a sentence, but not before another part
        const continues = after === '.' ? ID_CHAR.test(text[i + id.length + 1] ?? '') : ID_CHAR.test(after);
        if (!(before && ID_CHAR.test(before)) && !continues) {
            list.push(i);
        }
    }
    return list;
}

/**
 * Positions of a parent path that is continued dynamically: `'hm-rpc.0.' + name`, `` `zigbee.0.${x}` ``,
 * `zigbee.0.*`, `/^zigbee\.0\./`
 *
 * @param text - text
 * @param parent - parent path of the ID
 */
export function dynamicPositions(text: string, parent: string): number[] {
    const list: number[] = [];
    const escaped = parent.replace(/\./g, '\\.');
    for (const [needle, regex] of [
        [`${parent}.`, false],
        [`${escaped}\\.`, true],
    ] as const) {
        for (let i = text.indexOf(needle); i !== -1; i = text.indexOf(needle, i + needle.length)) {
            const before = i > 0 ? text[i - 1] : '';
            if (before && ID_CHAR.test(before) && before !== '^') {
                continue;
            }
            // a regex with the parent path, or a string ending after the dot ('x.0.' + name),
            // a template placeholder (`x.0.${name}`) or a wildcard (x.0.*)
            if (regex || /^(['"`]|\$\{|\*)/.test(text.slice(i + needle.length))) {
                list.push(i);
            }
        }
    }
    return [...new Set(list)].sort((a, b) => a - b);
}

/** Marks the found position while the line is masked - a character no text contains */
const MARK = '';

/**
 * The line around a position, secrets masked, shortened
 *
 * @param text - text
 * @param pos - position
 * @param keep - the searched ID or parent path (stays visible)
 */
export function snippet(text: string, pos: number, keep: string): { line: number; text: string } {
    const start = text.lastIndexOf('\n', pos) + 1;
    let end = text.indexOf('\n', pos);
    end = end === -1 ? text.length : end;
    // the whole line first: a secret cut in half would no longer be recognized
    const marked = redactText(`${text.slice(start, pos)}${MARK}${text.slice(pos, end)}`, keep);
    let at = marked.indexOf(MARK);
    // the mark was inside a masked value: the place of the use is about where it was
    const full = at === -1 ? marked : marked.slice(0, at) + marked.slice(at + 1);
    at = at === -1 ? Math.min(pos - start, full.length) : at;
    let from = 0;
    let to = full.length;
    if (to - from > SNIPPET_LEN) {
        from = Math.max(0, at - SNIPPET_LEN / 2);
        to = Math.min(full.length, from + SNIPPET_LEN);
    }
    let line = 1;
    for (let i = text.indexOf('\n'); i !== -1 && i < pos; i = text.indexOf('\n', i + 1)) {
        line++;
    }
    const cut = full.slice(from, to).trim();
    return { line, text: `${from > 0 ? '…' : ''}${cut}${to < full.length ? '…' : ''}` };
}

/**
 * Parent paths of an ID that are specific enough (at least adapter.instance.x)
 *
 * @param id - object ID
 */
export function parentPaths(id: string): string[] {
    const parts = id.split('.');
    const list: string[] = [];
    for (let n = parts.length - 1; n >= 3; n--) {
        list.push(parts.slice(0, n).join('.'));
    }
    return list;
}

/**
 * Finds the places that use an ID
 *
 * @param id - object ID
 * @param places - all places
 * @param options - possible: also parent paths in dynamically built IDs and patterns
 * @param options.possible - see above
 * @param options.maxPlaces - most lines shown per hit (setting), default 5
 */
export function findUses(
    id: string,
    places: Iterable<Place>,
    options: { possible?: boolean; maxPlaces?: number } = {},
): Hit[] {
    const max = options.maxPlaces ?? 5;
    const hits: Hit[] = [];
    const parents = options.possible ? parentPaths(id) : [];
    for (const place of places) {
        if (place.location === id) {
            continue;
        }
        if (place.text.includes(id)) {
            const pos = idPositions(place.text, id);
            if (pos.length) {
                hits.push({
                    kind: place.kind,
                    location: place.location,
                    name: place.name,
                    count: pos.length,
                    snippets: pos.slice(0, max).map(p => snippet(place.text, p, id)),
                });
                continue;
            }
        }
        for (const parent of parents) {
            if (!place.text.includes(parent.split('.')[0])) {
                break;
            }
            const pos = dynamicPositions(place.text, parent);
            if (pos.length) {
                hits.push({
                    kind: place.kind,
                    location: place.location,
                    name: place.name,
                    count: pos.length,
                    snippets: pos.slice(0, max).map(p => snippet(place.text, p, parent)),
                    possible: parent,
                });
                break;
            }
        }
    }
    const order: PlaceKind[] = [
        'script',
        'alias',
        'enum',
        'scene',
        'vis',
        'lovelace',
        'chart',
        'instance',
        'object',
        'file',
    ];
    return hits.sort(
        (a, b) =>
            Number(!!a.possible) - Number(!!b.possible) ||
            order.indexOf(a.kind) - order.indexOf(b.kind) ||
            a.location.localeCompare(b.location),
    );
}

/**
 * Kind of an object as a place
 *
 * @param id - object ID
 * @param type - object type
 */
export function kindOfObject(id: string, type: string): PlaceKind | undefined {
    if (type === 'script') {
        return 'script';
    }
    if (type === 'instance') {
        return 'instance';
    }
    if (type === 'enum') {
        return 'enum';
    }
    if (type === 'chart') {
        return 'chart';
    }
    if (id.startsWith('scene.')) {
        return 'scene';
    }
    if (id.startsWith('alias.') && type === 'state') {
        return 'alias';
    }
    if (/^lovelace\.\d+\.configuration$/.test(id)) {
        return 'lovelace';
    }
    // states, channels, devices and folders only name themselves - except aliases
    if (['state', 'channel', 'device', 'folder', 'meta', 'adapter', 'host', 'user', 'group'].includes(type)) {
        return undefined;
    }
    return 'object';
}

/**
 * The searchable text of an object: an alias only by its alias definition, others completely
 *
 * @param obj - object
 */
export function textOfObject(obj: ioBroker.Object): string {
    if (obj.type === 'state' && !obj._id.startsWith('scene.')) {
        return JSON.stringify((obj.common as { alias?: unknown }).alias ?? '');
    }
    if (obj.type === 'script') {
        return String((obj.common as { source?: string }).source ?? '');
    }
    // passwords, tokens and keys of other adapters are never searched or shown
    const safe = redactObject(obj);
    return JSON.stringify({ common: safe.common, native: safe.native });
}
