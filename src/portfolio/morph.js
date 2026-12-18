// Match neighbouring strokes in camera space. Depth stays intact until the
// final projection, so a wire can turn through space as its endpoints travel.
const { min, max, sin, cos, PI, floor, round } = Math;
const ease = (v) => {
  const t = min(1, max(0, v));
  return t * t * (3 - 2 * t);
};

function strokes(view) {
  const { project, state, knot, x, y, span } = view;
  const paths = [];
  function add(points, ink, place = project) {
    // Break long hoops into shorter arcs before pairing them with straight
    // lines. This keeps the correspondence local even for different topologies.
    const vertices = points.map((point) => {
      const [px, py, z] = place(point);
      const scale = (1 - 0.36 * z) / span;
      const a = (px - x) * scale, b = (py - y) * scale;
      return [a, b, z];
    });
    const stride = knot ? 10 : 12;
    for (let i = 0; i < vertices.length - 1; i += stride) {
      const part = vertices.length <= stride + 1 ? vertices : vertices.slice(i, i + stride + 1);
      const mid = part[floor(part.length / 2)];
      const a = part[0], b = part[part.length - 1];
      const x = (a[0] + b[0] + 2 * mid[0]) / 4;
      const y = (a[1] + b[1] + 2 * mid[1]) / 4;
      paths.push({ vertices: part, ink, x, y });
    }
  }
  if (knot) {
    for (let i = 0; i < knot.length; i += 2) add(knot[i], i % 14 ? 0 : 1);
    for (let j = 0; j < 56; j += 4) add(knot.filter((_, i) => i % 2 === 0).map((rib) => rib[j]), j % 12 ? 0 : 3);
  } else {
    for (const path of state.lines) add(path.points, path.ink);
    if (state.vehicle && state.alpha > 0.15) {
      const shift = ([a, b, c]) => project([a + state.dx, b, c]);
      for (const path of state.vehicle) add(path.points, path.ink, shift);
    }
    if (state.drone) {
      for (const path of state.drone.lines) add(path.points, path.ink, view.fly);
    }
    if (state.doors) {
      for (const door of state.doors)
        for (const path of door.lines) add(path.points, path.ink);
    }
  }
  // Pair by horizontal rank, then vertical rank within narrow columns.
  // Sorting once per crossing prevents the topology changing on reversal.
  paths.sort((a, b) => a.x - b.x);
  const sorted = [];
  for (let i = 0; i < 12; i++) {
    const column = paths.slice(round(i * paths.length / 12), round((i + 1) * paths.length / 12));
    sorted.push(...column.sort((a, b) => (i % 2 ? -1 : 1) * (a.y - b.y)));
  }
  return sorted;
}

function sample(points, count, reverse) {
  const sampled = new Float32Array(count * 3);
  for (let j = 0; j < count; j++) {
    const u = (reverse ? count - 1 - j : j) * (points.length - 1) / (count - 1);
    const i = floor(u), a = points[i], b = points[i + 1] || a;
    for (let k = 0; k < 3; k++) sampled[3 * j + k] = a[k] + (b[k] - a[k]) * (u - i);
  }
  return sampled;
}

export function createMorph(left, right, small) {
  const source = strokes(left), target = strokes(right);
  const count = max(source.length, target.length);
  const batches = [[], [], [], []];
  for (let i = 0; i < count; i++) {
    const rank = (i + 0.5) / count;
    const a = source[floor(rank * source.length)], b = target[floor(rank * target.length)];
    const p = a.vertices, q = b.vertices;
    const n = max(3, p.length, q.length);
    const reverse = (p.at(-1)[0] - p[0][0]) * (q.at(-1)[0] - q[0][0]) +
      (p.at(-1)[1] - p[0][1]) * (q.at(-1)[1] - q[0][1]) < 0;
    const ink = a.ink === 5 || b.ink === 5 ? 3 : max(a.ink, b.ink) >= 3 ? 2 : (a.ink + b.ink > 1 ? 1 : 0);
    batches[ink].push({ from: sample(p, n, false), to: sample(q, n, reverse), rank });
  }
  // Reuse the paired vertices for every frame of this gesture.
  return (ctx, fraction, opacity, time, aqua) => {
    const t = ease(fraction);
    const cx = left.x + (right.x - left.x) * t;
    const cy = left.y + (right.y - left.y) * t;
    const span = left.span + (right.span - left.span) * t;
    const colours = aqua ? ['#055258', '#002834', '#001f34', '#9a2407'] :
      ['#84b5c9', '#e3ffff', '#37ffda', '#ff814f'];
    const phase = sin(PI * t);
    const turn = phase * (0.29 + 0.055 * sin(time * 1.4));
    const c = cos(turn), s = sin(turn);
    ctx.save();
    ctx.lineCap = 'round';
    for (let ink = 0; ink < batches.length; ink++) {
      ctx.beginPath();
      for (const { from, to, rank } of batches[ink]) {
        const u = ease(fraction * 1.32 - rank * 0.32);
        const lift = 4 * u * (1 - u);
        const arch = lift * (0.06 * sin(6.28 * rank - 3 * t + time * 0.62) - 0.018);
        for (let i = 0; i < from.length; i += 3) {
          const x = from[i] + (to[i] - from[i]) * u;
          const y = from[i + 1] + (to[i + 1] - from[i + 1]) * u;
          const z = from[i + 2] + (to[i + 2] - from[i + 2]) * u;
          const scale = span / (1 - 0.36 * (z * c - x * s));
          const px = cx + (x * c + z * s) * scale;
          const py = cy + (y + arch) * scale;
          if (i) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
        }
      }
      ctx.lineWidth = (small ? 0.78 : 1) * [0.66, 0.98, 1.23, 1.5][ink];
      ctx.strokeStyle = colours[ink];
      ctx.globalAlpha = opacity * [0.33, 0.68, 0.88, 0.96][ink];
      ctx.stroke();
    }
    ctx.restore();
  };
}
