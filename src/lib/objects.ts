/*
 * The objects in memory: type and name of every ID (tree, completion), the searchable places and the
 * members of rooms and functions. Objects are read in blocks of ID ranges, so the database never
 * sends all objects with their content at once - on large systems that was the highest memory peak.
 */

import { kindOfObject, textOfObject, type Place } from './search';

/** Type and name of an object for the tree */
export interface ObjectInfo {
    /** type of the object (state, channel, …) */
    type: string;
    /** name of the object */
    name?: ioBroker.StringOrTranslated;
    /** unit of a state */
    unit?: string;
    /** settings of adapters at the object (history, lovelace, …) */
    custom?: Record<string, unknown>;
}

/** A room or function with its members */
export interface EnumInfo {
    /** name of the room or function */
    name?: ioBroker.StringOrTranslated;
    /** IDs of the members */
    members: string[];
}

/** A range of object IDs: startkey <= id < endkey (the last one includes its endkey) */
export interface IdRange {
    /** first ID of the range */
    startkey: string;
    /** first ID after the range (or the last ID of the last range) */
    endkey: string;
    /** the endkey belongs to the range */
    last: boolean;
}

/** Highest ID of the object database (the same as the database uses) */
export const MAX_ID = '香';

/** Roots of IDs that are no adapter: they get their own range */
export const FIXED_ROOTS = ['0_userdata', 'alias', 'enum', 'script', 'system'];

/**
 * Name of an object for the list
 *
 * @param obj - object
 */
export function nameOf(obj: ioBroker.Object): string | undefined {
    const n = (obj.common as { name?: unknown } | undefined)?.name;
    if (typeof n === 'string') {
        return n;
    }
    return n && typeof n === 'object'
        ? ((n as Record<string, string>).de ?? (n as Record<string, string>).en)
        : undefined;
}

/**
 * Ranges of IDs that together hold every ID once: one range from each root to the next one. The roots
 * only decide where a range ends - an ID with an unknown root is in the range before it.
 *
 * @param roots - first parts of IDs, e.g. the names of the adapters
 */
export function idRanges(roots: Iterable<string>): IdRange[] {
    const bounds = [...new Set([...roots].filter(r => r && r < MAX_ID))].sort();
    const starts = ['', ...bounds.filter(b => b !== '')];
    return starts.map((startkey, i) => {
        const last = i === starts.length - 1;
        return { startkey, endkey: last ? MAX_ID : starts[i + 1], last };
    });
}

/** Rows of the object list as the database returns them */
export interface ObjectRow {
    /** ID */
    id: string;
    /** the object */
    doc?: ioBroker.Object | null;
}

/**
 * Reads all objects range by range and hands every object on; a range is processed and freed before
 * the next one is read
 *
 * @param ranges - ranges of IDs
 * @param list - reads the objects of one range (startkey and endkey included)
 * @param onObject - gets every object
 * @param checkCancel - throws when the reading was cancelled
 */
export async function readInRanges(
    ranges: IdRange[],
    list: (startkey: string, endkey: string) => Promise<ObjectRow[]>,
    onObject: (id: string, obj: ioBroker.Object) => void,
    checkCancel?: () => void,
): Promise<void> {
    for (const range of ranges) {
        checkCancel?.();
        const rows = await list(range.startkey, range.endkey);
        for (const row of rows) {
            // the endkey is the start of the next range; _design/… are the views of the database
            if ((!range.last && row.id >= range.endkey) || row.id.startsWith('_design/') || !row.doc) {
                continue;
            }
            onObject(row.id, row.doc);
        }
    }
}

/** The objects in memory */
export class ObjectIndex {
    /** All object IDs with type and name (completion, tree, "does it exist") */
    public readonly ids = new Map<string, ObjectInfo>();
    /** Places from objects, by object ID */
    public readonly places = new Map<string, Place>();
    /** Rooms and functions with their members */
    public readonly enums = new Map<string, EnumInfo>();

    /** @param ownInstance - ID of the own instance object - its settings are no use of an ID */
    public constructor(private readonly ownInstance: string) {}

    /**
     * Takes an object in, or removes it
     *
     * @param id - object ID
     * @param obj - object, null if deleted
     */
    public update(id: string, obj: ioBroker.Object | null | undefined): void {
        if (!obj) {
            this.ids.delete(id);
            this.places.delete(id);
            this.enums.delete(id);
            return;
        }
        if (obj.type === 'enum') {
            const members = (obj.common as { members?: unknown }).members;
            this.enums.set(id, {
                name: (obj.common as { name?: ioBroker.StringOrTranslated }).name,
                members: Array.isArray(members) ? members.map(String) : [],
            });
        } else {
            this.enums.delete(id);
        }
        const common = obj.common as
            { name?: ioBroker.StringOrTranslated; unit?: string; custom?: Record<string, unknown> } | undefined;
        const custom = common?.custom && Object.keys(common.custom).length ? common.custom : undefined;
        this.ids.set(id, { type: obj.type, name: common?.name, unit: common?.unit, custom });
        const kind = kindOfObject(id, obj.type);
        if (!kind || id === this.ownInstance) {
            this.places.delete(id);
            return;
        }
        this.places.set(id, { kind, location: id, name: nameOf(obj), text: textOfObject(obj) });
    }
}
