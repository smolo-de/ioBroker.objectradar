/// <reference lib="dom" />
/*
 * Minimal connection to the admin websocket (window.io from ../../lib/js/socket.io.js).
 * The tab only needs a few commands - all logic is in the adapter.
 */

import { t, type TextKey } from './i18n';

interface SocketClient {
    on(event: string, cb: (...args: any[]) => void): void;
    emit(name: string, ...args: any[]): void;
    close?(): void;
}

declare global {
    interface Window {
        io?: { connect(url: string, options: Record<string, unknown>): SocketClient };
    }
}

/** Answer of the adapter: `{ ok, data }` or `{ ok: false, error }` */
interface AdapterAnswer<T> {
    ok: boolean;
    data?: T;
    error?: { code: string; message: string };
}

/** Texts of the error codes of the adapter - its own messages are English only */
const ERROR_TEXTS: Record<string, TextKey> = {
    FORBIDDEN: 'forbidden',
    NO_USER: 'noUser',
    NOT_LOADED: 'notLoaded',
    INVALID_ID: 'invalidId',
    NOT_SKIPPED: 'notSkipped',
    EXISTS: 'leaveOutExists',
    FULL: 'leaveOutFull',
    UNKNOWN_COMMAND: 'unknownCommand',
};

/** Error answer of the adapter */
export class AdapterError extends Error {
    /**
     * @param message - text of the error
     * @param code - code of the adapter, e.g. NOT_LOADED
     */
    public constructor(
        message: string,
        public readonly code?: string,
    ) {
        super(message);
    }
}

/** How long the tab waits, in ms */
export interface Timeouts {
    /** for the connection to the admin */
    connect: number;
    /** for the answer to one request - reading runs in the background, no request takes long */
    request: number;
}

/** Connection to the admin */
export class Connection {
    private socket?: SocketClient;
    private readonly stateHandlers = new Set<(id: string, state: ioBroker.State | null) => void>();
    private connected = false;
    private readonly waiting: (() => void)[] = [];
    public onConnectionChange?: (connected: boolean) => void;

    /**
     * @param instance - adapter instance, e.g. objectradar.0
     * @param timeouts - how long to wait
     */
    public constructor(
        public readonly instance: string,
        private readonly timeouts: Timeouts = { connect: 20_000, request: 60_000 },
    ) {}

    /** Connects; resolves when the server is ready */
    public connect(): Promise<void> {
        if (!window.io) {
            return Promise.reject(new AdapterError(t('noSocket'), 'NO_SOCKET'));
        }
        const url = `${window.location.protocol}//${window.location.host}`;
        this.socket = window.io.connect(url, { name: 'objectradar', timeout: 20000 });
        this.socket.on('connect', () => {
            this.connected = true;
            this.onConnectionChange?.(true);
            this.waiting.splice(0).forEach(cb => cb());
        });
        this.socket.on('disconnect', () => {
            this.connected = false;
            this.onConnectionChange?.(false);
        });
        this.socket.on('stateChange', (id: string, state: ioBroker.State | null) => {
            this.stateHandlers.forEach(h => h(id, state));
        });
        return this.ready();
    }

    /** Resolves when connected - fails after the connect timeout instead of waiting forever */
    private ready(): Promise<void> {
        if (this.connected) {
            return Promise.resolve();
        }
        return new Promise((resolve, reject) => {
            const timer = setTimeout(
                () => reject(new AdapterError(t('noConnection'), 'NO_CONNECTION')),
                this.timeouts.connect,
            );
            // a late connection after the timeout resolves nothing - the promise has failed already
            this.waiting.push(() => {
                clearTimeout(timer);
                resolve();
            });
        });
    }

    private async call<T>(name: string, ...args: unknown[]): Promise<T> {
        await this.ready();
        return new Promise<T>((resolve, reject) => {
            const timer = setTimeout(
                () =>
                    reject(
                        new AdapterError(
                            t('requestTimeout', { name, s: Math.round(this.timeouts.request / 1000) }),
                            'TIMEOUT',
                        ),
                    ),
                this.timeouts.request,
            );
            this.socket!.emit(name, ...args, (...result: unknown[]) => {
                clearTimeout(timer);
                resolve(result as T);
            });
        });
    }

    /**
     * Reads an object through the admin
     *
     * @param id - object ID
     */
    public async getObject(id: string): Promise<ioBroker.Object | null> {
        const [err, obj] = await this.call<[unknown, ioBroker.Object | null]>('getObject', id);
        return err ? null : (obj ?? null);
    }

    /**
     * Reads a file of an adapter through the admin
     *
     * @param adapter - storage, e.g. vis-2.0
     * @param path - path in the storage
     */
    public async readFile(adapter: string, path: string): Promise<string> {
        const [err, data] = await this.call<[unknown, unknown]>('readFile', adapter, path);
        if (err) {
            throw new Error(typeof err === 'string' ? err : JSON.stringify(err));
        }
        if (typeof data === 'string') {
            return data;
        }
        const buf = data as { type?: string; data?: number[] } | ArrayBuffer | null;
        if (buf instanceof ArrayBuffer) {
            return new TextDecoder().decode(buf);
        }
        return buf?.data ? new TextDecoder().decode(new Uint8Array(buf.data)) : '';
    }

    /**
     * Sends a command to the adapter and unpacks the answer
     *
     * @param command - command of main.ts
     * @param message - payload
     */
    public async send<T>(command: string, message: unknown = {}): Promise<T> {
        const [answer] = await this.call<[AdapterAnswer<T> | 'timeout' | undefined]>(
            'sendTo',
            this.instance,
            command,
            message,
        );
        // the admin itself answers "timeout" after 30 s when the instance is not running
        if (!answer || answer === 'timeout') {
            throw new AdapterError(t('noAnswer', { instance: this.instance }), 'NO_ANSWER');
        }
        if (!answer.ok) {
            const code = answer.error?.code;
            if (code && Object.hasOwn(ERROR_TEXTS, code)) {
                throw new AdapterError(t(ERROR_TEXTS[code]), code);
            }
            // an answer of the admin itself (e.g. a timeout of sendTo) has no error message of ours
            throw new AdapterError(
                answer.error?.message
                    ? t('requestFailed', { error: answer.error.message })
                    : t('unexpectedAnswer', {
                          name: command,
                          answer: JSON.stringify(answer).slice(0, 300),
                          instance: this.instance,
                      }),
                code,
            );
        }
        return answer.data as T;
    }
}

/**
 * Parameters the admin passes to the tab: `?0&newReact=true&react=dark` or `?instance=0&…`
 *
 * @param search - view parameters (startkey/endkey)
 */
export function tabParams(search = window.location.search): { instance: number; theme: 'light' | 'dark' } {
    const params = new URLSearchParams(search);
    let instance = Number(params.get('instance'));
    if (!Number.isFinite(instance) || params.get('instance') === null) {
        const bare = [...params.keys()].find(k => /^\d+$/.test(k));
        instance = bare ? Number(bare) : 0;
    }
    const react = params.get('react');
    return { instance, theme: react === 'dark' || react === 'blue' ? 'dark' : 'light' };
}
