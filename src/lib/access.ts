/**
 * Only the admin (the tab) may ask the adapter - the answers show the content of all objects
 *
 * @param from - sender of a message
 */
export function isAllowedSender(from: string | undefined): boolean {
    return typeof from === 'string' && /^system\.adapter\.admin\.\d+$/.test(from);
}
