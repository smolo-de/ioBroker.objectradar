import { expect } from 'chai';
import type { FileGaps } from './files';
import {
    countBy,
    duration,
    filesLog,
    formatCounts,
    listLines,
    MAX_LOG_LINES,
    objectsLog,
    size,
    type FilesSummary,
} from './summary';

/**
 * Summary of a reading with the given gaps
 *
 * @param gaps - what was missed
 */
function summary(gaps: Partial<FileGaps> = {}): FilesSummary {
    return {
        ms: 21_700,
        files: 9,
        bytes: 3 * 1048576,
        perStorage: new Map([
            ['javascript.0', { files: 2, bytes: 100 * 1024 }],
            ['vis', { files: 1, bytes: 2 * 1048576 }],
            ['a.0', { files: 1, bytes: 10 }],
            ['b.0', { files: 1, bytes: 10 }],
            ['c.0', { files: 1, bytes: 10 }],
            ['d.0', { files: 1, bytes: 5 }],
            ['e.0', { files: 2, bytes: 5 }],
        ]),
        gaps: { tooLarge: 0, unreadable: 0, tooDeep: 0, limitReached: false, skipped: [], excluded: [], ...gaps },
        maxFileKb: 5120,
        maxFileKbLimit: 102400,
        maxTotalMb: 200,
    };
}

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

    it('splits a long list into lines', () => {
        expect(listLines('storages', [])).to.deep.equal([]);
        expect(listLines('storages', ['a', 'b'])).to.deep.equal(['- storages: a, b']);
        expect(listLines('storages', ['a', 'b', 'c', 'd', 'e'], 2)).to.deep.equal([
            '- storages 1-2 of 5: a, b',
            '- storages 3-4 of 5: c, d',
            '- storages 5-5 of 5: e',
        ]);
    });

    it('writes the objects read in short lines', () => {
        expect(
            objectsLog(
                17_900,
                85,
                [
                    ['state', 10],
                    ['channel', 2],
                ],
                [['script', 3]],
            ),
        ).to.deep.equal([
            'Objects read in 17.9 s (85 blocks): 12 objects, 3 searchable',
            '- objects by type: state 10, channel 2',
            '- searchable by kind: script 3',
        ]);
    });

    it('names what each pattern of the setting left out', () => {
        const { info } = filesLog(
            summary({
                excluded: [
                    { pattern: 'icons-*', storages: 4, folders: 0, files: 0 },
                    { pattern: '**/*.min.js', storages: 0, folders: 1, files: 140 },
                    { pattern: 'vis', storages: 1, folders: 0, files: 0 },
                    { pattern: 'old/**', storages: 0, folders: 0, files: 0 },
                ],
            }),
        );
        expect(info.filter(l => l.includes('left out'))).to.deep.equal([
            '- left out by setting: icons-* (4 storages)',
            '- left out by setting: **/*.min.js (1 folder, 140 files)',
            '- left out by setting: vis (1 storage)',
            '- left out by setting: old/** (matched nothing)',
        ]);
    });

    it('writes the files read with the largest storages first', () => {
        const { info, warn } = filesLog(summary());
        expect(info).to.deep.equal([
            'Files read in 21.7 s: 9 files, 3.0 MB from 7 storages',
            '- storage vis: 1 files, 2.0 MB',
            '- storage javascript.0: 2 files, 100 KB',
            '- storage a.0: 1 files, 10 B',
            '- storage b.0: 1 files, 10 B',
            '- storage c.0: 1 files, 10 B',
            '- 2 more storages: 3 files, 10 B',
        ]);
        expect(warn).to.deep.equal([]);
    });

    it('names every skipped file and the value the setting needs', () => {
        const { info } = filesLog(
            summary({
                tooLarge: 2,
                unreadable: 1,
                skipped: [
                    { location: 'vis/lib/big.js', reason: 'tooLarge', size: 6 * 1048576 + 1 },
                    { location: 'vis/lib/other.js', reason: 'tooLarge', size: 5.5 * 1048576 },
                    { location: 'vis.0/broken.json', reason: 'unreadable' },
                ],
            }),
        );
        expect(info.slice(7)).to.deep.equal([
            '- skipped as too large: vis/lib/big.js (6.0 MB)',
            '- skipped as too large: vis/lib/other.js (5.5 MB)',
            '- not readable: vis.0/broken.json',
            '- to read them, set "Skip files larger than … KB" in the settings of the instance to at least 6145 (now 5120)',
        ]);
    });

    it(`names at most ${MAX_LOG_LINES} files and counts the rest`, () => {
        const skipped = Array.from({ length: MAX_LOG_LINES + 3 }, (_, i) => ({
            location: `vis/${i}.js`,
            reason: 'tooLarge' as const,
            size: 6 * 1048576,
        }));
        const { info } = filesLog(summary({ tooLarge: MAX_LOG_LINES + 30, skipped }));
        expect(info.filter(l => l.startsWith('- skipped as too large')).length).to.equal(MAX_LOG_LINES);
        expect(info).to.include('- … and 30 more files too large');
    });

    it('says when no value of the setting is high enough', () => {
        const { info } = filesLog(
            summary({ tooLarge: 1, skipped: [{ location: 'x.0/huge.json', reason: 'tooLarge', size: 200 * 1048576 }] }),
        );
        expect(info.at(-1)).to.equal(
            '- the largest has 200.0 MB - more than "Skip files larger than … KB" allows (102400)',
        );
    });

    it('warns where the limit for all files stopped the reading', () => {
        const { warn } = filesLog(summary({ limitReached: true, limitAt: 'vis/lib/x.js' }));
        expect(warn).to.deep.equal([
            'Reading the files stopped at the limit of 200 MB for all files, at vis/lib/x.js - the files after it are not searched',
            '- to search them, set "Stop reading files at … MB for all files together" in the settings of the instance higher or to 0 (no limit)',
        ]);
    });
});
