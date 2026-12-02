/*
 * Minimal connection to the admin websocket (window.io from ../../lib/js/socket.io.js).
 * The tab only needs a few commands - all logic is in the adapter.
 */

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

/** Error answer of the adapter */
export class AdapterError extends Error {}

/** Connection to the admin */
export class Connection {
    private socket?: SocketClient;
    private readonly stateHandlers = new Set<(id: string, state: ioBroker.State | null) => void>();
    private connected = false;
    private readonly waiting: (() => void)[] = [];
    public onConnectionChange?: (connected: boolean) => void;

    /** @param instance - adapter instance, e.g. objectradar.0 */
    public constructor(public readonly instance: string) {}

    /** Connects; resolves when the server is ready */
    public connect(): Promise<void> {
        if (!window.io) {
            return Promise.reject(new Error('socket.io.js of the admin was not loaded'));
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

    private ready(): Promise<void> {
        return this.connected ? Promise.resolve() : new Promise(resolve => this.waiting.push(resolve));
    }

    private async call<T>(name: string, ...args: unknown[]): Promise<T> {
        await this.ready();
        return new Promise<T>((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error(`timeout: ${name}`)), 15 * 60_000);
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
        const [answer] = await this.call<[AdapterAnswer<T>]>('sendTo', this.instance, command, message);
        if (!answer) {
            throw new AdapterError(`${this.instance} does not answer - is the instance running?`);
        }
        if (!answer.ok) {
            // an answer of the admin itself (e.g. a timeout of sendTo) has no error message of ours
            throw new AdapterError(
                answer.error?.message ??
                    `${command}: unexpected answer ${JSON.stringify(answer).slice(0, 300)} – see the log of ${this.instance}`,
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
