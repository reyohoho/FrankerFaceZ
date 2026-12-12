import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../src/modules/chat/tokenizers.jsx', import.meta.url), 'utf8');
const {outputText} = ts.transpileModule(source, {
	fileName: 'tokenizers.jsx',
	compilerOptions: {
		target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS,
		jsx: ts.JsxEmit.React, jsxFactory: 'createElement'
	}
});
const tokenizers = {};
new Function('exports', 'require', outputText)(tokenizers, () => ({has: Object.hasOwn, MODIFIER_FLAGS: {}}));

function makeEmote(text, modifier = false, prefix = false) {
	return {
		modifier, modifier_prefix: prefix,
		token: {type: 'emote', text, mod: modifier, mod_prefix: prefix, source_modifier_flags: prefix ? 2 : 0}
	};
}
const emotes = {
	Base: makeEmote('Base'),
	Hat: makeEmote('Hat', true),
	Glow: makeEmote('Glow', true),
	'h!': makeEmote('h!', true, true)
};
const context = {
	context: {get: key => key === 'chat.emotes.enabled' ? 2 : 0},
	emotes: {getEmotes: () => emotes}
};
function parse(...parts) {
	const tokens = parts.map(part => typeof part === 'string' ? {type: 'text', text: part} : part);
	return tokenizers.AddonEmotes.process.call(context, tokens, {user: {}}).filter(t => t.type === 'emote');
}
for (const parts of [
	['Base hello Hat'], ['Base hello', ' Hat'], ['Base', ' hello ', 'Hat'], ['Base ', 'hello ', ' Hat'],
	['Base ', {type: 'link'}, ' Hat'], ['Base ', {type: 'mention'}, ' Hat'],
	[{type: 'emote', text: 'Base'}, ' hello ', ' Hat']
]) {
	const [base, hat] = parse(...parts);
	assert.equal(base.modifiers.length, 0, JSON.stringify(parts));
	assert.equal(hat.text, 'Hat');
}
assert.deepEqual(parse('Base', ' ', 'Hat Glow')[0].modifiers.map(t => t.text), ['Hat', 'Glow']);
assert.equal(parse('Base hello', ' Hat Glow')[1].modifiers[0].text, 'Glow');
assert.equal(parse('Base h! Hat')[0].modifiers[0].modifiers[0].text, 'h!');
console.log('PASS FFZ emote boundaries across split text, links, mentions, native emotes and modifiers');
