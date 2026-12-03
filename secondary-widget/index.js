import { createDaysCard } from '../shared/days-card';

// SecondaryWidget: свайп влево от циферблата, полный экран 480x480.
// Макет карточки центрируется по вертикали.
const W = 480;
const H = 480;
const OY = Math.round((H - 240) / 2);
let card = null;

if (typeof SecondaryWidget !== 'undefined') {
  SecondaryWidget({
    state: {},
    onInit() {},
    build() {
      card = createDaysCard(W, H, OY);
    },
    onResume() {
      if (card) card.refresh();
    },
  });
} else if (typeof AppWidget !== 'undefined') {
  AppWidget({
    state: {},
    build() {
      card = createDaysCard(W, H, OY);
    },
    onResume() {
      if (card) card.refresh();
    },
  });
} else {
  card = createDaysCard(W, H, OY);
}
