import { createWidget, widget, align, text_style, prop } from '@zos/ui';
import { px } from '@zos/utils';
import * as fs from '@zos/fs';
import { COLOR_BG, COLOR_WHITE, COLOR_GRAY } from './constants';

const CFG_FILE = 'riders_cfg.json';

export function getSize(defaultW, defaultH) {
  try {
    if (typeof getAppWidgetSize === 'function') {
      const s = getAppWidgetSize();
      if (s && s.width && s.height) return { w: s.width, h: s.height };
    }
  } catch (e) {
    // API недоступен — используем значения по умолчанию
  }
  return { w: defaultW, h: defaultH };
}

function readCfg() {
  try {
    const raw = fs.readFileSync({ path: CFG_FILE, options: { encoding: 'utf8' } });
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.seasonStart) return parsed;
    }
  } catch (e) {}
  return { seasonStart: '15.04' };
}

function daysTo(seasonStart) {
  const m = /^(\d{1,2})\.(\d{1,2})$/.exec(String(seasonStart || '').trim());
  if (!m) return '—';
  const now = new Date();
  const target = new Date(now.getFullYear(), parseInt(m[2], 10) - 1, parseInt(m[1], 10));
  if (target.getTime() < new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) {
    target.setFullYear(now.getFullYear() + 1);
  }
  return Math.ceil(
    (target.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) /
      86400000
  );
}

/**
 * Карточка «сколько дней до даты старта сезона».
 * Дата берется из кеша часов (riders_cfg.json), сетевых запросов нет.
 * Возвращает { refresh() } — обновление числа в onResume.
 */
export function createDaysCard(w, h, oy) {
  createWidget(widget.FILL_RECT, { x: 0, y: 0, w, h, color: COLOR_BG });

  const cfg = readCfg();
  const num = createWidget(widget.TEXT, {
    x: 0,
    y: oy + px(24),
    w,
    h: px(110),
    color: COLOR_WHITE,
    text_size: px(92),
    align_h: align.CENTER_H,
    align_v: align.CENTER_V,
    text_style: text_style.NONE,
    text: String(daysTo(cfg.seasonStart)),
  });
  createWidget(widget.TEXT, {
    x: 0,
    y: oy + px(150),
    w,
    h: px(26),
    color: COLOR_GRAY,
    text_size: px(20),
    align_h: align.CENTER_H,
    align_v: align.CENTER_V,
    text_style: text_style.NONE,
    text: 'DAYS BEFORE SEASON',
  });

  return {
    refresh() {
      const fresh = readCfg();
      try {
        num.setProperty(prop.TEXT, String(daysTo(fresh.seasonStart)));
      } catch (e) {}
    },
  };
}
