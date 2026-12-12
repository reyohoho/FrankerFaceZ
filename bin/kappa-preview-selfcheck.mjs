import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = file => readFileSync(new URL('../src/modules/chat/' + file, import.meta.url), 'utf8');
const regex = read('link_media_regex.js').replaceAll('export ', '');
const proxy = read('rte_image_cdn_proxy.js').replace(/^import .*;$/gm, '').replaceAll('export ', '');
const {KAPPA_LOL_URL, applyRteImageCdnProxy, applyRteImageUrlsDeep} = new Function(
	regex + proxy + '\nreturn {KAPPA_LOL_URL, applyRteImageCdnProxy, applyRteImageUrlsDeep}'
)();
for (const host of ['kappa.lol', 'kappalol.com']) {
	const url = 'https://' + host + '/rZiIC2?size=original';
	const expected = 'https://cdn.rte.net.ru/' + url;
	assert.equal(KAPPA_LOL_URL.test(url), true);
	assert.equal(applyRteImageCdnProxy(url), expected);
	const card = {full: [{type: 'gallery', items: [{type: 'image', url}]}]};
	applyRteImageUrlsDeep(card);
	applyRteImageUrlsDeep(card);
	assert.equal(card.full[0].items[0].url, expected);
}
const other = 'https://kappalol.com.example.org/test';
assert.equal(KAPPA_LOL_URL.test(other), false);
assert.equal(applyRteImageCdnProxy(other), other);
console.log('PASS Kappa previews through the RTE mirror');
