# Older changes

Detailed release notes: https://github.com/smolo-de/ioBroker.objectradar/releases

### 0.3.3 (2026-12-15)

- (smolo-de) Each place inside an object (e.g. every Lovelace card that uses the entity) shows its own place in the text - a click on the line opens it; before, at most 3 lines were shown for the whole object
- (smolo-de) New setting "Show at most … places per hit" (default 5, was 3); more places are counted with a hint to the setting

### 0.3.2 (2026-12-09)

- (smolo-de) The log names every skipped file with its size (up to 20, the rest counted) and the value "Skip files larger than … KB" needs so they are read; the tab names them too if there are fewer than 5
- (smolo-de) Log of the reading in short lines: numbers first, then one line per kind of count, per large storage and per skipped file
- (smolo-de) Also searches `.mjs`, `.cjs` and `.ini` files
- (smolo-de) New setting "Leave out these files and folders": a table of patterns (active / pattern / description) such as `vis`, `icons-*` or `**/*.min.js`; by default the program files of vis, vis-2 and the icon adapters and all minified libraries are left out - shown in the log and the status line of the tab
- (smolo-de) `system.meta.uuid` is no longer counted as a storage of files

### 0.3.1 (2026-12-07)

- (smolo-de) No changes for users: JSON schemas for VS Code, Dependabot updates at a random time (suggestions of the repository checker); automatic merge of Dependabot updates works again

### 0.3.0 (2026-12-07)

- (smolo-de) **Requires admin 8.1.0 and js-controller 7.2.5 or newer** (both in the stable repository) – needed to check the user logged in to the admin
- (smolo-de) Objects and files are only read on demand ("Read data from the system" in the tab, with progress and "Cancel") and dropped again a set time after reading (30 min, a click on the countdown extends it; replaces the setting "Read the files again every … minutes") or with "Drop"
- (smolo-de) Less memory: objects read in blocks, UI files of the adapters no longer read, a limit for all files together (200 MB); no forced garbage collection in compact mode
- (smolo-de) Security: only administrators may use the tab; passwords, tokens and keys are also masked in shown lines, URLs and compound setting names; only the own commands of the adapter are taken
- (smolo-de) Nothing is skipped silently: files too large, unreadable or nested too deeply are shown next to the result; the tab no longer waits forever (20 s connection, 60 s answer)
- (smolo-de) Fixed: after an update the tab could stay empty because of a cached page (the files of the tab now have fixed names)

### 0.2.5 (2026-12-03)

- (smolo-de) The tab speaks the language of the ioBroker system settings, in all 11 ioBroker languages (no own language switch); texts in `src-admin/src/i18n/<lang>.json`
- (smolo-de) Log messages in English; reading the files again no longer can end in an unhandled error
- (smolo-de) Settings are checked in code (interval of reading the files, maximum file size)
- (smolo-de) Documentation moved to `doc/` (ioBroker convention); `titleLang` "Object Radar" in all languages

### 0.2.4 (2026-12-03)

- (smolo-de) Tree: switch between IDs (default) and names like in the Object Migrator
- (smolo-de) ✕ in the search field clears the result and the selection in the tree and puts the cursor back into the field
- (smolo-de) Settings and docs: hint to run the instance only when needed
- (smolo-de) Texts of the settings page in the short i18n format; `common.nogit`
- (smolo-de) Screenshots updated

### 0.2.3 (2026-12-03)

- (smolo-de) Texts of the settings page in translation files (`admin/i18n`) instead of inline translations
- (smolo-de) Documentation (EN/DE) linked in `io-package.json` (`common.docs`)
- (smolo-de) Tests on macOS again (Node 24); news only for versions published on npm

### 0.2.2 (2026-12-02)

- (smolo-de) Published on GitHub and npm; contact address and license information for the public release
- (smolo-de) Documentation (DE/EN) with screenshots and explanations of the UI; badges and disclaimer in the README
- (smolo-de) CI: actions for Node 24, tests on Linux and Windows, npm releases via trusted publishing (no token)

### 0.2.1 (2026-12-01)

- (smolo-de) Security: passwords, tokens and keys in the settings of other adapters are hidden before they are searched or shown
- (smolo-de) The views of the objects database (`_design/…`) are no longer shown in tree and search
- (smolo-de) Settings page in all languages; workflows and dependabot after the current ioBroker rules

### 0.2.0 (2026-12-01)

- (smolo-de) Open scripts, rooms and scenes directly in their admin tab (the selection is set in the browser storage of the tab)
- (smolo-de) Lovelace hits show the page and the cards on the way and open the page in Lovelace
- (smolo-de) Tree: icons of adapters with settings at the object, adapter icons at adapter folders and instances
- (smolo-de) Splitter between tree and result; icons for preview, new tab and open
- (smolo-de) Name "Object Radar" in all languages of the admin menu

### 0.1.0 (2026-11-30)

- (smolo-de) Object tree on the left with "show from", filter by name/ID and by value, favorites, expand/collapse all and a context menu
- (smolo-de) Result view: card of the object, chips per kind, settings in plain words, place inside objects as a path
- (smolo-de) New kind of hit: settings at the object (history, Lovelace, …); Lovelace cards are found by the entity of the object
- (smolo-de) Preview overlay and "open in a new tab"
- (smolo-de) German and English; the tab keeps its state when you come back
- (smolo-de) Fix: scripts, rooms, scenes, instances and Lovelace were not searched (only states were read)

### 0.0.1

- (smolo-de) initial release
