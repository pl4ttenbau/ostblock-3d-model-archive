import { mkdir, readFile, realpath, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const fields = ['nameDe', 'nameEn', 'descDe', 'descEn', 'categories', 'selfmadeOnly', 'aiUse', 'aiUseNote', 'license', 'textureSources', 'triangleCount'];
const primaryCategories = new Set(['vehicles', 'houses', 'decoration']);
const fail = (label, message) => { throw new Error(`${label}: ${message}`); };

function httpsUrl(value, label) {
  let url;
  try { url = new URL(value); } catch { fail(label, 'source URL must be HTTPS'); }
  if (url.protocol !== 'https:' || url.username || url.password) fail(label, 'source URL must be HTTPS without credentials');
}

export function validateMetadata(input, label) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail(label, 'expected an asset object');
  const data = Object.fromEntries(fields.filter((key) => Object.hasOwn(input, key)).map((key) => [key, input[key]]));
  for (const key of ['nameDe', 'nameEn', 'descDe', 'descEn']) {
    if (typeof data[key] !== 'string') fail(label, `${key} must be text`);
  }
  if (!data.nameEn.trim() || !data.descEn.trim()) fail(label, 'nameEn and descEn must not be empty');
  if (!Array.isArray(data.categories) || !data.categories.length || data.categories.some((tag) => typeof tag !== 'string' || !tag.trim())) fail(label, 'categories must contain non-empty tags');
  if (!data.categories.some((tag) => primaryCategories.has(tag))) fail(label, 'categories must include vehicles, houses or decoration');
  if (typeof data.selfmadeOnly !== 'boolean') fail(label, 'selfmadeOnly must be a boolean');
  if (data.triangleCount !== undefined && (!Number.isSafeInteger(data.triangleCount) || data.triangleCount < 0)) fail(label, 'triangleCount must be a non-negative integer');
  if (!['none', 'minor', 'substantial'].includes(data.aiUse)) fail(label, 'aiUse must be none, minor or substantial');
  if (data.aiUseNote !== undefined && typeof data.aiUseNote !== 'string') fail(label, 'aiUseNote must be text');
  if (!['CC0-1.0', 'CC-BY-4.0'].includes(data.license)) fail(label, 'unsupported asset licence');
  if (data.textureSources !== undefined) {
    if (!Array.isArray(data.textureSources)) fail(label, 'textureSources must be an array');
    data.textureSources = data.textureSources.map((source) => {
      if (!source || typeof source !== 'object' || Array.isArray(source)) fail(label, 'invalid texture source');
      const clean = {};
      for (const key of ['author', 'title', 'url', 'sourceLicense', 'use']) {
        if (source[key] !== undefined) {
          if (typeof source[key] !== 'string') fail(label, `texture source ${key} must be text`);
          clean[key] = source[key];
        }
      }
      if (clean.url) httpsUrl(clean.url, label);
      return clean;
    });
  }
  return data;
}

async function readJson(filename) {
  try { return JSON.parse(await readFile(filename, 'utf8')); }
  catch (error) { throw new Error(`${filename}: ${error.message}`); }
}

function validId(id) { return typeof id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id); }

export async function readMetadata(root, id) {
  if (!validId(id)) fail('assetMetadata', 'use a model slug, not a file path');
  const directory = await realpath(path.join(root, 'content/assets'));
  const filename = await realpath(path.join(directory, id, 'asset.json'));
  if (!filename.startsWith(directory + path.sep)) fail(id, 'metadata must stay inside content/assets');
  return validateMetadata(await readJson(filename), `asset.json (${id})`);
}

export async function syncAssets({ root = projectRoot, libraryRoot = process.env.ASSET_LIBRARY_ROOT, required = false } = {}) {
  const manifest = path.join(root, 'content/asset-library.json');
  let mapping;
  try { mapping = await readJson(manifest); }
  catch (error) { if (error.message.includes('ENOENT') && !required) return { copied: 0, mode: 'unbound' }; throw error; }
  if (!mapping.models || typeof mapping.models !== 'object' || Array.isArray(mapping.models)) fail(manifest, 'models must be a slug-to-path object');
  const explicitRoot = Boolean(libraryRoot);
  libraryRoot = path.resolve(libraryRoot || path.join(root, '../..'));
  const pending = [];
  let missing = 0;
  for (const [id, relative] of Object.entries(mapping.models)) {
    if (!validId(id) || typeof relative !== 'string' || path.isAbsolute(relative) || /[\\%?#\x00-\x1f]/.test(relative)
      || relative.split('/').some((part) => !part || part === '.' || part === '..') || !relative.endsWith('/asset.json')) fail(manifest, `invalid library path for ${id}`);
    const source = path.join(libraryRoot, relative);
    try { await stat(source); }
    catch (error) { if (error.code === 'ENOENT') { missing++; continue; } throw error; }
    const actualRoot = await realpath(libraryRoot);
    const actualSource = await realpath(source);
    if (!actualSource.startsWith(actualRoot + path.sep)) fail(manifest, `${id} source escapes the asset library`);
    const data = validateMetadata(await readJson(source), source);
    pending.push({ id, data });
  }
  if (missing && (pending.length || explicitRoot || required)) fail(manifest, 'some library asset.json files are missing; refusing a partial sync');
  if (!pending.length) return { copied: 0, mode: 'repository' };
  // Validate every source before changing any portable metadata copy.
  let copied = 0;
  for (const { id, data } of pending) {
    const target = path.join(root, 'content/assets', id, 'asset.json');
    const serialized = JSON.stringify(data, null, 2) + '\n';
    let previous;
    try { previous = await readFile(target, 'utf8'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (previous !== serialized) {
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, serialized);
      copied++;
    }
  }
  return { copied, mode: 'library' };
}

export function applyMetadata(model, data) {
  const oldSummary = model.summary;
  const history = (model.history || []).filter((paragraph) => paragraph !== oldSummary);
  Object.assign(model, data, {
    title: data.nameEn,
    summary: data.descEn,
    category: data.categories.find((tag) => primaryCategories.has(tag)),
    tags: data.categories,
    history: [data.descEn, ...history]
  });
  if (data.aiUse === 'none') model.aiAssistance = [];
  else if (data.aiUse === 'minor') model.aiAssistance = [{ name: 'Minor AI assistance', role: data.aiUseNote || 'Limited AI assistance, followed by manual review.' }];
  else if (!model.aiAssistance?.length) model.aiAssistance = [{ name: 'AI-assisted workflow', role: data.aiUseNote || 'AI-assisted creation with manual review and finishing.' }];
  for (const source of data.textureSources || []) {
    if (source.url && !(model.sources || []).some((existing) => existing.url === source.url)) {
      model.sources ||= [];
      model.sources.push({ label: [source.title, source.author, source.sourceLicense].filter(Boolean).join(' — ') || source.url, url: source.url });
    }
  }
  return model;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await syncAssets({ required: true });
    console.log(`Synced ${result.copied} asset.json file(s) from the model library.`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
