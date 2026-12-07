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

    it('is faster than one after the other', async () => {
        const started = Date.now();
        await mapLimit([40, 40, 40, 40], 4, ms => wait(ms));
        expect(Date.now() - started).to.be.below(120);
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
