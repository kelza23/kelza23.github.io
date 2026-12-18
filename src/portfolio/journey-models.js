import { Wire } from './geometry.js';

// Local illustrations. Each scene uses the same path vocabulary as the portfolio.
export const JourneyModels = (() => {
  const { PI, sin, cos } = Math,
    tau = 2 * PI;
  const series = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
  function ease(t, a, b) {
    const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
    return u * u * (3 - 2 * u);
  }
  function water() {
    const m = Wire.model(),
      { box, ring, line, path } = m;
    box(-5.5, -0.22, -3.8, 11, 0.22, 7.6, 1, 18, 1);
    const arms = [];
    for (const [x, z, r, h] of [
      [-2.27, -0.66, 2.49, 1.23],
      [2.06, -1.64, 1.38, 1.6],
    ]) {
      const at = (a, y, R = r) => [x + R * cos(a), y, z + R * sin(a)];
      for (const y of [0, 0.17, h - 0.2, h - 0.09, h, h + 0.38]) ring(x, y, z, r, y === h ? 2 : 1, 1);
      for (let j = 0; j < 56; j++) {
        const a = (j * tau) / 56;
        line(at(a, 0), at(a, j % 4 === 0 ? h + 0.38 : h), j % 4 === 0 ? 1 : 0);
      }
      for (let k = 0; k < 17; k++) ring(x, h - 0.07, z, r * (0.13 + 0.047 * k), k % 4 === 0 ? 3 : 6, 1);
      for (let k = 0; k < 6; k++) ring(x, h + k * 0.063, z, 0.28, k === 5 ? 2 : 1, 1);
      const first = m.lines.length;
      for (let d of [-1, 1]) {
        line([x - r, h + 0.12, z + d * 0.135], [x + r, h + 0.12, z + d * 0.135], 2);
        line([x - r, h + 0.42, z + d * 0.135], [x + r, h + 0.42, z + d * 0.135], 1);
        for (let k = -r; k <= r; k += 0.35)
          line([x + k, h + 0.12, z + d * 0.135], [x + k, h + 0.42, z + d * 0.135], 1);
      }
      arms.push({ x, z, lines: m.lines.splice(first) });
      box(x - 0.18, h + 0.33, z - 0.16, 0.36, 0.3, 0.32, 2, 3, 2);
    }
    for (let j = 0; j < 2; j++) {
      const x = 4 + j * 0.85,
        z = -2.85;
      for (let k = 0; k <= 10; k++) ring(x, k * 0.28, z, 0.36, k % 5 === 0 ? 2 : 0, 1);
      for (let k = 0; k < 16; k++) {
        const a = (k * tau) / 16;
        line([x + 0.36 * sin(a), 0, z + 0.36 * cos(a)], [x + 0.36 * sin(a), 2.8, z + 0.36 * cos(a)], 1);
      }
      path(
        [
          [x, 2.8, z],
          [x, 3.15, z],
          [x, 3.15, -1.3],
          [x, 0.5, -1.3],
          [3.4, 0.5, -1.3],
        ],
        3,
      );
    }
    for (let j = 0; j < 3; j++) {
      const x = 1.36 + j * 1.2;
      box(x, 0.04, 0.36, 1.11, 0.64, 1.27, 1, 5, 4);
      for (let i = 1; i < 9; i++) line([x + 0.08, 0.64, 0.36 + 0.13 * i], [x + 1, 0.64, 0.36 + 0.13 * i], 6);
      path(
        [
          [x + 0.44, 0.7, 0.36],
          [x + 0.44, 0.92, 0.36],
          [x + 0.44, 0.92, -0.24],
          [x + 0.44, 0.55, -0.24],
        ],
        3,
      );
    }
    for (let j = 0; j < 2; j++)
      path(
        [
          [0.22, 0.8 + j * 0.16, -0.96],
          [0.7, 0.8 + j * 0.16, -0.96],
          [0.7, 0.8 + j * 0.16, 1.16],
          [1.4, 0.8 + j * 0.16, 1.16],
        ],
        2,
      );
    // The access road carries the eye across the front of the plant.
    for (let z of [2.13, 2.21, 3.6, 3.68]) line([-5.5, 0.07, z], [5.5, 0.07, z], 2);
    for (let x = -5.5; x < 5.3; x += 0.66) line([x, 0.08, 2.93], [x + 0.32, 0.08, 2.93], 2);
    for (let x = -5; x <= 5; x += 2.5) {
      path(
        [
          [x, 0, 2],
          [x, 1.1, 2],
          [x, 1.2, 2.1],
          [x, 1.2, 2.45],
        ],
        1,
      );
      line([x, 1.2, 2.28], [x, 1.2, 2.46], 4);
    }
    const car = Wire.model();
    car.box(-0.38, 0.09, -0.16, 0.76, 0.19, 0.32, 3);
    car.shell(
      [
        [-0.25, 0.28],
        [-0.17, 0.42],
        [0.14, 0.42],
        [0.25, 0.28],
      ],
      0.145,
      0.29,
      2,
    );
    for (let x of [-0.23, 0.23]) car.ring(x, 0.1, 0.17, 0.092, 2);
    function at(t) {
      const traffic = car.lines.map(({ points, ink }) => ({
        ink,
        points: points.map(([x, y, z]) => [x + ((t * 1.2 + 4.7) % 10.15) - 5.075, y + 0.04, z + 3.27]),
      }));
      const waves = [0, 1, 2].map((i) => ({
        ink: 3,
        points: series(26, (u) => {
          const a = t * 0.51 + (i * tau) / 3 + 0.81 * u;
          return [-2.27 + 1.97 * cos(a), 1.2, -0.66 + 1.97 * sin(a)];
        }),
      }));
      // Two rotating scraper bridges and a pulse along the feed pipe.
      const rotors = arms.flatMap(({ x, z, lines }, i) => {
        const a = t * (i ? -0.51 : 0.63);
        return lines.map(({ points, ink }) => ({
          ink,
          points: points.map(([xx, y, zz]) => [
            x + (xx - x) * cos(a) - (zz - z) * sin(a),
            y,
            z + (xx - x) * sin(a) + (zz - z) * cos(a),
          ]),
        }));
      });
      const flow = Wire.model();
      const phase = t % 4.8;
      const along = 3.3 * ease(phase, 0.15, 2.9);
      const moving = [
        0.22 + Math.min(along, 0.48) + Math.max(0, along - 2.6),
        0.91,
        -0.96 + Math.min(2.12, Math.max(0, along - 0.48)),
      ];
      if (phase < 2.9) flow.ring(...moving, 0.1, 5);
      else
        for (let j = 0; j < 3; j++) {
          const x = 1.9 + j * 1.2;
          const y = 0.69 + 0.12 * Math.sin(Math.PI * ease(phase, 2.8 + j * 0.2, 4.3 + j * 0.2));
          flow.rect(
            [x - 0.49, y, 0.38],
            [x + 0.49, y, 0.38],
            [x + 0.49, y, 1.6],
            [x - 0.49, y, 1.6],
            3,
            1,
            3,
          );
        }
      return {
        lines: m.lines.concat(traffic, waves, rotors, flow.lines),
        tag: phase < 2.9 ? [moving, 'Water flow'] : [[2.99, 0.72, 0.99], 'Treatment tanks'],
      };
    }
    return { at, still: 1.8, origin: [0, 0.48, 0], size: 15.65, yaw: -0.62, pitch: 0.55 };
  }
  function train() {
    const m = Wire.model(),
      { path, line, box, rect } = m;
    for (const z of [1.12, -1.12]) {
      for (let s of [-0.42, 0.42])
        for (let y of [0, 0.09]) line([-7.2, y, z + s], [7.2, y, z + s], y ? 2 : 1);
      for (let i = -7.1; i <= 7.1; i += 0.32) line([i, 0, z - 0.69], [i, 0, z + 0.69], 1);
      line([-7.3, 3.12, z], [7.3, 3.12, z], 1);
      for (let i = -7.2; i < 6; i += 4.8) {
        const p = (u) => [i + 4.8 * u, 3.26 + 0.42 * (2 * u - 1) ** 2, z];
        path(series(20, p), 1);
        for (let j = 1; j < 8; j++) {
          let [x, y] = p(j / 8);
          line([x, y, z], [x, 3.12, z], 0);
        }
      }
    }
    for (let x = -7.2; x <= 7.3; x += 4.8) {
      for (let z of [-2.14, 2.14]) {
        box(x - 0.052, 0, z - 0.052, 0.104, 3.8, 0.104, 1);
        line([x, 3, z], [x, 3.76, z * 0.63], 1);
      }
      rect([x, 3.7, -2.23], [x, 3.7, 2.23], [x, 3.92, 2.23], [x, 3.92, -2.23], 2, 16);
    }
    for (let s of [-0.42, 0.42])
      path(
        series(40, (u) => [-6.6 + 7 * u, 0.09, -1.12 + s + 2.24 * u * u * (3 - 2 * u)]),
        3,
      );
    // Carriage cross-sections taper towards a sloped cab at each end.
    const cars = Wire.model();
    for (let j = -1; j <= 1; j++) {
      const X = j * 4.08,
        Z = 1.12;
      const profile = [
        [-0.67, 0.49],
        [-0.73, 0.64],
        [-0.73, 1.88],
        [-0.65, 2.09],
        [-0.47, 2.2],
        [0.47, 2.2],
        [0.65, 2.09],
        [0.73, 1.88],
        [0.73, 0.64],
        [0.67, 0.49],
        [-0.67, 0.49],
      ];
      const point = (x, z, y) => {
        const nose = Math.max(0, Math.abs(X + x) - 5.31) / 0.77;
        return [
          X + x - j * nose * nose * (0.045 + 0.56 * Math.max(0, y - 1.07)),
          y - 0.09 * nose,
          Z + z * (1 - 0.27 * nose * nose),
        ];
      };
      for (let k = 0; k <= 24; k++)
        cars.path(
          profile.map(([z, y]) => point(k / 6 - 2, z, y)),
          k % 12 === 0 ? 2 : 0,
        );
      for (const [z, y] of profile)
        cars.path(
          series(24, (u) => point(u * 4 - 2, z, y)),
          z > 0 || y > 2 ? 2 : 1,
        );
      for (let y of [0.84, 0.91])
        cars.path(
          series(24, (u) => point(4 * u - 2, 0.73, y)),
          3,
        );
      for (let k = 0; k < 9; k++) {
        const x = -1.9 + 0.43 * k;
        if (Math.abs(X + x + 0.19) > 5.43) continue;
        const bottom = k === 2 || k === 6 ? 0.56 : 1.21;
        cars.rect(
          point(x, 0.74, bottom),
          point(x + 0.36, 0.74, bottom),
          point(x + 0.36, 0.74, 1.77),
          point(x, 0.74, 1.77),
          2,
        );
      }
      for (const c of [-1.28, 1.28])
        for (const d of [-0.18, 0.18]) {
          for (let r of [0.2, 0.12]) cars.ring(X + c + d, 0.295, Z + 0.51, r, 1);
        }
      if (j) {
        cars.rect(
          point(2 * j, -0.49, 1.24),
          point(2 * j, 0.49, 1.24),
          point(2 * j, 0.49, 1.88),
          point(2 * j, -0.49, 1.88),
          3,
          2,
        );
        for (let d of [-1, 1]) cars.line(point(2 * j, d * 0.23, 1), point(2 * j, d * 0.43, 1), 4);
      } else {
        cars.path(
          [
            [-0.66, 2.21, Z],
            [0.18, 2.69, Z],
            [-0.48, 3.12, Z],
          ],
          2,
        );
        cars.line([-0.48, 3.12, Z - 0.53], [-0.48, 3.12, Z + 0.53], 2);
      }
      cars.box(X - 0.65, 2.2, Z - 0.38, 1.31, 0.11, 0.76, 1, 9);
    }
    function at(t) {
      const phase = t % 7.2;
      const pass = ease(phase, 0.32, 3.9);
      const scanner = Wire.model();
      const x = -5.7 + pass * 11.06;
      const focus = phase > 3.9 && phase < 6.56;
      if (phase < 6.56) {
        // A moving inspection plane pauses over the front wheel assembly.
        const colour = focus ? 5 : 3;
        scanner.rect([x, 0.08, 0.2], [x, 0.08, 2.04], [x, 2.48, 2.04], [x, 2.48, 0.2], colour);
        if (focus) {
          for (const d of [-0.18, 0.18]) {
            scanner.ring(x + d, 0.295, 1.74, 0.216, 5);
            scanner.ring(x + d, 0.295, 1.74, 0.25 + (t % 1) * 0.14, 3);
          }
        }
      }
      const tag = focus
        ? [[x, 0.295, 1.74], 'Wheel assembly']
        : [[x, 2.48, 2.04], 'Rolling stock inspection'];
      return {
        lines: m.lines.concat(cars.lines, scanner.lines),
        tag: phase < 6.56 ? tag : [[0.18, 2.69, 1.12], 'Rolling stock'],
      };
    }
    return { at, still: 4.5, origin: [0, 1.46, 0], size: 16.25, yaw: -0.63, pitch: 0.38 };
  }
  // Illustrative objective surface, with a set of alternative solutions along its valley.
  function tradeoffs() {
    const { lines, path, line, ring } = Wire.model();
    const surface = (u, v) => {
      const x = 4.8 * u;
      const z = 3.65 * v;
      const valley = 0.51 * sin(3.2 * u + 0.36);
      const y = 1.74 * (v - valley) ** 2 + 0.92 * cos(5 * u + 0.7) - 0.58 * cos(3.9 * v) + 0.38 * u;
      return [x, y, z];
    };
    const front = (u) => surface(u, 0.51 * sin(3.2 * u + 0.36));
    for (let i = 0; i <= 50; i++) {
      const k = i / 25 - 1;
      const ink = i % 10 === 0 ? 1 : 0;
      path(
        series(60, (v) => surface(k, v * 2 - 1)),
        ink,
      );
      path(
        series(60, (u) => surface(u * 2 - 1, k)),
        ink,
      );
    }
    path(
      series(100, (u) => front(u * 2 - 1)),
      3,
    );
    for (let i = 0; i <= 6; i++) {
      const [x, y, z] = front(i / 3 - 1);
      ring(x, y, z, 0.124, 4);
      line([x, y, z], [x, -2.36, z], 0);
    }
    function at(t) {
      const active = Wire.model();
      const phase = t % 7.35;
      // Inspect candidate points, then converge on one and leave it highlighted.
      const u =
        -1 + 2 * ease(phase, 0, 2.95) - (2 / 3) * ease(phase, 3.05, 4.2) - (4 / 3) * ease(phase, 6.05, 7.35);
      const chosen = phase >= 4.2 && phase <= 6.05;
      const [x, y, z] = front(u);
      if (chosen) {
        active.ring(x, y, z, 0.39 + 0.105 * sin((phase - 4.2) * 4), 5);
        for (let d of [-1, 1])
          active.path(
            series(28, (f) => front(u + d * f * 0.2)),
            5,
          );
      }
      active.ring(x, y, z, 0.23, 5);
      active.ring(x, y, z, 0.31, 5, 1);
      active.line([x, y, z], [x, -2.36, z], 3);
      active.line([x, -2.36, z], [x, -2.36, 3.65], 3);
      active.line([x, -2.36, z], [-4.8, -2.36, z], 3);
      return {
        lines: lines.concat(active.lines),
        tag: [[x, y, z], chosen ? 'Selected option' : 'Comparing options'],
      };
    }
    return { at, still: 4.75, origin: [0, 1.28, 0], size: 13.25, yaw: -0.55, pitch: 0.4 };
  }
  return { water, train, tradeoffs };
})();
