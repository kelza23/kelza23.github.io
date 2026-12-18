import { Wire } from './geometry.js';
import { createMorph } from './morph.js';
import { JourneyModels } from './journey-models.js';
import { createBoardingScene } from './boarding.js';
import { createLibrary } from './library.js';

(() => {
  const $ = (selector) => document.querySelector(selector);
  const all = (selector) => Array.from(document.querySelectorAll(selector));
  const { sin, cos, PI, min, max, abs, floor } = Math;
  const clamp = (v) => min(1, max(0, v));
  const smooth = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));
  const wave = (v, a, b) => smooth((v - a) / (b - a));
  const panels = all('.panel'),
    copies = all('.panel .copy'),
    groups = all('.steps'),
    ticks = all('.steps a');
  const last = panels.length - 1,
    nav = all('header nav a'),
    about = panels.indexOf($('#about')),
    career = panels.indexOf($('#journey')),
    careerEnd = last;
  const inCareer = (i) => i >= career && i <= careerEnd;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(max-width:760px),(max-aspect-ratio:4/5)');
  const story = $('.story'),
    stage = $('.stage'),
    contact = $('.contact'),
    footer = $('#contact'),
    canvas = $('#scene'),
    ctx = canvas.getContext('2d');
  // Share the same font stack with the HTML, including the local fallback.
  const face = getComputedStyle(document.body).fontFamily;
  const labelFont = (px) => '600 ' + px + 'px ' + face;
  let knot;
  const rescue = Wire.rescue();
  const models = {
    'heads-up': Wire.truck(),
    sar: { ...rescue, size: 19.9, drift: 0.65 },
    safe2go: createBoardingScene(),
    rail: Wire.depot(),
    about: JourneyModels.tradeoffs(),
    journey: JourneyModels.water(),
    doctoral: JourneyModels.train(),
    fellowship: { ...Wire.driver(), yaw: -0.23, mobileSize: 10.85 },
    swinburne: { ...rescue, network: true, yaw: 0.45, pitch: 0.5, size: 21.3, drift: 0.55 },
  };
  // Pause is local to this visit. Only remember an explicit opt-in to
  // playback when the device requests reduced motion.
  const motionKey = 'portfolio.motion';
  function initialPause() {
    if (!motion.matches) return false;
    try {
      return localStorage.getItem(motionKey) !== 'play-reduced';
    } catch {
      return true;
    }
  }
  const library = createLibrary(invalidate);
  let width,
    height,
    small,
    starts,
    research,
    contactTop,
    pageEnd,
    lastY = 0,
    active = -1;
  let time = 0,
    paused = initialPause(),
    stillFrame = paused,
    animate = true,
    previous = 0,
    raf = 0,
    dirty = true;
  let mx = 0,
    my = 0,
    ax = 0,
    ay = 0;
  // Match a real orientation change by width as well as aspect. A toolbar
  // showing or hiding on the same screen must never initiate a scroll.
  const boundaries = () => [...starts, research, contactTop, pageEnd];
  function resize() {
    // Measure layout only when its boxes actually change. Safari's toolbar
    // can resize the visual viewport repeatedly during a single swipe.
    // The stage can have extra space below the canvas for a tall final
    // chapter. Only its content box defines the drawing viewport.
    const rect = stage.getBoundingClientRect();
    const viewHeight = parseFloat(getComputedStyle(stage).height);
    flight = null;
    displayed = null;
    if (!rect.width || !viewHeight) return;
    const rotated = starts && abs(rect.width - width) > 1 && (width > height) !== (rect.width > viewHeight);
    const old = rotated ? boundaries() : null;
    width = rect.width;
    height = viewHeight;
    small = portrait.matches && !(height <= 520 && width > height);
    const segments = small ? 120 : 208;
    if (knot?.length !== segments + 1) knot = Wire.manifold(segments);
    const ratio = min(devicePixelRatio || 1, 2, Math.sqrt(3800000 / (width * height)));
    const pixelsWide = Math.round(width * ratio);
    const pixelsHigh = Math.round(canvas.getBoundingClientRect().height * ratio);
    if (canvas.width !== pixelsWide) canvas.width = pixelsWide;
    if (canvas.height !== pixelsHigh) canvas.height = pixelsHigh;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineJoin = 'round';
    const y = scrollY;
    const offset = (el) => el.getBoundingClientRect().top + y;
    starts = panels.map(offset);
    research = offset($('#research'));
    contactTop = offset(footer);
    pageEnd = contactTop + footer.getBoundingClientRect().height;
    library.measure();
    if (old && lastY > 0) {
      const next = boundaries();
      let i = 0;
      while (i < old.length - 2 && lastY >= old[i + 1]) i++;
      const fraction = clamp((lastY - old[i]) / max(1, old[i + 1] - old[i]));
      lastY = next[i] + fraction * (next[i + 1] - next[i]);
      scrollTo({ top: lastY, behavior: 'auto' });
    }
    invalidate();
  }

  // Rotate in world space before perspective projection, retaining depth for lighting.
  function camera(origin, yaw, pitch, roll, size, diameter, cx, cy) {
    const [ox, oy, oz] = origin,
      a = cos(yaw),
      b = sin(yaw),
      c = cos(pitch),
      d = sin(pitch);
    const e = cos(roll),
      f = sin(roll);
    return (point) => {
      const x = point[0] - ox,
        y = point[1] - oy,
        z = point[2] - oz;
      const h = x * a + z * b,
        k = z * a - x * b,
        v = y * c - k * d;
      const depth = (k * c + y * d) / size,
        scale = diameter / size / (1 - 0.36 * depth);
      return [cx + (h * e - v * f) * scale, cy - (h * f + v * e) * scale, depth];
    };
  }
  function trace(pts) {
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let j = 1; j < pts.length; j++) ctx.lineTo(pts[j][0], pts[j][1]);
  }
  let sceneOpacity = 1;
  const darkInk = ['#064e55', '#033e45', '#071e29', '#05252c', '#05262c', '#aa2a09', '#075860'];
  const onAqua = () => active >= about;
  function stroke(colour, thickness, alpha = 1) {
    ctx.lineWidth = thickness;
    ctx.strokeStyle = colour;
    ctx.globalAlpha = alpha * sceneOpacity;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function glow(x, y, r, colour) {
    ctx.save();
    ctx.globalAlpha *= sceneOpacity;
    const fill = ctx.createRadialGradient(x, y, 0, x, y, r);
    fill.addColorStop(0, colour);
    fill.addColorStop(1, 'transparent');
    ctx.fillStyle = fill;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }

  // A low, undulating mesh continues through each chapter.
  let net = [];
  function ground(progress) {
    ctx.save();
    const horizon = height * (small ? 0.385 : 0.723),
      depth = height * (small ? 0.118 : 0.33);
    const n = small ? 44 : 94,
      rows = small ? 20 : 32;
    if (net.length !== rows + 1)
      net = Array.from({ length: rows + 1 }, () => Array.from({ length: n + 1 }, () => [0, 0]));
    for (let j = 0; j <= rows; j++) {
      const z = j / rows,
        points = net[j];
      for (let i = 0; i <= n; i++) {
        const x = (i / n - 0.5) * (1 + z * 1.3) + 0.5;
        const y =
          0.106 * sin(10 * x + z * 6 + time * 0.16 + progress) +
          0.055 * sin(17 * x - z * 4 + progress * 0.5) +
          0.14 * cos(5 * x + z * 4 + time * 0.07);
        points[i][0] = width * x;
        points[i][1] = horizon + depth * (z * z * 1.12 + y);
      }
      ctx.beginPath();
      trace(points);
      stroke('#88cedb', 0.65, (small ? 0.12 : 0.24) * (1 - z) ** 1.4);
    }
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      ctx.moveTo(net[0][i][0], net[0][i][1]);
      for (let j = 1; j <= rows; j++) ctx.lineTo(net[j][i][0], net[j][i][1]);
    }
    stroke('#8da7d1', 0.6, small ? 0.044 : 0.09);
    ctx.restore();
  }
  function sculpture(cameraAt, t, diameter, arrival) {
    const segments = knot.length - 1;
    const ribs = knot.map((slice) => slice.map(cameraAt));
    // Sweep a band of aqua around the knot, leaving cooler shadows behind.
    const order = ribs.map((p, i) => ({ p, i, z: (p[0][2] + p[28][2]) * 0.5 })).sort((a, b) => a.z - b.z);
    const pulse = (i) => Math.pow(0.5 + 0.5 * cos((2 * PI * i) / (ribs.length - 1) - t * 0.33 - 1.43), 6);
    const k = small ? 0.76 : 1;
    for (const { p, i, z } of order) {
      const light = clamp(0.61 + z * 1.48),
        heat = pulse(i);
      ctx.beginPath();
      trace(p);
      if (i % 2 === 0) {
        ctx.globalAlpha = sceneOpacity;
        ctx.fillStyle = 'rgba(15,12,25,.115)';
        ctx.fill();
      }
      stroke(
        heat > 0.32 ? '#2affdc' : light > 0.7 ? '#ecfffe' : '#789bba',
        k * (0.46 + 0.48 * light + heat * 0.58),
        0.14 + 0.55 * light + 0.22 * heat,
      );
    }
    // Longitudinal strands, grouped into small runs for depth-dependent light.
    for (let i = 0; i < ribs.length - 1; i += 4) {
      const heat = pulse(i + 2);
      for (let side = 0; side < 2; side++) {
        ctx.beginPath();
        for (let j = 0; j < 56; j++) {
          if (ribs[i + 2][j][2] > orderCenter(i + 2) !== (side === 1)) continue;
          ctx.moveTo(ribs[i][j][0], ribs[i][j][1]);
          for (let s = 1; s <= 4; s++) ctx.lineTo(ribs[i + s][j][0], ribs[i + s][j][1]);
        }
        stroke(
          heat > 0.32 ? '#75ffdf' : '#b8d4dc',
          0.62 * k,
          side ? 0.32 + orderCenter(i + 2) * 0.64 : 0.065,
        );
      }
    }
    if (arrival > 0 && arrival < 2.4) {
      const end = floor((arrival / 2.4) * segments);
      const length = Math.round(segments * 0.106);
      const tail = Array.from({ length: length + 1 }, (_, i) => ribs[(end + i - length + segments) % segments][0]);
      ctx.beginPath();
      trace(tail);
      stroke('#b1fff3', 2.05 * k, sin((PI * arrival) / 2.4));
      marker(tail.at(-1), '#ff8449', 3.4 * k * sin((PI * arrival) / 2.4));
    }
    function orderCenter(i) {
      return (ribs[i][0][2] + ribs[i][28][2]) * 0.5;
    }
    for (let j = 0; j < 56; j += 7) {
      const pts = ribs.map((row) => row[j]);
      ctx.beginPath();
      trace(pts);
      stroke('#47ffea', 0.85, 0.3);
      const p = pts[floor(((t * 0.05 + j * 0.137) % 1) * segments)];
      glow(p[0], p[1], diameter * 0.022, '#ff7d3fa1');
      ctx.globalAlpha = sceneOpacity;
      ctx.fillStyle = '#ff8449';
      ctx.beginPath();
      ctx.arc(p[0], p[1], 1.6 * k, 0, PI * 2);
      ctx.fill();
    }
  }
  function diagram(m, project, delta, t) {
    const inks = m.inkPalette || [
      '#7593a1',
      '#cee2ec',
      '#f7ffff',
      '#30ffdc',
      '#a2ffed',
      '#ff7642',
      '#33eccd',
    ];
    const maze = Boolean(m.drone);
    const sizes = maze ? [0.6, 0.79, 0.93, 1.14, 1.36, 2.1, 0.83] : [0.62, 0.9, 1.24, 1.65, 2.05, 2, 0.83];
    const alpha = maze ? [0.28, 0.6, 0.83, 0.98, 1, 1, 0.56] : [0.31, 0.75, 0.98, 1, 1, 1, 0.56];
    const separation = delta * 0.95 + 0.08 * sin(t * 1.14);
    for (let ink = 0; ink < inks.length; ink++) {
      ctx.beginPath();
      for (const path of m.lines) {
        if (path.ink !== ink) continue;
        const rise = path.layer ? separation * path.layer : 0;
        for (let j = 0; j < path.points.length; j++) {
          const p = path.points[j];
          const point = project(rise ? [p[0], p[1] + rise, p[2]] : p);
          if (j === 0) ctx.moveTo(point[0], point[1]);
          else ctx.lineTo(point[0], point[1]);
        }
      }
      if (!small && ink > 2 && ink < 6 && !m.inkPalette) {
        ctx.shadowBlur = maze ? 4 : 9;
        ctx.shadowColor = ink === 5 ? '#fa5c24' : '#22dac3';
      }
      stroke(inks[ink], sizes[ink] * (small ? 0.77 : 1), alpha[ink]);
      ctx.shadowBlur = 0;
    }
  }
  function caption(status, icon, opacity = 1) {
    ctx.save();
    const accent = onAqua()
      ? (icon === 'warning' ? '#982300' : '#05272b')
      : (icon === 'warning' ? '#ff854f' : '#50ffe1');
    const w = small ? width : width * 0.56;
    const x = width * (small ? 0.5 : height <= 370 ? 0.75 : 0.722);
    const font = max(12, min(16, w * 0.022));
    const labelY = small ? height * (height <= 680 ? 0.369 : 0.395) : height * (height <= 370 ? 0.766 : 0.803);
    // Let the mobile caption leave with the maze, before it reaches the nav.
    const exit = small && active === last ? wave(lastY - starts[last], height * 0.1, height * 0.22) : 0;
    ctx.globalAlpha = opacity * sceneOpacity * (1 - exit);
    ctx.font = labelFont(font);
    ctx.textBaseline = 'middle';
    ctx.shadowBlur = onAqua() ? 0 : 5;
    ctx.shadowColor = '#080c10';
    ctx.fillStyle = accent;
    ctx.translate(x - ctx.measureText(status).width / 2 - 0.85 * font, labelY);
    ctx.fillText(status, 1.69 * font, 0);
    ctx.scale(font, font);
    ctx.lineWidth = 0.109;
    ctx.strokeStyle = accent;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (icon === 'warning') {
      ctx.moveTo(0, 0.43);
      ctx.lineTo(0.57, -0.58);
      ctx.lineTo(1.14, 0.43);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = onAqua() ? '#42ffe2' : '#080c10';
      ctx.beginPath();
      ctx.moveTo(0.57, -0.17);
      ctx.lineTo(0.57, 0.06);
      ctx.moveTo(0.57, 0.25);
      ctx.lineTo(0.57, 0.26);
    } else if (icon === 'done') {
      ctx.moveTo(0.08, 0);
      ctx.lineTo(0.39, 0.31);
      ctx.lineTo(1, -0.34);
    } else if (icon === 'scan') {
      ctx.arc(0.54, 0, 0.43, 0, PI * 2);
      ctx.moveTo(0.54, 0);
      ctx.lineTo(0.83, -0.28);
      ctx.moveTo(0.64, 0);
      ctx.arc(0.54, 0, 0.1, 0, PI * 2);
    } else {
      ctx.rect(0, -0.36, 1.07, 0.72);
      ctx.moveTo(0.735, 0);
      ctx.arc(0.535, 0, 0.2, 0, 2 * PI);
    }
    ctx.stroke();
    ctx.restore();
  }
  function marker([x, y], colour, radius, pulse = 0) {
    ctx.save();
    glow(x, y, radius * 4, colour + 'a1');
    ctx.globalAlpha = sceneOpacity;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, PI * 2);
    ctx.fill();
    if (pulse > 0) {
      ctx.beginPath();
      ctx.arc(x, y, radius * (1 + 4 * pulse), 0, PI * 2);
      stroke(colour, 1.45, 1 - pulse);
    }
    ctx.restore();
  }
  // The two heights and the beam are an illustration, not a live sensor reading.
  function approach(state, project, delta, elapsed) {
    const { t, dx, alpha, spanX, roof, clearance, alert, alertAt, braking, stopped } = state;
    const vehicleAt = ([x, y, z]) => project([x + dx, y, z]);
    const original = sceneOpacity;
    sceneOpacity *= alpha;
    diagram({ lines: state.vehicle }, vehicleAt, delta, elapsed);
    sceneOpacity *= 1 - wave(abs(delta), 0.14, 0.37);
    const cyan = '#50ffe1',
      orange = '#ff854f',
      accent = alert ? orange : cyan;
    const progress = wave(t, 0.38, 2.12);
    const origin = vehicleAt([2.63, 3.48, 2.35]);
    const edge = project([spanX, clearance, 3.43]);
    const base = project([spanX, 0, 3.43]);
    const cargo = vehicleAt([1.03, roof, 3.31]);
    const k = small ? 0.78 : 1;
    ctx.save();
    ctx.lineCap = 'round';
    if (progress > 0) {
      const sweepX = dx + 2.63 + progress * (spanX - dx - 2.63);
      const top = project([sweepX, clearance, 3.43]),
        bottom = project([sweepX, 0, 3.43]);
      const beam = ctx.createLinearGradient(...origin.slice(0, 2), ...top.slice(0, 2));
      beam.addColorStop(0, cyan + '00');
      beam.addColorStop(1, cyan + '63');
      ctx.beginPath();
      trace([origin, top, bottom]);
      ctx.closePath();
      ctx.fillStyle = beam;
      ctx.globalAlpha = sceneOpacity * progress * (1 - wave(t, alertAt, alertAt + 0.48));
      ctx.fill();
      ctx.beginPath();
      trace([top, bottom]);
      stroke(accent, 1.55 * k, progress);
      marker(origin, accent, 3 * k, t % 1);
    }
    if (progress >= 1) {
      // Lift the vehicle profile to the plane of the span to expose the overlap.
      const end = project([spanX, roof, 3.31]);
      ctx.beginPath();
      trace([project([spanX, clearance, -3.35]), project([spanX, clearance, 4.94])]);
      stroke(accent, 2.6 * k);
      const dy = 5 * k;
      for (const [tip, sign] of [
        [edge, 1],
        [base, -1],
      ]) {
        ctx.beginPath();
        trace([[tip[0] - dy * 0.65, tip[1] + sign * dy], tip, [tip[0] + dy * 0.65, tip[1] + sign * dy]]);
        stroke(accent, 1.6 * k);
      }
      ctx.setLineDash([4 * k, 4 * k]);
      ctx.beginPath();
      trace([cargo, end]);
      stroke('#a2ffed', 1.5 * k);
      ctx.setLineDash([]);
      if (alert) {
        ctx.beginPath();
        trace([edge, project([spanX, clearance, 1.13]), project([spanX, roof, 1.13]), end]);
        ctx.closePath();
        ctx.fillStyle = '#ff7239';
        ctx.globalAlpha = sceneOpacity * 0.62;
        ctx.fill();
        stroke(orange, k);
        const phase = (t - alertAt) % 1;
        marker(edge, orange, 3.1 * k, phase);
        const dash = vehicleAt([3.02, 2.28, 3.15]);
        marker(dash, orange, 3.95 * k, phase);
        if (braking) {
          ctx.beginPath();
          trace([vehicleAt([-5.35, 1.41, 3.33]), vehicleAt([-5.35, 1.98, 3.33])]);
          stroke(orange, 3.4 * k);
        }
      }
    }
    // Leave space above both models for stable labels even on narrow phones.
    const font = small ? max(11, min(13, width * 0.032)) : max(11, min(15, width * 0.0105));
    const baseline = small ? max(96, height * 0.136) : max(85, height * 0.192);
    function label(point, name, side, colour, visibility) {
      ctx.save();
      const x = width * (small ? (side === 1 ? 0.095 : 0.905) : side === 1 ? 0.496 : 0.943);
      ctx.textAlign = side === 1 ? 'left' : 'right';
      ctx.font = labelFont(font);
      const inner = x + side * ctx.measureText(name).width;
      ctx.beginPath();
      trace([[x, baseline], [inner, baseline], point]);
      stroke(colour, 1, 0.65 * visibility);
      ctx.globalAlpha = visibility * sceneOpacity;
      ctx.fillStyle = colour;
      ctx.fillText(name, x, baseline - 0.55 * font);
      ctx.beginPath();
      ctx.arc(point[0], point[1], 2.8 * k, 0, 2 * PI);
      ctx.fill();
      ctx.restore();
    }
    label(vehicleAt([-2.14, roof, 3.31]), 'Truck ' + roof.toFixed(2) + ' m', 1, '#bcfff2', 1);
    label(
      edge,
      progress >= 1 ? 'Bridge ' + clearance.toFixed(2) + ' m' : 'Low bridge',
      -1,
      accent,
      wave(t, 0.4, 0.86),
    );
    const text = stopped
      ? 'Stopped before bridge'
      : alert
        ? 'Driver alert · Low bridge'
        : 'Checking clearance';
    caption(text, alert ? 'warning' : 'scan');
    ctx.restore();
    sceneOpacity = original;
  }
  function droneCamera(project, t) {
    const heading = 0.14 + 0.09 * sin(t * 0.8);
    const x = 0.24 * sin(t * 0.71),
      y = 7.52 + 0.13 * sin(t * 1.85);
    return ([u, v, w]) =>
      project([
        x + u * cos(heading) + w * sin(heading),
        y + v + 0.02 * w * sin(t * 1.17),
        w * cos(heading) - u * sin(heading),
      ]);
  }
  function aerialLink(maze, project, t, span, delta) {
    const scale = max(0.63, min(1.32, span / 600));
    const fly = droneCamera(project, t);
    const uplink = fly([0, -0.5, 0]);
    ctx.save();
    ctx.lineCap = 'round';
    const linkTime = t % 6.4;
    const connected = linkTime > 2.3;
    // The project shows the search. The career chapter focuses on coordination.
    if (maze.network) {
      const active = Math.min(2, floor(linkTime / 0.79));
      const destination = project(maze.radios[active]);
      marker(destination, '#ff874e', 3 * scale, (linkTime / 0.79) % 1);
      maze.tag = [maze.radios[active], connected ? 'Robots connected' : 'Connecting robot ' + (active + 1)];
    } else {
      const [x, y, z] = maze.target;
      const pulse = (t * 0.95) % 1;
      const radius = maze.found ? 0.62 + 1.19 * pulse : 0.55 + 0.23 * pulse;
      ctx.beginPath();
      trace(
        Array.from({ length: 49 }, (_, i) =>
          project([x + radius * cos((i * PI) / 24), y, z + radius * sin((i * PI) / 24)]),
        ),
      );
      stroke(maze.found ? '#ff915c' : '#40ffde', 2 * scale, 1 - pulse);
      if (maze.found) marker(project([x, 2.14, z]), '#ff925e', 3.4 * scale, pulse);
      caption(
        maze.found ? 'Target located' : 'Searching the maze',
        maze.found ? 'done' : 'scan',
        1 - wave(abs(delta), 0.12, 0.29),
      );
    }
    // Stagger outgoing and returning pulses. Both ends stay on the projected equipment.
    maze.radios.forEach((radio, i) => {
      if (maze.network && linkTime < i * 0.79) return;
      const target = project(radio);
      const point = (f) => [uplink[0] + (target[0] - uplink[0]) * f, uplink[1] + (target[1] - uplink[1]) * f];
      ctx.setLineDash([4.5 * scale, 4 * scale]);
      ctx.beginPath();
      trace([uplink, target]);
      stroke(maze.network ? (connected ? '#003c4c' : '#9b270a') : '#ff8551', 1.35 * scale, 0.83);
      ctx.setLineDash([]);
      const phase = (t * 0.34 + i / 3 + 0.08) % 1;
      const f = 1 - abs(2 * phase - 1);
      const [px, py] = point(f);
      ctx.beginPath();
      trace([point(clamp(f + (phase < 0.5 ? -0.096 : 0.096))), [px, py]]);
      stroke(maze.network ? '#9b270a' : '#ff9966', 2.1 * scale);
      glow(px, py, 11 * scale, '#ff6025b8');
      ctx.beginPath();
      ctx.arc(px, py, 2.45 * scale, 0, PI * 2);
      ctx.globalAlpha = sceneOpacity;
      ctx.fillStyle = '#fff4e3';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(target[0], target[1], (3.3 + f * 2.2) * scale, 0, PI * 2);
      stroke('#ff925e', 1.45 * scale);
    });
    if (!maze.network && maze.found) {
      const target = project(maze.radios[0]);
      const u = (t * 0.84) % 1;
      marker(
        [target[0] + (uplink[0] - target[0]) * u, target[1] + (uplink[1] - target[1]) * u],
        '#ff8653',
        3.9 * scale,
        u,
      );
    }
    diagram(maze.network ? { ...maze.drone, inkPalette: darkInk } : maze.drone, fly, 0, t);
    for (const [u, v, w, direction] of maze.drone.motors) {
      const angle = direction * t * 9 + u * 0.82;
      const blade = (radius, offset = 0) =>
        fly([u + radius * cos(angle + offset), v, w + radius * sin(angle + offset)]);
      ctx.beginPath();
      trace([blade(-0.95), blade(0.95)]);
      stroke(maze.network ? '#051e35' : '#c9ffff', 2.1 * scale, 0.95);
      for (const direction of [-1, 1]) {
        ctx.beginPath();
        trace(Array.from({ length: 9 }, (_, i) => blade(0.94 * direction, i * 0.082)));
        stroke(maze.network ? '#06383b' : '#2cffdc', 1.5 * scale, 0.8);
      }
    }
    ctx.restore();
  }
  // A single half twist joins the two sides. Everything here depends on scroll,
  // so reversing the page retraces the same strip and the same travelling point.
  function connector(progress, amount, span, x, y) {
    const angle = (progress - about) * PI * 0.76;
    const at = camera([0, 0, 0], angle * 0.3, 0.79 + 0.18 * amount, -0.25 + 0.35 * amount, 1, span, x, y);
    const ribbon = (u, v) => {
      const twist = u * 0.5 + angle;
      const r = 0.385 + 0.145 * v * cos(twist);
      return [r * cos(u), 0.09 * sin(2 * u + angle) + 0.145 * v * sin(twist), r * sin(u)];
    };
    const angleAt = 2 * PI * (progress - about);
    const steps = small ? 80 : 144;
    const mesh = Array.from({ length: steps + 1 }, (_, i) =>
      Array.from({ length: 21 }, (_, j) => at(ribbon((i * 2 * PI) / steps, j / 10 - 1))),
    );
    for (let i = 1; i < mesh.length; i++) {
      const a = mesh[i - 1],
        b = mesh[i];
      const lit = clamp(0.59 + b[10][2] * 0.8);
      const hot = (0.5 + 0.5 * cos((i * 2 * PI) / steps - angleAt)) ** 6;
      ctx.beginPath();
      for (let j = 0; j <= 20; j++) trace([a[j], b[j]]);
      stroke(hot > 0.18 ? '#152439' : '#095765', small ? 0.62 : 0.81, amount * lit * (0.55 + 0.39 * hot));
      ctx.beginPath();
      trace([b[0], b[20]]);
      stroke('#042e3c', 0.64, lit * amount * 0.73);
      ctx.beginPath();
      for (const j of [0, 10, 20]) trace([a[j], b[j]]);
      stroke('#003443', 1.05, amount * (0.46 + 0.52 * hot));
    }
    const [px, py] = at(ribbon(angleAt, 0));
    ctx.globalAlpha = amount;
    glow(px, py, 17, '#ff5f20bd');
    ctx.beginPath();
    ctx.arc(px, py, 2.8, 0, PI * 2);
    ctx.fillStyle = '#ff713a';
    ctx.fill();
    ctx.globalAlpha = 1;
    return (theta, v) => at(ribbon(theta, v));
  }
  // A leader line links each annotation to a projected feature, including moving objects.
  function annotate(index, state, project, delta) {
    if (small || width < 960 || height < 575 || abs(delta) > 0.23) return;
    const tag = state.tag || [state.radios?.[1], 'Unitree Go2'];
    if (!tag?.[0]) return;
    const [x, y] = project(tag[0]);
    const ink = index >= about ? '#082023' : '#d8e9ec';
    const left = ['sar', 'journey', 'rail', 'about'].includes(panels[index].id);
    const edge = width * (left ? 0.49 : 0.94);
    const baseline = height * (index === about ? 0.19 : 0.175);
    const alpha = 1 - wave(abs(delta), 0.04, 0.23);
    ctx.save();
    ctx.font = labelFont(max(12, min(15, width * 0.0096)));
    const len = ctx.measureText(tag[1]).width;
    const elbow = edge + (left ? 1 : -1) * (len + 12);
    ctx.textAlign = left ? 'left' : 'right';
    ctx.beginPath();
    trace([
      [edge, baseline],
      [elbow, baseline],
      [x, y],
    ]);
    stroke(ink, 0.95, 0.8 * alpha);
    ctx.globalAlpha = alpha * sceneOpacity;
    ctx.fillStyle = ink;
    ctx.fillText(tag[1], edge, baseline - 9);
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, PI * 2);
    ctx.fillStyle = index >= about ? '#bb2b06' : '#ff7942';
    ctx.fill();
    ctx.restore();
  }
  // Local time starts once a scene comes into focus, not when the page loads.
  let sceneIndex = -1, entered = 0, flight = null;
  function pose(index, distance, t, elapsed) {
    let delta = distance;
    const isIntro = index === 0;
    const pos = index + delta;
    const crossing = pos > about && pos < careerEnd;
    // Keep project labels legible all the way to the next scene.
    if (!crossing && !isIntro) delta *= 0.22;
    const fold = crossing ? wave(abs(delta), 0.29, 0.48) : 0;
    const expansion = isIntro ? wave(delta, 0.025, 0.26) : 0;
    const relative = delta * (isIntro ? 1.94 : 0.71);
    const short = height <= 680;
    const compact = !small && height <= 370;
    const diameter = small
      ? min(
          width * (isIntro ? 0.86 : 0.95),
          height * (isIntro ? (short ? 0.292 : 0.347) : short ? 0.322 : 0.395),
        )
      : min(width * (isIntro ? 0.487 : 0.535), height * (compact ? 0.67 : isIntro ? 0.756 : 0.94));
    const isTruck = models[panels[index].id] === models['heads-up'];
    const isDriver = models[panels[index].id] === models.fellowship;
    const x =
      width * (small ? 0.5 : height <= 370 ? 0.75 : 0.722) -
      (isTruck ? diameter * 0.024 : 0) -
      expansion * width * (small ? 0 : 0.045);
    const y =
      height * (small ? (isIntro ? 0.266 : short ? 0.241 : 0.25) : 0.476) +
      expansion * height * (small ? 0.015 : 0) +
      (isTruck && small && short ? height * 0.018 : 0) -
      (isDriver && small ? height * 0.012 : 0);
    const truckWidth = small ? min(diameter * (short ? 1.26 : 1.06), width * 0.948) : diameter * 0.94;
    const span =
      (isTruck ? truckWidth : diameter) * (1 + expansion * 0.24 + (!isIntro ? 0.11 * abs(delta) : 0));
    const view = { index, delta, pos, t, elapsed, fold, x, y, span, diameter, relative };
    if (isIntro) {
      const project = camera(
        [0, -0.43, 0],
        -0.21 + sin(t * 0.25) * 0.34 + ax * 0.18 + relative,
        -0.28 + 0.17 * cos(t * 0.32) + ay * 0.14 + relative * 0.58,
        -0.25 + 0.09 * sin(t * 0.18) + relative * 0.42,
        7.45,
        span,
        x,
        y,
      );
      return { ...view, project, knot };
    }
    const m = models[panels[index].id];
    const pullback = wave(abs(distance), 0.025, 0.23);
    const state = m.at ? { ...m, ...m.at(elapsed, pullback) } : m;
    const drift = m.drift ?? 1;
    const project = camera(
      state.origin,
      state.yaw + (0.135 * sin(t * 0.33) + ax * 0.13) * drift + relative,
      state.pitch + ((ay * 0.09 + 0.04 * sin(t * 0.21)) * drift + relative * 0.16) * (m.drone ? 0.45 : 1),
      0,
      small && state.mobileSize ? state.mobileSize : state.size,
      span,
      x,
      y,
    );
    if (onAqua()) state.inkPalette = darkInk;
    return { ...view, m, state, project, fly: m.drone ? droneCamera(project, elapsed) : null };
  }
  function renderScene(view, opacity = 1) {
    const { index, delta, pos, t, elapsed, fold, x, y, span, diameter, relative, m, state, project } = view;
    ctx.save();
    let toBand;
    if (fold > 0) {
      const mid = wave(abs(delta), 0.29, 0.49);
      toBand = connector(
        pos,
        fold,
        min(diameter, height * (small ? 0.315 : 0.75)),
        x - (small ? 0 : width * 0.04 * mid),
        y,
      );
    }
    // Only the active model owns the caption, even when a swipe stops halfway.
    sceneOpacity = fold > 0 ? 1 - wave(abs(delta), 0.33, 0.49) : opacity;
    if (view.knot) {
      sculpture(project, t + relative * 4, span, stillFrame ? 0 : elapsed);
    } else {
      let draw = project;
      if (toBand) {
        // Bend each projected point towards its corresponding position on the strip.
        draw = (p) => {
          const [u, v] = project(p);
          const angle = Math.atan2(v - y, u - x);
          const [a, b] = toBand(angle, clamp((Math.hypot(u - x, v - y) * 2) / span) * 2 - 1);
          return [u + (a - u) * fold, v + (b - v) * fold];
        };
      }
      if (m.draw) {
        m.draw(ctx, project, state, { width, height, x, y, small, opacity: sceneOpacity, caption });
      } else if (sceneOpacity > 0) {
        diagram(state, draw, delta, t);
        if (state.vehicle) approach(state, draw, delta, elapsed);
        if (m.drone) aerialLink(state, draw, elapsed, span, delta);
        if (m === models.rail)
          caption(
            state.conflict ? 'Schedule conflict' : 'Schedule adjusted',
            state.conflict ? 'warning' : 'done',
            1 - wave(abs(delta), 0.09, 0.34),
          );
        if (small && inCareer(index) && state.tag) {
          caption(state.tag[1], state.tilt > 0.6 ? 'warning' : 'scan', 1 - wave(abs(delta), 0.05, 0.22));
        }
        annotate(index, state, project, delta);
      }
    }
    sceneOpacity = 1;
    ctx.restore();
  }
  // Store the two camera poses once per crossing. The scroll offset alone
  // sets the interpolation, so reversing a swipe follows the same wires.
  function paint(position) {
    ctx.clearRect(0, 0, width, height);
    ground(position);
    const index = Math.round(position);
    const start = floor(position);
    const fraction = position - start;
    const distance = abs(position - index);
    const t = stillFrame ? 0 : time;
    if (!paused && start < about && distance > 0.26) {
      if (flight?.start !== start) {
        const before = sceneIndex === start ? max(0, t - entered) : 0;
        const after = sceneIndex === start + 1 ? max(0, t - entered) : 0;
        const left = pose(start, 0.26, t, before);
        const right = pose(start + 1, -0.26, t, after);
        flight = { start, left, right, draw: createMorph(left, right, small) };
      }
      const amount = wave(distance, 0.26, 0.36);
      const edge = index === start ? flight.left : flight.right;
      // Keep the live endpoint running during a slow swipe or a pause at its edge.
      if (amount < 1) {
        const elapsed = edge.elapsed + (time - edge.t);
        renderScene(pose(index, position - index, t, elapsed), 1 - amount);
      }
      flight.draw(ctx, (fraction - 0.26) / 0.48, amount, time, onAqua());
      return;
    }
    if (flight || sceneIndex !== index) {
      const previousPose = flight && (index === flight.start ? flight.left : flight.right);
      const age = previousPose?.index === index ? previousPose.elapsed + time - previousPose.t : 0;
      entered = time - (paused ? (models[panels[index].id]?.still ?? 0) : age);
      sceneIndex = index;
      flight = null;
    }
    const elapsed = stillFrame ? (models[panels[index].id]?.still ?? 0) : max(0, t - entered);
    renderScene(pose(index, position - index, t, elapsed));
  }
  function updateControls(index) {
    if (active === index) return;
    if (active === -1) {
      copies.forEach((copy, j) => copy.toggleAttribute('inert', j !== index));
    } else {
      copies[active].setAttribute('inert', '');
      copies[index].removeAttribute('inert');
    }
    active = index;
    const isAbout = index >= about;
    const group = groups[Number(isAbout)];
    const localIndex = index - (isAbout ? about : 0);
    $('#section-name').textContent = group.getAttribute('aria-label');
    $('#number').textContent = String(localIndex + 1).padStart(2, '0');
    $('#total').textContent = String(group.children.length).padStart(2, '0');
    groups.forEach((item) => { item.hidden = item !== group; });
    $('.explore').href = '#' + (panels[index + 1]?.id || 'research');
    const prompt =
      index === 0
        ? 'Explore projects'
        : index === last
          ? 'Research'
          : inCareer(index)
            ? 'Next chapter'
            : index === about
              ? 'Start career journey'
              : index === about - 1
                ? 'About'
                : 'Next project';
    $('.prompt').textContent = prompt;
    $('.explore').setAttribute('aria-label', prompt);
    $('.previous').disabled = index === 0;
    $('.next').setAttribute('aria-label', index === last ? 'Research' : 'Next scene');
    ticks.forEach((el, i) =>
      i === index ? el.setAttribute('aria-current', 'step') : el.removeAttribute('aria-current'),
    );
  }
  let currentPage, endSpace = 0;
  let position = 0, displayed = null;
  // Only the wireframe needs a speed limit. Short flicks can skip several
  // animation frames on a phone. Never alter the native scroll offset.
  function followScroll(target, seconds) {
    if (paused || displayed === null || abs(target - displayed) > 1.15) return target;
    const gap = target - displayed;
    // Catch up after a flick without skipping the entire morph in one frame.
    const step = min(0.16, seconds * max(1.65, abs(gap) * 10));
    return abs(gap) <= step ? target : displayed + Math.sign(gap) * step;
  }
  function onScroll(y) {
    lastY = y;
    let i = 0;
    while (i < last && y >= starts[i + 1]) i++;
    const extra = max(0, (starts[i + 1] ?? research) - starts[i] - height);
    // Native sticky positioning holds the text. No timer or independent spring
    // changes the scene after the finger stops or reverses direction.
    const raw = i + (i === last ? 0 : clamp((y - starts[i] - extra) / height));
    const index = Math.round(raw);
    const next = paused ? index : raw;
    const atFooter = y > pageEnd - innerHeight * 1.38;
    const tone = y >= research - 1 && y < contactTop - 1 ? 'paper' : index >= about ? 'aqua' : 'ink';
    const page = atFooter ? -2 : y > research - height * 0.35 ? 2 : index >= about ? 1 : index ? 0 : -1;
    library.read(y, stillFrame);
    if (document.documentElement.dataset.tone !== tone) document.documentElement.dataset.tone = tone;
    if (page !== currentPage) {
      $('.controls').toggleAttribute('inert', page === 2 || atFooter);
      contact.toggleAttribute('data-active', atFooter);
      nav.forEach((a, j) =>
        j === page ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'),
      );
      currentPage = page;
    }
    updateControls(index);
    const group = groups[Number(index >= about)];
    const offset = index >= about ? about : 0;
    const travel = clamp((next - offset) / (group.children.length - 1)).toFixed(3);
    if (group.style.getPropertyValue('--travel') !== travel) group.style.setProperty('--travel', travel);
    // The last frame scrolls out naturally. Match its full height so the
    // artwork, copy and controls leave together even with enlarged text.
    const space = index === last ? max(0, research - starts[last] - height) : 0;
    if (space !== endSpace) {
      endSpace = space;
      story.style.setProperty('--end-space', space + 'px');
    }
    const shift = index === i && i !== last ? min(extra, y - starts[i]) : 0;
    const transform = shift > 1 ? 'translateY(' + -shift + 'px)' : '';
    if (copies[index].style.transform !== transform) copies[index].style.transform = transform;
    return next;
  }
  function frame(now) {
    raf = 0;
    if (document.hidden || !height) return;
    const changed = dirty;
    const y = changed ? max(0, scrollY) : lastY;
    animate = !paused && !document.body.classList.contains('dialog-open');
    if (animate) {
      // Cap idle animation at 30fps and scroll rendering at display rates up
      // to 60fps. Sticky positioning remains independent of this clock.
      const interval = changed || displayed !== position ? 15 : 31;
      if (now - previous < interval) {
        schedule();
        return;
      }
      time += min(0.06, (now - previous) / 1000);
      ax += (mx - ax) * 0.09;
      ay += (my - ay) * 0.09;
    }
    if (changed) {
      dirty = false;
      position = onScroll(y);
    }
    displayed = followScroll(position, (now - previous) / 1000);
    previous = now;
    if (y < research) paint(displayed);
    const moving = library.paint(y, stillFrame ? 0 : time, animate, stillFrame);
    if ((y < research && animate) || moving) schedule();
  }
  function schedule() {
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function invalidate() {
    dirty = true;
    schedule();
  }
  // Let the browser own smooth scrolling, including interruption by touch.
  function navigate(el) {
    const end = el.getBoundingClientRect().top + scrollY;
    const distance = abs(end - scrollY);
    if (location.hash !== '#' + el.id) history.pushState(null, '', '#' + el.id);
    if (el.classList.contains('panel') || el.matches('#contact,#research')) {
      el.tabIndex = -1;
      el.focus({ preventScroll: true });
    }
    const glide = !paused && distance > 8 && distance <= height * 1.32;
    if (!glide) displayed = null;
    scrollTo({ top: end, behavior: glide ? 'smooth' : 'auto' });
    invalidate();
  }
  function go(index) {
    if (index >= 0) navigate(panels[index] || $('#research'));
  }
  all('a[href^="#"]').forEach((link) =>
    link.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      const target = document.getElementById(link.hash.slice(1));
      if (!target) return;
      e.preventDefault();
      navigate(target);
    }),
  );
  $('.previous').onclick = () => go(active - 1);
  $('.next').onclick = () => go(active + 1);
  const toggles = all('.motion');
  function updatePlayback() {
    const label = paused ? 'Play animations' : 'Pause animations';
    document.documentElement.toggleAttribute('data-playing', !paused);
    for (const button of toggles) {
      button.setAttribute('aria-label', label);
      button.title = label;
      button.toggleAttribute('data-paused', paused);
      button.querySelector('path').setAttribute('d', paused ? 'M6 4L19 12L6 20Z' : 'M8 5v14M16 5v14');
    }
    $('.switch .motion span').textContent = paused ? 'Play' : 'Pause';
  }
  function toggleMotion() {
    paused = !paused;
    if (!paused && stillFrame) {
      stillFrame = false;
      sceneIndex = -1;
      previous = 0;
    }
    try {
      if (!paused && motion.matches) localStorage.setItem(motionKey, 'play-reduced');
      else localStorage.removeItem(motionKey);
    } catch { /* Session only. */ }
    updatePlayback();
    invalidate();
  }
  updatePlayback();
  toggles.forEach((button) => (button.onclick = toggleMotion));
  all('[data-dialog]').forEach((button) => {
    button.onclick = () => {
      const dialog = document.getElementById(button.dataset.dialog);
      dialog.showModal();
      document.body.classList.add('dialog-open');
      dialog.scrollTop = 0;
    };
  });
  all('dialog').forEach((d) => d.addEventListener('close', () => {
    document.body.classList.remove('dialog-open');
    invalidate();
  }));
  addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey || $('dialog[open]') || scrollY > research - height * 0.8) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      go(active + (e.key === 'ArrowRight' ? 1 : -1));
    }
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      mx = (e.clientX / width) * 2 - 1;
      my = (e.clientY / height) * 2 - 1;
    }
  });
  addEventListener('scroll', invalidate, { passive: true });
  function resume() {
    // iOS may suspend an outstanding animation frame while the tab is hidden.
    cancelAnimationFrame(raf);
    raf = 0;
    if (!document.hidden) invalidate();
  }
  document.addEventListener('visibilitychange', resume);
  addEventListener('pageshow', resume);
  canvas.addEventListener('contextrestored', resize);
  motion.addEventListener('change', () => {
    try { localStorage.removeItem(motionKey); } catch { /* Session only. */ }
    stillFrame = paused = motion.matches;
    sceneIndex = -1;
    flight = displayed = null;
    updatePlayback();
    invalidate();
  });
  story.classList.add('ready');
  const observer = new ResizeObserver(resize);
  observer.observe($('main'));
  observer.observe(stage);
  observer.observe($('.library'));
  observer.observe(footer);
  document.fonts.ready.then(resize);
  resize();
  // Older preview links should still take readers to the relevant passage.
  function resolveOldLink() {
    const target = { '#fatigue': '#fellowship', '#beyond': '#research' }[location.hash];
    if (!target) return;
    history.replaceState(history.state, '', target);
    $(target).scrollIntoView({ behavior: 'auto' });
  }
  addEventListener('hashchange', resolveOldLink);
  resolveOldLink();
})();
