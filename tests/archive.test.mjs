import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { build, inspectGlb, inspectTextureCoordinates, loadModels, projectRoot } from '../scripts/build.mjs';
import { createDemo } from '../scripts/demo.mjs';
import { syncAssets } from '../scripts/asset-metadata.mjs';
import { matchesFilters } from '../static/assets/catalogue.js';
import { countTriangles } from '../scripts/triangle-count.mjs';

test('triangle counts include scene instances, unindexed faces, strips and fans', () => {
  const model = { accessors: [{ count: 6 }, { count: 9 }, { count: 5 }],
    meshes: [{ primitives: [{ indices: 0 }] }, { primitives: [{ attributes: { POSITION: 1 } }] },
      { primitives: [{ indices: 2, mode: 5 }, { indices: 2, mode: 6 }, { indices: 0, mode: 1 }] }],
    nodes: [{ mesh: 0, children: [1] }, { mesh: 1 }, { mesh: 0 }], scenes: [{ nodes: [0, 2] }] };
  assert.equal(countTriangles(model), 7);
  delete model.scenes;
  assert.equal(countTriangles(model), 11);
});

test('stale triangle metadata stops publication and preserves the previous build', async (t) => {
  const root = await fixture(t);
  const actual = countTriangles(inspectGlb(createDemo().files.get('media/demo/preview.glb'), 'fixture'));
  await readyRecord(root, (record) => { record.triangleCount = actual; });
  await build({ root });
  const html = await readFile(path.join(root, 'dist/models/test-object/index.html'), 'utf8');
  assert.match(html, /<dt>Triangles<\/dt>/);
  await readyRecord(root, (record) => { record.triangleCount = actual + 1; });
  await assert.rejects(build({ root }), /triangleCount is stale/);
  assert.equal(await readFile(path.join(root, 'dist/models/test-object/index.html'), 'utf8'), html);
});

test('tag filters match exact tags and combine with category and accent-insensitive search', () => {
  const card = { category: 'vehicles', tags: ['railway', 'DDR'], search: 'Sächsische IV K locomotive' };
  assert.ok(matchesFilters(card, { tag: 'DDR' }));
  assert.ok(matchesFilters(card, { tag: 'railway', category: 'vehicles', q: 'sachsische locomotive' }));
  assert.equal(matchesFilters(card, { tag: 'rail' }), false);
  assert.equal(matchesFilters(card, { tag: 'railway', category: 'houses' }), false);
  assert.equal(matchesFilters(card, { tag: 'railway', q: 'bus' }), false);
  assert.ok(matchesFilters(card, {}));
});

async function fixture(t) {
  const root = await mkdtemp(path.join(tmpdir(), 'ddr-archive-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const name of ['static/media', 'static/downloads', 'content/models']) await mkdir(path.join(root, name), { recursive: true });
  // Keep the tests independent of the growing real collection and its textures.
  for (const name of ['static/assets', 'static/vendor', 'content/site.json', 'content/models/_template.json', 'COPYING.txt', 'THIRD_PARTY_NOTICES.md']) {
    await mkdir(path.dirname(path.join(root, name)), { recursive: true });
    await cp(path.join(projectRoot, name), path.join(root, name), { recursive: true });
  }
  const siteFile = path.join(root, 'content/site.json');
  const site = JSON.parse(await readFile(siteFile, 'utf8'));
  // Empty collection fixtures still need an existing default sharing image.
  await writeFile(path.join(root, 'static/media/default.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  site.socialImage = 'media/default.svg';
  await writeFile(siteFile, JSON.stringify(site));
  return root;
}

async function readyRecord(root, change = (record) => record) {
  const demo = createDemo();
  for (const [relative, value] of demo.files) {
    const filename = path.join(root, 'static', relative);
    await mkdir(path.dirname(filename), { recursive: true });
    await writeFile(filename, value);
  }
  const record = structuredClone(demo.model);
  record.slug = 'test-object';
  record.title = 'Reviewed test object';
  record.downloads = [{ label: 'Test download', url: 'https://example.org/model-v1.zip', size: '2 MiB' }];
  change(record);
  await writeFile(path.join(root, 'content/models/test-object.json'), JSON.stringify(record));
  return record;
}

async function htmlFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await htmlFiles(file));
    else if (file.endsWith('.html')) files.push(file);
  }
  return files;
}

test('library asset.json drives pages and search, remains portable, and filters non-selfmade assets', async (t) => {
  const root = await fixture(t);
  const library = await mkdtemp(path.join(tmpdir(), 'ddr-library-test-'));
  t.after(() => rm(library, { recursive: true, force: true }));
  const relative = 'Models/test-object/asset.json';
  const filename = path.join(library, relative);
  await mkdir(path.dirname(filename), { recursive: true });
  const metadata = {
    nameDe: 'Handgebautes Modell', nameEn: 'Library title',
    descDe: 'Neue deutsche Beschreibung.', descEn: 'A new description <with brackets>.',
    categories: ['houses', 'railway', 'saxony'], selfmadeOnly: true,
    aiUse: 'minor', aiUseNote: 'Handmade mesh; texture assistance only.', license: 'CC0-1.0',
    privateWorkingNotes: 'This must never enter a public metadata copy.'
  };
  await writeFile(filename, JSON.stringify(metadata));
  await writeFile(path.join(root, 'content/asset-library.json'), JSON.stringify({ models: { 'test-object': relative } }));
  await readyRecord(root, (record) => {
    record.assetMetadata = 'test-object';
    record.history = [record.summary, 'Additional historical context stays intact.'];
  });
  await build({ root, assetLibraryRoot: library });
  const htmlPath = path.join(root, 'dist/models/test-object/index.html');
  const html = await readFile(htmlPath, 'utf8');
  assert.match(html, /Library title/);
  assert.match(html, /A new description &lt;with brackets&gt;/);
  assert.match(html, /Additional historical context stays intact/);
  assert.match(html, /Handmade mesh; texture assistance only/);
  const home = await readFile(path.join(root, 'dist/index.html'), 'utf8');
  assert.match(home, /Handgebautes Modell/);
  assert.match(home, /railway saxony/);
  assert.match(home, /name="tag"/);
  assert.match(home, /data-tags="\[&quot;houses&quot;,&quot;railway&quot;,&quot;saxony&quot;\]"/);
  assert.match(home, /href="index.html\?tag=railway#collection"/);
  assert.match(html, /href="..\/..\/index.html\?tag=saxony#collection"/);
  const copy = await readFile(path.join(root, 'content/assets/test-object/asset.json'), 'utf8');
  assert.doesNotMatch(copy, /privateWorkingNotes|never enter/);
  const catalogue = JSON.parse(await readFile(path.join(root, 'dist/catalogue.json')));
  assert.equal(catalogue[0].descDe, metadata.descDe);
  // GitHub builds without the local library and must produce the same page.
  await build({ root });
  assert.equal(await readFile(htmlPath, 'utf8'), html);
  metadata.descEn = 'Edited in the model folder.';
  metadata.aiUse = 'none';
  await writeFile(filename, JSON.stringify(metadata));
  await build({ root, assetLibraryRoot: library });
  const changed = await readFile(htmlPath, 'utf8');
  assert.match(changed, /Edited in the model folder/);
  assert.doesNotMatch(changed, /<h3>AI assistance<\/h3>/);
  metadata.selfmadeOnly = false;
  await writeFile(filename, JSON.stringify(metadata));
  assert.equal((await build({ root, assetLibraryRoot: library })).models, 0);
  await assert.rejects(readFile(htmlPath));
  await assert.rejects(readFile(path.join(root, 'dist/media/demo/preview.glb')));
});

test('invalid or incomplete library metadata cannot replace a good build or copy private fields', async (t) => {
  const root = await fixture(t);
  const library = await mkdtemp(path.join(tmpdir(), 'ddr-library-invalid-'));
  t.after(() => rm(library, { recursive: true, force: true }));
  const relative = 'Models/test-object/asset.json';
  const filename = path.join(library, relative);
  await mkdir(path.dirname(filename), { recursive: true });
  const metadata = { nameDe: 'Modell', nameEn: 'Model', descDe: '', descEn: 'Description', categories: ['vehicles'], selfmadeOnly: true, aiUse: 'none', license: 'CC0-1.0' };
  await writeFile(filename, JSON.stringify(metadata));
  const manifest = path.join(root, 'content/asset-library.json');
  await writeFile(manifest, JSON.stringify({ models: { 'test-object': relative } }));
  await readyRecord(root, (record) => { record.assetMetadata = 'test-object'; });
  await build({ root, assetLibraryRoot: library });
  const before = await readFile(path.join(root, 'dist/index.html'), 'utf8');
  metadata.aiUse = 'sometimes';
  await writeFile(filename, JSON.stringify(metadata));
  await assert.rejects(build({ root, assetLibraryRoot: library }), /aiUse must be/);
  assert.equal(await readFile(path.join(root, 'dist/index.html'), 'utf8'), before);
  metadata.aiUse = 'minor';
  metadata.textureSources = [{ url: 'javascript:alert(1)' }];
  await writeFile(filename, JSON.stringify(metadata));
  await assert.rejects(syncAssets({ root, libraryRoot: library }), /source URL must be HTTPS/);
  delete metadata.textureSources;
  await writeFile(filename, JSON.stringify(metadata));
  await writeFile(manifest, JSON.stringify({ models: { 'test-object': relative, missing: 'Models/missing/asset.json' } }));
  await assert.rejects(syncAssets({ root, libraryRoot: library }), /refusing a partial sync/);
  await readyRecord(root, (record) => { record.assetMetadata = '../private'; });
  await assert.rejects(loadModels(root), /use a model slug/);
});

test('production starts with an honest empty catalogue and complete local viewer runtime', async (t) => {
  const root = await fixture(t);
  const result = await build({ root });
  assert.equal(result.models, 0);
  assert.ok(result.bytes < 2 * 1024 * 1024);
  const home = await readFile(path.join(root, 'dist/index.html'), 'utf8');
  assert.match(home, /The first models are being prepared/);
  assert.doesNotMatch(home, /Viewer demonstration|viewer-demonstration/);
  assert.deepEqual(JSON.parse(await readFile(path.join(root, 'dist/catalogue.json'))), []);
  const runtime = await readFile(path.join(root, 'dist/vendor/model-viewer/model-viewer.min.js'));
  assert.equal(createHash('sha256').update(runtime).digest('hex'), '18b2e711035aa4705ee281530a55dc2338ff05eed3d70ae16d54105282a75ed5');
  await assert.rejects(readFile(path.join(root, 'dist/content/models/_template.json')));
});

test('plain glTF copies its binary dependencies and rejects missing or remote resources', async (t) => {
  const root = await fixture(t);
  const record = await readyRecord(root);
  const glb = createDemo().files.get('media/demo/preview.glb');
  const length = glb.readUInt32LE(12);
  const gltf = JSON.parse(glb.toString('utf8', 20, 20 + length));
  const binary = glb.subarray(28 + length);
  gltf.buffers[0].uri = 'model.bin';
  const file = path.join(root, 'static/media/demo/model.gltf');
  await writeFile(file, JSON.stringify(gltf));
  await writeFile(path.join(root, 'static/media/demo/model.bin'), binary);
  record.preview.src = 'media/demo/model.gltf';
  await writeFile(path.join(root, 'content/models/test-object.json'), JSON.stringify(record));
  await build({ root });
  assert.deepEqual(await readFile(path.join(root, 'dist/media/demo/model.bin')), binary);
  await rm(path.join(root, 'static/media/demo/model.bin'));
  await assert.rejects(loadModels(root), /file does not exist/);
  gltf.buffers[0].uri = 'https://example.org/model.bin';
  await writeFile(file, JSON.stringify(gltf));
  await assert.rejects(loadModels(root), /local files inside the model folder/);
  gltf.buffers[0].uri = '%2e%2e/private.bin';
  await writeFile(file, JSON.stringify(gltf));
  await assert.rejects(loadModels(root), /local files inside the model folder/);
});

test('texture UV channels must be supported by the viewer and present on the mesh', () => {
  const model = {
    materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0, texCoord: 4 } } }],
    meshes: [{ primitives: [{ material: 0, attributes: { TEXCOORD_4: 1 } }] }]
  };
  assert.throws(() => inspectTextureCoordinates(model, 'bungalow regression'), /UV channel 4/);
  const texture = model.materials[0].pbrMetallicRoughness.baseColorTexture;
  texture.texCoord = 0;
  assert.throws(() => inspectTextureCoordinates(model, 'missing atlas'), /missing TEXCOORD_0/);
  model.meshes[0].primitives[0].attributes.TEXCOORD_0 = 1;
  inspectTextureCoordinates(model, 'remapped atlas');
  texture.extensions = { KHR_texture_transform: { texCoord: 5 } };
  assert.throws(() => inspectTextureCoordinates(model, 'extension UV'), /UV channel 5/);
});

test('prepared drafts can be reviewed locally but cannot bypass production checks', async (t) => {
  const root = await fixture(t);
  await readyRecord(root, (record) => {
    record.status = 'draft'; record.prepared = true; record.license = 'pending'; record.review.rights = false;
  });
  const production = await build({ root });
  assert.equal(production.models, 0);
  await assert.rejects(build({ root, review: true }), /never production/);
  const local = await build({ root, out: path.join(root, '.preview'), review: true });
  assert.equal(local.models, 1);
  const html = await readFile(path.join(root, '.preview/models/test-object/index.html'), 'utf8');
  assert.match(html, /noindex, nofollow/);
  assert.match(html, /Release terms under review/);
  assert.match(html, /Local collection review/);
  assert.doesNotMatch(html, /not conditions of reuse/);
});

test('drafts and unreferenced model files never reach the generated site', async (t) => {
  const root = await fixture(t);
  await writeFile(path.join(root, 'content/models/private-draft.json'), JSON.stringify({ status: 'draft', title: 'Unreleased candidate', privateNote: 'not public' }));
  await writeFile(path.join(root, 'static/media/unreleased.blend'), 'private source file');
  await build({ root });
  const catalog = await readFile(path.join(root, 'dist/catalogue.json'), 'utf8');
  assert.doesNotMatch(catalog, /Unreleased candidate|privateNote/);
  await assert.rejects(readFile(path.join(root, 'dist/media/unreleased.blend')));
});

test('publication stops on an incomplete rights review and preserves the last good build', async (t) => {
  const root = await fixture(t);
  await build({ root });
  const previous = await readFile(path.join(root, 'dist/index.html'), 'utf8');
  await readyRecord(root, (record) => { record.review.rights = false; });
  await assert.rejects(build({ root }), /review.rights must be true/);
  assert.equal(await readFile(path.join(root, 'dist/index.html'), 'utf8'), previous);
});

test('ready entries render their sources, credits, downloads and escaped text', async (t) => {
  const root = await fixture(t);
  await readyRecord(root, (record) => {
    record.title = 'Object <script>alert(1)</script> & memory';
    record.aiAssistance = [{ name: 'Test tool', role: 'Test assistance' }];
  });
  await build({ root });
  const html = await readFile(path.join(root, 'dist/models/test-object/index.html'), 'utf8');
  assert.match(html, /Object &lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; memory/);
  assert.doesNotMatch(html, /<script>alert\(1\)/);
  assert.match(html, /https:\/\/example.org\/model-v1.zip/);
  assert.match(html, /Test assistance/);
  assert.match(html, /src="..\/..\/media\/demo\/poster.svg"/);
  // The GLB is a data attribute until the visitor opts in; no eager element.
  assert.doesNotMatch(html, /<model-viewer[ >]/);
  assert.match(html, /data-src="..\/..\/media\/demo\/preview.glb"/);
  const catalog = JSON.parse(await readFile(path.join(root, 'dist/catalogue.json')));
  assert.equal(catalog.length, 1);
  assert.equal(catalog[0].review, undefined);
});

test('a texture licence exception retains its scope, credit and share-alike notice', async (t) => {
  const root = await fixture(t);
  const exception = {
    scope: 'Photo-derived atlas <surface>', license: 'CC-BY-SA-4.0',
    author: 'Photographer & contributor', changes: 'Cropped and baked into an atlas.',
    sourceUrl: 'https://example.org/source-photo',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/'
  };
  await readyRecord(root, (record) => { record.licenseExceptions = [exception]; });
  await build({ root });
  const html = await readFile(path.join(root, 'dist/models/test-object/index.html'), 'utf8');
  assert.match(html, /Photo-derived atlas &lt;surface&gt;/);
  assert.match(html, /Photographer &amp; contributor/);
  assert.match(html, /Original mesh: CC0/);
  assert.match(html, /Adaptations of the listed CC BY-SA material must use the same licence/);
  assert.doesNotMatch(html, /Credit and a link to this archive are appreciated but are not conditions of reuse/);
  await readyRecord(root, (record) => { record.licenseExceptions = [{ ...exception, sourceUrl: 'javascript:alert(1)' }]; });
  await assert.rejects(loadModels(root), /HTTPS URL/);
});

test('the public build rejects escaping asset paths, symlinks and unsafe download schemes', async (t) => {
  const root = await fixture(t);
  await readyRecord(root, (record) => { record.preview.src = '../private.glb'; });
  await assert.rejects(loadModels(root), /relative path/);
  await readyRecord(root, (record) => { record.downloads[0].url = 'javascript:alert(1)'; });
  await assert.rejects(loadModels(root), /relative path|model files/);
  const outside = path.join(root, 'private.glb');
  await writeFile(outside, createDemo().files.get('media/demo/preview.glb'));
  await symlink(outside, path.join(root, 'static/media/linked.glb'));
  await readyRecord(root, (record) => { record.preview.src = 'media/linked.glb'; });
  await assert.rejects(loadModels(root), /inside static/);
});

test('GLBs with remote resources or CDN decoder requirements are rejected', () => {
  const original = createDemo().files.get('media/demo/preview.glb');
  inspectGlb(original, 'fixture');
  function changeJson(modify) {
    const oldLength = original.readUInt32LE(12);
    const json = JSON.parse(original.toString('utf8', 20, 20 + oldLength));
    modify(json);
    const text = Buffer.from(JSON.stringify(json));
    const padded = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 32)]);
    const header = Buffer.from(original.subarray(0, 20));
    const rest = original.subarray(20 + oldLength);
    header.writeUInt32LE(20 + padded.length + rest.length, 8);
    header.writeUInt32LE(padded.length, 12);
    return Buffer.concat([header, padded, rest]);
  }
  assert.throws(() => inspectGlb(changeJson((json) => { json.images = [{ uri: 'https://example.org/texture.png' }]; }), 'fixture'), /embed all/);
  assert.throws(() => inspectGlb(changeJson((json) => { json.extensionsUsed = ['KHR_draco_mesh_compression']; }), 'fixture'), /additional decoder/);
  assert.throws(() => inspectGlb(Buffer.from('not a model'), 'fixture'), /complete glTF/);
});

test('all normal-page local links and assets resolve under a repository subpath', async (t) => {
  const root = await fixture(t);
  await readyRecord(root);
  const { out } = await build({ root, basePath: '/archive' });
  for (const filename of await htmlFiles(out)) {
    if (path.basename(filename) === '404.html') continue;
    const pageUrl = new URL(path.relative(out, filename), 'https://example.org/archive/');
    const html = await readFile(filename, 'utf8');
    for (const match of html.matchAll(/(?:href|src|data-src)="([^"]+)"/g)) {
      const target = new URL(match[1].replaceAll('&amp;', '&'), pageUrl);
      if (/^https?:\/\//.test(match[1]) || target.origin !== pageUrl.origin || match[1].startsWith('#')) continue;
      assert.ok(target.pathname.startsWith('/archive/'), `${filename}: escaped repository path ${match[1]}`);
      const local = path.join(out, decodeURIComponent(target.pathname.slice('/archive/'.length)));
      await readFile(local);
    }
  }
  assert.match(await readFile(path.join(out, '404.html'), 'utf8'), /href="\/archive\/index.html"/);
});

test('the technical demonstration is isolated from production output', async (t) => {
  const root = await fixture(t);
  await build({ root });
  const result = await build({ root, out: path.join(root, '.preview'), demo: true });
  assert.equal(result.models, 1);
  const preview = await readFile(path.join(root, '.preview/models/viewer-demonstration/index.html'), 'utf8');
  assert.match(preview, /not a reconstruction of a DDR object/);
  assert.match(preview, /noindex, nofollow/);
  assert.doesNotMatch(await readFile(path.join(root, 'dist/index.html'), 'utf8'), /Viewer demonstration/);
  assert.deepEqual(JSON.parse(await readFile(path.join(root, 'dist/catalogue.json'))), []);
});

test('mistyped states, duplicate slugs and missing download URLs stop publication', async (t) => {
  const root = await fixture(t);
  await readyRecord(root, (record) => { record.status = 'raedy'; });
  await assert.rejects(loadModels(root), /status must be/);
  await readyRecord(root, (record) => { record.downloads[0].url = ''; });
  await assert.rejects(loadModels(root), /download URL/);
  const record = await readyRecord(root);
  await writeFile(path.join(root, 'content/models/duplicate.json'), JSON.stringify(record));
  await assert.rejects(loadModels(root), /duplicate slug/);
});
