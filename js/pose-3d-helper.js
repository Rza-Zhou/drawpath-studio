/**
 * DrawPath Studio · 画路工坊
 * Sketchfab 真实画师 3D 模型检索与嵌入 + 外部 3D 摆姿工具联动模块
 * （坚持使用真实画师/解剖 3D 资产，不使用程序拼接几何体）
 */

const SKETCHFAB_UID_CACHE_KEY = 'drawpath-sketchfab-uid-cache-v2';

export const LOCKED_3D_MODELS = [
  {
    id: 'zeraora-kemono',
    title: '捷拉奥拉 Zeraora（日系电猫 · Kemono 结构标杆）',
    track: 'furry',
    lessonIds: ['furry-1', 'furry-2', 'furry-3', 'furry-4', 'furry-5', 'furry-6', 'furry-7', 'furry-8'],
    uid: '',
    searchQuery: 'Zeraora',
    preferredAuthor: 'teru_nakabashi',
    tip: '观察日系 Kemono 标准短圆猫吻、大漏斗耳、厚肉球蓝指豆与 Z 字反关节腿的 3D 穿插。',
  },
  {
    id: 'kemono-base-mesh',
    title: '日系 Kemono 兽人全身素体 (Kemono Base Mesh)',
    track: 'furry',
    lessonIds: ['furry-1', 'furry-3', 'furry-6', 'furry-7', 'furry-8'],
    uid: '',
    searchQuery: 'Furry Kemono Base',
    tip: '无毛发遮挡的日系兽人素体，适合转仰俯视角观察吻部梯形与反关节腿比例。',
  },
  {
    id: 'kemono-fox-model',
    title: '日系狐狼兽人角色与大尾巴 (Kemono Fox)',
    track: 'furry',
    lessonIds: ['furry-3', 'furry-4', 'furry-5', 'furry-8'],
    uid: '',
    searchQuery: 'kemono fox',
    tip: '观察耳座朝向、腮毛簇状概括与蓬松大尾巴顺脊柱延出的 S 型体积。',
  },
  {
    id: 'wolf-skull-3d',
    title: '犬科/狼头骨 3D 解剖 (Wolf Skull)',
    track: 'furry',
    lessonIds: ['furry-1', 'furry-2', 'furry-4'],
    uid: '',
    searchQuery: 'wolf skull',
    tip: '真实犬科头骨扫描：看清颅骨球到鼻梁的「额鼻台阶 (Stop)」与下颌咬合轴。',
  },
  {
    id: 'anime-head-basemesh',
    title: '二次元标准头部素体 (Anime Head Base Mesh)',
    track: 'anime',
    lessonIds: ['anime-1', 'anime-2', 'anime-3', 'anime-4', 'anime-5'],
    uid: '',
    searchQuery: 'Anime Head Base Mesh',
    tip: '转到 3/4 侧面观察远侧眼框的横向透视压缩、柔和下颌线与微突鼻尖。',
  },
  {
    id: 'anime-body-basemesh',
    title: '二次元全身比例素体 (Anime Body Base Mesh)',
    track: 'anime',
    lessonIds: ['anime-6', 'anime-7', 'anime-8'],
    uid: '',
    searchQuery: 'Anime female base mesh',
    tip: '观察日系 6.5~7 头身颈肩斜方肌过渡、锁骨窝与修长四肢体积。',
  },
];

export const CURATED_3D_MODELS = [
  {
    id: 'box-skeleton-male',
    title: '盒框骨骼比例 · 男',
    track: 'figure',
    lessonIds: ['figure-3', 'figure-2'],
    uid: '235e81373e37431bb915d1ce9f6dc6ea',
    searchQuery: 'Simplifed Male Skeleton For Artists',
    tip: '半透明头胸胯比例盒套在骨架上，旋转即可看清骨骼如何撑起三大方盒。',
  },
  {
    id: 'planar-male-body',
    title: '男体几何切面',
    track: 'figure',
    lessonIds: ['figure-3', 'figure-1', 'figure-4', 'figure-7', 'figure-8'],
    uid: '99b9bb630471409e940769a0c5c8cd35',
    searchQuery: 'Male planar anatomy',
    tip: '高人气平面几何切面素体，直观分辨躯干与四肢的正、侧、顶朝向折面。',
  },
  {
    id: 'planar-female-body',
    title: '女体几何切面',
    track: 'figure',
    lessonIds: ['figure-3', 'figure-8'],
    uid: 'fef13ff052c94d5a8a89729128debd2a',
    searchQuery: 'Female planar anatomy',
    tip: '对比女体窄胸腔盒与宽骨盆盒的平面转折和斜率变化。',
  },
  {
    id: 'artist-mannequin-grid',
    title: '红白分块人偶',
    track: 'figure',
    lessonIds: ['figure-3', 'figure-1', 'figure-4'],
    uid: '6a372c49bf654bb7a1393c53b0aafee6',
    searchQuery: 'Female Mannequin For Artists',
    tip: '白色躯干配红色中腹/骨盆网格与关节球，最适合练习腰腹扭转与透视线。',
  },
  {
    id: 'lowpoly-box-male',
    title: '纯白方块男体',
    track: 'figure',
    lessonIds: ['figure-3', 'figure-4'],
    uid: 'e77fc5c340c044b881d0ec655d2517ad',
    searchQuery: 'LOW POLY BOX PLANAR MALE BODY',
    tip: '极简方块体块构成的人体起手型参考，抓大方向毫不迷路。',
  },
  {
    id: 'asaro-head-planes',
    title: 'Asaro 头部块面',
    track: 'core',
    lessonIds: ['core-6', 'core-7', 'core-8'],
    uid: '',
    searchQuery: 'Asaro Head',
    tip: '将复杂人脸归纳为几何折面，适合练习明暗交界线与二分阴影切分。',
  },
  {
    id: 'loomis-head-3d',
    title: 'Loomis 十字头球',
    track: 'core',
    lessonIds: ['core-4', 'core-5'],
    uid: '',
    searchQuery: 'Loomis head',
    tip: '自由旋转俯仰视角，观察十字纬线弧度与颞部侧面切圆变化。',
  },
  {
    id: 'figure-hand-3d',
    title: '手部块面解剖',
    track: 'figure',
    lessonIds: ['figure-5'],
    uid: '',
    searchQuery: 'hand anatomy reference',
    tip: '旋转手掌观察五边形掌盒厚度、大鱼际三角垫与指节弧拱。',
  },
  {
    id: 'figure-foot-3d',
    title: '足部楔形解剖',
    track: 'figure',
    lessonIds: ['figure-6'],
    uid: '',
    searchQuery: 'foot anatomy',
    tip: '旋转观察足部三角楔形、内高外低脚踝斜角与足弓承重面。',
  },
];

export const EXTERNAL_3D_POSE_SITES = [
  {
    id: 'posemaniacs',
    name: 'Posemaniacs',
    badge: '肌肉与30秒速写',
    url: 'https://www.posemaniacs.com/ja/poses',
    desc: '经典 3D 人体肌肉解剖姿势库，支持多角度旋转与 30 秒速写倒计时。',
  },
  {
    id: 'posemyart',
    name: 'PoseMy.Art',
    badge: '动漫素体摆姿',
    url: 'https://posemy.art/app/?lang=ja',
    desc: '内置日系动漫比例人偶、手势预设与丰富动作模板，可自由拧关节角度。',
  },
  {
    id: 'justsketchme',
    name: 'JustSketch.me',
    badge: '多光源几何体块人',
    url: 'https://app.justsketch.me/',
    desc: '支持动漫人/体块人偶与打光透视调整，摆好动作截图 Ctrl+V 即可进画板。',
  },
];

function readUidCache() {
  try {
    const raw = globalThis?.localStorage?.getItem(SKETCHFAB_UID_CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeUidCache(cache) {
  try {
    globalThis?.localStorage?.setItem(SKETCHFAB_UID_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore quota or storage restriction errors
  }
}

export function getCachedPresetUid(presetId) {
  if (!presetId) return '';
  const cache = readUidCache();
  const val = cache[presetId];
  return parseSketchfabUid(val);
}

export function setCachedPresetUid(presetId, uid) {
  const clean = parseSketchfabUid(uid);
  if (!presetId || !clean) return;
  const cache = readUidCache();
  cache[presetId] = clean;
  writeUidCache(cache);
}

export function parseSketchfabUid(input) {
  const raw = String(input || '').trim();
  if (!raw) return '';
  if (/^[0-9a-f]{32}$/i.test(raw)) return raw.toLowerCase();

  // Matches https://sketchfab.com/3d-models/slug-<32hex> or /models/<32hex>
  const modelsMatch = raw.match(/\/models\/([0-9a-f]{32})\b/i);
  if (modelsMatch) return modelsMatch[1].toLowerCase();

  const slugMatch = raw.match(/([0-9a-f]{32})(?:[/?#]|$)/i);
  if (slugMatch) return slugMatch[1].toLowerCase();

  return '';
}

export function buildSketchfabEmbedUrl(uid) {
  const cleanUid = parseSketchfabUid(uid) || String(uid || '').trim();
  if (!cleanUid) return '';
  return `https://sketchfab.com/models/${encodeURIComponent(cleanUid)}/embed?autostart=1&ui_infos=0&ui_watermark=0&dnt=1`;
}

export function buildSketchfabSearchPageUrl(query) {
  return `https://sketchfab.com/search?q=${encodeURIComponent(String(query || '').trim())}&type=models`;
}

function pickThumbnailUrl(item) {
  const images = item?.thumbnails?.images;
  if (!Array.isArray(images) || images.length === 0) return '';
  const sorted = [...images].sort((a, b) => (b.width || 0) - (a.width || 0));
  const medium = sorted.find((img) => (img.width || 0) <= 640 && (img.width || 0) >= 200);
  return (medium || sorted[sorted.length - 1] || sorted[0])?.url || '';
}

export async function searchSketchfabModels(query, { preferredAuthor = '', limit = 6 } = {}) {
  const cleanQuery = String(query || '').trim();
  if (!cleanQuery) return [];

  const apiUrl = `https://api.sketchfab.com/v3/search?type=models&q=${encodeURIComponent(cleanQuery)}&restricted=false`;
  const response = await fetch(apiUrl, { headers: { Accept: 'application/json' } });
  if (!response.ok) {
    throw new Error(`Sketchfab 搜索失败 (HTTP ${response.status})`);
  }

  const data = await response.json();
  const rawResults = Array.isArray(data?.results) ? data.results : [];
  const prefLower = String(preferredAuthor || '').trim().toLowerCase();

  const scored = rawResults
    .filter((item) => item && item.uid)
    .map((item) => {
      const username = String(item.user?.username || '');
      const displayName = String(item.user?.displayName || '');
      const isPreferredAuthor =
        Boolean(prefLower) &&
        (username.toLowerCase() === prefLower || displayName.toLowerCase() === prefLower);
      const isStaffPick = Boolean(item.staffpickedAt);
      const likeCount = Number(item.likeCount || 0);
      const viewCount = Number(item.viewCount || 0);
      const score =
        (isPreferredAuthor ? 1_000_000 : 0) +
        (isStaffPick ? 50_000 : 0) +
        likeCount * 10 +
        Math.min(viewCount / 100, 5000);

      return {
        uid: String(item.uid).toLowerCase(),
        name: String(item.name || '3D Model'),
        author: displayName || username || 'Sketchfab 画师',
        username,
        thumbUrl: pickThumbnailUrl(item),
        viewerUrl: String(item.viewerUrl || `https://sketchfab.com/3d-models/${item.uid}`),
        likeCount,
        viewCount,
        isStaffPick,
        isPreferredAuthor,
        _score: score,
      };
    });

  scored.sort((a, b) => b._score - a._score);
  return scored.slice(0, limit).map(({ _score, ...rest }) => rest);
}

export async function resolvePresetModel(preset) {
  if (!preset) return null;
  const cachedUid = preset.uid || getCachedPresetUid(preset.id);
  if (cachedUid) {
    return {
      primaryUid: cachedUid,
      candidates: [],
      preset,
    };
  }

  const results = await searchSketchfabModels(preset.searchQuery, {
    preferredAuthor: preset.preferredAuthor || '',
    limit: 6,
  });

  if (results.length > 0) {
    setCachedPresetUid(preset.id, results[0].uid);
    return {
      primaryUid: results[0].uid,
      candidates: results,
      preset,
    };
  }

  return {
    primaryUid: '',
    candidates: [],
    preset,
  };
}

export function getDefaultPresetForLesson(lesson) {
  if (!lesson) return CURATED_3D_MODELS[0];

  const exactMatch = CURATED_3D_MODELS.find(
    (m) => Array.isArray(m.lessonIds) && m.lessonIds.includes(lesson.id)
  );
  if (exactMatch) return exactMatch;

  const trackDefaults = {
    furry: 'zeraora-kemono',
    anime: 'loomis-head-3d',
    figure: 'box-skeleton-male',
    core: 'asaro-head-planes',
  };
  const fallbackId = trackDefaults[lesson.track] || 'asaro-head-planes';
  return CURATED_3D_MODELS.find((m) => m.id === fallbackId) || CURATED_3D_MODELS[0];
}

export function getPresetsForTrack(trackId) {
  if (!trackId || trackId === 'all') return CURATED_3D_MODELS;
  const matching = CURATED_3D_MODELS.filter((m) => m.track === trackId);
  return matching.length > 0 ? matching : CURATED_3D_MODELS.slice(0, 4);
}

export function openCompanion3DWindow(url, name = 'Pose3D') {
  const cleanUrl = String(url || '').trim();
  if (!/^https?:\/\//i.test(cleanUrl)) return null;
  const features = 'width=980,height=780,left=40,top=60,noopener';
  const win = window.open(cleanUrl, `drawpath_3d_${name}`, features);
  if (!win) {
    return window.open(cleanUrl, '_blank', 'noopener,noreferrer');
  }
  return win;
}
