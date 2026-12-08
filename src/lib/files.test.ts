import { expect } from 'chai';
import { parseExclude } from './exclude';
import { MAX_DEPTH, MAX_LISTED, readFiles, TEXT_FILE, userStorages, type DirEntry, type FileReader } from './files';

/** Folder of the fake storage: name -> content (string = file, object = folder, Error = not readable) */
type Tree = { [name: string]: string | Tree | Error };

/**
 * Access to fake storages
 *
 * @param storages - storage -> tree
 * @param options - limits and what the folder does not tell
 * @param options.maxFileBytes - largest file
 * @param options.maxTotalBytes - all files together, 0 = no limit
 * @param options.noSizes - readDir does not tell the size of the files
 */
function fake(
    storages: Record<string, Tree>,
    options: { maxFileBytes?: number; maxTotalBytes?: number; noSizes?: boolean } = {},
): FileReader & { read: string[] } {
    const find = (storage: string, path: string): string | Tree | Error | undefined => {
        let node: string | Tree | Error | undefined = storages[storage];
        for (const part of path ? path.split('/') : []) {
            node = node && typeof node === 'object' && !(node instanceof Error) ? node[part] : undefined;
        }
        return node;
    };
    const read: string[] = [];
    return {
        read,
        maxFileBytes: options.maxFileBytes ?? 1_000_000,
        maxTotalBytes: options.maxTotalBytes ?? 0,
        // eslint-disable-next-line @typescript-eslint/require-await -- like the adapter
        readDir: async (storage, dir): Promise<DirEntry[]> => {
            const node = find(storage, dir);
            if (!node || typeof node !== 'object' || node instanceof Error) {
                throw new Error('not readable');
            }
            return Object.entries(node).map(([file, v]) => ({
                file,
                isDir: typeof v === 'object' && !(v instanceof Error),
                stats: options.noSizes || typeof v !== 'string' ? {} : { size: Buffer.byteLength(v) },
            }));
        },
        // eslint-disable-next-line @typescript-eslint/require-await -- like the adapter
        readFile: async (storage, path) => {
            const node = find(storage, path);
            if (typeof node !== 'string') {
                throw new Error('not readable');
            }
            read.push(`${storage}/${path}`);
            return { file: Buffer.from(node) };
        },
    };
}

/**
 * Folders nested `levels` deep with a file at the bottom
 *
 * @param levels - number of folders
 */
function deep(levels: number): Tree {
    let tree: Tree = { 'bottom.json': '"x.0.y"' };
    for (let i = levels; i > 0; i--) {
        tree = { [`d${i}`]: tree };
    }
    return tree;
}

describe('files', () => {
    it('reads the text files with the kind of their storage', async () => {
        const { places, gaps } = await readFiles(
            ['vis-2.0', 'lovelace.0', 'backitup.0'],
            fake({
                'vis-2.0': { main: { 'vis-views.json': '{"oid":"a.0.b"}', 'logo.png': 'binary' } },
                'lovelace.0': { 'cards.yaml': 'entity: a.0.b' },
                'backitup.0': { node_modules: { 'x.js': 'not read' }, 'notes.txt': 'a.0.b' },
            }),
        );
        expect([...places.keys()]).to.deep.equal([
            'vis-2.0/main/vis-views.json',
            'lovelace.0/cards.yaml',
            'backitup.0/notes.txt',
        ]);
        expect(places.get('vis-2.0/main/vis-views.json')?.kind).to.equal('vis');
        expect(places.get('lovelace.0/cards.yaml')?.kind).to.equal('lovelace');
        expect(places.get('backitup.0/notes.txt')?.kind).to.equal('file');
        expect(gaps).to.deep.equal({
            tooLarge: 0,
            unreadable: 0,
            tooDeep: 0,
            limitReached: false,
            skipped: [],
            excluded: [],
        });
    });

    it('skips the UI storages of the adapters', () => {
        expect(
            userStorages(
                [
                    'admin',
                    'web.0',
                    'objectradar.0',
                    'vis-2.admin',
                    'vis-2.0',
                    'lovelace.0',
                    'webui.0',
                    'system.meta.uuid',
                ],
                'objectradar.0',
            ),
        ).to.deep.equal(['vis-2.0', 'lovelace.0', 'webui.0']);
    });

    // point 4 of the review: the limit for one file also holds when the folder does not tell the size
    it('skips too large files - by the size of the folder and, if it is missing, after reading', async () => {
        const storages = { 'vis.0': { 'big.json': 'x'.repeat(200), 'small.json': 'x'.repeat(50) } };
        for (const noSizes of [false, true]) {
            const io = fake(storages, { maxFileBytes: 100, noSizes });
            const { places, gaps } = await readFiles(['vis.0'], io);
            expect([...places.keys()], `noSizes ${noSizes}`).to.deep.equal(['vis.0/small.json']);
            expect(gaps.tooLarge, `noSizes ${noSizes}`).to.equal(1);
            // named with its size - for the log and the hint which value the setting needs
            expect(gaps.skipped, `noSizes ${noSizes}`).to.deep.equal([
                { location: 'vis.0/big.json', reason: 'tooLarge', size: 200 },
            ]);
            // with the size known, the large file is not even read
            expect(io.read.includes('vis.0/big.json')).to.equal(noSizes);
        }
    });

    // point 8 of the review: nothing is skipped silently
    it('counts files and folders that cannot be read', async () => {
        const { places, gaps } = await readFiles(
            ['vis.0', 'gone.0'],
            fake({ 'vis.0': { 'broken.json': new Error('no'), 'ok.json': 'a.0.b' } }),
        );
        expect([...places.keys()]).to.deep.equal(['vis.0/ok.json']);
        // the broken file and the storage that has no folder at all
        expect(gaps.unreadable).to.equal(2);
        expect(gaps.skipped).to.deep.equal([
            { location: 'vis.0/broken.json', reason: 'unreadable' },
            { location: 'gone.0', reason: 'unreadable' },
        ]);
    });

    it(`counts folders deeper than ${MAX_DEPTH} levels instead of searching them`, async () => {
        const ok = await readFiles(['vis.0'], fake({ 'vis.0': deep(MAX_DEPTH) }));
        expect(ok.places.size).to.equal(1);
        expect(ok.gaps.tooDeep).to.equal(0);
        const cut = await readFiles(['vis.0'], fake({ 'vis.0': deep(MAX_DEPTH + 1) }));
        expect(cut.places.size).to.equal(0);
        expect(cut.gaps.tooDeep).to.equal(1);
        expect(cut.gaps.skipped.map(f => f.reason)).to.deep.equal(['tooDeep']);
        expect(cut.gaps.skipped[0].location).to.match(/^vis\.0\/d1\/.*\/d7$/);
    });

    // point 3 of the review: a limit for all files together
    it('stops at the limit for all files together and says so', async () => {
        const storages = {
            'a.0': { '1.json': 'x'.repeat(40), '2.json': 'x'.repeat(40) },
            'b.0': { '3.json': 'x'.repeat(40) },
        };
        const limited = await readFiles(['a.0', 'b.0'], fake(storages, { maxTotalBytes: 100 }));
        expect([...limited.places.keys()]).to.deep.equal(['a.0/1.json', 'a.0/2.json']);
        expect(limited.bytes).to.equal(80);
        expect(limited.gaps.limitReached).to.equal(true);
        // where it stopped - the first file not read
        expect(limited.gaps.limitAt).to.equal('b.0/3.json');
        const unlimited = await readFiles(['a.0', 'b.0'], fake(storages, { maxTotalBytes: 0 }));
        expect(unlimited.places.size).to.equal(3);
        expect(unlimited.gaps.limitReached).to.equal(false);
    });

    it('counts files and bytes per storage', async () => {
        const { perStorage, bytes } = await readFiles(
            ['a.0', 'b.0', 'empty.0'],
            fake({ 'a.0': { '1.json': 'xx', '2.json': 'xxx' }, 'b.0': { '3.json': 'x' }, 'empty.0': {} }),
        );
        expect([...perStorage.entries()]).to.deep.equal([
            ['a.0', { files: 2, bytes: 5 }],
            ['b.0', { files: 1, bytes: 1 }],
        ]);
        expect(bytes).to.equal(6);
    });

    it(`names at most ${MAX_LISTED} skipped files - the count stays exact`, async () => {
        const many: Tree = {};
        for (let i = 0; i < MAX_LISTED + 5; i++) {
            many[`${i}.json`] = 'x'.repeat(20);
        }
        const { gaps } = await readFiles(['a.0'], fake({ 'a.0': many }, { maxFileBytes: 10 }));
        expect(gaps.tooLarge).to.equal(MAX_LISTED + 5);
        expect(gaps.skipped.length).to.equal(MAX_LISTED);
    });

    it('reads the text types only', () => {
        for (const name of ['a.json', 'a.js', 'a.mjs', 'a.cjs', 'a.ts', 'a.html', 'a.yaml', 'a.ini', 'a.conf']) {
            expect(TEXT_FILE.test(name), name).to.equal(true);
        }
        for (const name of ['a.png', 'a.svg', 'a.css', 'a.zip', 'a.db', 'a.json.bak']) {
            expect(TEXT_FILE.test(name), name).to.equal(false);
        }
    });

    it('stops when the reading is cancelled', async () => {
        let calls = 0;
        const io = fake({ 'a.0': { '1.json': 'x', '2.json': 'y' } });
        io.checkCancel = () => {
            if (++calls > 2) {
                throw new Error('cancelled');
            }
        };
        let error: unknown;
        try {
            await readFiles(['a.0'], io);
        } catch (e) {
            error = e;
        }
        expect((error as Error)?.message).to.equal('cancelled');
        expect(io.read.length).to.be.below(2);
    });

    it('reports the progress', async () => {
        const seen: number[] = [];
        const io = fake({ 'a.0': { '1.json': 'x', '2.json': 'y' } });
        io.onProgress = n => seen.push(n);
        await readFiles(['a.0'], io);
        expect(seen).to.deep.equal([1, 2]);
    });

    it('leaves out storages, folders and files of the setting without opening them', async () => {
        const io = fake({
            vis: { 'app.js': 'x' },
            'icons-mfd': { 'a.json': 'x' },
            'vis.0': {
                main: { 'vis-views.json': 'a.0.b', lib: { 'jquery.min.js': 'x' } },
                old: { 'v1.json': 'x', deeper: { 'v2.json': 'x' } },
            },
        });
        const opened: string[] = [];
        const readDir = io.readDir;
        io.readDir = (storage, dir) => {
            opened.push(dir ? `${storage}/${dir}` : storage);
            return readDir(storage, dir);
        };
        io.exclude = parseExclude('vis\nicons-*\n**/*.min.js\nvis.0/old/**\nnothing-here');
        const { places, gaps } = await readFiles(['vis', 'icons-mfd', 'vis.0'], io);
        expect([...places.keys()]).to.deep.equal(['vis.0/main/vis-views.json']);
        expect(opened).to.deep.equal(['vis.0', 'vis.0/main', 'vis.0/main/lib']);
        expect(gaps.excluded).to.deep.equal([
            { pattern: 'vis', storages: 1, folders: 0, files: 0 },
            { pattern: 'icons-*', storages: 1, folders: 0, files: 0 },
            { pattern: '**/*.min.js', storages: 0, folders: 0, files: 1 },
            { pattern: 'vis.0/old/**', storages: 0, folders: 1, files: 0 },
            { pattern: 'nothing-here', storages: 0, folders: 0, files: 0 },
        ]);
        expect(gaps.tooLarge + gaps.unreadable + gaps.tooDeep).to.equal(0);
    });

    it('leaves out nothing without patterns', async () => {
        const { places, gaps } = await readFiles(['vis'], fake({ vis: { 'app.js': 'x' } }));
        expect(places.size).to.equal(1);
        expect(gaps.excluded).to.deep.equal([]);
    });
});
