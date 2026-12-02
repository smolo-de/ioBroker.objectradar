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
            { path: 'native.members[1].id', info: 'setIfTrue: 21 · delay: 0' },
        ]);
    });

    it('finds members of an enum and alias read/write', () => {
        expect(findPaths({ common: { members: ['a.0.x', 'a.0.y'] } }, 'a.0.y')).to.deep.equal([
            { path: 'common.members[1]', info: undefined },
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
});
