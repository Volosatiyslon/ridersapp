import { createWidget, widget, align, text_style } from '@zos/ui';
import { px } from '@zos/utils';
import { COLOR_BG, COLOR_WHITE, COLOR_GRAY } from '../shared/constants';

const W = px(480);

const ROWS = [
  { color: 0x2fbf44, name: 'ЗЕЛЁНЫЙ', desc: '≥ +10° и сухо' },
  { color: 0xe6c21a, name: 'ЖЁЛТЫЙ', desc: '≥ +10°, морось или небольшой дождь' },
  { color: 0xe8850c, name: 'ОРАНЖЕВЫЙ', desc: 'сухо при +0…+10°, ливень при тепле' },
  { color: 0xe0342b, name: 'КРАСНЫЙ', desc: 'осадки при +0…+10°, ниже 0°' },
];

Page({
  build() {
    createWidget(widget.FILL_RECT, { x: 0, y: 0, w: W, h: W, color: COLOR_BG });

    createWidget(widget.TEXT, {
      x: 0,
      y: px(80),
      w: W,
      h: px(24),
      color: COLOR_GRAY,
      text_size: px(17),
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: 'СВЕТОФОР',
    });

    for (let i = 0; i < ROWS.length; i++) {
      const row = ROWS[i];
      const y = px(130) + i * px(82);
      createWidget(widget.FILL_RECT, {
        x: px(64),
        y: y + px(6),
        w: px(28),
        h: px(28),
        radius: px(14),
        color: row.color,
      });
      createWidget(widget.TEXT, {
        x: px(110),
        y: y,
        w: W - px(130),
        h: px(28),
        color: COLOR_WHITE,
        text_size: px(21),
        align_h: align.LEFT,
        align_v: align.CENTER_V,
        text_style: text_style.NONE,
        text: row.name,
      });
      createWidget(widget.TEXT, {
        x: px(110),
        y: y + px(30),
        w: W - px(130),
        h: px(24),
        color: COLOR_GRAY,
        text_size: px(16),
        align_h: align.LEFT,
        align_v: align.CENTER_V,
        text_style: text_style.NONE,
        text: row.desc,
      });
    }
  },
});
