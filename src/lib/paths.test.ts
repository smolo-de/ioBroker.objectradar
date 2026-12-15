import { expect } from 'chai';
import { findPaths, lovelaceTrail } from './paths';

describe('findPaths', () => {
    it('finds the path and the values next to the ID', () => {
        const scene = {
            native: {
                members: [
                    { id: 'a.0.x', setIfTrue: true, delay: 0 },
                    { id: 'a.0.y', setIfTrue: 21, delay: 0 },
                ],
            },
        };
        expect(findPaths(scene, 'a.0.y')).to.deep.equal([
            {
                path: 'native.members[1].id',
                info: 'setIfTrue: 21 · delay: 0',
                source: '{"id":"a.0.y","setIfTrue":21,"delay":0}',
            },
        ]);
    });

    it('finds members of an enum and alias read/write', () => {
        expect(findPaths({ common: { members: ['a.0.x', 'a.0.y'] } }, 'a.0.y')).to.deep.equal([
            { path: 'common.members[1]', info: undefined, source: '["a.0.x","a.0.y"]' },
        ]);
        expect(findPaths({ alias: { id: { read: 'a.0.x', write: 'a.0.y' } } }, 'a.0.y')[0].path).to.equal(
            'alias.id.write',
        );
    });

    it('only finds whole IDs and cuts long texts around the ID', () => {
        expect(findPaths({ a: 'a.0.x10' }, 'a.0.x')).to.deep.equal([]);
        const hit = findPaths({ content: `${'x '.repeat(50)}{{ a.0.x }}${' y'.repeat(50)}` }, 'a.0.x')[0];
        expect(hit.path).to.equal('content');
        expect(hit.excerpt).to.match(/^….*a\.0\.x.*…$/);
    });
});

describe('lovelaceTrail', () => {
    const config = {
        views: [
            {
                title: 'Wohnzimmer',
                path: 'wohnzimmer',
                cards: [
                    { type: 'entities', entities: ['switch.a'] },
                    { type: 'vertical-stack', cards: [{ type: 'thermostat', entity: 'climate.b' }] },
                ],
            },
        ],
    };

    it('finds page and cards', () => {
        expect(lovelaceTrail(config, 'native.views[0].cards[1].cards[0].entity')).to.deep.equal({
            view: { index: 0, title: 'Wohnzimmer', path: 'wohnzimmer' },
            cards: ['vertical-stack', 'thermostat'],
        });
        expect(lovelaceTrail(config, 'native.views[0].cards[0].entities[0]')?.cards).to.deep.equal(['entities']);
    });

    it('ignores other paths', () => {
        expect(lovelaceTrail(config, 'native.title')).to.equal(undefined);
        expect(lovelaceTrail(config, 'native.views[5].cards[0]')).to.equal(undefined);
    });

    it('every use has its own place in the text - the entry that holds it', () => {
        const config = {
            native: {
                views: [
                    { title: 'A', cards: [{ type: 'entities', entities: [{ entity: 's.x', name: 'Out' }] }] },
                    { title: 'B', cards: [{ type: 'entity', entity: 's.x' }] },
                ],
            },
        };
        const paths = findPaths(config, 's.x');
        expect(paths.map(p => p.path)).to.deep.equal([
            'native.views[0].cards[0].entities[0].entity',
            'native.views[1].cards[0].entity',
        ]);
        expect(paths.map(p => p.source)).to.deep.equal([
            '{"entity":"s.x","name":"Out"}',
            '{"type":"entity","entity":"s.x"}',
        ]);
    });

    it('shortens a long entry around the ID and has no limit itself', () => {
        const big = { before: 'b'.repeat(200), entity: 's.x', after: 'a'.repeat(200) };
        const [hit] = findPaths({ big }, 's.x');
        expect(hit.source).to.match(/^….*"entity":"s\.x".*…$/);
        expect(hit.source!.length).to.be.at.most(162);
        const many = { list: Array.from({ length: 12 }, () => ({ entity: 's.x' })) };
        expect(findPaths(many, 's.x')).to.have.length(12);
    });

    it('shortens a long list around this very place, not around the first similar one', () => {
        const fill = Array.from({ length: 30 }, (_, i) => `other.0.state${i}`);
        const members = ['hm.0.Light1', ...fill, 'hm.0.Light', ...fill, 'last.0.x', 'hm.0.Light'];
        const hits = findPaths({ members }, 'hm.0.Light');
        expect(hits).to.have.length(2);
        expect(hits[0].source).to.match(/^….*"other\.0\.state29","hm\.0\.Light","other\.0\.state0".*…$/);
        expect(hits[1].source).to.match(/^….*"last\.0\.x","hm\.0\.Light"\]$/);
        const entry = { name: 'hm.0.Light', text: 't'.repeat(300), entity: 'hm.0.Light' };
        expect(findPaths({ entry }, 'hm.0.Light').map(h => h.source)).to.satisfy(
            (s: string[]) => s[0].startsWith('{"name":"hm.0.Light"') && s[1].endsWith('"entity":"hm.0.Light"}'),
        );
    });
});
