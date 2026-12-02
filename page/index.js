import { createWidget, widget, align, text_style, prop } from '@zos/ui';
import { px } from '@zos/utils';
import { push, replace } from '@zos/router';
import * as fs from '@zos/fs';
import {
  TRAFFIC_COLORS,
  COLOR_BG,
  COLOR_WHITE,
  COLOR_GRAY,
  METHOD_GET_DATA,
} from '../shared/constants';

const W = px(480);
const MONTHS = ['ЯНВ', 'ФЕВ', 'МАР', 'АПР', 'МАЙ', 'ИЮН', 'ИЮЛ', 'АВГ', 'СЕН', 'ОКТ', 'НОЯ', 'ДЕК'];
const WEEKDAYS = ['ВС', 'ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ'];
const TILE_LABELS = ['3HOURS', 'TODAY', 'TOMORROW'];

function daysWord(n) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return 'ДНЕЙ';
  if (b > 1 && b < 5) return 'ДНЯ';
  if (b === 1) return 'ДЕНЬ';
  return 'ДНЕЙ';
}

function headerDate() {
  const d = new Date();
  return WEEKDAYS[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
}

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
      .request({ method: METHOD_GET_DATA }, { timeout: 15000 })
      .then((resp) => {
        // MessageBuilder отдаёт тело ответа как {result: ...}
        const data = resp && (resp.result || (resp.data && resp.data.result));
        if (!data || !data.ok) {
          const err = (data && data.error) || 'NO_DATA';
          return this.renderError(err);
        }
        this.renderData(data);
      })
      .catch(() => this.renderError('TIMEOUT'));
  },

  hideLoading() {
    if (!this.loadingW) return;
    try {
      this.loadingW.setProperty(prop.TEXT, '');
    } catch (e) {
      // setProperty(TEXT) недоступен
    }
    try {
      this.loadingW.setProperty(prop.Y, 600);
    } catch (e) {
      // сдвиг за экран тоже недоступен
    }
  },

  renderError(reason) {
    this.hideLoading();
    centerText('Нет данных', 160, 40, 26, COLOR_WHITE);
    centerText(String(reason || ''), 205, 24, 15, 0xff9f0a);
    centerText('Проверь интернет на телефоне', 235, 22, 13, COLOR_GRAY);
    this.renderHelpButton();
    createWidget(widget.BUTTON, {
      x: (W - px(220)) / 2,
      y: px(285),
      w: px(220),
      h: px(50),
      text_size: px(20),
      radius: px(25),
      normal_color: 0x1c1d21,
      press_color: 0x2a2b30,
      text: 'Повторить',
      click_func: () => {
        replace({ url: 'page/index' });
      },
    });
  },

  renderHelpButton() {
    // нижний ряд: легенда и настройки
    createWidget(widget.BUTTON, {
      x: px(110),
      y: px(420),
      w: px(110),
      h: px(40),
      text_size: px(18),
      radius: px(20),
      normal_color: 0x161719,
      press_color: 0x2a2b30,
      text: '?',
      click_func: () => {
        push({ url: 'page/legend' });
      },
    });
    createWidget(widget.BUTTON, {
      x: px(240),
      y: px(420),
      w: px(130),
      h: px(40),
      text_size: px(15),
      radius: px(20),
      normal_color: 0x161719,
      press_color: 0x2a2b30,
      text: 'НАСТРОЙКИ',
      click_func: () => {
        push({ url: 'page/settings' });
      },
    });
  },

  renderData(data) {
    this.hideLoading();
    // сохраняем последний ответ для карточки (она рисует из кеша часов)
    try {
      fs.writeFileSync({
        path: 'riders_last.json',
        data: JSON.stringify(data),
        options: { encoding: 'utf8' },
      });
      console.log('[riders] main: cache write ok');
    } catch (e) {
      console.log('[riders] main: cache write fail ' + String(e).slice(0, 60));
    }
    // показывать погоду вне сезона (переключатель в настройках, по умолчанию вкл)
    const preview = data.showWeatherOffseason !== false;
    if (data.state === 'on') this.renderSeason(data, false);
    else if (preview) this.renderSeason(data, true);
    else {
      const city = (data.city || '').toUpperCase();
      this.renderOffseason(data, city);
    }
    this.renderHelpButton();
  },

  // Вне сезона: большой отсчёт до старта
  renderOffseason(data, city) {
    centerText(city + ' · ' + headerDate(), 96, 26, 19, COLOR_GRAY);
    centerText(String(data.days), 140, 190, 172, COLOR_WHITE);
    centerText('дней до сезона', 326, 40, 31, COLOR_WHITE);
    centerText('старт ' + (data.seasonStart || ''), 372, 26, 18, COLOR_GRAY);
  },

  // Сезон идёт (или предпросмотр вне сезона): дней до конца/начала + три плашки.
  // В круг вписан невидимый квадрат (336x336), в нём — три
  // горизонтальные плашки, каждая окрашена в цвет прогноза.
  renderSeason(data, preview) {
    centerText(preview ? 'ДО НАЧАЛА СЕЗОНА' : 'ДО КОНЦА СЕЗОНА', 16, 20, 13, COLOR_GRAY);
    centerText(data.days + ' ' + daysWord(data.days), 30, 48, 38, COLOR_WHITE);

    const sqX = (W - px(252)) / 2;
    const tileW = px(252);
    const tileH = px(106);
    const gap = px(8);
    const forecasts = data.forecasts || [];
    for (let i = 0; i < 3; i++) {
      const y = px(72) + i * (tileH + gap);
      const f = forecasts[i] || {};
      const color = TRAFFIC_COLORS[f.color] || COLOR_GRAY;
      createWidget(widget.FILL_RECT, {
        x: sqX,
        y: y,
        w: tileW,
        h: tileH,
        radius: px(16),
        color,
      });
      createWidget(widget.TEXT, {
        x: sqX,
        y: y,
        w: tileW,
        h: tileH,
        color: COLOR_WHITE,
        text_size: px(22),
        align_h: align.CENTER_H,
        align_v: align.CENTER_V,
        text_style: text_style.NONE,
        text: TILE_LABELS[i],
      });
    }
  },
});
