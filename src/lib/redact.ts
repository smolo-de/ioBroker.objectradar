/*
 * Secrets never leave the adapter: passwords, tokens and keys in the settings of other adapters
 * are replaced before an object is searched or shown. The adapter reads all objects as the
 * system - without this a user of the tab could see secrets the admin would hide from them.
 */

/** Shown instead of a secret */
export const REDACTED = '***';

/** Names of settings that hold a secret */
const SECRET_KEY =
    /(pass(word|wort|phrase)?|pwd|secret|token|api[-_]?key|private[-_]?key|client[-_]?secret|auth|credential|certificate|cert|pin)$/i;

/**
 * Value is a secret by the name of its setting
 *
 * @param key - name of the setting
 */
export function isSecretKey(key: string): boolean {
    return SECRET_KEY.test(key);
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
        if (v && typeof v === 'object') {
            const out: Record<string, unknown> = {};
            for (const [k, item] of Object.entries(v as Record<string, unknown>)) {
                const secret = named.has(k) || isSecretKey(k);
                // an empty secret shows that nothing is set - that is no secret
                out[k] = secret && item !== '' && item !== null && item !== undefined ? REDACTED : walk(item);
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
