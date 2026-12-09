#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const source = fs.readFileSync(path.join(dirname, '../src/utilities/compat/fine.ts'), 'utf8');
const output = ts.transpileModule(source, {
	compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText;
const compiledModule = { exports: {} };
const context = vm.createContext({
	module: compiledModule,
	exports: compiledModule.exports,
	require(id) {
		if ( id === 'utilities/events' )
			return { EventEmitter: class {} };
		if ( id === 'utilities/module' )
			return { __esModule: true, default: class {} };
		throw new Error(`Unexpected import: ${id}`);
	}
});

vm.runInContext(output, context);
const Fine = compiledModule.exports.default;
const cached = { accessor: '__reactFiber$fixture' };

for (const input of [null, undefined]) {
	assert.equal(Fine.prototype.getReactInstance.call({ accessor: null }, input), null, `uncached ${input}`);
	assert.equal(Fine.prototype.getReactInstance.call(cached, input), null, `cached ${input}`);
}

const react = {};
const node = { '__reactFiber$fixture': react };
const uncached = { accessor: null };
assert.equal(Fine.prototype.getReactInstance.call(uncached, node), react, 'uncached accessor');
assert.equal(uncached.accessor, '__reactFiber$fixture');
assert.equal(Fine.prototype.getReactInstance.call(cached, node), react, 'cached accessor');

console.log('fine-selfcheck: ok (null/undefined nodes and cached/uncached accessors)');
