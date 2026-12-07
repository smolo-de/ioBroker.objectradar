/*
 * The files of the tab have fixed names (build/tab.js, build/tab.css): a hashed name of an old
 * tab.html still cached by the browser pointed to a file that the update had deleted. So that the
 * browser still loads the new files after an update, tab.html asks for them with the version.
 */

/**
 * tab.html with `?v=<version>` at every file of the build
 *
 * @param html - tab.html as built
 * @param version - version of the adapter
 */
export function versionAssets(html: string, version: string): string {
    const v = encodeURIComponent(version);
    return html.replace(/((?:src|href)=")(\.\/build\/[^"?]+)(")/g, `$1$2?v=${v}$3`);
}
