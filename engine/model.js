// Reads the compact model written by model/export.py (write_web).
import * as THREE from 'three';

const SATIN = [0, 127, 0];      // brushing direction of parts that have no grain

async function unpack(base64) {
  const s = atob(base64), z = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) z[i] = s.charCodeAt(i);
  return new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

/** Returns { info, root }: a group of named nodes, each mesh carries the name of its material. */
export async function readModel(text) {
  const { info, nodes, geometries, parts, data } = JSON.parse(text), b = await unpack(data);
  let at = 0;
  // columns of 16-bit steps, low bytes first, then high bytes
  const steps = (n, k) => {
    const out = new Int16Array(n * k);
    for (let c = 0; c < k; c++, at += 2 * n) for (let i = 0, v = 0; i < n; i++) {
      const z = b[at + i] | b[at + n + i] << 8;
      out[i * k + c] = v = v + ((z >>> 1) ^ -(z & 1)) << 16 >> 16;
    }
    return out;
  };
  const bytes = n => {
    const out = new Int8Array(n * 4);
    for (let c = 0; c < 3; c++, at += n) for (let i = 0, v = 0; i < n; i++) out[i * 4 + c] = v = v + b[at + i] << 24 >> 24;
    return out;
  };
  const geo = geometries.map(() => new THREE.BufferGeometry()), each = f => geometries.forEach((g, i) => f(g, geo[i]));

  each((g, o) => {
    const q = steps(g.v, 3), p = new Float32Array(g.v * 3);
    for (let i = 0; i < p.length; i++) p[i] = g.c[i % 3] + q[i] / 32767 * g.s;
    o.setAttribute('position', new THREE.BufferAttribute(p, 3));
  });
  each((g, o) => {
    const q = steps(g.v, 2), n = new Float32Array(g.v * 3);
    for (let i = 0; i < g.v; i++) {
      let x = q[i * 2] / 32767, y = q[i * 2 + 1] / 32767;
      const z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x >= 0 ? 1 : -1), (1 - Math.abs(x)) * (y >= 0 ? 1 : -1)];
      const l = Math.hypot(x, y, z);
      n[i * 3] = x / l; n[i * 3 + 1] = y / l; n[i * 3 + 2] = z / l;
    }
    o.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  });
  each((g, o) => o.setAttribute('uv', new THREE.BufferAttribute(g.satin ? steps(g.v, 2) : new Int16Array(g.v * 2), 2)));
  each((g, o) => {
    const t = g.satin ? bytes(g.v) : new Int8Array(g.v * 4).map((_, i) => SATIN[i % 4] ?? 0);
    o.setAttribute('_brush', new THREE.BufferAttribute(t, 4, true));
  });
  each((g, o) => o.setAttribute('_occ', new THREE.BufferAttribute(g.occ ? bytes(g.v) : new Int8Array(g.v * 4), 4, true)));
  each((g, o) => {
    const d = steps(g.f, 3), ix = new Uint16Array(g.f * 3);
    for (let i = 0; i < ix.length; i += 3) { const a = d[i] & 0xffff; ix[i] = a; ix[i + 1] = a + d[i + 1]; ix[i + 2] = a + d[i + 2]; }
    o.setIndex(new THREE.BufferAttribute(ix, 1));
  });

  const root = new THREE.Group(), groups = nodes.map(([name, m]) => {
    const n = new THREE.Group();
    n.name = name; n.matrixAutoUpdate = false; n.matrix.fromArray(m);
    root.add(n);
    return n;
  });
  for (const [name, g, node, mat] of parts) {
    const o = new THREE.Mesh(geo[g]);
    o.name = name; o.userData.mat = mat;
    groups[node].add(o);
  }
  return { info, root };
}