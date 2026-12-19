# Release checklist

Every point must be fulfilled before a version tag (`vX.Y.Z`) is pushed. The tag starts the release: tests, npm (trusted publishing) and the GitHub release.

Rules: [GUIDELINES.md](GUIDELINES.md) and [ioBroker.repositories – requirements and best practices](https://github.com/ioBroker/ioBroker.repositories#requirements-for-an-adapter-to-get-added-to-the-beta-latest-repository)

## 1. Code and tests

- [ ] `npm run check`, `npm run lint`, `npm test`, `npm run test:integration` without errors
- [ ] Tested in the dev-server: install, start, tab and settings page work; stop and restart leave nothing running (compact mode)
- [ ] Timers only with `this.setTimeout`/`this.setInterval`, cleared in `onUnload`; no `process.exit()`
- [ ] Secrets of other adapters stay hidden (`redact` tests)

## 2. Metadata

- [ ] Same version in `package.json`, `package-lock.json` and `io-package.json`
- [ ] `common.news` for the new version in all 11 languages (en, de, ru, pt, nl, fr, it, es, pl, uk, zh-cn) – and only for versions that exist on npm
- [ ] Changelog in `README.md` (English, newest first): short lines, only the latest versions – older ones move to `CHANGELOG_OLD.md`
- [ ] Texts of the settings page in `admin/i18n/<lang>.json` (no inline translations, `"i18n": true`)
- [ ] `common.docs` points to `doc/en/README.md` and `doc/de/README.md`
- [ ] `type`, `connectionType`, `dataSource`, `authors`, `licenseInformation`, `titleLang`, `desc` set

## 3. Documentation

- [ ] `README.md` in English: description, link to the documentation in every language, changelog, license – no install section
- [ ] `doc/en` and `doc/de` match the features of the version; screenshots up to date when the UI changed
- [ ] Settings page and tab looked at as the [style guide](https://www.iobroker.com/docs/dev/styleguideui.md) asks: in the light and the dark theme, in another language, in a narrow window (phone, about 400 px), settings saved empty and with wrong values – the messages say what to do

## 4. Privacy

- [ ] No private data in the repository: no local IP addresses or host names, no private e-mail addresses, no tokens
    ```bash
    git grep -nIiE "192\.168\.|10\.0\.|localhost:[0-9]+/|glpat-|npm_[A-Za-z0-9]{10}|ghp_" -- . ':!package-lock.json'
    ```
- [ ] Contact address is `smolo-dev@mail.de` (package.json, io-package.json, LICENSE, README)

## 5. Checks

- [ ] CI on `main` green: Linux and Windows with Node 22/24/26 (required by the repository checker), macOS with Node 24 (optional)
- [ ] Repochecker without errors (warnings checked):
    ```bash
    npx @iobroker/repochecker https://github.com/smolo-de/ioBroker.objectradar --local
    ```
- [ ] Adapter checker on https://adapter-check.iobroker.in/ without errors
- [ ] AI pre-review with the review skill of the ioBroker team (see [GUIDELINES.md](GUIDELINES.md#10-working-with-ai-assistants)): `Review adapter https://github.com/smolo-de/ioBroker.objectradar`, findings fixed or commented, final report kept for the PR

## 6. Guidelines

- [ ] Sources of [GUIDELINES.md](GUIDELINES.md) read again (ioBroker docs, repository requirements, AI developer guide, update guides of create-adapter; facts looked up with the ioBroker docs MCP server) – new or changed rules added to `GUIDELINES.md` and `AGENTS.md`
- [ ] Every point of `GUIDELINES.md` checked against the version, deviations fixed or named in the release
- [ ] Compact mode tested: start → run → stop → restart in compact mode
- [ ] npm: the `iobroker` organization is an owner of the package (`npm owner ls iobroker.objectradar`)

## 7. Release

- [ ] Commit `Release X.Y.Z`, push `main`, then push the tag `vX.Y.Z`
- [ ] GitHub release text with the sections **✨ New features**, **🔧 Changes**, **🐛 Bug fixes** (write `none` if empty): `gh release edit vX.Y.Z --notes-file …`
- [ ] Deploy job green; `npm view iobroker.objectradar version` shows the new version; GitHub release exists
