import { expect } from 'chai';
import { countBy, duration, formatCounts, size, storageOf } from './summary';

describe('summary', () => {
    it('counts values, the most frequent first', () => {
        expect(countBy(['state', 'channel', 'state', 'device', 'state', 'channel'])).to.deep.equal([
            ['state', 3],
            ['channel', 2],
            ['device', 1],
        ]);
        expect(countBy([])).to.deep.equal([]);
    });

    it('writes counts for the log and sums up the rest', () => {
        expect(formatCounts([])).to.equal('none');
        expect(
            formatCounts([
                ['script', 12],
                ['alias', 3],
            ]),
        ).to.equal('script 12, alias 3');
        expect(
            formatCounts(
                [
                    ['a', 5],
                    ['b', 4],
                    ['c', 2],
                    ['d', 1],
                ],
                2,
            ),
        ).to.equal('a 5, b 4, 2 more with 3');
    });

    it('finds the storage of a file', () => {
        expect(storageOf('vis-2.0/main/vis-views.json')).to.equal('vis-2.0');
        expect(storageOf('lovelace.0')).to.equal('lovelace.0');
    });

    it('writes durations readably', () => {
        expect(duration(850)).to.equal('850 ms');
        expect(duration(12_340)).to.equal('12.3 s');
        expect(duration(125_000)).to.equal('2 min 5 s');
    });

    it('writes sizes readably', () => {
        expect(size(850)).to.equal('850 B');
        expect(size(12 * 1024)).to.equal('12 KB');
        expect(size(3.4 * 1048576)).to.equal('3.4 MB');
    });
});
