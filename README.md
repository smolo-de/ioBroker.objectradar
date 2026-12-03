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
- **German and English**, light and dark theme
- The tab **keeps its state** (search, tree, scroll position) when you switch to another admin tab and come back

## Where it searches

| Place                  | What                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------- |
| Settings at the object | `common.custom` – history, InfluxDB, SQL, Lovelace, …                                       |
| Scripts                | JavaScript, TypeScript and Blockly (`script.js.*`)                                          |
| Aliases                | `common.alias.id` (also separate read/write IDs)                                            |
| Rooms / functions      | members of `enum.*`                                                                         |
| Scenes                 | `scene.*`                                                                                   |
| Lovelace               | configuration and files – also by the **entity** of the object (`switch.Living_room_light`) |
| VIS / VIS-2            | project files                                                                               |
| Adapter settings       | `native` of all instances (telegram, alexa, …)                                              |
| Other objects          | every other object with its `common` and `native` (charts, presets, …)                      |
| Files                  | text files in the file storage of all adapters                                              |

An ID is only found as a whole: `x.0.a.1` is not found in `x.0.a.10`.

**Possible hits** (optional): places that build an ID from a parent path (`'hm-rpc.0.' + name`, `` `zigbee.0.${x}` ``), use a wildcard (`zigbee.0.*`) or a pattern (`/^zigbee\.0\./`). They may mean the object.

**Not found**: IDs that only exist at runtime without any part of the path, Lovelace entities that are only created automatically (without settings at the object), and data outside ioBroker (e.g. Node-RED flows on disk, Grafana).

## How it works

On start the adapter reads all objects and the text files of the adapters into memory. Changes of objects come in automatically; the files are read again every 60 minutes (setting) or with "Read again". Only the admin may ask the adapter.

## Settings

- **Search the files of the adapters** – on by default
- **Read the files again every … minutes** – 0: only on start and by hand
- **Skip files larger than … KB**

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

<!--
    Placeholder for the next version (at the beginning of the line):
    ### **WORK IN PROGRESS**
-->

### **WORK IN PROGRESS**

- (smolo-de) The tab speaks the language of the ioBroker system settings, in all 11 ioBroker languages (no own language switch)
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
