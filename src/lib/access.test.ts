import { expect } from 'chai';
import { isAdminUser, isAllowedSender, isCommand, userRefusal } from './access';

describe('access', () => {
    it('only the admin may send', () => {
        expect(isAllowedSender('system.adapter.admin.0')).to.equal(true);
        expect(isAllowedSender('system.adapter.javascript.0')).to.equal(false);
        expect(isAllowedSender(undefined)).to.equal(false);
    });

    it('only administrators may ask', () => {
        const members = ['system.user.admin', 'system.user.anna'];
        expect(isAdminUser('system.user.anna', members)).to.equal(true);
        expect(isAdminUser('system.user.admin', [])).to.equal(true);
        expect(isAdminUser('system.user.guest', members)).to.equal(false);
        expect(isAdminUser(undefined, members)).to.equal(false);
        expect(isAdminUser(42, members)).to.equal(false);
    });

    // point 2 of the review: the rights of the user logged in to the admin
    it('refuses users that are no administrators, and requests without a user', () => {
        const members = ['system.user.anna'];
        expect(userRefusal('system.user.anna', members)).to.equal(undefined);
        expect(userRefusal('system.user.admin', members)).to.equal(undefined);
        expect(userRefusal('system.user.guest', members)).to.equal('FORBIDDEN');
        expect(userRefusal(undefined, members)).to.equal('NO_USER');
        expect(userRefusal('', members)).to.equal('NO_USER');
    });

    // point 10 of the review: only the own commands, whatever the message says
    it('takes only the own commands', () => {
        const handlers = { search: 1, status: 2 };
        expect(isCommand(handlers, 'search')).to.equal(true);
        for (const command of ['toString', 'constructor', '__proto__', 'hasOwnProperty', 'drop', '', 42, undefined]) {
            expect(isCommand(handlers, command), String(command)).to.equal(false);
        }
    });
});
