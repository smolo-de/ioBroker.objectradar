/*
 * State of the tab that is kept in the browser - the admin removes the tab when another tab
 * is opened, so everything would start again without it.
 */

import React from 'react';

const PREFIX = 'objectradar.';

/**
 * Reads a stored value
 *
 * @param key - key without prefix
 * @param fallback - value if nothing is stored
 */
export function readStored<T>(key: string, fallback: T): T {
    try {
        const v = localStorage.getItem(PREFIX + key);
        return v === null ? fallback : (JSON.parse(v) as T);
    } catch {
        return fallback;
    }
}

/**
 * Stores a value
 *
 * @param key - key without prefix
 * @param value - value (JSON)
 */
export function writeStored(key: string, value: unknown): void {
    try {
        localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
        // no storage
    }
}

/** Largest value kept for the session (characters of JSON) - the storage of the browser is small */
const MAX_SESSION_CHARS = 3_000_000;

/**
 * Reads a value of this browser tab: content shown at once when coming back to the tab, until the
 * adapter has answered
 *
 * @param key - key without prefix
 */
export function readSession<T>(key: string): T | undefined {
    try {
        const v = sessionStorage.getItem(PREFIX + key);
        return v === null ? undefined : (JSON.parse(v) as T);
    } catch {
        return undefined;
    }
}

/**
 * Keeps a value for this browser tab (too large: removed)
 *
 * @param key - key without prefix
 * @param value - value (JSON), undefined removes it
 */
export function writeSession(key: string, value: unknown): void {
    try {
        const text = value === undefined ? undefined : JSON.stringify(value);
        if (text === undefined || text.length > MAX_SESSION_CHARS) {
            sessionStorage.removeItem(PREFIX + key);
        } else {
            sessionStorage.setItem(PREFIX + key, text);
        }
    } catch {
        // no storage or full
    }
}

/**
 * useState that is kept in the browser
 *
 * @param key - key without prefix
 * @param fallback - first value
 */
export function useStored<T>(key: string, fallback: T): [T, React.Dispatch<React.SetStateAction<T>>] {
    const [value, setValue] = React.useState<T>(() => readStored(key, fallback));
    React.useEffect(() => writeStored(key, value), [key, value]);
    return [value, setValue];
}

/**
 * Keeps the scroll position of an element and gives it back once the content is high enough
 *
 * @param key - key without prefix
 * @param ref - scrolled element
 * @param isReady - content is complete (nothing loading): restore now or never - asked after the render
 * @param deps - changes of the content
 */
export function useStoredScroll(
    key: string,
    ref: React.RefObject<HTMLElement | null>,
    isReady: () => boolean,
    deps: unknown[],
): void {
    const pending = React.useRef<number | undefined>(readStored<number>(key, 0) || undefined);

    React.useEffect(() => {
        const el = ref.current;
        if (!el) {
            return;
        }
        let timer: ReturnType<typeof setTimeout> | undefined;
        const onScroll = (): void => {
            if (pending.current !== undefined) {
                return;
            }
            clearTimeout(timer);
            timer = setTimeout(() => writeStored(key, el.scrollTop), 200);
        };
        el.addEventListener('scroll', onScroll);
        return () => {
            clearTimeout(timer);
            el.removeEventListener('scroll', onScroll);
        };
    }, [key, ref]);

    React.useLayoutEffect(() => {
        const el = ref.current;
        const top = pending.current;
        if (!el || top === undefined) {
            return;
        }
        const ready = isReady();
        if (el.scrollHeight - el.clientHeight >= top || ready) {
            el.scrollTop = top;
            if (ready) {
                pending.current = undefined;
            }
        }
    }, deps);
}
