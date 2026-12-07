import { expect } from 'chai';
import { REDACTED, isSecretKey, redactObject, redactSecrets, redactText } from './redact';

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

    it('finds secrets by numbered and compound names, not by names that only describe them', () => {
        for (const key of ['password1', 'api_key_2', 'accessTokenValue', 'passwordHash', 'mqttSecretKey', 'useAuth']) {
            expect(isSecretKey(key), key).to.equal(true);
        }
        for (const key of ['passwordLength', 'tokenStateId', 'secretFile', 'tokenUrl', 'author', 'username']) {
            expect(isSecretKey(key), key).to.equal(false);
        }
    });

    it('replaces passwords in URLs and keeps switches', () => {
        expect(
            redactSecrets({ url: 'mqtt://user:geheim@host:1883', useAuth: true, other: 'http://host/a:b@c' }),
        ).to.deep.equal({ url: `mqtt://user:${REDACTED}@host:1883`, useAuth: true, other: 'http://host/a:b@c' });
    });
});

describe('redactText', () => {
    it('masks settings named like a secret in scripts and files', () => {
        expect(redactText('const password = "geheim";')).to.equal(`const password = "${REDACTED}";`);
        expect(redactText(`{ "apiKey": 'abc123', "user": "me" }`)).to.equal(
            `{ "apiKey": '${REDACTED}', "user": "me" }`,
        );
        expect(redactText('TOKEN=abc123 # comment')).to.equal(`TOKEN=${REDACTED} # comment`);
        expect(redactText('mqtt_password: s3cr3t')).to.equal(`mqtt_password: ${REDACTED}`);
    });

    it('masks passwords in URLs and tokens of HTTP headers', () => {
        expect(redactText("connect('mqtt://user:geheim@host')")).to.equal(`connect('mqtt://user:${REDACTED}@host')`);
        expect(redactText("headers: { Authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.x' }")).to.equal(
            `headers: { Authorization: 'Bearer ${REDACTED}' }`,
        );
    });

    it('keeps the searched ID, switches and code that compares', () => {
        expect(redactText('const tokenState = "zigbee.0.token";', 'zigbee.0.token')).to.equal(
            'const tokenState = "zigbee.0.token";',
        );
        expect(redactText('{ "token": "hm-rpc.0.ABC.1.STATE" }', 'hm-rpc.0.ABC.1.STATE')).to.equal(
            '{ "token": "hm-rpc.0.ABC.1.STATE" }',
        );
        expect(redactText('auth: true, pin: null')).to.equal('auth: true, pin: null');
        expect(redactText('if (password === input) {')).to.equal('if (password === input) {');
        expect(redactText("setState('javascript.0.x', 1);")).to.equal("setState('javascript.0.x', 1);");
    });
});
