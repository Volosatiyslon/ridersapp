import { MessageBuilder } from '../shared/message-side';
import { buildData } from './weather';
import { METHOD_GET_DATA } from '../shared/constants';

const messageBuilder = new MessageBuilder();

AppSideService({
  onInit() {
    console.log('riders side: onInit');
    messageBuilder.listen(() => {});

    messageBuilder.on('request', (ctx) => {
      const jsonRpc = messageBuilder.buf2Json(ctx.request.payload);
      console.log('riders side: request ' + jsonRpc.method);
      if (jsonRpc.method === METHOD_GET_DATA) {
        buildData()
          .then((data) => {
            console.log('riders side: ok ' + JSON.stringify(data).slice(0, 200));
            ctx.response({ data: { result: data } });
          })
          .catch((e) => {
            console.log('riders side: fail ' + (e && e.message ? e.message : String(e)));
            ctx.response({ data: { result: { ok: false, error: String(e) } } });
          });
      }
    });
  },

  onRun() {},

  onDestroy() {},
});
