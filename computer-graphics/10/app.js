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
      { quad: [0, 3, 2, 1], color: '#8e44ad', name: 'задняя' },
      { quad: [4, 5, 6, 7], colorKey: 'colorA', name: 'передняя' },
      { quad: [0, 1, 5, 4], color: '#27ae60', name: 'нижняя' },
      { quad: [3, 7, 6, 2], colorKey: 'colorB', name: 'верхняя' },
      { quad: [0, 4, 7, 3], color: '#f39c12', name: 'левая' },
      { quad: [1, 2, 6, 5], color: '#16a085', name: 'правая' }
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
      { quad: [0, 3, 2, 1], color: '#8e44ad', name: 'задняя' },
      { quad: [4, 5, 6, 7], colorKey: 'colorA', name: 'передняя' },
      { quad: [0, 1, 5, 4], color: '#27ae60', name: 'нижняя' },
      { quad: [3, 7, 6, 2], colorKey: 'colorB', name: 'верхняя' },
      { quad: [0, 4, 7, 3], color: '#f39c12', name: 'левая' },
      { quad: [1, 2, 6, 5], color: '#16a085', name: 'правая' }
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
      { quad: [0, 1, 2, 3], color: '#27ae60', name: 'основание' },
      { quad: [0, 4, 1],    colorKey: 'colorA', name: 'боковая (z<0)' },
      { quad: [1, 4, 2],    color: '#f39c12', name: 'боковая (x>0)' },
      { quad: [2, 4, 3],    colorKey: 'colorB', name: 'боковая (z>0)' },
      { quad: [3, 4, 0],    color: '#8e44ad', name: 'боковая (x<0)' }
    ]
  }
};

function sub(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function dot(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function cross(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x
  };
}

function normalize(v) {
  const d = Math.hypot(v.x, v.y, v.z);
  return d < 1e-12 ? null : { x: v.x / d, y: v.y / d, z: v.z / d };
}

function faceNormal(a, b, c) {
  return normalize(cross(sub(b, a), sub(c, a)));
}

function averagedNormals(vertices, triangles) {
  const sums = vertices.map(() => ({ x: 0, y: 0, z: 0 }));
  for (const [ia, ib, ic] of triangles) {
    const n = cross(sub(vertices[ib], vertices[ia]),
                    sub(vertices[ic], vertices[ia]));
    for (const id of [ia, ib, ic]) {
      sums[id].x += n.x;
      sums[id].y += n.y;
      sums[id].z += n.z;
    }
  }
  return sums.map(normalize);
}

function lambert(n, l, ambient = 0.15, strength = 0.85) {
  const nn = normalize(n), ll = normalize(l);
  if (!nn || !ll) return ambient;
  return Math.max(0, Math.min(1, ambient + strength * Math.max(0, dot(nn, ll))));
}

function shadeColor(rgb, intensity) {
  return rgb.map(v => Math.round(Math.max(0, Math.min(255, v * intensity))));
}

function parseHex(hex) {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16)
  ];
}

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

function intensityAt(w, a, b, c, perspective) {
  if (!perspective) {
    return w.wa * a.intensity + w.wb * b.intensity + w.wc * c.intensity;
  }

  const den = w.wa / a.z + w.wb / b.z + w.wc / c.z;
  if (den <= 0) return null;

  return (w.wa * a.intensity / a.z +
          w.wb * b.intensity / b.z +
          w.wc * c.intensity / c.z) / den;
}

function putPixel(pixels, width, x, y, color) {
  if (x < 0 || x >= width) return;
  const offset = 4 * (y * width + x);
  pixels[offset]     = color[0];
  pixels[offset + 1] = color[1];
  pixels[offset + 2] = color[2];
  pixels[offset + 3] = 255;
}

function rasterTriangle(a, b, c, baseColor, image, depth, perspective, shading) {
  const width = image.width;
  const height = image.height;

  const left = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)));
  const right = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
  const top = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)));
  const bottom = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y, c.y)));

  if (left > right || top > bottom) return;

  const flatColor = shading === 'flat'
    ? shadeColor(baseColor, a.intensity)
    : null;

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
        let color;
        if (shading === 'gouraud') {
          const brightness = intensityAt(weights, a, b, c, perspective);
          if (brightness === null) continue;
          color = shadeColor(baseColor, brightness);
        } else {
          color = flatColor;
        }

        depth[index] = z;
        putPixel(image.data, width, x, y, color);
        stats.pixelsAccepted++;
      }
    }
  }
}

function cutNearWithIntensity(a, b, near) {
  const t = (near - a.z) / (b.z - a.z);
  return {
    x: a.x + t * (b.x - a.x),
    y: a.y + t * (b.y - a.y),
    z: near,
    intensity: a.intensity + t * (b.intensity - a.intensity)
  };
}

function clipPolygonNearAttr(vertices, near) {
  const output = [];

  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    const insideA = a.z >= near;
    const insideB = b.z >= near;

    if (insideA && insideB) {
      output.push(b);
    } else if (insideA && !insideB) {
      output.push(cutNearWithIntensity(a, b, near));
    } else if (!insideA && insideB) {
      output.push(cutNearWithIntensity(a, b, near), b);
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

function frontFacing(a, b, c) {
  const n = normalRaw(a, b, c);
  return dot(n, { x: -a.x, y: -a.y, z: -a.z }) > 1e-10;
}

function normalRaw(a, b, c) {
  const u = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const v = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
  return cross(u, v);
}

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
  shading: 'flat',       
  smoothNormals: false,   
  ambient: 0.15,
  strength: 0.85,
  lightX: 0,
  lightY: 0,
  lightZ: -1,            
  testMode: false,
  testOrder: 0,
  selectedVertex: 0,
  selectedFace: 0,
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

function getLightDir() {
  const l = normalize({ x: state.lightX, y: state.lightY, z: state.lightZ });
  return l ?? { x: 0, y: 0, z: -1 };
}

function faceBaseColor(face) {
  return face.colorKey ? parseHex(state[face.colorKey]) : parseHex(face.color);
}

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

let faceDiag = null;

function renderFilled(points3D, image, depth) {
  const model = MODELS[state.model];
  const perspective = state.projection === 'persp';
  const L = getLightDir();

  const camTris = [];
  for (const face of model.faces) {
    const q = face.quad;
    if (q.length === 3) {
      camTris.push([q[0], q[1], q[2]]);
    } else {
      camTris.push([q[0], q[1], q[2]]);
      camTris.push([q[0], q[2], q[3]]);
    }
  }

  const smoothNormals = (state.shading === 'gouraud' && state.smoothNormals)
    ? averagedNormals(points3D, camTris)
    : null;

  model.faces.forEach((face, faceIndex) => {
    const poly = face.quad.map(i => points3D[i]);
    const n = faceNormal(poly[0], poly[1], poly[2]);
    if (!n) return; 

    if (state.culling && !frontFacing(poly[0], poly[1], poly[2])) {
      if (faceIndex === state.selectedFace) {
        faceDiag = { skipped: 'обратная грань (culling)' };
      }
      return;
    }

    let intensities;
    if (smoothNormals) {
      intensities = face.quad.map(i => {
        const vn = smoothNormals[i];
        return vn
          ? lambert(vn, L, state.ambient, state.strength)
          : lambert(n, L, state.ambient, state.strength);
      });
    } else {
      const I = lambert(n, L, state.ambient, state.strength);
      intensities = poly.map(() => I);
    }

    const attrPoly = poly.map((p, k) => ({
      x: p.x, y: p.y, z: p.z, intensity: intensities[k]
    }));

    const clipped = clipPolygonNearAttr(attrPoly, NEAR);
    if (clipped.length < 3) {
      if (faceIndex === state.selectedFace) {
        faceDiag = { skipped: 'невидима (за ближней плоскостью)' };
      }
      return;
    }

    const baseColor = faceBaseColor(face);

    if (faceIndex === state.selectedFace) {
      faceDiag = {
        n, l: L,
        nl: dot(n, L),
        diffuse: Math.max(0, dot(n, L)),
        intensity: intensities[0],
        base: baseColor,
        rgb: shadeColor(baseColor, intensities[0]),
        gouraudSmooth: Boolean(smoothNormals)
      };
    }

    for (const tri of triangulateFan(clipped)) {
      const pa = projectPoint(tri[0]);
      const pb = projectPoint(tri[1]);
      const pc = projectPoint(tri[2]);
      if (!pa || !pb || !pc) continue;

      rasterTriangle(
        { x: pa.x, y: pa.y, z: tri[0].z, intensity: tri[0].intensity },
        { x: pb.x, y: pb.y, z: tri[1].z, intensity: tri[1].intensity },
        { x: pc.x, y: pc.y, z: tri[2].z, intensity: tri[2].intensity },
        baseColor, image, depth, perspective, state.shading
      );

      stats.trianglesAfterClip++;
    }
  });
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
    const attr = tri.map(p => ({ x: p.x, y: p.y, z: p.z, intensity: 1 }));
    const clipped = clipPolygonNearAttr(attr, NEAR);
    if (clipped.length < 3) continue;

    for (const t of triangulateFan(clipped)) {
      const pa = projectPoint(t[0]);
      const pb = projectPoint(t[1]);
      const pc = projectPoint(t[2]);
      if (!pa || !pb || !pc) continue;

      rasterTriangle(
        { x: pa.x, y: pa.y, z: t[0].z, intensity: t[0].intensity },
        { x: pb.x, y: pb.y, z: t[1].z, intensity: t[1].intensity },
        { x: pc.x, y: pc.y, z: t[2].z, intensity: t[2].intensity },
        color, image, depth, perspective, 'flat'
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
  faceDiag = null;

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
  updateLightInfo();
}

function fmt(n, digits = 2) {
  return Number(n.toFixed(digits));
}

function vecStr(v) {
  return `(${fmt(v.x, 3)}, ${fmt(v.y, 3)}, ${fmt(v.z, 3)})`;
}

function updateDiagnostics() {
  document.getElementById('diag').textContent =
    `Треугольников после отсечения: ${stats.trianglesAfterClip}\n` +
    `Пикселей проверено глубиной: ${stats.pixelsTested}\n` +
    `Пикселей закрашено (Z-буфер): ${stats.pixelsAccepted}`;
}

function updateLightInfo() {
  const model = MODELS[state.model];
  const idx = Math.min(state.selectedFace, model.faces.length - 1);
  const face = model.faces[idx];
  const el = document.getElementById('lightInfo');

  if (!faceDiag) {
    el.textContent = 'Грань не отрисовывалась в этом кадре';
    return;
  }

  if (faceDiag.skipped) {
    el.textContent = `Грань ${idx} (${face.name}): ${faceDiag.skipped}`;
    return;
  }

  const lMode = faceDiag.gouraudSmooth
    ? 'Gouraud, сглаженные нормали (интенсивность интерполируется)'
    : (state.shading === 'gouraud' ? 'Gouraud, жёсткие нормали' : 'Flat');

  el.textContent =
    `Грань ${idx} (${face.name}), режим: ${lMode}\n` +
    `N = ${vecStr(faceDiag.n)}\n` +
    `L = ${vecStr(faceDiag.l)}\n` +
    `N·L = ${fmt(faceDiag.nl, 4)}\n` +
    `Диффузная часть: max(0, N·L) = ${fmt(Math.max(0, faceDiag.diffuse), 4)}\n` +
    `Интенсивность: ambient + strength·diffuse = ${fmt(faceDiag.intensity, 4)}\n` +
    `Базовый RGB: [${faceDiag.base.join(', ')}]\n` +
    `Итоговый RGB: [${faceDiag.rgb.join(', ')}]`;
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

function rebuildFaceSelect() {
  const sel = document.getElementById('faceSelect');
  const faces = MODELS[state.model].faces;
  sel.innerHTML = '';
  faces.forEach((f, i) => {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = `Грань ${i} (${f.name})`;
    sel.appendChild(opt);
  });
  sel.value = Math.min(state.selectedFace, faces.length - 1);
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
bindSlider('ambient', 'ambient', 'ambientOut', v => fmt(v, 2));
bindSlider('strength', 'strength', 'strengthOut', v => fmt(v, 2));
bindSlider('lightX', 'lightX', 'lightXOut', v => fmt(v, 2));
bindSlider('lightY', 'lightY', 'lightYOut', v => fmt(v, 2));
bindSlider('lightZ', 'lightZ', 'lightZOut', v => fmt(v, 2));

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
  state.selectedFace = 0;
  rebuildVertexSelect();
  rebuildFaceSelect();
});

document.querySelectorAll('input[name="renderMode"]').forEach(radio => {
  radio.addEventListener('change', e => { state.renderMode = e.target.value; });
});

document.querySelectorAll('input[name="shading"]').forEach(radio => {
  radio.addEventListener('change', e => { state.shading = e.target.value; });
});

document.getElementById('smoothCheck').addEventListener('change', e => {
  state.smoothNormals = e.target.checked;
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

document.getElementById('faceSelect').addEventListener('change', e => {
  state.selectedFace = parseInt(e.target.value, 10);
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
  document.getElementById('smoothCheck').checked = state.smoothNormals;
  document.getElementById('focal').disabled = (state.projection === 'ortho');
  document.querySelectorAll('input[name="renderMode"]').forEach(r => {
    r.checked = (r.value === state.renderMode);
  });
  document.querySelectorAll('input[name="shading"]').forEach(r => {
    r.checked = (r.value === state.shading);
  });
  document.querySelectorAll('input[name="projection"]').forEach(r => {
    r.checked = (r.value === state.projection);
  });
  document.querySelectorAll('.panel input[type="range"]').forEach(s => {
    if (s._sync) s._sync();
  });
  rebuildVertexSelect();
  rebuildFaceSelect();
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
rebuildFaceSelect();
document.getElementById('focal').disabled = (state.projection === 'ortho');
requestAnimationFrame(frame);
