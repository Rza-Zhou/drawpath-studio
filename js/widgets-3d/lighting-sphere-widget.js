/**
 * DrawPath Studio · Core Lesson 7 Interactive Analytical Lighting & 2-Value Shadow Widget
 * Computes analytical sphere terminator + ground cast shadow convex hull + lit/shadow box faces via math-3d.js.
 */

import {
  createCamera,
  createBoxMesh,
  projectPolyMesh,
  projectSphere,
  projectGroundShadowFromPoints,
  degToRad,
  norm3,
  dot3,
  fmt,
} from '../generators/math-3d.js';
import { clamp, wrapYaw } from './studio-shell.js';

const PRESETS = [
  {
    id: 'classic45',
    label: '45° 侧光球',
    state: { scene: 'sphere', lightAz: -48, lightEl: 42, yaw: 10, pitch: 18, twoTone: true, showTerm: true },
  },
  {
    id: 'topLight',
    label: '顶光下压',
    state: { scene: 'sphere', lightAz: -18, lightEl: 74, yaw: 10, pitch: 18, twoTone: true, showTerm: true },
  },
  {
    id: 'rimBack',
    label: '逆光剪影',
    state: { scene: 'sphere', lightAz: -140, lightEl: 34, yaw: 10, pitch: 18, twoTone: true, showTerm: true },
  },
  {
    id: 'stillLife',
    label: '球+方体静物',
    state: { scene: 'pair', lightAz: -52, lightEl: 38, yaw: 24, pitch: 20, twoTone: false, showTerm: true },
  },
];

const DEFAULT_STATE = { ...PRESETS[0].state };

function renderSphereLit(cam, centerW, radius, lightDir, groundY, { clipId, twoTone, showTerm, forTemplate, strokeWidth }) {
  const sph = projectSphere({
    radius,
    xform: { tx: centerW.x, ty: centerW.y, tz: centerW.z },
    cam,
    latitudes: [],
    longitudes: [],
    segments: 72,
    lightDir,
    groundY,
  });

  const out = [];
  // Ground cast shadow
  if (sph.shadowPathD) {
    out.push(
      `<path d="${sph.shadowPathD}" fill="#1e293b" fill-opacity="${forTemplate ? '0.13' : twoTone ? '0.78' : '0.42'}" stroke="${showTerm ? '#e11d48' : 'none'}" stroke-opacity="0.7" stroke-width="${forTemplate ? 1.8 : 1.3}" stroke-dasharray="5 3"/>`
    );
  }

  const cx = sph.center.x;
  const cy = sph.center.y;
  const r = sph.apparentRadius;

  // Determine whether camera looks mostly into dark half or light half when crescent isn't splitting cleanly
  const viewCenterDir = norm3({
    x: Math.sin(degToRad(cam.yaw || 0)),
    y: Math.sin(degToRad(cam.pitch || 0)),
    z: Math.cos(degToRad(cam.yaw || 0)),
  });
  void viewCenterDir;

  const lv = cam.normalToView(lightDir);
  const lightDotView = lv.z; // > 0 means front-lit; < 0 means backlit

  const defs = `<defs><clipPath id="${clipId}"><circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(r)}"/></clipPath></defs>`;
  out.push(defs);

  // Base lit tone
  const litFill = forTemplate ? '#ffffff' : twoTone ? '#f8fafc' : '#f1f5f9';
  const darkFill = forTemplate ? '#64748b' : twoTone ? '#1e293b' : '#334155';
  const darkOpacity = forTemplate ? 0.16 : 1;

  // Handle extreme direct front-light (almost zero dark crescent visible) or backlit silhouette
  const termVisCount = sph.terminator?.visiblePaths?.length || 0;
  if (termVisCount === 0) {
    const allDark = lightDotView < 0;
    out.push(
      `<circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(r)}" fill="${allDark ? darkFill : litFill}" fill-opacity="${allDark ? darkOpacity : 1}" stroke="none"/>`
    );
  } else {
    out.push(`<circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(r)}" fill="${litFill}" stroke="none"/>`);

    // 5-value soft halftone ring when twoTone === false
    if (!twoTone && !forTemplate) {
      const hlX = cx + lv.x * r * 0.38;
      const hlY = cy - lv.y * r * 0.38;
      out.push(
        `<circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(r)}" fill="#cbd5e1" fill-opacity="0.26" stroke="none"/>`,
        `<circle cx="${fmt(hlX)}" cy="${fmt(hlY)}" r="${fmt(r * 0.56)}" fill="#f8fafc" fill-opacity="0.58" stroke="none"/>`,
        `<circle cx="${fmt(hlX)}" cy="${fmt(hlY)}" r="${fmt(r * 0.24)}" fill="#ffffff" fill-opacity="0.72" stroke="none"/>`
      );
    }

    if (sph.terminator?.darkCrescentPathD) {
      out.push(
        `<g clip-path="url(#${clipId})"><path d="${sph.terminator.darkCrescentPathD}" fill="${darkFill}" fill-opacity="${darkOpacity}" stroke="none"/></g>`
      );
      // Subtle bounce light band near anti-light floor edge (always strictly darker than midtone!)
      if (!twoTone && !forTemplate) {
        const reflX = cx - lv.x * r * 0.35;
        const reflY = cy + r * 0.72;
        out.push(
          `<g clip-path="url(#${clipId})"><ellipse cx="${fmt(reflX)}" cy="${fmt(reflY)}" rx="${fmt(r * 0.65)}" ry="${fmt(r * 0.25)}" fill="#64748b" fill-opacity="0.48"/></g>`
        );
      }
    }
  }

  if (showTerm && sph.terminator) {
    for (const d of sph.terminator.visiblePaths) {
      out.push(
        `<path d="${d}" fill="none" stroke="#e11d48" stroke-width="${(strokeWidth * 1.15).toFixed(2)}" stroke-dasharray="5 3" stroke-linecap="round"/>`
      );
    }
  }

  out.push(
    `<circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(r)}" fill="none" stroke="#0f172a" stroke-width="${strokeWidth}"/>`
  );

  return { depth: sph.center.depth, svg: out.join('') };
}

function renderBoxLit(cam, xform, dims, lightDir, groundY, { twoTone, showTerm, forTemplate, strokeWidth }) {
  const proj = projectPolyMesh(createBoxMesh(dims.w, dims.h, dims.d), cam, xform);
  const centerD = cam.project({ x: xform.tx || 0, y: xform.ty || 0, z: xform.tz || 0 }).depth;
  const out = [];

  const shadow = projectGroundShadowFromPoints(proj.worldVerts, lightDir, groundY, cam);
  if (shadow.pathD) {
    out.push(
      `<path d="${shadow.pathD}" fill="#1e293b" fill-opacity="${forTemplate ? '0.13' : twoTone ? '0.78' : '0.42'}" stroke="${showTerm ? '#e11d48' : 'none'}" stroke-opacity="0.7" stroke-width="${forTemplate ? 1.8 : 1.3}" stroke-dasharray="5 3"/>`
    );
  }

  for (const f of proj.visibleFaces) {
    const ndl = dot3(f.normalWorld, lightDir);
    let fill = '#f8fafc';
    let op = 1;
    if (forTemplate) {
      fill = ndl <= 0 ? '#64748b' : '#ffffff';
      op = ndl <= 0 ? 0.16 : 0.7;
    } else if (twoTone) {
      fill = ndl > 0.08 ? '#f8fafc' : '#1e293b';
    } else {
      if (ndl > 0.52) fill = '#f8fafc';
      else if (ndl > 0.08) fill = '#cbd5e1';
      else fill = '#334155';
    }
    out.push(`<path d="${f.pathD}" fill="${fill}" fill-opacity="${op}" stroke="none"/>`);
  }

  for (const e of proj.visibleEdges) {
    out.push(
      `<line x1="${fmt(e.a.x)}" y1="${fmt(e.a.y)}" x2="${fmt(e.b.x)}" y2="${fmt(e.b.y)}" stroke="#0f172a" stroke-width="${strokeWidth}" stroke-linecap="round"/>`
    );
  }

  return { depth: centerD, svg: out.join('') };
}

function renderLightDirectionArrow(cam, lightDir, width, height, forTemplate) {
  const lv = cam.normalToView(lightDir);
  const cx = forTemplate ? 120 : 62;
  const cy = forTemplate ? 110 : 72;
  const len = forTemplate ? 54 : 34;
  // Arrow points ALONG light travel (-lv in view coords; screen Y is inverted)
  const dx = -lv.x * len;
  const dy = lv.y * len;
  const tipX = cx + dx;
  const tipY = cy + dy;
  const startX = cx - dx * 0.45;
  const startY = cy - dy * 0.45;
  const ang = Math.atan2(dy, dx);
  const headLen = forTemplate ? 12 : 8;
  const h1x = tipX - headLen * Math.cos(ang - 0.48);
  const h1y = tipY - headLen * Math.sin(ang - 0.48);
  const h2x = tipX - headLen * Math.cos(ang + 0.48);
  const h2y = tipY - headLen * Math.sin(ang + 0.48);
  void width;
  void height;
  return [
    `<circle cx="${fmt(startX)}" cy="${fmt(startY)}" r="${forTemplate ? 8 : 5.5}" fill="#f59e0b" stroke="#b45309" stroke-width="1.6"/>`,
    `<line x1="${fmt(startX)}" y1="${fmt(startY)}" x2="${fmt(tipX)}" y2="${fmt(tipY)}" stroke="#d97706" stroke-width="${forTemplate ? 3 : 2.2}" stroke-linecap="round"/>`,
    `<polygon points="${fmt(tipX)},${fmt(tipY)} ${fmt(h1x)},${fmt(h1y)} ${fmt(h2x)},${fmt(h2y)}" fill="#d97706"/>`,
  ].join('');
}

export function renderLightingSphereSvg(rawState = {}, options = {}) {
  const s = { ...DEFAULT_STATE, ...rawState };
  const forTemplate = Boolean(options.forCanvasTemplate);
  const width = options.width || (forTemplate ? 1200 : 560);
  const height = options.height || (forTemplate ? 900 : 440);

  const yaw = wrapYaw(Number(s.yaw) || 0);
  const pitch = clamp(Number(s.pitch) || 18, 4, 52);
  const lightAz = Number(s.lightAz) || -48;
  const lightEl = clamp(Number(s.lightEl) || 42, 14, 82);
  const twoTone = s.twoTone !== false;
  const showTerm = s.showTerm !== false;

  const azRad = degToRad(lightAz);
  const elRad = degToRad(lightEl);
  const lightDir = norm3({
    x: Math.cos(elRad) * Math.sin(azRad),
    y: Math.sin(elRad),
    z: Math.cos(elRad) * Math.cos(azRad),
  });

  const isPair = s.scene === 'pair';
  const scale = (height / 440) * (forTemplate ? 0.94 : 1);
  const cam = createCamera({
    cx: width / 2,
    cy: height * 0.50,
    focal: 660 * scale,
    dist: isPair ? 800 * scale : 620 * scale,
    pitch,
    yaw,
  });
  cam.yaw = yaw;
  cam.pitch = pitch;

  const groundY = -86 * scale;
  const strokeWidth = forTemplate ? 2.4 : 1.85;
  const uid = forTemplate ? 'tpl' : 'stage';

  // Subtle floor plane quad
  const fl = 220 * scale;
  const floorPts = [
    cam.project({ x: -fl, y: groundY, z: -fl * 0.85 }),
    cam.project({ x: fl, y: groundY, z: -fl * 0.85 }),
    cam.project({ x: fl, y: groundY, z: fl * 0.85 }),
    cam.project({ x: -fl, y: groundY, z: fl * 0.85 }),
  ];
  const floorSvg = `<path d="${`M${fmt(floorPts[0].x)} ${fmt(floorPts[0].y)} L${fmt(floorPts[1].x)} ${fmt(floorPts[1].y)} L${fmt(floorPts[2].x)} ${fmt(floorPts[2].y)} L${fmt(floorPts[3].x)} ${fmt(floorPts[3].y)} Z`}" fill="#e2e8f0" fill-opacity="${forTemplate ? '0.18' : '0.45'}" stroke="#94a3b8" stroke-opacity="0.45" stroke-width="1.2"/>`;

  const items = [];
  if (isPair) {
    items.push(
      renderSphereLit(
        cam,
        { x: -74 * scale, y: groundY + 72 * scale, z: 24 * scale },
        72 * scale,
        lightDir,
        groundY,
        { clipId: `light-sph-pair-${uid}`, twoTone, showTerm, forTemplate, strokeWidth }
      )
    );
    items.push(
      renderBoxLit(
        cam,
        { tx: 96 * scale, ty: groundY + 56 * scale, tz: -28 * scale, ry: -24 },
        { w: 108 * scale, h: 112 * scale, d: 108 * scale },
        lightDir,
        groundY,
        { twoTone, showTerm, forTemplate, strokeWidth }
      )
    );
  } else {
    items.push(
      renderSphereLit(
        cam,
        { x: 0, y: groundY + 86 * scale, z: 0 },
        86 * scale,
        lightDir,
        groundY,
        { clipId: `light-sph-main-${uid}`, twoTone, showTerm, forTemplate, strokeWidth }
      )
    );
  }

  items.sort((a, b) => b.depth - a.depth);
  const arrowSvg = renderLightDirectionArrow(cam, lightDir, width, height, forTemplate);
  const bgRect = forTemplate ? `<rect width="${width}" height="${height}" fill="#ffffff"/>` : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" class="block-mannequin-svg" role="img" aria-label="光影二分与明暗交界线3D打光台">${bgRect}${floorSvg}${items.map((i) => i.svg).join('')}${arrowSvg}</svg>`;
}

export const LIGHTING_SPHERE_WIDGET_DEF = {
  id: 'core-lighting',
  title: '3D 打光与二分投影仪',
  ariaLabel: '3D打光静物台，拖动可旋转观察角度，右侧滑杆调整光源方向',
  helpText: '右上角金色箭头为光线方向。拖动「光方位 / 光高度」观察红色明暗交界线与地面投影移动；垫入画板后会变为线稿标线，方便用马克笔平涂二分暗部。',
  legend: [
    { dotClass: 'dot-light', label: '光源' },
    { dotClass: 'dot-pelvis', label: '交界线' },
    { dotClass: 'dot-shadow', label: '暗部影' },
  ],
  presets: PRESETS,
  defaultPresetId: 'classic45',
  sliders: [
    { key: 'lightAz', label: '光方位', min: -180, max: 180, step: 1, unit: '°' },
    { key: 'lightEl', label: '光高度', min: 15, max: 82, step: 1, unit: '°' },
    { key: 'pitch', label: '俯仰', min: 6, max: 48, step: 1, unit: '°' },
  ],
  toggles: [
    { key: 'twoTone', label: '纯黑白二分' },
    { key: 'showTerm', label: '交界标线' },
  ],
  orbit: { pitchMin: 6, pitchMax: 48 },
  formatAngleHud: (s) => `光 ${Math.round(s.lightAz)}° / 高 ${Math.round(s.lightEl)}°`,
  formatExportLabel: (s, presetLabel) => presetLabel || `3D光影二分 (光${Math.round(s.lightAz)}°)`,
  renderSvg: renderLightingSphereSvg,
};
