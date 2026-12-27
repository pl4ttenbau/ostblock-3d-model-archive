import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readTriangleCount } from './triangle-count.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const library = path.resolve(process.env.ASSET_LIBRARY_ROOT || path.join(root, '../..'));
try {
  const { models } = JSON.parse(await readFile(path.join(root, 'content/asset-library.json'), 'utf8'));
  const pending = [];
  for (const [slug, relative] of Object.entries(models)) {
    const record = JSON.parse(await readFile(path.join(root, 'content/models', slug + '.json'), 'utf8'));
    const filename = path.resolve(library, relative);
    if (!filename.startsWith(library + path.sep)) throw new Error('Asset path escapes library');
    const data = JSON.parse(await readFile(filename, 'utf8'));
    const model = path.resolve(root, 'static', record.preview.src);
    if (!model.startsWith(path.join(root, 'static') + path.sep)) throw new Error('Preview path escapes static directory');
    data.triangleCount = await readTriangleCount(model);
    pending.push({ filename, data, slug });
  }
  for (const { filename, data, slug } of pending) {
    await writeFile(filename, JSON.stringify(data, null, 2) + '\n');
    console.log(`${slug}: ${data.triangleCount} triangles`);
  }
} catch (error) { console.error(error.message); process.exitCode = 1; }
