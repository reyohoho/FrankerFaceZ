// Minimal AdGuard Extra 1.1.41 parser boundary; no third-party script or network requests.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/rte_vod_unlock.js', import.meta.url), 'utf8');
function fixture(extra = true, options, failPatched = false) {
  const blobs = new Map();
  let next = 0;
  class TestURL extends URL {
    static createObjectURL(blob) {
      const url = 'blob:https://www.twitch.tv/' + next++;
      blobs.set(url, blob.source);
      return url;
    }
    static revokeObjectURL(url) {
      blobs.delete(url);
    }
  }
  class Worker {
    constructor(url, options) {
      if (failPatched && url !== original) throw Error('fixture constructor failure');
      this.url = url;
      this.options = options;
      this.listeners = {};
    }
    addEventListener(type, callback) {
      this.listeners[type] = callback;
    }
    terminate() {}
  }
  const ctx = vm.createContext({
    Worker,
    URL: TestURL,
    Blob: class {
      constructor(parts) {
        this.source = parts.join('');
      }
    },
    XMLHttpRequest: class {
      open(method, url) { this.url = url; }
      overrideMimeType() {}
      send() {
        this.status = blobs.has(this.url) ? 200 : 404;
        this.responseText = blobs.get(this.url) || '';
      }
    },
  });
  ctx.window = ctx;
  if (extra) vm.runInContext(`const OldWorker = Worker;
    Worker = class extends OldWorker {
      constructor(twitchBlobUrl) {
        const xhr = new XMLHttpRequest(); xhr.open('GET', twitchBlobUrl, false); xhr.send();
        const target = xhr.responseText.split("'")[1];
        super(URL.createObjectURL(new Blob(["const pendingFetchRequests = new Map(); importScripts('" + target + "');"])));
      }
    };`, ctx);
  vm.runInContext(source, ctx);
  const installed = ctx.Worker;
  vm.runInContext(source, ctx);
  assert.equal(ctx.Worker, installed, 'page hook is idempotent');
  const original = TestURL.createObjectURL(new ctx.Blob(["importScripts('https://fixture.invalid/worker.js');"]));
  const instance = new ctx.Worker(original, options);
  const worker = vm.createContext({fetch: async () => new Response('#EXTM3U\n-unmuted'), Request, Response});
  worker.self = worker;
  worker.importScripts = url => {
    if (url === 'https://fixture.invalid/worker.js') {
      worker.starts = (worker.starts || 0) + 1;
      return;
    }
    assert(blobs.has(url), 'imported worker URL exists: ' + url);
    vm.runInContext(blobs.get(url), worker);
  };
  vm.runInContext(blobs.get(instance.url), worker);
  return {instance, worker, blobs, original};
}
for (const extra of [true, false]) {
  const {worker, instance, blobs, original} = fixture(extra, {name: 'fixture'});
  assert.equal(worker.starts, 1, 'original worker starts once');
  assert((await (await worker.fetch('https://fixture.cloudfront.net/test.m3u8')).text()).includes('-muted'), 'VOD unlock patch survives the foreign wrapper');
  if (!extra) assert.equal(instance.options.name, 'fixture', 'native options survive');
  const before = blobs.size;
  instance.terminate();
  assert.equal(blobs.size, before - 2, 'terminate releases both owned URLs');
  assert(blobs.has(original), 'foreign source URL is not revoked');
}
for (const type of ['message', 'error']) {
  const {instance, blobs} = fixture(false);
  const before = blobs.size;
  instance.listeners[type]();
  assert.equal(blobs.size, before - 2, type + ' releases both owned URLs');
}
const module = fixture(false, {type: 'module'});
assert.equal(module.instance.url, module.original, 'module workers are not rewritten to importScripts');
const failed = fixture(false, undefined, true);
assert.equal(failed.instance.url, failed.original, 'constructor failure falls back to the original worker');
assert.equal(failed.blobs.size, 1, 'failed constructor releases both owned URLs');
console.log('vod-unlock: AdGuard Extra parser, VOD patch, original startup, options, module guard, fallback and URL cleanup OK');
