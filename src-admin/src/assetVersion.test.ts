import { expect } from 'chai';
import { versionAssets } from './assetVersion';

describe('assetVersion', () => {
    it('asks for the files of the build with the version', () => {
        const html = [
            '<script src="../../lib/js/socket.io.js"></script>',
            '<script type="module" crossorigin src="./build/tab.js"></script>',
            '<link rel="stylesheet" crossorigin href="./build/tab.css">',
        ].join('\n');
        expect(versionAssets(html, '0.3.0')).to.equal(
            [
                '<script src="../../lib/js/socket.io.js"></script>',
                '<script type="module" crossorigin src="./build/tab.js?v=0.3.0"></script>',
                '<link rel="stylesheet" crossorigin href="./build/tab.css?v=0.3.0">',
            ].join('\n'),
        );
    });

    it('adds the version only once', () => {
        const html = '<script src="./build/tab.js?v=0.2.0"></script>';
        expect(versionAssets(html, '0.3.0')).to.equal(html);
    });
});
