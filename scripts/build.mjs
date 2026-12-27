import { cp, mkdir, readFile, readdir, realpath, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDemo } from './demo.mjs';
import { applyMetadata, readMetadata, syncAssets } from './asset-metadata.mjs';
import { readTriangleCount } from './triangle-count.mjs';
import { modelSchema, seoHead, siteAddress, sitemap } from './seo.mjs';

export const projectRoot = fileURLToPath(new URL('..', import.meta.url));
export const categories = { vehicles: 'Vehicles', houses: 'Houses', decoration: 'Decoration' };
const checks = ['geometry', 'textures', 'materials', 'rights', 'approved'];
const escape = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const href = (depth, value) => escape(/^https:\/\//.test(value) ? value : '../'.repeat(depth) + value);
const paragraphs = (items = []) => items.map((text) => `<p>${escape(text)}</p>`).join('\n');
const fail = (label, message) => { throw new Error(`${label}: ${message}`); };
const requiredText = (value, field, label) => {
  if (typeof value !== 'string' || !value.trim()) fail(label, `${field} must be a non-empty string`);
};
const httpsUrl = (value, label) => {
  let url;
  try { url = new URL(value); } catch { fail(label, 'must be a complete HTTPS URL'); }
  if (url.protocol !== 'https:' || url.username || url.password) fail(label, 'must be a complete HTTPS URL without credentials');
};

export function localPath(value, label) {
  if (typeof value !== 'string' || !value || value.startsWith('/') || /[\\?#%\x00-\x1f]/.test(value)
      || value.split('/').some((part) => !part || part === '.' || part === '..')) {
    fail(label, 'use a plain relative path inside static/ without .., queries or fragments');
  }
  if (!/^(media|downloads)\//.test(value)) fail(label, 'model files must live in static/media/ or static/downloads/');
  return value;
}

export async function assetFile(root, value, label) {
  localPath(value, label);
  const staticRoot = await realpath(path.join(root, 'static'));
  let resolved;
  try { resolved = await realpath(path.join(staticRoot, value)); } catch { fail(label, `file does not exist: static/${value}`); }
  if (!resolved.startsWith(staticRoot + path.sep) || !(await stat(resolved)).isFile()) {
    fail(label, 'file must be a regular file inside static/');
  }
  return resolved;
}

export function inspectGlb(buffer, label) {
  if (buffer.length < 20 || buffer.toString('ascii', 0, 4) !== 'glTF' || buffer.readUInt32LE(4) !== 2
      || buffer.readUInt32LE(8) !== buffer.length || buffer.readUInt32LE(16) !== 0x4e4f534a
      || buffer.readUInt32LE(12) > buffer.length - 20) fail(label, 'expected a complete glTF 2.0 GLB file');
  let json;
  try { json = JSON.parse(buffer.toString('utf8', 20, 20 + buffer.readUInt32LE(12)).trim()); }
  catch { fail(label, 'invalid GLB JSON chunk'); }
  const extensions = new Set([...(json.extensionsUsed || []), ...(json.extensionsRequired || [])]);
  for (const extension of ['KHR_draco_mesh_compression', 'KHR_texture_basisu', 'EXT_meshopt_compression']) {
    if (extensions.has(extension)) fail(label, `${extension} requires an additional decoder. Export a GLB without this compression for the starter viewer`);
  }
  for (const resource of [...(json.buffers || []), ...(json.images || [])]) {
    if (resource.uri && !resource.uri.startsWith('data:')) fail(label, 'embed all images and buffers in the GLB; external resource URLs are not supported');
  }
  inspectTextureCoordinates(json, label);
  return json;
}

export function inspectTextureCoordinates(json, label) {
  const coordinates = (object) => Object.entries(object || {}).flatMap(([key, value]) => {
    if (!value || typeof value !== 'object' || key === 'extras') return [];
    if (key.endsWith('Texture') && Number.isInteger(value.index)) {
      return [value.extensions?.KHR_texture_transform?.texCoord ?? value.texCoord ?? 0];
    }
    return coordinates(value);
  });
  const materials = (json.materials || []).map(coordinates);
  for (const mesh of json.meshes || []) for (const primitive of mesh.primitives || []) {
    for (const coordinate of materials[primitive.material] || []) {
      if (!Number.isInteger(coordinate) || coordinate < 0 || coordinate > 3) {
        fail(label, `texture uses UV channel ${coordinate}; the viewer supports channels 0–3. Remap the active atlas UVs before publication`);
      }
      if (primitive.attributes?.[`TEXCOORD_${coordinate}`] === undefined) {
        fail(label, `textured primitive is missing TEXCOORD_${coordinate}`);
      }
    }
  }
}

export async function inspectModel(root, src, files, label) {
  const file = await assetFile(root, src, label);
  files.set(src, file);
  const bytes = await readFile(file);
  if (src.endsWith('.glb')) {
    inspectGlb(bytes, label);
    return bytes.length;
  }
  let json;
  try { json = JSON.parse(bytes.toString('utf8')); } catch { fail(label, 'invalid glTF JSON'); }
  if (json.asset?.version !== '2.0' || !Array.isArray(json.meshes) || !json.meshes.length) fail(label, 'expected a glTF 2.0 model');
  inspectTextureCoordinates(json, label);
  const extensions = [...(json.extensionsUsed || []), ...(json.extensionsRequired || [])];
  if (extensions.some((name) => ['KHR_draco_mesh_compression', 'KHR_texture_basisu', 'EXT_meshopt_compression'].includes(name))) fail(label, 'compressed model requires an additional local decoder');
  let total = bytes.length;
  const seen = new Set();
  for (const resource of [...(json.buffers || []), ...(json.images || [])]) {
    if (!resource.uri || resource.uri.startsWith('data:')) continue;
    let uri;
    try { uri = decodeURIComponent(resource.uri); } catch { fail(label, 'invalid resource URI'); }
    if (/^[a-z][a-z0-9+.-]*:|^\/|[\\?#\x00-\x1f]/i.test(uri) || uri.split('/').some((part) => !part || part === '.' || part === '..')) fail(label, 'glTF resources must be local files inside the model folder');
    const relative = path.posix.join(path.posix.dirname(src), uri);
    const dependency = await assetFile(root, relative, label);
    const data = await readFile(dependency);
    if (resource.byteLength !== undefined && data.length < resource.byteLength) fail(label, 'glTF buffer is shorter than its declared byteLength');
    files.set(relative, dependency);
    if (!seen.has(relative)) total += data.length;
    seen.add(relative);
  }
  return total;
}

export async function loadModels(root = projectRoot, { review = false } = {}) {
  const models = [];
  const files = new Map();
  const slugs = new Set();
  const directory = path.join(root, 'content/models');
  for (const filename of (await readdir(directory)).sort()) {
    if (!filename.endsWith('.json') || filename.startsWith('_')) continue;
    const label = `content/models/${filename}`;
    let model;
    try { model = JSON.parse(await readFile(path.join(directory, filename), 'utf8')); }
    catch { fail(label, 'invalid JSON'); }
    if (!model || !['draft', 'ready'].includes(model.status)) fail(label, 'status must be draft or ready');
    if (model.status === 'draft' && !(review && model.prepared === true)) continue;
    if (model.assetMetadata !== undefined) {
      const metadata = await readMetadata(root, model.assetMetadata);
      if (!metadata.selfmadeOnly) continue;
      applyMetadata(model, metadata);
    }
    for (const key of ['slug', 'title', 'summary', 'category']) requiredText(model[key], key, label);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(model.slug)) fail(label, 'slug must use lowercase letters, numbers and single hyphens');
    if (slugs.has(model.slug)) fail(label, `duplicate slug ${model.slug}`);
    slugs.add(model.slug);
    if (!Object.hasOwn(categories, model.category)) fail(label, 'unknown category');
    if (!['CC0-1.0', 'CC-BY-4.0', ...(review ? ['pending'] : [])].includes(model.license)) fail(label, 'unsupported or unconfirmed asset licence');
    if (model.licenseExceptions !== undefined && !Array.isArray(model.licenseExceptions)) fail(label, 'licenseExceptions must be an array');
    for (const exception of model.licenseExceptions || []) {
      for (const field of ['scope', 'author', 'changes']) requiredText(exception?.[field], `licence exception ${field}`, label);
      if (!['CC-BY-4.0', 'CC-BY-SA-4.0'].includes(exception.license)) fail(label, 'unsupported exception licence');
      for (const field of ['sourceUrl', 'licenseUrl']) httpsUrl(exception[field], `${label} exception ${field}`);
    }
    if (!review) for (const check of checks) if (model.review?.[check] !== true) fail(label, `review.${check} must be true before publication`);
    if (!Array.isArray(model.history) || !model.history.length) fail(label, 'add at least one history paragraph');
    model.history.forEach((item) => requiredText(item, 'history paragraph', label));
    for (const field of ['credits', 'sources', 'downloads']) {
      if (!Array.isArray(model[field]) || !model[field].length) fail(label, `${field} needs at least one entry`);
    }
    model.credits.forEach((credit) => {
      requiredText(credit?.name, 'credit name', label);
      requiredText(credit?.role, 'credit role', label);
    });
    if (model.aiAssistance !== undefined && !Array.isArray(model.aiAssistance)) fail(label, 'aiAssistance must be an array');
    (model.aiAssistance || []).forEach((credit) => {
      requiredText(credit?.name, 'AI tool name', label);
      requiredText(credit?.role, 'AI contribution', label);
    });
    for (const source of model.sources) {
      requiredText(source?.label, 'source label', label);
      if (source.url) httpsUrl(source.url, `${label} source URL`);
    }
    for (const field of ['place', 'period']) if (model[field] !== undefined && typeof model[field] !== 'string') fail(label, `${field} must be text`);
    requiredText(model.preview?.alt, 'preview.alt', label);
    if (!/\.(glb|gltf)$/.test(model.preview?.src || '')) fail(label, 'preview.src must point to a .gltf or .glb');
    if (!/\.(webp|png|jpe?g|svg)$/.test(model.preview?.poster || '')) fail(label, 'preview.poster must be a web image');
    for (const field of ['src', 'poster']) {
      const value = model.preview[field];
      files.set(value, await assetFile(root, value, `${label} preview.${field}`));
    }
    const previewBytes = await inspectModel(root, model.preview.src, files, `${label} preview.src`);
    if (previewBytes > 50 * 1024 * 1024) fail(label, 'preview exceeds 50 MiB; make a smaller web preview');
    model.preview.bytes = previewBytes;
    if (model.triangleCount !== undefined) {
      const actual = await readTriangleCount(files.get(model.preview.src));
      if (model.triangleCount !== actual) fail(label, `triangleCount is stale: metadata says ${model.triangleCount}, export contains ${actual}`);
    }
    for (const item of model.downloads) {
      requiredText(item?.label, 'download label', label);
      requiredText(item?.url, 'download URL', label);
      if (/^https:\/\//.test(item.url)) httpsUrl(item.url, `${label} download URL`);
      else files.set(item.url, await assetFile(root, item.url, `${label} download URL`));
      if (item.size !== undefined && typeof item.size !== 'string') fail(label, 'download size must be text');
    }
    models.push(model);
  }
  return { models: models.sort((a, b) => a.title.localeCompare(b.title, 'en')), files };
}

function layout(site, { title, description = site.description, depth = 0, active = '', body, scripts = [], demo = false, ...seo }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escape(description)}">
  ${demo ? '<meta name="robots" content="noindex, nofollow">' : ''}
  <title>${escape(title ? `${title} | ${site.title}` : site.title)}</title>
  ${seoHead(site, { title, description, ...seo })}
  <link rel="icon" href="${href(depth, 'assets/favicon.svg')}" type="image/svg+xml">
  <link rel="stylesheet" href="${href(depth, 'assets/site.css')}">
  ${scripts.map((name) => `<script type="module" src="${href(depth, `assets/${name}.js`)}"></script>`).join('\n  ')}
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header"><div class="wrap header-inner">
    <a class="brand" href="${href(depth, 'index.html')}"><img src="${href(depth, 'assets/favicon.svg')}" alt="" width="36" height="36">${escape(site.title)}</a>
    <nav class="site-nav" aria-label="Main navigation">
      ${[['collection', 'index.html#collection', 'Collection'], ['about', 'about/index.html', 'About'], ['reuse', 'reuse/index.html', 'Use & share']].map(([key, url, label]) => `<a href="${href(depth, url)}"${active === key ? ' aria-current="page"' : ''}>${escape(label)}</a>`).join('\n      ')}
    </nav>
  </div></header>
  <main id="main">${body}</main>
  <footer class="site-footer"><div class="wrap">
    <p>Preserving everyday history through open 3D models.</p>
    <p><a href="${href(depth, 'reuse/index.html')}">Reuse & credits</a>${site.repositoryUrl ? ` &nbsp; <a href="${escape(site.repositoryUrl)}">Project on GitHub</a>` : ''}${site.contactUrl ? ` &nbsp; <a href="${escape(site.contactUrl)}">Contact</a>` : ''}</p>
  </div></footer>
</body>
</html>\n`;
}

function tagLinks(model, depth = 0) {
  const tags = [...new Set(model.tags || [])];
  return tags.length ? `<ul class="tag-list" aria-label="Model tags">${tags.map((tag) => `<li><a class="tag" data-tag-link="${escape(tag)}" href="${href(depth, 'index.html?tag=' + encodeURIComponent(tag) + '#collection')}">${escape(tag)}</a></li>`).join('')}</ul>` : '';
}

function card(model) {
  return `<li class="model-card" data-model-card data-category="${escape(model.category)}" data-tags="${escape(JSON.stringify(model.tags || []))}" data-search="${escape([model.title, model.summary, model.nameDe, model.descDe, ...(model.tags || []), model.place, model.period, categories[model.category]].filter(Boolean).join(' '))}">
    <a href="models/${escape(model.slug)}/index.html" tabindex="-1" aria-hidden="true"><img src="${escape(model.preview.poster)}" alt="" loading="lazy" width="640" height="480"></a>
    <h3><a href="models/${escape(model.slug)}/index.html">${escape(model.title)}</a></h3>
    <p class="metadata">${escape([categories[model.category], model.place].filter(Boolean).join(' / '))}</p>
    <p>${escape(model.summary)}</p>
    ${tagLinks(model)}
  </li>`;
}

function home(site, models, demo) {
  return layout(site, { title: 'Free low-poly 3D models in glTF', active: 'collection', scripts: ['catalogue'], demo, body: `
  <div class="wrap">
    ${demo ? '<p class="notice">Local demonstration. The test object below is not part of the historical collection.</p>' : ''}
    <section class="hero" aria-labelledby="intro-title">
      <div class="hero-copy"><h1 id="intro-title"><span>From Stendal</span><span>To Sakhalin</span></h1>
        <p>Vehicles &amp; architecture of the Eastern bloc. Got a game idea? Here are some starting models.</p>
        <a class="button" href="#collection">Explore the collection</a>
      </div>
      <figure class="hero-illustration"><img src="assets/archive-illustration.svg" alt="" width="580" height="420"></figure>
    </section>
    <section id="collection" class="collection" aria-labelledby="collection-title">
      <div class="section-heading"><h2 id="collection-title">Explore the collection</h2><p data-result-count role="status">${models.length} ${models.length === 1 ? 'model' : 'models'}</p></div>
      <form class="filters" data-filters role="search" aria-label="Filter the collection">
        <label>Search the collection<input type="search" name="q" placeholder="Name, place or subject"${models.length ? '' : ' disabled'}></label>
        <label>Category<select name="category"${models.length ? '' : ' disabled'}><option value="">All categories</option>${Object.entries(categories).map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}</select></label>
        <label>Tag<select name="tag"${models.length ? '' : ' disabled'}><option value="">All tags</option>${[...new Set(models.flatMap((model) => model.tags || []))].sort((a, b) => a.localeCompare(b, 'en')).map((tag) => `<option value="${escape(tag)}">${escape(tag)}</option>`).join('')}</select></label>
        <button class="button secondary" type="reset"${models.length ? '' : ' disabled'}>Clear filters</button>
      </form>
      ${models.length ? `<noscript><p>The full collection is shown below. Searching and filtering require JavaScript.</p></noscript><ul class="model-grid">${models.map(card).join('\n')}</ul>` : `<div class="empty-state"><div><h3>The first models are being prepared.</h3><p>The collection will open with a small selection of reviewed models, their source files and the stories behind them.</p><a href="about/index.html">Read about the archive</a></div></div>`}
      <div class="empty-state" data-no-results hidden><div><h3>No models match these filters.</h3><p>Try a different search or clear the filters to see the full collection.</p></div></div>
    </section>
  </div>
  <section class="reuse-band"><div class="wrap"><h2>Keep it.<br>Build on it.<br>Pass it on.</h2><div><p>Explore, adapt and share. Download open glTF models and textures, with clear credits and any additional licence terms listed on each model page.</p><a href="reuse/index.html">How you can use the models</a></div></div></section>` });
}

function modelPage(site, model, demo) {
  const depth = 2;
  const license = {
    'CC0-1.0': '<a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0 1.0 Universal</a>',
    'CC-BY-4.0': '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0 — attribution required</a>',
    pending: 'Release terms under review'
  }[model.license];
  const creditList = (items) => `<ul class="credits">${items.map((item) => `<li><strong>${escape(item.name)}</strong>: ${escape(item.role)}</li>`).join('')}</ul>`;
  const toolCredits = (model.aiAssistance || []).filter((item) => item.name !== 'AI-assisted workflow');
  const aiCredits = ['light', 'minor'].includes(model.aiUse) ? creditList(model.aiAssistance) : `<ul class="credits"><li>${escape(site.aiModelStatement)}</li></ul>${toolCredits.length ? creditList(toolCredits) : ''}`;
  const exceptions = model.licenseExceptions || [];
  const exceptionNotice = exceptions.length ? `<section><h2>Texture licence & attribution</h2>${exceptions.map((item) => `<p><strong>${escape(item.scope)}</strong>: <a href="${escape(item.licenseUrl)}">${escape(item.license)}</a>. Credit <a href="${escape(item.sourceUrl)}">${escape(item.author)}</a>. ${escape(item.changes)}</p>`).join('')}<p>Retain the attribution, source and licence links, and describe changes. Adaptations of the listed CC BY-SA material must use the same licence. This exception does not replace the CC0 dedication of the original mesh.</p></section>` : '';
  return layout(site, { title: `${model.title} – low-poly 3D model`, description: model.summary, pagePath: `models/${model.slug}/`, image: model.preview.poster, imageAlt: model.preview.alt, structuredData: modelSchema(site, model), depth, demo, scripts: ['viewer'], body: `
  <div class="wrap">
    <p class="breadcrumb"><a href="${href(depth, 'index.html#collection')}">Back to the collection</a></p>
    ${demo && model.slug === 'viewer-demonstration' ? '<p class="notice">Technical test object. This is a viewer demonstration, not a reconstruction of a DDR object.</p>' : ''}
    <header class="model-heading"><h1>${escape(model.title)}</h1><p>${escape(model.summary)}</p>${tagLinks(model, depth)}</header>
    <section class="viewer" data-viewer data-src="${href(depth, model.preview.src)}" data-alt="${escape(model.preview.alt)}" aria-label="3D preview of ${escape(model.title)}">
      <div class="viewer-stage" data-viewer-stage><img class="viewer-poster" data-viewer-poster src="${href(depth, model.preview.poster)}" alt="${escape(model.preview.alt)}" width="960" height="640"><button class="button viewer-open" data-viewer-open type="button">View in 3D</button></div>
      <div class="viewer-toolbar" data-viewer-controls hidden><button class="button secondary" data-viewer-reset type="button">Reset view</button><button class="button secondary" data-viewer-fullscreen type="button">Fullscreen</button><button class="button secondary" data-viewer-close type="button">Close 3D view</button></div>
      <p class="viewer-status" data-viewer-status role="status">The interactive preview loads when you choose “View in 3D”.</p>
      <noscript><p class="viewer-status">The interactive preview requires JavaScript. The image and downloads remain available.</p></noscript>
    </section>
    <div class="model-details"><div>
      <section><h2>History & context</h2>${paragraphs(model.history)}</section>
      <section><h2>Sources</h2><ul>${model.sources.map((source) => `<li>${source.url ? `<a href="${escape(source.url)}">${escape(source.label)}</a>` : escape(source.label)}</li>`).join('')}</ul></section>
      <section><h2>Credits</h2>${creditList(model.credits)}${model.aiAssistance?.length ? `<h3>AI assistance</h3>${aiCredits}` : ''}</section>
      ${exceptionNotice}
    </div><aside aria-label="Model details and downloads">
      <section><h2>Model details</h2><dl class="facts"><div><dt>Category</dt><dd>${escape(categories[model.category])}</dd></div>${model.place ? `<div><dt>Place</dt><dd>${escape(model.place)}</dd></div>` : ''}${model.period ? `<div><dt>Period</dt><dd>${escape(model.period)}</dd></div>` : ''}${model.triangleCount !== undefined ? `<div><dt>Triangles</dt><dd>${model.triangleCount.toLocaleString('en-US')}</dd></div>` : ''}<div><dt>Asset licence</dt><dd>${license}</dd></div></dl></section>
      <section><h2>Downloads</h2>${model.downloads.length ? `<ul class="downloads">${model.downloads.map((item) => `<li><a class="button secondary" href="${href(depth, item.url)}">${escape(item.label)}</a>${item.size ? `<small>${escape(item.size)}</small>` : ''}</li>`).join('')}</ul><p>${exceptions.length ? 'Original mesh: CC0. The photo-derived texture material has separate attribution and share-alike terms; retain the included notices.' : model.license === 'CC0-1.0' ? 'Credit and a link to this archive are appreciated but are not conditions of reuse.' : model.license === 'CC-BY-4.0' ? 'Retain the included author credit, source link, licence and description of changes.' : 'Prepared for local review. Release terms and final credits are still being checked.'}</p>` : '<p>No archive downloads are attached to this technical demonstration.</p>'}</section>
      <a href="${href(depth, 'reuse/index.html')}">About reuse and sharing</a>
    </aside></div>
  </div>` });
}

function about(site) {
  return layout(site, { title: 'About the archive', description: 'Meet the Eastern 3D Archive: open models preserving vehicles, buildings and everyday history across Eastern Europe and the former Soviet Union.', pagePath: 'about/', depth: 1, active: 'about', body: `<article class="wrap prose">
    <h1>Keep the everyday visible.</h1>
    <p>This archive preserves buildings, vehicles and everyday environments across Eastern Europe and the former Soviet Union through open 3D models.</p>
    <p>It brings together modelling, reference material and historical context, with room for different memories and perspectives.</p>
    <h2>Objects with a story</h2><p>Each model is accompanied by what is known about the original, the references used and the people who contributed. Reconstructed or uncertain details are identified openly.</p>
    <h2>Care in the finished work</h2>${paragraphs([site.aiStatement])}
    <p>A model can meet those standards today and still receive better textures or more accurate details later. Improvements and corrections are welcome.</p>
    <h2>Open files, lasting access</h2><p>The first collection includes plain glTF downloads with their binary buffers and textures, as well as interactive previews. Credits and process notes travel with the files. Editable Blender masters may be added in later releases.</p>
    <p><a href="../reuse/index.html">Read about using and sharing the collection</a>.</p>
  </article>` });
}

function reuse(site) {
  return layout(site, { title: 'Use & share', description: 'Download, adapt and share our low-poly glTF models. Read the CC0 reuse terms, model credits and any separately licensed texture notices.', pagePath: 'reuse/', depth: 1, active: 'reuse', body: `<article class="wrap prose">
    <h1>Use it. Change it.<br>Pass it on.</h1>
    <p>Original models are shared under <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0 1.0 Universal</a>. Each model page and download package identifies any additional terms, including the Saxon IV K’s photo-derived texture material under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</p>
    <h2>What CC0 means</h2><p>For material released under CC0, you can copy, modify and redistribute it, including commercially. Attribution is appreciated but is not a condition imposed by CC0.</p>
    <p>If you use a model, a link to its archive page helps other people find the history, credits and editable files. If you improve it, sharing your changes back would be welcome.</p>
    <h2>Credits & process</h2><p>Model pages identify contributors and describe AI assistance where it was used. Download packages retain a record of the model’s origins, references and revisions.</p>
    <h2>Scope of the release</h2><p>We can release only rights we hold. Any separately licensed components must be identified with their own notices. CC0 does not clear third-party rights such as trademarks or privacy rights, and provides no warranties.</p>
    <p>The website’s third-party viewer software retains its own licence. Its notices are included with the site; it is not relicensed as a CC0 asset.</p>
    <p><a href="https://creativecommons.org/publicdomain/zero/1.0/legalcode.en">Read the full CC0 legal text</a>.</p>
  </article>` });
}

export async function build({ root = projectRoot, out = path.join(root, 'dist'), demo = false, review = false, assetLibraryRoot = process.env.ASSET_LIBRARY_ROOT, basePath = process.env.PAGES_BASE_PATH || '' } = {}) {
  root = path.resolve(root);
  out = path.resolve(out);
  const relativeOut = path.relative(root, out);
  if (!relativeOut || relativeOut.startsWith('..') || path.isAbsolute(relativeOut)
      || !['dist', '.preview'].includes(relativeOut)) throw new Error('Output must be dist/ or .preview/ inside the project');
  if (review && relativeOut !== '.preview') throw new Error('Review builds must use .preview/, never production dist/');
  basePath = basePath.replace(/\/$/, '');
  if (basePath && !/^\/[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)*$/.test(basePath)) throw new Error('Invalid PAGES_BASE_PATH');
  const site = JSON.parse(await readFile(path.join(root, 'content/site.json'), 'utf8'));
  requiredText(site.title, 'title', 'content/site.json');
  requiredText(site.description, 'description', 'content/site.json');
  requiredText(site.aiStatement, 'aiStatement', 'content/site.json');
  requiredText(site.aiModelStatement, 'aiModelStatement', 'content/site.json');
  site.siteUrl = siteAddress(site.siteUrl);
  site.seoDisabled = demo || review;
  for (const field of ['repositoryUrl', 'contactUrl']) if (site[field]) httpsUrl(site[field], `content/site.json ${field}`);
  await syncAssets({ root, libraryRoot: assetLibraryRoot });
  const { models, files } = await loadModels(root, { review });
  if (site.socialImage) files.set(site.socialImage, await assetFile(root, site.socialImage, 'socialImage'));
  // Validate first. A rejected record must not destroy the last successful build.
  await stat(path.join(root, 'static/vendor/model-viewer/model-viewer.min.js'));
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  for (const directory of ['assets', 'vendor']) await cp(path.join(root, 'static', directory), path.join(out, directory), { recursive: true });
  for (const [relative, source] of files) {
    await mkdir(path.dirname(path.join(out, relative)), { recursive: true });
    await cp(source, path.join(out, relative));
  }
  if (demo) {
    const fixture = createDemo();
    for (const [relative, value] of fixture.files) {
      await mkdir(path.dirname(path.join(out, relative)), { recursive: true });
      await writeFile(path.join(out, relative), value);
    }
    models.push(fixture.model);
  }
  const emit = async (relative, html) => {
    await mkdir(path.dirname(path.join(out, relative)), { recursive: true });
    if (review && relative.endsWith('.html')) {
      html = html.replace('<head>', '<head><meta name="robots" content="noindex, nofollow">').replace('<main id="main">', '<main id="main"><p class="notice wrap">Local collection review. The models, credits and release terms are being prepared for publication.</p>');
    }
    await writeFile(path.join(out, relative), html);
  };
  await emit('index.html', home(site, models, demo));
  await emit('about/index.html', about(site));
  await emit('reuse/index.html', reuse(site));
  // A Pages 404 can be served at any unknown depth, so it must not rely on
  // relative stylesheet paths. Normal archive pages remain entirely relative.
  await emit('404.html', `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, follow"><title>Page not found | ${escape(site.title)}</title><style>body{font:1.15rem/1.65 sans-serif;max-width:40rem;margin:12vh auto;padding:1.5rem;background:#e9dfc8;color:#201e1a;border-top:8px solid #b9251d}a{color:#b9251d}a:focus-visible{outline:3px solid #b9251d;outline-offset:4px}</style><main><h1>Page not found.</h1><p>This address does not point to a page in the archive.</p><a href="${escape(basePath + '/index.html')}">Open the archive</a></main></html>\n`);
  for (const model of models) await emit(`models/${model.slug}/index.html`, modelPage(site, model, demo));
  await writeFile(path.join(out, 'catalogue.json'), JSON.stringify(models.map(({ review, ...publicModel }) => publicModel), null, 2) + '\n');
  await writeFile(path.join(out, '.nojekyll'), '');
  if (!site.seoDisabled) await writeFile(path.join(out, 'sitemap.xml'), sitemap(site, models));
  for (const document of ['COPYING.txt', 'THIRD_PARTY_NOTICES.md']) await cp(path.join(root, document), path.join(out, document));
  let total = 0;
  async function measure(directory) {
    for (const item of await readdir(directory, { withFileTypes: true })) {
      const name = path.join(directory, item.name);
      if (item.isDirectory()) await measure(name); else total += (await stat(name)).size;
    }
  }
  await measure(out);
  if (total > 900 * 1024 * 1024) throw new Error('The site exceeds the 900 MiB safety budget. Move larger downloads to Releases.');
  return { out, models: models.length, bytes: total };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    if (args.some((arg, index) => !['--demo', '--review', '--out'].includes(arg) && args[index - 1] !== '--out')) throw new Error('Usage: node scripts/build.mjs [--demo|--review] [--out dist|.preview]');
    const outputIndex = args.indexOf('--out');
    if (outputIndex !== -1 && !args[outputIndex + 1]) throw new Error('--out needs dist or .preview');
    const result = await build({ demo: args.includes('--demo'), review: args.includes('--review'), out: path.join(projectRoot, outputIndex === -1 ? 'dist' : args[outputIndex + 1]) });
    console.log(`Built ${result.models} model page(s), ${(result.bytes / 1024 / 1024).toFixed(2)} MiB → ${result.out}`);
  } catch (error) {
    console.error(`Build failed: ${error.message}`);
    process.exitCode = 1;
  }
}
