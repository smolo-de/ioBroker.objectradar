import { expect } from 'chai';
import { DEFAULT_EXCLUDE, excludedBy, MAX_PATTERNS, parseExclude } from './exclude';

/**
 * The pattern that leaves the path out, as written - undefined if none
 *
 * @param setting - value of the setting
 * @param location - storage/path
 */
function by(setting: string, location: string): string | undefined {
    return excludedBy(parseExclude(setting), location)?.text;
}

describe('exclude', () => {
    it('a name matches the storage, not a storage that only starts with it', () => {
        expect(by('vis', 'vis')).to.equal('vis');
        expect(by('vis', 'vis/js/app.js')).to.equal('vis');
        expect(by('vis', 'vis.0')).to.equal(undefined);
        expect(by('vis', 'vis.0/main/vis-views.json')).to.equal(undefined);
        expect(by('vis', 'vis-2')).to.equal(undefined);
    });

    it('* stands for any characters within one name', () => {
        expect(by('icons-*', 'icons-mfd-svg')).to.equal('icons-*');
        expect(by('icons-*', 'icons-mfd-svg/a/b.svg')).to.equal('icons-*');
        expect(by('icons-*', 'myicons-x')).to.equal(undefined);
        expect(by('vis.0/main/alt-*.json', 'vis.0/main/alt-1.json')).to.equal('vis.0/main/alt-*.json');
        expect(by('vis.0/main/alt-*.json', 'vis.0/main/sub/alt-1.json')).to.equal(undefined);
        expect(by('a.0/x?.json', 'a.0/x1.json')).to.equal('a.0/x?.json');
    });

    it('** stands for any number of folders, also none', () => {
        expect(by('**/*.min.js', 'vis.0/lib/jquery.min.js')).to.equal('**/*.min.js');
        expect(by('**/*.min.js', 'a.0/jquery.min.js')).to.equal('**/*.min.js');
        expect(by('**/*.min.js', 'a.0/app.js')).to.equal(undefined);
        expect(by('a.0/**/cache', 'a.0/x/y/cache/1.json')).to.equal('a.0/**/cache');
        expect(by('a.0/**/cache', 'a.0/cache')).to.equal('a.0/**/cache');
    });

    it('folder/** leaves out the folder itself, so it is not opened', () => {
        expect(by('home3d/vendor/**', 'home3d/vendor')).to.equal('home3d/vendor/**');
        expect(by('home3d/vendor/**', 'home3d/vendor/three.js')).to.equal('home3d/vendor/**');
        expect(by('home3d/vendor/**', 'home3d/vendorx')).to.equal(undefined);
        expect(by('home3d/vendor/', 'home3d/vendor')).to.equal('home3d/vendor');
    });

    it('takes characters of regular expressions literally', () => {
        expect(by('a.0/x(1).json', 'a.0/x(1).json')).to.equal('a.0/x(1).json');
        expect(by('a.0', 'a00')).to.equal(undefined);
        expect(by('a+b', 'aab')).to.equal(undefined);
    });

    it('ignores empty lines, comments, doubles and slashes at the ends', () => {
        const patterns = parseExclude(' vis \r\n\n# comment\n/vis-2/\nvis\nC:\\x');
        expect(patterns.map(p => p.text)).to.deep.equal(['vis', 'vis-2', 'C:/x']);
    });

    it('never saved gives the default, empty gives nothing, other types nothing', () => {
        expect(parseExclude(undefined).map(p => p.text)).to.deep.equal(DEFAULT_EXCLUDE.map(r => r.pattern));
        expect(parseExclude(null).length).to.equal(4);
        expect(parseExclude('')).to.deep.equal([]);
        expect(parseExclude([])).to.deep.equal([]);
        expect(parseExclude(42)).to.deep.equal([]);
    });

    it('takes the active rows of the table, ignores inactive and broken ones', () => {
        const patterns = parseExclude([
            { active: true, pattern: 'vis', desc: 'program files' },
            { active: false, pattern: 'vis-2', desc: 'switched off' },
            { pattern: 'icons-*' },
            { active: true, pattern: 42 },
            null,
            'text',
            { active: true, pattern: '  ', desc: 'empty' },
        ]);
        expect(patterns.map(p => p.text)).to.deep.equal(['vis', 'icons-*']);
    });

    it('reads at most MAX_PATTERNS patterns', () => {
        const many = Array.from({ length: MAX_PATTERNS + 20 }, (_, i) => `p${i}`).join('\n');
        expect(parseExclude(many).length).to.equal(MAX_PATTERNS);
    });
});
