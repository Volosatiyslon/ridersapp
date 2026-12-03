import { createWidget, widget, align, text_style, prop } from '@zos/ui';
import { px } from '@zos/utils';
import * as fs from '@zos/fs';
import { COLOR_BG, COLOR_WHITE, COLOR_GRAY } from '../shared/constants';

const W = px(480);
const CFG_FILE = 'riders_cfg.json';

function pad(n) {
  return ('0' + n).slice(-2);
}

Page({
  build(params) {
    // какое поле редактируем: 'start' | 'end' (задаётся с главного экрана)
    const field = (params && params.field) || getApp()._options.globalData.editField || 'start';
    this.field = field === 'end' ? 'seasonEnd' : 'seasonStart';
    const title = this.field === 'seasonEnd' ? 'КОНЕЦ СЕЗОНА' : 'СТАРТ СЕЗОНА';

    createWidget(widget.FILL_RECT, { x: 0, y: 0, w: W, h: W, color: COLOR_BG });

    createWidget(widget.TEXT, {
      x: 0,
      y: px(24),
      w: W,
      h: px(30),
      color: COLOR_WHITE,
      text_size: px(20),
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: title,
    });

    // селектор: init — текущее сохранённое значение поля
    const saved = this.readField(this.field);
    const now = new Date();
    let y = now.getFullYear();
    let mo = 4;
    let dd = 15;
    if (this.field === 'seasonEnd') {
      mo = 10;
      dd = 15;
    }
    const m = /^(\d{1,2})\.(\d{1,2})$/.exec(String(saved).trim());
    if (m) {
      dd = parseInt(m[1], 10);
      mo = parseInt(m[2], 10);
    }
    if (new Date(y, mo - 1, dd).getTime() < new Date(y, now.getMonth(), now.getDate()).getTime()) {
      y += 1;
    }

    this.pick = createWidget(widget.PICK_DATE, {
      x: 0,
      y: px(90),
      startYear: y - 1,
      endYear: y + 2,
      initYear: y,
      initMonth: mo,
      initDay: dd,
    });

    this.saveW = createWidget(widget.BUTTON, {
      x: px(80),
      y: px(350),
      w: px(320),
      h: px(64),
      text_size: px(18),
      radius: px(32),
      normal_color: 0x1c1d21,
      press_color: 0x2a2b30,
      text: 'СОХРАНИТЬ',
      click_func: () => this.saveDate(),
    });

    createWidget(widget.TEXT, {
      x: 0,
      y: px(440),
      w: W,
      h: px(24),
      color: COLOR_GRAY,
      text_size: px(14),
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: 'выберите дату и нажмите СОХРАНИТЬ',
    });
  },

  readField(field) {
    try {
      const raw = fs.readFileSync({ path: CFG_FILE, options: { encoding: 'utf8' } });
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed[field]) return parsed[field];
      }
    } catch (e) {}
    return this.field === 'seasonEnd' ? '15.10' : '15.04';
  },

  saveDate() {
    let d;
    try {
      d = this.pick.getProperty(prop.MORE, {});
    } catch (e) {
      return;
    }
    if (!d || !d.year || !d.month || !d.day) return;
    const value = pad(d.day) + '.' + pad(d.month);
    try {
      const cfg = this.readCfgAll();
      cfg[this.field] = value;
      fs.writeFileSync({
        path: CFG_FILE,
        data: JSON.stringify(cfg),
        options: { encoding: 'utf8' },
      });
      try {
        this.saveW.setProperty(prop.TEXT, 'СОХРАНЕНО ' + value);
      } catch (e) {}
    } catch (e) {}
  },

  readCfgAll() {
    try {
      const raw = fs.readFileSync({ path: CFG_FILE, options: { encoding: 'utf8' } });
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed) return parsed;
      }
    } catch (e) {}
    return {};
  },
});
