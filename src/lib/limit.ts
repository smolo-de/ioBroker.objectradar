/*
 * Runs async work for many items, but only a few at the same time - faster than one after the other,
 * without flooding the database with hundreds of requests at once.
 */

/**
 * Runs `work` for every item, at most `limit` at the same time; the results keep the order of the items
 *
 * @param items - items
 * @param limit - most items at the same time (at least 1)
 * @param work - work for one item
 */
export async function mapLimit<T, R>(
    items: readonly T[],
    limit: number,
    work: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
    const results: R[] = new Array<R>(items.length);
    let next = 0;
    const worker = async (): Promise<void> => {
        while (next < items.length) {
            const i = next++;
            results[i] = await work(items[i], i);
        }
    };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker));
    return results;
}
