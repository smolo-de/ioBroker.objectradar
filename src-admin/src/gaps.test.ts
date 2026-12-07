import { expect } from 'chai';
import { gapParts } from './gaps';

describe('gaps', () => {
    it('nothing to say when everything was read', () => {
        expect(gapParts(undefined)).to.deep.equal([]);
        expect(gapParts({ tooLarge: 0, unreadable: 0, tooDeep: 0, limitReached: false })).to.deep.equal([]);
    });

    it('names every gap, the limit first', () => {
        expect(gapParts({ tooLarge: 2, unreadable: 1, tooDeep: 3, limitReached: true })).to.deep.equal([
            { key: 'gapLimit' },
            { key: 'gapLarge', n: 2 },
            { key: 'gapUnreadable', n: 1 },
            { key: 'gapDeep', n: 3 },
        ]);
    });
});
