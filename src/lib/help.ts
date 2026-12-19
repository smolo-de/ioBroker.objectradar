/*
 * The answer to the message `help` for AI agents and script authors (docs/en/dev/adapterhelp.md of
 * ioBroker.docs). Only `help` is answered to every sender; all other commands serve the tab in admin
 * and are refused for other senders (lib/access.ts), so the text says so instead of describing them.
 */

/** A command the adapter answers; `write` = it changes something */
export interface HelpCommand {
    /** name of the command */
    command: string;
    /** has an effect (starts or stops reading, drops data, changes the settings) */
    write: boolean;
}

/** The commands `onMessage` answers - `help` and the handlers of main.ts */
export const COMMANDS: HelpCommand[] = [
    { command: 'help', write: false },
    { command: 'search', write: false },
    { command: 'ids', write: false },
    { command: 'children', write: false },
    { command: 'levels', write: false },
    { command: 'subtree', write: false },
    { command: 'instances', write: false },
    { command: 'nodes', write: false },
    { command: 'status', write: false },
    { command: 'load', write: true },
    { command: 'cancel', write: true },
    { command: 'extend', write: true },
    { command: 'drop', write: true },
    { command: 'exclude', write: true },
];

export const HELP = `ioBroker.objectradar: shows in its tab in admin where an object ID is used: scripts, aliases, enums,
scenes, vis and Lovelace views, charts, settings of other adapters at the object, and files of the adapters. It reads
all objects and files only when the user starts it in the tab and drops them after a set time.

Commands (sendTo objectradar.0):
- help {}: this text; answer {help, commands}
- search, ids, children, levels, subtree, instances, nodes, status, load, cancel, extend, drop, exclude: for the tab
  in admin, not for agents. They are refused for any other sender; answer {ok: false, error: {code: 'FORBIDDEN'}}.

How to talk to the user:
- To find where a state is used, send the user to the tab "Object Radar" in admin and let them search there.
- Do not try the other commands: they show the content of all objects and are only for administrators in admin.`;
