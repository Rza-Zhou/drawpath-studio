/**
 * DrawPath Studio · Unified 3D Interactive Widget Registry
 * Maps manifest widget IDs to their zero-dependency 3D studio modules.
 */

import { mountInteractive3DShell } from './studio-shell.js';
import { BLOCK_MANNEQUIN_WIDGET_DEF } from '../block-mannequin-widget.js';
import { CORE_FORMS_WIDGET_DEF } from './core-forms-widget.js';
import { PERSPECTIVE_BOX_WIDGET_DEF } from './perspective-box-widget.js';
import { LIGHTING_SPHERE_WIDGET_DEF } from './lighting-sphere-widget.js';
import { FIGURE_LIMBS_WIDGET_DEF, FIGURE_FOOT_WIDGET_DEF } from './limbs-foot-widgets.js';

export const WIDGET_3D_REGISTRY = {
  'figure-blocks': BLOCK_MANNEQUIN_WIDGET_DEF,
  'core-forms': CORE_FORMS_WIDGET_DEF,
  'core-perspective': PERSPECTIVE_BOX_WIDGET_DEF,
  'core-lighting': LIGHTING_SPHERE_WIDGET_DEF,
  'figure-limbs': FIGURE_LIMBS_WIDGET_DEF,
  'figure-foot': FIGURE_FOOT_WIDGET_DEF,
};

export function get3DWidgetDef(widgetId) {
  return WIDGET_3D_REGISTRY[widgetId] || null;
}

export function getAllRegistered3DWidgets() {
  return Object.values(WIDGET_3D_REGISTRY);
}

export function mountLesson3DWidget(widgetId, container, callbacks = {}) {
  const def = get3DWidgetDef(widgetId);
  if (!def || !container) return { destroy() {} };
  return mountInteractive3DShell(container, def, callbacks);
}
