# Development guidelines

The rules every change of this adapter follows – for people and for AI assistants. They are collected from
the official ioBroker documentation and the community guide, plus the rules of this project.
[RELEASING.md](RELEASING.md) checks them before every release.

**Sources** – read them again before a release, they change:

| Source                                                                                                                                                                                                                                                                                        | What it covers                                                                                                                                                                               |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Develop your own adapter](https://www.iobroker.com/docs/dev/adapterdev.md)                                                                                                                                                                                                                   | life cycle of an instance, tools, reading order                                                                                                                                              |
| [Best practices](https://www.iobroker.com/docs/dev/bestpractices.md)                                                                                                                                                                                                                          | clean up, use access sparingly, roles, secrets, logging, translations, tests                                                                                                                 |
| [Style guide for the adapter surface](https://www.iobroker.com/docs/dev/styleguideui.md)                                                                                                                                                                                                      | jsonConfig, only the fields that are needed, labels with units, feedback, checks before publishing                                                                                           |
| [Publishing adapters](https://www.iobroker.com/docs/dev/adapterpublish.md)                                                                                                                                                                                                                    | requirements for the latest and stable repository, npm, versions, categories                                                                                                                 |
| [ioBroker.repositories README](https://github.com/ioBroker/ioBroker.repositories/blob/master/README.md)                                                                                                                                                                                       | the current repository requirements (they win over older pages)                                                                                                                              |
| [ioBroker AI developer guide](https://github.com/Jey-Cee/iobroker-ai-developer-guide)                                                                                                                                                                                                         | what AI assistants typically get wrong in adapters                                                                                                                                           |
| [Review skill of the ioBroker team](https://github.com/iobroker-bot-orga/myClaude/blob/main/Skills/review-adapter-for-io-broker/SKILL.md)                                                                                                                                                     | AI pre-review against the adapter checklist                                                                                                                                                  |
| [ioBroker docs MCP server](https://rag.iobroker.net/mcp) (`iobroker-docs`)                                                                                                                                                                                                                    | search in the docs, the adapter API, create-adapter templates, testing, repochecker rules and the reviewed [AI knowledge base](https://github.com/ioBroker/ai-knowledge) – for AI assistants |
| [Update guides of create-adapter](https://github.com/ioBroker/create-adapter/tree/master/docs/updates)                                                                                                                                                                                        | what changed for existing adapters: new rules of the repository checker, CI, templates                                                                                                       |
| [Adapter reference](https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/adapterref.md), [object schema](https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/objectsschema.md), [state roles](https://github.com/ioBroker/ioBroker/blob/master/doc/STATE_ROLES.md) | the API, objects and roles in detail                                                                                                                                                         |

---

## 1. Structure and tools

- The project structure comes from the [Adapter Creator](https://adapter-creator.iobroker.in/) (`npx @iobroker/create-adapter@latest`) – no structure copied from another adapter or generated by an AI.
- ioBroker is only accessed through `@iobroker/adapter-core`, never the databases directly.
- The settings page is **JSONConfig** (`admin/jsonConfig.json`) – no `admin/index_m.html` (Admin2). Every field has the sizes `xs` to `xl`, with `xs: 12` (the repository checker tests it).
- The UI follows the [style guide for the adapter surface](https://www.iobroker.com/docs/dev/styleguideui.md): labels say what happens and name the unit, sensible defaults, error messages say what to do. The tab follows the theme of the admin (light/dark) and works in a narrow window; colors that do not come from the theme must be readable in both themes.
- Develop and test with the [dev-server](https://www.iobroker.com/docs/dev/devserver.md) in the project folder, not on a production system.
- No unused folders (`www`, `widgets`) and no entries for them in `package.json` `files`.
- Own files of the adapter go to the ioBroker file storage, never to a folder below `/opt/iobroker` – only then they are in backups and survive updates.

## 2. Life cycle and resources

- Timers only with `this.setTimeout` / `this.setInterval` (they are cleared when the instance stops) – not the ones of Node.js.
- `onUnload` stops **everything**: timers, subscriptions, connections, a running background job – then calls the callback. Missing cleanup is the most common fault in adapters and breaks compact mode.
- Never `process.exit()` – use `this.terminate()`.
- The adapter must work in **compact mode**: start → run → stop → restart, without anything left running.
- Use access sparingly: read only as often as values change, write only changed values, create objects once.

## 3. Objects and states (if the adapter creates any)

- Hierarchy `device` → `channel` → `state`; every level of an ID is created explicitly (for `a.b.c` also `a` and `a.b`).
- IDs only with `A-Za-z0-9-_`, no spaces or special characters.
- Correct [roles](https://github.com/ioBroker/ioBroker/blob/master/doc/STATE_ROLES.md) – `state` only when nothing else fits. Also `type`, `unit`, `min`, `max`, `read`, `write`.
- `ack: true` for confirmed values, `ack: false` for commands.
- `setObjectNotExists` / `extendObject` instead of overwriting objects with `setObject`.
- `info.connection` only if the adapter connects to something outside ioBroker.
- A port the adapter listens on is set with `port` and `bind` (the address to listen on, `v6bind` for IPv6): js-controller 8 registers it from these two as a resource in use. The address of a device or server the adapter connects to is called `ip` (with its `port`), never `bind` – then `common.declareUsedResources: false`, so the port of the device is not listed as occupied.

## 4. Security and privacy

- Secrets in the own settings go to `encryptedNative` **and** `protectedNative` in `io-package.json`.
- Never write secrets to the log – not even at `debug`; log excerpts end up in forum posts.
- No private data in the repository: no local IP addresses or host names, no private e-mail addresses, no tokens. The public contact address is the one in `package.json`.

## 5. Logging

- Log messages are in **English** (unless passed on 1:1 from an external source).
- `info` for normal operation: start, stop, connection, what a user-started job did (start, counts, end). Everything else is `debug`. No line per second in normal operation.
- Error messages say what to do – never just `Error: undefined`.

## 6. Translations

- All texts of the settings page in `admin/i18n/<lang>.json` with `"i18n": true` – no texts in the JSONConfig itself.
- All 11 ioBroker languages: en, de, ru, pt, nl, fr, it, es, pl, uk, zh-cn – for the settings page, the tab and `common.news`. The [translator](https://translator.iobroker.in/) helps.

## 7. Documentation

- `README.md` in **English**: description, links to the documentation in every language, changelog, license. No install section.
- Documentation per language in `doc/<lang>/README.md`, referenced by `common.docs` in `io-package.json` (English required, German welcome).
- Changelog in `README.md`, newest first, short lines; new entries under `### **WORK IN PROGRESS**`.
- License in `io-package.json`, `README.md` **and** as `LICENSE` file.

## 8. Tests

- CI with the standard workflow `test-and-release.yml` and the ioBroker testing actions (check, adapter with package and integration tests, deploy). The repository checker requires Linux and Windows (since 5.24.5); macOS is optional.
- Every change comes with tests for it. Logic that is hard to test inside the adapter (file access, permission checks, …) is moved to a module that can be tested without ioBroker.
- Before a commit: `npm run check`, `npm run lint`, `npm test` without errors.

## 9. Publishing

- GitHub repository `ioBroker.<name>` (capital B), npm package `iobroker.<name>` (lower case).
- `io-package.json`: `type` (category), `connectionType`, `dataSource`, `authors`, `licenseInformation`, `titleLang` without the words "ioBroker" and "Adapter"; `package.json`: `author`.
- Same version in `package.json`, `package-lock.json` and `io-package.json`; semantic versions (patch = fixes, minor = features, major = breaking).
- `common.news` for every published version, at least in English – here in all 11 languages, and only for versions that exist on npm.
- npm via trusted publishing from GitHub Actions (no token in the repository). The **`iobroker` organization is a co-owner** of the npm package.
- Before adding to a repository: [Adapter Checker](https://adapter-check.iobroker.in/) and repochecker without errors.
- Latest first; stable only after a forum test thread with user feedback.

## 10. Working with AI assistants

- The AI writes logic, tests and documentation – not the project structure, `io-package.json` or the settings page from scratch.
- AI code is always reviewed and understood before it is committed.
- Give the AI this file and the sources above as context; AI knowledge of ioBroker is often outdated (Admin2, `role: "state"`, Node.js timers, `process.exit()`).
- Every AI assistant reads [AGENTS.md](AGENTS.md) (Claude Code through `CLAUDE.md`): the short version of these rules with the commands, the definition of done and what it must never do without being asked. Keep it in step with this file.
- Look up ioBroker facts with the ioBroker docs MCP server instead of answering from memory: `claude mcp add --transport http --scope user iobroker-docs https://rag.iobroker.net/mcp` (tools `search_adapter_development` for adapter code, `search_iobroker_docs` for everything else). Its results are background knowledge – name the source file and check it against the current docs. Verified facts it misses or gets wrong go to the [AI knowledge base](https://github.com/ioBroker/ai-knowledge) (`propose_knowledge`), nothing personal.
- Pre-review with the [review skill of the ioBroker team](https://github.com/iobroker-bot-orga/myClaude/blob/main/Skills/review-adapter-for-io-broker/SKILL.md) before a request to the repository and before every release: in Claude Code with the prompt `Review adapter <GitHub URL>`, an object dump of a test system attached if possible. Fix the findings as far as they are right, comment on wrong ones, and attach the final report to the PR in ioBroker.repositories. A local copy lies in `.claude/skills/review-adapter-for-io-broker/` (not committed: `.claude/` is ignored) – update it from the link before use.

---

## 11. Rules of this adapter (Object Radar)

- **Read only.** The adapter never writes objects, states or files of other adapters.
- **Only administrators.** The tab shows everything the adapter reads as the system, so requests are only answered for the admin (`isAllowedSender`) and for users in `system.group.administrator` (`userRefusal`, needs admin ≥ 8.1.0 and js-controller ≥ 7.2.5). Only the own commands are taken (`isCommand`).
- **Secrets never leave the adapter.** Objects are masked before they are searched or shown (`redactObject`), lines of scripts and files before they are sent (`redactText`). New kinds of output to the tab must be masked too.
- **Memory only on demand.** Objects and files are read when the user starts it in the tab and dropped after the set time; limits for one file and for all files together; old data is freed before reading again.
- **Nothing is skipped silently.** Whatever could not be read is counted and shown in the tab; "no hit" is never presented as "unused".
- **The tab never waits forever.** Timeouts for the connection and for every request, with a message that says what to do.
