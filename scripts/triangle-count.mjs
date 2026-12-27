import { readFile } from 'node:fs/promises';

export function countTriangles(gltf) {
  const meshCounts = (gltf.meshes || []).map((mesh) => (mesh.primitives || []).reduce((total, primitive) => {
    const mode = primitive.mode ?? 4;
    if (![4, 5, 6].includes(mode)) return total;
    const accessor = primitive.indices ?? primitive.attributes?.POSITION;
    const count = gltf.accessors?.[accessor]?.count;
    if (!Number.isSafeInteger(count) || count < 0 || (mode === 4 && count % 3)) throw new Error('Invalid triangle accessor count');
    return total + (mode === 4 ? count / 3 : Math.max(0, count - 2));
  }, 0));
  const scene = gltf.scenes?.[gltf.scene ?? 0];
  if (!scene) return meshCounts.reduce((sum, count) => sum + count, 0);
  function visit(index, ancestors) {
    if (ancestors.has(index)) throw new Error('Circular scene hierarchy');
    const node = gltf.nodes?.[index];
    if (!node) throw new Error('Missing scene node');
    const next = new Set(ancestors).add(index);
    let instances = 1;
    const attributes = node.extensions?.EXT_mesh_gpu_instancing?.attributes;
    if (attributes) instances = gltf.accessors[Object.values(attributes)[0]].count;
    return (node.mesh === undefined ? 0 : meshCounts[node.mesh] * instances)
      + (node.children || []).reduce((sum, child) => sum + visit(child, next), 0);
  }
  return (scene.nodes || []).reduce((sum, index) => sum + visit(index, new Set()), 0);
}

export async function readTriangleCount(filename) {
  const bytes = await readFile(filename);
  const text = filename.endsWith('.glb') ? bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)).trim() : bytes.toString('utf8');
  return countTriangles(JSON.parse(text));
}
