/**
 * DrawPath Studio · Core Lesson 5 Interactive 1/2/3-Point Perspective Boxes Widget
 * Demonstrates horizon line (HL) eye-level shifts, screen vanishing points (VP1/VP2/VP3),
 * and converging rays clipped cleanly to viewport bounds.
 */

import {
  createCamera,
  createBoxMesh,
  projectPolyMesh,
  degToRad,
  rotX,
  rotY,
  fmt,
} from '../generators/math-3d.js';
import { clamp } from './studio-shell.js';

const PRESETS = [
  {
    id: 'onePt',
    label: '一点正视',
    state: { mode: '1pt', yaw: 0, horizonPct: 48, pitch: 0, spread: 48, showRays: true, showXray: true },
  },
  {
    id: 'twoPt',
    label: '两点转角',
    state: { mode: '2pt', yaw: 34, horizonPct: 48, pitch: 0, spread: 50, showRays: true, showXray: true },
  },
  {
    id: 'highEye',
    label: '高视平线',
    state: { mode: '2pt', yaw: 28, horizonPct: 24, pitch: 0, spread: 48, showRays: true, showXray: true },
  },
  {
    id: 'threePt',
    label: '三点仰视',
    state: { mode: '3pt', yaw: 32, horizonPct: 74, pitch: -24, spread: 64, showRays: true, showXray: true },
  },
];

const DEFAULT_STATE = { ...PRESETS[1].state };

/**
 * Liang-Barsky segment-box clip to keep far VP convergence rays cleanly inside SVG viewBox.
 */
function clipSegmentToRect(p0, p1, w, h) {
  let t0 = 0;
  let t1 = 1;
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const checks = [
    [-dx, p0.x],
    [dx, w - p0.x],
    [-dy, p0.y],
    [dy, h - p0.y],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-8) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }
  return {
    a: { x: p0.x + t0 * dx, y: p0.y + t0 * dy },
    b: { x: p0.x + t1 * dx, y: p0.y + t1 * dy },
  };
}

function getVanishingPointScreen(dirWorld, cam) {
  const dv = cam.normalToView(dirWorld);
  // Looking toward -Z inside view space: positive dv.z means direction goes away from camera into depth
  const awayZ = -dv.z;
  if (Math.abs(awayZ) < 0.06) return null;
  // Project infinite ray dir: sign determines whether corner converges TOWARD +VP or away from -VP
  return {
    x: cam.cx + cam.focal * (dv.x / awayZ),
    y: cam.cy - cam.focal * (dv.y / awayZ),
    inFront: awayZ > 0,
  };
}

function getHorizonY(cam, width) {
  // Compute screen Y of the infinite horizontal plane (pitch=0 horizon)
  const f = cam.normalToView({ x: 0, y: 0, z: -1 });
  // Using two points at (x=-500, y=0, z=-50000) and (+500, 0, -50000) projected under cam
  const leftFar = cam.project({ x: -12000, y: 0, z: -60000 });
  const rightFar = cam.project({ x: 12000, y: 0, z: -60000 });
  const slope = Math.abs(rightFar.x - leftFar.x) > 1e-4 ? (rightFar.y - leftFar.y) / (rightFar.x - leftFar.x) : 0;
  const center = cam.project({ x: 0, y: 0, z: -60000 });
  const yCenter = Number.isFinite(center.y) ? center.y : cam.cy;
  void f;
  return {
    yL: yCenter - slope * (width / 2),
    yR: yCenter + slope * (width / 2),
    yCenter,
  };
}

export function renderPerspectiveBoxSvg(rawState = {}, options = {}) {
  const s = { ...DEFAULT_STATE, ...rawState };
  const forTemplate = Boolean(options.forCanvasTemplate);
  const width = options.width || (forTemplate ? 1200 : 560);
  const height = options.height || (forTemplate ? 900 : 440);

  const yaw = clamp(Number(s.yaw) || 0, -72, 72);
  const horizonPct = clamp(Number(s.horizonPct) ?? 48, 16, 84);
  const spread = clamp(Number(s.spread) ?? 48, 15, 95);
  const isThreePt = s.mode === '3pt';
  const pitch = isThreePt ? clamp(Number(s.pitch) || -22, -32, 32) : 0;

  // Map spread to camera focal & distance cleanly (higher spread = closer wide-angle -> sharper VP convergence)
  const scaleFactor = height / 440;
  const tSpread = (spread - 15) / 80;
  const dist = (640 - tSpread * 270) * scaleFactor;
  const focal = (dist * (0.94 - tSpread * 0.24)) * (forTemplate ? 0.96 : 1);

  const horizonScreenY = height * (horizonPct / 100);
  // Vertical shift of camera center = horizon screen Y when pitch = 0
  const camCy = isThreePt ? height * 0.52 : horizonScreenY;

  const cam = createCamera({
    cx: width / 2,
    cy: camCy,
    focal,
    dist,
    pitch,
    yaw,
  });

  // Shift world Y of box stack so visually centered regardless of HL slide
  const targetMidY = height * 0.5;
  const stackCenterY = isThreePt ? -18 * scaleFactor : ((camCy - targetMidY) * dist) / Math.max(120, focal);

  const boxSpecs = isThreePt
    ? [
        { tx: 0, ty: stackCenterY + 6 * scaleFactor, tz: 0, w: 128 * scaleFactor, h: 196 * scaleFactor, d: 112 * scaleFactor },
        { tx: -138 * scaleFactor, ty: stackCenterY - 46 * scaleFactor, tz: -44 * scaleFactor, w: 78 * scaleFactor, h: 98 * scaleFactor, d: 78 * scaleFactor },
        { tx: 142 * scaleFactor, ty: stackCenterY - 56 * scaleFactor, tz: -32 * scaleFactor, w: 82 * scaleFactor, h: 78 * scaleFactor, d: 82 * scaleFactor },
      ]
    : [
        { tx: -102 * scaleFactor, ty: stackCenterY + 96 * scaleFactor, tz: -10 * scaleFactor, w: 108 * scaleFactor, h: 78 * scaleFactor, d: 96 * scaleFactor },
        { tx: 18 * scaleFactor, ty: stackCenterY, tz: 18 * scaleFactor, w: 116 * scaleFactor, h: 86 * scaleFactor, d: 104 * scaleFactor },
        { tx: 122 * scaleFactor, ty: stackCenterY - 98 * scaleFactor, tz: -14 * scaleFactor, w: 106 * scaleFactor, h: 76 * scaleFactor, d: 94 * scaleFactor },
      ];

  const fillOpacity = forTemplate ? 0.34 : 0.86;
  const strokeWidth = forTemplate ? 2.3 : 1.75;
  const showRays = s.showRays !== false;
  const showXray = s.showXray !== false;

  const projectedBoxes = boxSpecs
    .map((b) => {
      const proj = projectPolyMesh(createBoxMesh(b.w, b.h, b.d), cam, { tx: b.tx, ty: b.ty, tz: b.tz });
      const depth = cam.project({ x: b.tx, y: b.ty, z: b.tz }).depth;
      return { spec: b, proj, depth };
    })
    .sort((a, b) => b.depth - a.depth);

  // Axis vanishing points in world space
  const vpLeftRight = [
    { id: 'vpZ', dir: { x: 0, y: 0, z: -1 }, color: '#0284c7' },
    { id: 'vpX', dir: { x: 1, y: 0, z: 0 }, color: '#059669' },
  ];
  const vpZNeg = getVanishingPointScreen({ x: 0, y: 0, z: -1 }, cam);
  const vpXPos = getVanishingPointScreen({ x: 1, y: 0, z: 0 }, cam);
  const vpXNeg = getVanishingPointScreen({ x: -1, y: 0, z: 0 }, cam);
  const vpUp = isThreePt ? getVanishingPointScreen({ x: 0, y: 1, z: 0 }, cam) : null;
  const vpDown = isThreePt ? getVanishingPointScreen({ x: 0, y: -1, z: 0 }, cam) : null;

  // Rays from box corners toward active vanishing points
  const raysOut = [];
  if (showRays) {
    const drawRay = (a, vp, color) => {
      if (!vp) return;
      const dx = vp.x - a.x;
      const dy = vp.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d < 4) return;
      // Extend slightly past VP or up to VP
      const target = vp.inFront
        ? vp
        : { x: a.x - (dx / d) * width * 1.8, y: a.y - (dy / d) * height * 1.8 };
      const clipped = clipSegmentToRect(a, target, width, height);
      if (clipped) {
        raysOut.push(
          `<line x1="${fmt(clipped.a.x)}" y1="${fmt(clipped.a.y)}" x2="${fmt(clipped.b.x)}" y2="${fmt(clipped.b.y)}" stroke="${color}" stroke-opacity="${forTemplate ? '0.32' : '0.36'}" stroke-width="${forTemplate ? 1.3 : 1}" stroke-dasharray="4 4"/>`
        );
      }
    };

    for (const { proj } of projectedBoxes) {
      for (const e of proj.visibleEdges) {
        const wA = proj.worldVerts[e.idxA];
        const wB = proj.worldVerts[e.idxB];
        const dx = Math.abs(wA.x - wB.x);
        const dy = Math.abs(wA.y - wB.y);
        const dz = Math.abs(wA.z - wB.z);
        if (dz > dx && dz > dy) {
          drawRay(e.a, vpZNeg, '#0284c7');
        } else if (dx > dz && dx > dy && Math.abs(yaw) > 2) {
          const xTarget = yaw > 0 ? vpXNeg : vpXPos;
          drawRay(e.a, xTarget, '#059669');
        } else if (isThreePt && dy > dx && dy > dz) {
          drawRay(e.a, pitch < 0 ? vpUp : vpDown, '#e11d48');
        }
      }
    }
  }

  // Horizon Line (HL)
  let hlY = horizonScreenY;
  if (isThreePt) {
    // True horizon Y across screen center from infinite Z direction
    const hlSample = cam.project({ x: 0, y: 0, z: -80000 });
    hlY = clamp(hlSample.y, 16, height - 16);
  }
  const hlSvg = [
    `<line x1="0" y1="${fmt(hlY)}" x2="${width}" y2="${fmt(hlY)}" stroke="#d97706" stroke-opacity="0.82" stroke-width="${forTemplate ? 2 : 1.5}" stroke-dasharray="9 5"/>`,
    `<rect x="10" y="${fmt(Math.max(8, hlY - 22))}" width="38" height="17" rx="4" fill="#fef3c7" stroke="#d97706" stroke-width="1"/>`,
    `<text x="29" y="${fmt(Math.max(8, hlY - 22) + 12)}" text-anchor="middle" fill="#b45309" font-size="11" font-weight="700" font-family="sans-serif">HL</text>`,
  ];

  // VP bullseye dots if inside viewport (rendered over translucent boxes for clear orientation)
  const vpOverlaySvg = [];
  for (const [label, vp, color] of [
    ['VP', vpZNeg, '#0284c7'],
    ['VP1', vpXPos, '#059669'],
    ['VP2', vpXNeg, '#059669'],
  ]) {
    if (vp && vp.inFront && vp.x >= 18 && vp.x <= width - 18 && vp.y >= 14 && vp.y <= height - 14) {
      vpOverlaySvg.push(
        `<circle cx="${fmt(vp.x)}" cy="${fmt(vp.y)}" r="4.5" fill="#ffffff" fill-opacity="0.92" stroke="${color}" stroke-width="2"/>`,
        `<text x="${fmt(vp.x)}" y="${fmt(vp.y - 9)}" text-anchor="middle" fill="${color}" font-size="11" font-weight="700" font-family="sans-serif">${label}</text>`
      );
    }
  }

  const boxesSvg = projectedBoxes
    .map(({ proj }) => {
      const out = [];
      if (showXray) {
        for (const e of proj.hiddenEdges) {
          out.push(
            `<line x1="${fmt(e.a.x)}" y1="${fmt(e.a.y)}" x2="${fmt(e.b.x)}" y2="${fmt(e.b.y)}" stroke="#334155" stroke-opacity="0.28" stroke-width="${(strokeWidth * 0.72).toFixed(2)}" stroke-dasharray="4 3" stroke-linecap="round"/>`
          );
        }
      }
      for (const f of proj.visibleFaces) {
        let fill = '#e0f2fe';
        if (f.name === 'top') fill = '#ffe4e6';
        else if (f.name === 'bottom') fill = '#d1fae5';
        else if (f.name === 'left' || f.name === 'right') fill = '#bae6fd';
        else if (f.name === 'back') fill = '#93c5fd';
        out.push(`<path d="${f.pathD}" fill="${fill}" fill-opacity="${fillOpacity}" stroke="none"/>`);
      }
      for (const e of proj.visibleEdges) {
        out.push(
          `<line x1="${fmt(e.a.x)}" y1="${fmt(e.a.y)}" x2="${fmt(e.b.x)}" y2="${fmt(e.b.y)}" stroke="#0f172a" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"/>`
        );
      }
      return out.join('');
    })
    .join('');

  void vpLeftRight;
  void getHorizonY;
  void degToRad;
  void rotX;
  void rotY;

  const bgRect = forTemplate ? `<rect width="${width}" height="${height}" fill="#ffffff"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" class="block-mannequin-svg" role="img" aria-label="一点两点三点透视与视平线灭点3D图解">${bgRect}${raysOut.join('')}${hlSvg.join('')}${boxesSvg}${vpOverlaySvg.join('')}</svg>`;
}

export const PERSPECTIVE_BOX_WIDGET_DEF = {
  id: 'core-perspective',
  title: '透视视平线与灭点盒',
  ariaLabel: '3D透视空间网格舞台，左右拖拽转向、上下拖拽调视平线',
  helpText: '橙色虚线 HL 为视平线：盒子高于视平线露底面（绿），低于视平线露顶面（粉）。上下拖动画面移动视平线，点「垫入画板当底图」可直接练射线汇聚。',
  legend: [
    { dotClass: 'dot-hl', label: '视平线' },
    { dotClass: 'dot-pelvis', label: '顶面' },
    { dotClass: 'dot-accent', label: '底面' },
  ],
  presets: PRESETS,
  defaultPresetId: 'twoPt',
  sliders: [
    { key: 'horizonPct', label: '视平线', min: 16, max: 84, step: 1, unit: '%' },
    { key: 'yaw', label: '转角', min: -68, max: 68, step: 1, unit: '°' },
    { key: 'spread', label: '广角', min: 15, max: 95, step: 1, unit: '' },
  ],
  toggles: [
    { key: 'showRays', label: '灭点射线' },
    { key: 'showXray', label: '透视背棱' },
  ],
  orbit: {
    onDrag(state, dx, dy) {
      state.yaw = Math.round(clamp((state.yaw || 0) + dx * 0.45, -68, 68));
      if (state.mode === '1pt' && Math.abs(state.yaw) > 2) state.mode = '2pt';
      if (state.mode === '3pt') {
        state.pitch = Math.round(clamp((state.pitch || -20) + dy * 0.35, -32, 32));
      } else {
        state.horizonPct = Math.round(clamp((state.horizonPct ?? 48) + dy * 0.25, 16, 84));
      }
    },
    onArrow(state, key, step) {
      if (key === 'ArrowLeft') state.yaw = Math.round(clamp((state.yaw || 0) - step * 0.6, -68, 68));
      else if (key === 'ArrowRight') state.yaw = Math.round(clamp((state.yaw || 0) + step * 0.6, -68, 68));
      else if (key === 'ArrowUp') state.horizonPct = Math.round(clamp((state.horizonPct ?? 48) - step * 0.5, 16, 84));
      else if (key === 'ArrowDown') state.horizonPct = Math.round(clamp((state.horizonPct ?? 48) + step * 0.5, 16, 84));
      else return false;
      if (state.mode === '1pt' && Math.abs(state.yaw) > 2) state.mode = '2pt';
      return true;
    },
  },
  onSliderChange(state, key, val) {
    if (key === 'yaw' && state.mode === '1pt' && Math.abs(val) > 2) {
      state.mode = '2pt';
    }
  },
  formatAngleHud: (s) => {
    const modeTag = s.mode === '1pt' ? '1点' : s.mode === '3pt' ? '3点' : '2点';
    return `${modeTag} · 视平线 ${Math.round(s.horizonPct)}% · ${Math.round(s.yaw)}°`;
  },
  formatExportLabel: (s, presetLabel) => presetLabel || `${s.mode}透视底图 (${Math.round(s.yaw)}°)`,
  renderSvg: renderPerspectiveBoxSvg,
};
