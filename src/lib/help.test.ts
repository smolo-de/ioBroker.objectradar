import { expect } from 'chai';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { COMMANDS, HELP } from './help';

/** The commands of the handlers in src/main.ts, plus help */
function commandsOfMain(): string[] {
    const source = fs.readFileSync(path.join(__dirname, '../main.ts'), 'utf8');
    const start = source.indexOf('private readonly handlers');
    const end = source.indexOf('\n    };', start);
    const handlers = [...source.slice(start, end).matchAll(/^ {8}(\w+): async/gm)].map(m => m[1]);
    return ['help', ...handlers];
}

describe('help', () => {
    it('lists exactly the commands onMessage answers', () => {
        expect(COMMANDS.map(c => c.command).sort()).to.deep.equal(commandsOfMain().sort());
    });

    it('names every command', () => {
        for (const { command } of COMMANDS) {
            expect(HELP.includes(command), command).to.equal(true);
        }
    });

    it('keeps the lines short', () => {
        for (const line of HELP.split('\n')) {
            expect(line.length, line).to.be.at.most(120);
        }
    });
});
