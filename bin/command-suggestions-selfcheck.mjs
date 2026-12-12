import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../src/sites/twitch-twilight/modules/chat/input.jsx', import.meta.url), 'utf8');
const {outputText} = ts.transpileModule(source, {
	fileName: 'input.jsx',
	compilerOptions: {
		target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS,
		jsx: ts.JsxEmit.React, jsxFactory: 'createElement'
	}
});
const input = {};
new Function('exports', 'require', outputText)(input, () => ({default: class {}}));

const query = [{name: 'query', isRequired: true}];
const commands = Object.freeze([
	{name: 'host', forms: [
		{description: 'Host a channel', commandArgs: [{name: 'channel', isRequired: true}]},
		{description: 'Stop hosting', words: 'end'}
	]},
	{name: 'sharedchat', runOnEnter: true}
]);
const addon = {name: 'pasta', description: 'Search', commandArgs: query, ffz_group: 'ReYohoho'};
const errors = [];
const module = {
	site: {getReact: () => ({createElement: (_, props, ...children) => children.flat(Infinity).filter(Boolean).join('')})},
	chat: {CommandPrefixes: ['/', '!']},
	fine: {searchParent: () => null},
	makeEvent: event => event,
	emit: (_, event) => event.commands.push(addon, {name: 'test', prefix: '!'}),
	log: {error: (_, error) => errors.push(error)}
};
const inst = {
	props: {getCommands: () => commands},
	formsOf: cmd => cmd.forms ?? [{description: cmd.description, commandArgs: cmd.commandArgs}],
	doesCommandMatchTerm: (cmd, term) => cmd.name.startsWith(term.toLowerCase()),
	sortCommands: (a, b) => a.name.localeCompare(b.name),
	determineGroup: () => 'twitch',
	determineReplacement(cmd, form) {
		const arg = form.commandArgs?.[0];
		return ['/' + cmd.name, form.words, arg?.isRequired && '[' + arg.name + ']'].filter(Boolean).join(' ');
	},
	renderCommandSuggestion: (cmd, form, term) => [cmd.name, form.words, term],
	getCommands(input) {
		const cmd = commands[0], form = cmd.forms[1];
		return [this.determineReplacement(cmd, form), this.renderCommandSuggestion(cmd, form, input.slice(1))];
	}
};
input.default.prototype.overrideCommandMatcher.call(module, inst);
const matches = term => inst.getMatches(term, false, 0);
const all = matches('/');
assert.deepEqual(all.map(item => item.replacement), ['/host [channel]', '/host end', '/pasta [query]', '/sharedchat']);
assert.equal(all[0].selection, '[channel]');
assert.equal(all[1].selection, undefined);
assert.match(all[1].element, /end.*Stop hosting/);
assert.equal(matches('/sharedchat'), null);
const [pasta] = matches('/PAS');
assert.equal(pasta.group, 'ReYohoho');
assert.equal(pasta.selection, '[query]');
assert.equal(pasta.type, 'command');
assert.equal(matches('!t')[0].replacement, '!test');
assert.equal(matches('!unknown'), null);
assert.equal(inst.getMatches('/', false, 1), null);
assert.deepEqual(errors, []);

// A failing add-on must not interfere with Twitch's native two-argument replacement.
module.emit = () => { throw Error('add-on failed'); };
assert.deepEqual(matches('/h'), ['/host end', ['host', 'end', 'h']]);
inst.determineReplacement = () => { throw Error('native suggestions failed'); };
assert.equal(matches('/'), null);

// Older Twitch builds have only one form and no formsOf method.
module.emit = (_, event) => event.commands.push(addon);
delete inst.formsOf;
inst.determineReplacement = cmd => '/' + cmd.name;
assert.equal(matches('/pas')[0].replacement, '/pasta');
console.log('PASS Twitch command forms, FFZ add-ons, prefixes, native fallback and legacy matcher');
