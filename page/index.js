import { createWidget, widget, align, text_style, prop } from '@zos/ui';
import { px } from '@zos/utils';
import { Geolocation } from '@zos/sensor';
import * as fs from '@zos/fs';
import { COLOR_BG, COLOR_WHITE, COLOR_GRAY } from '../shared/constants';

const W = px(480);
const DATE_PRESETS = ['01.04', '15.04', '01.05'];
const CFG_FILE = 'riders_cfg.json';

function nextIn(list, current) {
  const i = list.indexOf(current);
  return list[(i + 1) % list.length];
}

Page({
  build() {
    const scroll = createWidget(widget.VIEW_CONTAINER, {
      x: 0,
      y: 0,
      w: W,
      h: W,
      x_scrollable: false,
      y_scrollable: true,
    });
    scroll.createWidget(widget.FILL_RECT, { x: 0, y: 0, w: W, h: px(700), color: COLOR_BG });

    // ---------- GPS часов ----------
    scroll.createWidget(widget.TEXT, {
      x: 0,
      y: px(20),
      w: W,
      h: px(28),
      color: COLOR_GRAY,
      text_size: px(18),
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: 'GPS ЧАСОВ',
    });
    this.statusW = scroll.createWidget(widget.TEXT, {
      x: 0,
      y: px(56),
      w: W,
      h: px(28),
      color: COLOR_GRAY,
      text_size: px(17),
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: 'ищу спутники…',
    });
    this.latW = scroll.createWidget(widget.TEXT, {
      x: 0,
      y: px(96),
      w: W,
      h: px(36),
      color: COLOR_WHITE,
      text_size: px(26),
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: 'lat: —',
    });
    this.lonW = scroll.createWidget(widget.TEXT, {
      x: 0,
      y: px(140),
      w: W,
      h: px(36),
      color: COLOR_WHITE,
      text_size: px(26),
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: 'lon: —',
    });

    try {
      this.geo = new Geolocation();
      this.onFix = () => this.updateGeo();
      this.geo.start();
      this.geo.onChange(this.onFix);
      this.updateGeo();
    } catch (e) {
      this.setStatus('GPS недоступен');
    }

    // ---------- сезон: селектор даты ----------
    scroll.createWidget(widget.TEXT, {
      x: 0,
      y: px(220),
      w: W,
      h: px(28),
      color: COLOR_GRAY,
      text_size: px(18),
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: 'СЕЗОН',
    });
    this.dateW = scroll.createWidget(widget.BUTTON, {
      x: px(40),
      y: px(258),
      w: px(400),
      h: px(72),
      text_size: px(20),
      radius: px(30),
      normal_color: 0x1c1d21,
      press_color: 0x2a2b30,
      text: 'Старт сезона: 15.04',
      click_func: () => this.cycleDate(),
    });
    scroll.createWidget(widget.TEXT, {
      x: 0,
      y: px(340),
      w: W,
      h: px(22),
      color: COLOR_GRAY,
      text_size: px(14),
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: 'нажмите — переключить дату',
    });

    // сколько дней до выбранной даты (для карточки)
    this.cfg = this.readCfg();
    this.daysW = scroll.createWidget(widget.TEXT, {
      x: 0,
      y: px(380),
      w: W,
      h: px(30),
      color: COLOR_GRAY,
      text_size: px(16),
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: 'до старта: ' + this.daysTo(this.cfg.seasonStart) + ' дн.',
    });
  },

  onDestroy() {
    try {
      if (this.geo) {
        this.geo.offChange(this.onFix);
        this.geo.stop();
      }
    } catch (e) {}
  },

  setStatus(t) {
    try {
      this.statusW.setProperty(prop.TEXT, t);
    } catch (e) {}
  },

  updateGeo() {
    if (this.geo.getStatus() !== 'A') {
      this.setStatus('ищу спутники… (нужно небо)');
      return;
    }
    this.setStatus('фикс получен');
    const lat = Math.round(this.geo.getLatitude({ format: 'DD' }) * 100) / 100;
    const lon = Math.round(this.geo.getLongitude({ format: 'DD' }) * 100) / 100;
    try {
      this.latW.setProperty(prop.TEXT, 'lat: ' + lat.toFixed(2));
      this.lonW.setProperty(prop.TEXT, 'lon: ' + lon.toFixed(2));
    } catch (e) {}
  },

  readCfg() {
    try {
      const raw = fs.readFileSync({ path: CFG_FILE, options: { encoding: 'utf8' } });
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.seasonStart) return parsed;
      }
    } catch (e) {}
    return { seasonStart: '15.04' };
  },

  daysTo(seasonStart) {
    const m = /^(\d{1,2})\.(\d{1,2})$/.exec(String(seasonStart || '').trim());
    if (!m) return '—';
    const now = new Date();
    const target = new Date(now.getFullYear(), parseInt(m[2], 10) - 1, parseInt(m[1], 10));
    if (target.getTime() < new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) {
      target.setFullYear(now.getFullYear() + 1);
    }
    return Math.ceil((target.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);
  },

  cycleDate() {
    const current = this.cfg.seasonStart || '15.04';
    const next = nextIn(DATE_PRESETS, current);
    this.cfg = { seasonStart: next };
    try {
      this.dateW.setProperty(prop.TEXT, 'Старт сезона: ' + next);
    } catch (e) {}
    try {
      this.daysW.setProperty(prop.TEXT, 'до старта: ' + this.daysTo(next) + ' дн.');
    } catch (e) {}
    try {
      fs.writeFileSync({
        path: CFG_FILE,
        data: JSON.stringify({ seasonStart: next }),
        options: { encoding: 'utf8' },
      });
    } catch (e) {}
  },
});
