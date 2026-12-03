import { createWidget, widget, align, text_style, prop } from '@zos/ui';
import { px } from '@zos/utils';
import { push } from '@zos/router';
import { Geolocation } from '@zos/sensor';
import { setTimeout as zSetTimeout, clearTimeout as zClearTimeout } from '@zos/timer';
import * as fs from '@zos/fs';
import { TRAFFIC_COLORS, COLOR_BG, COLOR_WHITE, COLOR_GRAY, METHOD_GET_DATA } from '../shared/constants';

const W = px(480);
const GREY_TILE = 0x2c2d31;
const TILE_LABELS = ['3HOURS', 'TODAY', 'TOMORROW'];
const CFG_FILE = 'riders_cfg.json';

function daysWord(n) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return 'ДНЕЙ';
  if (b > 1 && b < 5) return 'ДНЯ';
  if (b === 1) return 'ДЕНЬ';
  return 'ДНЕЙ';
}

function pad(n) {
  return ('0' + n).slice(-2);
}

Page({
  build() {
    this.refreshing = false;
    this.gotData = false;
    this.gpsTimer = null;

    createWidget(widget.FILL_RECT, { x: 0, y: 0, w: W, h: W, color: COLOR_BG });

    // ---------- плашки прогноза ----------
    this.tileRects = [];
    const sqX = (W - px(336)) / 2;
    for (let i = 0; i < 3; i++) {
      const y = px(36) + i * (px(106) + px(8));
      this.tileRects.push(
        createWidget(widget.FILL_RECT, {
          x: sqX,
          y: y,
          w: px(336),
          h: px(106),
          radius: px(16),
          color: GREY_TILE,
        })
      );
      createWidget(widget.TEXT, {
        x: sqX,
        y: y,
        w: px(336),
        h: px(106),
        color: COLOR_WHITE,
        text_size: px(24),
        align_h: align.CENTER_H,
        align_v: align.CENTER_V,
        text_style: text_style.NONE,
        text: TILE_LABELS[i],
      });
    }

    // строка «до сезона / до конца сезона N дней»
    this.seasonW = createWidget(widget.TEXT, {
      x: 0,
      y: px(382),
      w: W,
      h: px(44),
      color: COLOR_WHITE,
      text_size: px(32),
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: '',
    });
    this.hintW = createWidget(widget.TEXT, {
      x: 0,
      y: px(428),
      w: W,
      h: px(20),
      color: COLOR_GRAY,
      text_size: px(12),
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: '',
    });
    this.seasonDatesW = createWidget(widget.TEXT, {
      x: 0,
      y: px(446),
      w: W,
      h: px(20),
      color: 0x6a6b70,
      text_size: px(11),
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: '',
    });

    // ---------- кнопки ниже кромки экрана ----------
    const pill = (text, y, onClick) => {
      createWidget(widget.BUTTON, {
        x: px(40),
        y: px(y),
        w: px(400),
        h: px(56),
        text_size: px(18),
        radius: px(28),
        normal_color: 0x1c1d21,
        press_color: 0x2a2b30,
        text,
        click_func: onClick,
      });
    };
    pill('СТАРТ СЕЗОНА', 420, () => this.openDatePicker('start'));
    pill('КОНЕЦ СЕЗОНА', 496, () => this.openDatePicker('end'));
    pill('ОБНОВИТЬ', 572, () => this.backgroundRefresh(true));

    // ---------- данные: кеш мгновенно, обновление по правилу 30 минут ----------
    const cached = this.readCache();
    if (cached && cached.data && cached.data.ok) {
      this.gotData = true;
      this.updateWith(cached.data);
      if (Date.now() - cached.fetchedAt > STALE_MS) this.backgroundRefresh(false);
    } else {
      this.showHint('нет данных — обновляю…');
      this.backgroundRefresh(false);
    }
    this.updateSeasonLine();
  },

  onResume() {
    // даты сезона могли измениться на экране выбора даты
    this.updateSeasonLine();
  },

  openDatePicker(field) {
    getApp()._options.globalData.editField = field;
    push({ url: 'page/pickdate' });
  },

  // ---------- строка «до сезона / до конца сезона» ----------

  readCfg() {
    try {
      const raw = fs.readFileSync({ path: CFG_FILE, options: { encoding: 'utf8' } });
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.seasonStart || parsed.seasonEnd)) return parsed;
      }
    } catch (e) {}
    return { seasonStart: '15.04', seasonEnd: '15.10' };
  },

  parseDM(s, fallbackMonth, fallbackDay) {
    const m = /^(\d{1,2})\.(\d{1,2})$/.exec(String(s || '').trim());
    if (!m) return { month: fallbackMonth, day: fallbackDay };
    // формат ДД.ММ: первым идёт день
    return { day: parseInt(m[1], 10), month: parseInt(m[2], 10) };
  },

  updateSeasonLine() {
    const cfg = this.readCfg();
    const now = new Date();
    const y = now.getFullYear();
    const startP = this.parseDM(cfg.seasonStart, 4, 15);
    const endP = this.parseDM(cfg.seasonEnd, 10, 15);

    let start = new Date(y, startP.month - 1, startP.day);
    let end = new Date(y, endP.month - 1, endP.day, 23, 59, 59);
    if (end.getTime() < start.getTime()) end.setFullYear(y + 1); // сезон через новый год

    const today = new Date(y, now.getMonth(), now.getDate());
    let text;
    if (today.getTime() > end.getTime()) {
      // сезон в этом году закончился — ждём следующего
      start.setFullYear(y + 1);
      const days = Math.ceil((start.getTime() - today.getTime()) / 86400000);
      text = 'до сезона: ' + days + ' ' + daysWord(days);
    } else if (today.getTime() < start.getTime()) {
      const days = Math.ceil((start.getTime() - today.getTime()) / 86400000);
      text = 'до сезона: ' + days + ' ' + daysWord(days);
    } else {
      const days = Math.ceil((end.getTime() - now.getTime()) / 86400000);
      text = 'до конца сезона: ' + days + ' ' + daysWord(days);
    }

    try {
      this.seasonW.setProperty(prop.TEXT, text);
      if (this.seasonDatesW) {
        this.seasonDatesW.setProperty(prop.TEXT, 'сезон: ' + (cfg.seasonStart || '') + ' — ' + (cfg.seasonEnd || ''));
      }
    } catch (e) {}
  },

  // ---------- прогноз: кеш + обновление ----------

  showHint(t) {
    try {
      this.hintW.setProperty(prop.TEXT, t || '');
    } catch (e) {}
  },

  updateWith(data) {
    try {
      const forecasts = data.forecasts || [];
      for (let i = 0; i < 3; i++) {
        const f = forecasts[i] || {};
        const color = TRAFFIC_COLORS[f.color] != null ? TRAFFIC_COLORS[f.color] : GREY_TILE;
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
    } catch (e) {}
  },

  // GPS часов: координаты с точностью до сотых, до 10 секунд на фикс
  getCoords(cb) {
    let done = false;
    let geo = null;
    const finish = (lat, lon) => {
      if (done) return;
      done = true;
      try {
        zClearTimeout(this.gpsTimer);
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
    this.gpsTimer = zSetTimeout(() => finish(null), 10000);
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
