import { expect } from 'chai';
import { MAX_FILE_KB, MAX_RESCAN_MINUTES, maxFileKb, rescanMinutes } from './config';

describe('config', () => {
    it('rescanMinutes: default, off, invalid and too large values', () => {
        expect(rescanMinutes(undefined)).to.equal(60);
        expect(rescanMinutes(0)).to.equal(0);
        expect(rescanMinutes('15')).to.equal(15);
        expect(rescanMinutes(-5)).to.equal(60);
        expect(rescanMinutes('abc')).to.equal(60);
        expect(rescanMinutes(10_000_000)).to.equal(MAX_RESCAN_MINUTES);
        expect(MAX_RESCAN_MINUTES * 60_000).to.be.at.most(2_147_483_647);
    });

    it('maxFileKb: default, invalid and too large values', () => {
        expect(maxFileKb(undefined)).to.equal(5120);
        expect(maxFileKb(0)).to.equal(5120);
        expect(maxFileKb(-1)).to.equal(5120);
        expect(maxFileKb('200')).to.equal(200);
        expect(maxFileKb(1e12)).to.equal(MAX_FILE_KB);
    });
});
