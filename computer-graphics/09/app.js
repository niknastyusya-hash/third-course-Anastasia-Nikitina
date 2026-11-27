'use strict';

const MODELS = {
  cube: {
    name: 'Куб 2×2×2',
    vertices: [
      { x: -1, y: -1, z: -1 }, { x:  1, y: -1, z: -1 },
      { x:  1, y:  1, z: -1 }, { x: -1, y:  1, z: -1 },
      { x: -1, y: -1, z:  1 }, { x:  1, y: -1, z:  1 },
      { x:  1, y:  1, z:  1 }, { x: -1, y:  1, z:  1 }
    ],
    edges: [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7]
    ],
    faces: [
      { quad: [0, 3, 2, 1], color: '#8e44ad' },  
      { quad: [4, 5, 6, 7], colorKey: 'colorA' }, 
      { quad: [0, 1, 5, 4], color: '#27ae60' },  
      { quad: [3, 7, 6, 2], colorKey: 'colorB' }, 
      { quad: [0, 4, 7, 3], color: '#f39c12' },  
      { quad: [1, 2, 6, 5], color: '#16a085' }   
    ]
  },
  box: {
    name: 'Параллелепипед 3×1×2',
    vertices: [
      { x: -1.5, y: -0.5, z: -1 }, { x:  1.5, y: -0.5, z: -1 },
      { x:  1.5, y:  0.5, z: -1 }, { x: -1.5, y:  0.5, z: -1 },
      { x: -1.5, y: -0.5, z:  1 }, { x:  1.5, y: -0.5, z:  1 },
      { x:  1.5, y:  0.5, z:  1 }, { x: -1.5, y:  0.5, z:  1 }
    ],
    edges: [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7]
    ],
    faces: [
      { quad: [0, 3, 2, 1], color: '#8e44ad' },
      { quad: [4, 5, 6, 7], colorKey: 'colorA' },
      { quad: [0, 1, 5, 4], color: '#27ae60' },
      { quad: [3, 7, 6, 2], colorKey: 'colorB' },
      { quad: [0, 4, 7, 3], color: '#f39c12' },
      { quad: [1, 2, 6, 5], color: '#16a085' }
    ]
  },
  pyramid: {
    name: 'Пирамида',
    vertices: [
      { x: -1, y: -0.5, z: -1 },
      { x:  1, y: -0.5, z: -1 },
      { x:  1, y: -0.5, z:  1 },
      { x: -1, y: -0.5, z:  1 },
      { x:  0, y:  1,   z:  0 }
    ],
    edges: [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [0, 4], [1, 4], [2, 4], [3, 4]
    ],
    faces: [
      { quad: [0, 1, 2, 3], color: '#27ae60' },  
      { quad: [0, 4, 1],    colorKey: 'colorA' }, 
      { quad: [1, 4, 2],    color: '#f39c12' },   
      { quad: [2, 4, 3],    colorKey: 'colorB' }, 
      { quad: [3, 4, 0],    color: '#8e44ad' }   
    ]
  }
};

function translation3D(tx, ty, tz) {
  return [
    [1, 0, 0, tx],
    [0, 1, 0, ty],
    [0, 0, 1, tz],
    [0, 0, 0, 1]
  ];
}

function scaling3D(sx, sy, sz) {
  return [
    [sx, 0, 0, 0],
    [0, sy, 0, 0],
    [0, 0, sz, 0],
    [0, 0, 0, 1]
  ];
}

function rotationX(degrees) {
  const a = degrees * Math.PI / 180;
  const c = Math.cos(a), s = Math.sin(a);
  return [
    [1, 0, 0, 0],
    [0, c, -s, 0],
    [0, s, c, 0],
    [0, 0, 0, 1]
  ];
}

function rotationY(degrees) {
  const a = degrees * Math.PI / 180;
  const c = Math.cos(a), s = Math.sin(a);
  return [
    [c, 0, s, 0],
    [0, 1, 0, 0],
    [-s, 0, c, 0],
    [0, 0, 0, 1]
  ];
}

function rotationZ(degrees) {
  const a = degrees * Math.PI / 180;
  const c = Math.cos(a), s = Math.sin(a);
  return [
    [c, -s, 0, 0],
    [s, c, 0, 0],
    [0, 0, 1, 0],
    [0, 0, 0, 1]
  ];
}

function multiply4(a, b) {
  const result = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        sum += a[i][k] * b[k][j];
      }
      result[i][j] = sum;
    }
  }
  return result;
}

function transform3D(m, p) {
  const v = [p.x, p.y, p.z, 1];
  const r = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      r[i] += m[i][j] * v[j];
    }
  }
  return { x: r[0], y: r[1], z: r[2], w: r[3] };
}

function projectOrtho(p, width, height, scale) {
  return {
    x: width / 2 + p.x * scale,
    y: height / 2 - p.y * scale
  };
}

function projectPerspective(p, width, height, focal) {
  if (p.z <= 0) return null;
  return {
    x: width / 2 + focal * p.x / p.z,
    y: height / 2 - focal * p.y / p.z
  };
}

function projectPoint(p) {
  if (state.projection === 'ortho') {
    return projectOrtho(p, canvas.width, canvas.height, state.orthoScale);
  }
  return projectPerspective(p, canvas.width, canvas.height, state.focal);
}

const NEAR = 0.1;

function clipEdgeNear(a, b, near = NEAR) {
  const inA = a.z >= near;
  const inB = b.z >= near;
  if (!inA && !inB) return null;
  if (inA && inB) return [a, b];

  const t = (near - a.z) / (b.z - a.z);
  const cut = {
    x: a.x + t * (b.x - a.x),
    y: a.y + t * (b.y - a.y),
    z: near
  };
  return inA ? [a, cut] : [cut, b];
}

function edge(a, b, p) {
  return (b.x - a.x) * (p.y - a.y) -
         (b.y - a.y) * (p.x - a.x);
}

function barycentric(a, b, c, p) {
  const area = edge(a, b, c);
  if (Math.abs(area) < 1e-12) return null;

  const wa = edge(b, c, p) / area;
  const wb = edge(c, a, p) / area;
  const wc = edge(a, b, p) / area;

  return { wa, wb, wc };
}

function depthAt(weights, a, b, c, perspective) {
  const { wa, wb, wc } = weights;

  if (!perspective) {
    return wa * a.z + wb * b.z + wc * c.z;
  }

  const invZ = wa / a.z + wb / b.z + wc / c.z;
  return 1 / invZ;
}

function putPixel(pixels, width, x, y, color) {
  if (x < 0 || x >= width) return;
  const offset = 4 * (y * width + x);
  pixels[offset]     = color[0];
  pixels[offset + 1] = color[1];
  pixels[offset + 2] = color[2];
  pixels[offset + 3] = 255;
}

function rasterTriangle(a, b, c, color, image, depth, perspective) {
  const width = image.width;
  const height = image.height;

  const left = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)));
  const right = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
  const top = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)));
  const bottom = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y, c.y)));

  if (left > right || top > bottom) return;

  const eps = 1e-9;

  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const weights = barycentric(a, b, c, { x: x + 0.5, y: y + 0.5 });
      if (!weights) return;

      if (weights.wa < -eps || weights.wb < -eps || weights.wc < -eps) {
        continue;
      }

      const z = depthAt(weights, a, b, c, perspective);
      if (!Number.isFinite(z) || z <= 0) continue;

      stats.pixelsTested++;

      const index = y * width + x;
      if (z < depth[index]) {
        depth[index] = z;
        putPixel(image.data, width, x, y, color);
        stats.pixelsAccepted++;
      }
    }
  }
}

function cutNear(a, b, near) {
  const t = (near - a.z) / (b.z - a.z);
  return {
    x: a.x + t * (b.x - a.x),
    y: a.y + t * (b.y - a.y),
    z: near
  };
}

function clipPolygonNear(vertices, near) {
  const output = [];

  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    const insideA = a.z >= near;
    const insideB = b.z >= near;

    if (insideA && insideB) {
      output.push(b);
    } else if (insideA && !insideB) {
      output.push(cutNear(a, b, near));
    } else if (!insideA && insideB) {
      output.push(cutNear(a, b, near), b);
    }
  }

  return output;
}

function triangulateFan(points) {
  const result = [];
  for (let i = 1; i + 1 < points.length; i++) {
    result.push([points[0], points[i], points[i + 1]]);
  }
  return result;
}

function cross(u, v) {
  return {
    x: u.y * v.z - u.z * v.y,
    y: u.z * v.x - u.x * v.z,
    z: u.x * v.y - u.y * v.x
  };
}

function normal(a, b, c) {
  const u = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const v = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
  return cross(u, v);
}

function dot(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function frontFacing(a, b, c) {
  const n = normal(a, b, c);
  return dot(n, { x: -a.x, y: -a.y, z: -a.z }) > 1e-10;
}

function shadeColor(hex, brightness) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const k = 0.45 + 0.55 * Math.max(0, brightness);
  return [
    Math.min(255, Math.round(r * k)),
    Math.min(255, Math.round(g * k)),
    Math.min(255, Math.round(b * k))
  ];
}

const LIGHT = (() => {
  const l = { x: 0.4, y: 0.6, z: -1 };
  const len = Math.sqrt(dot(l, l));
  return { x: l.x / len, y: l.y / len, z: l.z / len };
})();

const state = {
  model: 'cube',
  angleX: 0,
  angleY: 0,
  angleZ: 0,
  scale: 1,
  distance: 5,
  projection: 'persp',
  focal: 300,
  orthoScale: 120,
  renderMode: 'fill',   
  culling: true,
  colorA: '#e74c3c',
  colorB: '#3498db',
  testMode: false,
  testOrder: 0,        
  selectedVertex: 0,
  playing: true
};

const DEFAULTS = JSON.parse(JSON.stringify(state));

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

const stats = {
  trianglesAfterClip: 0,
  pixelsTested: 0,
  pixelsAccepted: 0
};

function buildModelMatrix() {
  const S = scaling3D(state.scale, state.scale, state.scale);
  const RX = rotationX(state.angleX);
  const RY = rotationY(state.angleY);
  const RZ = rotationZ(state.angleZ);
  const T = translation3D(0, 0, state.distance);

  let m = multiply4(RX, S);
  m = multiply4(RY, m);
  m = multiply4(RZ, m);
  return multiply4(T, m);
}

function faceColor(face, camTri) {
  const hex = face.colorKey ? state[face.colorKey] : face.color;
  let k = 1;
  if (camTri) {
    const n = normal(camTri[0], camTri[1], camTri[2]);
    const len = Math.sqrt(dot(n, n));
    k = len > 1e-12 ? dot(n, LIGHT) / len : 1;
  }
  return shadeColor(hex, k);
}

function renderFilled(points3D, image, depth) {
  const model = MODELS[state.model];
  const perspective = state.projection === 'persp';

  for (const face of model.faces) {
    const idx = face.quad;
    const poly = idx.map(i => points3D[i]);
    const triForColor = poly.length >= 3 ? [poly[0], poly[1], poly[2]] : null;

    if (state.culling && !frontFacing(poly[0], poly[1], poly[2])) continue;

    const clipped = clipPolygonNear(poly, NEAR);
    if (clipped.length < 3) continue;

    for (const tri of triangulateFan(clipped)) {
      const pa = projectPoint(tri[0]);
      const pb = projectPoint(tri[1]);
      const pc = projectPoint(tri[2]);
      if (!pa || !pb || !pc) continue;

      rasterTriangle(
        { x: pa.x, y: pa.y, z: tri[0].z },
        { x: pb.x, y: pb.y, z: tri[1].z },
        { x: pc.x, y: pc.y, z: tri[2].z },
        faceColor(face, triForColor),
        image,
        depth,
        perspective
      );

      stats.trianglesAfterClip++;
    }
  }
}

const TEST_RED = [
  { x: -1.0, y: -0.6, z: 3 },
  { x:  1.0, y: -0.6, z: 3 },
  { x: -1.0, y:  1.2, z: 3 }
];
const TEST_BLUE = [
  { x: -1.2, y: -0.9, z: 6 },
  { x:  1.2, y: -0.4, z: 6 },
  { x:  0.0, y:  1.2, z: 6 }
];

function renderOverlapTest(image, depth) {
  const perspective = state.projection === 'persp';
  const first  = state.testOrder === 0 ? TEST_RED  : TEST_BLUE;
  const second = state.testOrder === 0 ? TEST_BLUE : TEST_RED;
  const firstColor  = state.testOrder === 0 ? [226, 59, 59] : [59, 107, 226];
  const secondColor = state.testOrder === 0 ? [59, 107, 226] : [226, 59, 59];

  for (const [tri, color] of [[first, firstColor], [second, secondColor]]) {
    const clipped = clipPolygonNear(tri, NEAR);
    if (clipped.length < 3) continue;

    for (const t of triangulateFan(clipped)) {
      const pa = projectPoint(t[0]);
      const pb = projectPoint(t[1]);
      const pc = projectPoint(t[2]);
      if (!pa || !pb || !pc) continue;

      rasterTriangle(
        { x: pa.x, y: pa.y, z: t[0].z },
        { x: pb.x, y: pb.y, z: t[1].z },
        { x: pc.x, y: pc.y, z: t[2].z },
        color, image, depth, perspective
      );
      stats.trianglesAfterClip++;
    }
  }
}

function drawSegment3D(a, b, color, lineWidth = 1.5) {
  const clipped = clipEdgeNear(a, b, NEAR);
  if (!clipped) return;

  const [c1, c2] = clipped;
  const p1 = projectPoint(c1);
  const p2 = projectPoint(c2);
  if (!p1 || !p2) return;

  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.stroke();
}

function renderWireframe(points3D) {
  const model = MODELS[state.model];

  for (const [i, j] of model.edges) {
    drawSegment3D(points3D[i], points3D[j], '#1b1b2f', 2);
  }

  for (const p of points3D) {
    if (p.z < NEAR) continue;
    const s = projectPoint(p);
    if (!s) continue;
    ctx.fillStyle = '#e83e8c';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function fillBackground(data, w, h) {
  for (let i = 0; i < w * h; i++) {
    const o = 4 * i;
    data[o] = 246; data[o + 1] = 246; data[o + 2] = 248; data[o + 3] = 255;
  }
}

function drawAxes() {
  const L = 2, d = state.distance;
  drawSegment3D({ x: -L, y: 0, z: d }, { x: L, y: 0, z: d }, '#d9534f', 1);
  drawSegment3D({ x: 0, y: -L, z: d }, { x: 0, y: L, z: d }, '#5cb85c', 1);
  drawSegment3D({ x: 0, y: 0, z: Math.max(d - L, NEAR) }, { x: 0, y: 0, z: d + L }, '#428bca', 1);
}

function drawScene() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  stats.trianglesAfterClip = 0;
  stats.pixelsTested = 0;
  stats.pixelsAccepted = 0;

  const M = buildModelMatrix();
  const model = MODELS[state.model];
  const points3D = model.vertices.map(v => transform3D(M, v));

  if (state.renderMode === 'fill' || state.testMode) {
    const image = ctx.createImageData(canvas.width, canvas.height);
    fillBackground(image.data, canvas.width, canvas.height);
    const depth = new Float64Array(canvas.width * canvas.height).fill(Infinity);

    if (state.testMode) {
      renderOverlapTest(image, depth);
    } else {
      renderFilled(points3D, image, depth);
    }

    ctx.putImageData(image, 0, 0);

    if (!state.testMode) {
      drawAxes(); 
    }
  } else {
    drawAxes();
    renderWireframe(points3D);
  }

  updateInfo(M, points3D);
  updateDiagnostics();
}

function fmt(n, digits = 2) {
  return Number(n.toFixed(digits));
}

function updateDiagnostics() {
  document.getElementById('diag').textContent =
    `Треугольников после отсечения: ${stats.trianglesAfterClip}\n` +
    `Пикселей проверено глубиной: ${stats.pixelsTested}\n` +
    `Пикселей закрашено (Z-буфер): ${stats.pixelsAccepted}`;
}

function matrixToString(m) {
  return m.map(row => row.map(v => fmt(v, 3).toFixed(3).padStart(8)).join(' ')).join('\n');
}

function updateInfo(M, points3D) {
  const model = MODELS[state.model];
  const idx = Math.min(state.selectedVertex, model.vertices.length - 1);
  const local = model.vertices[idx];
  const world = points3D[idx];

  let screenText;
  if (world.z < NEAR) {
    screenText = 'невидима (за ближней плоскостью)';
  } else {
    const s = projectPoint(world);
    screenText = s
      ? `x = ${fmt(s.x, 1)}, y = ${fmt(s.y, 1)}`
      : 'невидима';
  }

  document.getElementById('info').textContent =
    `Локальные:  (${fmt(local.x)}, ${fmt(local.y)}, ${fmt(local.z)})\n` +
    `После матрицы: (${fmt(world.x)}, ${fmt(world.y)}, ${fmt(world.z)})\n` +
    `Экранные:  ${screenText}`;

  document.getElementById('matrix').textContent = matrixToString(M);
}

function rebuildVertexSelect() {
  const sel = document.getElementById('vertexSelect');
  const n = MODELS[state.model].vertices.length;
  sel.innerHTML = '';
  for (let i = 0; i < n; i++) {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = `Вершина ${i}`;
    sel.appendChild(opt);
  }
  sel.value = Math.min(state.selectedVertex, n - 1);
}

function bindSlider(id, key, outId, fmtFn) {
  const input = document.getElementById(id);
  const out = document.getElementById(outId);
  const show = () => { out.textContent = fmtFn(state[key]); };
  input.addEventListener('input', () => {
    state[key] = parseFloat(input.value);
    show();
  });
  input._sync = () => { input.value = state[key]; show(); };
  input._sync();
  return input;
}

const sliderX = bindSlider('angleX', 'angleX', 'angleXOut', v => `${fmt(v, 0)}°`);
const sliderY = bindSlider('angleY', 'angleY', 'angleYOut', v => `${fmt(v, 0)}°`);
const sliderZ = bindSlider('angleZ', 'angleZ', 'angleZOut', v => `${fmt(v, 0)}°`);
bindSlider('scale', 'scale', 'scaleOut', v => fmt(v, 2));
bindSlider('dist', 'distance', 'distOut', v => fmt(v, 1));
bindSlider('focal', 'focal', 'focalOut', v => fmt(v, 0));

function syncAngleSliders() {
  const norm = a => {
    let r = a % 360;
    if (r > 180) r -= 360;
    if (r < -180) r += 360;
    return r;
  };
  sliderX.value = norm(state.angleX);
  sliderY.value = norm(state.angleY);
  sliderZ.value = norm(state.angleZ);
  document.getElementById('angleXOut').textContent = `${fmt(state.angleX, 0)}°`;
  document.getElementById('angleYOut').textContent = `${fmt(state.angleY, 0)}°`;
  document.getElementById('angleZOut').textContent = `${fmt(state.angleZ, 0)}°`;
}

document.getElementById('modelSelect').addEventListener('change', e => {
  state.model = e.target.value;
  state.selectedVertex = 0;
  rebuildVertexSelect();
});

document.querySelectorAll('input[name="renderMode"]').forEach(radio => {
  radio.addEventListener('change', e => { state.renderMode = e.target.value; });
});

document.querySelectorAll('input[name="projection"]').forEach(radio => {
  radio.addEventListener('change', e => {
    state.projection = e.target.value;
    document.getElementById('focal').disabled = (state.projection === 'ortho');
  });
});

document.getElementById('cullingCheck').addEventListener('change', e => {
  state.culling = e.target.checked;
});

document.getElementById('colorA').addEventListener('input', e => {
  state.colorA = e.target.value;
});

document.getElementById('colorB').addEventListener('input', e => {
  state.colorB = e.target.value;
});

document.getElementById('testCheck').addEventListener('change', e => {
  state.testMode = e.target.checked;
});

document.getElementById('swapOrderBtn').addEventListener('click', () => {
  state.testOrder = 1 - state.testOrder;
});

document.getElementById('vertexSelect').addEventListener('change', e => {
  state.selectedVertex = parseInt(e.target.value, 10);
});

const playBtn = document.getElementById('playBtn');
playBtn.addEventListener('click', () => {
  state.playing = !state.playing;
  playBtn.textContent = state.playing ? '⏸ Пауза' : '▶ Пуск';
});

document.getElementById('resetBtn').addEventListener('click', () => {
  Object.assign(state, JSON.parse(JSON.stringify(DEFAULTS)));
  document.getElementById('modelSelect').value = state.model;
  document.getElementById('cullingCheck').checked = state.culling;
  document.getElementById('colorA').value = state.colorA;
  document.getElementById('colorB').value = state.colorB;
  document.getElementById('testCheck').checked = state.testMode;
  document.getElementById('focal').disabled = (state.projection === 'ortho');
  document.querySelectorAll('input[name="renderMode"]').forEach(r => {
    r.checked = (r.value === state.renderMode);
  });
  document.querySelectorAll('input[name="projection"]').forEach(r => {
    r.checked = (r.value === state.projection);
  });
  document.querySelectorAll('.panel input[type="range"]').forEach(s => {
    if (s._sync) s._sync();
  });
  rebuildVertexSelect();
});

const ROTATION_SPEED = 30;

let lastTime = null;

function frame(timestamp) {
  if (lastTime !== null) {
    const dt = Math.min((timestamp - lastTime) / 1000, 0.1);
    if (state.playing) {
      state.angleY += ROTATION_SPEED * dt;
      syncAngleSliders();
    }
  }
  lastTime = timestamp;
  drawScene();
  requestAnimationFrame(frame);
}

rebuildVertexSelect();
document.getElementById('focal').disabled = (state.projection === 'ortho');
requestAnimationFrame(frame);
