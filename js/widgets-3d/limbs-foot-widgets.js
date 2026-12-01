/**
 * DrawPath Studio · Figure Lessons 4 & 6 Interactive 3D Widgets
 *  - figure-limbs: Articulated foreshortened Arm / Leg tapered cylinders with C-rings & T-overlap
 *  - figure-foot:  Hinged 3D Foot Wedge + Plantar Arch + Inner-High / Outer-Low Malleolus Markers
 */

import {
  createCamera,
  createBoxMesh,
  projectPolyMesh,
  projectTaperedCylinder,
  transformPoint,
  pointsToSvgPath,
  degToRad,
  rotX,
  rotY,
  add3,
  sub3,
  scale3,
  len3,
  fmt,
} from '../generators/math-3d.js';
import { clamp, wrapYaw } from './studio-shell.js';

// ===========================================================================
// 1. FIGURE LESSON 4 · 3D FORESHORTENED LIMBS WIDGET
// ===========================================================================

const LIMBS_PRESETS = [
  {
    id: 'pointCam',
    label: '前伸指镜头',
    state: { limbType: 'arm', yaw: -16, pitch: 12, bend: 38, fov: 72, showRings: true, showXray: true },
  },
  {
    id: 'bentKnee',
    label: '屈膝折叠',
    state: { limbType: 'leg', yaw: 42, pitch: 22, bend: 78, fov: 46, showRings: true, showXray: true },
  },
  {
    id: 'legS',
    label: '腿部 S 韵律',
    state: { limbType: 'leg', yaw: 82, pitch: 8, bend: 14, fov: 26, showRings: true, showXray: true },
  },
  {
    id: 'overheadArm',
    label: '俯视抬臂',
    state: { limbType: 'arm', yaw: 34, pitch: 38, bend: 58, fov: 56, showRings: true, showXray: true },
  },
];

const LIMBS_DEFAULT = { ...LIMBS_PRESETS[0].state };

function segmentToCyl(a, b) {
  const diff = sub3(b, a);
  const length = len3(diff);
  const dir = length > 1e-6 ? scale3(diff, 1 / length) : { x: 0, y: 1, z: 0 };
  const mid = scale3(add3(a, b), 0.5);
  const rxRad = Math.acos(clamp(dir.y, -1, 1));
  const sinRx = Math.sin(rxRad);
  const ryRad = Math.abs(sinRx) > 1e-5 ? Math.atan2(dir.x, dir.z) : 0;
  return {
    length,
    center: mid,
    xform: { rx: (rxRad * 180) / Math.PI, ry: (ryRad * 180) / Math.PI, tx: mid.x, ty: mid.y, tz: mid.z },
  };
}

function drawLimbCyl(cyl, palette, { showRings, showXray, fillOpacity, strokeWidth }) {
  const out = [];
  const [e1, e2] = cyl.sideEdges;
  if (e1 && e2) {
    const bodyD = `M${fmt(e1.a.x)} ${fmt(e1.a.y)} L${fmt(e1.b.x)} ${fmt(e1.b.y)} L${fmt(e2.b.x)} ${fmt(e2.b.y)} L${fmt(e2.a.x)} ${fmt(e2.a.y)} Z`;
    out.push(`<path d="${bodyD}" fill="${palette.body}" fill-opacity="${fillOpacity}" stroke="none"/>`);
  }

  if (showXray) {
    for (const d of cyl.midRings.flatMap((r) => r.hiddenPaths)) {
      out.push(`<path d="${d}" fill="none" stroke="${palette.stroke}" stroke-opacity="0.24" stroke-width="${(strokeWidth * 0.65).toFixed(2)}" stroke-dasharray="3 3"/>`);
    }
    if (!cyl.topCapVisible) {
      for (const d of cyl.topHiddenPaths) {
        out.push(`<path d="${d}" fill="none" stroke="${palette.stroke}" stroke-opacity="0.24" stroke-width="${(strokeWidth * 0.65).toFixed(2)}" stroke-dasharray="3 3"/>`);
      }
    }
    if (!cyl.botCapVisible) {
      for (const d of cyl.botHiddenPaths) {
        out.push(`<path d="${d}" fill="none" stroke="${palette.stroke}" stroke-opacity="0.24" stroke-width="${(strokeWidth * 0.65).toFixed(2)}" stroke-dasharray="3 3"/>`);
      }
    }
  }

  for (const e of cyl.sideEdges) {
    out.push(`<line x1="${fmt(e.a.x)}" y1="${fmt(e.a.y)}" x2="${fmt(e.b.x)}" y2="${fmt(e.b.y)}" stroke="${palette.stroke}" stroke-width="${strokeWidth}" stroke-linecap="round"/>`);
  }

  if (cyl.topCapVisible) {
    out.push(`<path d="${cyl.topFullPath}" fill="${palette.cap}" fill-opacity="${fillOpacity}" stroke="${palette.stroke}" stroke-width="${strokeWidth}"/>`);
  } else {
    for (const d of cyl.topVisiblePaths) {
      out.push(`<path d="${d}" fill="none" stroke="${palette.stroke}" stroke-width="${strokeWidth}" stroke-linecap="round"/>`);
    }
  }

  if (cyl.botCapVisible) {
    out.push(`<path d="${cyl.botFullPath}" fill="${palette.cap}" fill-opacity="${fillOpacity}" stroke="${palette.stroke}" stroke-width="${strokeWidth}"/>`);
  } else {
    for (const d of cyl.botVisiblePaths) {
      out.push(`<path d="${d}" fill="none" stroke="${palette.stroke}" stroke-width="${strokeWidth}" stroke-linecap="round"/>`);
    }
  }

  if (showRings) {
    for (const d of cyl.midRings.flatMap((r) => r.visiblePaths)) {
      out.push(`<path d="${d}" fill="none" stroke="${palette.ring}" stroke-opacity="0.9" stroke-width="${(strokeWidth * 0.85).toFixed(2)}" stroke-linecap="round"/>`);
    }
  }
  return out.join('');
}

function drawTipBox(cam, xform, dims, palette, { showXray, fillOpacity, strokeWidth }) {
  const proj = projectPolyMesh(createBoxMesh(dims.w, dims.h, dims.d), cam, xform);
  const out = [];
  if (showXray) {
    for (const e of proj.hiddenEdges) {
      out.push(`<line x1="${fmt(e.a.x)}" y1="${fmt(e.a.y)}" x2="${fmt(e.b.x)}" y2="${fmt(e.b.y)}" stroke="${palette.stroke}" stroke-opacity="0.25" stroke-width="${(strokeWidth * 0.65).toFixed(2)}" stroke-dasharray="3 3"/>`);
    }
  }
  for (const f of proj.visibleFaces) {
    const fill = f.name === 'top' ? palette.cap : f.name === 'left' || f.name === 'right' ? palette.side : palette.body;
    out.push(`<path d="${f.pathD}" fill="${fill}" fill-opacity="${fillOpacity}" stroke="none"/>`);
  }
  for (const e of proj.visibleEdges) {
    out.push(`<line x1="${fmt(e.a.x)}" y1="${fmt(e.a.y)}" x2="${fmt(e.b.x)}" y2="${fmt(e.b.y)}" stroke="${palette.stroke}" stroke-width="${strokeWidth}" stroke-linecap="round"/>`);
  }
  return out.join('');
}

export function renderLimbsWidgetSvg(rawState = {}, options = {}) {
  const s = { ...LIMBS_DEFAULT, ...rawState };
  const forTemplate = Boolean(options.forCanvasTemplate);
  const width = options.width || (forTemplate ? 1200 : 560);
  const height = options.height || (forTemplate ? 900 : 440);

  const yaw = wrapYaw(Number(s.yaw) || 0);
  const pitch = clamp(Number(s.pitch) || 0, -45, 55);
  const bend = clamp(Number(s.bend) ?? 42, 5, 125);
  const fov = clamp(Number(s.fov) ?? 55, 10, 95);
  const isLeg = s.limbType === 'leg';
  const showRings = s.showRings !== false;
  const showXray = s.showXray !== false;

  const scale = (height / 440) * (forTemplate ? 0.96 : 1);
  const tFov = (fov - 10) / 85;
  const dist = (540 - tFov * 220) * scale;
  const focal = dist * 0.94;

  const cam = createCamera({
    cx: width / 2,
    cy: height * 0.50,
    focal,
    dist,
    pitch,
    yaw,
  });

  const fillOpacity = forTemplate ? 0.36 : 0.88;
  const strokeWidth = forTemplate ? 2.4 : 1.85;

  const UPPER_PAL = { body: '#e0f2fe', cap: '#f0f9ff', side: '#7dd3fc', stroke: '#0369a1', ring: '#0284c7' };
  const LOWER_PAL = { body: '#ffe4e6', cap: '#fff1f2', side: '#fda4af', stroke: '#be123c', ring: '#e11d48' };

  const bendRad = degToRad(bend);
  let pRoot;
  let pMid;
  let pEnd;
  let upperRTop;
  let upperRBot;
  let lowerRTop;
  let lowerRBot;
  let tipDims;
  let tipEuler;

  if (isLeg) {
    // Leg flexed at knee: thigh arches slightly forward (+Z), shin bends back (-Z)
    pRoot = { x: 0, y: 122 * scale, z: -26 * scale };
    pMid = { x: 0, y: -4 * scale, z: 36 * scale };
    const shinLen = 128 * scale;
    const shinDir = { x: 0, y: -Math.cos(bendRad), z: -Math.sin(bendRad) };
    pEnd = add3(pMid, scale3(shinDir, shinLen));
    upperRTop = 36 * scale;
    upperRBot = 24 * scale;
    lowerRTop = 23 * scale;
    lowerRBot = 14 * scale;
    tipDims = { w: 28 * scale, h: 18 * scale, d: 52 * scale };
    tipEuler = { rx: -(bend * 0.35), ry: 0, rz: 0 };
  } else {
    // Arm pointing toward viewer: upper arm forward-down (+Z, -Y), forearm bends forward-up (+Z, +Y)
    pRoot = { x: -12 * scale, y: 58 * scale, z: -96 * scale };
    pMid = { x: 0, y: -26 * scale, z: 18 * scale };
    const faLen = 112 * scale;
    // Bend curls forearm upward (+Y) and toward camera (+Z)
    const dirBase = normBaseVec({ x: 0.08, y: Math.sin(bendRad * 0.85) - 0.12, z: Math.cos(bendRad * 0.65) + 0.35 });
    pEnd = add3(pMid, scale3(dirBase, faLen));
    upperRTop = 28 * scale;
    upperRBot = 21 * scale;
    lowerRTop = 20 * scale;
    lowerRBot = 13 * scale;
    tipDims = { w: 28 * scale, h: 11 * scale, d: 38 * scale };
    tipEuler = { rx: -bend * 0.4, ry: 0, rz: 8 };
  }

  // Re-center figure midpoint smoothly around origin for clean 360° orbiting
  const centerOffset = scale3(add3(pRoot, pEnd), 0.5);
  pRoot = sub3(pRoot, centerOffset);
  pMid = sub3(pMid, centerOffset);
  pEnd = sub3(pEnd, centerOffset);

  const upperSeg = segmentToCyl(pRoot, pMid);
  const lowerSeg = segmentToCyl(pMid, pEnd);

  const rings = showRings ? [0.25, 0.5, 0.75] : [0.5];
  const upperCyl = projectTaperedCylinder({
    rTop: upperRTop,
    rBot: upperRBot,
    height: upperSeg.length,
    rings,
    segments: 44,
    xform: upperSeg.xform,
    cam,
  });
  const lowerCyl = projectTaperedCylinder({
    rTop: lowerRTop,
    rBot: lowerRBot,
    height: lowerSeg.length,
    rings,
    segments: 44,
    xform: lowerSeg.xform,
    cam,
  });

  const queue = [];
  queue.push({
    depth: cam.project(upperSeg.center).depth,
    svg: drawLimbCyl(upperCyl, UPPER_PAL, { showRings, showXray, fillOpacity, strokeWidth }),
  });
  queue.push({
    depth: cam.project(lowerSeg.center).depth,
    svg: drawLimbCyl(lowerCyl, LOWER_PAL, { showRings, showXray, fillOpacity, strokeWidth }),
  });

  // Root & Elbow/Knee joint spheres
  for (const [jPt, rWorld, col] of [
    [pRoot, upperRTop * 0.82, UPPER_PAL.stroke],
    [pMid, lowerRTop * 0.92, '#334155'],
  ]) {
    const jp = cam.project(jPt);
    const rr = clamp(jp.scale * rWorld * 0.55, 5, 22);
    queue.push({
      depth: jp.depth,
      svg: `<circle cx="${fmt(jp.x)}" cy="${fmt(jp.y)}" r="${fmt(rr)}" fill="#ffffff" fill-opacity="${fillOpacity}" stroke="${col}" stroke-width="${strokeWidth}"/>`,
    });
  }

  // End hand/foot simple geometric mass
  const tipCenter = add3(pEnd, { x: 0, y: isLeg ? -4 * scale : 0, z: isLeg ? 14 * scale : 12 * scale });
  queue.push({
    depth: cam.project(tipCenter).depth,
    svg: drawTipBox(cam, { tx: tipCenter.x, ty: tipCenter.y, tz: tipCenter.z, ...tipEuler }, tipDims, LOWER_PAL, {
      showXray,
      fillOpacity,
      strokeWidth,
    }),
  });

  queue.sort((a, b) => b.depth - a.depth);
  const bgRect = forTemplate ? `<rect width="${width}" height="${height}" fill="#ffffff"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" class="block-mannequin-svg" role="img" aria-label="四肢锥形圆柱透视缩短与截面环3D模型">${bgRect}${queue.map((i) => i.svg).join('')}</svg>`;
}

function normBaseVec(v) {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}

export const FIGURE_LIMBS_WIDGET_DEF = {
  id: 'figure-limbs',
  title: '四肢圆柱与透视缩短器',
  ariaLabel: '3D四肢圆柱舞台，可360度拖拽查看前伸透视缩短',
  helpText: '蓝段为上臂/大腿，粉段为小臂/小腿。选「前伸指镜头」或开大「透视」可见近端截面环迅速放大并形成 T 字叠压遮挡。',
  legend: [
    { dotClass: 'dot-chest', label: '上段' },
    { dotClass: 'dot-pelvis', label: '下段(T字前压)' },
  ],
  presets: LIMBS_PRESETS,
  defaultPresetId: 'pointCam',
  sliders: [
    { key: 'bend', label: '屈伸', min: 5, max: 120, step: 1, unit: '°' },
    { key: 'fov', label: '透视', min: 15, max: 90, step: 1, unit: '' },
    { key: 'pitch', label: '俯仰', min: -40, max: 52, step: 1, unit: '°' },
  ],
  toggles: [
    { key: 'showRings', label: '截面椭圆环' },
    { key: 'showXray', label: '透视线' },
  ],
  orbit: { pitchMin: -40, pitchMax: 52 },
  formatAngleHud: (s) => `${s.limbType === 'leg' ? '腿部' : '手臂'} · 屈 ${Math.round(s.bend)}° · 俯仰 ${Math.round(s.pitch)}°`,
  formatExportLabel: (s, presetLabel) => presetLabel || `3D${s.limbType === 'leg' ? '腿' : '臂'}圆柱透视`,
  renderSvg: renderLimbsWidgetSvg,
};

// ===========================================================================
// 2. FIGURE LESSON 6 · 3D FOOT WEDGE & MALLEOLUS SLANT WIDGET
// ===========================================================================

const FOOT_PRESETS = [
  {
    id: 'medial',
    label: '内侧足弓',
    state: { yaw: 84, pitch: 12, tiptoe: 0, showAnkleAxis: true, showGrid: true },
  },
  {
    id: 'front',
    label: '正视踝斜线',
    state: { yaw: 8, pitch: 14, tiptoe: 0, showAnkleAxis: true, showGrid: true },
  },
  {
    id: 'threeQuarter',
    label: '3/4 落地',
    state: { yaw: 38, pitch: 22, tiptoe: 0, showAnkleAxis: true, showGrid: true },
  },
  {
    id: 'tiptoe',
    label: '踮脚承重',
    state: { yaw: 56, pitch: 16, tiptoe: 36, showAnkleAxis: true, showGrid: true },
  },
];

const FOOT_DEFAULT = { ...FOOT_PRESETS[2].state };

// Helper: rotate point p around pivot {0, 0, pivotZ} by angleDeg around X (positive lifts -Z heel UP!)
function rotateAroundBallPivot(p, angleDeg, pivotZ) {
  if (!angleDeg) return { ...p };
  const shifted = { x: p.x, y: p.y, z: p.z - pivotZ };
  const rotated = rotX(shifted, degToRad(angleDeg));
  return { x: rotated.x, y: rotated.y, z: rotated.z + pivotZ };
}

function buildFootMidWedgeMesh(scale) {
  // Right foot coordinates: +X = medial (inner high arch), -X = lateral (outer planted), +Z = toward toes, -Z = heel
  // Preserves exact createBoxMesh vertex index semantics:
  // 0:(-x,-y,-z), 1:(+x,-y,-z), 2:(+x,+y,-z), 3:(-x,+y,-z), 4:(-x,-y,+z), 5:(+x,-y,+z), 6:(+x,+y,+z), 7:(-x,+y,+z)
  const wHeel = 27 * scale;
  const wBallMed = 34 * scale;
  const wBallLat = 32 * scale;
  const zBack = -86 * scale;
  const zFront = 26 * scale;
  const hBack = 64 * scale;
  const hFront = 24 * scale;

  return {
    vertices: [
      { x: -wHeel, y: 0, z: zBack },              // 0: L B Back (outer heel)
      { x: wHeel, y: 0, z: zBack },               // 1: R B Back (inner heel)
      { x: wHeel * 0.92, y: hBack, z: zBack + 14 * scale }, // 2: R T Back (ankle top inner)
      { x: -wHeel * 0.92, y: hBack, z: zBack + 14 * scale },// 3: L T Back (ankle top outer)
      { x: -wBallLat, y: 0, z: zFront },          // 4: L B Front (outer ball)
      { x: wBallMed, y: 4 * scale, z: zFront },   // 5: R B Front (inner ball/arch bridge)
      { x: wBallMed * 0.88, y: hFront, z: zFront },// 6: R T Front
      { x: -wBallLat * 0.88, y: hFront * 0.85, z: zFront }, // 7: L T Front
    ],
    faces: [
      { name: 'front', indices: [4, 5, 6, 7] },
      { name: 'back', indices: [1, 0, 3, 2] },
      { name: 'right', indices: [5, 1, 2, 6] },
      { name: 'left', indices: [0, 4, 7, 3] },
      { name: 'top', indices: [7, 6, 2, 3] },
      { name: 'bottom', indices: [0, 1, 5, 4] },
    ],
  };
}

function buildToeWedgeMesh(scale) {
  const zBall = 26 * scale;
  const zTip = 84 * scale;
  const wMed = 34 * scale;
  const wLat = 32 * scale;
  const hBall = 23 * scale;
  const hTip = 12 * scale;
  return {
    vertices: [
      { x: -wLat, y: 0, z: zBall },                 // 0: L B Back
      { x: wMed, y: 0, z: zBall },                  // 1: R B Back
      { x: wMed * 0.88, y: hBall, z: zBall },       // 2: R T Back
      { x: -wLat * 0.88, y: hBall * 0.85, z: zBall }, // 3: L T Back
      { x: -wLat * 0.66, y: 0, z: zTip - 12 * scale }, // 4: L B Front (pinky toe recedes)
      { x: wMed * 0.72, y: 0, z: zTip },            // 5: R B Front (big toe longest)
      { x: wMed * 0.68, y: hTip, z: zTip },         // 6: R T Front
      { x: -wLat * 0.62, y: hTip * 0.82, z: zTip - 12 * scale }, // 7: L T Front
    ],
    faces: [
      { name: 'front', indices: [4, 5, 6, 7] },
      { name: 'back', indices: [1, 0, 3, 2] },
      { name: 'right', indices: [5, 1, 2, 6] },
      { name: 'left', indices: [0, 4, 7, 3] },
      { name: 'top', indices: [7, 6, 2, 3] },
      { name: 'bottom', indices: [0, 1, 5, 4] },
    ],
  };
}

function drawMeshTransformed(cam, mesh, pivotFn, palette, { showXray = true, fillOpacity, strokeWidth }) {
  const worldMesh = {
    vertices: mesh.vertices.map(pivotFn),
    faces: mesh.faces,
  };
  const proj = projectPolyMesh(worldMesh, cam, {});
  const out = [];
  if (showXray) {
    for (const e of proj.hiddenEdges) {
      out.push(`<line x1="${fmt(e.a.x)}" y1="${fmt(e.a.y)}" x2="${fmt(e.b.x)}" y2="${fmt(e.b.y)}" stroke="${palette.stroke}" stroke-opacity="0.26" stroke-width="${(strokeWidth * 0.7).toFixed(2)}" stroke-dasharray="4 3"/>`);
    }
  }
  for (const f of proj.visibleFaces) {
    let fill = palette.front;
    if (f.name === 'top') fill = palette.top;
    else if (f.name === 'left' || f.name === 'right') fill = palette.side;
    else if (f.name === 'bottom') fill = palette.bottom;
    out.push(`<path d="${f.pathD}" fill="${fill}" fill-opacity="${fillOpacity}" stroke="none"/>`);
  }
  for (const e of proj.visibleEdges) {
    out.push(`<line x1="${fmt(e.a.x)}" y1="${fmt(e.a.y)}" x2="${fmt(e.b.x)}" y2="${fmt(e.b.y)}" stroke="${palette.stroke}" stroke-width="${strokeWidth}" stroke-linejoin="round" stroke-linecap="round"/>`);
  }

  const centerW = worldMesh.vertices.reduce(
    (acc, v) => ({ x: acc.x + v.x / 8, y: acc.y + v.y / 8, z: acc.z + v.z / 8 }),
    { x: 0, y: 0, z: 0 }
  );
  return { depth: cam.project(centerW).depth, svg: out.join('') };
}

export function renderFootWidgetSvg(rawState = {}, options = {}) {
  const s = { ...FOOT_DEFAULT, ...rawState };
  const forTemplate = Boolean(options.forCanvasTemplate);
  const width = options.width || (forTemplate ? 1200 : 560);
  const height = options.height || (forTemplate ? 900 : 440);

  const yaw = wrapYaw(Number(s.yaw) || 0);
  const pitch = clamp(Number(s.pitch) || 18, 2, 55);
  const tiptoe = clamp(Number(s.tiptoe) || 0, 0, 52);
  const showAnkleAxis = s.showAnkleAxis !== false;
  const showGrid = s.showGrid !== false;

  const scale = (height / 440) * (forTemplate ? 0.98 : 0.98);
  const cam = createCamera({
    cx: width / 2,
    cy: height * 0.62,
    focal: 680 * (height / 440),
    dist: 530 * (height / 440),
    pitch,
    yaw,
  });

  const fillOpacity = forTemplate ? 0.36 : 0.88;
  const strokeWidth = forTemplate ? 2.4 : 1.85;
  const pivotZ = 26 * scale;
  const footPivotFn = (p) => rotateAroundBallPivot(p, tiptoe, pivotZ);

  // 1. Optional Floor Perspective Grid (y = 0)
  const gridOut = [];
  if (showGrid) {
    const gx = 105 * scale;
    const gzMin = -115 * scale;
    const gzMax = 115 * scale;
    for (let i = -3; i <= 3; i += 1) {
      const x = (i / 3) * gx;
      const a = cam.project({ x, y: 0, z: gzMin });
      const b = cam.project({ x, y: 0, z: gzMax });
      gridOut.push(`<line x1="${fmt(a.x)}" y1="${fmt(a.y)}" x2="${fmt(b.x)}" y2="${fmt(b.y)}" stroke="#94a3b8" stroke-opacity="0.38" stroke-width="1"/>`);
    }
    for (let j = -3; j <= 3; j += 1) {
      const z = ((j + 3) / 6) * (gzMax - gzMin) + gzMin;
      const a = cam.project({ x: -gx, y: 0, z });
      const b = cam.project({ x: gx, y: 0, z });
      gridOut.push(`<line x1="${fmt(a.x)}" y1="${fmt(a.y)}" x2="${fmt(b.x)}" y2="${fmt(b.y)}" stroke="#94a3b8" stroke-opacity="0.38" stroke-width="1"/>`);
    }
  }

  const WEDGE_PAL = { front: '#e0f2fe', top: '#f0f9ff', side: '#7dd3fc', bottom: '#bae6fd', stroke: '#0369a1' };
  const TOE_PAL = { front: '#ffe4e6', top: '#fff1f2', side: '#fda4af', bottom: '#fecdd3', stroke: '#be123c' };

  const queue = [];
  // Toe wedge remains planted flat on ground plane y=0 even during tiptoe
  queue.push(drawMeshTransformed(cam, buildToeWedgeMesh(scale), (p) => p, TOE_PAL, { showXray: true, fillOpacity, strokeWidth }));

  // Midfoot + Heel wedge pivots up with tiptoe
  const midRes = drawMeshTransformed(cam, buildFootMidWedgeMesh(scale), footPivotFn, WEDGE_PAL, {
    showXray: true,
    fillOpacity,
    strokeWidth,
  });

  // Medial inner-arch cutout curve cue (visualizes inner high arch on +X face)
  const archPts = [
    cam.project(footPivotFn({ x: 30 * scale, y: 1 * scale, z: -56 * scale })),
    cam.project(footPivotFn({ x: 32 * scale, y: 20 * scale, z: -22 * scale })),
    cam.project(footPivotFn({ x: 34 * scale, y: 4 * scale, z: 14 * scale })),
  ];
  midRes.svg += `<path d="M${fmt(archPts[0].x)} ${fmt(archPts[0].y)} Q${fmt(archPts[1].x)} ${fmt(archPts[1].y)} ${fmt(archPts[2].x)} ${fmt(archPts[2].y)}" fill="none" stroke="#e11d48" stroke-width="${(strokeWidth * 1.05).toFixed(2)}" stroke-linecap="round"/>`;
  queue.push(midRes);

  // Lower Shin / Ankle Cylinder
  const shinBotW = footPivotFn({ x: 0, y: 50 * scale, z: -50 * scale });
  const shinTopW = footPivotFn({ x: 0, y: 112 * scale, z: -58 * scale });
  const shinSeg = segmentToCyl(shinBotW, shinTopW);
  const shinCyl = projectTaperedCylinder({
    rTop: 26 * scale,
    rBot: 22 * scale,
    height: shinSeg.length,
    rings: [0.5],
    segments: 36,
    xform: shinSeg.xform,
    cam,
  });
  queue.push({
    depth: cam.project(shinSeg.center).depth,
    svg: drawLimbCyl(
      shinCyl,
      { body: '#e2e8f0', cap: '#f8fafc', side: '#cbd5e1', stroke: '#475569', ring: '#0284c7' },
      { showRings: false, showXray: true, fillOpacity, strokeWidth: strokeWidth * 0.9 }
    ),
  });

  // Inner-High (+X) vs Outer-Low (-X) Malleolus Axis Slant Markers
  if (showAnkleAxis) {
    const innerM = footPivotFn({ x: 25 * scale, y: 68 * scale, z: -42 * scale });
    const outerM = footPivotFn({ x: -24 * scale, y: 50 * scale, z: -52 * scale });
    const innerP = cam.project(innerM);
    const outerP = cam.project(outerM);
    const axisDepth = Math.min(innerP.depth, outerP.depth) - 4;
    queue.push({
      depth: axisDepth,
      svg: [
        `<line x1="${fmt(outerP.x)}" y1="${fmt(outerP.y)}" x2="${fmt(innerP.x)}" y2="${fmt(innerP.y)}" stroke="#d97706" stroke-width="${(strokeWidth * 1.1).toFixed(2)}" stroke-dasharray="4 3"/>`,
        `<circle cx="${fmt(innerP.x)}" cy="${fmt(innerP.y)}" r="${forTemplate ? 7 : 5}" fill="#0284c7" stroke="#ffffff" stroke-width="1.8"/>`,
        `<circle cx="${fmt(outerP.x)}" cy="${fmt(outerP.y)}" r="${forTemplate ? 7 : 5}" fill="#e11d48" stroke="#ffffff" stroke-width="1.8"/>`,
      ].join(''),
    });
  }

  queue.sort((a, b) => b.depth - a.depth);
  const bgRect = forTemplate ? `<rect width="${width}" height="${height}" fill="#ffffff"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" class="block-mannequin-svg" role="img" aria-label="足部楔形结构、足弓与内高外低踝斜线3D模型">${bgRect}${gridOut.join('')}${queue.map((i) => i.svg).join('')}</svg>`;
}

export const FIGURE_FOOT_WIDGET_DEF = {
  id: 'figure-foot',
  title: '足部楔块与踝斜线器',
  ariaLabel: '3D足部楔块舞台，可360度旋转并调节踮脚折角',
  helpText: '蓝点为偏高的内踝、红点为偏低且靠后的外踝；拉动「踮脚」可直观观察前掌着地折叠、后跟连带抬起的立体承重关系。',
  legend: [
    { dotClass: 'dot-chest', label: '内踝高 / 足背' },
    { dotClass: 'dot-pelvis', label: '外踝低 / 趾块' },
  ],
  presets: FOOT_PRESETS,
  defaultPresetId: 'threeQuarter',
  sliders: [
    { key: 'tiptoe', label: '踮脚', min: 0, max: 52, step: 1, unit: '°' },
    { key: 'yaw', label: '水平', min: -180, max: 180, step: 1, unit: '°' },
    { key: 'pitch', label: '俯仰', min: 4, max: 55, step: 1, unit: '°' },
  ],
  toggles: [
    { key: 'showAnkleAxis', label: '踝骨斜线' },
    { key: 'showGrid', label: '地面网格' },
  ],
  orbit: { pitchMin: 4, pitchMax: 55 },
  formatAngleHud: (s) => `水平 ${Math.round(s.yaw)}° · 踮脚 ${Math.round(s.tiptoe)}°`,
  formatExportLabel: (s, presetLabel) => presetLabel || `3D足部楔块 (${Math.round(s.yaw)}°)`,
  renderSvg: renderFootWidgetSvg,
};
