import { createWidget, widget, align, text_style, prop } from '@zos/ui';
import { px } from '@zos/utils';
import { replace } from '@zos/router';
import { Geolocation } from '@zos/sensor';
import { setTimeout, clearTimeout } from '@zos/timer';
import { COLOR_BG, COLOR_WHITE, COLOR_GRAY, METHOD_SET_CFG } from '../shared/constants';

const W = px(480);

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
    this.statusW = centerText('GPS: поиск спутников…', 190, 60, 20, COLOR_WHITE);
    centerText('нужно открытое небо, это займет до 15 секунд', 258, 30, 14, COLOR_GRAY);

    try {
      const geo = new Geolocation();

      const finish = (lat, lon) => {
        try {
          clearTimeout(this.timer);
          geo.offChange(onFix);
          geo.stop();
        } catch (e) {}
        if (lat == null) {
          this.fail('GPS: нет сигнала');
          return;
        }
        const latR = Math.round(lat * 10) / 10;
        const lonR = Math.round(lon * 10) / 10;
        try {
          this.statusW.setProperty(prop.TEXT, 'определено: ' + latR + ', ' + lonR);
        } catch (e) {}
        const builder = getApp()._options.globalData.messageBuilder;
        builder
          .request(
            { method: METHOD_SET_CFG, params: { geoMode: 'gps', lat: latR, lon: lonR, city: 'GPS' } },
            { timeout: 5000 }
          )
          .then(() => replace({ url: 'page/settings' }))
          .catch(() => replace({ url: 'page/settings' }));
      };

      const onFix = () => {
        if (geo.getStatus() === 'A') {
          finish(geo.getLatitude({ format: 'DD' }), geo.getLongitude({ format: 'DD' }));
        }
      };

      geo.start();
      geo.onChange(onFix);
      onFix();

      this.timer = setTimeout(() => finish(null, null), 15000);
    } catch (e) {
      this.fail('GPS недоступен: ' + String(e).slice(0, 30));
    }
  },

  fail(message) {
    try {
      this.statusW.setProperty(prop.TEXT, message);
    } catch (e) {}
    createWidget(widget.BUTTON, {
      x: (W - px(200)) / 2,
      y: px(300),
      w: px(200),
      h: px(48),
      text_size: px(20),
      radius: px(24),
      normal_color: 0x1c1d21,
      press_color: 0x2a2b30,
      text: 'Повторить',
      click_func: () => replace({ url: 'page/gps' }),
    });
    createWidget(widget.BUTTON, {
      x: (W - px(200)) / 2,
      y: px(360),
      w: px(200),
      h: px(48),
      text_size: px(20),
      radius: px(24),
      normal_color: 0x1c1d21,
      press_color: 0x2a2b30,
      text: 'Назад',
      click_func: () => replace({ url: 'page/settings' }),
    });
  },
});
