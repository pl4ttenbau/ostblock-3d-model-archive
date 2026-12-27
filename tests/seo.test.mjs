import test from 'node:test';
import assert from 'node:assert/strict';
import { absoluteUrl, modelSchema, seoHead, siteAddress, sitemap } from '../scripts/seo.mjs';

const site = { title: 'Eastern 3D Archive', description: 'Open models', siteUrl: 'https://example.org/archive/', socialImage: 'media/poster.png' };
const model = { slug: 'test-model', status: 'ready', title: 'A model', summary: '</script><img src=x>', tags: ['railway'], preview: { src: 'media/model.gltf', poster: 'media/poster.png' }, credits: [{ name: 'Creator' }], license: 'CC0-1.0', downloads: [{ label: 'glTF ZIP', url: 'downloads/model.zip' }] };

test('SEO addresses preserve project subpaths and reject ambiguous deployment URLs', () => {
  assert.equal(siteAddress('https://example.org/archive'), site.siteUrl);
  assert.equal(absoluteUrl(site, 'models/test-model/'), site.siteUrl + 'models/test-model/');
  for (const address of ['http://example.org/', 'https://name:secret@example.org/', 'https://example.org/?q=x', 'https://example.org/#x']) assert.throws(() => siteAddress(address));
});

test('sharing metadata and 3D structured data agree on canonical model URLs and escape content', () => {
  const schema = modelSchema(site, model);
  const html = seoHead(site, { title: model.title, description: model.summary, pagePath: 'models/test-model/', structuredData: schema });
  assert.match(html, /rel="canonical" href="https:\/\/example.org\/archive\/models\/test-model\/"/);
  assert.match(html, /property="og:url" content="https:\/\/example.org\/archive\/models\/test-model\/"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  assert.match(html, /og:image" content="https:\/\/example.org\/archive\/media\/poster.png"/);
  assert.ok(!html.includes('</script><img'));
  const encoded = JSON.parse(html.match(/application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.equal(encoded.description, model.summary);
  assert.equal(encoded['@type'], '3DModel');
  assert.equal(encoded.encoding[1].contentUrl, site.siteUrl + 'downloads/model.zip');
  assert.equal(encoded.license, 'https://creativecommons.org/publicdomain/zero/1.0/');
  assert.equal(modelSchema(site, { ...model, licenseExceptions: [{ scope: 'Textures' }] }).license, undefined);
});

test('sitemaps include released pages only and preview metadata does not advertise production URLs', () => {
  const xml = sitemap(site, [model, { ...model, slug: 'draft', status: 'draft' }]);
  assert.equal((xml.match(/<loc>/g) || []).length, 4);
  assert.ok(xml.includes(site.siteUrl + 'models/test-model/'));
  assert.ok(!/draft|404|\?tag=|viewer-demonstration/.test(xml));
  const preview = seoHead({ ...site, seoDisabled: true }, { description: 'Preview' });
  assert.match(preview, /noindex/);
  assert.ok(!/canonical|og:url|ld\+json/.test(preview));
});
