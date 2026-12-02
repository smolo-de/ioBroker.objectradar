import { expect } from 'chai';
import { REDACTED, isSecretKey, redactObject, redactSecrets } from './redact';

describe('redactSecrets', () => {
    it('replaces secrets by the name of the setting', () => {
        expect(
            redactSecrets({ user: 'me', password: 'geheim', apiKey: 'abc', nested: { token: 'x', id: 'a.0.b' } }),
        ).to.deep.equal({ user: 'me', password: REDACTED, apiKey: REDACTED, nested: { token: REDACTED, id: 'a.0.b' } });
    });

    it('keeps IDs, empty values and settings that only look similar', () => {
        expect(redactSecrets({ password: '', oid: 'hm-rpc.0.ABC.1.STATE', passwordLength: 8 })).to.deep.equal({
            password: '',
            oid: 'hm-rpc.0.ABC.1.STATE',
            passwordLength: 8,
        });
        expect(isSecretKey('keyword')).to.equal(false);
        expect(isSecretKey('clientSecret')).to.equal(true);
    });

    it('replaces the settings an instance protects itself', () => {
        const obj = {
            _id: 'system.adapter.x.0',
            type: 'instance',
            common: { name: 'x' },
            native: { botKey: 'secret-value', users: ['a'], stateId: 'x.0.y' },
            protectedNative: ['botKey'],
            encryptedNative: ['users'],
        } as unknown as ioBroker.Object;
        expect(redactObject(obj).native).to.deep.equal({ botKey: REDACTED, users: REDACTED, stateId: 'x.0.y' });
    });
});
