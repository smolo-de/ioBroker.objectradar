import { expect } from 'chai';
import { AdapterError, Connection } from './connection';

/** Socket that connects (or not) and answers (or not) like the admin */
class FakeSocket {
    private readonly handlers: Record<string, ((...args: unknown[]) => void)[]> = {};
    public constructor(private readonly answer?: (name: string, args: unknown[]) => unknown[]) {}
    public on(event: string, cb: (...args: unknown[]) => void): void {
        (this.handlers[event] ??= []).push(cb);
    }
    public fire(event: string): void {
        this.handlers[event]?.forEach(cb => cb());
    }
    public emit(name: string, ...args: unknown[]): void {
        const cb = args.pop() as (...result: unknown[]) => void;
        const result = this.answer?.(name, args);
        if (result) {
            setTimeout(() => cb(...result), 1);
        }
    }
}

/**
 * Puts a fake admin socket in place of socket.io
 *
 * @param socket - the socket the tab gets
 */
function useSocket(socket: FakeSocket): void {
    (globalThis as { window?: unknown }).window = {
        location: { protocol: 'http:', host: 'localhost:8081' },
        io: { connect: () => socket },
    };
}

/**
 * Error of a promise
 *
 * @param p - promise that should fail
 */
async function failure(p: Promise<unknown>): Promise<AdapterError> {
    try {
        await p;
    } catch (e) {
        return e as AdapterError;
    }
    throw new Error('did not fail');
}

describe('connection', () => {
    afterEach(() => {
        delete (globalThis as { window?: unknown }).window;
    });

    it('gives up when the admin never connects', async () => {
        useSocket(new FakeSocket());
        const e = await failure(new Connection('objectradar.0', { connect: 20, request: 50 }).connect());
        expect(e).to.be.instanceOf(AdapterError);
        expect(e.code).to.equal('NO_CONNECTION');
    });

    it('gives up when the adapter does not answer', async () => {
        const socket = new FakeSocket();
        useSocket(socket);
        const conn = new Connection('objectradar.0', { connect: 50, request: 20 });
        const connected = conn.connect();
        socket.fire('connect');
        await connected;
        const e = await failure(conn.send('status'));
        expect(e.code).to.equal('TIMEOUT');
    });

    it('passes the answer and the errors of the adapter on', async () => {
        const socket = new FakeSocket((name, [, command]) =>
            name !== 'sendTo'
                ? []
                : command === 'status'
                  ? [{ ok: true, data: { loaded: true } }]
                  : command === 'search'
                    ? [{ ok: false, error: { code: 'FORBIDDEN', message: 'Only administrators may use Object Radar' } }]
                    : [{ ok: false, error: { code: 'NO_USER', message: 'Update admin' } }],
        );
        useSocket(socket);
        const conn = new Connection('objectradar.0', { connect: 50, request: 50 });
        const connected = conn.connect();
        socket.fire('connect');
        await connected;
        expect(await conn.send('status')).to.deep.equal({ loaded: true });
        expect((await failure(conn.send('search', { id: 'a.0.b' }))).code).to.equal('FORBIDDEN');
        expect((await failure(conn.send('ids'))).code).to.equal('NO_USER');
    });

    it('waits for the connection that comes in time', async () => {
        const socket = new FakeSocket();
        useSocket(socket);
        const conn = new Connection('objectradar.0', { connect: 100, request: 50 });
        const connected = conn.connect();
        setTimeout(() => socket.fire('connect'), 10);
        await connected;
    });
});
