// Static copy of the attack explorer: answers the page's requests from the files that
// AttackExplorer.export_static wrote, instead of from the Python server.
//
// GET /api/points and /api/labels read api/points.json and api/labels.json.
// GET /api/run/<sim> reads api/run/<sim>.json and the gzip-compressed api/run/<sim>.bin,
// and rebuilds the float32 positions and velocities the server would send:
//   int32 positions in units of pos_step, as differences between frames, order (body, axis, frame)
//   uint8 headings in 256 steps of a full turn, as differences between frames modulo 256, order (body, frame)
// A velocity becomes the unit vector of its heading; the page only draws its direction.
// Every POST gets an error: a new layout needs UMAP, labels cannot be saved, and a video is
// recorded in the browser, which the page does by itself when the server cannot encode one.
(() => {
  'use strict';
  const realFetch = window.fetch.bind(window);
  const reply = (obj, status = 200) => new Response(JSON.stringify(obj), {
    status, headers: { 'Content-Type': 'application/json' },
  });

  function encodeF32(array) {
    const bytes = new Uint8Array(array.buffer), parts = [];
    for (let i = 0; i < bytes.length; i += 0x8000) parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)));
    return btoa(parts.join(''));
  }

  async function run(sim) {
    const [metaRes, binRes] = await Promise.all([realFetch(`api/run/${sim}.json`), realFetch(`api/run/${sim}.bin`)]);
    if (!metaRes.ok || !binRes.ok) return reply({ error: `simulation ${sim} is not in this copy` }, 404);
    const meta = await metaRes.json();
    const raw = await new Response(binRes.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const T = meta.frames, B = meta.bodies, step = meta.pos_step;
    const dq = new Int32Array(raw, 0, B * 2 * T), dh = new Uint8Array(raw, B * 2 * T * 4, B * T);
    const pos = new Float32Array(T * B * 2), vel = new Float32Array(T * B * 2);
    for (let b = 0; b < B; b++) {
      for (let a = 0; a < 2; a++) {
        let q = 0;
        const src = (b * 2 + a) * T;
        for (let t = 0; t < T; t++) { q += dq[src + t]; pos[(t * B + b) * 2 + a] = q * step; }
      }
      let h = 0;
      for (let t = 0; t < T; t++) {
        h = (h + dh[b * T + t]) & 255;
        const ang = h / 256 * 2 * Math.PI;
        vel[(t * B + b) * 2] = Math.cos(ang); vel[(t * B + b) * 2 + 1] = Math.sin(ang);
      }
    }
    delete meta.pos_step;
    return reply({ ...meta, pos: encodeF32(pos), vel: encodeF32(vel) });
  }

  window.fetch = async (input, opts = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    if (!url.startsWith('/api/')) return realFetch(input, opts);
    const path = url.split('?')[0];
    if ((opts.method || 'GET').toUpperCase() !== 'GET') {
      return reply({ error: 'This static copy cannot do that. It needs the Python explorer.' }, 400);
    }
    if (path === '/api/points') return realFetch('api/points.json');
    if (path === '/api/labels') return realFetch('api/labels.json');
    const m = path.match(/^\/api\/run\/(\d+)$/);
    if (m) {
      try { return await run(m[1]); } catch (err) { return reply({ error: err.message }, 500); }
    }
    return reply({ error: `no route ${path}` }, 404);
  };
})();
