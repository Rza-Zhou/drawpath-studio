/**
 * DrawPath Studio · Declarative Teaching Diagram Renderer
 * Replaces raw inline `<svg><image href="..."/></svg>` hacks with semantic,
 * responsive HTML/CSS diagram cards, crisp transparent WebP plates, exact math SVGs,
 * accessible modal lightbox zoom, and 1-click pinning to the canvas reference board.
 */

import { icon, infoTip } from './icons.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const TONE_CLASSES = {
  blue: 'diagram-tone-blue',
  red: 'diagram-tone-red',
  green: 'diagram-tone-green',
  ink: 'diagram-tone-ink',
};

/**
 * Renders a lesson's Step 1 structured diagram deck into clean responsive HTML.
 * @param {Object|null} spec - Entry from LESSON_DIAGRAM_MANIFEST
 * @param {Object} options
 * @param {string} [options.customDiagramUrl] - User-uploaded custom artist replacement image
 * @param {string} [options.fallbackSvg] - Legacy fallback SVG string if lesson not in manifest
 * @param {string} [options.lessonTitle]
 * @returns {string}
 */
export function renderLessonDiagramHTML(spec, { customDiagramUrl = '', fallbackSvg = '', lessonTitle = '' } = {}) {
  if (customDiagramUrl) {
    return `
      <div class="diagram-deck diagram-deck-custom">
        <div class="diagram-custom-stage">
          <img
            src="${escapeHtml(customDiagramUrl)}"
            alt="${escapeHtml(lessonTitle)} 自定义画师示意图"
            class="custom-diagram-img"
            decoding="async"
          >
        </div>
        <div class="diagram-custom-actions">
          <button type="button" class="btn btn-sm" data-diagram-zoom="custom" data-zoom-src="${escapeHtml(customDiagramUrl)}" data-zoom-title="${escapeHtml(lessonTitle)} · 自定义画师图">${icon('zoom-in')} 放大查看</button>
          <button type="button" class="btn btn-sm" data-diagram-pin="${escapeHtml(customDiagramUrl)}" data-pin-label="${escapeHtml(lessonTitle)} 自定义参考">${icon('pin')} 钉入参考小窗</button>
        </div>
      </div>
    `;
  }

  if (!spec) {
    return `<div class="cheatsheet-svg-wrap">${fallbackSvg || ''}</div>`;
  }

  const creditTipHtml = spec.credit
    ? `<span class="diagram-credit-label">图源 ${infoTip(
        `diagram-credit-${spec.lessonId || 'deck'}`,
        '查看参考图来源与版权授权',
        escapeHtml(spec.credit)
      )}</span>`
    : '';

  // Case 1: Procedural exact mathematical SVG (core-1..2)
  if (spec.layout === 'procedural' && typeof spec.renderSvg === 'function') {
    const svgMarkup = spec.renderSvg();
    return `
      <div class="diagram-deck diagram-deck-procedural" data-source-type="${escapeHtml(spec.sourceType || 'procedural')}">
        <div class="diagram-deck-bar">
          ${creditTipHtml || '<span></span>'}
          <button type="button" class="diagram-action-btn" data-diagram-zoom="procedural" data-zoom-title="${escapeHtml(spec.title || lessonTitle)}" title="放大查看">${icon('zoom-in')} 放大</button>
        </div>
        <div class="diagram-svg-surface" data-diagram-zoom-source="procedural">
          ${svgMarkup}
        </div>
      </div>
    `;
  }

  // Case 2: Multi-panel studio references, anatomical plates & hybrid math SVG cards
  const panels = Array.isArray(spec.panels) ? spec.panels : [];
  const cols = spec.columns || Math.min(3, Math.max(1, panels.length));

  const panelsHtml = panels
    .map((panel) => {
      const toneClass = TONE_CLASSES[panel.tone] || TONE_CLASSES.blue;
      const wideClass = panel.wide ? ' diagram-panel-wide' : '';
      const panelTitle = `${spec.title || lessonTitle} · ${panel.badge || ''}`;
      let mediaHtml = '';
      let pinBtnHtml = '';

      if (panel.kind === 'image' && panel.imageUrl) {
        const wAttr = panel.width ? `width="${panel.width}"` : '';
        const hAttr = panel.height ? `height="${panel.height}"` : '';
        mediaHtml = `
          <div class="diagram-plate-stage" data-panel-id="${escapeHtml(panel.id || '')}">
            <img
              src="${escapeHtml(panel.imageUrl)}"
              alt="${escapeHtml(panel.alt || panelTitle)}"
              ${wAttr} ${hAttr}
              decoding="async"
              class="diagram-plate-img"
            >
          </div>
        `;
        pinBtnHtml = `<button type="button" class="diagram-mini-btn" data-diagram-pin="${escapeHtml(panel.imageUrl)}" data-pin-label="${escapeHtml(panel.badge || lessonTitle)}" title="钉到画板角落悬浮参考窗">${icon('pin')} 参考窗</button>`;
      } else if (panel.kind === 'svg' && typeof panel.renderSvg === 'function') {
        mediaHtml = `
          <div class="diagram-plate-stage diagram-plate-stage-svg" data-panel-id="${escapeHtml(panel.id || '')}" data-diagram-zoom-source="${escapeHtml(panel.id || '')}">
            ${panel.renderSvg()}
          </div>
        `;
      }

      const zoomBtnAttrs =
        panel.kind === 'image' && panel.imageUrl
          ? `data-diagram-zoom="image" data-zoom-src="${escapeHtml(panel.imageUrl)}" data-zoom-title="${escapeHtml(panelTitle)}" data-zoom-caption="${escapeHtml(panel.caption || '')}"`
          : `data-diagram-zoom="panel-svg" data-zoom-panel-id="${escapeHtml(panel.id || '')}" data-zoom-title="${escapeHtml(panelTitle)}" data-zoom-caption="${escapeHtml(panel.caption || '')}"`;

      return `
        <figure class="diagram-panel ${toneClass}${wideClass}">
          <div class="diagram-panel-header">
            <span class="diagram-panel-badge">${escapeHtml(panel.badge || '')}</span>
            <div class="diagram-panel-actions">
              ${pinBtnHtml}
              <button type="button" class="diagram-mini-btn" ${zoomBtnAttrs} title="放大查看">${icon('zoom-in')} 放大</button>
            </div>
          </div>
          ${mediaHtml}
          ${panel.caption ? `<figcaption class="diagram-panel-caption">${escapeHtml(panel.caption)}</figcaption>` : ''}
        </figure>
      `;
    })
    .join('');

  const multiDeckHtml = `
    <div class="diagram-deck diagram-deck-multi" data-source-type="${escapeHtml(spec.sourceType || 'studio-ref')}">
      ${creditTipHtml ? `<div class="diagram-deck-bar">${creditTipHtml}</div>` : ''}
      <div class="diagram-panels-grid diagram-cols-${cols}">
        ${panelsHtml}
      </div>
    </div>
  `;

  if (spec.studioDeck?.widgetId) {
    const deck = spec.studioDeck;
    const lessonKey = String(spec.lessonId || 'deck').replace(/[^a-z0-9_-]/gi, '-');
    const models = Array.isArray(deck.sketchfabModels) ? deck.sketchfabModels : [];
    const hasSketchfab = models.length > 0;
    const firstModel = models[0] || null;
    const modelPillsHtml = models
      .map(
        (m, idx) => `
          <button
            type="button"
            class="diagram-variant-btn ${idx === 0 ? 'active' : ''}"
            data-model-uid="${escapeHtml(m.uid)}"
            data-model-preset="${escapeHtml(m.id)}"
            data-model-label="${escapeHtml(m.label)}"
          >${escapeHtml(m.label)}</button>
        `
      )
      .join('');

    const widgetTabId = `studio-tab-${lessonKey}-widget`;
    const model3dTabId = `studio-tab-${lessonKey}-3d`;
    const platesTabId = `studio-tab-${lessonKey}-plates`;

    return `
      <div class="block-studio-tabs" data-studio-deck="${escapeHtml(deck.widgetId)}">
        <div class="block-studio-tablist" role="tablist" aria-label="视图切换">
          <button type="button" role="tab" id="${escapeHtml(widgetTabId)}" class="block-studio-tab" aria-selected="true" tabindex="0" data-block-deck-tab="widget">${icon(deck.widgetTabIcon || 'cube')}<span>${escapeHtml(deck.widgetTabLabel || '3D 交互模型')}</span></button>
          ${hasSketchfab ? `<button type="button" role="tab" id="${escapeHtml(model3dTabId)}" class="block-studio-tab" aria-selected="false" tabindex="-1" data-block-deck-tab="3d">${icon('globe')}<span>3D 切面模型</span></button>` : ''}
          <button type="button" role="tab" id="${escapeHtml(platesTabId)}" class="block-studio-tab" aria-selected="false" tabindex="-1" data-block-deck-tab="plates">${icon('layers')}<span>${escapeHtml(deck.platesTabLabel || '对照图解')}</span></button>
        </div>

        <div role="tabpanel" aria-labelledby="${escapeHtml(widgetTabId)}" class="block-studio-panel" data-block-deck-panel="widget">
          <div class="block-widget-host" data-block-widget-host="true"></div>
        </div>

        ${
          hasSketchfab
            ? `
        <div role="tabpanel" aria-labelledby="${escapeHtml(model3dTabId)}" class="block-studio-panel" data-block-deck-panel="3d" hidden>
          <div class="block-inline-3d-bar">
            <div class="diagram-variant-pills" role="group" aria-label="切换 3D 切面人体模型">
              ${modelPillsHtml}
            </div>
            <div class="block-inline-3d-actions">
              ${infoTip(
                `studio-3d-tip-${lessonKey}`,
                '查看 3D 切面模型提示',
                '在线 360° 旋转观察块面转折；截屏后回画板 Ctrl+V 即可贴入参考窗。'
              )}
              <button type="button" class="btn btn-sm" data-open-modal-uid="${escapeHtml(firstModel.uid)}" data-open-modal-preset="${escapeHtml(firstModel.id)}">${icon('zoom-in')}<span>大图舱</span></button>
            </div>
          </div>
          <div class="block-inline-3d-stage" data-inline-stage="true" data-default-uid="${escapeHtml(firstModel.uid)}" data-default-label="${escapeHtml(firstModel.label)}"></div>
        </div>`
            : ''
        }

        <div role="tabpanel" aria-labelledby="${escapeHtml(platesTabId)}" class="block-studio-panel" data-block-deck-panel="plates" hidden>
          ${multiDeckHtml}
        </div>
      </div>
    `;
  }

  return multiDeckHtml;
}
