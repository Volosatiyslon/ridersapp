import { createCard, getSize } from '../shared/card-ui';

// Shortcut card: свайп вправо от циферблата. Высота по умолчанию 50% экрана.
const { w, h } = getSize(480, 240);
const OY = 0;
let card = null;

if (typeof AppWidget !== 'undefined') {
  AppWidget({
    state: {},
    onInit() {},
    build() {
      card = createCard(w, h, OY);
    },
    onResume() {
      if (card) card.refresh();
    },
  });
} else if (typeof SecondaryWidget !== 'undefined') {
  SecondaryWidget({
    state: {},
    build() {
      card = createCard(w, h, OY);
    },
    onResume() {
      if (card) card.refresh();
    },
  });
} else {
  card = createCard(w, h, OY);
}
