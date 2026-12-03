import { createWidget, widget, align, text_style } from '@zos/ui';
import { px } from '@zos/utils';
import * as fs from '@zos/fs';
import {
  TRAFFIC_COLORS,
  COLOR_BG,
  COLOR_WHITE,
  COLOR_GRAY,
} from './constants';

// Общая отрисовка карточки/виджета RidersApp.
// w x h — область рисования, oy — вертикальный сдвиг макета внутри неё.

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
  createWidget(widget.TEXT, {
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

export function drawBase(w, h, oy) {
  createWidget(widget.FILL_RECT, { x: 0, y: 0, w, h, color: COLOR_BG });
  // проба: маркер версии, виден сразу после установки (перекрывается позже)
  centerText('riders', oy + h - px(22), px(18), px(11), 0x3a3b40, w);
}

// Вне сезона: число дней до старта, без даты
export function renderCountdown(data, w, h, oy) {
  centerText(String(data.days), oy + px(24), px(110), px(92), COLOR_WHITE, w);
  centerText('DAYS BEFORE SEASON', oy + px(150), px(26), px(20), COLOR_GRAY, w);
}

// В сезоне: RIDE FORECAST / цветная полоса (средняя треть) / 3 HOURS
export function renderForecast(data, w, h, oy) {
  centerText('RIDE FORECAST', oy + px(22), px(26), px(19), COLOR_GRAY, w);

  const f = (data.forecasts || [])[0] || {};
  const color = TRAFFIC_COLORS[f.color] || 0x2c2d31;
  createWidget(widget.FILL_RECT, {
    x: 0,
    y: oy + px(80),
    w,
    h: px(80),
    color,
  });

  centerText('3 HOURS', oy + px(178), px(30), px(24), COLOR_WHITE, w);
}

export function renderFallback(w, h, oy, reason) {
  centerText('RIDE FORECAST', oy + px(22), px(26), px(19), COLOR_GRAY, w);
  createWidget(widget.FILL_RECT, {
    x: 0,
    y: oy + px(80),
    w,
    h: px(80),
    color: 0x2c2d31,
  });
  centerText('НЕТ ДАННЫХ', oy + px(178), px(30), px(20), COLOR_GRAY, w);
  if (reason) centerText(String(reason).slice(0, 24), oy + px(4), px(16), px(11), 0x484a50, w);
}

// Карточка рисует данные из кеша часов (riders_last.json) — без запросов по BLE,
// которые в контексте карточки могут не возвращаться.
function readCache() {
  try {
    const asText = fs.readFileSync({
      path: 'riders_last.json',
      options: { encoding: 'utf8' },
    });
    if (asText != null) {
      console.log('[riders] card: cache utf8 len=' + String(asText).length);
      return JSON.parse(asText);
    }
  } catch (e) {
    console.log('[riders] card: cache utf8 fail ' + String(e).slice(0, 40));
  }
  try {
    const asBuf = fs.readFileSync({ path: 'riders_last.json' });
    if (asBuf != null) {
      const text = typeof asBuf === 'string' ? asBuf : String.fromCharCode.apply(null, new Uint8Array(asBuf));
      console.log('[riders] card: cache buf len=' + text.length);
      return JSON.parse(text);
    }
  } catch (e) {
    console.log('[riders] card: cache buf fail ' + String(e).slice(0, 40));
  }
  return null;
}

export function bootCard(w, h, oy) {
  console.log('[riders] card: boot ' + w + 'x' + h + ' oy=' + oy);
  drawBase(w, h, oy);

  let data = null;
  try {
    const parsed = readCache();
    if (parsed && parsed.data && parsed.fetchedAt) data = parsed.data; // новый формат-обёртка
    else if (parsed && parsed.ok) data = parsed; // старый плоский формат
  } catch (e) {
    console.log('[riders] card: cache parse fail');
  }

  if (data && data.ok) {
    const mode = data.cardMode || 'auto';
    console.log('[riders] card: render from cache, state=' + data.state + ' mode=' + mode);
    if (mode === 'forecast' || (mode === 'auto' && data.state === 'on')) {
      renderForecast(data, w, h, oy);
    } else {
      renderCountdown(data, w, h, oy);
    }
  } else {
    console.log('[riders] card: render fallback (откройте приложение, чтобы обновить данные)');
    renderFallback(w, h, oy, '');
  }
}
