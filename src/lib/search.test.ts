import { expect } from 'chai';
import { dynamicPositions, findUses, idPositions, kindOfObject, parentPaths, type Place } from './search';

describe('search', () => {
    it('finds an ID only as a whole ID', () => {
        expect(idPositions("getState('x.0.a.1')", 'x.0.a.1')).to.have.length(1);
        expect(idPositions("getState('x.0.a.10')", 'x.0.a.1')).to.have.length(0);
        expect(idPositions("getState('ax.0.a.1')", 'x.0.a.1')).to.have.length(0);
        expect(idPositions('see x.0.a.1. Then', 'x.0.a.1')).to.have.length(1);
        expect(idPositions('x.0.a.1.sub', 'x.0.a.1')).to.have.length(0);
    });
    it('finds parent paths in built IDs, wildcards and regexes', () => {
        expect(dynamicPositions("getState('hm-rpc.0.' + dev + '.STATE')", 'hm-rpc.0')).to.have.length(1);
        expect(dynamicPositions('on(`zigbee.0.${dev}.state`)', 'zigbee.0')).to.have.length(1);
        expect(dynamicPositions("$('zigbee.0.*')", 'zigbee.0')).to.have.length(1);
        expect(dynamicPositions('on(/^zigbee\\.0\\..*\\.state$/)', 'zigbee.0')).to.have.length(1);
        expect(dynamicPositions("getState('zigbee.0.lamp.state')", 'zigbee.0')).to.have.length(0);
    });
    it('parent paths start at adapter.instance.x', () => {
        expect(parentPaths('a.0.b.c.d')).to.deep.equal(['a.0.b.c', 'a.0.b']);
    });
    it('lists exact uses with line and snippet, possible ones after them', () => {
        const places: Place[] = [
            { kind: 'script', location: 'script.js.s1', text: "// x\nsetState('z.0.dev.on', true);" },
            { kind: 'script', location: 'script.js.s2', text: "const d = 'z.0.dev.' + name;" },
            { kind: 'alias', location: 'alias.0.lamp', text: '{"id":"z.0.dev.on"}' },
            { kind: 'object', location: 'z.0.dev.on', text: 'z.0.dev.on' },
        ];
        const hits = findUses('z.0.dev.on', places, { possible: true });
        expect(hits.map(h => [h.location, h.possible])).to.deep.equal([
            ['script.js.s1', undefined],
            ['alias.0.lamp', undefined],
            ['script.js.s2', 'z.0.dev'],
        ]);
        expect(hits[0].snippets).to.deep.equal([{ line: 2, text: "setState('z.0.dev.on', true);" }]);
        expect(findUses('z.0.dev.on', places)).to.have.length(2);
    });
    it('kinds of objects', () => {
        expect(kindOfObject('script.js.a', 'script')).to.equal('script');
        expect(kindOfObject('alias.0.a', 'state')).to.equal('alias');
        expect(kindOfObject('hm-rpc.0.a', 'state')).to.equal(undefined);
        expect(kindOfObject('scene.0.a', 'state')).to.equal('scene');
        expect(kindOfObject('lovelace.0.configuration', 'config')).to.equal('lovelace');
    });
});
