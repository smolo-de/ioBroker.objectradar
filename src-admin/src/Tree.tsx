import {
    Autocomplete,
    Button,
    Divider,
    IconButton,
    InputAdornment,
    ListItemIcon,
    Menu,
    MenuItem,
    SvgIcon,
    type SvgIconProps,
    TextField,
    Tooltip,
} from '@mui/material';
import React from 'react';
import type { Connection } from './connection';
import { t, translated } from './i18n';
import { readSession, readStored, useStored, useStoredScroll, writeSession } from './persist';

/** Node of the object tree as the adapter sends it */
interface TreeNode {
    id: string;
    label: string;
    hasChildren: boolean;
    /** objects below (matching the filter) */
    count: number;
    type?: string;
    name?: unknown;
    unit?: string;
    /** the object itself matches the filter */
    match: boolean;
    val?: unknown;
    ack?: boolean;
    ts?: number;
    /** adapters with settings at the object */
    customs?: { key: string; enabled: boolean }[];
}

/** Adapter instance for the icons */
interface Instance {
    adapter: string;
    icon?: string;
    /** title of the adapter, in all languages */
    title?: string | Record<string, string>;
    enabled: boolean;
    alive: boolean;
}

/**
 * Icon of an adapter - the tab is served at /adapter/objectradar/, the icons at /adapter/<name>/
 *
 * @param inst - instance
 */
const iconUrl = (inst: Instance): string | undefined => (inst.icon ? `../${inst.adapter}/${inst.icon}` : undefined);

/**
 * Icon of an adapter, or its first letters
 *
 * @param props - component props
 * @param props.inst - instance, if installed
 * @param props.name - adapter name
 * @param props.off - shown grey
 * @param props.title - tooltip
 * @param props.onClick - click
 */
function AdapterIcon(props: {
    inst?: Instance;
    name: string;
    off?: boolean;
    title: string;
    onClick?: (e: React.MouseEvent) => void;
}): React.JSX.Element {
    const url = props.inst && iconUrl(props.inst);
    const [failed, setFailed] = React.useState(false);
    return (
        <span
            className={`or-ad-icon${props.off ? ' or-ad-off' : ''}${props.inst ? '' : ' or-ad-missing'}${props.onClick ? ' or-ad-click' : ''}`}
            title={props.title}
            onClick={props.onClick}
        >
            {url && !failed ? (
                <img
                    src={url}
                    alt={props.name}
                    onError={() => setFailed(true)}
                />
            ) : (
                <span className="or-ad-letter">{props.name.slice(0, 2).toUpperCase()}</span>
            )}
        </span>
    );
}

const ICONS: Record<string, string> = {
    state: '📄',
    channel: '📂',
    device: '🖥️',
    folder: '📁',
    instance: '🧩',
    adapter: '🧩',
    script: '📜',
    enum: '🏠',
    meta: '🗂️',
};
/**
 * Closed folder like in the object browser of the admin
 *
 * @param props - icon props
 */
function FolderIcon(props: SvgIconProps): React.JSX.Element {
    return (
        <SvgIcon {...props}>
            <path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
        </SvgIcon>
    );
}

/**
 * Tree shows the IDs: label/tag
 *
 * @param props - icon props
 */
function IdIcon(props: SvgIconProps): React.JSX.Element {
    return (
        <SvgIcon {...props}>
            <path d="M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58s1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41s-.23-1.06-.59-1.42zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z" />
        </SvgIcon>
    );
}

/**
 * Tree shows the names: text
 *
 * @param props - icon props
 */
function NameIcon(props: SvgIconProps): React.JSX.Element {
    return (
        <SvgIcon {...props}>
            <path d="M5 4v3h5.5v12h3V7H19V4z" />
        </SvgIcon>
    );
}

/**
 * Open folder like in the object browser of the admin
 *
 * @param props - icon props
 */
function FolderOpenIcon(props: SvgIconProps): React.JSX.Element {
    return (
        <SvgIcon {...props}>
            <path d="M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8l16 0v10z" />
        </SvgIcon>
    );
}

/** Children of a level */
const MAX_CHILDREN = 5000;
/** With a filter, levels are opened by themselves up to this many matching objects */
const AUTO_OPEN = 300;
/** The tree kept for this browser tab */
interface TreeCache {
    root: string;
    filter: string;
    value: string;
    levels: [string, TreeNode[]][];
}

const FAV_KEY = 'objectradar.favorites';
const ONLY_FAV_KEY = 'objectradar.favorites.only';
const ROOT_KEY = 'objectradar.root';

const read = <T,>(key: string, fallback: T): T => {
    try {
        const v = localStorage.getItem(key);
        return v === null ? fallback : (JSON.parse(v) as T);
    } catch {
        return fallback;
    }
};
const write = (key: string, value: unknown): void => {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // no storage
    }
};

/**
 * Parent paths of an ID: a.b.c → a, a.b
 *
 * @param id - object ID
 */
function ancestors(id: string): string[] {
    const parts = id.split('.');
    return parts.slice(1).map((_, i) => parts.slice(0, i + 1).join('.'));
}

/**
 * Value of a state for the row
 *
 * @param node - tree node
 */
function formatValue(node: TreeNode): string {
    if (node.type !== 'state' || node.val === undefined) {
        return '';
    }
    let val = node.val;
    if (val === null) {
        return 'null';
    }
    if (typeof val === 'number') {
        val = Math.round(val * 1000) / 1000;
    }
    // eslint-disable-next-line @typescript-eslint/no-base-to-string -- objects are stringified as JSON
    const text = typeof val === 'object' ? JSON.stringify(val) : String(val);
    return `${text.length > 24 ? `${text.slice(0, 24)}…` : text}${node.unit ? ` ${node.unit}` : ''}`;
}

/**
 * Opens a page of the admin around the tab
 *
 * @param hash - admin link
 */
function openAdmin(hash: string): void {
    try {
        window.top!.location.hash = hash;
    } catch {
        window.open(`/${hash}`, '_blank', 'noopener');
    }
}

/**
 * Text field with a clear button (Escape clears too)
 *
 * @param props - component props
 * @param props.label - label
 * @param props.value - text
 * @param props.onChange - new text
 * @param props.placeholder - placeholder
 */
const ClearableField = React.forwardRef<
    HTMLDivElement,
    { label: string; value: string; onChange: (v: string) => void; placeholder?: string }
>(function ClearableField(props, ref) {
    const { label, value, onChange, placeholder, ...rest } = props;
    return (
        <TextField
            {...rest}
            ref={ref}
            size="small"
            sx={{ flex: 1 }}
            label={label}
            placeholder={placeholder}
            value={value}
            onChange={e => onChange(e.target.value)}
            onKeyDown={e => e.key === 'Escape' && onChange('')}
            slotProps={{
                input: {
                    endAdornment: (
                        <InputAdornment position="end">
                            <IconButton
                                size="small"
                                edge="end"
                                title={t('filterClear')}
                                disabled={!value}
                                onClick={() => onChange('')}
                            >
                                ✕
                            </IconButton>
                        </InputAdornment>
                    ),
                },
            }}
        />
    );
});

/**
 * Object tree with root, filter, value search and favorites - loaded level by level from the adapter.
 * One object can be selected at a time.
 *
 * @param props - component props
 * @param props.socket - connection to the adapter
 * @param props.selected - selected ID; its parents are opened
 * @param props.onSelect - an object was clicked
 * @param props.reload - changes when the objects were read again
 * @param props.width - width in px
 */
export function Tree(props: {
    socket: Connection;
    selected?: string;
    onSelect: (id: string) => void;
    reload: number;
    width?: number;
}): React.JSX.Element {
    const { socket, selected } = props;
    const [root, setRootState] = React.useState<string>(() => read(ROOT_KEY, ''));
    const [rootInput, setRootInput] = React.useState(root);
    const [rootOptions, setRootOptions] = React.useState<string[]>([]);
    const [filterInput, setFilterInput] = useStored('tree.filter', '');
    const [filter, setFilter] = React.useState(() => readStored('tree.filter', '').trim());
    const [valueInput, setValueInput] = useStored('tree.value', '');
    // IDs (default) or names as the main text of a row - the other one grey behind it
    const [showIds, setShowIds] = useStored('tree.showIds', true);
    const [value, setValue] = React.useState(() => readStored('tree.value', '').trim());
    const [favorites, setFavorites] = React.useState<string[]>(() => read(FAV_KEY, []));
    const [onlyFav, setOnlyFav] = React.useState<boolean>(() => read(ONLY_FAV_KEY, false));
    const [favNodes, setFavNodes] = React.useState<TreeNode[]>([]);
    // coming back to the tab: the tree as it was, until the adapter has answered
    const [children, setChildren] = React.useState<Map<string, TreeNode[]>>(() => {
        const cached = readSession<TreeCache>('tree');
        const r = read(ROOT_KEY, '');
        const f = readStored('tree.filter', '').trim();
        const v = readStored('tree.value', '').trim();
        return cached && cached.root === r && cached.filter === f && cached.value === v
            ? new Map(cached.levels)
            : new Map();
    });
    const [openList, setOpenList] = useStored<string[]>('tree.open', []);
    const open = React.useMemo(() => new Set(openList), [openList]);
    const setOpen = (fn: (prev: Set<string>) => Set<string>): void => setOpenList(prev => [...fn(new Set(prev))]);
    /** with a filter: levels closed by hand */
    const [closedList, setClosedList] = useStored<string[]>('tree.closed', []);
    const closed = React.useMemo(() => new Set(closedList), [closedList]);
    const setClosed = (next: Set<string> | ((prev: Set<string>) => Set<string>)): void =>
        setClosedList(prev => [...(typeof next === 'function' ? next(new Set(prev)) : next)]);
    const bodyRef = React.useRef<HTMLDivElement>(null);
    const [notice, setNotice] = React.useState<string>();
    const [instances, setInstances] = React.useState<Record<string, Instance>>(
        () => readSession<Record<string, Instance>>('instances') ?? {},
    );
    const [menu, setMenu] = React.useState<{ x: number; y: number; node: TreeNode }>();
    const [loadingCount, setLoadingCount] = React.useState(0);
    const loading = React.useRef(new Set<string>());
    const needed = React.useRef<string[]>([]);
    const selectedRef = React.useRef<HTMLDivElement>(null);
    const generation = React.useRef(0);

    const showFav = onlyFav && favorites.length > 0;
    useStoredScroll(
        'tree.scroll',
        bodyRef,
        () => loading.current.size === 0 && children.size > 0 && !needed.current.length,
        [children, favNodes, loadingCount],
    );

    const setRoot = (r: string): void => {
        setRootState(r);
        setRootInput(r);
        write(ROOT_KEY, r);
    };

    const load = React.useCallback(
        async (parent: string): Promise<void> => {
            if (loading.current.has(parent)) {
                return;
            }
            const gen = generation.current;
            loading.current.add(parent);
            setLoadingCount(n => n + 1);
            try {
                const list = await socket.send<TreeNode[]>('children', { parent, filter, value });
                if (gen === generation.current) {
                    setChildren(prev => new Map(prev).set(parent, list));
                }
            } catch {
                if (gen === generation.current) {
                    setChildren(prev => new Map(prev).set(parent, []));
                }
            } finally {
                loading.current.delete(parent);
                setLoadingCount(n => n - 1);
            }
        },
        [socket, filter, value],
    );

    // filter: wait until typing stops
    React.useEffect(() => {
        const timer = setTimeout(() => {
            setFilter(filterInput.trim());
            setValue(valueInput.trim());
        }, 300);
        return () => clearTimeout(timer);
    }, [filterInput, valueInput]);

    /**
     * Fresh content for levels that are shown - one request, the old rows stay until it answers
     *
     * @param parents - paths of the levels
     */
    const refreshLevels = React.useCallback(
        async (parents: string[]): Promise<void> => {
            const gen = generation.current;
            parents.forEach(p => loading.current.add(p));
            setLoadingCount(n => n + 1);
            try {
                const levels = await socket.send<Record<string, TreeNode[]>>('levels', { parents, filter, value });
                if (gen === generation.current) {
                    // levels that are not asked for any more are loaded again when they are opened
                    setChildren(() => new Map(parents.map(p => [p, levels[p] ?? []])));
                }
            } catch {
                if (gen === generation.current) {
                    setChildren(prev => (prev.has(root) ? prev : new Map(prev).set(root, [])));
                }
            } finally {
                parents.forEach(p => loading.current.delete(p));
                setLoadingCount(n => n - 1);
            }
        },
        [socket, filter, value, root],
    );

    // start again with a new root or filter; on return to the tab and after reading the objects again
    // only refresh what is shown (no empty tree in between)
    const shownKey = React.useRef<string | undefined>(undefined);
    React.useEffect(() => {
        const key = `${root}
${filter}
${value}`;
        generation.current++;
        loading.current.clear();
        if (shownKey.current !== undefined && shownKey.current !== key) {
            setChildren(new Map());
            // on return to the tab: keep what was closed by hand
            setClosed(new Set());
            shownKey.current = key;
            void load(root);
            return;
        }
        shownKey.current = key;
        const prefix = root ? `${root}.` : '';
        const shown = [...children.keys(), ...openList].filter(p => p === root || p.startsWith(prefix));
        void refreshLevels([root, ...new Set(shown.filter(p => p !== root))].slice(0, 300));
    }, [load, refreshLevels, root, props.reload]);

    // keep the tree for coming back to the tab
    React.useEffect(() => {
        const timer = setTimeout(
            () => writeSession('tree', { root, filter, value, levels: [...children.entries()] } satisfies TreeCache),
            500,
        );
        return () => clearTimeout(timer);
    }, [children, root, filter, value]);

    // adapter instances for the icons
    React.useEffect(() => {
        socket
            .send<Record<string, Instance>>('instances')
            .then(list => {
                setInstances(list);
                writeSession('instances', list);
            })
            .catch(() => setInstances({}));
    }, [socket, props.reload]);

    // favorites as top rows
    React.useEffect(() => {
        if (!showFav) {
            return;
        }
        const tops = favorites.filter(id => !favorites.some(o => o !== id && id.startsWith(`${o}.`))).sort();
        socket
            .send<TreeNode[]>('nodes', { ids: tops })
            .then(list => setFavNodes(list.filter(n => n.type || n.hasChildren)))
            .catch(() => setFavNodes([]));
    }, [showFav, favorites, socket, props.reload]);

    // completion of the root
    React.useEffect(() => {
        const q = rootInput.trim();
        if (q.length < 2 || q === root) {
            setRootOptions([]);
            return;
        }
        const timer = setTimeout(() => {
            socket
                .send<string[]>('ids', { q })
                .then(setRootOptions)
                .catch(() => setRootOptions([]));
        }, 250);
        return () => clearTimeout(timer);
    }, [rootInput, root, socket]);

    // open the parents of the selected ID
    React.useEffect(() => {
        if (!selected) {
            return;
        }
        const path = ancestors(selected);
        setOpen(prev => new Set([...prev, ...path]));
        setClosed(prev => new Set([...prev].filter(p => !path.includes(p))));
    }, [selected]);

    // load the levels that are open but not there yet
    React.useEffect(() => {
        const list = needed.current.splice(0);
        list.forEach(p => void load(p));
    });

    React.useEffect(() => {
        selectedRef.current?.scrollIntoView({ block: 'nearest' });
    }, [selected, children]);

    const autoOpen = React.useMemo(() => {
        if (!filter && !value) {
            return false;
        }
        const top = children.get(root);
        return !!top && top.reduce((n, c) => n + c.count + (c.match ? 1 : 0), 0) <= AUTO_OPEN;
    }, [filter, value, children, root]);

    const isOpen = (node: TreeNode): boolean => !closed.has(node.id) && (open.has(node.id) || autoOpen);

    const toggle = (node: TreeNode): void => {
        const id = node.id;
        if (isOpen(node)) {
            setClosed(prev => new Set(prev).add(id));
            setOpen(prev => {
                const next = new Set(prev);
                next.delete(id);
                return next;
            });
        } else {
            setClosed(prev => {
                const next = new Set(prev);
                next.delete(id);
                return next;
            });
            setOpen(prev => new Set(prev).add(id));
        }
    };

    /**
     * Opens everything below a node (or the whole tree) - one request for the whole branch
     *
     * @param parent - path, '' for all objects
     */
    const expandAll = async (parent: string): Promise<void> => {
        setNotice(undefined);
        const gen = generation.current;
        setLoadingCount(n => n + 1);
        try {
            const res = await socket.send<{ levels?: Record<string, TreeNode[]>; tooMany?: boolean; max?: number }>(
                'subtree',
                { parent, filter, value },
            );
            if (gen !== generation.current) {
                return;
            }
            if (res.tooMany || !res.levels) {
                setNotice(t('tooMany', { n: res.max ?? 0 }));
                return;
            }
            const levels = res.levels;
            const paths = Object.keys(levels).filter(Boolean);
            setChildren(prev => {
                const next = new Map(prev);
                Object.entries(levels).forEach(([path, list]) => next.set(path, list));
                return next;
            });
            setOpen(prev => new Set([...prev, ...paths]));
            setClosed(prev => new Set([...prev].filter(c => !levels[c])));
        } catch (e) {
            setNotice((e as Error).message);
        } finally {
            setLoadingCount(n => n - 1);
        }
    };

    /**
     * Closes everything below a node and the node itself (or the whole tree)
     *
     * @param parent - path, '' for all objects
     */
    const collapseAll = (parent: string): void => {
        setNotice(undefined);
        const below = (id: string): boolean => !parent || id === parent || id.startsWith(`${parent}.`);
        setOpen(prev => new Set([...prev].filter(id => !below(id))));
        // with a filter levels open by themselves: close them by hand
        const known = [...children.keys()].filter(id => id && below(id));
        setClosed(prev => new Set([...prev, ...known, ...(parent ? [parent] : [])]));
    };

    const toggleFavorite = (id: string): void => {
        const next = favorites.includes(id) ? favorites.filter(f => f !== id) : [...favorites, id];
        setFavorites(next);
        write(FAV_KEY, next);
        if (!next.length) {
            setOnlyFav(false);
            write(ONLY_FAV_KEY, false);
        }
    };

    /** Adapters by name: icon of the first instance, active when one instance is enabled */
    const adapters = React.useMemo(() => {
        const map: Record<string, { inst: Instance; enabled: boolean; alive: boolean }> = {};
        for (const inst of Object.values(instances)) {
            const a = map[inst.adapter];
            map[inst.adapter] = {
                inst: a?.inst.icon ? a.inst : inst,
                enabled: (a?.enabled ?? false) || inst.enabled,
                alive: (a?.alive ?? false) || inst.alive,
            };
        }
        return map;
    }, [instances]);

    /**
     * Icon of a row: the adapter icon for an adapter or one of its instances, else by type
     *
     * @param node - tree node
     */
    const rowIcon = (node: TreeNode): React.ReactNode => {
        const inst = instances[node.id];
        const adapter = !node.id.includes('.') ? adapters[node.id] : undefined;
        if (inst || adapter) {
            const enabled = inst ? inst.enabled : adapter!.enabled;
            const alive = inst ? inst.alive : adapter!.alive;
            return (
                <AdapterIcon
                    inst={inst ?? adapter!.inst}
                    name={node.id.split('.')[0]}
                    off={!enabled}
                    title={`${translated((inst ?? adapter!.inst).title) ?? node.id} – ${
                        !enabled ? t('adDisabled') : alive ? t('adRunning') : t('adNotRunning')
                    }`}
                />
            );
        }
        return ICONS[node.type ?? ''] ?? (node.type ? '▫' : '📁');
    };

    const renderRow = (node: TreeNode, depth: number): React.JSX.Element => {
        const opened = node.hasChildren && isOpen(node);
        const name = translated(node.name);
        const isSelected = node.id === selected;
        const isFav = favorites.includes(node.id);
        const value = formatValue(node);
        return (
            <React.Fragment key={node.id}>
                <div
                    ref={isSelected ? selectedRef : undefined}
                    className={[
                        'or-tree-row',
                        isSelected ? 'or-tree-selected' : '',
                        node.type ? '' : 'or-tree-virtual',
                        (filter || value) && !node.match ? 'or-tree-nomatch' : '',
                    ].join(' ')}
                    style={{ paddingLeft: depth * 18 + 4 }}
                    title={node.id}
                    onClick={() => (node.type ? props.onSelect(node.id) : toggle(node))}
                    onDoubleClick={() => node.type && node.hasChildren && toggle(node)}
                    onContextMenu={e => {
                        e.preventDefault();
                        setMenu({ x: e.clientX, y: e.clientY, node });
                    }}
                >
                    <span
                        className="or-tree-toggle"
                        onClick={e => {
                            e.stopPropagation();
                            if (node.hasChildren) {
                                toggle(node);
                            }
                        }}
                    >
                        {node.hasChildren ? (opened ? '▾' : '▸') : ''}
                    </span>
                    <span className="or-tree-icon">{rowIcon(node)}</span>
                    <span className={node.hasChildren ? 'or-tree-name or-tree-strong' : 'or-tree-name'}>
                        {showIds || !name ? node.label : name}
                    </span>
                    {name && name !== node.label && (
                        <span className="or-tree-label">{showIds ? name : node.label}</span>
                    )}
                    {node.hasChildren && !opened && node.count > 0 && (
                        <span
                            className="or-tree-count"
                            title={filter || value ? t('filterMatches', { n: node.count }) : undefined}
                        >
                            {node.count}
                        </span>
                    )}
                    <span className="or-tree-spacer" />
                    {node.customs && (
                        <span className="or-ad-icons">
                            {node.customs.map(c => {
                                const inst = instances[c.key];
                                const state = !inst
                                    ? t('adMissing')
                                    : !inst.enabled
                                      ? t('adDisabled')
                                      : c.enabled
                                        ? ''
                                        : t('adSettingOff');
                                return (
                                    <AdapterIcon
                                        key={c.key}
                                        inst={inst}
                                        name={c.key.split('.')[0]}
                                        off={!c.enabled || !inst?.enabled}
                                        title={`${c.key}${state ? ` – ${state}` : ''}\n${t('adOpenSettings')}`}
                                        onClick={e => {
                                            e.stopPropagation();
                                            openAdmin(`#tab-objects/customs/${node.id}`);
                                        }}
                                    />
                                );
                            })}
                        </span>
                    )}
                    {value && <span className="or-tree-value">{value}</span>}
                    {node.hasChildren && node.type !== 'state' && (
                        <span
                            className="or-tree-action"
                            title={t('asRoot')}
                            onClick={e => {
                                e.stopPropagation();
                                setRoot(node.id);
                            }}
                        >
                            ⤒
                        </span>
                    )}
                    {node.type !== 'state' && (
                        <span
                            className={`or-tree-star${isFav ? ' or-tree-star-on' : ''}`}
                            title={t('favorite')}
                            onClick={e => {
                                e.stopPropagation();
                                toggleFavorite(node.id);
                            }}
                        >
                            {isFav ? '★' : '☆'}
                        </span>
                    )}
                    {node.type === 'state' && (
                        <span
                            className={`or-tree-dot${node.val === undefined ? '' : node.ack ? ' or-tree-ack' : ' or-tree-noack'}`}
                            title={
                                node.val === undefined
                                    ? t('noValue')
                                    : `${node.ack ? t('ackTrue') : t('ackFalse')}${node.ts ? ` · ${new Date(node.ts).toLocaleString()}` : ''}`
                            }
                        />
                    )}
                </div>
                {/* eslint-disable-next-line @typescript-eslint/no-use-before-define -- renderRow and renderLevel call each other */}
                {opened && renderLevel(node.id, depth + 1)}
            </React.Fragment>
        );
    };

    const renderMenu = (node: TreeNode): React.JSX.Element[] => {
        const close = (fn: () => void) => (): void => {
            setMenu(undefined);
            fn();
        };
        const items: React.JSX.Element[] = [];
        const item = (key: string, icon: React.ReactNode, text: string, fn: () => void): void => {
            items.push(
                <MenuItem
                    key={key}
                    dense
                    onClick={close(fn)}
                >
                    <ListItemIcon>{icon}</ListItemIcon>
                    {text}
                </MenuItem>,
            );
        };
        if (node.type) {
            item('search', '🔍', t('menuSearch'), () => props.onSelect(node.id));
        }
        if (node.hasChildren) {
            item('expand', <FolderOpenIcon fontSize="small" />, t('menuExpand'), () => void expandAll(node.id));
            item('collapse', <FolderIcon fontSize="small" />, t('menuCollapse'), () => collapseAll(node.id));
            if (node.type !== 'state') {
                item('root', '⤒', t('asRoot'), () => setRoot(node.id));
            }
        }
        items.push(<Divider key="d" />);
        if (node.type !== 'state') {
            item('fav', favorites.includes(node.id) ? '★' : '☆', t('favorite'), () => toggleFavorite(node.id));
        }
        item(
            'copy',
            '⧉',
            t('copyId'),
            () =>
                // the browser may refuse the clipboard - nothing to do then
                void navigator.clipboard?.writeText(node.id).catch(() => undefined),
        );
        return items;
    };

    const renderLevel = (parent: string, depth: number): React.JSX.Element | null => {
        const list = children.get(parent);
        if (!list) {
            if (!needed.current.includes(parent)) {
                needed.current.push(parent);
            }
            return (
                <div
                    className="or-tree-loading"
                    style={{ paddingLeft: depth * 18 + 26 }}
                >
                    …
                </div>
            );
        }
        if (!list.length && parent === root) {
            return <div className="or-tree-loading">{t('treeEmpty')}</div>;
        }
        return (
            <>
                {list.map(node => renderRow(node, depth))}
                {list.length >= MAX_CHILDREN && (
                    <div
                        className="or-tree-loading"
                        style={{ paddingLeft: depth * 18 + 26 }}
                    >
                        {t('treeMore', { n: list.length })}
                    </div>
                )}
            </>
        );
    };

    return (
        <aside
            className="or-tree"
            style={props.width ? { width: props.width } : undefined}
        >
            <div className="or-tree-head">
                <div className="or-tree-title">
                    <b>{t('tree')}</b>
                    {loadingCount > 0 && <span className="or-tree-busy"> …</span>}
                    <span className="or-tree-spacer" />
                    <Tooltip title={showIds ? t('showNamesHelp') : t('showIdsHelp')}>
                        <IconButton
                            size="small"
                            color="primary"
                            onClick={() => setShowIds(!showIds)}
                        >
                            {showIds ? <IdIcon fontSize="small" /> : <NameIcon fontSize="small" />}
                        </IconButton>
                    </Tooltip>
                    <Tooltip title={t('collapseAll')}>
                        <IconButton
                            size="small"
                            color="primary"
                            onClick={() => collapseAll(showFav ? '' : root)}
                        >
                            <FolderIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                    <Tooltip title={t('expandAll')}>
                        <IconButton
                            size="small"
                            color="primary"
                            onClick={() =>
                                void (showFav ? Promise.all(favNodes.map(n => expandAll(n.id))) : expandAll(root))
                            }
                        >
                            <FolderOpenIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                </div>
                <div className="or-tree-tools">
                    <Tooltip title={t('upLevel')}>
                        <span>
                            <Button
                                size="small"
                                sx={{ minWidth: 32 }}
                                disabled={!root}
                                onClick={() => setRoot(root.includes('.') ? root.slice(0, root.lastIndexOf('.')) : '')}
                            >
                                ↑
                            </Button>
                        </span>
                    </Tooltip>
                    <Autocomplete
                        freeSolo
                        size="small"
                        sx={{ flex: 1, minWidth: 120 }}
                        options={['', ...rootOptions]}
                        filterOptions={o => o}
                        getOptionLabel={o => o || t('allObjects')}
                        value={root}
                        inputValue={rootInput}
                        onInputChange={(_, v, reason) => reason !== 'reset' && setRootInput(v)}
                        onChange={(_, v) => setRoot(typeof v === 'string' ? v.trim().replace(/\.+$/, '') : '')}
                        onBlur={() => setRootInput(root)}
                        renderInput={params => (
                            <TextField
                                {...params}
                                label={t('root')}
                                placeholder={t('allObjects')}
                            />
                        )}
                    />
                    <Tooltip title={favorites.length ? t('onlyFavorites') : t('noFavorites')}>
                        <span
                            className={`or-fav-switch${showFav ? ' or-fav-on' : ''}`}
                            onClick={() => {
                                if (favorites.length) {
                                    setOnlyFav(!onlyFav);
                                    write(ONLY_FAV_KEY, !onlyFav);
                                }
                            }}
                        >
                            {showFav ? '★' : '☆'}
                        </span>
                    </Tooltip>
                    <Tooltip title={t('clearFavorites')}>
                        <span>
                            <IconButton
                                size="small"
                                disabled={!favorites.length}
                                onClick={() => {
                                    if (window.confirm(t('clearFavoritesAsk', { n: favorites.length }))) {
                                        setFavorites([]);
                                        write(FAV_KEY, []);
                                        setOnlyFav(false);
                                        write(ONLY_FAV_KEY, false);
                                    }
                                }}
                            >
                                🗑
                            </IconButton>
                        </span>
                    </Tooltip>
                </div>
                <div className="or-tree-tools or-tree-tools2">
                    <ClearableField
                        label={t('filter')}
                        value={filterInput}
                        onChange={setFilterInput}
                    />
                    <Tooltip title={t('valueHelp')}>
                        <ClearableField
                            label={t('value')}
                            placeholder=">20, true, …"
                            value={valueInput}
                            onChange={setValueInput}
                        />
                    </Tooltip>
                </div>
            </div>
            <div
                className="or-tree-body"
                ref={bodyRef}
            >
                {notice && (
                    <div
                        className="or-tree-notice"
                        onClick={() => setNotice(undefined)}
                    >
                        {notice} ✕
                    </div>
                )}
                {showFav ? favNodes.map(n => renderRow(n, 0)) : renderLevel(root, 0)}
            </div>
            <Menu
                open={!!menu}
                onClose={() => setMenu(undefined)}
                anchorReference="anchorPosition"
                anchorPosition={menu ? { top: menu.y, left: menu.x } : undefined}
            >
                {menu && renderMenu(menu.node)}
            </Menu>
        </aside>
    );
}
