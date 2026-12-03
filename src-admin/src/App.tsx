import {
    Alert,
    Autocomplete,
    Button,
    Checkbox,
    FormControlLabel,
    LinearProgress,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Tooltip,
} from '@mui/material';
import React from 'react';
import type { Connection } from './connection';
import { language, setLanguage, storedLanguage, t, type Language } from './i18n';
import { readStored, useStored, useStoredScroll, writeStored } from './persist';
import { Results, type Result } from './Results';
import { Tree } from './Tree';

interface Status {
    objects: number;
    places: number;
    files: number;
    scannedAt: { objects: number; files: number };
    scanning: boolean;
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
    const [result, setResult] = React.useState<Result>();
    const [status, setStatus] = React.useState<Status>();
    const [busy, setBusy] = React.useState(false);
    const [error, setError] = React.useState<string>();
    const [recent, setRecent] = React.useState<string[]>(readRecent);
    const [lang, setLang] = React.useState<Language>(language);
    const [reload, setReload] = React.useState(0);

    const changeLanguage = (l: Language, remember: boolean): void => {
        setLanguage(l, remember);
        setLang(l);
    };

    React.useEffect(() => {
        void socket
            .connect()
            .then(async () => {
                // language of the system, unless chosen in the tab
                if (!storedLanguage()) {
                    const cfg = await socket.getObject('system.config').catch(() => null);
                    const l = (cfg?.common as { language?: string } | undefined)?.language;
                    if (l) {
                        changeLanguage(l === 'de' ? 'de' : 'en', false);
                    }
                }
                return socket.send<Status>('status');
            })
            .then(setStatus)
            .catch(e => setError((e as Error).message));
    }, [socket]);

    // completion of IDs
    React.useEffect(() => {
        const q = input.trim();
        if (q.length < 2) {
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
    }, [input, socket]);

    const search = async (id = input, withPossible = possible): Promise<void> => {
        const q = id.trim();
        if (!q) {
            return;
        }
        setBusy(true);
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
            setError((e as Error).message);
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

    // coming back to the tab: the last search again, then its scroll position
    React.useEffect(() => {
        if (status && !restored) {
            void search(startId).finally(() => setRestored(true));
        }
    }, [status]);
    useStoredScroll('main.scroll', appRef, () => restored && !busy, [result, restored, busy]);

    const rescan = async (): Promise<void> => {
        setBusy(true);
        try {
            setStatus(await socket.send<Status>('rescan'));
            setReload(n => n + 1);
            if (result) {
                await search(result.id);
            }
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <div
            className={`or-layout${props.dark ? ' or-dark' : ''}`}
            lang={lang}
        >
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
                        disabled={busy || !input.trim()}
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
                    <Tooltip title={t('rescanHelp')}>
                        <span>
                            <Button
                                size="small"
                                disabled={busy}
                                onClick={() => void rescan()}
                            >
                                ⟳ {t('rescan')}
                            </Button>
                        </span>
                    </Tooltip>
                    <ToggleButtonGroup
                        size="small"
                        exclusive
                        value={lang}
                        aria-label={t('language')}
                        onChange={(_, v: Language | null) => v && changeLanguage(v, true)}
                    >
                        <ToggleButton value="de">DE</ToggleButton>
                        <ToggleButton value="en">EN</ToggleButton>
                    </ToggleButtonGroup>
                </div>
                {busy && <LinearProgress />}
                {error && <Alert severity="error">{error}</Alert>}
                {!result && recent.length > 0 && (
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
                {result && (
                    <Results
                        result={result}
                        socket={socket}
                    />
                )}
                {result && <p className="or-hint">{t('hint')}</p>}
                {status && (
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
                    </div>
                )}
            </div>
        </div>
    );
}
