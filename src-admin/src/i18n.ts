/* Texts of the tab: one file per ioBroker language in i18n/<lang>.json (en is the reference) */

import de from './i18n/de.json';
import en from './i18n/en.json';
import es from './i18n/es.json';
import fr from './i18n/fr.json';
import it from './i18n/it.json';
import nl from './i18n/nl.json';
import pl from './i18n/pl.json';
import pt from './i18n/pt.json';
import ru from './i18n/ru.json';
import uk from './i18n/uk.json';
import zhCn from './i18n/zh-cn.json';

type Texts = typeof en;

/** Key of a text */
export type TextKey = keyof Texts;

/** Languages of ioBroker - the tab follows the language of the system (system.config) */
export const LANGUAGES = ['en', 'de', 'ru', 'pt', 'nl', 'fr', 'it', 'es', 'pl', 'uk', 'zh-cn'] as const;

/** Language of the tab */
export type Language = (typeof LANGUAGES)[number];

const TABLES: Record<Language, Partial<Texts>> = { en, de, ru, pt, nl, fr, it, es, pl, uk, 'zh-cn': zhCn };

/**
 * Language of the system as a language of the tab - unknown ones become English
 *
 * @param lang - common.language of system.config
 */
export function toLanguage(lang: unknown): Language {
    return (LANGUAGES as readonly string[]).includes(lang as string) ? (lang as Language) : 'en';
}

let current: Language = 'en';

/** Current language */
export function language(): Language {
    return current;
}

/**
 * Sets the language (the one of the system)
 *
 * @param lang - language
 */
export function setLanguage(lang: Language): void {
    current = lang;
    // for screen readers, hyphenation and spell checking - not there in the tests (no browser)
    if (typeof document !== 'undefined') {
        document.documentElement.lang = lang;
    }
}

/**
 * Name of an object in the current language
 *
 * @param name - common.name
 */
export function translated(name: unknown): string | undefined {
    if (typeof name === 'string') {
        return name;
    }
    if (name && typeof name === 'object') {
        const n = name as Record<string, string>;
        return n[current] ?? n.en ?? n.de ?? Object.values(n)[0];
    }
    return undefined;
}

/**
 * Text in the current language
 *
 * @param key - text
 * @param args - placeholders
 */
export function t(key: TextKey, args: Record<string, string | number> = {}): string {
    const text = TABLES[current][key] ?? en[key];
    return text.replace(/\{(\w+)\}/g, (_, k: string) => String(args[k] ?? `{${k}}`));
}
