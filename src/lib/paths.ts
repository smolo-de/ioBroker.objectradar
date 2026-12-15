/*
 * Where inside an object an ID is used: the path (`native.members[1].id`) and the values next
 * to it (`setIfTrue: 21`), so a hit can be shown without the whole JSON.
 */

import { idPositions } from './search';

/** One use inside an object */
export interface PathHit {
    /** Path in the object, e.g. `common.members[2]` */
    path: string;
    /** Simple values next to the ID, e.g. `setIfTrue: 21 · delay: 0` */
    info?: string;
    /** Part of a longer text around the ID */
    excerpt?: string;
    /** The entry that holds the ID as JSON, shortened around the ID - the place in the text */
    source?: string;
}

const MAX_INFO = 3;
const EXCERPT = 60;
/** Length of `source` */
const SOURCE_LEN = 160;

/**
 * The entry that holds the ID as JSON, shortened around the ID
 *
 * @param holder - object or array with the ID, or the value itself
 * @param key - key of the ID in `holder`
 * @param value - the text with the ID
 */
function sourceOf(holder: unknown, key: string | number, value: string): string {
    const json = JSON.stringify(holder);
    if (json.length <= SOURCE_LEN) {
        return json;
    }
    // exactly this place: the ID or a longer one starting with it can also stand further ahead
    const upTo = Array.isArray(holder)
        ? holder.slice(0, Number(key) + 1)
        : Object.fromEntries(
              Object.entries(holder as Record<string, unknown>).slice(
                  0,
                  Object.keys(holder as Record<string, unknown>).indexOf(String(key)) + 1,
              ),
          );
    const len = JSON.stringify(value).length;
    const at = JSON.stringify(upTo).length - 1 - len;
    const start = Math.max(0, Math.min(Math.floor(at - (SOURCE_LEN - len) / 2), json.length - SOURCE_LEN));
    const end = start + SOURCE_LEN;
    return `${start > 0 ? '…' : ''}${json.slice(start, end)}${end < json.length ? '…' : ''}`;
}

/**
 * Simple values of the object that holds the ID
 *
 * @param parent - object with the ID
 * @param key - key of the ID
 */
function siblings(parent: unknown, key: string | number): string | undefined {
    if (!parent || typeof parent !== 'object' || Array.isArray(parent)) {
        return undefined;
    }
    const parts: string[] = [];
    for (const [k, v] of Object.entries(parent as Record<string, unknown>)) {
        if (k === key || parts.length >= MAX_INFO) {
            continue;
        }
        if (typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && v && v.length <= 40)) {
            parts.push(`${k}: ${String(v)}`);
        }
    }
    return parts.length ? parts.join(' · ') : undefined;
}

/**
 * Paths of an ID in an object - only whole IDs
 *
 * @param value - object (common/native/…)
 * @param id - object ID or another name, e.g. a Lovelace entity
 * @param base - path of `value`
 */
export function findPaths(value: unknown, id: string, base = ''): PathHit[] {
    const out: PathHit[] = [];
    const walk = (v: unknown, path: string, parent: unknown, key: string | number): void => {
        if (typeof v === 'string') {
            const pos = idPositions(v, id);
            if (pos.length) {
                const hit: PathHit = { path, info: siblings(parent, key) };
                if (v.length > id.length + 2) {
                    const start = Math.max(0, pos[0] - EXCERPT);
                    const end = Math.min(v.length, pos[0] + id.length + EXCERPT);
                    hit.excerpt = `${start > 0 ? '…' : ''}${v.slice(start, end)}${end < v.length ? '…' : ''}`;
                } else {
                    // a long text has its excerpt; else the entry around it, e.g. a card of Lovelace
                    hit.source = parent === undefined ? JSON.stringify(v) : sourceOf(parent, key, v);
                }
                out.push(hit);
            }
        } else if (Array.isArray(v)) {
            v.forEach((item, i) => walk(item, `${path}[${i}]`, v, i));
        } else if (v && typeof v === 'object') {
            for (const [k, item] of Object.entries(v as Record<string, unknown>)) {
                walk(item, path ? `${path}.${k}` : k, v, k);
            }
        }
    };
    walk(value, base, undefined, '');
    return out;
}

/** Page and cards of a Lovelace hit */
export interface LovelaceTrail {
    /** Page (view) of the dashboard */
    view: { index: number; title?: string; path?: string };
    /** Types of the cards from the outside in, e.g. `vertical-stack`, `thermostat` */
    cards: string[];
}

/**
 * Page and cards of a place in the Lovelace configuration
 *
 * @param config - `native` of `lovelace.N.configuration`
 * @param path - path of the hit, e.g. `native.views[0].cards[2].cards[0].entity`
 */
export function lovelaceTrail(config: unknown, path: string): LovelaceTrail | undefined {
    const m = /^native\.views\[(\d+)\](.*)$/.exec(path);
    if (!m || !config || typeof config !== 'object') {
        return undefined;
    }
    const views = (config as { views?: unknown }).views;
    const index = Number(m[1]);
    const view = Array.isArray(views) ? (views[index] as Record<string, unknown> | undefined) : undefined;
    if (!view) {
        return undefined;
    }
    const trail: LovelaceTrail = {
        view: {
            index,
            title: typeof view.title === 'string' ? view.title : undefined,
            path: typeof view.path === 'string' ? view.path : undefined,
        },
        cards: [],
    };
    // walk down: .cards[2].cards[0] → the type of every card on the way
    let node: unknown = view;
    for (const seg of m[2].matchAll(/\.([^.[\]]+)(?:\[(\d+)\])?/g)) {
        const key = seg[1];
        const value: unknown = node && typeof node === 'object' ? (node as Record<string, unknown>)[key] : undefined;
        node = seg[2] !== undefined && Array.isArray(value) ? (value[Number(seg[2])] as unknown) : value;
        if (key === 'cards' || key === 'card') {
            const type = node && typeof node === 'object' ? (node as { type?: unknown }).type : undefined;
            trail.cards.push(typeof type === 'string' ? type : '?');
        }
    }
    return trail;
}
