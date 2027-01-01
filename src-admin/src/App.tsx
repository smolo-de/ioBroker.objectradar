import {
    Alert,
    Autocomplete,
    Button,
    Checkbox,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControlLabel,
    LinearProgress,
    TextField,
    Tooltip,
} from '@mui/material';
import React from 'react';
import { AdapterError, type Connection } from './connection';
import { language, setLanguage, t, toLanguage, type Language } from './i18n';
import { readSession, readStored, useStored, useStoredScroll, writeSession, writeStored } from './persist';
import { excludedText, gapsText, Results, type Result } from './Results';
import type { FileGaps } from './gaps';
import { Tree } from './Tree';

interface Status {
    objects: number;
    places: number;
    files: number;
    /** what the last reading of the files could not read */
    fileGaps?: FileGaps;
    scannedAt: { objects: number; files: number };
    scanning: boolean;
    /** objects and files are in memory */
    loaded: boolean;
    /** reading runs in the adapter */
    loading: boolean;
    progress?: {
        phase: 'objects' | 'files';
        elapsedMs: number;
        storage?: string;
        storageIndex: number;
        storageCount: number;
        filesRead: number;
        skipped: number;
        cancelling: boolean;
    };
    /** why the last reading failed */
    lastError?: string;
    /** minutes after reading until the data is dropped, 0 = never */
    keepMinutes: number;
    /** time left until the data is dropped */
    dropInMs?: number;
    /** the files of the adapters are searched too */
    scanFiles: boolean;
    /** only in the tab: kept from the last visit, the adapter has not answered yet */
    cached?: boolean;
}

/**
 * What the current state shows: when it was read, what comes in at once, what only after reading again
 *
 * @param props - component props
 * @param props.status - status of the adapter
 * @param props.onClose - close the dialog
 */
function StateHelp(props: { status: Status; onClose: () => void }): React.JSX.Element {
    const { status } = props;
    const time = (ms: number): string => (ms ? new Date(ms).toLocaleString() : '–');
    return (
        <Dialog
            open
            onClose={props.onClose}
            maxWidth="sm"
            fullWidth
        >
            <DialogTitle>{t('helpTitle')}</DialogTitle>
            <DialogContent className="or-help">
                <p>
                    {t('helpObjectsAt', { time: time(status.scannedAt.objects) })}
                    <br />
                    {status.scanFiles ? t('helpFilesAt', { time: time(status.scannedAt.files) }) : t('helpFilesOff')}
                </p>
                <h4>⚡ {t('helpLiveTitle')}</h4>
                <ul>
                    <li>{t('helpLiveObjects')}</li>
                    <li>{t('helpLiveValues')}</li>
                </ul>
                {status.scanFiles && (
                    <>
                        <h4>⟳ {t('helpReloadTitle')}</h4>
                        <ul>
                            <li>{t('helpReloadFiles')}</li>
                        </ul>
                    </>
                )}
                <h4>🚫 {t('helpNeverTitle')}</h4>
                <ul>
                    <li>{t('hint')}</li>
                </ul>
                <p className="or-hint">
                    {status.keepMinutes > 0 ? t('keepInfo', { n: status.keepMinutes }) : t('keepForever')}
                </p>
            </DialogContent>
            <DialogActions>
                <Button onClick={props.onClose}>{t('close')}</Button>
            </DialogActions>
        </Dialog>
    );
}

/** Below this time left the countdown is shown as a warning */
const WARN_MS = 2 * 60_000;

/**
 * mm:ss (or h:mm:ss)
 *
 * @param ms - time
 */
function clock(ms: number): string {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const sec = String(total % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** How often the tab asks if the data is still there (dropped the set time after reading) */
const STATUS_POLL_MS = 30_000;
/** How often the tab asks for the progress while reading */
const PROGRESS_POLL_MS = 500;

/**
 * Reading of the data: button, progress and cancel
 *
 * @param props - component props
 * @param props.status - status of the adapter
 * @param props.compact - small, above the result (reading again)
 * @param props.onLoad - start reading
 * @param props.onCancel - stop reading
 */
function LoadPanel(props: {
    status: Status;
    compact?: boolean;
    onLoad: () => void;
    onCancel: () => void;
}): React.JSX.Element {
    const { status } = props;
    const p = status.progress;
    if (status.loading) {
        const percent =
            p?.phase === 'files' && p.storageCount > 0
                ? Math.round(((p.storageIndex - 1) / p.storageCount) * 100)
                : undefined;
        return (
            <div className={`or-load${props.compact ? ' or-load-compact' : ''}`}>
                <div className="or-load-title">{t('loading')}</div>
                <p>
                    {p?.phase === 'files'
                        ? t('phaseFiles', {
                              storage: p.storage ?? '–',
                              i: p.storageIndex,
                              n: p.storageCount,
                              files: p.filesRead.toLocaleString(),
                          })
                        : t('phaseObjects')}
                </p>
                <LinearProgress
                    variant={percent === undefined ? 'indeterminate' : 'determinate'}
                    value={percent}
                />
                <div className="or-load-row">
                    <span className="or-hint">{t('elapsed', { s: Math.round((p?.elapsedMs ?? 0) / 1000) })}</span>
                    <Tooltip title={t('cancelHelp')}>
                        <span>
                            <Button
                                color="error"
                                variant="outlined"
                                size="small"
                                disabled={p?.cancelling}
                                onClick={props.onCancel}
                            >
                                ✕ {p?.cancelling ? t('cancelling') : t('cancel')}
                            </Button>
                        </span>
                    </Tooltip>
                </div>
            </div>
        );
    }
    return (
        <div className="or-load">
            <div className="or-load-title">📡 {t('appName')}</div>
            <p>{t('notLoaded')}</p>
            {status.lastError && <Alert severity="error">{t('loadFailed', { error: status.lastError })}</Alert>}
            <Button
                variant="contained"
                size="large"
                onClick={props.onLoad}
            >
                📥 {t('load')}
            </Button>
            <p className="or-hint">
                {status.keepMinutes > 0 ? t('keepInfo', { n: status.keepMinutes }) : t('keepForever')}
            </p>
        </div>
    );
}

const RECENT_KEY = 'objectradar.recent';

const readRecent = (): string[] => {
    try {
        return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as string[];
    } catch {
        return [];
    }
};

/**
 * Object Radar: where is an object used?
 *
 * @param props - component props
 * @param props.socket - connection to the adapter
 * @param props.dark - dark theme of the admin
 */
export function App(props: { socket: Connection; dark: boolean }): React.JSX.Element {
    const { socket } = props;
    // a link with ?id=… wins, else the last search when coming back to the tab
    const [startId] = React.useState(
        () => new URLSearchParams(window.location.search).get('id') ?? readStored('lastId', ''),
    );
    const [input, setInput] = React.useState(startId);
    const [options, setOptions] = React.useState<string[]>([]);
    const [possible, setPossible] = useStored('possible', false);
    const [restored, setRestored] = React.useState(!startId);
    const appRef = React.useRef<HTMLDivElement>(null);
    const searchRef = React.useRef<HTMLInputElement>(null);
    const [treeWidth, setTreeWidth] = useStored('tree.width', 440);
    // coming back to the tab: the last result and status at once, refreshed when the adapter answers
    const [result, setResult] = React.useState<Result | undefined>(() => {
        const cached = readSession<Result>('result');
        return cached && cached.id === startId.trim() ? cached : undefined;
    });
    const [status, setStatus] = React.useState<Status | undefined>(() => {
        const cached = readSession<Status>('status');
        // an old progress is of no use - the adapter tells if it still reads
        return cached && { ...cached, cached: true, loading: false, progress: undefined };
    });
    const [busy, setBusy] = React.useState(false);
    const [error, setError] = React.useState<string>();
    const [recent, setRecent] = React.useState<string[]>(readRecent);
    const [lang, setLang] = React.useState<Language>(() => {
        const cached = readSession<Language>('lang');
        if (cached) {
            setLanguage(cached);
        }
        return cached ?? language();
    });
    const [reload, setReload] = React.useState(0);
    const [showHelp, setShowHelp] = React.useState(false);
    const loaded = !!status?.loaded;
    // countdown until the data is dropped: a time of this browser, from the time left of the adapter
    const [dropAt, setDropAt] = React.useState<number>();
    const [now, setNow] = React.useState(() => Date.now());
    React.useEffect(() => {
        // a kept status has an old time left - wait for the adapter
        const fresh = status?.loaded && !status.cached && status.dropInMs !== undefined;
        setNow(Date.now());
        setDropAt(fresh ? Date.now() + status.dropInMs! : undefined);
        if (status && !status.cached) {
            writeSession('status', status);
        }
    }, [status]);
    React.useEffect(() => writeSession('result', result), [result]);

    const refreshStatus = React.useCallback(
        () =>
            socket
                .send<Status>('status')
                .then(setStatus)
                .catch(() => undefined),
        [socket],
    );

    // while reading: the progress; else: the data is dropped the set time after reading (or the
    // instance restarted) - show "read" again
    const connected = !!status;
    const loading = !!status?.loading;
    // the countdown runs every second; at 0 the adapter has dropped the data - ask for the status
    React.useEffect(() => {
        if (dropAt === undefined) {
            return;
        }
        const timer = setInterval(() => {
            const t = Date.now();
            setNow(t);
            if (t >= dropAt + 1000) {
                setDropAt(undefined);
                void refreshStatus();
            }
        }, 1000);
        return () => clearInterval(timer);
    }, [dropAt, refreshStatus]);
    React.useEffect(() => {
        if (!connected) {
            return;
        }
        const timer = setInterval(() => void refreshStatus(), loading ? PROGRESS_POLL_MS : STATUS_POLL_MS);
        return () => clearInterval(timer);
    }, [connected, loading, refreshStatus]);

    /**
     * Error of a request - "nothing read" switches back to the read button
     *
     * @param e - error
     */
    const fail = (e: unknown): void => {
        if (e instanceof AdapterError && e.code === 'NOT_LOADED') {
            void refreshStatus();
            return;
        }
        setError((e as Error).message);
    };

    React.useEffect(() => {
        void socket
            .connect()
            .then(async () => {
                // the tab speaks the language of the system (no own language switch) - set before the first
                // request to the instance, so its error is shown in this language too
                const cfg = await socket.getObject('system.config').catch(() => null);
                const l = toLanguage((cfg?.common as { language?: string } | undefined)?.language);
                setLanguage(l);
                setLang(l);
                writeSession('lang', l);
                return socket.send<Status>('status');
            })
            .then(setStatus)
            .catch(e => setError((e as Error).message));
    }, [socket]);

    // completion of IDs
    React.useEffect(() => {
        const q = input.trim();
        if (q.length < 2 || !loaded) {
            setOptions([]);
            return;
        }
        const timer = setTimeout(() => {
            socket
                .send<string[]>('ids', { q })
                .then(setOptions)
                .catch(() => setOptions([]));
        }, 250);
        return () => clearTimeout(timer);
    }, [input, socket, loaded]);

    /**
     * Where is the ID used
     *
     * @param id - object ID
     * @param withPossible - also possible hits
     * @param quiet - refresh the shown result without the progress bar (coming back to the tab)
     */
    const search = async (id = input, withPossible = possible, quiet = false): Promise<void> => {
        const q = id.trim();
        if (!q) {
            return;
        }
        setBusy(!quiet);
        setError(undefined);
        try {
            setResult(await socket.send<Result>('search', { id: q, possible: withPossible }));
            writeStored('lastId', q);
            const next = [q, ...recent.filter(r => r !== q)].slice(0, 10);
            setRecent(next);
            try {
                localStorage.setItem(RECENT_KEY, JSON.stringify(next));
            } catch {
                // no storage
            }
        } catch (e) {
            fail(e);
        } finally {
            setBusy(false);
        }
    };

    // ✕ in the search field: empty field, no result, nothing selected in the tree - also after coming back
    const clearSearch = (): void => {
        setInput('');
        setResult(undefined);
        setError(undefined);
        writeStored('lastId', '');
        appRef.current?.scrollTo({ top: 0 });
        searchRef.current?.focus();
    };

    // coming back to the tab: the last search again (once the data is read), then its scroll position
    React.useEffect(() => {
        // only with the answer of the adapter (a kept status can be outdated)
        if (loaded && !status?.cached && !restored) {
            void search(startId, possible, !!result).finally(() => setRestored(true));
        }
    }, [loaded, status?.cached]);
    useStoredScroll('main.scroll', appRef, () => restored && !busy, [result, restored, busy]);

    /**
     * Reads objects and files (again)
     *
     * @param again - also when the data is there
     */
    const load = async (again: boolean): Promise<void> => {
        setError(undefined);
        try {
            // runs in the background - the progress comes with "status"
            setStatus(await socket.send<Status>('load', { again }));
        } catch (e) {
            fail(e);
        }
    };

    // emergency: stop the reading, the adapter drops what it has read
    const cancel = async (): Promise<void> => {
        try {
            setStatus(await socket.send<Status>('cancel'));
        } catch (e) {
            fail(e);
        }
    };

    // reading done: tree and result with the new data
    const wasLoading = React.useRef(false);
    React.useEffect(() => {
        if (wasLoading.current && !loading && loaded) {
            setReload(n => n + 1);
            if (result) {
                void search(result.id, possible, true);
            }
        }
        wasLoading.current = loading;
    }, [loading]);

    // the data is still needed: the time until dropping starts again
    const extend = async (): Promise<void> => {
        try {
            setStatus(await socket.send<Status>('extend'));
        } catch (e) {
            fail(e);
        }
    };

    // free the memory of the adapter now
    const drop = async (): Promise<void> => {
        setBusy(true);
        try {
            setStatus(await socket.send<Status>('drop'));
        } catch (e) {
            fail(e);
        } finally {
            setBusy(false);
        }
    };

    return (
        <div
            className={`or-layout${props.dark ? ' or-dark' : ''}`}
            lang={lang}
        >
            {loaded ? (
                <Tree
                    socket={socket}
                    selected={result?.id}
                    reload={reload}
                    width={treeWidth}
                    onSelect={id => {
                        setInput(id);
                        void search(id);
                    }}
                />
            ) : (
                <aside
                    className="or-tree"
                    style={{ width: treeWidth }}
                />
            )}
            <div
                className="or-split"
                title={t('splitHelp')}
                onPointerDown={e => {
                    const startX = e.clientX;
                    const startWidth = treeWidth;
                    const el = e.currentTarget;
                    el.setPointerCapture(e.pointerId);
                    el.classList.add('or-split-active');
                    const move = (ev: PointerEvent): void => {
                        const max = Math.max(300, window.innerWidth - 360);
                        setTreeWidth(Math.round(Math.min(max, Math.max(220, startWidth + ev.clientX - startX))));
                    };
                    const up = (): void => {
                        el.classList.remove('or-split-active');
                        el.removeEventListener('pointermove', move);
                        el.removeEventListener('pointerup', up);
                    };
                    el.addEventListener('pointermove', move);
                    el.addEventListener('pointerup', up);
                }}
                onDoubleClick={() => setTreeWidth(440)}
            />
            <div
                className="or-app"
                ref={appRef}
            >
                <div className="or-bar">
                    <span className="or-logo">📡 {t('appName')}</span>
                    <Autocomplete
                        freeSolo
                        sx={{ flex: 1, minWidth: 240 }}
                        options={options}
                        filterOptions={o => o}
                        inputValue={input}
                        onInputChange={(_, v, reason) => (reason === 'clear' ? clearSearch() : setInput(v))}
                        onChange={(_, v) => {
                            if (v === null) {
                                clearSearch();
                            } else if (typeof v === 'string' && v) {
                                setInput(v);
                                void search(v);
                            }
                        }}
                        renderInput={params => (
                            <TextField
                                {...params}
                                inputRef={searchRef}
                                size="small"
                                label={t('search')}
                                placeholder="hm-rpc.0.ABC123.1.STATE"
                                onKeyDown={e => {
                                    if (e.key === 'Enter' && !options.includes(input)) {
                                        void search();
                                    }
                                }}
                            />
                        )}
                    />
                    <Button
                        variant="contained"
                        disabled={busy || !loaded || !input.trim()}
                        onClick={() => void search()}
                    >
                        🔍 {t('find')}
                    </Button>
                    <Tooltip title={t('searchHelp')}>
                        <span className="or-info">ⓘ</span>
                    </Tooltip>
                    <Tooltip title={t('possibleHelp')}>
                        <FormControlLabel
                            control={
                                <Checkbox
                                    size="small"
                                    checked={possible}
                                    onChange={e => {
                                        setPossible(e.target.checked);
                                        if (result) {
                                            void search(result.id, e.target.checked);
                                        }
                                    }}
                                />
                            }
                            label={t('possible')}
                        />
                    </Tooltip>
                    {/* always there (greyed out when not possible) - no jumping of the bar */}
                    <Tooltip title={t('rescanHelp')}>
                        <span>
                            <Button
                                size="small"
                                disabled={busy || loading || !loaded || !!status?.cached}
                                onClick={() => void load(true)}
                            >
                                ⟳ {t('rescan')}
                            </Button>
                        </span>
                    </Tooltip>
                    {status?.keepMinutes !== 0 && (
                        <Tooltip title={t('extendHelp', { n: status?.keepMinutes ?? 0 })}>
                            <span>
                                <Button
                                    size="small"
                                    color={dropAt !== undefined && dropAt - now < WARN_MS ? 'warning' : 'inherit'}
                                    variant={dropAt !== undefined && dropAt - now < WARN_MS ? 'outlined' : 'text'}
                                    disabled={loading || dropAt === undefined}
                                    onClick={() => void extend()}
                                    sx={{ fontVariantNumeric: 'tabular-nums', minWidth: 84 }}
                                >
                                    ⏱ {dropAt !== undefined ? clock(dropAt - now) : '–:––'}
                                </Button>
                            </span>
                        </Tooltip>
                    )}
                    <Tooltip title={t('dropHelp')}>
                        <span>
                            <Button
                                size="small"
                                disabled={busy || loading || !loaded || !!status?.cached}
                                onClick={() => void drop()}
                            >
                                ⏏ {t('drop')}
                            </Button>
                        </span>
                    </Tooltip>
                    <Tooltip title={t('helpButton')}>
                        <span>
                            <Button
                                size="small"
                                sx={{ minWidth: 32 }}
                                disabled={!status}
                                onClick={() => setShowHelp(true)}
                            >
                                ?
                            </Button>
                        </span>
                    </Tooltip>
                </div>
                {busy && <LinearProgress />}
                {showHelp && status && (
                    <StateHelp
                        status={status}
                        onClose={() => setShowHelp(false)}
                    />
                )}
                {error && <Alert severity="error">{error}</Alert>}
                {status && !loaded && (
                    <div className="or-load-center">
                        <LoadPanel
                            status={status}
                            onLoad={() => void load(false)}
                            onCancel={() => void cancel()}
                        />
                    </div>
                )}
                {status && loaded && loading && (
                    <LoadPanel
                        status={status}
                        compact
                        onLoad={() => void load(true)}
                        onCancel={() => void cancel()}
                    />
                )}
                {loaded && !result && recent.length > 0 && (
                    <div className="or-recent">
                        {t('recent')}:{' '}
                        {recent.map(r => (
                            <Button
                                key={r}
                                size="small"
                                onClick={() => {
                                    setInput(r);
                                    void search(r);
                                }}
                            >
                                {r}
                            </Button>
                        ))}
                    </div>
                )}
                {loaded && result && (
                    <Results
                        result={result}
                        socket={socket}
                    />
                )}
                {loaded && result && <p className="or-hint">{t('hint')}</p>}
                {loaded && status && (
                    <div className="or-status or-footer">
                        {status.scanning
                            ? t('scanning')
                            : t('status', {
                                  objects: status.objects.toLocaleString(),
                                  places: status.places.toLocaleString(),
                                  files: status.files.toLocaleString(),
                                  time: status.scannedAt.files
                                      ? new Date(status.scannedAt.files).toLocaleTimeString()
                                      : '–',
                              })}
                        {!status.scanning && gapsText(status.fileGaps) && (
                            <span className="or-gaps"> · {gapsText(status.fileGaps)}</span>
                        )}
                        {!status.scanning && excludedText(status.fileGaps) && (
                            <span> · {excludedText(status.fileGaps)}</span>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
