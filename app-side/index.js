import { MessageBuilder } from '../shared/message-side';
import { buildData } from './weather';
import { METHOD_GET_DATA } from '../shared/constants';

const messageBuilder = new MessageBuilder();

AppSideService({
  onInit() {
    messageBuilder.listen(() => {});

    messageBuilder.on('request', (ctx) => {
      const jsonRpc = messageBuilder.buf2Json(ctx.request.payload);
      if (jsonRpc.method === METHOD_GET_DATA) {
        buildData()
          .then((data) => {
            ctx.response({ data: { result: data } });
          })
          .catch((e) => {
            ctx.response({ data: { result: { ok: false, error: String(e) } } });
          });
      }
    });
  },

  onRun() {},

  onDestroy() {},
});
