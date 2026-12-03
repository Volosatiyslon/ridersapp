import { createWidget, widget, align, text_style, prop } from '@zos/ui';
import { px } from '@zos/utils';
import { replace } from '@zos/router';
import {
  COLOR_BG,
  COLOR_WHITE,
  COLOR_GRAY,
  METHOD_GET_CFG,
  METHOD_SET_CFG,
  START_PRESETS,
  END_PRESETS,
  CARD_MODES,
  CARD_LABELS,
} from '../shared/constants';

const W = px(480);

function nextIn(list, current) {
  const i = list.indexOf(current);
  return list[(i + 1) % list.length];
}

Page({
  build() {
    createWidget(widget.FILL_RECT, { x: 0, y: 0, w: W, h: W, color: COLOR_BG });
    this.loadingW = this.ctext('Загрузка…', 220, 40, 24, COLOR_GRAY);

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

  ctext(text, y, h, size, color) {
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
    this.ctext('Ошибка настроек', 190, 36, 26, COLOR_WHITE);
    this.ctext(String(reason || ''), 232, 24, 15, 0xff9f0a);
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
    this.ctext('НАСТРОЙКИ', 26, 32, 20, COLOR_WHITE);

    const pill = (text, y, onClick) => {
      createWidget(widget.BUTTON, {
        x: px(40),
        y: px(y),
        w: px(400),
        h: px(72),
        text_size: px(20),
        radius: px(30),
        normal_color: 0x1c1d21,
        press_color: 0x2a2b30,
        text,
        click_func: () => {
          onClick();
          replace({ url: 'page/settings' }); // перерисовка с новым значением
        },
      });
    };

    pill('Сезон: с ' + (cfg.seasonStart || '15.04'), 130, () =>
      this.save({ seasonStart: nextIn(START_PRESETS, cfg.seasonStart || '15.04') })
    );
    pill('Сезон: по ' + (cfg.seasonEnd || '15.10'), 230, () =>
      this.save({ seasonEnd: nextIn(END_PRESETS, cfg.seasonEnd || '15.10') })
    );
    const mode = CARD_MODES.indexOf(cfg.cardMode || 'auto') >= 0 ? cfg.cardMode || 'auto' : 'auto';
    pill('Карточка: ' + CARD_LABELS[mode], 330, () =>
      this.save({ cardMode: nextIn(CARD_MODES, mode) })
    );

    this.ctext('нажмите, чтобы переключить значение', 430, 24, 14, COLOR_GRAY);
  },

  save(patch) {
    const builder = getApp()._options.globalData.messageBuilder;
    builder
      .request({ method: METHOD_SET_CFG, params: patch }, { timeout: 5000 })
      .then(() => replace({ url: 'page/settings' }))
      .catch(() => replace({ url: 'page/settings' }));
  },
});
