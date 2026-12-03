/* Texts of the tab: de and en here, the other languages of ioBroker in i18n/<lang>.json */

import es from './i18n/es.json';
import fr from './i18n/fr.json';
import it from './i18n/it.json';
import nl from './i18n/nl.json';
import pl from './i18n/pl.json';
import pt from './i18n/pt.json';
import ru from './i18n/ru.json';
import uk from './i18n/uk.json';
import zhCn from './i18n/zh-cn.json';

const de = {
    appName: 'Object Radar',
    search: 'Objekt-ID',
    searchHelp:
        'ID eingeben oder auswählen – gesucht wird in Skripten, Aliasen, Räumen, Szenen, VIS, Lovelace, Adapter-Einstellungen und Dateien',
    find: 'Suchen',
    possible: 'Auch mögliche Treffer',
    possibleHelp:
        "Zusätzlich Stellen, an denen ein übergeordneter Pfad zusammengebaut wird ('hm-rpc.0.' + name), mit Platzhalter (zigbee.0.*) oder als Muster (/^zigbee\\.0\\./) – vielleicht ist das Objekt gemeint",
    rescan: 'Neu einlesen',
    rescanHelp: 'Objekte und Dateien neu einlesen (Änderungen an Objekten kommen sonst automatisch)',
    status: '{objects} Objekte · {places} durchsuchbare Objekte · {files} Dateien · Dateien gelesen {time}',
    scanning: 'liest ein …',
    notExists: 'Diese ID gibt es nicht (mehr) – gesucht wird trotzdem',
    noHits: 'Keine Verwendung gefunden',
    possibleHits: 'Mögliche Treffer ({n})',
    possibleVia: 'über {path}',
    open: 'Öffnen',
    recent: 'Zuletzt gesucht',
    times: '{n}×',
    hint: 'Nicht gefunden werden IDs, die erst zur Laufzeit entstehen und keinen Pfad enthalten, sowie Daten außerhalb von ioBroker (z. B. Node-RED-Flows auf der Platte, Grafana).',
    kind_custom: 'Einstellungen am Objekt',
    kind_script: 'Skripte',
    kind_alias: 'Aliase',
    kind_enum: 'Räume / Funktionen',
    kind_scene: 'Szenen',
    kind_vis: 'VIS',
    kind_lovelace: 'Lovelace',
    kind_chart: 'Diagramme',
    kind_instance: 'Adapter-Einstellungen',
    kind_object: 'Sonstige Objekte',
    kind_file: 'Dateien',
    tree: 'Objekte',
    treeEmpty: 'Keine Objekte',
    treeMore: '… nur die ersten {n} angezeigt',
    onlyKind: 'Nur diese Art zeigen – erneut klicken: alle',
    allKinds: 'alle zeigen',
    backups: 'Ältere Skriptversionen ({n})',
    forever: 'unbegrenzt',
    unitYear: '{n} Jahr(e)',
    unitMonth: '{n} Monat(e)',
    unitWeek: '{n} Woche(n)',
    unitDay: '{n} Tag(e)',
    unitHour: '{n} Stunde(n)',
    setEntity: 'Entity {entity}',
    setChangesOnly: 'nur Änderungen',
    setAllValues: 'alle Werte',
    setDebounce: 'Entprellung {n} s',
    setMinDelta: 'min. Änderung {n}',
    setRetention: 'Aufbewahrung {time}',
    setAliasId: 'Alias-ID {id}',
    pathAliasSource: 'Alias-Quelle',
    pathAliasRead: 'Alias: lesen',
    pathAliasWrite: 'Alias: schreiben',
    pathMember: 'Mitglied',
    pathSceneMember: 'Szenen-Mitglied',
    pathCard: 'Karte',
    root: 'Anzeigen ab',
    allObjects: 'Alle Objekte',
    upLevel: 'Eine Ebene höher anzeigen',
    filter: 'Name oder ID enthält',
    filterClear: 'Eingabe löschen',
    onlyFavorites: 'Nur die Favoriten zeigen (mit allem darunter) – erneut klicken: alles',
    noFavorites: 'Noch keine Favoriten – ☆ an einem Ordner oder Gerät anklicken',
    favorite: 'Favorit an/aus',
    asRoot: 'Nur diesen Zweig anzeigen',
    ackTrue: 'bestätigt (ack)',
    ackFalse: 'nicht bestätigt',
    noValue: 'kein Wert',
    filterMatches: '{n} passende Objekte darunter',
    viaEntity: 'als Entity {entity}',
    value: 'Wert ist / enthält',
    valueHelp: 'Datenpunkte nach ihrem Wert filtern: Teil des Werts (z. B. true, Abend) oder Vergleich: >20, <=5, =0',
    clearFavorites: 'Alle Favoriten entfernen',
    preview: 'Vorschau',
    showLines: 'Fundstelle im Text ({n})',
    openNewTab: 'In neuem Tab öffnen',
    openHelp: 'Im Admin öffnen (Strg-Klick oder Mittelklick: neuer Tab)',
    close: 'Schließen',
    previewMissing: 'Das Objekt gibt es nicht mehr',
    expandAll: 'Alles aufklappen',
    collapseAll: 'Alles zuklappen',
    showIdsHelp: 'Angezeigt: Namen (die ID grau dahinter) – klicken: IDs zeigen',
    showNamesHelp: 'Angezeigt: IDs (der Name grau dahinter) – klicken: Namen zeigen',
    menuSearch: 'Verwendung suchen',
    menuExpand: 'Alles darunter aufklappen',
    menuCollapse: 'Alles darunter zuklappen',
    copyId: 'ID kopieren',
    lovelacePage: 'Seite „{page}“',
    lovelaceCard: 'Karte {type}',
    lovelaceOpen: 'Seite in Lovelace öffnen',
    splitHelp: 'Ziehen: Breite ändern · Doppelklick: zurücksetzen',
    adMissing: 'Adapter nicht installiert',
    adDisabled: 'Instanz abgeschaltet',
    adSettingOff: 'Einstellung abgeschaltet',
    adRunning: 'läuft',
    adNotRunning: 'aktiviert, läuft aber nicht',
    adOpenSettings: 'Klick: Einstellungen am Objekt öffnen',
    tooMany: 'Zu viele Objekte zum Aufklappen (mehr als {n}) – erst mit „Anzeigen ab“ oder Filter eingrenzen',
    clearFavoritesAsk: 'Alle {n} Favoriten entfernen?',
};

type Texts = typeof de;

const en: Texts = {
    appName: 'Object Radar',
    search: 'Object ID',
    searchHelp:
        'Enter or choose an ID – searched in scripts, aliases, rooms, scenes, VIS, Lovelace, adapter settings and files',
    find: 'Search',
    possible: 'Possible hits too',
    possibleHelp:
        "Also places where a parent path is built ('hm-rpc.0.' + name), with a wildcard (zigbee.0.*) or as a pattern (/^zigbee\\.0\\./) – maybe they mean the object",
    rescan: 'Read again',
    rescanHelp: 'Read objects and files again (changes of objects come in automatically)',
    status: '{objects} objects · {places} searchable objects · {files} files · files read {time}',
    scanning: 'reading …',
    notExists: 'This ID does not exist (any more) – searched anyway',
    noHits: 'No use found',
    possibleHits: 'Possible hits ({n})',
    possibleVia: 'via {path}',
    open: 'Open',
    recent: 'Recent searches',
    times: '{n}×',
    hint: 'Not found: IDs that are only built at runtime without a path, and data outside ioBroker (e.g. Node-RED flows on disk, Grafana).',
    kind_custom: 'Settings at the object',
    kind_script: 'Scripts',
    kind_alias: 'Aliases',
    kind_enum: 'Rooms / functions',
    kind_scene: 'Scenes',
    kind_vis: 'VIS',
    kind_lovelace: 'Lovelace',
    kind_chart: 'Charts',
    kind_instance: 'Adapter settings',
    kind_object: 'Other objects',
    kind_file: 'Files',
    tree: 'Objects',
    treeEmpty: 'No objects',
    treeMore: '… only the first {n} shown',
    onlyKind: 'Show only this kind – click again: all',
    allKinds: 'show all',
    backups: 'Older script versions ({n})',
    forever: 'forever',
    unitYear: '{n} year(s)',
    unitMonth: '{n} month(s)',
    unitWeek: '{n} week(s)',
    unitDay: '{n} day(s)',
    unitHour: '{n} hour(s)',
    setEntity: 'Entity {entity}',
    setChangesOnly: 'changes only',
    setAllValues: 'all values',
    setDebounce: 'debounce {n} s',
    setMinDelta: 'min. change {n}',
    setRetention: 'keep {time}',
    setAliasId: 'alias ID {id}',
    pathAliasSource: 'Alias source',
    pathAliasRead: 'Alias: read',
    pathAliasWrite: 'Alias: write',
    pathMember: 'Member',
    pathSceneMember: 'Scene member',
    pathCard: 'Card',
    root: 'Show from',
    allObjects: 'All objects',
    upLevel: 'Show one level up',
    filter: 'Name or ID contains',
    filterClear: 'Clear input',
    onlyFavorites: 'Show only the favorites (with everything below) – click again: everything',
    noFavorites: 'No favorites yet – click ☆ at a folder or device',
    favorite: 'Favorite on/off',
    asRoot: 'Show only this branch',
    ackTrue: 'acknowledged (ack)',
    ackFalse: 'not acknowledged',
    noValue: 'no value',
    filterMatches: '{n} matching objects below',
    viaEntity: 'as entity {entity}',
    value: 'Value is / contains',
    valueHelp: 'Filter states by their value: part of the value (e.g. true, evening) or a comparison: >20, <=5, =0',
    clearFavorites: 'Remove all favorites',
    preview: 'Preview',
    showLines: 'Place in the text ({n})',
    openNewTab: 'Open in a new tab',
    openHelp: 'Open in the admin (Ctrl click or middle click: new tab)',
    close: 'Close',
    previewMissing: 'The object does not exist any more',
    expandAll: 'Expand all',
    collapseAll: 'Collapse all',
    showIdsHelp: 'Shown: names (the ID grey behind) – click: show IDs',
    showNamesHelp: 'Shown: IDs (the name grey behind) – click: show names',
    menuSearch: 'Search where it is used',
    menuExpand: 'Expand everything below',
    menuCollapse: 'Collapse everything below',
    copyId: 'Copy ID',
    lovelacePage: 'Page “{page}”',
    lovelaceCard: 'Card {type}',
    lovelaceOpen: 'Open the page in Lovelace',
    splitHelp: 'Drag: change the width · double click: reset',
    adMissing: 'adapter not installed',
    adDisabled: 'instance switched off',
    adSettingOff: 'setting switched off',
    adRunning: 'running',
    adNotRunning: 'enabled, but not running',
    adOpenSettings: 'Click: open the settings at the object',
    tooMany: 'Too many objects to expand (more than {n}) – narrow it down with “Show from” or a filter first',
    clearFavoritesAsk: 'Remove all {n} favorites?',
};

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
