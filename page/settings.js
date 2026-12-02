import { createWidget, widget, align, text_style, prop } from '@zos/ui';
import { px } from '@zos/utils';
import { replace } from '@zos/router';
import {
  COLOR_BG,
  COLOR_WHITE,
  COLOR_GRAY,
  METHOD_GET_CFG,
  METHOD_SET_CFG,
} from '../shared/constants';

const W = px(480);

// короткие имена, чтобы умещались в узкие кнопки внизу круга
const CITIES = [
  'Москва',
  'СПб',
  'Казань',
  'Екатеринбург',
  'Новосибирск',
  'Краснодар',
  'Сочи',
  'Владивосток',
];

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
    createWidget(widget.FILL_RECT, { x: 0, y: 0, w: W, h: W, color: COLOR_BG });
    this.loadingW = centerText('Загрузка…', 220, 40, 24, COLOR_GRAY);

    const builder = getApp()._options.globalData.messageBuilder;
    builder
      .request({ method: METHOD_GET_CFG }, { timeout: 5000 })
      .then((resp) => {
        const data = resp && (resp.result || (resp.data && resp.data.result));
        const cfg = data && data.ok && data.cfg ? data.cfg : null;
        if (!cfg) return this.renderError('NO_CFG');
        this.renderForm(cfg);
      })
      .catch(() => this.renderError('TIMEOUT'));
  },

  hideLoading() {
    if (!this.loadingW) return;
    try {
      this.loadingW.setProperty(prop.TEXT, '');
    } catch (e) {}
    try {
      this.loadingW.setProperty(prop.Y, 600);
    } catch (e) {}
  },

  renderError(reason) {
    this.hideLoading();
    centerText('Ошибка настроек', 190, 36, 26, COLOR_WHITE);
    centerText(String(reason || ''), 232, 24, 15, 0xff9f0a);
    createWidget(widget.BUTTON, {
      x: (W - px(200)) / 2,
      y: px(280),
      w: px(200),
      h: px(48),
      text_size: px(20),
      radius: px(24),
      normal_color: 0x1c1d21,
      press_color: 0x2a2b30,
      text: 'Повторить',
      click_func: () => replace({ url: 'page/settings' }),
    });
  },

  renderForm(cfg) {
    this.hideLoading();
    this.cfg = cfg;
    this.state = {
      showWeatherOffseason: cfg.showWeatherOffseason !== false,
      geoAuto: !!cfg.geoAuto,
      city: cfg.city || 'Москва',
    };

    centerText('НАСТРОЙКИ', 20, 28, 20, COLOR_WHITE);

    // тумблеры
    this.toggleBtn('Погода вне сезона', this.state.showWeatherOffseason, 64, (v) => {
      this.state.showWeatherOffseason = v;
      this.save({ showWeatherOffseason: v });
    });
    this.toggleBtn('Город по IP телефона', this.state.geoAuto, 122, (v) => {
      this.state.geoAuto = v;
      this.save({ geoAuto: v });
    });

    // города 2x4 — только когда геолокация по IP выключена
    if (this.state.geoAuto) {
      centerText('Город определится по IP', 210, 26, 15, COLOR_GRAY);
      return;
    }

    centerText('ГОРОД', 188, 20, 14, COLOR_GRAY);
    const colW = px(120);
    const rowH = px(42);
    const gx = (W - colW * 2 - px(12)) / 2;
    const gy = px(210);
    CITIES.forEach((city, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const selected = this.state.city === city;
      createWidget(widget.BUTTON, {
        x: gx + col * (colW + px(12)),
        y: gy + row * (rowH + px(8)),
        w: colW,
        h: rowH,
        text_size: px(14),
        radius: px(12),
        normal_color: selected ? 0x0a84ff : 0x1c1d21,
        press_color: 0x2a2b30,
        text: city,
        click_func: () => {
          this.state.city = city;
          this.state.geoAuto = false;
          this.save({ city, geoAuto: false });
        },
      });
    });
  },

  toggleBtn(label, value, y, onChange) {
    createWidget(widget.TEXT, {
      x: px(84),
      y: px(y),
      w: px(200),
      h: px(50),
      color: COLOR_WHITE,
      text_size: px(16),
      align_h: align.LEFT,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: label,
    });
    createWidget(widget.BUTTON, {
      x: px(296),
      y: px(y - 2),
      w: px(104),
      h: px(52),
      text_size: px(18),
      radius: px(14),
      normal_color: value ? 0x2fbf44 : 0x3a3b40,
      press_color: 0x2a2b30,
      text: value ? 'ВКЛ' : 'ВЫКЛ',
      click_func: () => onChange(!value),
    });
  },

  save(patch) {
    const builder = getApp()._options.globalData.messageBuilder;
    builder
      .request({ method: METHOD_SET_CFG, params: patch }, { timeout: 5000 })
      .then(() => replace({ url: 'page/settings' }))
      .catch(() => replace({ url: 'page/settings' }));
  },
});
