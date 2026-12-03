/*
 * ioBroker.objectradar
 * Finds where an object is used: scripts, VIS, Lovelace, adapter settings, aliases, rooms, scenes,
 * other objects and the files of the adapters. Read only - nothing is changed.
 */

import { maxFileKb, rescanMinutes } from './lib/config';
import * as utils from '@iobroker/adapter-core';
import { isAllowedSender } from './lib/access';
import { findPaths, lovelaceTrail } from './lib/paths';
import { redactObject, redactSecrets } from './lib/redact';
import { findUses, kindOfObject, textOfObject, type Hit, type Place, type PlaceKind } from './lib/search';

type Handler = (message: any) => Promise<unknown>;

/** Type and name of an object for the tree */
interface ObjectInfo {
    type: string;
    name?: ioBroker.StringOrTranslated;
    unit?: string;
    /** settings of adapters at the object (history, lovelace, …) */
    custom?: Record<string, unknown>;
}

/** Value search: `>20`, `<=5`, `=true` or a part of the value */
interface ValueQuery {
    op?: '>' | '<' | '>=' | '<=' | '=';
    text: string;
}

/**
 * Reads the value search
 *
 * @param input - text of the user
 */
function parseValueQuery(input: string): ValueQuery | undefined {
    const text = input.trim();
    if (!text) {
        return undefined;
    }
    const m = /^(>=|<=|>|<|=)\s*(.*)$/.exec(text);
    return m ? { op: m[1] as ValueQuery['op'], text: m[2].trim().toLowerCase() } : { text: text.toLowerCase() };
}

/**
 * Value of a state matches the value search
 *
 * @param state - state
 * @param q - value search
 */
function valueMatches(state: ioBroker.State | null | undefined, q: ValueQuery): boolean {
    if (!state || state.val === undefined) {
        return false;
    }
    const val = state.val;
    const text = (val !== null && typeof val === 'object' ? JSON.stringify(val) : String(val)).toLowerCase();
    if (!q.op) {
        return text.includes(q.text);
    }
    if (q.op === '=') {
        return text === q.text;
    }
    const a = Number(val);
    const b = Number(q.text.replace(',', '.'));
    if (typeof val === 'boolean' || val === null || !Number.isFinite(a) || !q.text || !Number.isFinite(b)) {
        return false;
    }
    return q.op === '>' ? a > b : q.op === '<' ? a < b : q.op === '>=' ? a >= b : a <= b;
}

/** File types that can contain IDs */
const TEXT_FILE = /\.(json|js|ts|html?|ya?ml|txt|xml|md|csv|cfg|conf)$/i;
/** Max depth of a folder in the files of an adapter */
const MAX_DEPTH = 6;
/** Max entries of the ID completion */
const MAX_IDS = 50;
/** Max children of a tree node */
const MAX_CHILDREN = 5000;
/** Max nodes when a whole branch is opened */
const MAX_SUBTREE = 3000;

class ObjectRadar extends utils.Adapter {
    /** Places from objects, by object ID */
    private readonly objectPlaces = new Map<string, Place>();
    /** Places from files, by `<storage>/<path>` */
    private filePlaces = new Map<string, Place>();
    /** All object IDs with type and name (completion, tree, "does it exist") */
    private readonly ids = new Map<string, ObjectInfo>();
    /** Rooms and functions with their members */
    private readonly enumMembers = new Map<string, { name?: ioBroker.StringOrTranslated; members: string[] }>();
    private scannedAt = { objects: 0, files: 0 };
    private scanning = false;
    private fileTimer?: ioBroker.Interval;
    /** all states for the value search, read again after a few seconds */
    private statesCache?: { at: number; states: Record<string, ioBroker.State | null | undefined> };

    public constructor(options: Partial<utils.AdapterOptions> = {}) {
        super({ ...options, name: 'objectradar' });
        this.on('ready', this.onReady.bind(this));
        this.on('objectChange', this.onObjectChange.bind(this));
        this.on('message', this.onMessage.bind(this));
        this.on('unload', this.onUnload.bind(this));
    }

    private async onReady(): Promise<void> {
        const cfg = this.config as unknown as { scanFiles?: boolean; fileRescanMinutes?: number };
        const minutes = rescanMinutes(cfg.fileRescanMinutes);
        this.log.info(
            `Start: files ${cfg.scanFiles !== false ? `on (${minutes > 0 ? `every ${minutes} min` : 'only on start and by hand'})` : 'off'}`,
        );
        await this.subscribeForeignObjectsAsync('*');
        await this.scanObjects();
        if (cfg.scanFiles !== false) {
            await this.scanFiles();
            if (minutes > 0) {
                this.fileTimer = this.setInterval(
                    () => void this.scanFiles().catch(e => this.log.error(`Reading the files failed: ${String(e)}`)),
                    minutes * 60_000,
                );
            }
        }
        this.log.info('Ready');
    }

    private onUnload(callback: () => void): void {
        if (this.fileTimer) {
            this.clearInterval(this.fileTimer);
        }
        callback();
    }

    /**
     * Name of an object for the list
     *
     * @param obj - object
     */
    private static nameOf(obj: ioBroker.Object): string | undefined {
        const n = (obj.common as { name?: unknown } | undefined)?.name;
        if (typeof n === 'string') {
            return n;
        }
        return n && typeof n === 'object'
            ? ((n as Record<string, string>).de ?? (n as Record<string, string>).en)
            : undefined;
    }

    /**
     * Keeps the place of an object up to date
     *
     * @param id - object ID
     * @param obj - object, null if deleted
     */
    private updateObject(id: string, obj: ioBroker.Object | null | undefined): void {
        if (!obj) {
            this.ids.delete(id);
            this.objectPlaces.delete(id);
            this.enumMembers.delete(id);
            return;
        }
        if (obj.type === 'enum') {
            const members = (obj.common as { members?: unknown }).members;
            this.enumMembers.set(id, {
                name: (obj.common as { name?: ioBroker.StringOrTranslated }).name,
                members: Array.isArray(members) ? members.map(String) : [],
            });
        }
        const common = obj.common as
            { name?: ioBroker.StringOrTranslated; unit?: string; custom?: Record<string, unknown> } | undefined;
        const custom = common?.custom && Object.keys(common.custom).length ? common.custom : undefined;
        this.ids.set(id, { type: obj.type, name: common?.name, unit: common?.unit, custom });
        const kind = kindOfObject(id, obj.type);
        // own settings are no use of an ID
        if (!kind || id === `system.adapter.${this.namespace}`) {
            this.objectPlaces.delete(id);
            return;
        }
        this.objectPlaces.set(id, { kind, location: id, name: ObjectRadar.nameOf(obj), text: textOfObject(obj) });
    }

    private onObjectChange(id: string, obj: ioBroker.Object | null | undefined): void {
        this.updateObject(id, obj);
    }

    /** Reads all objects */
    private async scanObjects(): Promise<void> {
        const started = Date.now();
        // getForeignObjects('*') only returns states - the object list has all types
        const all = await this.getObjectListAsync({ include_docs: true });
        this.ids.clear();
        this.objectPlaces.clear();
        this.enumMembers.clear();
        for (const row of all.rows) {
            // _design/… are the views of the objects database, no objects of the user
            if (!row.id.startsWith('_design/')) {
                this.updateObject(row.id, row.doc);
            }
        }
        this.scannedAt.objects = Date.now();
        this.log.info(
            `Objects read: ${this.ids.size} objects, ${this.objectPlaces.size} searchable (${Date.now() - started} ms)`,
        );
    }

    /** Reads the text files of all adapter storages (VIS projects, lovelace, …) */
    private async scanFiles(): Promise<void> {
        if (this.scanning) {
            return;
        }
        this.scanning = true;
        const started = Date.now();
        const maxBytes = maxFileKb((this.config as unknown as { maxFileKb?: number }).maxFileKb) * 1024;
        const places = new Map<string, Place>();
        let skipped = 0;
        try {
            const metas = await this.getForeignObjectsAsync('*', 'meta');
            for (const storage of Object.keys(metas)) {
                // the admin and the web servers only hold their own UI
                if (storage === this.namespace || /^(admin|web|objectradar)(\.|$)/.test(storage)) {
                    continue;
                }
                const walk = async (dir: string, depth: number): Promise<void> => {
                    let entries: { file: string; isDir: boolean; stats?: { size?: number } }[];
                    try {
                        entries = await this.readDirAsync(storage, dir);
                    } catch {
                        return;
                    }
                    for (const e of entries) {
                        const path = dir ? `${dir}/${e.file}` : e.file;
                        if (e.isDir) {
                            if (depth < MAX_DEPTH && e.file !== 'node_modules') {
                                await walk(path, depth + 1);
                            }
                            continue;
                        }
                        if (!TEXT_FILE.test(e.file)) {
                            continue;
                        }
                        if ((e.stats?.size ?? 0) > maxBytes) {
                            skipped++;
                            continue;
                        }
                        try {
                            const res = await this.readFileAsync(storage, path);
                            const kind: PlaceKind = /^vis(-2)?\./.test(storage)
                                ? 'vis'
                                : /^lovelace\./.test(storage)
                                  ? 'lovelace'
                                  : 'file';
                            const location = `${storage}/${path}`;
                            places.set(location, { kind, location, text: res.file.toString() });
                        } catch {
                            // not readable
                        }
                    }
                };
                await walk('', 0);
            }
            this.filePlaces = places;
            this.scannedAt.files = Date.now();
            this.log.info(
                `Files read: ${places.size}${skipped ? `, ${skipped} skipped as too large` : ''} (${Date.now() - started} ms)`,
            );
        } finally {
            this.scanning = false;
        }
    }

    /**
     * Settings of adapters at the object itself (history, lovelace, …) - and where the
     * Lovelace entity of the object is used
     *
     * @param id - object ID
     * @param places - all places
     */
    private customHits(id: string, places: Place[]): Hit[] {
        const hits: Hit[] = [];
        for (const [instance, cfg] of Object.entries(this.ids.get(id)?.custom ?? {})) {
            if (!cfg || typeof cfg !== 'object' || (cfg as { enabled?: unknown }).enabled === false) {
                continue;
            }
            const safe = redactSecrets(cfg as Record<string, unknown>);
            const lines = JSON.stringify(safe, null, 1).split('\n').slice(1, -1);
            const adapterName = this.ids.get(`system.adapter.${instance}`)?.name;
            hits.push({
                kind: 'custom',
                location: instance,
                name: typeof adapterName === 'string' ? adapterName : (adapterName?.en ?? undefined),
                count: 1,
                snippets: lines.slice(0, 4).map((text, i) => ({ line: i + 1, text: text.trim() })),
                settings: safe,
            });
            // Lovelace: the cards name the entity, not the ID
            const { entity, name } = cfg as { entity?: unknown; name?: unknown };
            if (/^lovelace\.\d+$/.test(instance) && typeof entity === 'string' && typeof name === 'string' && name) {
                const entityId = `${entity}.${name}`;
                const own = places.filter(
                    p => p.location.startsWith(`${instance}.`) || p.location.startsWith(`${instance}/`),
                );
                findUses(entityId, own).forEach(h => hits.push({ ...h, via: entityId }));
            }
        }
        return hits;
    }

    /**
     * Name, type, value, rooms and functions of the searched object
     *
     * @param id - object ID
     */
    private async objectSummary(id: string): Promise<unknown> {
        const info = this.ids.get(id);
        if (!info) {
            return undefined;
        }
        const enums: { id: string; name?: ioBroker.StringOrTranslated }[] = [];
        for (const [enumId, e] of this.enumMembers) {
            // a room often holds the device or channel, not the state itself
            if (e.members.some(m => m === id || id.startsWith(`${m}.`))) {
                enums.push({ id: enumId, name: e.name });
            }
        }
        let state: ioBroker.State | null | undefined;
        if (info.type === 'state') {
            try {
                state = await this.getForeignStateAsync(id);
            } catch {
                // no value
            }
        }
        return {
            type: info.type,
            name: info.name,
            unit: info.unit,
            val: state ? state.val : undefined,
            ack: state?.ack,
            ts: state?.ts,
            enums,
        };
    }

    /**
     * Filter and value search of the tree
     *
     * @param msg - message of the tab
     * @param msg.filter - part of the ID or name
     * @param msg.value - value search
     */
    private async treeMatcher(msg: { filter?: string; value?: string }): Promise<{
        filter: string;
        value?: ValueQuery;
        match: (id: string, info: ObjectInfo | undefined) => boolean;
    }> {
        const filter = String(msg?.filter ?? '')
            .trim()
            .toLowerCase();
        const value = parseValueQuery(String(msg?.value ?? ''));
        const states = value ? await this.allStates() : {};
        const match = (id: string, info: ObjectInfo | undefined): boolean =>
            !!info &&
            (!filter || this.matches(id, info, filter)) &&
            (!value || (info.type === 'state' && valueMatches(states[id], value)));
        return { filter, value, match };
    }

    /** All states for the value search - read again after 10 s */
    private async allStates(): Promise<Record<string, ioBroker.State | null | undefined>> {
        if (!this.statesCache || Date.now() - this.statesCache.at > 10_000) {
            this.statesCache = { at: Date.now(), states: await this.getForeignStatesAsync('*') };
        }
        return this.statesCache.states;
    }

    /**
     * Object matches the filter of the tree (ID or name)
     *
     * @param id - object ID
     * @param info - type and name
     * @param filter - lower case text
     */
    private matches(id: string, info: ObjectInfo, filter: string): boolean {
        if (id.toLowerCase().includes(filter)) {
            return true;
        }
        const name = info.name;
        const names = typeof name === 'string' ? [name] : name ? Object.values(name) : [];
        return names.some(n => typeof n === 'string' && n.toLowerCase().includes(filter));
    }

    /**
     * Nodes of the tree with type, name and current value
     *
     * @param ids - object IDs
     * @param extra - number of objects below and if there are any
     * @param match - the object itself matches filter and value search
     */
    private async describe(
        ids: string[],
        extra: { count: number; hasChildren: boolean }[],
        match: (id: string) => boolean,
    ): Promise<unknown[]> {
        const stateIds = ids.filter(id => this.ids.get(id)?.type === 'state');
        let states: Record<string, ioBroker.State | null | undefined> = {};
        if (stateIds.length) {
            try {
                states = await this.getForeignStatesAsync(stateIds);
            } catch {
                // no values
            }
        }
        return ids.map((id, i) => {
            const info = this.ids.get(id);
            const state = states[id];
            // adapters with settings at the object (history, lovelace, …)
            const customs = Object.entries(info?.custom ?? {})
                .filter(([, v]) => v && typeof v === 'object')
                .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
                .map(([key, v]) => ({ key, enabled: (v as { enabled?: unknown }).enabled !== false }));
            return {
                id,
                customs: customs.length ? customs : undefined,
                label: id.slice(id.lastIndexOf('.') + 1),
                ...extra[i],
                type: info?.type,
                name: info?.name,
                unit: info?.unit,
                match: match(id),
                val: state ? state.val : undefined,
                ack: state?.ack,
                ts: state?.ts,
            };
        });
    }

    private readonly handlers: Record<string, Handler> = {
        // where is the ID used

        search: async (msg: { id?: string; possible?: boolean }) => {
            const id = String(msg?.id ?? '').trim();
            if (!id || id.includes('*')) {
                throw new Error('Invalid ID');
            }
            const places = [...this.objectPlaces.values(), ...this.filePlaces.values()];
            const hits = [...this.customHits(id, places), ...findUses(id, places, { possible: !!msg?.possible })];
            // uses inside objects: path instead of a line of JSON
            for (const hit of hits) {
                if (
                    hit.kind === 'custom' ||
                    hit.kind === 'script' ||
                    hit.possible ||
                    !this.objectPlaces.has(hit.location)
                ) {
                    continue;
                }
                try {
                    const found = await this.getForeignObjectAsync(hit.location);
                    // secrets are not shown next to the ID either
                    const obj = found && redactObject(found);
                    if (obj) {
                        const paths = findPaths({ common: obj.common, native: obj.native }, hit.via ?? id);
                        if (hit.kind === 'lovelace') {
                            // page and cards of the dashboard
                            paths.forEach(p => {
                                const trail = lovelaceTrail(obj.native, p.path);
                                if (trail) {
                                    (p as { lovelace?: unknown }).lovelace = trail;
                                }
                            });
                        }
                        if (paths.length) {
                            hit.paths = paths;
                        }
                    }
                } catch {
                    // keep the snippets
                }
            }
            return { id, exists: this.ids.has(id), object: await this.objectSummary(id), hits };
        },
        // completion of IDs
        // eslint-disable-next-line @typescript-eslint/require-await -- handlers return promises
        ids: async (msg: { q?: string }) => {
            const q = String(msg?.q ?? '').toLowerCase();
            const list: string[] = [];
            if (q.length < 2) {
                return list;
            }
            for (const id of this.ids.keys()) {
                if (id.toLowerCase().includes(q)) {
                    list.push(id);
                    if (list.length >= MAX_IDS * 4) {
                        break;
                    }
                }
            }
            return list
                .sort(
                    (a, b) =>
                        Number(!a.toLowerCase().startsWith(q)) - Number(!b.toLowerCase().startsWith(q)) ||
                        a.localeCompare(b),
                )
                .slice(0, MAX_IDS);
        },
        // direct children of a path for the object tree, optionally only those with matching objects
        children: async (msg: { parent?: string; filter?: string; value?: string }) => {
            const parent = String(msg?.parent ?? '');
            const prefix = parent ? `${parent}.` : '';
            const { filter, value, match } = await this.treeMatcher(msg);
            const found = new Map<string, { count: number; hasChildren: boolean }>();
            for (const [id, info] of this.ids) {
                if (!id.startsWith(prefix) || ((filter || value) && !match(id, info))) {
                    continue;
                }
                const rest = id.slice(prefix.length);
                const dot = rest.indexOf('.');
                const segment = dot < 0 ? rest : rest.slice(0, dot);
                if (!segment) {
                    continue;
                }
                const entry = found.get(segment) ?? { count: 0, hasChildren: false };
                if (dot >= 0) {
                    entry.count++;
                    entry.hasChildren = true;
                }
                found.set(segment, entry);
            }
            const list = [...found.entries()]
                .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
                .slice(0, MAX_CHILDREN);
            return this.describe(
                list.map(([segment]) => prefix + segment),
                list.map(([, e]) => e),
                filter || value ? id => match(id, this.ids.get(id)) : () => true,
            );
        },
        // a whole branch at once (open all): children of every node below the parent
        subtree: async (msg: { parent?: string; filter?: string; value?: string }) => {
            const parent = String(msg?.parent ?? '');
            const prefix = parent ? `${parent}.` : '';
            const { filter, value, match } = await this.treeMatcher(msg);
            // parent path -> segment -> count below, has children
            const levels = new Map<string, Map<string, { count: number; hasChildren: boolean }>>();
            let nodes = 0;
            for (const [id, info] of this.ids) {
                if (!id.startsWith(prefix) || ((filter || value) && !match(id, info))) {
                    continue;
                }
                const parts = id.slice(prefix.length).split('.');
                let path = parent;
                for (let i = 0; i < parts.length; i++) {
                    if (!parts[i]) {
                        break;
                    }
                    let level = levels.get(path);
                    if (!level) {
                        level = new Map();
                        levels.set(path, level);
                    }
                    let entry = level.get(parts[i]);
                    if (!entry) {
                        entry = { count: 0, hasChildren: false };
                        level.set(parts[i], entry);
                        if (++nodes > MAX_SUBTREE) {
                            return { tooMany: true, max: MAX_SUBTREE };
                        }
                    }
                    if (i < parts.length - 1) {
                        entry.count++;
                        entry.hasChildren = true;
                    }
                    path = path ? `${path}.${parts[i]}` : parts[i];
                }
            }
            const result: Record<string, unknown[]> = {};
            for (const [path, level] of levels) {
                const list = [...level.entries()].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
                const pre = path ? `${path}.` : '';
                result[path] = await this.describe(
                    list.map(([segment]) => pre + segment),
                    list.map(([, e]) => e),
                    filter || value ? id => match(id, this.ids.get(id)) : () => true,
                );
            }
            return { levels: result };
        },
        // adapter instances with icon, enabled and alive - for the icons in the tree
        instances: async () => {
            const view = await this.getObjectViewAsync('system', 'instance', {
                startkey: 'system.adapter.',
                endkey: 'system.adapter.\u9999',
            });
            const ids = view.rows.map(r => r.id);
            let alive: Record<string, ioBroker.State | null | undefined> = {};
            try {
                alive = await this.getForeignStatesAsync(ids.map(id => `${id}.alive`));
            } catch {
                // without alive
            }
            const result: Record<
                string,
                {
                    adapter: string;
                    icon?: string;
                    title?: string;
                    enabled: boolean;
                    alive: boolean;
                    port?: number;
                    secure?: boolean;
                }
            > = {};
            for (const row of view.rows) {
                const native = (row.value?.native ?? {}) as { port?: unknown; secure?: unknown };
                const common = (row.value?.common ?? {}) as {
                    icon?: string;
                    title?: string;
                    titleLang?: Record<string, string>;
                    enabled?: boolean;
                };
                const key = row.id.replace(/^system\.adapter\./, '');
                result[key] = {
                    adapter: key.split('.')[0],
                    icon: common.icon,
                    title: common.titleLang?.de ?? common.titleLang?.en ?? common.title,
                    enabled: !!common.enabled,
                    alive: !!alive[`${row.id}.alive`]?.val,
                    // web servers like lovelace: where they can be opened
                    port:
                        typeof native.port === 'number' || typeof native.port === 'string'
                            ? Number(native.port)
                            : undefined,
                    secure: native.secure === true,
                };
            }
            return result;
        },
        // single nodes (favorites)
        nodes: async (msg: { ids?: string[] }) => {
            const ids = (Array.isArray(msg?.ids) ? msg.ids : []).map(String).slice(0, 200);
            return this.describe(
                ids,
                ids.map(id => {
                    let count = 0;
                    for (const other of this.ids.keys()) {
                        if (other.startsWith(`${id}.`)) {
                            count++;
                        }
                    }
                    return { count, hasChildren: count > 0 };
                }),
                () => true,
            );
        },
        // eslint-disable-next-line @typescript-eslint/require-await -- handlers return promises
        status: async () => ({
            objects: this.ids.size,
            places: this.objectPlaces.size,
            files: this.filePlaces.size,
            scannedAt: this.scannedAt,
            scanning: this.scanning,
        }),
        rescan: async () => {
            await this.scanObjects();
            if ((this.config as unknown as { scanFiles?: boolean }).scanFiles !== false) {
                await this.scanFiles();
            }
            return this.handlers.status({});
        },
    };

    private onMessage(obj: ioBroker.Message): void {
        if (typeof obj !== 'object' || !obj.callback) {
            return;
        }
        const reply = (answer: unknown): void => this.sendTo(obj.from, obj.command, answer, obj.callback);
        if (!isAllowedSender(obj.from)) {
            reply({ ok: false, error: { code: 'FORBIDDEN', message: 'Only the admin may ask' } });
            return;
        }
        const handler = this.handlers[obj.command];
        if (!handler) {
            reply({ ok: false, error: { code: 'UNKNOWN_COMMAND', message: obj.command } });
            return;
        }
        handler(obj.message)
            .then(data => reply({ ok: true, data }))
            .catch((e: Error) => reply({ ok: false, error: { code: 'FAILED', message: e.message } }));
    }
}

if (require.main !== module) {
    module.exports = (options: Partial<utils.AdapterOptions> | undefined) => new ObjectRadar(options);
} else {
    (() => new ObjectRadar())();
}
