import { createWidget, widget, align, text_style } from '@zos/ui';
import { px } from '@zos/utils';
import {
  TRAFFIC_COLORS,
  COLOR_BG,
  COLOR_WHITE,
  COLOR_GRAY,
  METHOD_GET_DATA,
} from '../shared/constants';

// Shortcut card: экран 480, высота карточки по умолчанию 50% (=240)
const CARD_W = px(480);
const CARD_H = px(240);

AppWidget({
  build() {
    createWidget(widget.FILL_RECT, { x: 0, y: 0, w: CARD_W, h: CARD_H, color: COLOR_BG });
    try {
      const builder = getApp()._options.globalData.messageBuilder;
      builder
        .request({ method: METHOD_GET_DATA }, { timeout: 6000 })
        .then((resp) => {
          const data = resp && resp.data && resp.data.result;
          if (!data || !data.ok) return this.renderFallback();
          this.renderData(data);
        })
        .catch(() => this.renderFallback());
    } catch (e) {
      this.renderFallback();
    }
  },

  // Нет данных: серая полоса вместо цветной
  renderFallback() {
    createWidget(widget.TEXT, {
      x: 0,
      y: px(22),
      w: CARD_W,
      h: px(26),
      color: COLOR_GRAY,
      text_size: px(19),
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: 'RIDE FORECAST',
    });
    createWidget(widget.FILL_RECT, {
      x: 0,
      y: px(80),
      w: CARD_W,
      h: px(80),
      color: 0x2c2d31,
    });
    createWidget(widget.TEXT, {
      x: 0,
      y: px(178),
      w: CARD_W,
      h: px(30),
      color: COLOR_GRAY,
      text_size: px(22),
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: 'НЕТ ДАННЫХ',
    });
  },

  renderData(data) {
    if (data.state === 'on') this.renderForecast(data);
    else this.renderCountdown(data);
  },

  // Сезон идёт: цветом прогноза залита только средняя треть карточки
  renderForecast(data) {
    createWidget(widget.TEXT, {
      x: 0,
      y: px(22),
      w: CARD_W,
      h: px(26),
      color: COLOR_GRAY,
      text_size: px(19),
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: 'RIDE FORECAST',
    });

    const f = (data.forecasts || [])[0] || {};
    const color = TRAFFIC_COLORS[f.color] || 0x2c2d31;
    createWidget(widget.FILL_RECT, {
      x: 0,
      y: px(80),
      w: CARD_W,
      h: px(80),
      color,
    });

    createWidget(widget.TEXT, {
      x: 0,
      y: px(178),
      w: CARD_W,
      h: px(30),
      color: COLOR_WHITE,
      text_size: px(24),
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: '3 HOURS',
    });
  },

  // Вне сезона: только число дней до старта, без даты
  renderCountdown(data) {
    createWidget(widget.TEXT, {
      x: 0,
      y: px(24),
      w: CARD_W,
      h: px(110),
      color: COLOR_WHITE,
      text_size: px(92),
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: String(data.days),
    });
    createWidget(widget.TEXT, {
      x: 0,
      y: px(150),
      w: CARD_W,
      h: px(26),
      color: COLOR_GRAY,
      text_size: px(20),
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: 'DAYS BEFORE SEASON',
    });
  },
});
