import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const source = readFileSync(new URL('../src/settings/providers.ts', import.meta.url), 'utf8');
const {outputText} = ts.transpileModule(source, {
	compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020}
});
let full = false;
const localStorage = {
	setItem(key, value) {
		if (full) throw new DOMException('Storage is full', 'QuotaExceededError');
		this[key] = value;
	}
};
const exports = {};
vm.runInNewContext(outputText, {
	exports, localStorage,
	window: {location: {host: 'www.twitch.tv'}, addEventListener() {}},
	require(id) {
		if (id === 'utilities/events') return {EventEmitter};
		if (id === 'utilities/object') return {has: Object.hasOwn};
		if (id === '../utilities/rte_storage_constants') return {FFZ_LS_PREFIX: 'test:'};
		if (id === 'utilities/blobs') return {};
		throw new Error('Unexpected import ' + id);
	}
});

const provider = new exports.LocalStorageProvider(null);
const writes = [];
provider.on('set', key => writes.push(provider.get(key)));
provider.set('favorites', ['first']);
full = true;
assert.throws(() => provider.set('favorites', []), {name: 'QuotaExceededError'});
assert.throws(() => provider.set('new-key', 1), {name: 'QuotaExceededError'});
assert.equal(provider.has('new-key'), false);
assert.deepEqual(provider.get('favorites'), ['first']);
assert.deepEqual(writes, [['first']]);
full = false;
provider.set('favorites', [...provider.get('favorites'), 'second']);
assert.deepEqual(JSON.parse(localStorage['test:favorites']), ['first', 'second']);
assert.deepEqual(writes, [['first'], ['first', 'second']]);
console.log('local-storage-selfcheck: ok');
