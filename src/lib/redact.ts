/*
 * Secrets never leave the adapter: passwords, tokens and keys in the settings of other adapters
 * are replaced before an object is searched or shown, and the lines shown around a use in scripts
 * and files are masked too. The adapter reads all objects and files as the system - without this a
 * user of the tab could see secrets the admin would hide from them.
 */

/** Shown instead of a secret */
export const REDACTED = '***';

/** Words that name a secret */
const SECRET_WORD =
    'pass(?:word|wort|phrase)?|pwd|secret|token|api[-_]?key|private[-_]?key|client[-_]?secret|auth|credentials?|certificate|cert|pin';

/** Name ends with a secret word, maybe numbered: `password`, `userPassword`, `password1`, `api_key_2` */
const SECRET_KEY = new RegExp(`(?:${SECRET_WORD})[-_]?\\d*$`, 'i');

/** Name contains a word that is a secret anywhere: `accessTokenValue`, `passwordHash` */
const SECRET_PART = /password|passwort|passphrase|secret|token|api[-_]?key|private[-_]?key|credential/i;

/** …unless the name says it only describes the secret: `passwordLength`, `tokenStateId`, `secretFile` */
const SECRET_META =
    /(?:length|len|min|max|count|type|expires?|expiry|time|ttl|url|uri|enabled|required|id|ids|oid|state|file|path|name)$/i;

/** Password in a URL: `mqtt://user:password@host` */
const URL_CREDENTIALS = /\b([a-z][a-z0-9+.-]*:\/\/[^\s:@/'"`]*):([^\s@/'"`]+)@/gi;

/** Token of an HTTP header: `Bearer eyJ…` */
const BEARER = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/-]{8,}=*/g;

/** `name: "value"`, `"name" = 'value'`, … in a text */
const QUOTED_SETTING = /(["']?)([\w$-]+)\1(\s*[:=]\s*)(["'`])((?:\\.|(?!\4)[^\\\n])*)\4/g;

/** `name = value` without quotes, e.g. in .env, .ini or YAML files */
const PLAIN_SETTING = /\b([\w$-]+)(\s*[:=]\s*)(?![=>])([^\s'"`,;(){}[\]]+)/g;

/**
 * Value is a secret by the name of its setting
 *
 * @param key - name of the setting
 */
export function isSecretKey(key: string): boolean {
    return SECRET_KEY.test(key) || (SECRET_PART.test(key) && !SECRET_META.test(key));
}

/**
 * Text with the passwords of URLs replaced
 *
 * @param text - text
 */
export function redactUrls(text: string): string {
    return text.replace(URL_CREDENTIALS, `$1:${REDACTED}@`);
}

/**
 * Text (a line of a script or file) with secrets replaced: settings named like a secret, passwords in
 * URLs and tokens of HTTP headers
 *
 * @param text - text
 * @param keep - a value containing this stays (the searched ID - else the found use is hidden)
 */
export function redactText(text: string, keep = ''): string {
    const hidden = (value: string): boolean =>
        value !== '' && !/^(true|false|null|undefined)$/.test(value) && !(keep && value.includes(keep));
    return redactUrls(text)
        .replace(BEARER, `$1 ${REDACTED}`)
        .replace(QUOTED_SETTING, (all, q: string, name: string, sep: string, quote: string, value: string) =>
            isSecretKey(name) && hidden(value) ? `${q}${name}${q}${sep}${quote}${REDACTED}${quote}` : all,
        )
        .replace(PLAIN_SETTING, (all, name: string, sep: string, value: string) =>
            isSecretKey(name) && value !== REDACTED && hidden(value) ? `${name}${sep}${REDACTED}` : all,
        );
}

/**
 * Copy of a value with all secrets replaced
 *
 * @param value - common/native/… of an object
 * @param extra - further names of secret settings (protectedNative/encryptedNative of an instance)
 */
export function redactSecrets<T>(value: T, extra: string[] = []): T {
    const named = new Set(extra);
    const walk = (v: unknown): unknown => {
        if (Array.isArray(v)) {
            return v.map(walk);
        }
        if (typeof v === 'string') {
            return redactUrls(v);
        }
        if (v && typeof v === 'object') {
            const out: Record<string, unknown> = {};
            for (const [k, item] of Object.entries(v as Record<string, unknown>)) {
                const secret = named.has(k) || isSecretKey(k);
                // an empty secret shows that nothing is set, a switch (useAuth: true) is none either
                out[k] =
                    secret && item !== '' && item !== null && item !== undefined && typeof item !== 'boolean'
                        ? REDACTED
                        : walk(item);
            }
            return out;
        }
        return v;
    };
    return walk(value) as T;
}

/**
 * Object with all secrets replaced - including the ones an instance names itself
 *
 * @param obj - ioBroker object
 */
export function redactObject(obj: ioBroker.Object): ioBroker.Object {
    const own = obj as { protectedNative?: unknown; encryptedNative?: unknown };
    const extra = [own.protectedNative, own.encryptedNative].flatMap(list =>
        Array.isArray(list) ? list.filter((k): k is string => typeof k === 'string') : [],
    );
    return {
        ...obj,
        common: redactSecrets(obj.common, extra),
        native: redactSecrets(obj.native, extra),
    } as ioBroker.Object;
}
