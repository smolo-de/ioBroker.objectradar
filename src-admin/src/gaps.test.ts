import { expect } from 'chai';
import { excludedParts, fileSize, gapParts, namedSkips, neededKb, type FileGaps } from './gaps';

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

    const none: FileGaps = { tooLarge: 0, unreadable: 0, tooDeep: 0, limitReached: false, skipped: [] };

    it('names the skipped files when there are fewer than 5', () => {
        const few: FileGaps = {
            ...none,
            tooLarge: 1,
            unreadable: 1,
            skipped: [
                { location: 'vis/big.js', reason: 'tooLarge', size: 6 * 1048576 },
                { location: 'vis.0/x.json', reason: 'unreadable' },
            ],
        };
        expect(namedSkips(few).map(f => f.location)).to.deep.equal(['vis/big.js', 'vis.0/x.json']);
        expect(namedSkips(none)).to.deep.equal([]);
        expect(namedSkips(undefined)).to.deep.equal([]);
        // 5 and more: the counts only
        const many: FileGaps = {
            ...none,
            tooLarge: 5,
            skipped: Array.from({ length: 5 }, (_, i) => ({ location: `v/${i}`, reason: 'tooLarge' as const })),
        };
        expect(namedSkips(many)).to.deep.equal([]);
        // an older adapter without the list
        expect(namedSkips({ tooLarge: 1, unreadable: 0, tooDeep: 0, limitReached: false })).to.deep.equal([]);
    });

    it('finds the value the setting needs for the files too large', () => {
        expect(
            neededKb({
                ...none,
                tooLarge: 2,
                skipped: [
                    { location: 'a', reason: 'tooLarge', size: 6 * 1048576 + 1 },
                    { location: 'b', reason: 'tooLarge', size: 1048576 },
                ],
            }),
        ).to.equal(6145);
        expect(neededKb(none)).to.equal(undefined);
        expect(neededKb({ ...none, tooLarge: 1, skipped: [{ location: 'a', reason: 'tooLarge' }] })).to.equal(
            undefined,
        );
        expect(
            neededKb({ ...none, tooLarge: 1, skipped: [{ location: 'a', reason: 'tooLarge', size: 200 * 1048576 }] }),
        ).to.equal(undefined);
    });

    it('writes sizes readably', () => {
        expect(fileSize(850)).to.equal('850 B');
        expect(fileSize(12 * 1024)).to.equal('12 KB');
        expect(fileSize(3.4 * 1048576)).to.equal('3.4 MB');
    });

    it('sums what the setting left out, without counting it as a gap', () => {
        const gaps: FileGaps = {
            tooLarge: 0,
            unreadable: 0,
            tooDeep: 0,
            limitReached: false,
            excluded: [
                { pattern: 'icons-*', storages: 4, folders: 0, files: 0 },
                { pattern: '**/*.min.js', storages: 0, folders: 0, files: 140 },
                { pattern: 'nothing', storages: 0, folders: 0, files: 0 },
            ],
        };
        expect(excludedParts(gaps)).to.deep.equal([
            { key: 'exStorages', n: 4 },
            { key: 'exFiles', n: 140 },
        ]);
        expect(gapParts(gaps)).to.deep.equal([]);
        expect(excludedParts(undefined)).to.deep.equal([]);
        expect(excludedParts({ ...gaps, excluded: undefined })).to.deep.equal([]);
    });
});
