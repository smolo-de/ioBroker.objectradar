import { expect } from 'chai';
import { FIXED_ROOTS, idRanges, MAX_ID, ObjectIndex, readInRanges, type ObjectRow } from './objects';

/**
 * Object as the database holds it
 *
 * @param type - type
 * @param common - common part
 */
const obj = (type: string, common: Record<string, unknown> = {}): ioBroker.Object =>
    ({ type, common, native: {} }) as unknown as ioBroker.Object;

/**
 * Object list of a fake database: startkey and endkey included, like the real one
 *
 * @param ids - all IDs of the database
 * @param calls - gets every request
 */
function fakeList(ids: string[], calls: string[][] = []) {
    return (startkey: string, endkey: string): Promise<ObjectRow[]> => {
        calls.push([startkey, endkey]);
        const rows = ids
            .filter(id => id >= startkey && id <= endkey)
            .sort()
            .map(id => ({ id, doc: obj('state') }));
        return Promise.resolve(rows);
    };
}

// point 8 of the review: objects are read in blocks, not all at once
describe('objects', () => {
    const ids = [
        '0_userdata.0.x',
        'alias.0.lamp',
        'enum.rooms.kitchen',
        'hm-rpc.0.ABC.1.STATE',
        'hm-rpc.0.ABC.1',
        'hue.0.lamp.on',
        'javascript.0.x',
        'script.js.common.test',
        'system.adapter.hm-rpc.0',
        'system.config',
        'zigbee.0.lamp.state',
        // roots that are no adapter and no fixed root
        'Custom.x',
        'myOwnRoot.a',
        '_design/system',
        'äöü.special',
        // an ID that is exactly a boundary
        'hue',
    ];

    it('ranges hold every ID exactly once - also IDs with unknown roots', async () => {
        const seen: string[] = [];
        const ranges = idRanges([...FIXED_ROOTS, 'hm-rpc', 'hue', 'javascript', 'zigbee']);
        await readInRanges(ranges, fakeList(ids), id => seen.push(id));
        expect(seen.sort()).to.deep.equal(ids.filter(id => !id.startsWith('_design/')).sort());
    });

    it('one block per root, contiguous from the first to the last ID', () => {
        const ranges = idRanges(['zigbee', 'alias', 'hue', 'alias', '']);
        expect(ranges).to.deep.equal([
            { startkey: '', endkey: 'alias', last: false },
            { startkey: 'alias', endkey: 'hue', last: false },
            { startkey: 'hue', endkey: 'zigbee', last: false },
            { startkey: 'zigbee', endkey: MAX_ID, last: true },
        ]);
        expect(idRanges([])).to.deep.equal([{ startkey: '', endkey: MAX_ID, last: true }]);
    });

    it('asks the database once per block and stops when cancelled', async () => {
        const calls: string[][] = [];
        const ranges = idRanges(['alias', 'hue', 'zigbee']);
        await readInRanges(ranges, fakeList(ids, calls), () => undefined);
        expect(calls).to.have.length(ranges.length);

        let checks = 0;
        let error: unknown;
        try {
            await readInRanges(
                ranges,
                fakeList(ids),
                () => undefined,
                () => {
                    if (++checks > 2) {
                        throw new Error('cancelled');
                    }
                },
            );
        } catch (e) {
            error = e;
        }
        expect((error as Error).message).to.equal('cancelled');
    });

    it('the index knows type, name, places and rooms - and forgets deleted objects', () => {
        const index = new ObjectIndex('system.adapter.objectradar.0');
        index.update('hm-rpc.0.ABC.1.STATE', obj('state', { name: 'Lamp', unit: '%' }));
        index.update('script.js.test', obj('script', { name: 'Test', source: "on('hm-rpc.0.ABC.1.STATE')" }));
        index.update('enum.rooms.kitchen', obj('enum', { name: 'Kitchen', members: ['hm-rpc.0.ABC'] }));
        index.update('system.adapter.objectradar.0', obj('instance', { name: 'objectradar' }));

        expect(index.ids.get('hm-rpc.0.ABC.1.STATE')).to.deep.equal({
            type: 'state',
            name: 'Lamp',
            unit: '%',
            custom: undefined,
        });
        expect(index.places.get('script.js.test')?.kind).to.equal('script');
        // a normal state names only itself, the own instance is no use
        expect(index.places.has('hm-rpc.0.ABC.1.STATE')).to.equal(false);
        expect(index.places.has('system.adapter.objectradar.0')).to.equal(false);
        expect(index.enums.get('enum.rooms.kitchen')?.members).to.deep.equal(['hm-rpc.0.ABC']);

        index.update('enum.rooms.kitchen', null);
        index.update('script.js.test', undefined);
        expect(index.enums.has('enum.rooms.kitchen')).to.equal(false);
        expect(index.places.has('script.js.test')).to.equal(false);
        expect(index.ids.has('script.js.test')).to.equal(false);
    });
});
