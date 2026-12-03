import { createWidget, widget, align, text_style, prop } from '@zos/ui';
import { px } from '@zos/utils';
import * as fs from '@zos/fs';
import { TRAFFIC_COLORS, COLOR_BG, COLOR_WHITE, COLOR_GRAY } from './constants';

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

function centerText(text, y, h, size, color, w) {
  return createWidget(widget.TEXT, {
    x: 0,
    y,
    w,
    h,
    color,
    text_size: size,
    align_h: align.CENTER_H,
    align_v: align.CENTER_V,
    text_style: text_style.NONE,
    text,
  });
}

function readParsed() {
  try {
    const asText = fs.readFileSync({
      path: 'riders_last.json',
      options: { encoding: 'utf8' },
    });
    if (asText != null) return JSON.parse(asText);
    const asBuf = fs.readFileSync({ path: 'riders_last.json' });
    if (asBuf != null) {
      const text =
        typeof asBuf === 'string'
          ? asBuf
          : String.fromCharCode.apply(null, new Uint8Array(asBuf));
      return JSON.parse(text);
    }
  } catch (e) {
    // файла ещё нет или он не читается
  }
  return null;
}

function extractData(parsed) {
  if (parsed && parsed.data && parsed.fetchedAt) return parsed.data; // обёртка {fetchedAt, data}
  if (parsed && parsed.ok) return parsed; // старый плоский формат
  return null;
}

/**
 * Создает карточку: рисует по кешу часов и возвращает { refresh() } —
 * обновление значений при возврате фокуса (onResume), без перерисовки.
 */
export function createCard(w, h, oy) {
  createWidget(widget.FILL_RECT, { x: 0, y: 0, w, h, color: COLOR_BG });

  let lastMode = null;
  let band = null;
  let num = null;

  function drawForecast(data) {
    centerText('RIDE FORECAST', oy + px(22), px(26), px(19), COLOR_GRAY, w);
    const f = (data.forecasts || [])[0] || {};
    band = createWidget(widget.FILL_RECT, {
      x: 0,
      y: oy + px(80),
      w,
      h: px(80),
      color: TRAFFIC_COLORS[f.color] || 0x2c2d31,
    });
    centerText('3 HOURS', oy + px(178), px(30), px(24), COLOR_WHITE, w);
    lastMode = 'forecast';
  }

  function drawCountdown(data) {
    num = createWidget(widget.TEXT, {
      x: 0,
      y: oy + px(24),
      w,
      h: px(110),
      color: COLOR_WHITE,
      text_size: px(92),
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: String(data.days),
    });
    centerText('DAYS BEFORE SEASON', oy + px(150), px(26), px(20), COLOR_GRAY, w);
    lastMode = 'countdown';
  }

  function drawFallback() {
    centerText('RIDE FORECAST', oy + px(22), px(26), px(19), COLOR_GRAY, w);
    createWidget(widget.FILL_RECT, {
      x: 0,
      y: oy + px(80),
      w,
      h: px(80),
      color: 0x2c2d31,
    });
    centerText('НЕТ ДАННЫХ', oy + px(178), px(30), px(20), COLOR_GRAY, w);
    lastMode = null; // контент не рисовался — обновлять нечего
  }

  const initial = extractData(readParsed());
  if (initial && initial.ok) {
    const mode = initial.cardMode || 'auto';
    if (mode === 'forecast' || (mode === 'auto' && initial.state === 'on')) {
      drawForecast(initial);
    } else {
      drawCountdown(initial);
    }
  } else {
    drawFallback();
  }

  return {
    // возврат фокуса на карточку: подтянуть свежие значения из кеша
    refresh() {
      const d = extractData(readParsed());
      if (!d || !d.ok || !lastMode) return;
      try {
        if (lastMode === 'forecast') {
          const f = (d.forecasts || [])[0] || {};
          const color = TRAFFIC_COLORS[f.color];
          if (color != null && band) band.setProperty(prop.COLOR, color);
        } else if (num) {
          num.setProperty(prop.TEXT, String(d.days));
        }
      } catch (e) {}
    },
  };
}
