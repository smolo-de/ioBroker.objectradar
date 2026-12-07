/** Group whose members may use the tab */
export const ADMIN_GROUP = 'system.group.administrator';

/** User that is always an administrator */
const ADMIN_USER = 'system.user.admin';

/**
 * Only the admin (the tab) may ask the adapter - the answers show the content of all objects
 *
 * @param from - sender of a message
 */
export function isAllowedSender(from: string | undefined): boolean {
    return typeof from === 'string' && /^system\.adapter\.admin\.\d+$/.test(from);
}

/**
 * The user logged in to the admin may see what the adapter reads: all objects, scripts and files are
 * read as the system, so only administrators may ask - a user with fewer rights would otherwise see
 * more through the tab than the admin shows them.
 *
 * @param user - user of the message, e.g. system.user.admin
 * @param adminMembers - members of system.group.administrator
 */
export function isAdminUser(user: unknown, adminMembers: readonly string[]): boolean {
    return typeof user === 'string' && (user === ADMIN_USER || adminMembers.includes(user));
}

/**
 * The command is one of the adapter - its own commands only, not `toString` & co. of every object
 *
 * @param handlers - commands of the adapter
 * @param command - command of the message
 */
export function isCommand(handlers: object, command: unknown): command is string {
    return typeof command === 'string' && Object.hasOwn(handlers, command);
}

/** Why a user is refused */
export type UserRefusal = 'NO_USER' | 'FORBIDDEN';

/**
 * Why the user of a message may not ask - undefined if they may. Without a user (admin older than
 * 8.1.0, js-controller older than 7.2.5) the rights cannot be checked, so nobody is let in.
 *
 * @param user - user of the message
 * @param adminMembers - members of system.group.administrator
 */
export function userRefusal(user: unknown, adminMembers: readonly string[]): UserRefusal | undefined {
    if (user === undefined || user === null || user === '') {
        return 'NO_USER';
    }
    return isAdminUser(user, adminMembers) ? undefined : 'FORBIDDEN';
}
