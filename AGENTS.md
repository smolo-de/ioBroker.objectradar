# AGENTS.md

Instructions for AI coding agents (Claude Code, GitHub Copilot, Codex, Cursor, Gemini and others) working on **ioBroker.objectradar** (Object Radar), an ioBroker adapter that finds where an object or state is used: scripts, VIS, Lovelace, adapter settings, aliases, rooms, scenes and files. It only reads; the one thing it writes is its own setting `excludeFiles`, when the user clicks "Leave out in future" in the tab.

Read this file completely before you change anything. ioBroker changes faster than your training data: when this file contradicts what you remember, this file wins. The full rule set of this project is in [GUIDELINES.md](GUIDELINES.md), the checks before a release are in [RELEASING.md](RELEASING.md). When you are not sure, look it up instead of guessing (see "Look it up" below). Keep this file up to date when the project structure changes.

Based on the `AGENTS.md` that [`@iobroker/create-adapter`](https://github.com/ioBroker/create-adapter) generates (TypeScript with React), adapted to this project.

## Project

- Language: TypeScript. `build-adapter` compiles `src/` into `build/`; Vite builds the tab from `src-admin/` into `admin/build/` and `admin/tab.html`. Never edit `build/`, `admin/build/` or `admin/tab.html`; they are not in git (`common.nogit` is `true`).
- Minimum Node.js version: 22. Do not use APIs that are newer.
- One `package.json` for the adapter and the tab: there is no separate package in `src-admin/`.

| Path                                     | Purpose                                                                                                       |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `io-package.json`                        | ioBroker metadata: titles, news, dependencies, default config (`native`), `adminTab`                          |
| `package.json`                           | npm metadata, dependencies and scripts                                                                        |
| `src/main.ts`                            | Adapter: reads objects and files on demand, answers the commands of the tab                                   |
| `src/lib/`                               | Logic that is tested without ioBroker (search, paths, masking of secrets, settings, …), with `*.test.ts`      |
| `src-admin/`                             | The tab (React, Vite), texts in `src-admin/src/i18n/<lang>.json`                                              |
| `admin/jsonConfig.json`, `admin/i18n/`   | Settings page (jsonConfig) and its texts                                                                      |
| `doc/en/`, `doc/de/`, `doc/img/`         | User documentation and screenshots                                                                            |
| `test/`                                  | Package tests and integration test                                                                            |
| `.github/workflows/test-and-release.yml` | CI: checks, tests on Linux, Windows and macOS with Node.js 22/24/26, release to npm when a `v*` tag is pushed |

## Commands

- `npm run build`: build the adapter and the tab.
- `npm run check`: type-check the adapter and the tab.
- `npm run lint`: ESLint with `@iobroker/eslint-config`.
- `npm test`: unit tests (`src/**/*.test.ts`, `src-admin/src/**/*.test.ts`) and package tests.
- `npm run test:integration`: starts a real js-controller with the adapter.
- `npx prettier --write <files>`: format Markdown and JSON you changed.

### Definition of done

A change is finished only when these commands pass, and you have run them yourself:

- `npm run build`
- `npm run check`
- `npm run lint`
- `npm test`
- `npm run test:integration`

Do not report success without running them, and report failures honestly. A change the user can see is also tried in the dev-server (`.dev-server/default`). For bigger changes run the repository checker:

```bash
npx @iobroker/repochecker https://github.com/smolo-de/ioBroker.objectradar --local
```

## Never do this without an explicit request of the user

- Create a release, change the version, edit `common.news`, publish to npm, create or push git tags. npm versions cannot be reused, and `v*` tags cannot be deleted or moved.
- Push to `main` or merge pull requests: `main` only takes pull requests, and the user merges them.
- Open or comment on issues and pull requests, post in the forum, or change the entry in the ioBroker repositories.
- Rename the adapter or change `common.name`.
- Weaken checks to make them pass: no `eslint-disable`, `@ts-ignore`, `any` casts, skipped tests or changes of the CI workflow as a workaround. Fix the cause.
- Rewrite or reformat code that is not part of the task.
- Commit secrets or personal data: no API keys, passwords, tokens, private e-mail addresses, local IP addresses or host names in code, tests, docs, logs or commits. The public contact address is the one in `package.json`.
- Rewrite git history (`git commit --amend`, rebase, force-push).

## Rules of this adapter

These come first; [GUIDELINES.md](GUIDELINES.md) section 11 explains them.

- **Read only.** Never write, extend or delete objects, states or files of other adapters or of `system.*`. The only write is the command `exclude`: it adds a row to the own setting `excludeFiles` with `updateConfig()`, and only for a file the last reading skipped.
- **Only administrators.** Every request of the tab is checked (`isAllowedSender`, `userRefusal`); only the own commands are taken (`isCommand`). The one exception is `help` (`src/lib/help.ts`), answered to every sender because it shows no data; keep its `COMMANDS` and text in step with the handlers (a test checks it).
- **Secrets never leave the adapter.** Objects are masked before they are searched or shown (`redactObject`), lines of scripts and files before they are sent (`redactText`). Every new kind of output to the tab is masked too.
- **Memory only on demand.** Data is read when the user starts it in the tab and dropped after the set time; limits for one file and for all files together.
- **Nothing is skipped silently.** What could not be read is counted and shown; "no hit" is never presented as "unused".
- **The tab never waits forever.** Timeouts for the connection and for every request, with a message that says what to do.
- The adapter creates no objects or states of its own. Adding some needs the user's decision first.

## ioBroker rules

- Code, identifiers, comments, log messages, README and commit messages are in English. Other languages only come from the translation files.
- Talk to ioBroker only through the adapter object of `@iobroker/adapter-core`: no direct access to the databases or to the files of the installation.
- `onUnload(callback)` stops all timers and subscriptions and drops the read data, then calls `callback()` in every case. The adapter must work in compact mode.
- Timers only with `this.setTimeout()`/`this.setInterval()` and their `clear…` functions. Never `process.exit()`, use `this.terminate()`.
- Handle every rejected promise; unhandled rejections crash the adapter.
- Logging: `info` for start, stop and what a reading started by the user did; details with `debug`. Never log secrets.
- Every setting has a default in `native` (`io-package.json`) and is checked in code (`src/lib/config.ts`), not only in the UI.
- `common.connectionType`, `common.dataSource` and `common.tier` stay correct when the adapter changes.
- Translations: all 11 languages (en, de, ru, pt, nl, fr, it, es, pl, uk, zh-cn) for the settings page (`admin/i18n`), the tab (`src-admin/src/i18n`) and `common.news`. Write the English text first; every language file must be complete and really translated.
- User-visible changes go into `README.md` under `### **WORK IN PROGRESS**`, one short line each, and into `doc/en` and `doc/de`; screenshots are renewed when the UI changes.
- Dependencies: few, maintained, `node:` prefix for built-ins. Install with `npm install` so `package-lock.json` stays in sync. No major updates of `@iobroker/*`, TypeScript or ESLint as a side effect.
- Tests: new logic gets tests in `src/lib` or `src-admin/src` (Mocha, chai). Tests never use real credentials.

## Look it up

- The ioBroker docs MCP server searches the docs, the adapter API, the create-adapter templates, testing and the repository checker rules: `claude mcp add --transport http --scope user iobroker-docs https://rag.iobroker.net/mcp`. Name the source file of what you use.
- The update guides of create-adapter (`docs/updates`) say what changed for existing adapters: https://github.com/ioBroker/create-adapter/tree/master/docs/updates
- Further sources: the table at the top of [GUIDELINES.md](GUIDELINES.md).

## Typical mistakes of AI agents in this project

- Writing `io-package.json`, the CI workflow or the ESLint configuration from memory instead of changing the existing files.
- Showing data in the tab without masking it, or answering a request without the administrator check.
- Treating "no hit" as "not used", or dropping files without counting them.
- Texts only in English or German, or a new key missing in some of the 11 language files.
- Global `setTimeout()`/`setInterval()` that keep running after the instance stopped.
- Inventing APIs of js-controller, admin or `@iobroker/*` packages instead of looking them up.
