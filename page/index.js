import { createWidget, widget, align, text_style, prop, event } from '@zos/ui';
import { px } from '@zos/utils';
import { push } from '@zos/router';
import * as fs from '@zos/fs';
import { COLOR_BG, COLOR_WHITE, COLOR_GRAY, METHOD_GET_COORDS } from '../shared/constants';

const W = px(480);
const CFG_FILE = 'riders_cfg.json';

Page({
  build() {
    // скроллящийся контейнер: координаты и дата — на первом экране,
    // кнопка «поменять дату» — ниже кромки (долистать вниз)
    const scroll = createWidget(widget.VIEW_CONTAINER, {
      x: 0,
      y: 0,
      w: W,
      h: W,
      x_scrollable: false,
      y_scrollable: true,
    });
    scroll.createWidget(widget.FILL_RECT, { x: 0, y: 0, w: W, h: px(720), color: COLOR_BG });

    const ctext = (t, y, h, size, color) =>
      scroll.createWidget(widget.TEXT, {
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

    // ---------- первый экран: только координаты и дата ----------
    this.latW = ctext('lat: —', 52, 36, 26, COLOR_WHITE);
    this.lonW = ctext('lon: —', 96, 36, 26, COLOR_WHITE);
    this.dateW = ctext('дата старта сезона: ' + this.readSeasonStart(), 152, 26, 18, COLOR_WHITE);

    // тап по координатам — повторный запрос (кнопок на первом экране нет)
    try {
      this.latW.addEventListener(event.CLICK_UP, () => this.requestCoords());
    } catch (e) {}

    // ---------- ниже кромки: кнопка смены даты ----------
    scroll.createWidget(widget.BUTTON, {
      x: px(80),
      y: px(560),
      w: px(320),
      h: px(64),
      text_size: px(18),
      radius: px(32),
      normal_color: 0x1c1d21,
      press_color: 0x2a2b30,
      text: 'ПОМЕНЯТЬ ДАТУ',
      click_func: () => push({ url: 'page/pickdate' }),
    });

    this.requestCoords();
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
    const builder = getApp()._options.globalData.messageBuilder;
    builder
      .request({ method: METHOD_GET_COORDS }, { timeout: 10000 })
      .then((resp) => {
        const data = resp && (resp.result || (resp.data && resp.data.result));
        if (!data || !data.ok) return; // координаты остаются «—» до успешного ответа
        try {
          this.latW.setProperty(prop.TEXT, 'lat: ' + data.lat.toFixed(2));
          this.lonW.setProperty(prop.TEXT, 'lon: ' + data.lon.toFixed(2));
        } catch (e) {}
      })
      .catch(() => {
        // телефон не ответил — повтор по тапу на координаты
      });
  },
});
