import { createWidget, widget, align, text_style, prop } from '@zos/ui';
import { px } from '@zos/utils';
import { push, replace } from '@zos/router';
import { onGesture, GESTURE_DOWN, GESTURE_UP } from '@zos/interaction';
import * as fs from '@zos/fs';
import {
  TRAFFIC_COLORS,
  COLOR_BG,
  COLOR_WHITE,
  COLOR_GRAY,
  METHOD_GET_DATA,
  STALE_MS,
} from '../shared/constants';

const W = px(480);
const GREY_TILE = 0x2c2d31;
const MONTHS = ['ЯНВ', 'ФЕВ', 'МАР', 'АПР', 'МАЙ', 'ИЮН', 'ИЮЛ', 'АВГ', 'СЕН', 'ОКТ', 'НОЯ', 'ДЕК'];
const WEEKDAYS = ['ВС', 'ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ'];
const TILE_LABELS = ['3HOURS', 'TODAY', 'TOMORROW'];

function daysWord(n) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return 'ДНЕЙ';
  if (b > 1 && b < 5) return 'ДНЯ';
  if (b === 1) return 'ДЕНЬ';
  return 'ДНЕЙ';
}

function centerText(text, y, h, size, color) {
  return createWidget(widget.TEXT, {
    x: 0,
    y: px(y),
    w: W,
    h: px(h),
    color,
    text_size: px(size),
    align_h: align.CENTER_H,
    align_v: align.CENTER_V,
    text_style: text_style.NONE,
    text,
  });
}

Page({
  build() {
    this.toolbar = false;
    this.refreshing = false;
    this.gotData = false;

    createWidget(widget.FILL_RECT, { x: 0, y: 0, w: W, h: W, color: COLOR_BG });
    this.createScreen();

    // жесты регистрируются один раз на жизнь процесса приложения
    const g = getApp()._options.globalData;
    g.onSwipeDown = () => this.toggleToolbar();
    if (!g.gestureHooked) {
      g.gestureHooked = true;
      onGesture({
        onGesture: (ge) => {
          if (ge.value === GESTURE_DOWN || ge.value === GESTURE_UP) {
            if (g.onSwipeDown) g.onSwipeDown();
            return true;
          }
          return false;
        },
      });
    }

    // при старте — сразу последний известный прогноз из кеша часов
    const cached = this.readCache();
    if (cached && cached.data && cached.data.ok) {
      this.gotData = true;
      this.updateWith(cached.data);
      if (Date.now() - cached.fetchedAt > STALE_MS) this.backgroundRefresh(false);
    } else {
      this.showHint('нет данных — обновляю…');
      this.backgroundRefresh(false);
    }
  },

  // ---------- экран: создается один раз, далее обновляется через setProperty ----------

  createScreen() {
    this.capW = centerText('—', 16, 20, 13, COLOR_GRAY);
    this.daysW = centerText('— —', 30, 48, 38, COLOR_WHITE);

    this.tileRects = [];
    const sqX = (W - px(252)) / 2;
    for (let i = 0; i < 3; i++) {
      const y = px(72) + i * (px(106) + px(8));
      this.tileRects.push(
        createWidget(widget.FILL_RECT, {
          x: sqX,
          y: y,
          w: px(252),
          h: px(106),
          radius: px(16),
          color: 0x2c2d31,
        })
      );
      createWidget(widget.TEXT, {
        x: sqX,
        y: y,
        w: px(252),
        h: px(106),
        color: COLOR_WHITE,
        text_size: px(22),
        align_h: align.CENTER_H,
        align_v: align.CENTER_V,
        text_style: text_style.NONE,
        text: TILE_LABELS[i],
      });
    }

    this.hintW = centerText('', 432, 24, 13, COLOR_GRAY);
  },

  showHint(text) {
    try {
      this.hintW.setProperty(prop.TEXT, text || '');
    } catch (e) {}
  },

  updateWith(data) {
    const on = data.state === 'on';
    const preview = !on && data.showWeatherOffseason !== false;

    try {
      this.capW.setProperty(
        prop.TEXT,
        on ? 'ДО КОНЦА СЕЗОНА' : 'ДО НАЧАЛА СЕЗОНА'
      );
      const days =
        data.days != null ? data.days + ' ' + daysWord(data.days) : '— —';
      this.daysW.setProperty(prop.TEXT, days);

      const forecasts = data.forecasts || [];
      for (let i = 0; i < 3; i++) {
        const f = forecasts[i] || {};
        let color = 0x2c2d31;
        if (on || preview) {
          color = TRAFFIC_COLORS[f.color] != null ? TRAFFIC_COLORS[f.color] : 0x2c2d31;
        }
        this.tileRects[i].setProperty(prop.COLOR, color);
      }
      this.showHint('');
    } catch (e) {
      console.log('[riders] main: update fail ' + String(e).slice(0, 60));
    }
  },

  // ---------- кеш на часах ----------

  readCache() {
    try {
      const raw = fs.readFileSync({
        path: 'riders_last.json',
        options: { encoding: 'utf8' },
      });
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.data && parsed.fetchedAt) return parsed; // новый формат
      if (parsed && parsed.ok) return { fetchedAt: 0, data: parsed }; // старый формат
      return null;
    } catch (e) {
      return null;
    }
  },

  writeCache(data) {
    try {
      fs.writeFileSync({
        path: 'riders_last.json',
        data: JSON.stringify({ fetchedAt: Date.now(), data }),
        options: { encoding: 'utf8' },
      });
    } catch (e) {
      // хранилище недоступно — карточка покажет НЕТ ДАННЫХ
    }
  },

  // ---------- фоновое обновление ----------

  backgroundRefresh(verbose) {
    if (this.refreshing) return;
    this.refreshing = true;
    this.showHint('обновление…');

    const builder = getApp()._options.globalData.messageBuilder;
    builder
      .request({ method: METHOD_GET_DATA }, { timeout: 15000 })
      .then((resp) => {
        const data = resp && (resp.result || (resp.data && resp.data.result));
        if (!data || !data.ok) {
          throw new Error((data && data.error) || 'NO_DATA');
        }
        this.refreshing = false;
        this.gotData = true;
        this.writeCache(data);
        this.updateWith(data);
      })
      .catch((e) => {
        this.refreshing = false;
        if (!this.gotData) this.showHint('нет связи с телефоном');
        else this.showHint('обновить не удалось');
        console.log('[riders] main: refresh fail ' + String(e).slice(0, 60));
      });
  },

  // ---------- pull-down тулбар ----------

  toggleToolbar() {
    if (this.toolbar) {
      // спрятать тулбар проще всего пересборкой страницы (мгновенно, из кеша)
      replace({ url: 'page/index' });
      return;
    }
    this.drawToolbar();
  },

  drawToolbar() {
    this.toolbar = true;
    createWidget(widget.FILL_RECT, { x: 0, y: px(296), w: W, h: px(184), color: 0x101114 });
    centerText('смахните вниз — закрыть', 302, 16, 11, 0x6a6b70);

    const defs = [
      { cx: px(120), icon: 'refresh', onClick: () => this.backgroundRefresh(true) },
      { cx: px(240), icon: 'gear', onClick: () => push({ url: 'page/settings' }) },
      { cx: px(360), icon: 'help', onClick: () => push({ url: 'page/legend' }) },
    ];

    for (let i = 0; i < defs.length; i++) {
      const d = defs[i];
      const cx = d.cx;
      const cy = px(360);
      createWidget(widget.BUTTON, {
        x: cx - px(60),
        y: px(300),
        w: px(120),
        h: px(120),
        radius: px(60),
        normal_color: 0x1c1d21,
        press_color: 0x2a2b30,
        text: '',
        click_func: d.onClick,
      });

      if (d.icon === 'refresh') {
        // круговая стрелочка: дуга + «стрелка»-точка на конце
        try {
          createWidget(widget.ARC, {
            x: cx - px(24),
            y: cy - px(24),
            w: px(48),
            h: px(48),
            radius: px(20),
            start_angle: -45,
            end_angle: 200,
            line_width: px(6),
            color: COLOR_WHITE,
          });
          createWidget(widget.ARC, {
            x: cx - px(32),
            y: cy - px(28),
            w: px(16),
            h: px(16),
            radius: px(7),
            start_angle: 150,
            end_angle: 280,
            line_width: px(6),
            color: COLOR_WHITE,
          });
        } catch (e) {}
      } else if (d.icon === 'gear') {
        // шестерёнка: кольцо + 8 зубьев по окружности
        try {
          createWidget(widget.ARC, {
            x: cx - px(18),
            y: cy - px(18),
            w: px(36),
            h: px(36),
            radius: px(15),
            start_angle: 0,
            end_angle: 359,
            line_width: px(6),
            color: COLOR_WHITE,
          });
          for (let k = 0; k < 8; k++) {
            const a = k * 45;
            createWidget(widget.ARC, {
              x: cx - px(24),
              y: cy - px(24),
              w: px(48),
              h: px(48),
              radius: px(20),
              start_angle: a - 9,
              end_angle: a + 9,
              line_width: px(11),
              color: COLOR_WHITE,
            });
          }
        } catch (e) {}
      } else {
        createWidget(widget.TEXT, {
          x: cx - px(30),
          y: cy - px(30),
          w: px(60),
          h: px(60),
          color: COLOR_WHITE,
          text_size: px(44),
          align_h: align.CENTER_H,
          align_v: align.CENTER_V,
          text_style: text_style.NONE,
          text: '?',
        });
      }
    }
  },
});
