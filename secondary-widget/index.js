import { bootCard } from '../shared/card-ui';

// SecondaryWidget: свайп влево от циферблата, полный экран 480x480.
// Макет карточки центрируется по вертикали.
const W = 480;
const H = 480;
const OY = Math.round((H - 240) / 2);

if (typeof SecondaryWidget !== 'undefined') {
  SecondaryWidget({
    state: {},
    onInit() {},
    build() {
      bootCard(W, H, OY);
    },
  });
} else if (typeof AppWidget !== 'undefined') {
  AppWidget({
    state: {},
    build() {
      bootCard(W, H, OY);
    },
  });
} else {
  bootCard(W, H, OY);
}
