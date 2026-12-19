import { expect } from 'chai';
import { DEFAULT_EXCLUDE, excludedBy, MAX_PATTERNS, parseExclude, withPattern } from './exclude';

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
        expect(parseExclude(null).length).to.equal(DEFAULT_EXCLUDE.length);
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

    it('the default leaves out program storages, not the storages of the instances', () => {
        const patterns = parseExclude(undefined);
        for (const location of ['devices/index.html', 'home3d/vendor/three.js', 'hm-rega/regascripts/rooms.fn']) {
            expect(excludedBy(patterns, location), location).to.not.equal(undefined);
        }
        for (const location of [
            'devices.0/x.json',
            'home3d.0/project.json',
            'hm-rega.0/x',
            'vis.0/main/vis-views.json',
        ]) {
            expect(excludedBy(patterns, location), location).to.equal(undefined);
        }
    });
});

describe('withPattern', () => {
    it('adds an active row at the end and keeps the others', () => {
        const value = [{ active: false, pattern: 'vis', desc: 'off' }];
        const { rows } = withPattern(value, 'vis.0/big.json', 'too large');
        expect(rows).to.deep.equal([
            { active: false, pattern: 'vis', desc: 'off' },
            { active: true, pattern: 'vis.0/big.json', desc: 'too large' },
        ]);
        expect(value.length).to.equal(1);
    });

    it('never saved starts from the default', () => {
        const { rows } = withPattern(undefined, 'a/b', '');
        expect(rows?.map(r => r.pattern)).to.deep.equal([...DEFAULT_EXCLUDE.map(r => r.pattern), 'a/b']);
    });

    it('takes the older text format over as rows', () => {
        const { rows } = withPattern('vis\n# comment\n\nicons-*', 'a/b', 'x');
        expect(rows?.map(r => r.pattern)).to.deep.equal(['vis', 'icons-*', 'a/b']);
    });

    it('switches an inactive row on instead of adding it twice', () => {
        const { rows } = withPattern([{ active: false, pattern: 'a/b', desc: 'mine' }], 'a/b', 'new');
        expect(rows).to.deep.equal([{ active: true, pattern: 'a/b', desc: 'mine' }]);
    });

    it('refuses an active row that is there, and more than MAX_PATTERNS', () => {
        expect(withPattern([{ active: true, pattern: 'a/b', desc: '' }], 'a/b', '').refusal).to.equal('EXISTS');
        const full = Array.from({ length: MAX_PATTERNS }, (_, i) => ({ active: true, pattern: `p${i}`, desc: '' }));
        expect(withPattern(full, 'a/b', '').refusal).to.equal('FULL');
    });
});
