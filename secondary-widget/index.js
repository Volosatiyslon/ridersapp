import { bootCard } from '../shared/card-ui';

// SecondaryWidget: свайп влево от циферблата, полный экран 480x480.
// Макет карточки центрируется по вертикали.
const W = 480;
const H = 480;
const OY = Math.round((H - 240) / 2);

const builderProvider = () => getApp()._options.globalData.messageBuilder;

if (typeof SecondaryWidget !== 'undefined') {
  SecondaryWidget({
    state: {},
    onInit() {},
    build() {
      bootCard(builderProvider, W, H, OY);
    },
  });
} else if (typeof AppWidget !== 'undefined') {
  AppWidget({
    state: {},
    build() {
      bootCard(builderProvider, W, H, OY);
    },
  });
} else {
  bootCard(builderProvider, W, H, OY);
}
