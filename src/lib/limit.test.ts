import { expect } from 'chai';
import { mapLimit } from './limit';

/**
 * Waits a bit
 *
 * @param ms - milliseconds
 */
const wait = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

describe('limit', () => {
    // point 9 of the review: the objects of the hits are read at the same time, but not all at once
    it('runs at most `limit` at the same time and keeps the order', async () => {
        let running = 0;
        let most = 0;
        const result = await mapLimit([30, 10, 20, 5, 15, 25], 3, async (ms, i) => {
            running++;
            most = Math.max(most, running);
            await wait(ms);
            running--;
            return `${i}:${ms}`;
        });
        expect(result).to.deep.equal(['0:30', '1:10', '2:20', '3:5', '4:15', '5:25']);
        expect(most).to.equal(3);
    });

    // no measured time: it depends on the load of the CI runner
    it('does not work one after the other', async () => {
        let started = 0;
        let allStarted!: () => void;
        const all = new Promise<void>(resolve => (allStarted = resolve));
        // no work ends before all have started - one after the other would run into the timeout of the test
        await mapLimit([1, 2, 3, 4], 4, () => {
            if (++started === 4) {
                allStarted();
            }
            return all;
        });
        expect(started).to.equal(4);
    });

    it('handles no items and a limit below 1', async () => {
        expect(await mapLimit([], 5, () => Promise.resolve(1))).to.deep.equal([]);
        expect(await mapLimit([1, 2], 0, n => Promise.resolve(n * 2))).to.deep.equal([2, 4]);
    });

    it('passes an error on', async () => {
        let error: unknown;
        try {
            await mapLimit([1, 2, 3], 2, n => (n === 2 ? Promise.reject(new Error('broken')) : Promise.resolve(n)));
        } catch (e) {
            error = e;
        }
        expect((error as Error).message).to.equal('broken');
    });
});
