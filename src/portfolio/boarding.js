import { Wire } from './geometry.js';

// A schematic demonstration of Safe2Go, with a single clock for the doors, gait and overlay.
export function createBoardingScene() {
  const tram = Wire.tram();
  const { sin, cos, PI, min, max, hypot } = Math;
  const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const scale = (a, s) => a.map((v) => v * s);
  const unit = (a) => scale(a, 1 / hypot(...a));
  const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
  function ease(start, end, t) {
    const u = max(0, min(1, (t - start) / (end - start)));
    return u * u * (3 - 2 * u);
  }

  // Fixed foot contacts on either side of the platform gap. Only the swinging foot moves.
  const steps = [3.52, 3.01, 2.47, 1.88, 1.09, 0.72];
  const floors = [0.33, 0.33, 0.33, 0.33, 0.44, 0.44];
  function foot(side, beat) {
    let z = steps[0],
      y = floors[0],
      lift = 0;
    for (let i = side === 1 ? 1 : 2; i < steps.length; i += 2) {
      const f = ease(i - 1, i, beat);
      z += (steps[i] - z) * f;
      y += (floors[i] - y) * f;
      lift += sin(PI * f) * (i >= 4 ? 0.2 : 0.11);
    }
    return [1.16 + side * 0.105, y + 0.078 + lift, z];
  }

  // Solve two equal-length segments in a plane oriented by the bend direction.
  function joint(root, tip, length, bend) {
    const axis = sub(tip, root);
    const radius = Math.sqrt(max(0, length * length - (hypot(...axis) / 2) ** 2));
    const toward = unit(cross(cross(axis, bend), axis));
    return add(mix(root, tip, 0.5), scale(toward, radius));
  }
  function pose(t) {
    const beat = max(0, min(5, (t - 0.36) / 0.51));
    const i = min(4, Math.floor(beat)),
      f = beat - i;
    const centre = [3.52, 3.25, 2.74, 2.14, 1.47, 0.91];
    const z = centre[i] + (centre[i + 1] - centre[i]) * f;
    const moving = ease(0, 0.55, beat) * (1 - ease(4.55, 5, beat));
    const sway = sin(beat * PI) * moving;
    const grip = ease(4.46, 5.32, t);
    const lean = ease(2.4, 3.48, t) * (1 - ease(5.18, 5.95, t));
    const y = 0.33 + 0.11 * ease(3.44, 4.84, beat);
    const pelvis = [1.16 - 0.042 * sway + 0.032 * grip, y + 0.89 + 0.036 * sway * sway, z];
    const shoulders = add(pelvis, [0.085 * lean, 0.528 - 0.042 * lean, -0.042 - 0.144 * lean]);
    const head = add(shoulders, [0.01 * lean, 0.257, -0.048]);
    const limbs = [-1, 1].map((side) => {
      const hip = add(pelvis, [0.105 * side, 0, 0]);
      const ankle = foot(side, beat);
      const knee = joint(hip, ankle, 0.448, [0, 0, -1]);
      const swing = side * 0.052 * cos(beat * PI) * moving;
      const shoulder = add(shoulders, [side * 0.193, 0, -swing]);
      let wrist = add(shoulder, [side * 0.048, -0.565, -0.067 - 0.247 * side * cos(beat * PI) * moving]);
      // The passenger is clear of the doors before their right hand reaches the pole.
      if (side === 1) {
        const reach = ease(2.47, 3.8, t);
        const waiting = [1.56, 1.54 + 0.018 * sin(t * 4), 0.54];
        const target = mix(waiting, add(tram.grip, [-0.045, -0.017, 0.035]), grip);
        wrist = mix(wrist, target, reach);
      } else {
        wrist = mix(wrist, add(shoulder, [-0.29, -0.44, 0.26]), lean);
      }
      const elbow = joint(shoulder, wrist, 0.322, [0.24 * side, -0.65, 1]);
      return { hip, knee, ankle, shoulder, elbow, wrist };
    });
    return { pelvis, shoulders, head, limbs };
  }

  // Draw the fine lines on a separate layer so the close-up fades out before the text.
  const layer = document.createElement('canvas');
  const pen = layer.getContext('2d');
  function path(points, colour, weight = 1, fill = null, closed = false) {
    pen.beginPath();
    pen.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) pen.lineTo(points[i][0], points[i][1]);
    if (closed) pen.closePath();
    if (fill) {
      pen.fillStyle = fill;
      pen.fill();
    }
    if (colour) {
      pen.lineWidth = weight;
      pen.strokeStyle = colour;
      pen.stroke();
    }
  }
  function dot(x, y, r, colour) {
    pen.beginPath();
    pen.arc(x, y, r, 0, 2 * PI);
    pen.fillStyle = colour;
    pen.fill();
  }
  function vehicle(project, open, zoom) {
    const inks = ['#7593a149', '#cee2eca6', '#f7ffffed', '#42ffe2', '#b2fff7'];
    const weights = [0.6, 0.88, 1.17, 1.65, 1.45];
    function lines(data, offset = 0) {
      for (const { ink, points } of data) {
        pen.globalAlpha = ink < 3 ? 1 - zoom * 0.44 : 1;
        path(
          points.map((p) => project(offset ? add(p, [offset, 0, 0]) : p)),
          inks[ink],
          weights[ink],
        );
      }
    }
    lines(tram.lines);
    for (const door of tram.doors) lines(door.lines, door.side * open * 0.766);
    pen.globalAlpha = 1;
  }

  function passenger(body, project, zoom) {
    const edge = '#80fff0';
    const mesh = '#4ce5ce99';
    const weight = 0.94 + zoom * 0.33;
    const points = [];
    // Tapered elliptical cross-sections around the axis of each moving body part.
    function solid(a, b, profile, fill, reference = [1, 0, 0]) {
      const axis = unit(sub(b, a)),
        v = unit(cross(axis, reference)),
        u = cross(v, axis);
      const rings = profile.map(([f, w, d = w]) => {
        const centre = mix(a, b, f);
        return Array.from({ length: 12 }, (_, i) => {
          const angle = (PI * i) / 6;
          return project(add(centre, add(scale(u, w * cos(angle)), scale(v, d * sin(angle)))));
        });
      });
      const cloud = rings.flat();
      points.push(...cloud);
      // Opaque silhouette removes the tram's hidden lines behind the passenger.
      cloud.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      function boundary(points) {
        const side = [];
        for (const p of points) {
          while (side.length >= 2) {
            const b = side.at(-1),
              a = side.at(-2);
            if ((b[0] - a[0]) * (p[1] - a[1]) > (b[1] - a[1]) * (p[0] - a[0])) break;
            side.pop();
          }
          side.push(p);
        }
        side.pop();
        return side;
      }
      path(boundary(cloud).concat(boundary(cloud.reverse())), edge, weight, fill, true);
      if (zoom < 0.1) return;
      for (const ring of rings.slice(1, -1)) path(ring, mesh, 0.62, null, true);
      for (const k of [0, 3, 6, 9])
        path(
          rings.map((row) => row[k]),
          mesh,
          0.6,
        );
    }
    const { limbs, pelvis, shoulders, head } = body;
    function arm({ shoulder, elbow, wrist }) {
      solid(
        shoulder,
        elbow,
        [
          [-0.12, 0.055],
          [0.1, 0.077],
          [0.84, 0.058],
          [1.04, 0.046],
        ],
        '#103f40',
      );
      solid(
        elbow,
        wrist,
        [
          [0, 0.05],
          [0.2, 0.057],
          [0.86, 0.038],
          [1, 0.035],
        ],
        '#125057',
      );
      solid(
        wrist,
        add(wrist, scale(unit(sub(wrist, elbow)), 0.113)),
        [
          [0, 0.04],
          [0.53, 0.047],
          [1, 0.028],
        ],
        '#39bfb4',
      );
    }
    arm(limbs[0]);
    for (const { hip, knee, ankle } of limbs) {
      solid(
        hip,
        knee,
        [
          [-0.08, 0.077],
          [0.14, 0.099],
          [0.55, 0.086],
          [1.03, 0.064],
        ],
        '#0d3238',
      );
      solid(
        knee,
        ankle,
        [
          [0, 0.06],
          [0.34, 0.073],
          [0.74, 0.047],
          [1, 0.04],
        ],
        '#0a3338',
      );
      solid(
        add(ankle, [0, -0.025, 0.058]),
        add(ankle, [0, -0.04, -0.179]),
        [
          [0, 0.047, 0.049],
          [0.32, 0.062, 0.056],
          [0.84, 0.058, 0.035],
          [1, 0.031, 0.028],
        ],
        '#16494e',
      );
    }
    solid(
      pelvis,
      shoulders,
      [
        [-0.12, 0.166, 0.122],
        [0.13, 0.175, 0.13],
        [0.38, 0.147, 0.112],
        [0.76, 0.193, 0.132],
        [0.99, 0.216, 0.114],
        [1.1, 0.101, 0.078],
      ],
      '#116960',
    );
    solid(
      shoulders,
      head,
      [
        [0, 0.075],
        [0.68, 0.064],
      ],
      '#114e4b',
    );
    solid(
      add(head, [0, -0.14, -0.024]),
      add(head, [0, 0.143, 0]),
      [
        [0, 0.061, 0.067],
        [0.24, 0.093, 0.108],
        [0.61, 0.107, 0.12],
        [0.86, 0.086, 0.104],
        [1, 0.043, 0.05],
      ],
      '#155c59',
    );
    arm(limbs[1]);
    const xs = points.map((p) => p[0]),
      ys = points.map((p) => p[1]);
    return [min(...xs), min(...ys), max(...xs), max(...ys)];
  }
  function draw(ctx, project, view, { width, height, x, y, small, opacity, caption }) {
    const { t, zoom } = view;
    const pixel = ctx.getTransform().a;
    const w = small ? width : width * 0.56;
    const h = height * (small ? (height <= 680 ? 0.29 : 0.33) : 0.69);
    const left = x - w / 2,
      top = y - h / 2;
    if (layer.width !== Math.ceil(w * pixel) || layer.height !== Math.ceil(h * pixel)) {
      layer.width = Math.ceil(w * pixel);
      layer.height = Math.ceil(h * pixel);
    }
    pen.setTransform(pixel, 0, 0, pixel, -left * pixel, -top * pixel);
    pen.clearRect(left, top, w + 1, h + 1);
    pen.lineJoin = 'round';
    pen.lineCap = 'round';
    const open = ease(0.06, 1.02, t) * (1 - ease(6.48, 7.48, t));
    const visible = ease(0, 0.31, t) * (1 - ease(6.11, 6.75, t));
    const risk = t >= 2.94 && t < 5.32;
    const track = ease(1.07, 1.58, t) * (1 - ease(5.97, 6.31, t));
    const accent = risk ? '#ff854f' : '#50ffe1';
    const [cx, cy] = project(tram.lens);
    const size = min(1.3, max(0.69, w / 635));
    vehicle(project, open, zoom);
    const body = pose(t);
    const [px, py] = project(body.pelvis);
    const [hx, hy] = project(body.head);
    if (track > 0) {
      const sweep = ease(1.28, 2.76, t);
      // The top of the field stays over the head as the scan travels to the floor.
      const extent = py - hy;
      const high = hy - extent * 0.22;
      const low = high + extent * 2.25 * sweep;
      const spread = extent * 0.63;
      const right = hx + spread;
      const left = min(hx, px) - spread;
      const beam = pen.createLinearGradient(cx, cy, px, low);
      beam.addColorStop(0, accent + '55');
      beam.addColorStop(1, accent + '0b');
      pen.globalAlpha = track;
      path(
        [
          [cx, cy],
          [right, high],
          [right, low],
          [left, low],
        ],
        null,
        0,
        beam,
        true,
      );
      path(
        [
          [left, low],
          [cx, cy],
          [right, high],
        ],
        accent + '70',
        0.9,
      );
    }
    pen.globalAlpha = visible;
    const bounds = passenger(body, project, zoom);
    pen.globalAlpha = 1;
    pen.shadowColor = accent;
    pen.shadowBlur = 10;
    dot(cx, cy, 4 * size, accent);
    dot(cx, cy, 1.8 * size, 'white');
    pen.shadowBlur = 0;
    if (track > 0) {
      const padding = 6 * size;
      const [l, u, r, b] = bounds.map((v, i) => v + (i < 2 ? -padding : padding));
      const corner = min((r - l) * 0.28, 14 * size);
      pen.globalAlpha = track;
      for (const X of [l, r])
        for (const Y of [u, b]) {
          const bracket = [
            [X + (X === l ? corner : -corner), Y],
            [X, Y],
            [X, Y + (Y === u ? corner : -corner)],
          ];
          path(bracket, '#080c10', 4 * size);
          path(bracket, accent, 2.4 * size);
        }
      if (t < 2.76) {
        const line = u + (b - u) * ease(1.28, 2.76, t);
        pen.shadowColor = accent;
        pen.shadowBlur = 6;
        path(
          [
            [l, line],
            [r, line],
          ],
          accent,
          1.8,
        );
        pen.shadowBlur = 0;
      }
      // Pose landmarks are projected from the same joints as the figure.
      for (const { shoulder, elbow, wrist, hip, knee, ankle } of body.limbs) {
        for (const point of [shoulder, elbow, wrist, hip, knee, ankle]) {
          const [a, b] = project(point);
          dot(a, b, 3.35 * size, '#052328');
          dot(a, b, 2.21 * size, risk ? '#ff9056' : '#affff6');
        }
      }
      if (t >= 5.32) {
        pen.beginPath();
        pen.arc(...project(tram.grip).slice(0, 2), 9 * size, 0, 2 * PI);
        pen.strokeStyle = accent;
        pen.lineWidth = 2;
        pen.stroke();
      }
    }
    pen.globalAlpha = 1;
    pen.globalCompositeOperation = 'destination-in';
    for (const end of [
      [left + w, top],
      [left, top + h],
    ]) {
      const fade = pen.createLinearGradient(left, top, ...end);
      for (const [stop, colour] of [
        [0, 'transparent'],
        [0.1, 'black'],
        [0.9, 'black'],
        [1, 'transparent'],
      ])
        fade.addColorStop(stop, colour);
      pen.fillStyle = fade;
      pen.fillRect(left, top, w, h);
    }
    pen.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.drawImage(layer, left, top, w, h);
    const status =
      t < 1.38
        ? 'Boarding camera'
        : t < 2.94
          ? 'Tracking passenger'
          : risk
            ? 'Potential fall risk'
            : 'Handrail reached';
    ctx.restore();
    caption(
      status,
      risk ? 'warning' : t >= 5.32 ? 'done' : 'camera',
      (1 - ease(6.18, 6.66, t)) * ease(0, 0.23, t),
    );
  }

  function at(elapsed, pullback = 0) {
    const t = elapsed % 7.85;
    const zoom = ease(0.52, 2.85, t) * (1 - ease(5.83, 7.64, t)) * (1 - pullback);
    return {
      t,
      zoom,
      origin: mix([-0.3, 2.25, 0.42], [1.25, 1.83, 1.03], zoom),
      size: 14.75 - 9.26 * zoom,
      yaw: -0.65 - 0.12 * zoom,
      pitch: 0.24 - 0.09 * zoom,
    };
  }
  return { draw, at, lines: tram.lines, doors: tram.doors, still: 3.9, drift: 0.34 };
}
