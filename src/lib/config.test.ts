import { expect } from 'chai';
import {
    keepMinutes,
    MAX_FILE_KB,
    MAX_KEEP_MINUTES,
    MAX_PLACES,
    MAX_TOTAL_MB,
    maxFileKb,
    maxPlaces,
    maxTotalMb,
} from './config';

describe('config', () => {
    it('keepMinutes: default, never, invalid and too large values', () => {
        expect(keepMinutes(undefined)).to.equal(30);
        expect(keepMinutes(0)).to.equal(0);
        expect(keepMinutes('15')).to.equal(15);
        expect(keepMinutes(-5)).to.equal(30);
        expect(keepMinutes('abc')).to.equal(30);
        expect(keepMinutes(10_000_000)).to.equal(MAX_KEEP_MINUTES);
        expect(MAX_KEEP_MINUTES * 60_000).to.be.at.most(2_147_483_647);
    });

    it('maxFileKb: default, invalid and too large values', () => {
        expect(maxFileKb(undefined)).to.equal(5120);
        expect(maxFileKb(0)).to.equal(5120);
        expect(maxFileKb(-1)).to.equal(5120);
        expect(maxFileKb('200')).to.equal(200);
        expect(maxFileKb(1e12)).to.equal(MAX_FILE_KB);
    });

    it('maxTotalMb: default, no limit, invalid and too large values', () => {
        expect(maxTotalMb(undefined)).to.equal(200);
        expect(maxTotalMb(0)).to.equal(0);
        expect(maxTotalMb('50')).to.equal(50);
        expect(maxTotalMb(-1)).to.equal(200);
        expect(maxTotalMb('abc')).to.equal(200);
        expect(maxTotalMb(1e9)).to.equal(MAX_TOTAL_MB);
    });

    it('maxPlaces: default 5, invalid and too large values', () => {
        expect(maxPlaces(undefined)).to.equal(5);
        expect(maxPlaces(3)).to.equal(3);
        expect(maxPlaces('8')).to.equal(8);
        expect(maxPlaces(0)).to.equal(5);
        expect(maxPlaces(-2)).to.equal(5);
        expect(maxPlaces('abc')).to.equal(5);
        expect(maxPlaces(2.7)).to.equal(2);
        expect(maxPlaces(1e6)).to.equal(MAX_PLACES);
    });
});
