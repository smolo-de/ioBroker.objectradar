<img src="admin/objectradar.svg" width="96" alt="Object Radar">

# ioBroker.objectradar

[![NPM version](https://img.shields.io/npm/v/iobroker.objectradar.svg)](https://www.npmjs.com/package/iobroker.objectradar)
[![Downloads](https://img.shields.io/npm/dm/iobroker.objectradar.svg)](https://www.npmjs.com/package/iobroker.objectradar)

[![NPM](https://nodei.co/npm/iobroker.objectradar.png?downloads=true)](https://nodei.co/npm/iobroker.objectradar/)

**Tests:** [![Test and Release](https://github.com/smolo-de/ioBroker.objectradar/workflows/Test%20and%20Release/badge.svg)](https://github.com/smolo-de/ioBroker.objectradar/actions/workflows/test-and-release.yml)

> **Disclaimer:** This is a private project, developed in my spare time. It is not an official ioBroker product and not affiliated with the ioBroker GmbH. Use it at your own risk – there is no warranty and no guaranteed support. Questions and bug reports are welcome as [GitHub issues](https://github.com/smolo-de/ioBroker.objectradar/issues).

**Where is this object used?** Object Radar looks up every place in ioBroker that uses an object ID – before you delete a device, rename a value or when you look for an error. It only reads, nothing is changed.

Documentation: [Deutsch](doc/de/README.md) · [English](doc/en/README.md) · Forum: [test thread](https://forum.iobroker.net/topic/85994/test-adapter-object-radar-v0.2.4)

![Object Radar](doc/img/en/overview.png)

## Features

- **Search by object ID** with completion, or by a click in the object tree
- **Object tree** on the left: "show from" a path, filter by name or ID, filter by **value** (`true`, `>20`, `<=5`, `=0`), favorites, expand/collapse all, context menu per node
- **Result at a glance**: card of the object (name, value, rooms, functions) and one chip per kind of use – a click shows only that kind
- **Readable hits**: settings in plain words (history: "changes only · debounce 1 s · keep 1 year"), the place inside objects as a path ("scene member · setIfTrue: 21") instead of a line of JSON, script lines with the ID highlighted
- **Preview** of the object, script or file in an overlay, or open it in the admin or in a **new browser tab**
- **11 languages** (follows the language of the system), light and dark theme
- The tab **keeps its state** (search, tree, scroll position) when you switch to another admin tab and come back

## Where it searches

| Place                  | What                                                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Settings at the object | `common.custom` – history, InfluxDB, SQL, Lovelace, …                                                               |
| Scripts                | JavaScript, TypeScript and Blockly (`script.js.*`)                                                                  |
| Aliases                | `common.alias.id` (also separate read/write IDs)                                                                    |
| Rooms / functions      | members of `enum.*`                                                                                                 |
| Scenes                 | `scene.*`                                                                                                           |
| Lovelace               | configuration and files – also by the **entity** of the object (`switch.Living_room_light`)                         |
| VIS / VIS-2            | project files                                                                                                       |
| Adapter settings       | `native` of all instances (telegram, alexa, …)                                                                      |
| Other objects          | every other object with its `common` and `native` (charts, presets, …)                                              |
| Files                  | text files in the file storage of all adapters (not their UI in `<adapter>.admin`, not what the settings leave out) |

An ID is only found as a whole: `x.0.a.1` is not found in `x.0.a.10`.

**Possible hits** (optional): places that build an ID from a parent path (`'hm-rpc.0.' + name`, `` `zigbee.0.${x}` ``), use a wildcard (`zigbee.0.*`) or a pattern (`/^zigbee\.0\./`). They may mean the object.

**Not found**: IDs that only exist at runtime without any part of the path, Lovelace entities that are only created automatically (without settings at the object), and data outside ioBroker (e.g. Node-RED flows on disk, Grafana).

## How it works

The adapter reads nothing on start. Click **Read data from the system** in the middle of the tab: it reads all objects and the text files of the adapters into memory. While the data is there, changes of objects come in automatically; the files are read again with "Read again". The tab shows the progress (objects, files per adapter), and **Cancel** stops the reading in an emergency and drops what was read. 30 minutes after reading (setting; a click on the countdown extends it) or with "Drop" the data is dropped and the memory is free again – the instance can simply keep running. Only administrators may use the tab (requires admin 8.1.0 and js-controller 7.2.5 or newer), and passwords, tokens and keys are shown as `***`.

## Settings

- **Search the files of the adapters** – on by default
- **Drop the read data … minutes after reading** – 30 by default, 0: keep until the instance stops
- **Skip files larger than … KB** – 5120 by default
- **Stop reading files at … MB for all files together** – 200 by default, 0: no limit
- **Show at most … places per hit** – 5 by default (1–50); more places are only counted
- **Leave out these files and folders** – a table of patterns (active / pattern / description), checked against `storage/path`; by default the program files of vis, vis-2 and the icon adapters and all `*.min.js` – see the [documentation](doc/en/README.md#settings)

## Disclaimer

- Object Radar only reads objects and files; it changes nothing in your ioBroker installation.
  Results can still be incomplete – check before you delete or rename anything.
- **No warranty:** the software is provided "as is", without warranty of any kind, express or
  implied, including but not limited to the warranties of merchantability, fitness for a particular
  purpose and non-infringement.
- **No liability:** you use it at your own risk. To the extent permitted by law, the authors are not
  liable for any damage, in particular for decisions based on incomplete results or for downtime.
  Liability that cannot be excluded by law (e.g. for intent or gross negligence) remains unaffected.
- The [MIT License](LICENSE) applies.
- This personal project is developed in spare time and has no business goal; it is not an official
  ioBroker project. All product and company names or logos are trademarks™ or registered® trademarks
  of their respective holders. Use of them does not imply any affiliation with or endorsement by them.

## Changelog

Detailed release notes with new features, changes and bug fixes: [GitHub releases](https://github.com/smolo-de/ioBroker.objectradar/releases). Older entries: [CHANGELOG_OLD.md](CHANGELOG_OLD.md).

<!--
    Placeholder for the next version (at the beginning of the line):
    ### **WORK IN PROGRESS**
-->

### **WORK IN PROGRESS**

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

## License

MIT License

Copyright (c) 2026 smolo-de <smolo-dev@mail.de>

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
