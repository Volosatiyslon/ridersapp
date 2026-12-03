import { createWidget, widget, align, text_style, prop } from '@zos/ui';
import { px } from '@zos/utils';
import { push, replace } from '@zos/router';
import { Geolocation } from '@zos/sensor';
import { setTimeout, clearTimeout } from '@zos/timer';
import * as fs from '@zos/fs';
import {
  TRAFFIC_COLORS,
  COLOR_BG,
  COLOR_WHITE,
  COLOR_GRAY,
  METHOD_GET_DATA,
  METHOD_GET_CFG,
  METHOD_SET_CFG,
  STALE_MS,
  START_PRESETS,
  END_PRESETS,
  CARD_MODES,
  CARD_LABELS,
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

Page({
  build() {
    this.refreshing = false;
    this.gotData = false;

    createWidget(widget.FILL_RECT, { x: 0, y: 0, w: W, h: W, color: COLOR_BG });

    // VIEW_CONTAINER доступен с API 3.0 — под api 2.0 падаем на статичный макет
    let scroll = null;
    try {
      scroll = createWidget(widget.VIEW_CONTAINER, {
        x: 0,
        y: 0,
        w: W,
        h: W,
        x_scrollable: false,
        y_scrollable: true,
      });
    } catch (e) {
      scroll = null;
    }
    this.scrollMode = !!scroll;

    if (scroll) {
      this.createScrollScreen(scroll);
    } else {
      this.createStaticScreen();
    }

    // ---------- данные: кеш мгновенно, обновление фоном/по кнопке ----------
    const cached = this.readCache();
    if (cached && cached.data && cached.data.ok) {
      this.gotData = true;
      this.updateWith(cached.data);
      if (Date.now() - cached.fetchedAt > STALE_MS) this.backgroundRefresh(false);
    } else {
      this.showHint('нет данных — обновляю…');
      this.backgroundRefresh(false);
    }

    // конфиг (для подписей селекторов в скролл-режиме)
    if (this.scrollMode) {
      const builder = getApp()._options.globalData.messageBuilder;
      builder
        .request({ method: METHOD_GET_CFG }, { timeout: 5000 })
        .then((resp) => {
          const data = resp && (resp.result || (resp.data && resp.data.result));
          if (data && data.ok && data.cfg) {
            this.cfg = data.cfg;
            this.refreshPillLabels();
          }
        })
        .catch(() => {});
    }
  },

  save(patch, label, pillHandle) {
    const builder = getApp()._options.globalData.messageBuilder;
    builder
      .request({ method: METHOD_SET_CFG, params: patch }, { timeout: 5000 })
      .then((resp) => {
        const data = resp && (resp.result || (resp.data && resp.data.result));
        if (data && data.ok && data.cfg) this.cfg = data.cfg;
        try {
          if (pillHandle && label) pillHandle.setProperty(prop.TEXT, label);
        } catch (e) {
          // подпись не обновилась — не критично
        }
      })
      .catch(() => {
        this.showHint('сохранить не удалось');
      });
  },

  ctext(parent, text, y, h, size, color) {
    const create = this.scrollMode ? parent.createWidget.bind(parent) : createWidget;
    return create(widget.TEXT, {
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
  },

  // ---------- скролл-макет: светофор → управление → настройки → легенда ----------

  createScrollScreen(scroll) {
    scroll.createWidget(widget.FILL_RECT, { x: 0, y: 0, w: W, h: px(1200), color: COLOR_BG });

    this.capW = this.ctext(scroll, '—', 12, 18, 12, COLOR_GRAY);
    this.daysW = this.ctext(scroll, '— —', 30, 44, 34, COLOR_WHITE);

    this.tileRects = [];
    const sqX = (W - px(252)) / 2;
    for (let i = 0; i < 3; i++) {
      const y = px(80) + i * (px(80) + px(6));
      this.tileRects.push(
        scroll.createWidget(widget.FILL_RECT, {
          x: sqX,
          y: y,
          w: px(252),
          h: px(80),
          radius: px(14),
          color: GREY_TILE,
        })
      );
      scroll.createWidget(widget.TEXT, {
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
    this.hintW = this.ctext(scroll, '', 336, 20, 12, COLOR_GRAY);

    // управление: обновить
    this.ctext(scroll, 'УПРАВЛЕНИЕ', 378, 20, 13, COLOR_GRAY);
    this.roundButton(scroll, px(240), px(440), 'refresh', () => this.backgroundRefresh(true));

    // настройки: 3 больших селектора прямо на странице
    this.ctext(scroll, 'НАСТРОЙКИ', 524, 24, 15, COLOR_GRAY);
    this.pillStart = null;
    this.pillEnd = null;
    this.pillCard = null;

    this.cfg = null;
    this.renderPills(scroll);
  },

  renderPills(scroll) {
    const cfg = this.cfg || {};
    const mk = this.scrollMode ? scroll.createWidget.bind(scroll) : createWidget;
    const startVal = cfg.seasonStart || '15.04';
    const endVal = cfg.seasonEnd || '15.10';
    const mode = CARD_MODES.indexOf(cfg.cardMode || 'auto') >= 0 ? cfg.cardMode || 'auto' : 'auto';

    this.pillStart = mk(widget.BUTTON, {
      x: px(64),
      y: px(560),
      w: px(352),
      h: px(52),
      text_size: px(17),
      radius: px(26),
      normal_color: 0x1c1d21,
      press_color: 0x2a2b30,
      text: 'Сезон: с ' + startVal,
      click_func: () => {
        const next = this.cycle(START_PRESETS, this.cfg && this.cfg.seasonStart ? this.cfg.seasonStart : startVal);
        this.save({ seasonStart: next }, 'Сезон: с ' + next, this.pillStart);
      },
    });
    this.pillEnd = mk(widget.BUTTON, {
      x: px(64),
      y: px(630),
      w: px(352),
      h: px(52),
      text_size: px(17),
      radius: px(26),
      normal_color: 0x1c1d21,
      press_color: 0x2a2b30,
      text: 'Сезон: по ' + endVal,
      click_func: () => {
        const next = this.cycle(END_PRESETS, this.cfg && this.cfg.seasonEnd ? this.cfg.seasonEnd : endVal);
        this.save({ seasonEnd: next }, 'Сезон: по ' + next, this.pillEnd);
      },
    });
    this.pillCard = mk(widget.BUTTON, {
      x: px(64),
      y: px(700),
      w: px(352),
      h: px(52),
      text_size: px(17),
      radius: px(26),
      normal_color: 0x1c1d21,
      press_color: 0x2a2b30,
      text: 'Карточка: ' + CARD_LABELS[mode],
      click_func: () => {
        const next = this.cycle(CARD_MODES, mode);
        this.save({ cardMode: next }, 'Карточка: ' + CARD_LABELS[next], this.pillCard);
      },
    });

    // легенда
    this.ctext(scroll, 'ЛЕГЕНДА', 800, 24, 15, COLOR_GRAY);
    const rows = [
      { color: 0x2fbf44, name: 'ЗЕЛЁНЫЙ', desc: '≥ +15° и сухо' },
      { color: 0xe6c21a, name: 'ЖЁЛТЫЙ', desc: '+5…+15° сухо; ≥ +15° небольшой дождь' },
      { color: 0xe8850c, name: 'ОРАНЖЕВЫЙ', desc: '+5…+15° небольшой дождь; ≥ +15° ливень' },
      { color: 0xe0342b, name: 'КРАСНЫЙ', desc: 'ниже +5° — всегда' },
    ];
    for (let i = 0; i < rows.length; i++) {
      const ry = 850 + i * px(76);
      scroll.createWidget(widget.FILL_RECT, {
        x: px(64),
        y: px(ry),
        w: px(26),
        h: px(26),
        radius: px(13),
        color: rows[i].color,
      });
      scroll.createWidget(widget.TEXT, {
        x: px(110),
        y: px(ry - 2),
        w: W - px(130),
        h: px(26),
        color: COLOR_WHITE,
        text_size: px(20),
        align_h: align.LEFT,
        align_v: align.CENTER_V,
        text_style: text_style.NONE,
        text: rows[i].name,
      });
      scroll.createWidget(widget.TEXT, {
        x: px(110),
        y: px(ry + 26),
        w: W - px(130),
        h: px(24),
        color: COLOR_GRAY,
        text_size: px(15),
        align_h: align.LEFT,
        align_v: align.CENTER_V,
        text_style: text_style.NONE,
        text: rows[i].desc,
      });
    }
  },

  // перерисовать значения пилюль без пересоздания страницы
  refreshPillLabels() {
    const cfg = this.cfg || {};
    try {
      if (this.pillStart) this.pillStart.setProperty(prop.TEXT, 'Сезон: с ' + (cfg.seasonStart || '15.04'));
      if (this.pillEnd) this.pillEnd.setProperty(prop.TEXT, 'Сезон: по ' + (cfg.seasonEnd || '15.10'));
      const mode = CARD_MODES.indexOf(cfg.cardMode || 'auto') >= 0 ? cfg.cardMode || 'auto' : 'auto';
      if (this.pillCard) this.pillCard.setProperty(prop.TEXT, 'Карточка: ' + CARD_LABELS[mode]);
    } catch (e) {
      console.log('[riders] main: pill label fail');
    }
  },

  cycle(list, current) {
    const i = list.indexOf(current);
    return list[(i + 1) % list.length];
  },

  // ---------- статичный макет (fallback, api 2.0) ----------

  createStaticScreen() {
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
            x: cx - px(22),
            y: cy - px(10),
            radius: px(3),
            color: COLOR_WHITE,
          });
        } catch (e) {}
      } else if (b.icon === 'gear') {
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

  // ---------- общие утилиты ----------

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

  readCache() {
    try {
      const raw = fs.readFileSync({
        path: 'riders_last.json',
        options: { encoding: 'utf8' },
      });
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.data && parsed.fetchedAt) return parsed; // обёртка {fetchedAt, data}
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

  // GPS часов: координаты с точностью до сотых, до 10 секунд на фикс
  getCoords(cb) {
    let done = false;
    let geo = null;
    const finish = (lat, lon) => {
      if (done) return;
      done = true;
      try {
        clearTimeout(this.gpsTimer);
        if (geo) {
          geo.offChange(onFix);
          geo.stop();
        }
      } catch (e) {}
      if (lat == null) return cb(null);
      cb({ lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100 });
    };
    const onFix = () => {
      if (geo.getStatus() === 'A') {
        finish(geo.getLatitude({ format: 'DD' }), geo.getLongitude({ format: 'DD' }));
      }
    };
    try {
      geo = new Geolocation();
      geo.start();
      geo.onChange(onFix);
      onFix();
    } catch (e) {
      return finish(null);
    }
    this.gpsTimer = setTimeout(() => finish(null), 10000);
  },

  backgroundRefresh(verbose) {
    if (this.refreshing) return;
    this.refreshing = true;
    this.showHint('обновление…');

    this.getCoords((coords) => {
      const builder = getApp()._options.globalData.messageBuilder;
      builder
        .request(
          { method: METHOD_GET_DATA, params: coords ? { lat: coords.lat, lon: coords.lon } : {} },
          { timeout: 15000 }
        )
        .then((resp) => {
          this.refreshing = false;
          const data = resp && (resp.result || (resp.data && resp.data.result));
          if (!data || !data.ok) {
            throw new Error((data && data.error) || 'NO_DATA');
          }
          this.gotData = true;
          this.writeCache(data);
          this.updateWith(data);
          this.refreshPillLabels();
        })
        .catch((e) => {
          this.refreshing = false;
          if (!this.gotData) this.showHint('нет связи с телефоном');
          else this.showHint('обновить не удалось');
          console.log('[riders] main: refresh fail ' + String(e).slice(0, 60));
        });
    });
  },
});
