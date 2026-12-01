/**
 * DrawPath Studio · Offline 3D Block Mannequin Widget
 * Zero-dependency interactive 3D Head / Ribcage / Pelvis (+ optional Limbs) block-out
 * built directly on math-3d.js, with 360-degree pointer orbit and 1-click canvas template export.
 */

import {
  createCamera,
  createBoxMesh,
  projectPolyMesh,
  projectTaperedCylinder,
  transformPoint,
  pointsToSvgPath,
  sub3,
  add3,
  len3,
  norm3,
  scale3,
  fmt,
} from './generators/math-3d.js';
import { icon, infoTip } from './icons.js';

export const BLOCK_POSE_PRESETS = [
  {
    id: 'standing',
    label: '平视站姿',
    state: { yaw: 16, pitch: 6, chestRoll: 0, twist: 0, showLimbs: true, showXray: true },
  },
  {
    id: 'threeQuarter',
    label: '3/4 俯视',
    state: { yaw: 34, pitch: 20, chestRoll: -6, twist: 14, showLimbs: true, showXray: true },
  },
  {
    id: 'contrapposto',
    label: '肩胯反倾',
    state: { yaw: 24, pitch: 12, chestRoll: -13, twist: 22, showLimbs: true, showXray: true },
  },
  {
    id: 'wormsEye',
    label: '仰视扭转',
    state: { yaw: -32, pitch: -18, chestRoll: 10, twist: -26, showLimbs: true, showXray: true },
  },
];

const DEFAULT_STATE = { ...BLOCK_POSE_PRESETS[2].state };

const PALETTES = {
  head: { front: '#f8fafc', side: '#cbd5e1', cap: '#ffffff', stroke: '#334155', accent: '#1e293b' },
  chest: { front: '#e0f2fe', side: '#7dd3fc', cap: '#f0f9ff', stroke: '#0369a1', accent: '#0284c7' },
  pelvis: { front: '#ffe4e6', side: '#fda4af', cap: '#fff1f2', stroke: '#be123c', accent: '#e11d48' },
  limb: { fill: '#e2e8f0', cap: '#f1f5f9', stroke: '#475569', ring: '#0284c7' },
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function wrapYaw(deg) {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  if (a === -180) a = 180;
  return a;
}

function createTaperedWedgeBox(wTop, dTop, wBot, dBot, h) {
  const hh = h / 2;
  const hwT = wTop / 2;
  const hdT = dTop / 2;
  const hwB = wBot / 2;
  const hdB = dBot / 2;
  return {
    vertices: [
      { x: -hwB, y: -hh, z: -hdB }, // 0: L B Back
      { x: hwB, y: -hh, z: -hdB },  // 1: R B Back
      { x: hwT, y: hh, z: -hdT },   // 2: R T Back
      { x: -hwT, y: hh, z: -hdT },  // 3: L T Back
      { x: -hwB, y: -hh, z: hdB },  // 4: L B Front
      { x: hwB, y: -hh, z: hdB },   // 5: R B Front
      { x: hwT, y: hh, z: hdT },    // 6: R T Front
      { x: -hwT, y: hh, z: hdT },   // 7: L T Front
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

/** Computes Euler angles aligning a local +Y cylinder vector along world segment a->b. */
function segmentToCylinderTransform(a, b) {
  const diff = sub3(b, a);
  const length = len3(diff);
  const dir = length > 1e-6 ? scale3(diff, 1 / length) : { x: 0, y: 1, z: 0 };
  const mid = scale3(add3(a, b), 0.5);

  // Build rotation xform: rotX(rx) then rotY(ry) maps local (0,1,0) -> (0, cos rx, sin rx) -> (sin rx sin ry, cos rx, sin rx cos ry)
  const cosRx = clamp(dir.y, -1, 1);
  const rxRad = Math.acos(cosRx);
  const sinRx = Math.sin(rxRad);
  let ryRad = 0;
  if (Math.abs(sinRx) > 1e-5) {
    ryRad = Math.atan2(dir.x, dir.z);
  }
  return {
    length,
    center: mid,
    xform: {
      rx: (rxRad * 180) / Math.PI,
      ry: (ryRad * 180) / Math.PI,
      tx: mid.x,
      ty: mid.y,
      tz: mid.z,
    },
  };
}

function projectFacePoint(cam, xform, localPt) {
  return cam.project(transformPoint(localPt, xform));
}

function renderBoxMarkings(kind, proj, cam, xform, palette, fillOpacity) {
  const out = [];
  const frontVisible = proj.visibleFaces.some((f) => f.name === 'front');
  const backVisible = proj.visibleFaces.some((f) => f.name === 'back');

  if (kind === 'head') {
    if (frontVisible) {
      const mT = projectFacePoint(cam, xform, { x: 0, y: 26, z: 26 });
      const mB = projectFacePoint(cam, xform, { x: 0, y: -26, z: 26 });
      const bL = projectFacePoint(cam, xform, { x: -22, y: 3, z: 26 });
      const bR = projectFacePoint(cam, xform, { x: 22, y: 3, z: 26 });
      out.push(
        `<line x1="${fmt(mT.x)}" y1="${fmt(mT.y)}" x2="${fmt(mB.x)}" y2="${fmt(mB.y)}" stroke="${palette.accent}" stroke-opacity="0.72" stroke-width="1.5" stroke-dasharray="4 3"/>`,
        `<line x1="${fmt(bL.x)}" y1="${fmt(bL.y)}" x2="${fmt(bR.x)}" y2="${fmt(bR.y)}" stroke="${palette.accent}" stroke-opacity="0.75" stroke-width="1.6"/>`
      );
    }
    if (backVisible) {
      const mT = projectFacePoint(cam, xform, { x: 0, y: 24, z: -26 });
      const mB = projectFacePoint(cam, xform, { x: 0, y: -24, z: -26 });
      out.push(
        `<line x1="${fmt(mT.x)}" y1="${fmt(mT.y)}" x2="${fmt(mB.x)}" y2="${fmt(mB.y)}" stroke="${palette.accent}" stroke-opacity="0.45" stroke-width="1.4" stroke-dasharray="4 3"/>`
      );
    }
  } else if (kind === 'chest') {
    if (frontVisible) {
      const pit = projectFacePoint(cam, xform, { x: 0, y: 42, z: 27 });
      const midB = projectFacePoint(cam, xform, { x: 0, y: -44, z: 22 });
      const cL = projectFacePoint(cam, xform, { x: -38, y: 36, z: 26 });
      const cR = projectFacePoint(cam, xform, { x: 38, y: 36, z: 26 });
      const archL = projectFacePoint(cam, xform, { x: -28, y: -42, z: 22 });
      const archApex = projectFacePoint(cam, xform, { x: 0, y: -12, z: 25 });
      const archR = projectFacePoint(cam, xform, { x: 28, y: -42, z: 22 });
      out.push(
        `<line x1="${fmt(pit.x)}" y1="${fmt(pit.y)}" x2="${fmt(midB.x)}" y2="${fmt(midB.y)}" stroke="${palette.accent}" stroke-opacity="0.82" stroke-width="1.7" stroke-dasharray="5 3"/>`,
        `<polyline points="${fmt(cL.x)},${fmt(cL.y)} ${fmt(pit.x)},${fmt(pit.y)} ${fmt(cR.x)},${fmt(cR.y)}" fill="none" stroke="${palette.accent}" stroke-opacity="0.75" stroke-width="1.7" stroke-linecap="round"/>`,
        `<path d="M${fmt(archL.x)} ${fmt(archL.y)} Q${fmt(archApex.x)} ${fmt(archApex.y)} ${fmt(archR.x)} ${fmt(archR.y)}" fill="none" stroke="${palette.accent}" stroke-opacity="0.72" stroke-width="1.7" stroke-linecap="round"/>`,
        `<circle cx="${fmt(pit.x)}" cy="${fmt(pit.y)}" r="3.2" fill="#ffffff" stroke="${palette.stroke}" stroke-width="1.6"/>`
      );
    }
    if (backVisible) {
      const spT = projectFacePoint(cam, xform, { x: 0, y: 42, z: -27 });
      const spB = projectFacePoint(cam, xform, { x: 0, y: -44, z: -22 });
      const scL = projectFacePoint(cam, xform, { x: -24, y: 20, z: -25 });
      const scM = projectFacePoint(cam, xform, { x: 0, y: 12, z: -25 });
      const scR = projectFacePoint(cam, xform, { x: 24, y: 20, z: -25 });
      out.push(
        `<line x1="${fmt(spT.x)}" y1="${fmt(spT.y)}" x2="${fmt(spB.x)}" y2="${fmt(spB.y)}" stroke="${palette.accent}" stroke-opacity="0.75" stroke-width="1.7" stroke-dasharray="5 3"/>`,
        `<polyline points="${fmt(scL.x)},${fmt(scL.y)} ${fmt(scM.x)},${fmt(scM.y)} ${fmt(scR.x)},${fmt(scR.y)}" fill="none" stroke="${palette.accent}" stroke-opacity="0.58" stroke-width="1.5" stroke-linecap="round"/>`
      );
    }
  } else if (kind === 'pelvis') {
    if (frontVisible) {
      const mT = projectFacePoint(cam, xform, { x: 0, y: 26, z: 23 });
      const mB = projectFacePoint(cam, xform, { x: 0, y: -26, z: 25 });
      const ilL = projectFacePoint(cam, xform, { x: -30, y: 22, z: 23 });
      const ilR = projectFacePoint(cam, xform, { x: 30, y: 22, z: 23 });
      out.push(
        `<line x1="${fmt(mT.x)}" y1="${fmt(mT.y)}" x2="${fmt(mB.x)}" y2="${fmt(mB.y)}" stroke="${palette.accent}" stroke-opacity="0.82" stroke-width="1.7" stroke-dasharray="5 3"/>`,
        `<polyline points="${fmt(ilL.x)},${fmt(ilL.y)} ${fmt(mB.x)},${fmt(mB.y)} ${fmt(ilR.x)},${fmt(ilR.y)}" fill="none" stroke="${palette.accent}" stroke-opacity="0.6" stroke-width="1.5" stroke-linecap="round"/>`
      );
    }
    if (backVisible) {
      const sT1 = projectFacePoint(cam, xform, { x: -16, y: 24, z: -23 });
      const sT2 = projectFacePoint(cam, xform, { x: 16, y: 24, z: -23 });
      const sB = projectFacePoint(cam, xform, { x: 0, y: -18, z: -25 });
      out.push(
        `<polygon points="${fmt(sT1.x)},${fmt(sT1.y)} ${fmt(sT2.x)},${fmt(sT2.y)} ${fmt(sB.x)},${fmt(sB.y)}" fill="${palette.side}" fill-opacity="${(fillOpacity * 0.4).toFixed(2)}" stroke="${palette.accent}" stroke-opacity="0.65" stroke-width="1.5"/>`
      );
    }
  }

  return out.join('');
}

function renderPolyPart(kind, proj, cam, xform, palette, { showXray, fillOpacity, strokeWidth }) {
  const out = [];
  if (showXray) {
    for (const e of proj.hiddenEdges) {
      out.push(
        `<line x1="${fmt(e.a.x)}" y1="${fmt(e.a.y)}" x2="${fmt(e.b.x)}" y2="${fmt(e.b.y)}" stroke="${palette.stroke}" stroke-opacity="0.26" stroke-width="${(strokeWidth * 0.65).toFixed(2)}" stroke-dasharray="4 3" stroke-linecap="round"/>`
      );
    }
  }

  for (const f of proj.visibleFaces) {
    let fill = palette.front;
    if (f.name === 'left' || f.name === 'right') fill = palette.side;
    else if (f.name === 'top' || f.name === 'bottom') fill = palette.cap;
    else if (f.name === 'back') fill = palette.side;
    out.push(`<path d="${f.pathD}" fill="${fill}" fill-opacity="${fillOpacity}" stroke="none"/>`);
  }

  for (const e of proj.visibleEdges) {
    out.push(
      `<line x1="${fmt(e.a.x)}" y1="${fmt(e.a.y)}" x2="${fmt(e.b.x)}" y2="${fmt(e.b.y)}" stroke="${palette.stroke}" stroke-width="${strokeWidth}" stroke-linejoin="round" stroke-linecap="round"/>`
    );
  }

  out.push(renderBoxMarkings(kind, proj, cam, xform, palette, fillOpacity));
  return out.join('');
}

function renderCylinderPart(cyl, palette, { showXray, fillOpacity, strokeWidth }) {
  const out = [];
  const [e1, e2] = cyl.sideEdges;
  if (e1 && e2) {
    const bodyPoly = `M${fmt(e1.a.x)} ${fmt(e1.a.y)} L${fmt(e1.b.x)} ${fmt(e1.b.y)} L${fmt(e2.b.x)} ${fmt(e2.b.y)} L${fmt(e2.a.x)} ${fmt(e2.a.y)} Z`;
    out.push(`<path d="${bodyPoly}" fill="${palette.fill}" fill-opacity="${(fillOpacity * 0.88).toFixed(2)}" stroke="none"/>`);
  }
  if (showXray) {
    for (const d of cyl.midRings.flatMap((r) => r.hiddenPaths)) {
      out.push(
        `<path d="${d}" fill="none" stroke="${palette.stroke}" stroke-opacity="0.24" stroke-width="${(strokeWidth * 0.6).toFixed(2)}" stroke-dasharray="3 3" stroke-linecap="round"/>`
      );
    }
  }
  for (const e of cyl.sideEdges) {
    out.push(
      `<line x1="${fmt(e.a.x)}" y1="${fmt(e.a.y)}" x2="${fmt(e.b.x)}" y2="${fmt(e.b.y)}" stroke="${palette.stroke}" stroke-width="${strokeWidth}" stroke-linecap="round"/>`
    );
  }
  if (cyl.topCapVisible) {
    out.push(`<path d="${cyl.topFullPath}" fill="${palette.cap}" fill-opacity="${fillOpacity}" stroke="${palette.stroke}" stroke-width="${(strokeWidth * 0.92).toFixed(2)}"/>`);
  } else {
    for (const d of cyl.topVisiblePaths) {
      out.push(`<path d="${d}" fill="none" stroke="${palette.stroke}" stroke-width="${strokeWidth}" stroke-linecap="round"/>`);
    }
  }
  if (cyl.botCapVisible) {
    out.push(`<path d="${cyl.botFullPath}" fill="${palette.cap}" fill-opacity="${fillOpacity}" stroke="${palette.stroke}" stroke-width="${(strokeWidth * 0.92).toFixed(2)}"/>`);
  } else {
    for (const d of cyl.botVisiblePaths) {
      out.push(`<path d="${d}" fill="none" stroke="${palette.stroke}" stroke-width="${strokeWidth}" stroke-linecap="round"/>`);
    }
  }
  for (const d of cyl.midRings.flatMap((r) => r.visiblePaths)) {
    out.push(
      `<path d="${d}" fill="none" stroke="${palette.ring}" stroke-opacity="0.78" stroke-width="${(strokeWidth * 0.78).toFixed(2)}" stroke-linecap="round"/>`
    );
  }
  return out.join('');
}

/**
 * Pure deterministic SVG renderer for the 3D Head / Ribcage / Pelvis (+ Limbs) mannequin.
 * Works identically inside browser DOM and Node validation/preview scripts.
 */
export function renderBlockMannequinSvg(rawState = {}, options = {}) {
  const s = { ...DEFAULT_STATE, ...rawState };
  const forTemplate = Boolean(options.forCanvasTemplate);
  const width = options.width || (forTemplate ? 1200 : 560);
  const height = options.height || (forTemplate ? 900 : 440);

  const yaw = wrapYaw(Number(s.yaw) || 0);
  const pitch = clamp(Number(s.pitch) || 0, -50, 62);
  const chestRoll = clamp(Number(s.chestRoll) || 0, -24, 24);
  const twist = clamp(Number(s.twist) || 0, -50, 50);
  const showLimbs = s.showLimbs !== false;
  const showXray = s.showXray !== false;

  // Scale focal proportionally to container height so full figure stays framed across 340px, 440px, and 1200x900
  const figureCenterY = showLimbs ? 2 : 54;
  const focal = Math.round(height * (forTemplate ? 1.44 : 1.54));
  const dist = showLimbs ? 940 : 720;

  const cam = createCamera({
    cx: width / 2,
    cy: height * (showLimbs ? 0.51 : 0.52),
    focal,
    dist,
    pitch,
    yaw,
  });

  // Core anatomical transforms (contrapposto counter-tilts pelvis opposite to ribcage)
  const pelvisRx = -Math.abs(chestRoll) * 0.25;
  const pelvisRy = -twist * 0.45;
  const pelvisRz = -chestRoll * 0.65;
  const chestRy = twist * 0.55;
  const chestRz = chestRoll;
  const chestRx = Math.abs(chestRoll) * 0.15;

  const pelvisShiftX = clamp(-chestRoll * 0.42, -10, 10);
  const chestShiftX = clamp(chestRoll * 0.36, -10, 10);

  const pelvisXform = {
    tx: pelvisShiftX,
    ty: -6 - figureCenterY,
    tz: 0,
    rx: pelvisRx,
    ry: pelvisRy,
    rz: pelvisRz,
  };
  const chestXform = {
    tx: chestShiftX,
    ty: 82 - figureCenterY,
    tz: 0,
    rx: chestRx,
    ry: chestRy,
    rz: chestRz,
  };
  const headXform = {
    tx: chestShiftX * 0.9,
    ty: 170 - figureCenterY,
    tz: 5,
    rx: clamp(-pitch * 0.12 + 4, -8, 12),
    ry: twist * 0.25,
    rz: -chestRoll * 0.35,
  };

  const headMesh = createBoxMesh(44, 56, 50);
  const chestMesh = createTaperedWedgeBox(92, 54, 72, 42, 88);
  const pelvisMesh = createTaperedWedgeBox(72, 44, 82, 48, 54);

  const fillOpacity = forTemplate ? 0.45 : 0.88;
  const strokeWidth = forTemplate ? 2.4 : 1.75;

  // Ground reference ellipse + subtle center plumb line
  const groundY = showLimbs ? -168 - figureCenterY : -52 - figureCenterY;
  const groundPts = [];
  const gr = showLimbs ? 92 : 76;
  for (let i = 0; i < 48; i += 1) {
    const a = (i / 48) * Math.PI * 2;
    groundPts.push(cam.project({ x: Math.cos(a) * gr, y: groundY, z: Math.sin(a) * gr }));
  }
  const plumbTop = cam.project(transformPoint({ x: 0, y: 42, z: 27 }, chestXform));
  const plumbBase = cam.project({ x: 0, y: groundY, z: 0 });

  const renderQueue = [];
  function pushPart(centerWorld, svgFn, depthBias = 0) {
    renderQueue.push({
      depth: cam.project(centerWorld).depth + depthBias,
      svg: svgFn(),
    });
  }

  // Spine/waist bridge tucked cleanly between pelvis & ribcage
  const pelvisTopW = transformPoint({ x: 0, y: 18, z: 0 }, pelvisXform);
  const chestBotW = transformPoint({ x: 0, y: -34, z: 0 }, chestXform);
  const waistSeg = segmentToCylinderTransform(pelvisTopW, chestBotW);
  const waistCyl = projectTaperedCylinder({
    rTop: 15,
    rBot: 17,
    height: Math.max(12, waistSeg.length),
    rings: [],
    segments: 40,
    xform: waistSeg.xform,
    cam,
  });
  pushPart(waistSeg.center, () => renderCylinderPart(waistCyl, PALETTES.limb, { showXray, fillOpacity, strokeWidth: strokeWidth * 0.85 }), 4);

  // Neck bridge
  const chestTopW = transformPoint({ x: 0, y: 36, z: -2 }, chestXform);
  const headBotW = transformPoint({ x: 0, y: -20, z: -2 }, headXform);
  const neckSeg = segmentToCylinderTransform(chestTopW, headBotW);
  const neckCyl = projectTaperedCylinder({
    rTop: 12.5,
    rBot: 15,
    height: Math.max(14, neckSeg.length),
    rings: [],
    segments: 36,
    xform: neckSeg.xform,
    cam,
  });
  pushPart(neckSeg.center, () => renderCylinderPart(neckCyl, PALETTES.limb, { showXray, fillOpacity, strokeWidth: strokeWidth * 0.85 }), 4);

  // Core 3 Major Block Boxes
  const pelvisProj = projectPolyMesh(pelvisMesh, cam, pelvisXform);
  pushPart({ x: pelvisXform.tx, y: pelvisXform.ty, z: pelvisXform.tz }, () =>
    renderPolyPart('pelvis', pelvisProj, cam, pelvisXform, PALETTES.pelvis, { showXray, fillOpacity, strokeWidth })
  );

  const chestProj = projectPolyMesh(chestMesh, cam, chestXform);
  pushPart({ x: chestXform.tx, y: chestXform.ty, z: chestXform.tz }, () =>
    renderPolyPart('chest', chestProj, cam, chestXform, PALETTES.chest, { showXray, fillOpacity, strokeWidth })
  );

  const headProj = projectPolyMesh(headMesh, cam, headXform);
  pushPart({ x: headXform.tx, y: headXform.ty, z: headXform.tz }, () =>
    renderPolyPart('head', headProj, cam, headXform, PALETTES.head, { showXray, fillOpacity, strokeWidth })
  );

  // Optional Articulated Cylinder Limbs anchored cleanly to ribcage shoulders & pelvis sockets
  if (showLimbs) {
    const shoulderL = transformPoint({ x: -53, y: 34, z: 0 }, chestXform);
    const shoulderR = transformPoint({ x: 53, y: 34, z: 0 }, chestXform);
    const elbowL = transformPoint({ x: -64, y: -24, z: -8 }, chestXform);
    const elbowR = transformPoint({ x: 68, y: -22, z: 6 }, chestXform);
    const wristL = transformPoint({ x: -56, y: -74, z: 16 }, chestXform);
    const wristR = transformPoint({ x: 56, y: -56, z: 24 }, chestXform);

    const hipL = transformPoint({ x: -27, y: -28, z: -1 }, pelvisXform);
    const hipR = transformPoint({ x: 27, y: -28, z: -1 }, pelvisXform);
    const kneeL = { x: -34 + pelvisShiftX * 0.4, y: -92 - figureCenterY, z: 14 };
    const kneeR = { x: 22 + pelvisShiftX * 0.4, y: -92 - figureCenterY, z: 2 };
    const ankleL = { x: -32 + pelvisShiftX * 0.2, y: groundY + 10, z: -4 };
    const ankleR = { x: 24 + pelvisShiftX * 0.2, y: groundY + 10, z: 10 };

    const limbSpecs = [
      { a: shoulderL, b: elbowL, rTop: 13.5, rBot: 10.5, bias: 2 },
      { a: elbowL, b: wristL, rTop: 10, rBot: 7, bias: 0 },
      { a: shoulderR, b: elbowR, rTop: 13.5, rBot: 10.5, bias: 2 },
      { a: elbowR, b: wristR, rTop: 10, rBot: 7, bias: 0 },
      { a: hipL, b: kneeL, rTop: 19, rBot: 13, bias: 6 },
      { a: kneeL, b: ankleL, rTop: 12.5, rBot: 8, bias: 0 },
      { a: hipR, b: kneeR, rTop: 19, rBot: 13, bias: 6 },
      { a: kneeR, b: ankleR, rTop: 12.5, rBot: 8, bias: 0 },
    ];

    for (const segSpec of limbSpecs) {
      const seg = segmentToCylinderTransform(segSpec.a, segSpec.b);
      const cyl = projectTaperedCylinder({
        rTop: segSpec.rTop,
        rBot: segSpec.rBot,
        height: seg.length,
        rings: [0.5],
        segments: 36,
        xform: seg.xform,
        cam,
      });
      pushPart(
        seg.center,
        () =>
          renderCylinderPart(cyl, PALETTES.limb, {
            showXray,
            fillOpacity: fillOpacity * 0.94,
            strokeWidth: strokeWidth * 0.88,
          }),
        segSpec.bias
      );
    }

    // Joint Ball Cues (Shoulders, Elbows, Knees, Ankles)
    const joints = [shoulderL, shoulderR, elbowL, elbowR, kneeL, kneeR];
    for (const jPos of joints) {
      const jp = cam.project(jPos);
      const r = clamp((jp.scale * 7.5), 3.2, 12);
      pushPart(jPos, () =>
        `<circle cx="${fmt(jp.x)}" cy="${fmt(jp.y)}" r="${fmt(r)}" fill="#ffffff" fill-opacity="${fillOpacity}" stroke="${PALETTES.limb.stroke}" stroke-width="${(strokeWidth * 0.85).toFixed(2)}"/>`
      );
    }
  }

  // True painter's sort: farthest first, nearest last
  renderQueue.sort((a, b) => b.depth - a.depth);

  const bgRect = forTemplate
    ? `<rect width="${width}" height="${height}" fill="#ffffff"/>`
    : '';
  const groundSvg = [
    `<path d="${pointsToSvgPath(groundPts, true)}" fill="#94a3b8" fill-opacity="0.12" stroke="#64748b" stroke-opacity="0.35" stroke-width="${forTemplate ? 1.8 : 1.2}" stroke-dasharray="6 4"/>`,
    `<line x1="${fmt(plumbTop.x)}" y1="${fmt(plumbTop.y)}" x2="${fmt(plumbBase.x)}" y2="${fmt(plumbBase.y)}" stroke="#94a3b8" stroke-opacity="0.38" stroke-width="${forTemplate ? 1.6 : 1.1}" stroke-dasharray="4 4"/>`,
    `<circle cx="${fmt(plumbBase.x)}" cy="${fmt(plumbBase.y)}" r="${forTemplate ? 4.5 : 3}" fill="#64748b" fill-opacity="0.45"/>`,
  ].join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" class="block-mannequin-svg" role="img" aria-label="交互式人体三大体块3D积木盒">${bgRect}${groundSvg}${renderQueue.map((item) => item.svg).join('')}</svg>`;
}

/**
 * Mounts the interactive offline 3D Block Mannequin Widget into `container`.
 */
export function mountBlockMannequinWidget(container, { onSendToCanvas } = {}) {
  if (!container) return { destroy() {} };

  const state = { ...DEFAULT_STATE };
  let activePresetId = BLOCK_POSE_PRESETS[2].id;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  container.innerHTML = `
    <div class="block-widget-layout">
      <div class="block-widget-stage-col">
        <div class="block-widget-stage" data-block-stage="true" tabindex="0" aria-label="3D积木人偶舞台，可拖拽360度旋转">
          <div class="block-widget-svg-mount" data-block-svg-mount="true"></div>
          <div class="block-widget-hud-top">
            <div class="block-color-key">
              <span class="block-key-chip"><i class="dot-head"></i>头</span>
              <span class="block-key-chip"><i class="dot-chest"></i>胸腔</span>
              <span class="block-key-chip"><i class="dot-pelvis"></i>骨盆</span>
            </div>
            ${infoTip(
              'block-widget-help',
              '查看积木盒操作说明',
              '拖动画面可 360° 旋转视角（浅色为正面、深色为侧面）；用右侧滑杆拧出肩胯反倾后，点击「垫入画板当底图」即可直接临摹。'
            )}
          </div>
          <div class="block-widget-angle-pill" data-block-angle-readout="true"></div>
        </div>
      </div>

      <div class="block-widget-controls-col">
        <div class="block-widget-presets" role="group" aria-label="常用体块视角预设">
          ${BLOCK_POSE_PRESETS.map(
            (p) =>
              `<button type="button" class="block-preset-btn ${p.id === activePresetId ? 'active' : ''}" data-block-preset="${p.id}">${p.label}</button>`
          ).join('')}
        </div>

        <div class="block-sliders-stack">
          <label class="block-slider-row" for="block-slider-roll">
            <span class="block-slider-name">胸倾</span>
            <input id="block-slider-roll" type="range" min="-22" max="22" step="1" value="${state.chestRoll}">
            <output for="block-slider-roll" data-out="chestRoll">${state.chestRoll}°</output>
          </label>

          <label class="block-slider-row" for="block-slider-twist">
            <span class="block-slider-name">扭转</span>
            <input id="block-slider-twist" type="range" min="-45" max="45" step="1" value="${state.twist}">
            <output for="block-slider-twist" data-out="twist">${state.twist}°</output>
          </label>

          <label class="block-slider-row" for="block-slider-pitch">
            <span class="block-slider-name">俯仰</span>
            <input id="block-slider-pitch" type="range" min="-45" max="55" step="1" value="${state.pitch}">
            <output for="block-slider-pitch" data-out="pitch">${state.pitch}°</output>
          </label>
        </div>

        <div class="block-toggles-row">
          <label class="checkbox-pill">
            <input type="checkbox" id="block-toggle-limbs" ${state.showLimbs ? 'checked' : ''}>
            <span>四肢</span>
          </label>
          <label class="checkbox-pill">
            <input type="checkbox" id="block-toggle-xray" ${state.showXray ? 'checked' : ''}>
            <span>透视线</span>
          </label>
          <button type="button" class="btn btn-ghost btn-sm" data-block-reset="true" title="重置视角">${icon('rotate')}<span>重置</span></button>
        </div>

        <button type="button" class="btn btn-primary block-send-btn" data-block-send-canvas="true">
          ${icon('pen-tool')}<span>垫入画板当底图</span>
        </button>
      </div>
    </div>
  `;

  const stage = container.querySelector('[data-block-stage]');
  const svgMount = container.querySelector('[data-block-svg-mount]');
  const angleReadout = container.querySelector('[data-block-angle-readout]');
  const rollInput = container.querySelector('#block-slider-roll');
  const twistInput = container.querySelector('#block-slider-twist');
  const pitchInput = container.querySelector('#block-slider-pitch');
  const limbsInput = container.querySelector('#block-toggle-limbs');
  const xrayInput = container.querySelector('#block-toggle-xray');

  function syncUI() {
    if (svgMount) {
      svgMount.innerHTML = renderBlockMannequinSvg(state, { width: 560, height: 440 });
    }
    if (angleReadout) {
      angleReadout.textContent = `水平 ${Math.round(state.yaw)}° · 俯仰 ${Math.round(state.pitch)}°`;
    }
    if (rollInput) rollInput.value = String(state.chestRoll);
    if (twistInput) twistInput.value = String(state.twist);
    if (pitchInput) pitchInput.value = String(state.pitch);
    if (limbsInput) limbsInput.checked = state.showLimbs;
    if (xrayInput) xrayInput.checked = state.showXray;

    const outRoll = container.querySelector('[data-out="chestRoll"]');
    const outTwist = container.querySelector('[data-out="twist"]');
    const outPitch = container.querySelector('[data-out="pitch"]');
    if (outRoll) outRoll.textContent = `${state.chestRoll}°`;
    if (outTwist) outTwist.textContent = `${state.twist}°`;
    if (outPitch) outPitch.textContent = `${state.pitch}°`;

    container.querySelectorAll('[data-block-preset]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.blockPreset === activePresetId);
    });
  }

  function applyPreset(presetId) {
    const preset = BLOCK_POSE_PRESETS.find((p) => p.id === presetId) || BLOCK_POSE_PRESETS[0];
    Object.assign(state, preset.state);
    activePresetId = preset.id;
    syncUI();
  }

  const onPointerDown = (e) => {
    if (e.target.closest('button, .info-tip-wrap, .info-tip-popover')) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    stage.setPointerCapture?.(e.pointerId);
    stage.classList.add('is-orbiting');
  };

  const onPointerMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    state.yaw = Math.round(wrapYaw(state.yaw + dx * 0.65));
    state.pitch = Math.round(clamp(state.pitch + dy * 0.45, -45, 55));
    activePresetId = '';
    syncUI();
  };

  const onPointerUp = () => {
    dragging = false;
    stage.classList.remove('is-orbiting');
  };

  const onKeyDown = (e) => {
    const step = e.shiftKey ? 15 : 6;
    let handled = true;
    if (e.key === 'ArrowLeft') state.yaw = Math.round(wrapYaw(state.yaw - step));
    else if (e.key === 'ArrowRight') state.yaw = Math.round(wrapYaw(state.yaw + step));
    else if (e.key === 'ArrowUp') state.pitch = Math.round(clamp(state.pitch + step, -45, 55));
    else if (e.key === 'ArrowDown') state.pitch = Math.round(clamp(state.pitch - step, -45, 55));
    else handled = false;
    if (handled) {
      e.preventDefault();
      activePresetId = '';
      syncUI();
    }
  };

  stage?.addEventListener('pointerdown', onPointerDown);
  stage?.addEventListener('pointermove', onPointerMove);
  stage?.addEventListener('pointerup', onPointerUp);
  stage?.addEventListener('pointercancel', onPointerUp);
  stage?.addEventListener('keydown', onKeyDown);

  const onClick = async (e) => {
    const presetBtn = e.target.closest('[data-block-preset]');
    if (presetBtn) {
      applyPreset(presetBtn.dataset.blockPreset);
      return;
    }

    if (e.target.closest('[data-block-reset]')) {
      applyPreset(BLOCK_POSE_PRESETS[2].id);
      return;
    }

    if (e.target.closest('[data-block-send-canvas]')) {
      if (typeof onSendToCanvas === 'function') {
        const svgStr = renderBlockMannequinSvg(state, { width: 1200, height: 900, forCanvasTemplate: true });
        const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;
        const presetLabel = BLOCK_POSE_PRESETS.find((p) => p.id === activePresetId)?.label;
        const label = presetLabel || `3D体块 (${Math.round(state.yaw)}°/${Math.round(state.pitch)}°)`;
        await onSendToCanvas(dataUrl, label);
      }
    }
  };

  const onInput = (e) => {
    if (e.target === rollInput) {
      state.chestRoll = Number(rollInput.value);
      activePresetId = '';
      syncUI();
    } else if (e.target === twistInput) {
      state.twist = Number(twistInput.value);
      activePresetId = '';
      syncUI();
    } else if (e.target === pitchInput) {
      state.pitch = Number(pitchInput.value);
      activePresetId = '';
      syncUI();
    }
  };

  const onChange = (e) => {
    if (e.target === limbsInput) {
      state.showLimbs = limbsInput.checked;
      syncUI();
    } else if (e.target === xrayInput) {
      state.showXray = xrayInput.checked;
      syncUI();
    }
  };

  container.addEventListener('click', onClick);
  container.addEventListener('input', onInput);
  container.addEventListener('change', onChange);

  syncUI();

  return {
    destroy() {
      stage?.removeEventListener('pointerdown', onPointerDown);
      stage?.removeEventListener('pointermove', onPointerMove);
      stage?.removeEventListener('pointerup', onPointerUp);
      stage?.removeEventListener('pointercancel', onPointerUp);
      stage?.removeEventListener('keydown', onKeyDown);
      container.removeEventListener('click', onClick);
      container.removeEventListener('input', onInput);
      container.removeEventListener('change', onChange);
    },
  };
}
