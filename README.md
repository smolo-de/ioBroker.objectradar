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
- **Drop the read data after … minutes** – 30 by default, 0: keep until the instance stops
- **Skip files larger than … KB** – 5120 by default
- **Stop reading files at … MB** – for all files together, 200 by default, 0: no limit
- **Show at most … places per hit** – 5 by default (1–50); more places are only counted
- **Leave out these files and folders** – a table of patterns (active / pattern / description), checked against `storage/path`; by default the program files of vis, vis-2, devices, home3d, hm-rega and the icon adapters and all `*.min.js`; a skipped file can be left out in future with one click in the tab – see the [documentation](doc/en/README.md#settings)

## Messages for scripts and AI agents

The instance answers the message `help` (`sendTo('objectradar.0', 'help', {})`) with a description of its commands for AI agents (e.g. pi-agent), and the answer lists all commands with `write`. All other commands serve the tab in admin only and are refused for other senders.

## Disclaimer

- Object Radar only reads objects and files; it changes nothing in your ioBroker installation
  except its own setting "Leave out these files and folders" when you click "Leave out in future".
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

### 0.3.5 (2026-12-19)

- (smolo-de) Tab: "Leave out in future" next to a skipped file adds it to the setting "Leave out these files and folders" (the instance restarts)
- (smolo-de) New instances also leave out the program files of devices, home3d and hm-rega; saved settings stay as they are
- (smolo-de) Added the message "help": a description of all messages for AI agents (e.g. pi-agent), and common.supportedMessages.help
- (smolo-de) Settings: shorter labels that are no longer cut off, the explanation ("0 = …") is shown below the field
- (smolo-de) Tab: the hint on what could not be read is easier to read in the dark theme

### 0.3.4 (2026-12-19)

- (smolo-de) `connectionType` and `dataSource` are "none": the adapter only reads ioBroker itself and connects to no device or service (no change of the function)

### 0.3.3 (2026-12-15)

- (smolo-de) Each place inside an object (e.g. every Lovelace card that uses the entity) shows its own place in the text - a click on the line opens it; before, at most 3 lines were shown for the whole object
- (smolo-de) New setting "Show at most … places per hit" (default 5, was 3); more places are counted with a hint to the setting

### 0.3.2 (2026-12-09)

- (smolo-de) The log names every skipped file with its size (up to 20, the rest counted) and the value "Skip files larger than … KB" needs so they are read; the tab names them too if there are fewer than 5
- (smolo-de) Log of the reading in short lines: numbers first, then one line per kind of count, per large storage and per skipped file
- (smolo-de) Also searches `.mjs`, `.cjs` and `.ini` files
- (smolo-de) New setting "Leave out these files and folders": a table of patterns (active / pattern / description) such as `vis`, `icons-*` or `**/*.min.js`; by default the program files of vis, vis-2 and the icon adapters and all minified libraries are left out - shown in the log and the status line of the tab
- (smolo-de) `system.meta.uuid` is no longer counted as a storage of files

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
