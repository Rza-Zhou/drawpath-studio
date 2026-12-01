/**
 * DrawPath Studio · Shared Offline Interactive 3D Studio Shell
 * Unifies pointer-capture 360° orbit, keyboard arrows, 2x2 presets,
 * accessible sliders & toggles, infoTip hints, and 1200x900 SVG canvas template export.
 */

import { icon, infoTip } from '../icons.js';

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function wrapYaw(deg) {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  if (a === -180) a = 180;
  return a;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Mounts an interactive 3D widget defined by `def` into `container`.
 * @param {HTMLElement} container
 * @param {Object} def
 * @param {{ onSendToCanvas?: (dataUrl: string, label: string) => Promise<void> | void }} [callbacks]
 * @returns {{ destroy: () => void }}
 */
export function mountInteractive3DShell(container, def, { onSendToCanvas } = {}) {
  if (!container || !def || typeof def.renderSvg !== 'function') {
    return { destroy() {} };
  }

  const presets = Array.isArray(def.presets) ? def.presets : [];
  const defaultPreset =
    presets.find((p) => p.id === def.defaultPresetId) || presets[0] || { id: 'default', label: '默认', state: {} };
  let activePresetId = defaultPreset.id;
  const state = { ...(def.initialState || {}), ...(defaultPreset.state || {}) };

  const widgetUid = String(def.id || 'widget').replace(/[^a-z0-9_-]/gi, '-');
  const legend = Array.isArray(def.legend) ? def.legend : [];
  const sliders = Array.isArray(def.sliders) ? def.sliders : [];
  const toggles = Array.isArray(def.toggles) ? def.toggles : [];
  const orbitCfg = {
    allowYaw: true,
    allowPitch: true,
    yawKey: 'yaw',
    pitchKey: 'pitch',
    yawMin: -180,
    yawMax: 180,
    wrapYaw: true,
    pitchMin: -45,
    pitchMax: 55,
    ...(def.orbit || {}),
  };

  const legendHtml =
    legend.length > 0
      ? `<div class="block-color-key">${legend
          .map(
            (chip) =>
              `<span class="block-key-chip"><i class="${escapeHtml(chip.dotClass || 'dot-chest')}"></i>${escapeHtml(chip.label)}</span>`
          )
          .join('')}</div>`
      : '<div></div>';

  const presetsHtml = presets
    .map(
      (p) =>
        `<button type="button" class="block-preset-btn ${p.id === activePresetId ? 'active' : ''}" data-shell-preset="${escapeHtml(p.id)}">${escapeHtml(p.label)}</button>`
    )
    .join('');

  const slidersHtml = sliders
    .map((sl) => {
      const inputId = `w3d-${widgetUid}-sl-${sl.key}`;
      const val = state[sl.key] ?? sl.min ?? 0;
      const unit = sl.unit ?? '°';
      return `
        <label class="block-slider-row" for="${escapeHtml(inputId)}">
          <span class="block-slider-name">${escapeHtml(sl.label)}</span>
          <input id="${escapeHtml(inputId)}" type="range" min="${sl.min}" max="${sl.max}" step="${sl.step ?? 1}" value="${val}" data-shell-slider="${escapeHtml(sl.key)}">
          <output for="${escapeHtml(inputId)}" data-shell-out="${escapeHtml(sl.key)}">${val}${escapeHtml(unit)}</output>
        </label>
      `;
    })
    .join('');

  const togglesHtml = toggles
    .map((tg) => {
      const checked = Boolean(state[tg.key]);
      return `
        <label class="checkbox-pill">
          <input type="checkbox" data-shell-toggle="${escapeHtml(tg.key)}" ${checked ? 'checked' : ''}>
          <span>${escapeHtml(tg.label)}</span>
        </label>
      `;
    })
    .join('');

  container.innerHTML = `
    <div class="block-widget-layout">
      <div class="block-widget-stage-col">
        <div class="block-widget-stage" data-shell-stage="true" tabindex="0" aria-label="${escapeHtml(def.ariaLabel || '3D交互舞台，可拖拽旋转')}">
          <div class="block-widget-svg-mount" data-shell-svg-mount="true"></div>
          <div class="block-widget-hud-top">
            ${legendHtml}
            ${infoTip(
              `w3d-help-${widgetUid}`,
              '查看3D模型操作提示',
              escapeHtml(def.helpText || '拖动画面旋转视角，调好右侧参数后点击「垫入画板当底图」即可描红临摹。')
            )}
          </div>
          <div class="block-widget-angle-pill" data-shell-hud="true"></div>
        </div>
      </div>

      <div class="block-widget-controls-col">
        <div class="block-widget-presets" role="group" aria-label="常用视角预设">
          ${presetsHtml}
        </div>

        <div class="block-sliders-stack">
          ${slidersHtml}
        </div>

        <div class="block-toggles-row">
          ${togglesHtml}
          <button type="button" class="btn btn-ghost btn-sm" data-shell-reset="true" title="重置默认状态">${icon('rotate')}<span>重置</span></button>
        </div>

        <button type="button" class="btn btn-primary block-send-btn" data-shell-send-canvas="true">
          ${icon('pen-tool')}<span>垫入画板当底图</span>
        </button>
      </div>
    </div>
  `;

  const stage = container.querySelector('[data-shell-stage]');
  const svgMount = container.querySelector('[data-shell-svg-mount]');
  const hudEl = container.querySelector('[data-shell-hud]');

  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  function syncUI() {
    if (svgMount) {
      svgMount.innerHTML = def.renderSvg(state, { width: 560, height: 440, forCanvasTemplate: false });
    }
    if (hudEl) {
      hudEl.textContent =
        typeof def.formatAngleHud === 'function'
          ? def.formatAngleHud(state)
          : `水平 ${Math.round(state.yaw || 0)}° · 俯仰 ${Math.round(state.pitch || 0)}°`;
    }

    for (const sl of sliders) {
      const val = state[sl.key] ?? 0;
      const inputEl = container.querySelector(`[data-shell-slider="${sl.key}"]`);
      const outEl = container.querySelector(`[data-shell-out="${sl.key}"]`);
      if (inputEl) inputEl.value = String(val);
      if (outEl) outEl.textContent = `${Math.round(val)}${sl.unit ?? '°'}`;
    }

    for (const tg of toggles) {
      const chk = container.querySelector(`[data-shell-toggle="${tg.key}"]`);
      if (chk) chk.checked = Boolean(state[tg.key]);
    }

    container.querySelectorAll('[data-shell-preset]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.shellPreset === activePresetId);
    });
  }

  function applyPreset(presetId) {
    const preset = presets.find((p) => p.id === presetId) || defaultPreset;
    Object.assign(state, def.initialState || {}, preset.state || {});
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

    if (typeof orbitCfg.onDrag === 'function') {
      orbitCfg.onDrag(state, dx, dy);
    } else {
      if (orbitCfg.allowYaw) {
        const nextYaw = (state[orbitCfg.yawKey] || 0) + dx * 0.65;
        state[orbitCfg.yawKey] = Math.round(
          orbitCfg.wrapYaw ? wrapYaw(nextYaw) : clamp(nextYaw, orbitCfg.yawMin, orbitCfg.yawMax)
        );
      }
      if (orbitCfg.allowPitch) {
        state[orbitCfg.pitchKey] = Math.round(
          clamp((state[orbitCfg.pitchKey] || 0) + dy * 0.45, orbitCfg.pitchMin, orbitCfg.pitchMax)
        );
      }
    }
    activePresetId = '';
    syncUI();
  };

  const onPointerUp = () => {
    dragging = false;
    stage?.classList.remove('is-orbiting');
  };

  const onKeyDown = (e) => {
    const step = e.shiftKey ? 15 : 6;
    if (typeof orbitCfg.onArrow === 'function') {
      const handled = orbitCfg.onArrow(state, e.key, step);
      if (handled) {
        e.preventDefault();
        activePresetId = '';
        syncUI();
      }
      return;
    }

    let handled = true;
    if (e.key === 'ArrowLeft' && orbitCfg.allowYaw) {
      const next = (state[orbitCfg.yawKey] || 0) - step;
      state[orbitCfg.yawKey] = Math.round(orbitCfg.wrapYaw ? wrapYaw(next) : clamp(next, orbitCfg.yawMin, orbitCfg.yawMax));
    } else if (e.key === 'ArrowRight' && orbitCfg.allowYaw) {
      const next = (state[orbitCfg.yawKey] || 0) + step;
      state[orbitCfg.yawKey] = Math.round(orbitCfg.wrapYaw ? wrapYaw(next) : clamp(next, orbitCfg.yawMin, orbitCfg.yawMax));
    } else if (e.key === 'ArrowUp' && orbitCfg.allowPitch) {
      state[orbitCfg.pitchKey] = Math.round(clamp((state[orbitCfg.pitchKey] || 0) + step, orbitCfg.pitchMin, orbitCfg.pitchMax));
    } else if (e.key === 'ArrowDown' && orbitCfg.allowPitch) {
      state[orbitCfg.pitchKey] = Math.round(clamp((state[orbitCfg.pitchKey] || 0) - step, orbitCfg.pitchMin, orbitCfg.pitchMax));
    } else {
      handled = false;
    }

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
    const presetBtn = e.target.closest('[data-shell-preset]');
    if (presetBtn) {
      applyPreset(presetBtn.dataset.shellPreset);
      return;
    }

    if (e.target.closest('[data-shell-reset]')) {
      applyPreset(defaultPreset.id);
      return;
    }

    if (e.target.closest('[data-shell-send-canvas]')) {
      if (typeof onSendToCanvas === 'function') {
        const svgStr = def.renderSvg(state, { width: 1200, height: 900, forCanvasTemplate: true });
        const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;
        const presetLabel = presets.find((p) => p.id === activePresetId)?.label;
        const label =
          typeof def.formatExportLabel === 'function'
            ? def.formatExportLabel(state, presetLabel)
            : presetLabel || `${def.title || '3D底图'}`;
        await onSendToCanvas(dataUrl, label);
      }
    }
  };

  const onInput = (e) => {
    const slKey = e.target?.dataset?.shellSlider;
    if (!slKey) return;
    state[slKey] = Number(e.target.value);
    if (typeof def.onSliderChange === 'function') {
      def.onSliderChange(state, slKey, Number(e.target.value));
    }
    activePresetId = '';
    syncUI();
  };

  const onChange = (e) => {
    const tgKey = e.target?.dataset?.shellToggle;
    if (!tgKey) return;
    state[tgKey] = Boolean(e.target.checked);
    syncUI();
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
