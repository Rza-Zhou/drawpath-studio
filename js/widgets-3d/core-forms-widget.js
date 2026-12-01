/**
 * DrawPath Studio · Core Lesson 4 Interactive 3D Forms Widget
 * Covers Cube/Box (Y-corner & back X-ray edges), Tapered Cylinder (C-contour rings),
 * Sphere (equator/prime meridian + aiming pole), and 3-object composition.
 */

import {
  createCamera,
  createBoxMesh,
  projectPolyMesh,
  projectTaperedCylinder,
  projectSphere,
  pointsToSvgPath,
  fmt,
} from '../generators/math-3d.js';
import { clamp, wrapYaw } from './studio-shell.js';

const PRESETS = [
  {
    id: 'box',
    label: '标准方体',
    state: { shape: 'box', yaw: 34, pitch: 22, fov: 42, showXray: true, showGuides: true },
  },
  {
    id: 'cylinder',
    label: '斜面圆柱',
    state: { shape: 'cylinder', yaw: 28, pitch: 24, fov: 42, showXray: true, showGuides: true },
  },
  {
    id: 'sphere',
    label: '经纬球体',
    state: { shape: 'sphere', yaw: 26, pitch: 18, fov: 36, showXray: true, showGuides: true },
  },
  {
    id: 'trio',
    label: '三体同框',
    state: { shape: 'trio', yaw: 26, pitch: 20, fov: 46, showXray: true, showGuides: true },
  },
];

const DEFAULT_STATE = { ...PRESETS[0].state };

function fovToCameraParams(fov, baseScale, isTrio) {
  const t = clamp(Number(fov) || 40, 5, 95) / 100;
  // Low t -> calmer telephoto; high t -> close dramatic perspective
  const dist = (isTrio ? 1050 : 760) - t * (isTrio ? 480 : 350);
  const focal = (dist * 0.92) * baseScale;
  return { focal, dist };
}

function drawGroundEllipse(cam, cxWorld, czWorld, radius, groundY, forTemplate) {
  const pts = [];
  for (let i = 0; i < 40; i += 1) {
    const a = (i / 40) * Math.PI * 2;
    pts.push(
      cam.project({
        x: cxWorld + Math.cos(a) * radius,
        y: groundY,
        z: czWorld + Math.sin(a) * radius,
      })
    );
  }
  return `<path d="${pointsToSvgPath(pts, true)}" fill="#94a3b8" fill-opacity="${forTemplate ? '0.07' : '0.12'}" stroke="#64748b" stroke-opacity="0.35" stroke-width="${forTemplate ? 1.7 : 1.15}" stroke-dasharray="5 4"/>`;
}

function renderSingleBox(cam, xform, dims, { showXray, showGuides, fillOpacity, strokeWidth }) {
  const proj = projectPolyMesh(createBoxMesh(dims.w, dims.h, dims.d), cam, xform);
  const out = [];

  if (showXray) {
    for (const e of proj.hiddenEdges) {
      out.push(
        `<line x1="${fmt(e.a.x)}" y1="${fmt(e.a.y)}" x2="${fmt(e.b.x)}" y2="${fmt(e.b.y)}" stroke="#0284c7" stroke-opacity="0.30" stroke-width="${(strokeWidth * 0.72).toFixed(2)}" stroke-dasharray="5 4" stroke-linecap="round"/>`
      );
    }
  }

  for (const f of proj.visibleFaces) {
    let fill = '#e0f2fe';
    if (f.name === 'top' || f.name === 'bottom') fill = '#f8fafc';
    else if (f.name === 'left' || f.name === 'right') fill = '#7dd3fc';
    else if (f.name === 'back') fill = '#bae6fd';
    out.push(`<path d="${f.pathD}" fill="${fill}" fill-opacity="${fillOpacity}" stroke="none"/>`);
  }

  // Highlight front Y-corner meeting vertex (vertex belonging to 3 visible faces)
  const vertexCounts = new Map();
  for (const f of proj.visibleFaces) {
    for (const idx of f.indices) {
      vertexCounts.set(idx, (vertexCounts.get(idx) || 0) + 1);
    }
  }
  const yVertexIdx = [...vertexCounts.entries()].find(([, c]) => c === 3)?.[0] ?? -1;

  for (const e of proj.visibleEdges) {
    const isY = showGuides && (e.idxA === yVertexIdx || e.idxB === yVertexIdx);
    out.push(
      `<line x1="${fmt(e.a.x)}" y1="${fmt(e.a.y)}" x2="${fmt(e.b.x)}" y2="${fmt(e.b.y)}" stroke="${isY ? '#e11d48' : '#0369a1'}" stroke-width="${isY ? (strokeWidth * 1.28).toFixed(2) : strokeWidth}" stroke-linecap="round"/>`
    );
  }

  if (showGuides && yVertexIdx >= 0) {
    const vp = proj.projVerts[yVertexIdx];
    out.push(
      `<circle cx="${fmt(vp.x)}" cy="${fmt(vp.y)}" r="${(strokeWidth * 2.1).toFixed(1)}" fill="#ffffff" stroke="#e11d48" stroke-width="${strokeWidth}"/>`
    );
  }

  return out.join('');
}

function renderSingleCylinder(cam, xform, { rTop, rBot, height }, { showXray, showGuides, fillOpacity, strokeWidth }) {
  const cyl = projectTaperedCylinder({
    rTop,
    rBot,
    height,
    rings: showGuides ? [0.25, 0.5, 0.75] : [0.5],
    segments: 56,
    xform,
    cam,
  });

  const out = [];
  const [e1, e2] = cyl.sideEdges;
  if (e1 && e2) {
    const bodyD = `M${fmt(e1.a.x)} ${fmt(e1.a.y)} L${fmt(e1.b.x)} ${fmt(e1.b.y)} L${fmt(e2.b.x)} ${fmt(e2.b.y)} L${fmt(e2.a.x)} ${fmt(e2.a.y)} Z`;
    out.push(`<path d="${bodyD}" fill="#bae6fd" fill-opacity="${(fillOpacity * 0.85).toFixed(2)}" stroke="none"/>`);
  }

  if (showXray) {
    if (!cyl.topCapVisible) {
      for (const d of cyl.topHiddenPaths) {
        out.push(`<path d="${d}" fill="none" stroke="#0369a1" stroke-opacity="0.28" stroke-width="${(strokeWidth * 0.7).toFixed(2)}" stroke-dasharray="4 3"/>`);
      }
    }
    if (!cyl.botCapVisible) {
      for (const d of cyl.botHiddenPaths) {
        out.push(`<path d="${d}" fill="none" stroke="#0369a1" stroke-opacity="0.28" stroke-width="${(strokeWidth * 0.7).toFixed(2)}" stroke-dasharray="4 3"/>`);
      }
    }
    for (const d of cyl.midRings.flatMap((r) => r.hiddenPaths)) {
      out.push(`<path d="${d}" fill="none" stroke="#0284c7" stroke-opacity="0.24" stroke-width="${(strokeWidth * 0.65).toFixed(2)}" stroke-dasharray="4 3"/>`);
    }
  }

  if (showGuides) {
    out.push(
      `<line x1="${fmt(cyl.botCenter.x)}" y1="${fmt(cyl.botCenter.y)}" x2="${fmt(cyl.topCenter.x)}" y2="${fmt(cyl.topCenter.y)}" stroke="#e11d48" stroke-opacity="0.72" stroke-width="${(strokeWidth * 0.85).toFixed(2)}" stroke-dasharray="5 3"/>`
    );
  }

  for (const e of cyl.sideEdges) {
    out.push(`<line x1="${fmt(e.a.x)}" y1="${fmt(e.a.y)}" x2="${fmt(e.b.x)}" y2="${fmt(e.b.y)}" stroke="#0369a1" stroke-width="${strokeWidth}" stroke-linecap="round"/>`);
  }

  if (cyl.topCapVisible) {
    out.push(`<path d="${cyl.topFullPath}" fill="#f8fafc" fill-opacity="${fillOpacity}" stroke="#0369a1" stroke-width="${strokeWidth}"/>`);
  } else {
    for (const d of cyl.topVisiblePaths) {
      out.push(`<path d="${d}" fill="none" stroke="#0369a1" stroke-width="${strokeWidth}" stroke-linecap="round"/>`);
    }
  }

  if (cyl.botCapVisible) {
    out.push(`<path d="${cyl.botFullPath}" fill="#f8fafc" fill-opacity="${fillOpacity}" stroke="#0369a1" stroke-width="${strokeWidth}"/>`);
  } else {
    for (const d of cyl.botVisiblePaths) {
      out.push(`<path d="${d}" fill="none" stroke="#0369a1" stroke-width="${strokeWidth}" stroke-linecap="round"/>`);
    }
  }

  for (const d of cyl.midRings.flatMap((r) => r.visiblePaths)) {
    out.push(`<path d="${d}" fill="none" stroke="${showGuides ? '#e11d48' : '#0284c7'}" stroke-opacity="0.85" stroke-width="${(strokeWidth * 0.86).toFixed(2)}" stroke-linecap="round"/>`);
  }

  return out.join('');
}

function renderSingleSphere(cam, xform, radius, { showXray, showGuides, fillOpacity, strokeWidth }) {
  const sph = projectSphere({
    radius,
    xform,
    cam,
    latitudes: showGuides ? [-35, 0, 35] : [0],
    longitudes: showGuides ? [-45, 0, 45] : [0],
    segments: 64,
  });

  const out = [];
  out.push(
    `<circle cx="${fmt(sph.center.x)}" cy="${fmt(sph.center.y)}" r="${fmt(sph.apparentRadius)}" fill="#e0f2fe" fill-opacity="${fillOpacity}" stroke="none"/>`
  );

  if (showXray) {
    for (const curve of [...sph.latCurves, ...sph.lonCurves]) {
      for (const d of curve.hiddenPaths) {
        out.push(`<path d="${d}" fill="none" stroke="#0284c7" stroke-opacity="0.24" stroke-width="${(strokeWidth * 0.65).toFixed(2)}" stroke-dasharray="4 3"/>`);
      }
    }
  }

  for (const curve of sph.latCurves) {
    const isEq = curve === sph.latCurves[Math.floor(sph.latCurves.length / 2)];
    for (const d of curve.visiblePaths) {
      out.push(
        `<path d="${d}" fill="none" stroke="${isEq ? '#0284c7' : '#38bdf8'}" stroke-width="${isEq ? strokeWidth * 0.92 : strokeWidth * 0.7}" stroke-linecap="round"/>`
      );
    }
  }

  for (const curve of sph.lonCurves) {
    const isPrime = curve === sph.lonCurves[Math.floor(sph.lonCurves.length / 2)];
    for (const d of curve.visiblePaths) {
      out.push(
        `<path d="${d}" fill="none" stroke="${isPrime ? '#e11d48' : '#fb7185'}" stroke-width="${isPrime ? strokeWidth * 0.92 : strokeWidth * 0.7}" stroke-linecap="round"/>`
      );
    }
  }

  if (sph.pole.visible && showGuides) {
    out.push(
      `<circle cx="${fmt(sph.pole.x)}" cy="${fmt(sph.pole.y)}" r="${(strokeWidth * 2).toFixed(1)}" fill="#ffffff" stroke="#e11d48" stroke-width="${strokeWidth}"/>`
    );
  }

  out.push(
    `<circle cx="${fmt(sph.center.x)}" cy="${fmt(sph.center.y)}" r="${fmt(sph.apparentRadius)}" fill="none" stroke="#0369a1" stroke-width="${strokeWidth}"/>`
  );

  return out.join('');
}

export function renderCoreFormsSvg(rawState = {}, options = {}) {
  const s = { ...DEFAULT_STATE, ...rawState };
  const forTemplate = Boolean(options.forCanvasTemplate);
  const width = options.width || (forTemplate ? 1200 : 560);
  const height = options.height || (forTemplate ? 900 : 440);

  const shape = s.shape || 'box';
  const isTrio = shape === 'trio';
  const yaw = wrapYaw(Number(s.yaw) || 0);
  const pitch = clamp(Number(s.pitch) || 0, -45, 55);
  const baseScale = (height / 440) * (forTemplate ? 0.95 : 1);
  const { focal, dist } = fovToCameraParams(s.fov, baseScale, isTrio);

  const cam = createCamera({
    cx: width / 2,
    cy: height * 0.51,
    focal,
    dist,
    pitch,
    yaw,
  });

  const fillOpacity = forTemplate ? 0.36 : 0.86;
  const strokeWidth = forTemplate ? 2.4 : 1.85;
  const showXray = s.showXray !== false;
  const showGuides = s.showGuides !== false;

  const queue = [];
  const push = (pos, fn) => queue.push({ depth: cam.project(pos).depth, svg: fn() });

  if (shape === 'box') {
    const groundY = -92;
    const gSvg = drawGroundEllipse(cam, 0, 0, 128, groundY, forTemplate);
    push({ x: 0, y: 0, z: 0 }, () =>
      renderSingleBox(cam, { tx: 0, ty: 0, tz: 0 }, { w: 138, h: 138, d: 138 }, { showXray, showGuides, fillOpacity, strokeWidth })
    );
    return wrapFormSvg(width, height, forTemplate, gSvg, queue);
  }

  if (shape === 'cylinder') {
    const groundY = -96;
    const gSvg = drawGroundEllipse(cam, 0, 0, 112, groundY, forTemplate);
    push({ x: 0, y: 0, z: 0 }, () =>
      renderSingleCylinder(
        cam,
        { tx: 0, ty: 4, tz: 0, rx: 10, rz: -14 },
        { rTop: 58, rBot: 64, height: 164 },
        { showXray, showGuides, fillOpacity, strokeWidth }
      )
    );
    return wrapFormSvg(width, height, forTemplate, gSvg, queue);
  }

  if (shape === 'sphere') {
    const groundY = -98;
    const gSvg = drawGroundEllipse(cam, 0, 0, 108, groundY, forTemplate);
    push({ x: 0, y: 0, z: 0 }, () =>
      renderSingleSphere(cam, { tx: 0, ty: 0, tz: 0 }, 86, { showXray, showGuides, fillOpacity, strokeWidth })
    );
    return wrapFormSvg(width, height, forTemplate, gSvg, queue);
  }

  // Trio composition: Box (left) + Sphere (center-back) + Cylinder (right-front)
  const groundY = -88;
  const gSvg = [
    drawGroundEllipse(cam, -152, 20, 86, groundY, forTemplate),
    drawGroundEllipse(cam, 0, -48, 76, groundY, forTemplate),
    drawGroundEllipse(cam, 148, 28, 74, groundY, forTemplate),
  ].join('');

  push({ x: -152, y: -12, z: 20 }, () =>
    renderSingleBox(cam, { tx: -152, ty: -14, tz: 20, ry: -12 }, { w: 108, h: 128, d: 108 }, { showXray, showGuides, fillOpacity, strokeWidth })
  );
  push({ x: 0, y: -12, z: -48 }, () =>
    renderSingleSphere(cam, { tx: 0, ty: -12, tz: -48 }, 68, { showXray, showGuides, fillOpacity, strokeWidth })
  );
  push({ x: 148, y: -4, z: 28 }, () =>
    renderSingleCylinder(
      cam,
      { tx: 148, ty: -4, tz: 28, rx: 8, rz: -10 },
      { rTop: 46, rBot: 50, height: 146 },
      { showXray, showGuides, fillOpacity, strokeWidth }
    )
  );

  return wrapFormSvg(width, height, forTemplate, gSvg, queue);
}

function wrapFormSvg(width, height, forTemplate, groundSvg, queue) {
  queue.sort((a, b) => b.depth - a.depth);
  const bgRect = forTemplate ? `<rect width="${width}" height="${height}" fill="#ffffff"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" class="block-mannequin-svg" role="img" aria-label="基础几何体3D空间模型">${bgRect}${groundSvg}${queue.map((i) => i.svg).join('')}</svg>`;
}

export const CORE_FORMS_WIDGET_DEF = {
  id: 'core-forms',
  title: '基础几何体 3D 实验室',
  ariaLabel: '3D基础几何体舞台，可拖拽360度旋转',
  helpText: '拖动画面旋转查看 Y 字三棱、背棱透视线与圆柱 C 型绕线；调大「透视」可观察广角近大远小，点「垫入画板当底图」可直接跟画。',
  legend: [
    { dotClass: 'dot-chest', label: '体块面' },
    { dotClass: 'dot-pelvis', label: 'Y字/中轴' },
  ],
  presets: PRESETS,
  defaultPresetId: 'box',
  sliders: [
    { key: 'yaw', label: '水平', min: -180, max: 180, step: 1, unit: '°' },
    { key: 'pitch', label: '俯仰', min: -45, max: 55, step: 1, unit: '°' },
    { key: 'fov', label: '透视', min: 10, max: 90, step: 1, unit: '' },
  ],
  toggles: [
    { key: 'showXray', label: '透视线' },
    { key: 'showGuides', label: '绕线轴' },
  ],
  formatAngleHud: (s) => `水平 ${Math.round(s.yaw)}° · 俯仰 ${Math.round(s.pitch)}°`,
  formatExportLabel: (s, presetLabel) => presetLabel || `3D几何体 (${Math.round(s.yaw)}°/${Math.round(s.pitch)}°)`,
  renderSvg: renderCoreFormsSvg,
};
