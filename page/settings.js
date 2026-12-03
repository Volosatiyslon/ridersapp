import { createWidget, widget, align, text_style, prop } from '@zos/ui';
import { px } from '@zos/utils';
import { push, replace } from '@zos/router';
import {
  COLOR_BG,
  COLOR_WHITE,
  COLOR_GRAY,
  METHOD_GET_CFG,
  METHOD_SET_CFG,
} from '../shared/constants';

const W = px(480);

const CITIES = [
  'Москва',
  'Санкт-Петербург',
  'Казань',
  'Екатеринбург',
  'Новосибирск',
  'Краснодар',
  'Сочи',
  'Владивосток',
];
const START_PRESETS = ['01.03', '15.03', '01.04', '15.04', '01.05'];
const END_PRESETS = ['15.09', '01.10', '15.10', '31.10'];
const CARD_MODES = ['auto', 'forecast', 'countdown'];
const CARD_LABELS = { auto: 'авто', forecast: 'прогноз', countdown: 'отсчёт' };

function nextIn(list, current) {
  const i = list.indexOf(current);
  return list[(i + 1) % list.length];
}

Page({
  build() {
    try {
      this.buildInner();
    } catch (e) {
      this.renderError('CRASH: ' + String(e).slice(0, 40));
    }
  },

  buildInner() {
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
    centerText('НАСТРОЙКИ', 14, 28, 20, COLOR_WHITE);

    const pill = (text, y, onClick, reload) => {
      createWidget(widget.BUTTON, {
        x: px(64),
        y: px(y),
        w: px(352),
        h: px(48),
        text_size: px(16),
        radius: px(24),
        normal_color: 0x1c1d21,
        press_color: 0x2a2b30,
        text,
        click_func: () => {
          onClick();
          if (reload !== false) replace({ url: 'page/settings' }); // мгновенная перерисовка с новым значением
        },
      });
    };

    const on = cfg.showWeatherOffseason !== false;
    const gps = cfg.geoMode === 'gps';
    const cardMode = CARD_MODES.indexOf(cfg.cardMode || 'auto') >= 0 ? cfg.cardMode || 'auto' : 'auto';

    pill('Погода вне сезона: ' + (on ? 'ВКЛ' : 'ВЫКЛ'), 52, () =>
      this.save({ showWeatherOffseason: !on })
    );
    pill('Локация: ' + (gps ? 'GPS часов' : 'Город (' + (cfg.city || 'Москва') + ')'), 112, () => {
      if (gps) {
        this.save({ geoMode: 'city' });
      } else {
        push({ url: 'page/gps' });
      }
    }, false);
    pill('Старт сезона: ' + (cfg.seasonStart || '15.04'), 172, () =>
      this.save({ seasonStart: nextIn(START_PRESETS, cfg.seasonStart || '15.04') })
    );
    pill('Конец сезона: ' + (cfg.seasonEnd || '15.10'), 232, () =>
      this.save({ seasonEnd: nextIn(END_PRESETS, cfg.seasonEnd || '15.10') })
    );
    pill('Карточка: ' + CARD_LABELS[cardMode], 292, () =>
      this.save({ cardMode: nextIn(CARD_MODES, cardMode) })
    );
    pill('Легенда светофора', 352, () => {
      push({ url: 'page/legend' });
    }, false);

    this.hintW = centerText('', 408, 22, 13, 0xff9f0a);
  },

  showHint(text) {
    try {
      this.hintW.setProperty(prop.TEXT, text || '');
    } catch (e) {}
  },

  save(patch) {
    const builder = getApp()._options.globalData.messageBuilder;
    builder
      .request({ method: METHOD_SET_CFG, params: patch }, { timeout: 5000 })
      .then(() => replace({ url: 'page/settings' }))
      .catch(() => replace({ url: 'page/settings' }));
  },
});
