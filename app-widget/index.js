import { bootCard, getSize } from '../shared/card-ui';

// Shortcut card: свайп вправо от циферблата. Высота по умолчанию 50% экрана.
const { w, h } = getSize(480, 240);
const OY = 0;

if (typeof AppWidget !== 'undefined') {
  AppWidget({
    state: {},
    onInit() {},
    build() {
      bootCard(w, h, OY);
    },
  });
} else if (typeof SecondaryWidget !== 'undefined') {
  SecondaryWidget({
    state: {},
    build() {
      bootCard(w, h, OY);
    },
  });
} else {
  bootCard(w, h, OY);
}
