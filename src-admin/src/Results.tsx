import {
    Alert,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    IconButton,
    SvgIcon,
    Tooltip,
    type SvgIconProps,
} from '@mui/material';
import React from 'react';
import type { Hit, PlaceKind } from '../../src/lib/search';
import type { Connection } from './connection';
import { excludedParts, fileSize, gapParts, namedSkips, neededKb, type FileGaps, type SkippedFile } from './gaps';
import { t, translated, type TextKey } from './i18n';
import { useStored } from './persist';

/** Searched object as the adapter describes it */
export interface ObjectSummary {
    type: string;
    name?: unknown;
    unit?: string;
    val?: unknown;
    ack?: boolean;
    ts?: number;
    enums: { id: string; name?: unknown }[];
}

/** Answer of the search */
export interface Result {
    id: string;
    exists: boolean;
    object?: ObjectSummary;
    hits: Hit[];
    /** the data was being read again during the search - files are missing */
    reading?: boolean;
    /** what the last reading of the files could not read */
    fileGaps?: FileGaps;
}

/**
 * Text of the gaps of the last reading, empty if everything was read
 *
 * @param gaps - gaps of the last reading
 */
export function gapsText(gaps: FileGaps | undefined): string {
    const parts = gapParts(gaps).map(p => (p.n === undefined ? t(p.key) : t(p.key, { n: p.n.toLocaleString() })));
    return parts.length ? t('gaps', { list: parts.join(' · ') }) : '';
}

/**
 * What the setting "Leave out these files and folders" left out, empty if nothing - wanted, no gap
 *
 * @param gaps - gaps of the last reading
 */
export function excludedText(gaps: FileGaps | undefined): string {
    const parts = excludedParts(gaps).map(p => t(p.key, { n: p.n.toLocaleString() }));
    return parts.length ? t('excluded', { list: parts.join(', ') }) : '';
}

/**
 * Why a file was skipped, in words
 *
 * @param f - skipped file
 */
function skipWhy(f: SkippedFile): string {
    if (f.reason === 'tooLarge') {
        return t('gapWhyLarge', { size: f.size === undefined ? '?' : fileSize(f.size) });
    }
    return t(f.reason === 'unreadable' ? 'gapWhyUnreadable' : 'gapWhyDeep');
}

/**
 * What the reading missed: the counts, the files by name when they are few (each with "leave out in
 * future"), and the value of the setting that reads the files skipped as too large
 *
 * @param props - props
 * @param props.gaps - gaps of the last reading
 * @param props.socket - connection to the adapter
 */
function GapsNotice({ gaps, socket }: { gaps: FileGaps | undefined; socket: Connection }): React.JSX.Element {
    const named = namedSkips(gaps);
    const kb = neededKb(gaps);
    // per file: being saved, saved (the instance restarts) or why not
    const [leaving, setLeaving] = React.useState<Record<string, 'saving' | 'saved' | { error: string }>>({});
    const leaveOut = (location: string): void => {
        setLeaving(l => ({ ...l, [location]: 'saving' }));
        socket
            .send('exclude', { location })
            .then(() => setLeaving(l => ({ ...l, [location]: 'saved' })))
            .catch((e: Error & { code?: string }) => {
                const error =
                    e.code === 'EXISTS' ? t('leaveOutExists') : e.code === 'FULL' ? t('leaveOutFull') : e.message;
                setLeaving(l => ({ ...l, [location]: { error } }));
            });
    };
    const saved = Object.values(leaving).includes('saved');
    return (
        <Alert severity="warning">
            {gapsText(gaps)}
            {named.length > 0 && (
                <ul className="or-gap-list">
                    {named.map(f => {
                        const state = leaving[f.location];
                        return (
                            <li key={f.location}>
                                <code>{f.location}</code> – {skipWhy(f)}{' '}
                                {state === 'saved' ? (
                                    <span className="or-left-out">✓ {t('leftOut')}</span>
                                ) : (
                                    <Tooltip title={t('leaveOutTip')}>
                                        <span>
                                            <Button
                                                size="small"
                                                className="or-leave-out"
                                                disabled={state === 'saving' || saved}
                                                onClick={() => leaveOut(f.location)}
                                            >
                                                {t('leaveOut')}
                                            </Button>
                                        </span>
                                    </Tooltip>
                                )}
                                {typeof state === 'object' && <div className="or-leave-error">{state.error}</div>}
                            </li>
                        );
                    })}
                </ul>
            )}
            {saved && <div>{t('leftOutRestart')}</div>}
            {kb !== undefined && !saved && <div>{t('gapHintKb', { kb: kb.toLocaleString() })}</div>}
        </Alert>
    );
}

export const ICONS: Record<PlaceKind, string> = {
    custom: '🧷',
    script: '📜',
    alias: '🔗',
    enum: '🏠',
    scene: '🎬',
    vis: '🖥',
    lovelace: '🏡',
    chart: '📈',
    instance: '⚙',
    object: '🧩',
    file: '📄',
};

/** Color of a kind - chips and the bar at the left of the hits */
const COLORS: Record<PlaceKind, string> = {
    custom: '#8e7cc3',
    script: '#e0a000',
    alias: '#3399cc',
    enum: '#4caf50',
    scene: '#e91e63',
    vis: '#00acc1',
    lovelace: '#03a9f4',
    chart: '#ff7043',
    instance: '#9e9e9e',
    object: '#78909c',
    file: '#a1887f',
};

/** Order of the groups */
const ORDER: PlaceKind[] = [
    'custom',
    'alias',
    'script',
    'enum',
    'scene',
    'lovelace',
    'vis',
    'chart',
    'instance',
    'object',
    'file',
];

/** Saved old versions of scripts - the same use as the script */
const isBackup = (hit: Hit): boolean => /^javascript\.\d+\/history\//.test(hit.location);

/**
 * Link into the admin for a place
 *
 * @param hit - found place
 * @param id - searched ID
 */
function adminHash(hit: Hit, id: string): string | undefined {
    switch (hit.kind) {
        case 'custom':
            return `#tab-objects/customs/${id}`;
        case 'script':
            return `#tab-javascript/${hit.location}`;
        case 'instance':
            return `#tab-instances/config/${hit.location}`;
        case 'enum':
            return `#tab-enums/${hit.location}`;
        case 'scene':
            return `#tab-scenes/${hit.location}`;
        case 'file':
        case 'vis':
        case 'lovelace':
            return hit.location.includes('/') ? undefined : `#tab-objects/${hit.location}`;
        default:
            return `#tab-objects/${hit.location}`;
    }
}

/**
 * Opens a place in the admin around the tab
 *
 * @param hash - admin link
 */
/**
 * The script editor of the javascript adapter takes the open script from the browser storage,
 * not from the link: select the script there and open its folders, then go to the editor tab
 *
 * @param hash - admin link, `#tab-javascript/<script ID>` for a script
 * @returns the link to use
 */
function prepareScriptEditor(hash: string): string {
    const m = /^#tab-javascript\/(script\.js\..+)$/.exec(hash);
    if (!m) {
        return hash;
    }
    const id = m[1];
    const readList = (key: string): string[] => {
        try {
            const list: unknown = JSON.parse(window.localStorage.getItem(key) || '[]');
            return Array.isArray(list) ? list.map(String) : [];
        } catch {
            return [];
        }
    };
    try {
        const ls = window.localStorage;
        ls.setItem('Editor.selected', id);
        ls.setItem('SideMenu.selected', id);
        const editing = readList('Editor.editing');
        if (!editing.includes(id)) {
            ls.setItem('Editor.editing', JSON.stringify([...editing, id]));
        }
        // folders above the script: script.js, script.js.common, …
        const parts = id.split('.');
        const folders = parts.slice(2, -1).map((_, i) => parts.slice(0, i + 3).join('.'));
        const expanded = readList('SideMenu.expanded');
        ls.setItem('SideMenu.expanded', JSON.stringify([...new Set([...expanded, 'script.js', ...folders])]));
    } catch {
        // no storage: the editor opens without the script
    }
    return '#tab-javascript';
}

/**
 * The enums tab of the admin takes category and selection from the browser storage, not from
 * the link: select the room or function there, then go to the tab
 *
 * @param hash - admin link, `#tab-enums/<enum ID>` for a room or function
 * @returns the link to use
 */
function prepareEnums(hash: string): string {
    const m = /^#tab-enums\/(enum\.[^.]+\..+)$/.exec(hash);
    if (!m) {
        return hash;
    }
    const id = m[1];
    const parts = id.split('.');
    const category = parts[1];
    try {
        const ls = window.localStorage;
        let selected: Record<string, string> = {};
        try {
            selected = JSON.parse(ls.getItem('enumsSelected') || '{}') as Record<string, string>;
        } catch {
            // start new
        }
        ls.setItem('enumsSelected', JSON.stringify({ ...selected, [category]: id }));
        ls.setItem('enumCurrentCategory', category);
        ls.setItem('enumsView', 'categories');
        // open the folders above a nested enum
        let closed: Record<string, unknown> = {};
        try {
            closed = JSON.parse(ls.getItem('enumsClosed') || '{}') as Record<string, unknown>;
        } catch {
            // nothing closed
        }
        for (let i = 3; i < parts.length; i++) {
            delete closed[parts.slice(0, i).join('.')];
        }
        ls.setItem('enumsClosed', JSON.stringify(closed));
    } catch {
        // no storage: the tab opens without the selection
    }
    return '#tab-enums';
}

/**
 * The scenes tab takes the selected scene from the browser storage, not from the link:
 * select the scene and open its folders, then go to the tab
 *
 * @param hash - admin link, `#tab-scenes/<scene ID>` for a scene
 * @returns the link to use
 */
function prepareScenes(hash: string): string {
    const m = /^#tab-scenes\/(scene\..+)$/.exec(hash);
    if (!m) {
        return hash;
    }
    const id = m[1];
    try {
        const ls = window.localStorage;
        ls.setItem('Scenes.selectedSceneId', id);
        let opened: string[] = [];
        try {
            const list: unknown = JSON.parse(ls.getItem('Scenes.opened') || '[]');
            opened = Array.isArray(list) ? list.map(String) : [];
        } catch {
            // start new
        }
        const parts = id.split('.');
        const folders = parts.slice(2, -1).map((_, i) => parts.slice(0, i + 3).join('.'));
        ls.setItem('Scenes.opened', JSON.stringify([...new Set([...opened, ...folders])]));
    } catch {
        // no storage: the tab opens without the selection
    }
    return '#tab-scenes';
}

/**
 * Link prepared for the target tab
 *
 * @param hash - admin link
 */
const prepareLink = (hash: string): string => prepareScenes(prepareEnums(prepareScriptEditor(hash)));

/** Adapter instance as the adapter describes it */
interface Instance {
    adapter: string;
    enabled: boolean;
    alive: boolean;
    port?: number;
    secure?: boolean;
}

/**
 * Lovelace page of a hit in the Lovelace configuration - opened instead of the admin
 *
 * @param hit - found place
 * @param instances - adapter instances
 */
function lovelaceTarget(hit: Hit, instances: Record<string, Instance>): string | undefined {
    const view = hit.paths?.find(p => p.lovelace)?.lovelace?.view;
    return view ? lovelaceUrl(instances[hit.location.split('.').slice(0, 2).join('.')], view) : undefined;
}

/** Instances of the adapters, for links into their own web pages (Lovelace) */
const InstancesContext = React.createContext<Record<string, Instance>>({});

/**
 * Address of a Lovelace page - Lovelace has its own web server
 *
 * @param inst - lovelace instance
 * @param view - page
 * @param view.index - number of the page
 * @param view.path - path of the page
 */
function lovelaceUrl(inst: Instance | undefined, view: { index: number; path?: string }): string | undefined {
    if (!inst?.port) {
        return undefined;
    }
    let host = window.location.hostname;
    try {
        host = window.top!.location.hostname;
    } catch {
        // admin in another origin
    }
    return `${inst.secure ? 'https' : 'http'}://${host}:${inst.port}/lovelace/${encodeURIComponent(view.path ?? String(view.index))}`;
}

function openInAdmin(hash: string): void {
    hash = prepareLink(hash);
    try {
        window.top!.location.hash = hash;
    } catch {
        openInNewTab(hash);
    }
}

/**
 * Opens a place in a new browser tab - the search stays as it is
 *
 * @param hash - admin link
 */
function openInNewTab(hash: string): void {
    hash = prepareLink(hash);
    let base = `${window.location.origin}/`;
    try {
        base = window.top!.location.href.split('#')[0];
    } catch {
        // admin in another origin
    }
    window.open(base + hash, '_blank', 'noopener');
}

/**
 * Material icon from a path
 *
 * @param d - SVG path
 */
const icon = (d: string) =>
    function Icon(props: SvgIconProps): React.JSX.Element {
        return (
            <SvgIcon {...props}>
                <path d={d} />
            </SvgIcon>
        );
    };
const PreviewIcon = icon(
    'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5M12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5m0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3',
);
const NewTabIcon = icon(
    'M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3z',
);
const GoIcon = icon('M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z');

/** Opens the preview of a hit */
const PreviewContext = React.createContext<(hit: Hit) => void>(() => undefined);

/** Max size of a preview */
const MAX_PREVIEW = 500_000;

/**
 * Overlay with the content of a place: object, script or file - the ID highlighted
 *
 * @param props - component props
 * @param props.socket - connection to the admin
 * @param props.hit - shown place
 * @param props.id - searched ID
 * @param props.onClose - closes the overlay
 */
function Preview(props: { socket: Connection; hit: Hit; id: string; onClose: () => void }): React.JSX.Element {
    const { socket, hit, id } = props;
    const [text, setText] = React.useState<string>();
    const [error, setError] = React.useState<string>();
    const firstMark = React.useRef<HTMLElement>(null);
    const hash = adminHash(hit, id);
    const lovelace = lovelaceTarget(hit, React.useContext(InstancesContext));

    React.useEffect(() => {
        const load = async (): Promise<string> => {
            if (hit.kind === 'custom') {
                const obj = await socket.getObject(id);
                const custom = (obj?.common as { custom?: Record<string, unknown> } | undefined)?.custom;
                return JSON.stringify(custom?.[hit.location] ?? custom ?? {}, null, 2);
            }
            const slash = hit.location.indexOf('/');
            if (slash > 0) {
                return socket.readFile(hit.location.slice(0, slash), hit.location.slice(slash + 1));
            }
            const obj = await socket.getObject(hit.location);
            if (!obj) {
                throw new Error(t('previewMissing'));
            }
            if (obj.type === 'script') {
                return String((obj.common as { source?: string }).source ?? '');
            }
            return JSON.stringify(obj, null, 2);
        };
        load()
            .then(s => setText(s.length > MAX_PREVIEW ? `${s.slice(0, MAX_PREVIEW)}\n…` : s))
            .catch(e => setError((e as Error).message));
    }, [socket, hit, id]);

    React.useEffect(() => {
        firstMark.current?.scrollIntoView({ block: 'center' });
    }, [text]);

    const mark = hit.possible ?? hit.via ?? id;
    const lines = (text ?? '').split('\n');
    let marked = false;
    return (
        <Dialog
            open
            fullWidth
            maxWidth="lg"
            onClose={props.onClose}
        >
            <DialogTitle className="or-preview-title">
                {ICONS[hit.kind]} {hit.name && hit.name !== hit.location ? hit.name : hit.location}
                {hit.name && hit.name !== hit.location && <span className="or-location">{hit.location}</span>}
            </DialogTitle>
            <DialogContent dividers>
                {error && <Alert severity="error">{error}</Alert>}
                {text === undefined && !error && <div className="or-hint">…</div>}
                {text !== undefined && (
                    <pre className="or-preview">
                        {lines.map((line, i) => {
                            const has = !!mark && hit.kind !== 'custom' && line.includes(mark);
                            const first = has && !marked;
                            marked ||= has;
                            return (
                                <div
                                    key={i}
                                    className={has ? 'or-preview-line or-preview-hit' : 'or-preview-line'}
                                    ref={first ? (firstMark as React.RefObject<HTMLDivElement>) : undefined}
                                >
                                    <span className="or-line">{i + 1}</span>
                                    <span>
                                        {has ? (
                                            <Marked
                                                text={line}
                                                mark={mark}
                                            />
                                        ) : (
                                            line
                                        )}
                                    </span>
                                </div>
                            );
                        })}
                    </pre>
                )}
            </DialogContent>
            <DialogActions>
                {lovelace && (
                    <Button
                        startIcon={<NewTabIcon />}
                        onClick={() => window.open(lovelace, '_blank', 'noopener')}
                    >
                        {t('lovelaceOpen')}
                    </Button>
                )}
                {hash && !lovelace && (
                    <Button
                        startIcon={<NewTabIcon />}
                        onClick={() => openInNewTab(hash)}
                    >
                        {t('openNewTab')}
                    </Button>
                )}
                {hash && !lovelace && (
                    <Button
                        startIcon={<GoIcon />}
                        onClick={() => openInAdmin(hash)}
                    >
                        {t('open')}
                    </Button>
                )}
                <Button
                    variant="contained"
                    onClick={props.onClose}
                >
                    {t('close')}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

/**
 * Text with the ID highlighted
 *
 * @param props - text and ID
 * @param props.text - text
 * @param props.mark - text to highlight
 */
function Marked(props: { text: string; mark: string }): React.JSX.Element {
    const parts = props.mark ? props.text.split(props.mark) : [props.text];
    return (
        <>
            {parts.map((p, i) => (
                <React.Fragment key={i}>
                    {i > 0 && <mark>{props.mark}</mark>}
                    {p}
                </React.Fragment>
            ))}
        </>
    );
}

/**
 * Value with unit
 *
 * @param val - value
 * @param unit - unit
 */
function formatValue(val: unknown, unit?: string): string {
    if (val === undefined) {
        return '';
    }
    if (val === null) {
        return 'null';
    }
    // eslint-disable-next-line @typescript-eslint/no-base-to-string -- objects are stringified as JSON
    const text = typeof val === 'object' ? JSON.stringify(val) : String(val);
    return `${text.length > 40 ? `${text.slice(0, 40)}…` : text}${unit ? ` ${unit}` : ''}`;
}

/**
 * Seconds as readable time
 *
 * @param seconds - seconds
 */
function duration(seconds: number): string {
    if (!seconds) {
        return t('forever');
    }
    const units: [number, TextKey][] = [
        [31536000, 'unitYear'],
        [2592000, 'unitMonth'],
        [604800, 'unitWeek'],
        [86400, 'unitDay'],
        [3600, 'unitHour'],
    ];
    for (const [size, key] of units) {
        if (seconds >= size && seconds % size === 0) {
            return t(key, { n: seconds / size });
        }
    }
    return `${seconds} s`;
}

/**
 * Settings of an adapter at the object in plain words
 *
 * @param instance - e.g. history.0
 * @param s - settings
 */
function describeSettings(instance: string, s: Record<string, unknown>): string[] {
    const adapter = instance.split('.')[0];
    if (adapter === 'lovelace' && typeof s.entity === 'string' && typeof s.name === 'string') {
        return [t('setEntity', { entity: `${s.entity}.${s.name}` })];
    }
    if (['history', 'influxdb', 'sql'].includes(adapter)) {
        const parts = [t(s.changesOnly ? 'setChangesOnly' : 'setAllValues')];
        if (Number(s.debounce) > 0) {
            parts.push(t('setDebounce', { n: Number(s.debounce) / 1000 }));
        }
        if (Number(s.changesMinDelta) > 0) {
            parts.push(t('setMinDelta', { n: Number(s.changesMinDelta) }));
        }
        if (s.retention !== undefined) {
            parts.push(t('setRetention', { time: duration(Number(s.retention)) }));
        }
        if (typeof s.aliasId === 'string' && s.aliasId) {
            parts.push(t('setAliasId', { id: s.aliasId }));
        }
        return parts;
    }
    return Object.entries(s)
        .filter(([k, v]) => k !== 'enabled' && ['string', 'number', 'boolean'].includes(typeof v) && v !== '')
        .slice(0, 5)
        .map(([k, v]) => `${k}: ${String(v)}`);
}

/**
 * Readable name of a path in an object
 *
 * @param kind - kind of the place
 * @param path - path, e.g. common.members[2]
 */
function pathLabel(kind: PlaceKind, path: string): string {
    if (path === 'common.alias.id') {
        return t('pathAliasSource');
    }
    if (path === 'common.alias.id.read') {
        return t('pathAliasRead');
    }
    if (path === 'common.alias.id.write') {
        return t('pathAliasWrite');
    }
    if (/^common\.members\[\d+\]$/.test(path)) {
        return t('pathMember');
    }
    if (kind === 'scene' && /^native\.members\[\d+\]\.id$/.test(path)) {
        return t('pathSceneMember');
    }
    if (kind === 'lovelace' && /cards\[\d+\]/.test(path)) {
        return t('pathCard');
    }
    return path;
}

/**
 * One found place
 *
 * @param props - component props
 * @param props.hit - found place
 * @param props.id - searched ID
 */
function HitCard(props: { hit: Hit; id: string }): React.JSX.Element {
    const { hit, id } = props;
    const hash = adminHash(hit, id);
    const mark = hit.possible ?? hit.via ?? id;
    const preview = React.useContext(PreviewContext);
    const instances = React.useContext(InstancesContext);
    const lovelace = lovelaceTarget(hit, instances);
    // the place in the text under each path - open by default for Lovelace
    const [open, setOpen] = React.useState<Set<number>>(
        () => new Set(hit.kind === 'lovelace' ? (hit.paths ?? []).map((_, i) => i) : []),
    );
    const toggle = (i: number): void =>
        setOpen(prev => {
            const next = new Set(prev);
            if (!next.delete(i)) {
                next.add(i);
            }
            return next;
        });
    // more uses than lines shown (setting "Show at most … places per hit")
    const more = hit.paths?.length ? (hit.morePaths ?? 0) : Math.max(0, hit.count - hit.snippets.length);
    const snippets = hit.snippets.map((s, i) => (
        <div
            key={i}
            className="or-snippet"
        >
            <span className="or-line">{s.line}</span>
            <code>
                <Marked
                    text={s.text}
                    mark={mark}
                />
            </code>
        </div>
    ));
    return (
        <div
            className="or-hit"
            style={{ borderLeftColor: COLORS[hit.kind] }}
        >
            <div className="or-hit-head">
                <span className="or-hit-name">{hit.name && hit.name !== hit.location ? hit.name : hit.location}</span>
                {hit.name && hit.name !== hit.location && <span className="or-location">{hit.location}</span>}
                {hit.count > 1 && <span className="or-badge">{t('times', { n: hit.count })}</span>}
                {hit.possible && (
                    <span className="or-badge or-badge-possible">{t('possibleVia', { path: hit.possible })}</span>
                )}
                {hit.via && <span className="or-badge or-badge-via">{t('viaEntity', { entity: hit.via })}</span>}
                <span className="or-spacer" />
                <Tooltip title={t('preview')}>
                    <IconButton
                        size="small"
                        color="primary"
                        onClick={() => preview(hit)}
                    >
                        <PreviewIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
                {(lovelace || hash) && (
                    <Tooltip title={lovelace ? `${t('lovelaceOpen')}\n${lovelace}` : t('openNewTab')}>
                        <IconButton
                            size="small"
                            color="primary"
                            onClick={() =>
                                lovelace ? window.open(lovelace, '_blank', 'noopener') : openInNewTab(hash!)
                            }
                        >
                            <NewTabIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                )}
                {hash && !lovelace && (
                    <Tooltip title={t('openHelp')}>
                        <IconButton
                            size="small"
                            onClick={e => (e.ctrlKey || e.metaKey ? openInNewTab(hash) : openInAdmin(hash))}
                            onAuxClick={e => e.button === 1 && openInNewTab(hash)}
                            color="primary"
                        >
                            <GoIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                )}
            </div>
            {hit.kind === 'custom' && hit.settings ? (
                <div className="or-chips">
                    {describeSettings(hit.location, hit.settings).map(p => (
                        <span
                            key={p}
                            className="or-chip"
                        >
                            {p}
                        </span>
                    ))}
                </div>
            ) : hit.paths?.length ? (
                hit.paths.map((p, i) => (
                    <React.Fragment key={i}>
                        <div
                            className={p.source ? 'or-path or-path-open' : 'or-path'}
                            onClick={p.source ? () => toggle(i) : undefined}
                        >
                            {p.source && <span className="or-path-toggle">{open.has(i) ? '▾' : '▸'}</span>}
                            {p.lovelace ? (
                                <span
                                    className="or-path-label or-trail"
                                    title={p.path}
                                >
                                    <span className="or-trail-view">
                                        {t('lovelacePage', {
                                            page: p.lovelace.view.title ?? String(p.lovelace.view.index + 1),
                                        })}
                                    </span>
                                    {p.lovelace.cards.map((c, j) => (
                                        <React.Fragment key={j}>
                                            {' › '}
                                            {t('lovelaceCard', { type: c })}
                                        </React.Fragment>
                                    ))}
                                </span>
                            ) : (
                                <span
                                    className="or-path-label"
                                    title={p.path}
                                >
                                    {pathLabel(hit.kind, p.path)}
                                </span>
                            )}
                            {p.info && <span className="or-path-info">{p.info}</span>}
                            {p.excerpt && (
                                <code className="or-path-excerpt">
                                    <Marked
                                        text={p.excerpt}
                                        mark={mark}
                                    />
                                </code>
                            )}
                        </div>
                        {p.source && open.has(i) && (
                            <div className="or-lines">
                                <code className="or-path-excerpt">
                                    <Marked
                                        text={p.source}
                                        mark={mark}
                                    />
                                </code>
                            </div>
                        )}
                    </React.Fragment>
                ))
            ) : (
                snippets
            )}
            {hit.kind !== 'custom' && more > 0 && (
                <div className="or-more-places">{t('morePlaces', { n: more.toLocaleString() })}</div>
            )}
        </div>
    );
}

/**
 * Hits grouped by kind
 *
 * @param props - component props
 * @param props.hits - hits
 * @param props.id - searched ID
 */
function Groups(props: { hits: Hit[]; id: string }): React.JSX.Element {
    const [showBackups, setShowBackups] = React.useState(false);
    const groups = ORDER.map(kind => [kind, props.hits.filter(h => h.kind === kind)] as const).filter(
        ([, list]) => list.length,
    );
    return (
        <>
            {groups.map(([kind, list]) => {
                const main = list.filter(h => !isBackup(h));
                const backups = list.filter(isBackup);
                return (
                    <section
                        key={kind}
                        className="or-group"
                    >
                        <h3 style={{ color: COLORS[kind] }}>
                            {ICONS[kind]} {t(`kind_${kind}` as TextKey)}
                            <span className="or-count">{main.length}</span>
                        </h3>
                        {main.map(hit => (
                            <HitCard
                                key={`${props.id}|${hit.location}|${hit.via ?? ''}`}
                                hit={hit}
                                id={props.id}
                            />
                        ))}
                        {backups.length > 0 && (
                            <div
                                className="or-more"
                                onClick={() => setShowBackups(!showBackups)}
                            >
                                {showBackups ? '▾' : '▸'} {t('backups', { n: backups.length })}
                            </div>
                        )}
                        {showBackups &&
                            backups.map(hit => (
                                <HitCard
                                    key={`${props.id}|${hit.location}`}
                                    hit={hit}
                                    id={props.id}
                                />
                            ))}
                    </section>
                );
            })}
        </>
    );
}

/**
 * Result of a search: the object, a summary by kind and the hits
 *
 * @param props - component props
 * @param props.result - answer of the adapter
 * @param props.socket - connection to the admin (preview)
 */
export function Results(props: { result: Result; socket: Connection }): React.JSX.Element {
    const { result } = props;
    const [previewHit, setPreviewHit] = React.useState<Hit>();
    const [instances, setInstances] = React.useState<Record<string, Instance>>({});
    React.useEffect(() => {
        props.socket
            .send<Record<string, Instance>>('instances')
            .then(setInstances)
            .catch(() => setInstances({}));
    }, [props.socket]);
    // chosen kind, kept for this ID when coming back to the tab
    const [onlyFor, setOnlyFor] = useStored<{ id?: string; kind?: PlaceKind }>('kind', {});
    const only = onlyFor.id === result.id ? onlyFor.kind : undefined;
    const setOnly = (kind?: PlaceKind): void => setOnlyFor({ id: result.id, kind });

    const exact = result.hits.filter(h => !h.possible);
    const maybe = result.hits.filter(h => h.possible);
    const counts = ORDER.map(kind => [kind, exact.filter(h => h.kind === kind && !isBackup(h)).length] as const).filter(
        ([, n]) => n,
    );
    const shown = (hits: Hit[]): Hit[] => (only ? hits.filter(h => h.kind === only) : hits);
    const obj = result.object;
    const name = translated(obj?.name);
    const value = formatValue(obj?.val, obj?.unit);

    return (
        <InstancesContext.Provider value={instances}>
            <PreviewContext.Provider value={setPreviewHit}>
                <div className="or-result">
                    <div className="or-objcard">
                        <div className="or-objcard-head">
                            <span className="or-objcard-name">{name || result.id}</span>
                            <span className="or-spacer" />
                            {value && <span className="or-objcard-value">{value}</span>}
                            {obj?.type === 'state' && (
                                <span
                                    className={`or-dot${obj.val === undefined ? '' : obj.ack ? ' or-dot-ack' : ' or-dot-noack'}`}
                                    title={
                                        obj.val === undefined
                                            ? t('noValue')
                                            : `${obj.ack ? t('ackTrue') : t('ackFalse')}${obj.ts ? ` · ${new Date(obj.ts).toLocaleString()}` : ''}`
                                    }
                                />
                            )}
                        </div>
                        <div className="or-objcard-sub">
                            <code>{result.id}</code>
                            {obj && <span>· {obj.type}</span>}
                            {obj?.enums.map(e => (
                                <span
                                    key={e.id}
                                    className="or-chip"
                                    title={e.id}
                                >
                                    {e.id.startsWith('enum.rooms.') ? '🏠' : '⚙'} {translated(e.name) ?? e.id}
                                </span>
                            ))}
                        </div>
                        {counts.length > 0 && (
                            <div className="or-kinds">
                                {counts.map(([kind, n]) => (
                                    <span
                                        key={kind}
                                        className={`or-kind${only === kind ? ' or-kind-on' : ''}`}
                                        style={{
                                            borderColor: COLORS[kind],
                                            ...(only === kind ? { background: COLORS[kind] } : {}),
                                        }}
                                        title={t('onlyKind')}
                                        onClick={() => setOnly(only === kind ? undefined : kind)}
                                    >
                                        {ICONS[kind]} {t(`kind_${kind}` as TextKey)} <b>{n}</b>
                                    </span>
                                ))}
                                {only && (
                                    <span
                                        className="or-kind"
                                        onClick={() => setOnly(undefined)}
                                    >
                                        ✕ {t('allKinds')}
                                    </span>
                                )}
                            </div>
                        )}
                    </div>
                    {!result.exists && <Alert severity="warning">{t('notExists')}</Alert>}
                    {result.reading && <Alert severity="warning">{t('readingNow')}</Alert>}
                    {gapsText(result.fileGaps) && (
                        <GapsNotice
                            gaps={result.fileGaps}
                            socket={props.socket}
                        />
                    )}
                    {exact.length === 0 && maybe.length === 0 && (
                        <Alert severity="info">
                            <b>{t('noHits')}</b>
                            <br />
                            {t('noHitsUnsure', { possible: t('possible') })}
                        </Alert>
                    )}
                    <Groups
                        hits={shown(exact)}
                        id={result.id}
                    />
                    {shown(maybe).length > 0 && (
                        <>
                            <h2 className="or-maybe">{t('possibleHits', { n: shown(maybe).length })}</h2>
                            <Groups
                                hits={shown(maybe)}
                                id={result.id}
                            />
                        </>
                    )}
                </div>
                {previewHit && (
                    <Preview
                        socket={props.socket}
                        hit={previewHit}
                        id={result.id}
                        onClose={() => setPreviewHit(undefined)}
                    />
                )}
            </PreviewContext.Provider>
        </InstancesContext.Provider>
    );
}
