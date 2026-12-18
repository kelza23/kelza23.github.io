// Illustrations respond to the reading position. The surfaces are not paper data.
export function createLibrary(invalidate) {
  const { sin, cos, PI, max, min, exp } = Math;
  const clamp = (x) => max(0, min(x, 1));
  const rows = Array.from(document.querySelectorAll('[data-topic]'));
  const topic = document.querySelector('#topic');
  const intro = document.querySelector('.library-intro');
  const footer = document.querySelector('footer');
  const surface = document.querySelector('#surface');
  const ribbon = document.querySelector('#ribbon');
  const pen = surface.getContext('2d'),
    end = ribbon.getContext('2d');
  let rowY = [],
    top,
    bottom,
    mark,
    foot,
    active = -1,
    hover = -1,
    focus = -1,
    target = 0,
    shape = 0;
  let width,
    height,
    fw,
    fh,
    small,
    progress = 0,
    reveal = 0,
    previousReveal = -1,
    topicStart = null,
    ribbonStart = null,
    lastSweep = -1;

  const enter = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) {
        target.classList.add('entered');
        enter.unobserve(target);
      }
    });
  });
  rows.forEach((row, i) => {
    enter.observe(row);
    row.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && hover !== i) {
        hover = i;
        invalidate();
      }
    });
    row.addEventListener('pointerleave', () => {
      hover = -1;
      invalidate();
    });
    row.addEventListener('focusin', () => {
      focus = i;
      invalidate();
    });
    row.addEventListener('focusout', () => {
      focus = -1;
      invalidate();
    });
  });
  function scale(el, ctx) {
    const { width: w, height: h } = el.getBoundingClientRect();
    const ratio = min(2, devicePixelRatio || 1, Math.sqrt(3800000 / (w * h)));
    const pixelWidth = Math.round(w * ratio);
    const pixelHeight = Math.round(h * ratio);
    if (el.width !== pixelWidth) el.width = pixelWidth;
    if (el.height !== pixelHeight) el.height = pixelHeight;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineJoin = 'round';
    return [w, h];
  }
  function measure() {
    [width, height] = scale(surface, pen);
    [fw, fh] = scale(ribbon, end);
    small = getComputedStyle(intro).display === 'flex';
    const offset = (el) => el.getBoundingClientRect().top + scrollY;
    top = offset(document.querySelector('#research'));
    foot = offset(footer);
    bottom = foot + fh;
    rowY = rows.map((el) => offset(el) + el.offsetHeight * 0.42);
    mark = small ? intro.offsetHeight + innerHeight * 0.14 : innerHeight * 0.31;
    previousReveal = -1;
  }
  function read(y, reduced) {
    progress = clamp((y - top) / (foot - top - innerHeight * 0.55));
    reveal = reduced ? 1 : clamp((y + innerHeight - foot) / min(fh, innerHeight));
    if (reveal < 0.35) ribbonStart = null;
    if (y + innerHeight < top) return;
    let nearest = 0;
    rowY.forEach((center, i) => {
      if (Math.abs(center - y - mark) < Math.abs(rowY[nearest] - y - mark)) nearest = i;
    });
    const visible = (i) => i >= 0 && rowY[i] > y && rowY[i] < y + innerHeight;
    const next = visible(focus) ? focus : visible(hover) ? hover : nearest;
    if (active !== next) {
      rows[active]?.classList.remove('current');
      rows[next].classList.add('current');
      if (active === -1 || reduced) shape = next;
      active = target = next;
      topicStart = null;
      topic.textContent = rows[active].dataset.topic;
    }
  }
  function line(ctx, points, colour, weight, opacity) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
    ctx.strokeStyle = colour;
    ctx.globalAlpha = opacity;
    ctx.lineWidth = weight;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function light(ctx, [x, y], r) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, '#ff7b46a1');
    glow.addColorStop(1, '#ff5a1200');
    ctx.fillStyle = glow;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.19, 0, 2 * PI);
    ctx.fillStyle = ctx === pen ? '#bd360c' : '#ff7744';
    ctx.fill();
  }
  // A field of peaks and valleys gradually resolves into sound waves at the talks.
  function drawField(t, turn, pulse) {
    pen.clearRect(0, 0, width, height);
    const theta = -0.48 + turn * 0.87 + 0.09 * sin(t * 0.22);
    const c = cos(theta),
      s = sin(theta);
    const size = min(width * 0.366, height * 0.534);
    const n = small ? 31 : 51;
    const audio = clamp(shape - (rows.length - 3));
    const field = [];
    const phase = t * 0.47 + shape * 1.37;
    const peakX = 0.38 * cos(phase * 0.43);
    const peakZ = 0.49 * sin(phase * 0.52);
    for (let j = 0; j <= n; j++) {
      const z = (2 * j) / n - 1,
        row = [];
      for (let i = 0; i <= n; i++) {
        const x = (2 * i) / n - 1;
        const hill = (a, b, k) => exp(-k * ((x - a) ** 2 + (z - b) ** 2));
        const peaks =
          0.87 * hill(peakX, -0.31, 5.7) +
          0.63 * hill(-0.57, peakZ, 10) -
          0.56 * hill(0.28, 0.39, 8) +
          0.11 * sin(5 * x + phase) * cos(5 * z + phase * 0.3);
        const wave = audio ? 0.54 * cos(x * 11 + phase + z * 2) * exp(-1.85 * (x * x + z * z)) : 0;
        const y = (peaks - 0.12) * (1 - audio) + audio * wave;
        const u = x * c + z * s,
          depth = z * c - x * s;
        row.push([width * 0.5 + size * u, height * 0.54 + size * (0.39 * depth - 0.87 * y)]);
      }
      field.push(row);
    }
    for (let j = 0; j <= n; j++) {
      const hot = (0.5 + 0.5 * cos((2 * PI * j) / n - phase)) ** 8;
      line(pen, field[j], hot > 0.33 ? '#00665c' : '#0d2d41', 0.85 + hot * 0.58, 0.54 + 0.42 * hot);
    }
    for (let j = 0; j <= n; j++)
      line(
        pen,
        field.map((row) => row[j]),
        '#175352',
        0.74,
        j % 5 === 0 ? 0.65 : 0.28,
      );
    // A single wave crosses the surface when a new paper comes into focus.
    if (pulse < 1) {
      const i = Math.round(pulse * n);
      line(pen, field[i], '#bd360c', small ? 1.4 : 2.1, sin(PI * pulse));
      light(pen, field[i][Math.round(n * 0.52)], (small ? 10 : 17) * sin(PI * pulse));
    }
    for (const q of [0, 0.36, 0.65]) {
      const x = Math.round(n * (0.5 + 0.36 * sin(phase * 0.81 + q * 6.28)));
      const z = Math.round(n * (0.5 + 0.35 * cos(phase * 0.63 + q * 6.28)));
      light(pen, field[z][x], small ? 7 : 13);
    }
  }
  // Open contour lines echo the optimisation surface as the contact section enters.
  function drawRibbon(u, sweep) {
    end.clearRect(0, 0, fw, fh);
    const span = small ? fw * 0.88 : fw * 0.55;
    const amp = min(fh * (small ? 0.135 : 0.225), span * 0.34);
    function point(x, v) {
      const a = 5.9 * x + 1.2 * u;
      const twist = cos(4.6 * x + u * 0.6);
      return [
        (small ? 0.5 : 0.77) * fw + span * (x - 0.5),
        fh * (small ? 0.59 : 0.48) + amp * (0.72 * sin(a) + 0.22 * cos(2 * a) + v * 0.82 * twist),
      ];
    }
    for (let j = 0; j <= 52; j++) {
      const pts = Array.from({ length: 122 }, (_, k) => point(k / 121, j / 26 - 1));
      line(
        end,
        pts,
        j % 13 === 0 ? '#60ffdf' : '#82cef1',
        j % 13 === 0 ? 1.24 : 0.8,
        0.32 + 0.61 * Math.abs(j / 26 - 1),
      );
    }
    for (let i = 0; i <= 80; i++) line(end, [point(i / 80, -1), point(i / 80, 1)], '#89d6e1', 0.6, 0.25);
    for (const [x, v] of [
      [0.22, 0.5],
      [0.51, -0.5],
      [0.76, 1],
    ])
      light(end, point(x, v), small ? 9 : 16);
    if (sweep > 0 && sweep < 1) {
      const x = sweep * sweep * (3 - 2 * sweep);
      const trail = Array.from({ length: 20 }, (_, i) => point(max(0, x - 0.16 + (i * 0.16) / 19), 0));
      line(end, trail, '#aefff6', 2.2, sin(PI * sweep));
      light(end, point(x, 0), 22 * sin(PI * sweep));
    }
  }
  function paint(y, t, animate, reduced) {
    if (y + innerHeight < top || y >= bottom) return false;
    // Run once on entry. A settled footer needs no animation frames.
    let moving = false;
    if (y + innerHeight >= foot) {
      if (reveal >= 0.55 && ribbonStart === null) ribbonStart = t;
      const sweep = reduced || ribbonStart === null ? 1 : clamp((t - ribbonStart) / 2.2);
      if (previousReveal !== reveal || lastSweep !== sweep) drawRibbon(reveal, sweep);
      previousReveal = reveal;
      lastSweep = sweep;
      moving = animate && sweep < 1;
    }
    if (y >= foot - 64 || y + innerHeight <= top + 48) return moving;
    if (!animate || Math.abs(target - shape) < 0.003) shape = target;
    else shape += 0.125 * (target - shape);
    if (topicStart === null) topicStart = t;
    drawField(t, reduced ? 0 : progress, reduced ? 1 : clamp((t - topicStart) / 1.25));
    return animate;
  }
  return { measure, read, paint };
}
