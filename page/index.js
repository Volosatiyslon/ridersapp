import { createWidget, widget, align, text_style, prop, event } from '@zos/ui';
import { px } from '@zos/utils';
import * as fs from '@zos/fs';
import {
  COLOR_BG,
  COLOR_WHITE,
  COLOR_GRAY,
  METHOD_GET_COORDS,
} from '../shared/constants';

const W = px(480);
const CFG_FILE = 'riders_cfg.json';

function pad(n) {
  return ('0' + n).slice(-2);
}

Page({
  build() {
    createWidget(widget.FILL_RECT, { x: 0, y: 0, w: W, h: W, color: COLOR_BG });

    // ---------- координаты от телефона (side: IP-lookup) ----------
    this.ctext('КООРДИНАТЫ С ТЕЛЕФОНА', 16, 22, 14, COLOR_GRAY);
    this.statusW = this.ctext('запрашиваю…', 44, 24, 15, COLOR_GRAY);
    this.latW = this.ctext('lat: —', 78, 32, 24, COLOR_WHITE);
    this.lonW = this.ctext('lon: —', 114, 32, 24, COLOR_WHITE);
    this.cityW = this.ctext('', 150, 24, 15, COLOR_GRAY);
    // тап по статусу — повторный запрос
    try {
      this.statusW.addEventListener(event.CLICK_UP, () => this.requestCoords());
    } catch (e) {}

    // ---------- дата старта сезона: PICK_DATE ----------
    this.ctext('ДАТА СТАРТА СЕЗОНА', 186, 22, 14, COLOR_GRAY);

    const saved = this.readSeasonStart();
    const now = new Date();
    let y = now.getFullYear();
    let mo = 4;
    let dd = 15;
    const m = /^(\d{1,2})\.(\d{1,2})$/.exec(String(saved).trim());
    if (m) {
      dd = parseInt(m[1], 10);
      mo = parseInt(m[2], 10);
    }
    // если дата в этом году уже прошла — селектор откроется на следующий год
    if (new Date(y, mo - 1, dd).getTime() < new Date(y, now.getMonth(), now.getDate()).getTime()) {
      y += 1;
    }

    this.pick = createWidget(widget.PICK_DATE, {
      x: 0, // x <= 0 — центрируется автоматически
      y: px(220),
      startYear: y - 1,
      endYear: y + 2,
      initYear: y,
      initMonth: mo,
      initDay: dd,
    });

    this.dateW = this.ctext('дата старта сезона: ' + (saved || '15.04'), 398, 22, 14, COLOR_GRAY);
    createWidget(widget.BUTTON, {
      x: (W - px(220)) / 2,
      y: px(424),
      w: px(220),
      h: px(48),
      text_size: px(18),
      radius: px(24),
      normal_color: 0x1c1d21,
      press_color: 0x2a2b30,
      text: 'СОХРАНИТЬ',
      click_func: () => this.saveDate(),
    });

    this.requestCoords();
  },

  ctext(t, y, h, size, color) {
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
      text: t,
    });
  },

  setStatus(t) {
    try {
      this.statusW.setProperty(prop.TEXT, t);
    } catch (e) {}
  },

  readSeasonStart() {
    try {
      const raw = fs.readFileSync({ path: CFG_FILE, options: { encoding: 'utf8' } });
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.seasonStart) return parsed.seasonStart;
      }
    } catch (e) {}
    return '15.04';
  },

  requestCoords() {
    this.setStatus('запрашиваю…');
    const builder = getApp()._options.globalData.messageBuilder;
    builder
      .request({ method: METHOD_GET_COORDS }, { timeout: 10000 })
      .then((resp) => {
        const data = resp && (resp.result || (resp.data && resp.data.result));
        if (!data || !data.ok) throw new Error((data && data.error) || 'NO_DATA');
        this.setStatus('IP телефона' + (data.city ? ' · ' + data.city : ''));
        try {
          this.latW.setProperty(prop.TEXT, 'lat: ' + data.lat.toFixed(2));
          this.lonW.setProperty(prop.TEXT, 'lon: ' + data.lon.toFixed(2));
          this.cityW.setProperty(prop.TEXT, data.city ? 'город: ' + data.city : '');
        } catch (e) {}
      })
      .catch((e) => {
        this.setStatus('телефон не ответил — тапните здесь');
        console.log('[riders] coords fail ' + String(e).slice(0, 60));
      });
  },

  saveDate() {
    let d;
    try {
      d = this.pick.getProperty(prop.MORE, {});
    } catch (e) {
      return;
    }
    if (!d || !d.year || !d.month || !d.day) return;
    const seasonStart = pad(d.day) + '.' + pad(d.month);
    try {
      fs.writeFileSync({
        path: CFG_FILE,
        data: JSON.stringify({ seasonStart }),
        options: { encoding: 'utf8' },
      });
      this.dateW.setProperty(prop.TEXT, 'дата старта сезона: ' + seasonStart);
    } catch (e) {}
  },
});
