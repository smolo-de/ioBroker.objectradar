/*
 * ioBroker.objectradar
 * Finds where an object is used: scripts, VIS, Lovelace, adapter settings, aliases, rooms, scenes,
 * other objects and the files of the adapters. Read only - nothing is changed.
 */

import { keepMinutes, MAX_FILE_KB, maxFileKb, maxPlaces, maxTotalMb } from './lib/config';
import { excludedBy, parseExclude, withPattern } from './lib/exclude';
import { COMMANDS, HELP } from './lib/help';
import { readFiles, userStorages, type FileGaps } from './lib/files';
import { mapLimit } from './lib/limit';
import { countBy, duration, filesLog, listLines, objectsLog } from './lib/summary';
import * as utils from '@iobroker/adapter-core';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { ADMIN_GROUP, isAllowedSender, isCommand, userRefusal } from './lib/access';
import { findPaths, lovelaceTrail } from './lib/paths';
import { redactObject, redactSecrets } from './lib/redact';
import { FIXED_ROOTS, idRanges, MAX_ID, ObjectIndex, readInRanges, type ObjectInfo } from './lib/objects';
import { findUses, type Hit, type Place } from './lib/search';

type Handler = (message: any) => Promise<unknown>;

/** Reading was cancelled in the tab */
class CancelledError extends Error {
    public constructor() {
        super('Reading cancelled');
    }
}

/** How far the reading is - for the progress in the tab */
interface Progress {
    phase: 'objects' | 'files';
    startedAt: number;
    /** storage of the adapter whose files are read now, e.g. vis-2.0 */
    storage?: string;
    /** number of the storage, from 1 */
    storageIndex: number;
    storageCount: number;
    filesRead: number;
    skipped: number;
}

/** The tab asks for data that has not been read (yet or any more) */
class NotLoadedError extends Error {
    public readonly code = 'NOT_LOADED';
    public constructor() {
        super('Nothing read yet - start reading in the tab');
    }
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

/**
 * Runs the garbage collection of V8 at once. Node only offers it with --expose-gc; the flag can be set
 * at runtime, and a new context then has gc (a start parameter does not go with compact mode).
 *
 * Why: after dropping, the read data (often hundreds of MB) would otherwise stay in the heap until V8
 * collects on its own, sometimes many minutes later. Only the built-in gc of V8 runs - no outside code.
 * Node calls changing flags after the start undefined behaviour: if it fails, the error is caught and
 * the memory is simply freed by the next normal collection. Never used in compact mode (shared process).
 *
 * @returns false if it is not possible
 */
function collectGarbage(): boolean {
    try {
        let gc = (globalThis as { gc?: () => void }).gc;
        if (!gc) {
            setFlagsFromString('--expose-gc');
            gc = runInNewContext('gc') as () => void;
        }
        gc();
        return true;
    } catch {
        return false;
    }
}

/** Objects of hits read at the same time */
const HIT_OBJECTS_AT_ONCE = 8;
/** Max entries of the ID completion */
const MAX_IDS = 50;
/** Max children of a tree node */
const MAX_CHILDREN = 5000;
/** Max levels of the tree in one request */
const MAX_LEVELS = 300;
/** Max nodes when a whole branch is opened */
const MAX_SUBTREE = 3000;

class ObjectRadar extends utils.Adapter {
    /** Objects in memory: IDs, places and rooms/functions */
    private index = new ObjectIndex('');
    /** changes of objects while they are read - applied to the new index when it is done */
    private pendingChanges?: Map<string, ioBroker.Object | null | undefined>;
    /** Places from files, by `<storage>/<path>` */
    private filePlaces = new Map<string, Place>();
    /** what the last reading of the files could not read */
    private fileGaps?: FileGaps;
    private scannedAt = { objects: 0, files: 0 };
    private scanning = false;
    /** objects (and files) are in memory */
    private loaded = false;
    /** reading runs in the background - the tab asks for the progress */
    private loading?: Promise<void>;
    private progress?: Progress;
    /** "Cancel" in the tab: stops at the next file */
    private cancelRequested = false;
    /** why the last reading failed - shown in the tab */
    private lastError?: string;
    /** drops the data the set time after reading (or after a click on the countdown) */
    private dropTimer?: ioBroker.Timeout;
    /** when the data is dropped - for the countdown in the tab */
    private dropAt?: number;
    /** all states for the value search, read again after a few seconds */
    private statesCache?: { at: number; states: Record<string, ioBroker.State | null | undefined> };
    /** members of the administrator group, read again after a few seconds */
    private adminCache?: { at: number; members: string[] };
    /** the admin did not name the user of a message - warned once */
    private warnedNoUser = false;
    /** users that were refused - warned once each (the tab asks every few seconds) */
    private readonly refused = new Set<string>();

    /** runs in compact mode: the process is shared with other adapters */
    private readonly compact: boolean;

    public constructor(options: Partial<utils.AdapterOptions> = {}) {
        super({ ...options, name: 'objectradar' });
        // js-controller starts an adapter in compact mode through the export below, with compact: true
        this.compact = !!options.compact;
        this.on('ready', this.onReady.bind(this));
        this.on('objectChange', this.onObjectChange.bind(this));
        this.on('message', this.onMessage.bind(this));
        this.on('unload', this.onUnload.bind(this));
    }

    /** Lines shown per hit (setting) */
    private get maxPlaces(): number {
        return maxPlaces((this.config as unknown as { maxPlaces?: unknown }).maxPlaces);
    }

    private get settings(): { scanFiles: boolean; keepMinutes: number } {
        const cfg = this.config as unknown as { scanFiles?: boolean; keepMinutes?: unknown };
        return { scanFiles: cfg.scanFiles !== false, keepMinutes: keepMinutes(cfg.keepMinutes) };
    }

    private onReady(): void {
        const { scanFiles, keepMinutes } = this.settings;
        this.log.info(
            `Ready - reading starts in the tab (files ${scanFiles ? 'on' : 'off'}, dropped ${keepMinutes > 0 ? `${keepMinutes} min after reading` : 'never'})`,
        );
    }

    private onUnload(callback: () => void): void {
        if (this.dropTimer) {
            this.clearTimeout(this.dropTimer);
        }
        // a reading in progress stops at the next file instead of running on after the stop
        if (this.loading) {
            this.cancelRequested = true;
        }
        callback();
    }

    /**
     * Starts reading objects and files in the background; the objects are kept up to date until they
     * are dropped. Does nothing while a reading runs.
     *
     * @param again - read again even if the data is there
     */
    private startLoad(again: boolean): void {
        if (this.loading || (this.loaded && !again)) {
            return;
        }
        this.cancelRequested = false;
        this.lastError = undefined;
        this.progress = {
            phase: 'objects',
            startedAt: Date.now(),
            storageIndex: 0,
            storageCount: 0,
            filesRead: 0,
            skipped: 0,
        };
        const { scanFiles, keepMinutes } = this.settings;
        this.log.info(
            `${this.loaded ? 'Reading again' : 'Reading started'}: objects${scanFiles ? ' and files of the adapters' : ' (files off)'}`,
        );
        this.loading = (async () => {
            try {
                if (!this.loaded) {
                    // before reading, so no change between reading and subscribing is lost
                    await this.subscribeForeignObjectsAsync('*');
                }
                await this.scanObjects();
                this.checkCancel();
                if (this.settings.scanFiles) {
                    await this.scanFiles();
                }
                this.loaded = true;
                this.startDropTimer();
                this.log.info(
                    `Reading done in ${duration(Date.now() - (this.progress?.startedAt ?? Date.now()))}: ${this.index.ids.size} objects, ${this.index.places.size} searchable, ${this.filePlaces.size} files - ${keepMinutes > 0 ? `dropped in ${keepMinutes} min` : 'kept until the instance stops'}`,
                );
            } catch (e) {
                if (e instanceof CancelledError) {
                    this.log.info('Reading cancelled by hand - data dropped');
                } else {
                    this.lastError = e instanceof Error ? e.message : String(e);
                    this.log.error(`Reading failed: ${this.lastError}`);
                }
                await this.drop(e instanceof CancelledError ? 'cancelled' : 'reading failed');
            }
        })().finally(() => {
            this.loading = undefined;
            this.progress = undefined;
            this.cancelRequested = false;
        });
    }

    /** Stops the reading when "Cancel" was clicked */
    private checkCancel(): void {
        if (this.cancelRequested) {
            throw new CancelledError();
        }
    }

    /**
     * Frees the memory: objects, files, values, subscription
     *
     * @param reason - for the log
     */
    private async drop(reason: string): Promise<void> {
        if (this.dropTimer) {
            this.clearTimeout(this.dropTimer);
            this.dropTimer = undefined;
        }
        this.dropAt = undefined;
        const was = this.loaded;
        this.loaded = false;
        this.index = new ObjectIndex('');
        this.filePlaces = new Map();
        this.fileGaps = undefined;
        this.statesCache = undefined;
        this.scannedAt = { objects: 0, files: 0 };
        try {
            await this.unsubscribeForeignObjectsAsync('*');
        } catch {
            // not subscribed
        }
        // without this the memory is only freed whenever V8 likes - often minutes later. Not in compact
        // mode: the process is shared, a forced collection would stop all adapters of the group
        const freed = !this.compact && collectGarbage();
        if (was) {
            const heap = Math.round(process.memoryUsage().heapUsed / 1048576);
            this.log.info(
                this.compact
                    ? `Data dropped (${reason}) - freed by the next garbage collection (compact mode)`
                    : `Data dropped (${reason}) - heap now ${heap} MB${freed ? '' : ' (freed by the next garbage collection)'}`,
            );
        }
    }

    /**
     * Starts the time until the data is dropped - after reading and with a click on the countdown only;
     * searching and the tree do not extend it (coming back to the tab must not reset it)
     */
    private startDropTimer(): void {
        const minutes = this.settings.keepMinutes;
        if (this.dropTimer) {
            this.clearTimeout(this.dropTimer);
            this.dropTimer = undefined;
        }
        this.dropAt = undefined;
        if (minutes > 0) {
            this.dropAt = Date.now() + minutes * 60_000;
            this.dropTimer = this.setTimeout(() => {
                this.dropTimer = undefined;
                this.dropAt = undefined;
                if (!this.loading) {
                    void this.drop(`${minutes} min after reading`);
                }
            }, minutes * 60_000);
        }
    }

    /** Data is there - else the tab has to start reading */
    private need(): void {
        if (!this.loaded) {
            throw new NotLoadedError();
        }
    }

    private onObjectChange(id: string, obj: ioBroker.Object | null | undefined): void {
        // events after dropping are of no use
        if (this.loaded || this.loading) {
            this.index.update(id, obj);
            // objects are being read into a new index - it gets the change when it is done
            this.pendingChanges?.set(id, obj);
        }
    }

    /**
     * Reads all objects in blocks of ID ranges into a new index; the old one stays in use until the new
     * one is done (searching while reading again), changes meanwhile are applied to both
     */
    private async scanObjects(): Promise<void> {
        const started = Date.now();
        if (this.progress) {
            this.progress.phase = 'objects';
        }
        // the adapters decide where a block ends: one block per adapter, ranges in between included
        const instances = await this.getObjectViewAsync('system', 'instance', {
            startkey: 'system.adapter.',
            endkey: `system.adapter.${MAX_ID}`,
        });
        const adapters = instances.rows.map(r => r.id.replace(/^system\.adapter\./, '').split('.')[0]);
        const ranges = idRanges([...FIXED_ROOTS, ...adapters]);
        const index = new ObjectIndex(`system.adapter.${this.namespace}`);
        this.pendingChanges = new Map();
        try {
            // getForeignObjects('*') only returns states - the object list has all types
            await readInRanges(
                ranges,
                async (startkey, endkey) =>
                    (await this.getObjectListAsync({ startkey, endkey, include_docs: true })).rows,
                (id, obj) => index.update(id, obj),
                () => this.checkCancel(),
            );
            for (const [id, obj] of this.pendingChanges) {
                index.update(id, obj);
            }
            this.index = index;
        } finally {
            this.pendingChanges = undefined;
        }
        this.scannedAt.objects = Date.now();
        const types = countBy([...index.ids.values()].map(info => info.type));
        const kinds = countBy([...index.places.values()].map(place => place.kind));
        // one line per fact - a single long line is hard to read in the log
        for (const line of objectsLog(Date.now() - started, ranges.length, types, kinds)) {
            this.log.info(line);
        }
    }

    /** Reads the text files of all adapter storages (VIS projects, lovelace, …) */
    private async scanFiles(): Promise<void> {
        if (this.scanning) {
            return;
        }
        this.scanning = true;
        const started = Date.now();
        const cfg = this.config as unknown as { maxFileKb?: unknown; maxTotalMb?: unknown; excludeFiles?: unknown };
        const exclude = parseExclude(cfg.excludeFiles);
        // the old files go first - else old and new are in memory at the same time
        this.filePlaces = new Map();
        this.fileGaps = undefined;
        try {
            const metas = await this.getForeignObjectsAsync('*', 'meta');
            const storages = userStorages(Object.keys(metas), this.namespace);
            const toRead = storages.filter(s => !excludedBy(exclude, s));
            const progress = this.progress;
            if (progress) {
                progress.phase = 'files';
                progress.storageCount = storages.length;
            }
            const left = storages.length - toRead.length;
            this.log.info(
                `Reading the files of ${toRead.length} storages${left ? ` (${left} left out by setting)` : ''}`,
            );
            for (const line of listLines('storages', toRead)) {
                this.log.info(line);
            }
            const { places, gaps, bytes, perStorage } = await readFiles(storages, {
                readDir: (storage, dir) => this.readDirAsync(storage, dir),
                readFile: (storage, path) => this.readFileAsync(storage, path),
                maxFileBytes: maxFileKb(cfg.maxFileKb) * 1024,
                maxTotalBytes: maxTotalMb(cfg.maxTotalMb) * 1024 * 1024,
                exclude,
                checkCancel: () => this.checkCancel(),
                onStorage: (storage, index) => {
                    if (progress) {
                        progress.storage = storage;
                        progress.storageIndex = index;
                    }
                },
                onProgress: (filesRead, g) => {
                    if (progress) {
                        progress.filesRead = filesRead;
                        progress.skipped = g.tooLarge;
                    }
                },
            });
            this.filePlaces = places;
            this.fileGaps = gaps;
            this.scannedAt.files = Date.now();
            const { info, warn } = filesLog({
                ms: Date.now() - started,
                files: places.size,
                bytes,
                perStorage,
                gaps,
                maxFileKb: maxFileKb(cfg.maxFileKb),
                maxFileKbLimit: MAX_FILE_KB,
                maxTotalMb: maxTotalMb(cfg.maxTotalMb),
            });
            for (const line of info) {
                this.log.info(line);
            }
            for (const line of warn) {
                this.log.warn(line);
            }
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
        for (const [instance, cfg] of Object.entries(this.index.ids.get(id)?.custom ?? {})) {
            if (!cfg || typeof cfg !== 'object' || (cfg as { enabled?: unknown }).enabled === false) {
                continue;
            }
            const safe = redactSecrets(cfg as Record<string, unknown>);
            const lines = JSON.stringify(safe, null, 1).split('\n').slice(1, -1);
            const adapterName = this.index.ids.get(`system.adapter.${instance}`)?.name;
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
                findUses(entityId, own, { maxPlaces: this.maxPlaces }).forEach(h => hits.push({ ...h, via: entityId }));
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
        const info = this.index.ids.get(id);
        if (!info) {
            return undefined;
        }
        const enums: { id: string; name?: ioBroker.StringOrTranslated }[] = [];
        for (const [enumId, e] of this.index.enums) {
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
        const stateIds = ids.filter(id => this.index.ids.get(id)?.type === 'state');
        let states: Record<string, ioBroker.State | null | undefined> = {};
        if (stateIds.length) {
            try {
                states = await this.getForeignStatesAsync(stateIds);
            } catch {
                // no values
            }
        }
        return ids.map((id, i) => {
            const info = this.index.ids.get(id);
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
            this.need();
            const places = [...this.index.places.values(), ...this.filePlaces.values()];
            const hits = [
                ...this.customHits(id, places),
                ...findUses(id, places, { possible: !!msg?.possible, maxPlaces: this.maxPlaces }),
            ];
            // uses inside objects: path instead of a line of JSON
            const inObjects = hits.filter(
                hit =>
                    hit.kind !== 'custom' &&
                    hit.kind !== 'script' &&
                    !hit.possible &&
                    this.index.places.has(hit.location),
            );
            // the objects of the hits are read at the same time - a few at once, not one after the other
            await mapLimit(inObjects, HIT_OBJECTS_AT_ONCE, async hit => {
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
                            hit.paths = paths.slice(0, this.maxPlaces);
                            if (paths.length > this.maxPlaces) {
                                hit.morePaths = paths.length - this.maxPlaces;
                            }
                        }
                    }
                } catch {
                    // keep the snippets
                }
            });
            return {
                id,
                exists: this.index.ids.has(id),
                object: await this.objectSummary(id),
                hits,
                // files are being read again - they are missing until it is done
                reading: !!this.loading,
                fileGaps: this.fileGaps,
            };
        },
        // completion of IDs
        // eslint-disable-next-line @typescript-eslint/require-await -- handlers return promises
        ids: async (msg: { q?: string }) => {
            this.need();
            const q = String(msg?.q ?? '').toLowerCase();
            const list: string[] = [];
            if (q.length < 2) {
                return list;
            }
            for (const id of this.index.ids.keys()) {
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
            this.need();
            const parent = String(msg?.parent ?? '');
            const prefix = parent ? `${parent}.` : '';
            const { filter, value, match } = await this.treeMatcher(msg);
            const found = new Map<string, { count: number; hasChildren: boolean }>();
            for (const [id, info] of this.index.ids) {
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
                filter || value ? id => match(id, this.index.ids.get(id)) : () => true,
            );
        },
        // several levels at once - the open levels when the tab comes back (one request, not one per level)
        levels: async (msg: { parents?: string[]; filter?: string; value?: string }) => {
            this.need();
            const parents = [...new Set((Array.isArray(msg?.parents) ? msg.parents : []).map(String))].slice(
                0,
                MAX_LEVELS,
            );
            const result: Record<string, unknown> = {};
            for (const parent of parents) {
                result[parent] = await this.handlers.children({ parent, filter: msg?.filter, value: msg?.value });
            }
            return result;
        },
        // a whole branch at once (open all): children of every node below the parent
        subtree: async (msg: { parent?: string; filter?: string; value?: string }) => {
            this.need();
            const parent = String(msg?.parent ?? '');
            const prefix = parent ? `${parent}.` : '';
            const { filter, value, match } = await this.treeMatcher(msg);
            // parent path -> segment -> count below, has children
            const levels = new Map<string, Map<string, { count: number; hasChildren: boolean }>>();
            let nodes = 0;
            for (const [id, info] of this.index.ids) {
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
                    filter || value ? id => match(id, this.index.ids.get(id)) : () => true,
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
            this.need();
            const ids = (Array.isArray(msg?.ids) ? msg.ids : []).map(String).slice(0, 200);
            return this.describe(
                ids,
                ids.map(id => {
                    let count = 0;
                    for (const other of this.index.ids.keys()) {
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
            objects: this.index.ids.size,
            places: this.index.places.size,
            files: this.filePlaces.size,
            fileGaps: this.fileGaps,
            scannedAt: this.scannedAt,
            scanning: this.scanning,
            loaded: this.loaded,
            loading: !!this.loading,
            // the clock of the browser can differ - so the time since the start, not the start
            progress: this.progress && {
                ...this.progress,
                elapsedMs: Date.now() - this.progress.startedAt,
                cancelling: this.cancelRequested,
            },
            lastError: this.lastError,
            keepMinutes: this.settings.keepMinutes,
            scanFiles: this.settings.scanFiles,
            // the clock of the browser can differ - so the time left, not the time
            dropInMs: this.loaded && this.dropAt ? Math.max(0, this.dropAt - Date.now()) : undefined,
        }),
        // start reading objects and files (again) - runs in the background, the tab asks "status"
        load: async (msg: { again?: boolean }) => {
            this.startLoad(!!msg?.again);
            return this.handlers.status({});
        },
        // stop the reading at the next file and drop what was read
        cancel: async () => {
            if (this.loading) {
                this.cancelRequested = true;
            }
            return this.handlers.status({});
        },
        // the tab is still used: the time until dropping starts again
        extend: async () => {
            if (this.loaded) {
                this.startDropTimer();
                this.log.info(`Data kept longer - dropped in ${this.settings.keepMinutes} min`);
            }
            return this.handlers.status({});
        },
        // free the memory now
        drop: async () => {
            if (!this.loading) {
                await this.drop('by hand');
            }
            return this.handlers.status({});
        },
        // leave a skipped file out in future: one more row in the setting - the instance restarts
        exclude: async (msg: { location?: string }) => {
            const location = String(msg?.location ?? '');
            // only what the last reading skipped - not any change of the settings
            const skipped = this.fileGaps?.skipped?.find(f => f.location === location);
            if (!skipped) {
                throw Object.assign(new Error(`${location} was not skipped by the last reading`), {
                    code: 'NOT_SKIPPED',
                });
            }
            const why = { tooLarge: 'too large', unreadable: 'could not be read', tooDeep: 'nested too deeply' };
            const cfg = this.config as unknown as { excludeFiles?: unknown };
            const result = withPattern(cfg.excludeFiles, location, `Left out in the tab: ${why[skipped.reason]}`);
            if (result.refusal) {
                throw Object.assign(
                    new Error(
                        result.refusal === 'EXISTS'
                            ? `${location} is already left out`
                            : 'The setting has the most rows already',
                    ),
                    { code: result.refusal },
                );
            }
            this.log.info(`Leaving out ${location} in future (${why[skipped.reason]}) - the instance restarts`);
            await this.updateConfig({ excludeFiles: result.rows });
            return { restarting: true };
        },
    };

    /**
     * Fails if the user of a message may not ask: only administrators may (admin 8.1.0 and
     * js-controller 7.2.5 name the user logged in to the admin)
     *
     * @param user - user of the message
     */
    private async checkUser(user: unknown): Promise<void> {
        if (!this.adminCache || Date.now() - this.adminCache.at > 30_000) {
            const group = await this.getForeignObjectAsync(ADMIN_GROUP);
            const members = (group?.common as { members?: unknown } | undefined)?.members;
            this.adminCache = { at: Date.now(), members: Array.isArray(members) ? members.map(String) : [] };
        }
        const refusal = userRefusal(user, this.adminCache.members);
        if (refusal === 'NO_USER') {
            if (!this.warnedNoUser) {
                this.warnedNoUser = true;
                this.log.warn(
                    'The admin does not name the user of a request, so their rights cannot be checked - update admin (8.1.0 or newer) and js-controller (7.2.5 or newer)',
                );
            }
            throw Object.assign(new Error('Update admin (8.1.0 or newer) and js-controller (7.2.5 or newer)'), {
                code: refusal,
            });
        }
        if (refusal === 'FORBIDDEN') {
            // the tab asks every few seconds - warned once per user
            if (!this.refused.has(String(user))) {
                this.refused.add(String(user));
                this.log.warn(`${String(user)} may not use Object Radar - only administrators may`);
            }
            throw Object.assign(new Error('Only administrators may use Object Radar'), { code: refusal });
        }
    }

    private onMessage(obj: ioBroker.Message): void {
        if (typeof obj !== 'object' || !obj.callback) {
            return;
        }
        const reply = (answer: unknown): void => this.sendTo(obj.from, obj.command, answer, obj.callback);
        // the description of the commands for AI agents and scripts - for every sender, it shows no data
        if (obj.command === 'help') {
            reply({ help: HELP, commands: COMMANDS });
            return;
        }
        if (!isAllowedSender(obj.from)) {
            reply({ ok: false, error: { code: 'FORBIDDEN', message: 'Only the admin may ask' } });
            return;
        }
        if (!isCommand(this.handlers, obj.command)) {
            reply({ ok: false, error: { code: 'UNKNOWN_COMMAND', message: String(obj.command) } });
            return;
        }
        const handler = this.handlers[obj.command];
        this.checkUser((obj as { user?: unknown }).user)
            .then(() => handler(obj.message))
            .then(data => reply({ ok: true, data }))
            .catch((e: Error & { code?: string }) =>
                reply({ ok: false, error: { code: e.code ?? 'FAILED', message: e.message } }),
            );
    }
}

if (require.main !== module) {
    module.exports = (options: Partial<utils.AdapterOptions> | undefined) => new ObjectRadar(options);
} else {
    (() => new ObjectRadar())();
}
