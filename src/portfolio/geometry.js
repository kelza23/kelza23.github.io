// World coordinates: x runs along the vehicle, y is up, z is across the track.
export const Wire = (() => {
  const { sin, cos, PI, hypot } = Math,
    tau = 2 * PI;
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const unit = (a) => {
    const n = hypot(...a);
    return a.map((v) => v / n);
  };
  const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
  const loop = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n, i));
  function ease(t, start, end) {
    const u = Math.max(0, Math.min(1, (t - start) / (end - start)));
    return u * u * (3 - 2 * u);
  }
  function model() {
    const lines = [];
    function path(points, ink = 1) {
      lines.push({ points, ink });
    }
    function line(a, b, ink) {
      path([a, b], ink);
    }
    function rect(a, b, c, d, ink = 1, n = 0, m = 0) {
      path([a, b, c, d, a], ink);
      for (let i = 1; i < n; i++) line(mix(a, b, i / n), mix(d, c, i / n), 0);
      for (let i = 1; i < m; i++) line(mix(a, d, i / m), mix(b, c, i / m), 0);
    }
    function box(x, y, z, w, h, d, ink = 1, n = 1, m = 1) {
      const X = x + w,
        Y = y + h,
        Z = z + d;
      rect([x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z], ink, n, m);
      rect([x, y, z], [X, y, z], [X, Y, z], [x, Y, z], 0);
      rect([x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z], ink, n, Math.min(n, 6));
      rect([X, y, z], [X, y, Z], [X, Y, Z], [X, Y, z], ink, 3, m);
      line([x, y, z], [x, y, Z], 0);
    }
    function ring(x, y, z, r, ink = 1, axis = 0, ry = r) {
      path(
        loop(40, (u) =>
          axis
            ? [x + r * cos(tau * u), y, z + ry * sin(tau * u)]
            : [x + r * cos(tau * u), y + ry * sin(tau * u), z],
        ),
        ink,
      );
    }
    function wheel(x, y, z, r, thick = 0.24) {
      for (let j = 0; j <= 4; j++) ring(x, y, z - (j * thick) / 4, r, j === 0 ? 2 : 0);
      for (const s of [0.74, 0.59, 0.25]) ring(x, y, z + 0.01, r * s, 1);
      for (let i = 0; i < 28; i++) {
        let a = (i / 28) * tau,
          X = x + r * cos(a),
          Y = y + r * sin(a);
        line([X, Y, z], [X, Y, z - thick], 0);
        if (i % 2 === 0)
          line(
            [x + 0.25 * r * cos(a), y + 0.25 * r * sin(a), z],
            [x + 0.59 * r * cos(a), y + 0.59 * r * sin(a), z],
            0,
          );
      }
    }
    function shell(coords, z, d, ink = 1) {
      for (let j = 0; j < 2; j++)
        path(
          [...coords, coords[0]].map(([x, y]) => [x, y, z - j * d]),
          j ? 0 : ink,
        );
      for (let i = 0; i < coords.length; i++) {
        const [x, y] = coords[i],
          [X, Y] = coords[(i + 1) % coords.length];
        line([x, y, z], [x, y, z - d], 1);
        if (Y <= y || X > x)
          for (let k = 1; k < 6; k++) line([x, y, z - (d * k) / 6], [X, Y, z - (d * k) / 6], 0);
      }
    }
    return { lines, path, line, rect, box, ring, wheel, shell };
  }

  // A closed trefoil curve with a moving normal frame. Each rib is a 3D section.
  function manifold(segments = 208) {
    const centre = (t) => [sin(t) + 2 * sin(2 * t), cos(t) - 2 * cos(2 * t), -1.06 * sin(3 * t)];
    const ribs = loop(segments, (u) => {
      const t = u * tau,
        c = centre(t),
        d = centre(t + 0.0001);
      const tangent = unit(d.map((x, j) => x - c[j]));
      const n = unit(cross(tangent, [0, 0, 1])),
        b = cross(n, tangent);
      const r = 0.79 + 0.12 * cos(3 * t + 0.45);
      return loop(56, (v) => c.map((x, j) => x + r * (n[j] * cos(tau * v) + b[j] * sin(tau * v))));
    });
    return ribs;
  }

  function truck() {
    const { lines, box, path, shell, rect } = model();
    // Illustrative heights in metres. Use the same dimensions for the model and the comparison.
    const roof = 4.25,
      clearance = 3.8,
      spanX = 4.7;
    const axleX = [-4.62, -3.52, 0.52, 2.83];
    const wheels = model();
    for (const z of [1.57, 3.34]) for (const x of axleX) wheels.wheel(x, 0.52, z, 0.52, 0.4);
    box(-5.35, 1.2, 1.13, 6.38, roof - 1.2, 2.18, 2, 32, 4);
    for (let y of [1.3, 4.15]) box(-5.38, y, 1.09, 6.45, 0.075, 2.26, 1);
    box(-5.15, 0.78, 1.45, 8.72, 0.36, 1.53, 1, 15, 2);
    box(-2.57, 0.51, 3.05, 1.9, 0.63, 0.21, 1, 7, 2);
    shell(
      [
        [1.21, 1.23],
        [1.21, 3.8],
        [1.34, 4.03],
        [1.98, 3.99],
        [2.48, 3.7],
        [2.87, 3.25],
        [3.33, 2.11],
        [3.63, 1.86],
        [3.63, 0.89],
        [3.45, 0.89],
        [3.27, 1.19],
        [2.27, 1.19],
        [2.02, 0.85],
        [1.21, 0.85],
      ],
      3.31,
      2.12,
      2,
    );
    shell(
      [
        [1.87, 3.19],
        [2.79, 3.12],
        [3.18, 2.16],
        [1.87, 2.22],
      ],
      3.34,
      0.04,
      2,
    );
    rect([2.89, 3.15, 1.28], [2.89, 3.15, 3.2], [3.29, 2.16, 3.2], [3.29, 2.16, 1.28], 2, 4, 2);
    path(
      [
        [1.78, 3.34, 3.36],
        [1.78, 1.34, 3.36],
        [3.28, 1.34, 3.36],
        [3.28, 2.04, 3.36],
        [1.78, 2.04, 3.36],
      ],
      1,
    );
    box(3.62, 1.05, 1.49, 0.04, 0.84, 1.52, 1, 2, 7);
    box(3.52, 0.69, 1.13, 0.22, 0.25, 2.23, 2);
    for (const z of [1.19, 2.92]) box(3.63, 1.04, z, 0.08, 0.24, 0.33, 2);
    box(3.02, 2.5, 3.49, 0.15, 0.54, 0.16, 2);
    const vehicle = lines.concat(wheels.lines);
    const bridge = model();
    for (const z of [-3.52, 4.12]) {
      bridge.box(4.96, 0, z, 1.55, clearance, 0.57, 1, 4, 8);
      bridge.box(4.79, clearance - 0.35, z - 0.16, 1.89, 0.39, 0.89, 1, 3, 2);
    }
    bridge.box(spanX, clearance, -4.15, 2.24, 0.64, 9.27, 2, 4, 2);
    for (const x of [4.72, 6.91]) {
      for (const h of [1.28, 1.02])
        bridge.line([x, clearance + h, -4.15], [x, clearance + h, 5.12], h > 1.1 ? 1 : 0);
      for (let z = -4.15; z <= 5.14; z += 0.66)
        bridge.line([x, clearance + 0.64, z], [x, clearance + 1.28, z], 1);
    }
    function at(elapsed) {
      const t = elapsed % 7.8;
      // A short reaction interval separates the warning from braking. Integrating a
      // linear decrease in speed makes the truck come to rest short of the span.
      const brake = 2.95,
        stop = 5.15,
        alertAt = 2.35;
      const slowing = Math.max(0, Math.min(t, stop) - brake);
      const travel = (Math.min(t, stop) - (slowing * slowing) / (2 * (stop - brake))) / ((brake + stop) / 2);
      const dx = -11.7 + 9.8 * travel;
      const frame = travel * (1 - ease(t, 6.52, 7.8));
      const alpha = (1 - ease(t, 6.44, 7.12)) * (elapsed < 7.8 ? 1 : ease(t, 0, 0.36));
      const road = model();
      const rear = -18.5 + frame * 9;
      for (let z = -4; z <= 4; z++) road.line([rear, 0, z], [8.4, 0, z], z === 4 || z === -4 ? 1 : 0);
      for (let x = Math.ceil(rear); x <= 8; x++) road.line([x, 0, -4], [x, 0, 4], 0);
      for (let x = Math.ceil(rear / 2) * 2; x < 8; x += 2) road.line([x, 0.02, 0], [x + 0.97, 0.02, 0], 2);
      const wheelsTurning = model();
      for (const x of axleX)
        for (let i = 0; i < 5; i++) {
          const a = (i * tau) / 5 - (travel * 9.8) / 0.52;
          wheelsTurning.line([x, 0.52, 3.36], [x + 0.34 * cos(a), 0.52 + 0.34 * sin(a), 3.36], 1);
        }
      const alert = t >= alertAt && roof > clearance;
      return {
        t,
        dx,
        alpha,
        alert,
        alertAt,
        stopped: t >= stop,
        braking: t >= brake,
        clearance,
        roof,
        spanX,
        lines: bridge.lines.concat(road.lines),
        vehicle: vehicle.concat(wheelsTurning.lines),
        origin: [-4.45 + frame * 4.8, 2.18, 0.68],
        size: 26.2 - frame * 8.6,
        yaw: -0.37 - frame * 0.085,
        pitch: 0.235 + frame * 0.035,
      };
    }
    return { at, still: 4.1, drift: 0.25 };
  }

  function quadruped() {
    const { lines, line, box, ring, path } = model();
    // Cross sections of the Go2 housing. Its long axis points toward +x.
    const sections = [
      [-2.03, 0.27, 0.24],
      [-1.95, 0.37, 0.33],
      [-1.7, 0.43, 0.4],
      [-1.35, 0.44, 0.41],
      [-1.07, 0.38, 0.37],
      [0.65, 0.38, 0.37],
      [1.07, 0.44, 0.42],
      [1.32, 0.44, 0.42],
      [1.63, 0.4, 0.39],
      [1.79, 0.31, 0.31],
      [1.86, 0.22, 0.22],
    ];
    const round = (x) => Math.sign(x) * Math.pow(Math.abs(x), 0.68);
    const hoops = sections.map(([x, w, h]) =>
      loop(24, (u) => [x, 2.04 + h * round(cos(tau * u)), w * round(sin(tau * u))]),
    );
    hoops.forEach((h, j) => path(h, j === 0 || j === 10 ? 2 : 1));
    for (let i = 0; i < 24; i++)
      path(
        hoops.map((h) => h[i]),
        i % 3 === 0 ? 2 : 0,
      );
    for (const r of [0.195, 0.147, 0.083])
      path(
        loop(24, (u) => [1.875, 2.04 + r * cos(tau * u), r * sin(tau * u)]),
        r === 0.147 ? 3 : 1,
      );
    for (const z of [-0.14, 0.14]) box(1.7, 2.31, z - 0.033, 0.074, 0.056, 0.066, 3);

    // Equipment tray, vented box, fan grille and cable.
    box(-1.12, 2.426, -0.38, 1.68, 0.065, 0.76, 1);
    box(-1.04, 2.49, -0.335, 1.49, 0.56, 0.67, 2, 2);
    box(-1.065, 3.05, -0.36, 1.54, 0.052, 0.72, 3);
    for (let i = 0; i < 15; i++) {
      const x = -0.96 + i * 0.092;
      line([x, 2.78, 0.342], [x + 0.047, 2.97, 0.342], 1);
      line([x, 2.55, 0.342], [x, 2.66, 0.342], 0);
    }
    for (const r of [0.08, 0.15, 0.225]) ring(-0.24, 3.114, 0, r, 1, 1);
    for (const x of [-0.94, 0.34]) for (const z of [-0.26, 0.26]) ring(x, 3.12, z, 0.04, 2, 1);
    path(
      [
        [0.45, 2.77, 0],
        [0.67, 2.84, 0],
        [0.93, 2.79, 0],
        [1.03, 2.68, 0],
        [1.03, 2.44, 0],
      ],
      2,
    );
    // Only build the body once. The four articulated legs are solved for each stride.
    for (const side of [-1, 1])
      for (const x of [-1.59, 1.23]) {
        for (const z of [0.52, 0.7, 0.89]) ring(x, 2.02, z * side, 0.237, side > 0 ? 2 : 1);
        ring(x, 2.02, 0.906 * side, 0.138, 3);
      }
    return lines
      .filter((p) => p.ink)
      .map((p) => ({
        points: p.points.filter((_, i, a) => a.length < 20 || i % 2 === 0),
        ink: p.ink === 2 ? 3 : p.ink === 3 ? 4 : 1,
      }));
  }

  // Travel out and back without teleporting. Each corner includes a turn in place.
  function patrol(route, speed) {
    const circuit = route.concat(route.slice(0, -1).reverse());
    const legs = circuit.slice(1).map(([x, z], i) => {
      const [u, v] = circuit[i];
      return {
        from: [u, v],
        to: [x, z],
        angle: Math.atan2(z - v, x - u),
        duration: hypot(x - u, z - v) / speed,
      };
    });
    const steps = [];
    let period = 0;
    legs.forEach((leg, i) => {
      const difference = legs[(i + 1) % legs.length].angle - leg.angle;
      const turn = Math.atan2(sin(difference), cos(difference));
      const duration = Math.abs(turn) * 0.77;
      steps.push({ ...leg, start: period, end: period + leg.duration + duration, turn });
      period += leg.duration + duration;
    });
    return (time) => {
      const t = ((time % period) + period) % period;
      const segment = steps.find((s) => s.end > t) || steps[0];
      const { start, duration, end, from, to, angle, turn } = segment;
      const u = Math.min(1, (t - start) / duration);
      // Ramp velocity over the ends of each straight segment.
      const ramp = (v) => (v < 0.12 ? (v * v) / 0.24 : v - 0.06);
      const f = u < 0.5 ? ramp(u) / 0.88 : 1 - ramp(1 - u) / 0.88;
      const v = Math.max(0, (t - start - duration) / (end - start - duration));
      const a = angle + turn * v * v * (3 - 2 * v);
      const [x, z] = mix(from, to, f);
      return { x, z, c: cos(a), s: sin(a) };
    };
  }

  function walker(body, route, index) {
    const position = patrol(route, [1.28, 1.11, 0.97][index]);
    const scale = 0.5,
      cycle = 0.66,
      stance = 0.56;
    const put = ({ x, z, c, s }, u, v, w) => [
      x + scale * (u * c - w * s),
      scale * v,
      z + scale * (w * c + u * s),
    ];
    return (time) => {
      const t = time + [1.1, 1.04, 2.1][index],
        pose = position(t);
      const phase = t / cycle;
      const bob = 0.055 * cos(2 * tau * phase);
      const place = ([u, v, w]) => put(pose, u + 0.18, v + bob, w);
      const lines = body.map(({ points, ink }) => ({ points: points.map(place), ink }));
      const path = (points, ink) => lines.push({ points, ink });
      for (const side of [-1, 1])
        for (const front of [-1, 1]) {
          const u = front * 1.41,
            w = side * 0.856;
          // Diagonal pairs alternate. Feet stay fixed in world coordinates in stance.
          const offset = side === front ? 0 : 0.5;
          const step = phase + offset - Math.floor(phase + offset);
          const support = t + (stance / 2 - step) * cycle;
          const swing = Math.max(0, (step - stance) / (1 - stance));
          const contact = (at) => put(position(at), u, 0.09, w);
          const foot = mix(contact(support), contact(support + cycle), swing * swing * (3 - 2 * swing));
          foot[1] += scale * 0.39 * sin(PI * swing) ** 2;
          const hip = put(pose, u, 2.02 + bob, w);
          const [dx, dy, dz] = foot.map((v, j) => v - hip[j]);
          const d = hypot(dx, dy, dz);
          // Intersect equal-length leg links, bending back along the body axis.
          const proj = (dx * pose.c + dz * pose.s) / (d * d);
          const bend = unit([proj * dx - pose.c, proj * dy, proj * dz - pose.s]);
          const radius = Math.sqrt(Math.max(0, (scale * 1.255) ** 2 - (d * d) / 4));
          const knee = mix(hip, foot, 0.5).map((v, j) => v + radius * bend[j]);
          const near = side === 1;
          const circle = (p, r, flat, ink) =>
            path(
              loop(12, (v) => [
                p[0] + r * (flat ? cos(tau * v) : pose.c * cos(tau * v)),
                p[1] + (flat ? 0 : r * sin(tau * v)),
                p[2] + r * (flat ? sin(tau * v) : pose.s * cos(tau * v)),
              ]),
              ink,
            );
          for (const sign of [-1, 1]) {
            const edge = (p, r) => [p[0] - pose.s * r * sign, p[1], p[2] + pose.c * r * sign];
            path([edge(hip, 0.068), edge(knee, 0.038), edge(foot, 0.022)], near ? 3 : 1);
          }
          circle(knee, 0.059, false, near ? 4 : 2);
          circle(foot, 0.056, true, near ? 4 : 2);
        }
      return { lines, radio: place([-0.26, 3.14, 0]) };
    };
  }

  // The frame and rotor hubs move together. Each propeller spins about its own hub.
  function quadcopter() {
    const { lines, path, line, box, ring, shell } = model();
    const motors = [];
    const hull = [
      [-0.96, 0.03],
      [-0.74, 0.27],
      [0.58, 0.27],
      [0.99, 0.09],
      [0.86, -0.18],
      [-0.74, -0.18],
    ];
    shell(hull, 0.39, 0.78, 2);
    box(-0.53, 0.27, -0.26, 0.94, 0.1, 0.52, 1, 5);
    line([-0.65, 0.09, 0.41], [0.89, 0.09, 0.41], 3);
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) {
        const X = x * 1.64,
          Z = z * 1.29;
        const root = [0.48 * x, 0.06, 0.3 * z],
          end = [X, 0.19, Z];
        for (const offset of [-0.075, 0.075]) {
          line([root[0] + offset, root[1], root[2]], [X + offset, 0.19, Z], 2);
        }
        line([root[0], -0.07, root[2]], [X, 0.05, Z], 1);
        for (const y of [0.06, 0.22, 0.31]) ring(X, y, Z, 0.16, y === 0.22 ? 3 : 1, 1);
        line(end, [X, 0.4, Z], 2);
        motors.push([X, 0.4, Z, x * z]);
        ring(X, 0.4, Z, 1.02, 1, 1);
      }
      path(
        [
          [x * 0.49, -0.16, -0.19],
          [x * 0.73, -0.6, -0.43],
          [x * 0.73, -0.6, 0.43],
          [x * 0.49, -0.16, 0.19],
        ],
        1,
      );
    }
    box(0.04, -0.46, -0.2, 0.44, 0.28, 0.4, 1);
    ring(0.26, -0.32, 0.21, 0.123, 3);
    ring(0.26, -0.32, 0.22, 0.067, 4);
    return { lines, motors };
  }

  // Assemble three instances of the quadruped in separate corridors.
  function rescue() {
    const { lines, path, line, ring, box } = model();
    for (let i = -7; i <= 7; i += 0.5) line([i, 0, -5.5], [i, 0, 5.5], 0);
    for (let i = -5.5; i <= 5.5; i += 0.5) line([-7.24, 0, i], [7.27, 0, i], 0);
    const walls = [
      [-7.24, -5.5, 7.27, -5.5],
      [-7.24, -5.5, -7.24, 5.5],
      [7.27, -5.5, 7.27, 5.5],
      [-7.24, 5.5, -1.9, 5.5],
      [1, 5.5, 7.27, 5.5],
      [-4.23, -5.5, -4.23, -3.43],
      [-4.23, -3.43, -1.54, -3.43],
      [-1.54, -3.43, -1.54, -0.75],
      [-1.54, -0.75, 0.15, -0.75],
      [-7.24, -0.43, -4.46, -0.43],
      [1.42, -5.5, 1.42, -4.44],
      [-0.2, -2, 4, -2],
      [4, -2, 4, -0.22],
      [4, -0.22, 4.93, -0.22],
      [1.77, 0.25, 1.77, 2.4],
      [-0.75, 2.4, 1.77, 2.4],
      [-0.75, 0.95, -0.75, 2.4],
      [-7.24, 2.5, -3.45, 2.5],
      [-3.45, 2.5, -3.45, 3.85],
      [4.39, 2.58, 4.39, 5.5],
    ];
    for (const [x, z, X, Z] of walls) {
      const h = 1.07;
      box(x - 0.068, 0.015, z - 0.068, X - x + 0.136, h, Z - z + 0.136, 0);
      path(
        [
          [x, 0, z],
          [x, h, z],
          [X, h, Z],
          [X, 0, Z],
        ],
        1,
      );
      line([x, h + 0.025, z], [X, h + 0.025, Z], 2);
    }
    // Dotted search paths stay on the floor, between walls.
    const routes = [
      [
        [-0.25, 3.96],
        [2.9, 3.96],
        [3.26, 1.16],
        [5.87, 1.16],
        [5.87, 3.86],
      ],
      [
        [-5.55, 0.91],
        [-2.95, 0.75],
        [-2.95, -2],
        [-5.66, -2],
        [-5.66, -4.12],
      ],
      [
        [0.08, -3.43],
        [5.59, -3.43],
        [5.59, -1.79],
      ],
    ];
    for (const route of routes) {
      for (let j = 1; j < route.length; j++) {
        const [x, z] = route[j - 1],
          [X, Z] = route[j],
          a = [x, 0.04, z],
          b = [X, 0.04, Z];
        const count = Math.ceil(hypot(X - x, Z - z) / 0.35);
        for (let i = 0; i < count; i++) line(mix(a, b, i / count), mix(a, b, (i + 0.5) / count), 3);
      }
    }
    const dog = quadruped();
    const walkers = routes.map((route, index) => walker(dog, route, index));
    function at(t) {
      const pack = walkers.map((walk) => walk(t + 7.5));
      const target = [5.85, 0.06, 3.9];
      const [x, , z] = pack[0].radio;
      const found = hypot(x - target[0], z - target[2]) < 1.05;
      return {
        lines: lines.concat(...pack.map((d) => d.lines)),
        radios: pack.map((d) => d.radio),
        found,
        target,
      };
    }
    for (const r of [0.23, 0.48, 0.77]) ring(5.85, 0.06, 3.9, r, 3, 1);
    line([5.85, 0, 3.9], [5.85, 1.6, 3.9], 4);
    path(
      [
        [5.85, 2.14, 3.9],
        [6.12, 1.8, 3.9],
        [5.85, 1.46, 3.9],
        [5.58, 1.8, 3.9],
        [5.85, 2.14, 3.9],
      ],
      5,
    );
    return { at, still: 4.3, drone: quadcopter(), origin: [0, 2.08, 0], size: 18.8, yaw: -0.51, pitch: 0.54 };
  }

  function driver() {
    const { lines, ring, path, line, box } = model();
    // Headrest and shoulder contours, viewed over the steering wheel.
    box(-1.5, 0.52, -1.27, 3, 0.35, 0.39, 0, 9, 1);
    box(-1.21, 1.75, -1.41, 2.42, 2.03, 0.43, 0, 7, 5);
    for (const side of [-1, 1]) line([0.64 * side, 0.8, -1.12], [0.64 * side, 1.75, -1.12], 1);
    function mesh(stations, count, warp, ink) {
      const rows = stations.map(([y, w, d, cz]) =>
        loop(count, (u) => warp(w * sin(u * tau), y, cz + d * cos(u * tau), cos(u * tau))),
      );
      rows.forEach((row, i) => path(row, i % 3 === 0 ? ink : 0));
      for (let j = 0; j < count; j++)
        path(
          rows.map((row) => row[j]),
          j % 2 === 0 ? ink : 0,
        );
    }
    mesh(
      [
        [-1.16, 2.03, 0.83, 0],
        [-0.8, 2.05, 0.81, 0],
        [-0.3, 2.1, 0.79, 0],
        [0.31, 2.2, 0.82, -0.04],
        [0.67, 2.05, 0.79, -0.05],
        [0.88, 1.78, 0.73, -0.05],
        [1.09, 1.17, 0.65, -0.05],
        [1.21, 0.85, 0.59, -0.03],
        [1.4, 0.58, 0.57, 0],
        [1.58, 0.55, 0.55, 0],
        [1.88, 0.59, 0.63, 0.04],
      ],
      36,
      (x, y, z) => [x, y, z],
      1,
    );
    for (const side of [-1, 1]) {
      path(
        [
          [1.91 * side, 0.66, 0.31],
          [2.19 * side, 0.27, 0.79],
          [2.32 * side, -0.48, 1.45],
          [1.63 * side, -0.35, 2.57],
        ],
        1,
      );
      path(
        [
          [1.74 * side, 0.53, 0.42],
          [1.91 * side, 0.14, 0.88],
          [2.02 * side, -0.39, 1.27],
          [1.53 * side, -0.48, 2.58],
        ],
        0,
      );
    }
    // Inclined wheel rim and spokes.
    const rim = (r, a, depth = 0) => [
      r * cos(a),
      -0.48 + 0.72 * r * sin(a),
      2.72 - 0.694 * r * sin(a) + depth,
    ];
    for (let j = 0; j < 10; j++)
      path(
        loop(80, (u) => rim(1.61 + 0.104 * cos((j * tau) / 10), u * tau, 0.14 * sin((j * tau) / 10))),
        j % 5 === 0 ? 2 : 0,
      );
    for (let i = 0; i < 56; i++) line(rim(1.5, (i * tau) / 56), rim(1.72, (i * tau) / 56), 0);
    for (const r of [0.34, 0.45, 0.5])
      path(
        loop(40, (u) => rim(r, tau * u)),
        1,
      );
    for (const a of [0, PI, PI * 1.5])
      for (const d of [-1, 1]) line(rim(0.47, a + 0.23 * d), rim(1.54, a + 0.064 * d), 1);
    const start = lines.length;
    // Facial cross sections taper from the jaw to the crown.
    const profile = [
      [1.54, 0.26, 0.28, 0.49],
      [1.61, 0.45, 0.5, 0.32],
      [1.74, 0.6, 0.72, 0.14],
      [1.88, 0.71, 0.82, 0.05],
      [2, 0.77, 0.87, 0.02],
      [2.12, 0.81, 0.9, 0],
      [2.24, 0.845, 0.925, 0],
      [2.36, 0.88, 0.956, 0],
      [2.47, 0.9, 0.97, 0],
      [2.59, 0.92, 0.984, 0],
      [2.69, 0.93, 0.988, 0],
      [2.8, 0.932, 1, 0],
      [2.91, 0.94, 1.015, 0],
      [3.03, 0.946, 1.012, 0],
      [3.16, 0.94, 1, 0],
      [3.29, 0.93, 0.98, 0],
      [3.41, 0.91, 0.96, 0],
      [3.54, 0.87, 0.915, 0],
      [3.67, 0.8, 0.86, 0],
      [3.78, 0.7, 0.76, 0],
      [3.88, 0.575, 0.637, 0],
      [3.97, 0.415, 0.455, 0],
      [4.025, 0.24, 0.26, 0],
      [4.05, 0.03, 0.04, 0],
    ];
    mesh(
      profile,
      48,
      (x, y, z, f) => {
        if (f > 0) {
          z += 0.31 * Math.exp(-((x / 0.148) ** 2 + ((y - 2.39) / 0.32) ** 2));
          z -= 0.111 * Math.exp(-(((Math.abs(x) - 0.358) / 0.235) ** 2 + ((y - 2.73) / 0.129) ** 2));
        }
        return [x, y, z];
      },
      1,
    );
    for (const d of [-1, 1]) {
      ring(0.936 * d, 2.52, 0, 0.092, 1, 0, 0.266);
      path(
        [
          [0.15 * d, 2.88, 1.01],
          [0.36 * d, 2.944, 0.98],
          [0.62 * d, 2.91, 0.765],
        ],
        2,
      );
      path(
        [
          [0.174 * d, 2.703, 0.98],
          [0.36 * d, 2.746, 0.926],
          [0.555 * d, 2.737, 0.81],
          [0.36 * d, 2.68, 0.926],
          [0.174 * d, 2.703, 0.98],
        ],
        3,
      );
      path(
        [
          [0, 2.31, 1.25],
          [0.146 * d, 2.302, 1.089],
          [0.14 * d, 2.38, 1.08],
        ],
        1,
      );
      path(
        [
          [0, 2.064, 0.95],
          [0.14 * d, 2.075, 0.933],
          [0.319 * d, 2.049, 0.855],
          [0.155 * d, 2.006, 0.917],
          [0, 2, 0.935],
        ],
        2,
      );
    }
    const head = lines.splice(start);
    const landmarks = [
      [0, 2.35, 1.29],
      [-0.36, 2.72, 0.94],
      [0.36, 2.72, 0.94],
      [-0.94, 2.54, 0.06],
      [0.94, 2.54, 0.06],
    ];
    for (const d of [-1, 1])
      for (const h of [-1, 1]) {
        const x = 1.28 * d,
          y = 2.79 + h * 1.47;
        path(
          [
            [x - d * 0.4, y, 0.15],
            [x, y, 0.15],
            [x, y - h * 0.4, 0.15],
          ],
          3,
        );
      }
    function at(t) {
      const phase = t % 6.5;
      const tilt = ease(phase, 1.15, 2.9) * (1 - ease(phase, 4.15, 5.7));
      const angle = 0.045 + 0.38 * tilt;
      const nod = ([x, y, z]) => [
        x,
        1.58 + (y - 1.58) * cos(angle) - z * sin(angle),
        (y - 1.58) * sin(angle) + z * cos(angle),
      ];
      const dots = landmarks.map(nod);
      const overlay = model();
      for (const d of [-1, 1]) {
        const ear = dots[d < 0 ? 3 : 4];
        overlay.path([dots[0], dots[d < 0 ? 1 : 2], ear], 3);
        dots.push([d * 1.76, 0.87, 0.25]);
      }
      overlay.path([dots[5], [0, 1.19, 0.58], dots[6]], 3);
      for (const [x, y, z] of dots) overlay.ring(x, y, z, 0.055, tilt > 0.6 ? 5 : 4);
      // Arc follows the measured rotation of the wireframe around the neck.
      if (tilt > 0.02) {
        const arc = (a) => [1.54, 1.58 + 2.38 * cos(a), 2.38 * sin(a)];
        overlay.path(
          loop(22, (u) => arc(angle * u)),
          5,
        );
        overlay.line([1.54, 1.58, 0], arc(0), 0);
        overlay.line([1.54, 1.58, 0], arc(angle), 5);
      }
      return {
        tilt,
        tag: [dots[0], tilt > 0.6 ? 'Head tilt detected' : 'Tracking posture'],
        lines: lines.concat(
          head.map(({ points, ink }) => ({ points: points.map(nod), ink })),
          overlay.lines,
        ),
      };
    }
    return {
      at,
      still: 3.1,
      origin: [0, 1.32, 0.64],
      size: 7.95,
      mobileSize: 8.85,
      yaw: -0.48,
      pitch: 0.115,
    };
  }

  // The circuit board, ceramic carrier, silicon and heat spreader separate vertically.
  function processor() {
    const { lines, path, line, box, rect, ring } = model();
    const layer = (level, draw) => {
      const first = lines.length;
      draw();
      for (let i = first; i < lines.length; i++) lines[i].layer = level;
    };
    layer(-1, () => {
      box(-2.22, -0.17, -2.22, 4.44, 0.17, 4.44, 2, 14, 2);
      for (const x of [-1.98, 1.98])
        for (const z of [-1.98, 1.98]) {
          ring(x, 0.02, z, 0.11, 3, 1);
          ring(x, 0.02, z, 0.06, 2, 1);
          line([x, 0.2, z], [x, 3.12, z], 0);
        }
      for (let j = 0; j < 4; j++) {
        const p = (x, z) => [
          x * cos((j * PI) / 2) + z * sin((j * PI) / 2),
          0.045,
          z * cos((j * PI) / 2) - x * sin((j * PI) / 2),
        ];
        for (let i = -6; i <= 6; i++) {
          const end = i * 0.261;
          path(
            [p(i * 0.149, 0.82), p(i * 0.149, 1.14), p(end, 1.14 + Math.abs(end) * 0.49), p(end, 2.06)],
            i % 3 === 1 ? 3 : 1,
          );
          const [x, y, z] = p(end, 2.06);
          ring(x, y, z, 0.045, 2, 1);
        }
      }
      box(-0.97, 0.01, -0.97, 1.94, 0.075, 1.94, 1, 10, 2);
    });
    layer(0, () => {
      box(-1.69, 0.91, -1.69, 3.38, 0.18, 3.38, 1, 14, 2);
      for (let i = -6; i <= 6; i++) {
        for (const d of [-1, 1]) {
          line([i * 0.231, 0.91, d * 1.51], [i * 0.231, 0.59, d * 1.51], 2);
          line([d * 1.51, 0.91, i * 0.231], [d * 1.51, 0.59, i * 0.231], 2);
        }
      }
      box(-1.44, 1.1, -1.44, 2.88, 0.07, 2.88, 2);
    });
    layer(1, () => {
      box(-1.12, 1.96, -1.12, 2.24, 0.16, 2.24, 3, 12, 1);
      for (let i = -2; i < 2; i++)
        for (let j = -2; j < 2; j++) {
          const x = i * 0.54 + 0.037,
            z = j * 0.54 + 0.037;
          rect(
            [x, 2.14, z],
            [x + 0.465, 2.14, z],
            [x + 0.465, 2.14, z + 0.465],
            [x, 2.14, z + 0.465],
            3,
            4,
            4,
          );
        }
    });
    layer(2, () => {
      box(-1.66, 3, -1.66, 3.32, 0.13, 3.32, 2, 10, 2);
      box(-1.45, 3.13, -1.45, 2.9, 0.18, 2.9, 1);
      for (let i = 0; i < 7; i++) ring(0, 3.33, 0, 0.32 + 0.133 * i, i === 2 ? 3 : 1, 1);
      for (let i = 0; i < 15; i++) {
        const t = (tau * i) / 15;
        path(
          loop(12, (u) => [
            (0.37 + 0.74 * u) * cos(t + u * 0.48),
            3.34,
            (0.37 + 0.74 * u) * sin(t + u * 0.48),
          ]),
          0,
        );
      }
    });
    return { lines, origin: [0, 1.55, 0], size: 7.63, yaw: -0.67, pitch: 0.45 };
  }

  function cameraBody() {
    const { lines, path, line, box, ring, shell } = model();
    // Viewfinder, grip, shutter release, dials and strap lugs.
    shell(
      [
        [-3, -1.65],
        [-3, 1.02],
        [-2.74, 1.28],
        [-1.29, 1.28],
        [-0.84, 2],
        [0.78, 2],
        [1.22, 1.28],
        [2.7, 1.28],
        [2.94, 1.06],
        [2.94, -1.65],
      ],
      0.14,
      1.49,
      2,
    );
    shell(
      [
        [-2.94, -1.59],
        [-2.94, 1.07],
        [-2.57, 1.3],
        [-1.92, 1.24],
        [-1.77, 0.71],
        [-1.86, -1.59],
      ],
      0.85,
      0.72,
      1,
    );
    for (let i = 0; i < 12; i++) line([-2.81, -1.33 + i * 0.176, 0.87], [-2.02, -1.33 + i * 0.176, 0.87], 0);
    box(-0.58, 2, -0.85, 1.16, 0.12, 0.75, 1, 4);
    box(-0.52, 1.47, 0.153, 1.04, 0.28, 0.02, 1, 8);
    for (const [x, z, y, r] of [
      [2, -0.61, 1.27, 0.57],
      [-2.08, -0.6, 1.29, 0.46],
      [-2.51, 0.42, 1.29, 0.24],
    ]) {
      for (let j = 0; j <= 3; j++) ring(x, y + j * 0.076, z, r, j === 3 ? 2 : 1, 1);
      for (let j = 0; j < 32; j++)
        line(
          [x + r * cos((tau * j) / 32), y, z + r * sin((tau * j) / 32)],
          [x + r * cos((tau * j) / 32), y + 0.23, z + r * sin((tau * j) / 32)],
          1,
        );
    }
    for (const d of [-1, 1]) box(d * 3 - 0.12, 0.58, -0.59, 0.24, 0.33, 0.35, 1);
    ring(2.38, 0.79, 0.16, 0.126, 5);
    // Concentric barrel sections and machined focus ring.
    const barrel = [
      [0.16, 1.52],
      [0.31, 1.52],
      [0.39, 1.41],
      [0.55, 1.45],
      [0.98, 1.45],
      [1.06, 1.34],
      [1.29, 1.35],
      [1.54, 1.47],
      [2.61, 1.47],
      [2.7, 1.4],
      [2.89, 1.4],
      [3.04, 1.56],
      [3.23, 1.56],
      [3.29, 1.39],
      [3.18, 1.27],
      [3.04, 1.21],
    ];
    const pt = (r, a, z) => [r * cos(a), r * sin(a) - 0.13, z];
    barrel.forEach(([z, r], i) => ring(0, -0.13, z, r, [2, 10, 13].includes(i) ? 3 : 2));
    for (let i = 0; i < 84; i++) {
      const a = (i * tau) / 84;
      if (i % 3 === 0)
        path(
          barrel.map(([z, r]) => pt(r, a, z)),
          0,
        );
      line(pt(1.472, a, 1.63), pt(1.472, a, 2.57), i % 4 ? 0 : 1);
      line(pt(1.45, a, 0.55), pt(1.45, a, 0.98), 0);
    }
    for (let j = 0; j < 10; j++) ring(0, -0.13, 3.06 - j * 0.031, 1.21 - j * 0.076, j === 9 ? 3 : 1);
    for (let j = 0; j < 9; j++) {
      const t = (tau * j) / 9;
      path(
        loop(16, (u) => pt(0.49 + u * 0.7, t + u * 0.99, 2.8 + u * 0.29)),
        3,
      );
    }
    return { lines, origin: [0, 0.1, 0.68], size: 7.78, yaw: -0.65, pitch: 0.26 };
  }
  function tram() {
    const { lines, line, box, path, wheel, shell, rect, ring } = model();
    for (const z of [-0.65, 0.65]) line([-10, 0, z], [10, 0, z], 1);
    for (let i = -9; i < 10; i += 0.5) line([i, 0, -1.05], [i, 0, 1.05], 0);
    line([-9, 5.01, 0], [10, 5.01, 0], 1);
    line([-9, 5.32, 0], [10, 5.32, 0], 0);
    for (const x of [-7, -2, 4, 8]) line([x, 5.01, 0], [x, 5.32, 0], 0);
    for (let z of [-0.27, 0.27])
      path(
        [
          [-1.1, 3.65, z],
          [-2.15, 4.29, z],
          [-0.7, 4.99, z],
        ],
        2,
      );
    line([-0.7, 4.99, -0.89], [-0.7, 4.99, 0.89], 2);
    for (let x of [-5.6, -4.7, 2.98, 3.88]) wheel(x, 0.37, 1.07, 0.37);
    shell(
      [
        [-6.8, 0.45],
        [-6.8, 3.21],
        [-6.49, 3.46],
        [4.15, 3.46],
        [4.57, 3.28],
        [5.16, 2.19],
        [5.35, 1.11],
        [5.24, 0.53],
        [4.87, 0.36],
        [-6.5, 0.36],
      ],
      1.22,
      2.44,
      2,
    );
    box(-5.9, 3.47, -0.96, 4.11, 0.26, 1.92, 1, 14, 2);
    box(0.65, 3.47, -0.96, 2.9, 0.24, 1.92, 1, 10, 2);
    for (let i = 0; i < 8; i++) box(-2.94 + i * 0.073, 0.46, -1.26, 0.032, 2.93, 2.52, 1);
    for (const [a, b] of [
      [-6.67, -5.3],
      [-5.21, -4.18],
      [-4.11, -3.08],
      [-2.22, -0.94],
      [-0.84, 0.32],
      [2.1, 3.12],
      [3.21, 4.02],
    ]) {
      rect([a, 1.39, 1.24], [b, 1.39, 1.24], [b, 2.97, 1.24], [a, 2.97, 1.24], 2, 2, 3);
    }
    // Keep the doorway clear of the side panels. Each leaf slides along the tram.
    for (const y of [0.55, 0.66, 1.27]) {
      line([-6.73, y, 1.245], [0.44, y, 1.245], 1);
      line([1.98, y, 1.245], [4.32, y, 1.245], 1);
    }
    line([-6.73, 3.12, 1.245], [4.32, 3.12, 1.245], 1);
    const doors = [-1, 1].map((side) => {
      const leaf = model();
      const x = 1.22 + (side < 0 ? -0.77 : 0);
      leaf.box(x, 0.44, 1.28, 0.75, 2.61, 0.035, 2, 1, 1);
      leaf.rect(
        [x + 0.09, 1.35, 1.32],
        [x + 0.65, 1.35, 1.32],
        [x + 0.65, 2.81, 1.32],
        [x + 0.09, 2.81, 1.32],
        1,
      );
      const seal = x + (side < 0 ? 0.75 : 0);
      leaf.line([seal, 0.44, 1.32], [seal, 3.05, 1.32], 3);
      return { side, lines: leaf.lines };
    });
    rect([4.61, 3.23, -1.08], [4.61, 3.23, 1.08], [5.26, 1.62, 1.08], [5.26, 1.62, -1.08], 2, 6, 5);
    rect([4.65, 3.17, -0.77], [4.65, 3.17, 0.77], [4.77, 2.9, 0.77], [4.77, 2.9, -0.77], 2);
    for (const z of [-0.93, 0.59]) box(5.31, 0.91, z, 0.08, 0.19, 0.35, 2);
    box(5.26, 0.59, -0.91, 0.08, 0.15, 1.82, 1);
    box(-6, 0.02, 1.68, 13, 0.31, 2.3, 1, 19, 1);
    line([-6, 0.34, 1.93], [7, 0.34, 1.93], 1);
    line([0.44, 0.44, 1.26], [1.98, 0.44, 1.26], 2);
    const grip = [1.81, 1.73, 0.48];
    for (const x of [grip[0] - 0.022, grip[0] + 0.022]) line([x, 0.44, grip[2]], [x, 3.05, grip[2]], 4);
    for (const y of [0.46, 3.03]) ring(grip[0], y, grip[2], 0.065, 2, 1);
    const lens = [0.55, 3.04, 1.58];
    box(0.39, 3.06, 1.24, 0.32, 0.18, 0.34, 2);
    for (const r of [0.123, 0.076]) ring(...lens, r, 2, 0, r * 0.86);
    return { lines, doors, lens, grip };
  }
  function depot() {
    const { lines, line, box, rect } = model();
    for (let j = 0; j < 4; j++) {
      let z = -3.8 + 2.35 * j;
      for (let d of [-0.36, 0.36]) line([-7, 0, z + d], [7, 0, z + d], 1);
      for (let x = -7; x < 7; x += 0.43) line([x, 0, z - 0.6], [x, 0, z + 0.6], 0);
      let x = -5.8 + [0, 2.65, 0.45, 4][j];
      for (let i = 0; i < 2; i++) {
        let a = x + i * 3.07;
        box(a, 0.24, z - 0.53, 2.98, 1.2, 1.06, 1, 7, 3);
        box(a + 0.24, 1.44, z - 0.34, 2.36, 0.12, 0.68, 1, 5, 1);
        rect(
          [a, 0.72, z + 0.55],
          [a + 2.96, 0.72, z + 0.55],
          [a + 2.96, 1.26, z + 0.55],
          [a, 1.26, z + 0.55],
          2,
          7,
          1,
        );
      }
      line([-6.8, 2.58, z], [6.8, 2.58, z], 0);
    }
    // The two middle jobs initially compete for the same maintenance slot.
    function at(elapsed) {
      const t = elapsed % 7.4;
      const spread = ease(t, 1.65, 4.05) * (1 - ease(t, 6.18, 7.4));
      const bars = model();
      const starts = [-5.65, -1.32 - 1.44 * spread, -1.32 + 1.44 * spread, 3.01];
      const conflict = starts[1] + 2.64 > starts[2];
      for (const [j, left] of starts.entries()) {
        const z = -3.8 + j * 2.35;
        const ink = (j === 1 || j === 2) && conflict ? 5 : 3;
        bars.box(left, 2.58, z - 0.32, 2.64, 0.085, 0.64, ink, 5, 1);
        bars.line([left, 2.58, z], [left, 1.55, z], ink);
        bars.line([left + 2.64, 2.58, z], [left + 2.64, 1.55, z], ink);
      }
      if (conflict) {
        for (const x of [starts[2], starts[1] + 2.64]) bars.line([x, 2.64, -1.45], [x, 2.64, 0.9], 5);
      }
      return {
        lines: lines.concat(bars.lines),
        conflict,
        tag: [[starts[2] + 1.32, 2.66, 0.9], conflict ? 'Overlapping jobs' : 'Separate time slots'],
      };
    }
    return { at, still: 4.4, origin: [0, 1.18, -0.12], size: 16.2, yaw: -0.61, pitch: 0.56 };
  }
  return { model, manifold, truck, rescue, tram, driver, depot, processor, cameraBody };
})();
