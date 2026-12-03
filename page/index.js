import { createWidget, widget, align, text_style, prop } from '@zos/ui';
import { px } from '@zos/utils';
import { push, replace } from '@zos/router';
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
    this.refreshing = false;
    this.gotData = false;

    createWidget(widget.FILL_RECT, { x: 0, y: 0, w: W, h: W, color: COLOR_BG });
    this.createScreen();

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
    this.capW = centerText('—', 12, 18, 12, COLOR_GRAY);
    this.daysW = centerText('— —', 30, 44, 34, COLOR_WHITE);

    this.tileRects = [];
    const sqX = (W - px(252)) / 2;
    for (let i = 0; i < 3; i++) {
      const y = px(74) + i * (px(80) + px(6));
      this.tileRects.push(
        createWidget(widget.FILL_RECT, {
          x: sqX,
          y: y,
          w: px(252),
          h: px(80),
          radius: px(14),
          color: GREY_TILE,
        })
      );
      createWidget(widget.TEXT, {
        x: sqX,
        y: y,
        w: px(252),
        h: px(80),
        color: COLOR_WHITE,
        text_size: px(20),
        align_h: align.CENTER_H,
        align_v: align.CENTER_V,
        text_style: text_style.NONE,
        text: TILE_LABELS[i],
      });
    }

    this.hintW = centerText('', 330, 20, 12, COLOR_GRAY);

    // кнопки: обновить / настройки / легенда
    const buttons = [
      { x: px(125), icon: 'refresh', onClick: () => this.backgroundRefresh(true) },
      { x: px(195), icon: 'gear', onClick: () => push({ url: 'page/settings' }) },
      { x: px(265), icon: 'help', onClick: () => push({ url: 'page/legend' }) },
    ];
    for (let i = 0; i < buttons.length; i++) {
      const b = buttons[i];
      const cx = b.x + px(45);
      const cy = px(400);
      createWidget(widget.BUTTON, {
        x: b.x,
        y: px(355),
        w: px(90),
        h: px(90),
        radius: px(45),
        normal_color: 0x1c1d21,
        press_color: 0x2a2b30,
        text: '',
        click_func: b.onClick,
      });

      if (b.icon === 'refresh') {
        // круговая стрелочка: дуга + точка на конце
        try {
          createWidget(widget.ARC, {
            x: cx - px(18),
            y: cy - px(18),
            w: px(36),
            h: px(36),
            radius: px(15),
            start_angle: -45,
            end_angle: 200,
            line_width: px(5),
            color: COLOR_WHITE,
          });
          createWidget(widget.CIRCLE, {
            x: cx - px(19) - px(3),
            y: cy - px(7) - px(3),
            radius: px(3),
            color: COLOR_WHITE,
          });
        } catch (e) {}
      } else if (b.icon === 'gear') {
        // шестерёнка: кольцо + 8 зубьев
        try {
          createWidget(widget.ARC, {
            x: cx - px(14),
            y: cy - px(14),
            w: px(28),
            h: px(28),
            radius: px(11),
            start_angle: 0,
            end_angle: 359,
            line_width: px(5),
            color: COLOR_WHITE,
          });
          for (let k = 0; k < 8; k++) {
            const a = k * 45;
            createWidget(widget.ARC, {
              x: cx - px(18),
              y: cy - px(18),
              w: px(36),
              h: px(36),
              radius: px(15),
              start_angle: a - 8,
              end_angle: a + 8,
              line_width: px(8),
              color: COLOR_WHITE,
            });
          }
        } catch (e) {}
      } else {
        createWidget(widget.TEXT, {
          x: cx - px(20),
          y: cy - px(20),
          w: px(40),
          h: px(40),
          color: COLOR_WHITE,
          text_size: px(30),
          align_h: align.CENTER_H,
          align_v: align.CENTER_V,
          text_style: text_style.NONE,
          text: '?',
        });
      }
    }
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
      this.capW.setProperty(prop.TEXT, on ? 'ДО КОНЦА СЕЗОНА' : 'ДО НАЧАЛА СЕЗОНА');
      const days = data.days != null ? data.days + ' ' + daysWord(data.days) : '— —';
      this.daysW.setProperty(prop.TEXT, days);

      const forecasts = data.forecasts || [];
      for (let i = 0; i < 3; i++) {
        const f = forecasts[i] || {};
        let color = GREY_TILE;
        if (on || preview) {
          color = TRAFFIC_COLORS[f.color] != null ? TRAFFIC_COLORS[f.color] : GREY_TILE;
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

  // ---------- обновление данных ----------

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
});
