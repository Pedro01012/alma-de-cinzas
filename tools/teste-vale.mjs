// Execute com node tools/teste-vale.mjs. Verifica a vila sem exigir WebGL.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Group } from 'three';
import { World } from '../src/world.js';
import valdoria, { ROADS, PLACES } from '../src/realms/valdoria.js';

function montar(size) {
  const mundo = Object.assign(Object.create(World.prototype), {
    def: valdoria, cell: 8, colliders: new Map(),
  });
  const hash = createHash('sha256'), colisores = [];
  for (let x0 = -128; x0 < 0; x0 += size) {
    for (let z0 = 640; z0 < 768; z0 += size) {
      const grupo = new Group(), chunk = { x0, z0, size, colliders: [] };
      valdoria.chunkProps(mundo, chunk, grupo, size === 64 ? 0 : 1);
      colisores.push(...chunk.colliders);
      const lotes = grupo.children.filter(o => o.isMesh);
      assert(lotes.length <= 2);
      for (const malha of lotes) {
        const g = malha.geometry;
        assert(malha.userData.ownGeo);
        if (malha.castShadow) assert.equal(g.attributes.superficie.count,g.attributes.position.count);
        for (const a of [...Object.values(g.attributes), g.index]) {
          assert(a.array.every(Number.isFinite));
          hash.update(a.array);
        }
        assert(g.index.array.every(i => i < g.attributes.position.count));
        g.dispose();
      }
    }
  }
  assert(colisores.length > 0);
  for (const c of colisores) assert(mundo.resolve({ x: c.x, z: c.z }, 0.4));
  const centro = PLACES.valeClaro;
  for (const [[x,z],[tx,tz]] of ROADS) {
    if (x !== centro.x || z !== centro.z) continue;
    const d = Math.hypot(tx-x, tz-z);
    for (let i = 0; i <= 45; i += 0.1) {
      assert(!mundo.resolve({ x: x+(tx-x)*i/d, z: z+(tz-z)*i/d }, 1.25), 'Saída bloqueada');
    }
  }
  for (let x = -6; x <= 6; x += 0.25) for (let z = -6; z <= 6; z += 0.25) {
    if (x*x + z*z <= 36) assert(!mundo.resolve({ x: centro.x+x, z: centro.z+z }, 0.45), 'Praça bloqueada');
  }
  for (const c of colisores) mundo.removeCollider(c);
  assert.equal(mundo.colliders.size, 0);
  return { hash: hash.digest('hex'), total: colisores.length };
}

const perto = montar(64);
assert.deepEqual(perto, montar(64));
assert.equal(montar(128).total, perto.total);
console.log('Vale-Claro com', perto.total, 'colisores. Praça, saídas, repetição e descarte verificados.');
