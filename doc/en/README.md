<img src="../../admin/objectradar.svg" width="80" alt="Object Radar">

# Object Radar – documentation

**Where is this object used?** Object Radar shows every place in ioBroker that uses an object ID – before you delete a device, rename a value or when you look for an error. The adapter only reads; the only thing it changes is its own setting, when you leave a skipped file out in future.

[Deutsche Version](../de/README.md) · [Test thread in the ioBroker forum](https://forum.iobroker.net/topic/85994/test-adapter-object-radar-v0.2.4)

> **Disclaimer:** Object Radar is a private project, developed in my spare time. It is not an official ioBroker product and not affiliated with the ioBroker GmbH. Use it at your own risk – there is no warranty and no guaranteed support. Questions and bug reports are welcome as [GitHub issues](https://github.com/smolo-de/ioBroker.objectradar/issues).

## Contents

- [Install and start](#install-and-start)
- [The tab](#the-tab)
- [Object tree](#object-tree)
- [Search](#search)
- [Reading the result](#reading-the-result)
- [Preview and open](#preview-and-open)
- [Where it searches](#where-it-searches)
- [Possible hits](#possible-hits)
- [Limits](#limits)
- [Settings](#settings)
- [FAQ](#faq)

## Install and start

**Requirements:** js-controller 7.2.5 and admin 8.1.0 or newer. Only administrators can use the tab (see [FAQ](#faq)).

1. Install the adapter and add an instance.
2. Open **Object Radar** in the menu of the admin.
3. Click **Read data from the system** in the middle of the tab: the adapter reads all objects and the text files of the adapters. The log then shows e.g. `Objects read in 2.1 s (25 blocks): 12345 objects, 678 searchable`. On start the adapter reads nothing and only needs a little memory.

    ![Start screen of the tab: nothing read yet](../img/en/start.png)

    While reading, the tab shows what is being read; **Cancel** stops it.

    ![Progress while reading](../img/en/loading.png)

### Ways to install

**1. From the admin (recommended)** – Admin → **Adapters** → search for "Object Radar" → install. While the adapter is only in the "latest" (beta) repository, select that one in the system settings.

**2. From npm** – Admin → **Adapters** → **Install from custom URL** (GitHub icon) → tab **npm** → `iobroker.objectradar`.

**3. On the command line**:

```bash
iobroker url iobroker.objectradar   # install the package from npm
iobroker add objectradar           # create an instance
```

As soon as the adapter is in the repository, `iobroker add objectradar` is enough.

**Update:** in the admin under **Adapters** as soon as a new version is shown. The settings of the instance are kept.

## The tab

| Area   | Content                                                                      |
| ------ | ---------------------------------------------------------------------------- |
| Left   | object tree with "show from", filter, value search and favorites             |
| Top    | field for the object ID, "Search", "Possible hits too", "Read again", "Drop" |
| Middle | result: card of the object, chips per kind, hits grouped by kind             |
| Bottom | numbers of objects and files, time of the last reading                       |

The tab uses the language set in the ioBroker system settings (all ioBroker languages).

The tab keeps its state in the browser: last search, open folders, filters, chosen kind and scroll positions. Switch to another admin tab and back – everything is still there.

![The tab after searching for 0_userdata.0.Wohnzimmer.Licht](../img/en/overview.png)

The object tree is on the left, the result on the right. At the top is the object card with name, value, room and function, and below it one chip per kind of hit. The hits follow, grouped by kind: here the Lovelace setting on the object, an alias, a script with marked lines, room and function, and a scene. You can drag the bar between tree and result; a double click resets the width.

## Object tree

- **Click an object** to search where it is used. One object is selected at a time.
- **Click a part of a path** without an object of its own to open it.
- **Show from**: shows the tree from a path, e.g. `zigbee.0`. **↑** goes one level up, empty = all objects.
- **Name or ID contains**: filters by a part of the ID or the name (all languages). Folders without matches disappear; the number at a folder is the number of matches below.
- **Value is / contains**: filters states by their current value:

    | Input          | finds                      |
    | -------------- | -------------------------- |
    | `true`         | values containing `true`   |
    | `evening`      | texts with "evening"       |
    | `>20` / `<5`   | numbers above 20 / below 5 |
    | `>=20` / `<=5` | at least / at most         |
    | `=0`           | exactly `0`                |

    !["Value is / contains": >20 – only states above 20](../img/en/tree-value.png)

    Filter and value can be combined. ✕ or Escape clears the input.

- **Favorites**: ☆ at a folder or device marks it. ★ at the top shows only the favorites with everything below; 🗑 removes all favorites.
- **ID / name**: the tag icon in the title row switches between the ID (default) and the name as the main text of a row – the other one is shown grey behind it.
- **Collapse all / expand all**: the folder icons in the title row. Expanding loads the whole branch at once (up to 3000 nodes – narrow it down otherwise).
- **Right click** on a node: search where it is used, expand/collapse everything below, show only this branch, favorite, copy ID.
- At the right of every row: value with unit and a dot – green = acknowledged (ack), yellow ring = not acknowledged, empty = no value.

!["Name or ID contains": Wohn](../img/en/tree-filter.png)

With a filter only branches with matches stay. Parent folders are dimmed, matching entries are shown normally.

![Right click on a node](../img/en/context-menu.png)

The context menu (right click in the tree) offers: search where it is used, expand or collapse everything below, show only this branch, favorite on/off and copy ID.

## Search

- Type an ID (with suggestions) and press **Search** or Enter – or click in the tree.
- **✕** in the search field clears field and result, removes the selection in the tree and puts the cursor back into the search field.
- **Possible hits too**: also looks for built IDs, wildcards and patterns (see below).
- **Read data from the system** (before the first search): reads objects and files into the memory of the adapter. The tab shows the progress – objects, then the files adapter by adapter – and the time so far. **Cancel** stops the reading at the next file and drops what was read (emergency stop, e.g. on a very large system).
- **Read again**: reads objects and files again. Changes of objects come in automatically; files only with this button.
- **⏱ countdown**: time until the data is dropped. It starts with reading (also with **Read again**); searching, the tree and coming back to the tab do not change it. A click on the countdown extends it to the full time. It turns orange in the last 2 minutes.
- **?**: shows when objects and files were read, what is visible at once (objects, values) and what only after **Read again** (files).
- **Drop**: frees the memory at once. Without it the data is dropped the set time after reading; the tab then shows **Read data from the system** again.
- A link to the tab with `?id=<object ID>` starts the search at once.

## Reading the result

**Card of the object**: name, current value, ID, type, rooms and functions. A room also counts when it holds the device or channel above the state.

**Chips**: one per kind of hit with its number. A click shows only this kind, another click shows all.

**Hits**: grouped by kind, each kind with its own color.

| Kind                                            | Shown as                                                                                                                                                                                                                                                                            |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Settings at the object                          | plain words, e.g. "changes only · debounce 1 s · keep 1 year(s)" or "Entity climate.Living_room_heating"                                                                                                                                                                            |
| Aliases, rooms, scenes, Lovelace, other objects | the place instead of JSON: "Alias: read", "Member", "Scene member · setIfTrue: 21", "Card · type: thermostat". The tooltip shows the exact path. A click on a line opens its place in the text (open for Lovelace). Places beyond "Show at most … places per hit" are only counted. |
| Scripts, files                                  | line number and code, the ID highlighted                                                                                                                                                                                                                                            |

Older versions of scripts (backups of the JavaScript adapter) are folded into "Older script versions (n)".

![Hits grouped by kind](../img/en/results.png)

Each kind has its own color. Scripts show the lines with the ID, marked yellow. Lovelace hits show the page and card (page "Wohnzimmer" › card entities) and, for each card, the place in the text. Older script versions are folded at the end.

## Preview and open

At the right of every hit:

| Icon | Action                                                                                                                                                     |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 👁    | **Preview** in an overlay: object as JSON, script source or file, with line numbers; lines with the ID are highlighted and the view jumps to the first one |
| ⧉    | open in the admin in a **new browser tab** – the search stays                                                                                              |
| ↗    | open in the admin (Ctrl click or middle click: new tab)                                                                                                    |

![Preview of a script](../img/en/preview.png)

The preview shows the whole source with line numbers. Lines with the ID are highlighted. At the bottom you open the script in the admin or in a new tab.

## Where it searches

| Place                  | What                                                                                                                                                                                                |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Settings at the object | `common.custom` – history, InfluxDB, SQL, Lovelace, … (switched off entries are left out)                                                                                                           |
| Scripts                | JavaScript, TypeScript and Blockly (`script.js.*`)                                                                                                                                                  |
| Aliases                | `common.alias.id`, also separate read and write IDs                                                                                                                                                 |
| Rooms / functions      | members of `enum.*`                                                                                                                                                                                 |
| Scenes                 | `scene.*`                                                                                                                                                                                           |
| Lovelace               | configuration and files – also by the **entity** of the object (`switch.Living_room_light`) when it is set in the Lovelace settings at the object                                                   |
| VIS / VIS-2            | project files                                                                                                                                                                                       |
| Adapter settings       | `native` of all instances (telegram, alexa, …)                                                                                                                                                      |
| Other objects          | every other object with its `common` and `native` (charts, presets, …)                                                                                                                              |
| Files                  | text files in the file storage of all adapters (not their UI in `<adapter>.admin`): `.json`, `.js`, `.mjs`, `.cjs`, `.ts`, `.html`, `.yaml`, `.txt`, `.xml`, `.md`, `.csv`, `.cfg`, `.conf`, `.ini` |

An ID is only found as a whole: `x.0.a.1` is not found in `x.0.a.10`.

## Possible hits

With **Possible hits too** you also get places that may mean the object:

- built IDs: `'hm-rpc.0.' + name`, `` `zigbee.0.${x}` ``
- wildcards: `$('zigbee.0.*')`
- patterns: `on({ id: /^zigbee\.0\./ })`

They are listed separately under "Possible hits" with the path they match by.

## Limits

Not found are:

- IDs that are only built at runtime without any part of the path
- Lovelace entities that Lovelace only creates automatically (without Lovelace settings at the object)
- data outside ioBroker, e.g. Node-RED flows on disk or Grafana
- files larger than the set limit, files and folders that cannot be read, folders nested deeper than 6 levels, and all files after the limit for all files together is reached
- files and folders listed in **Leave out these files and folders** – by default the program files of vis, vis-2, devices, home3d, hm-rega and the icon adapters and all `*.min.js`
- objects of type state, channel, device and folder are not searched as places – they almost only name themselves (aliases and the settings at the searched object are)

What was skipped while reading is shown by the tab next to the result and in the status line ("Not everything was searched: …") – with name and size if there are fewer than 5 files. **Leave out in future** next to such a file adds it to the setting **Leave out these files and folders**; the instance then restarts, and you read the data again. The log of the instance names every skipped file (up to 20, the rest is counted) and the value "Skip files larger than … KB" needs so they are read. **So no hit does not mean for sure that an object is unused** – before deleting, also turn on **Possible hits too**.

## Settings

> **Tip:** Object Radar only reads objects and files when you click **Read data from the system** in the tab, and drops them again the set time after reading (a click on the countdown extends it). The instance can simply keep running – there is no need to stop it to save memory. Reading takes a few seconds depending on the system.

| Setting                            | Default                                                                  | Meaning                                         |
| ---------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------- |
| Search the files of the adapters   | on                                                                       | also search text files (VIS, Lovelace, …)       |
| Drop the read data after … minutes | 30                                                                       | 0 = keep until the instance stops               |
| Skip files larger than … KB        | 5120                                                                     | leave out very large files                      |
| Stop reading files at … MB         | 200                                                                      | limit for all files together, 0 = none          |
| Show at most … places per hit      | 5                                                                        | 1–50; more are only counted                     |
| Leave out these files and folders  | `vis`, `vis-2`, `icons-*`, `devices`, `home3d`, `hm-rega`, `**/*.min.js` | table: active, pattern, description – see below |

![Settings of the instance with the table "Leave out these files and folders"](../img/en/settings.png)

**Leave out files and folders:** a table with one row per pattern: **Active** switches the row on or off without deleting it, the **Description** is only for you. Each pattern is checked against `storage/path` – as the log names the files. A pattern matches the file or folder itself and everything below it; folders left out are not opened at all.

| Pattern                               | leaves out                                                                                  |
| ------------------------------------- | ------------------------------------------------------------------------------------------- |
| `vis`                                 | the whole storage `vis` (the program files of the adapter) – not `vis.0` with your projects |
| `icons-*`                             | all storages starting with `icons-`                                                         |
| `home3d/vendor` or `home3d/vendor/**` | a folder with everything in it                                                              |
| `**/*.min.js`                         | all minified libraries, in any folder                                                       |
| `vis.0/main/alt-*.json`               | single files                                                                                |

`*` stands for any characters within a name, `**` for any number of folders, `?` for one character. Only active rows count. Without an active row, everything is read. What was left out is in the log (per pattern, also "matched nothing") and, neutral, in the status line of the tab ("Left out by setting: …") – it is wanted and does not count as "Not everything was searched".

## FAQ

**Does Object Radar change anything?** Only its own setting. The adapter reads everything else; **Leave out in future** in the tab adds a row to the own setting **Leave out these files and folders**, and the instance restarts.

**Do existing instances get the new default rows?** No, a saved setting is kept as it is. Since 0.3.5 the default also leaves out `devices`, `home3d` and `hm-rega` (program files of these adapters, not `devices.0` or `home3d.0`). Add these rows yourself if you want them.

**Who may use the tab?** Only administrators: `admin` and the members of the group **Administrators** (`system.group.administrator`). The adapter reads all objects, scripts and files with the rights of the system – otherwise a user with fewer rights would see more through the tab than the admin shows them. Other users see a notice in the tab, and the log shows a warning once. The adapter also only takes requests from the admin, not from scripts or other adapters – except the message `help`, which describes the commands for AI agents and shows no data.

**The tab says it cannot check who is logged in?** Admin or js-controller are too old and do not pass on the logged-in user. Update admin to 8.1.0 or newer and js-controller to 7.2.5 or newer.

**Does Object Radar show passwords?** No. Passwords, tokens and keys are replaced by `***`: in the settings of adapters (recognized by the name of the setting, e.g. `password`, `apiKey`, `accessTokenValue`, and by the settings an adapter marks as protected itself), in URLs (`mqtt://user:***@host`) and in the lines shown from scripts and files (`password = "***"`, `Bearer ***`). Recognition works by names and patterns – a secret in a setting with a completely different name can be missed. The **preview** shows scripts and files in full, but loads them through the admin with your own rights.

**A script was changed but the search shows the old state?** Changes of objects come in automatically. Files are only read with **Read data from the system** or **Read again**.

**How much memory does it need?** Only while the data is read: then it keeps all searchable objects and the text files in memory, until **Drop** or the set time after reading. For very large systems a smaller file limit or switching off the file search helps.

## Disclaimer and license

See [Disclaimer](../../README.md#disclaimer) – MIT License, Copyright (c) 2026 smolo-de <smolo-dev@mail.de>, full text in [LICENSE](../../LICENSE).
