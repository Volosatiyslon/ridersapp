import { MessageBuilder } from '../shared/message-side';
import { buildData, readCfg, writeCfg, invalidateCache } from './weather';
import {
  METHOD_GET_DATA,
  METHOD_GET_CFG,
  METHOD_SET_CFG,
  METHOD_GET_COORDS,
} from '../shared/constants';

const messageBuilder = new MessageBuilder();

AppSideService({
  onInit() {
    console.log('riders side: onInit');
    messageBuilder.listen(() => {});

    messageBuilder.on('request', (ctx) => {
      const jsonRpc = messageBuilder.buf2Json(ctx.request.payload);
      console.log('riders side: request ' + jsonRpc.method);

      if (jsonRpc.method === METHOD_GET_DATA) {
        buildData(jsonRpc.params && jsonRpc.params.lat != null ? { lat: jsonRpc.params.lat, lon: jsonRpc.params.lon } : null)
          .then((data) => {
            console.log('riders side: ok ' + JSON.stringify(data).slice(0, 200));
            ctx.response({ data: { result: data } });
          })
          .catch((e) => {
            console.log('riders side: fail ' + (e && e.message ? e.message : String(e)));
            ctx.response({ data: { result: { ok: false, error: String(e) } } });
          });
      } else if (jsonRpc.method === METHOD_GET_CFG) {
        ctx.response({ data: { result: { ok: true, cfg: readCfg() } } });
      } else if (jsonRpc.method === METHOD_SET_CFG) {
        const before = readCfg();
        const patch = jsonRpc.params || {};
        const merged = writeCfg(patch);
        if (merged.city !== before.city || !!merged.geoAuto !== !!before.geoAuto || merged.geoMode !== before.geoMode) {
          invalidateCache();
          console.log('riders side: cache invalidated (city/geo changed)');
        }
        ctx.response({ data: { result: { ok: true, cfg: merged } } });
      } else if (jsonRpc.method === METHOD_GET_COORDS) {
        // «геолокация» телефона: IP-lookup (ipwho.is, бесплатно, без ключа)
        fetch({ url: 'https://ipwho.is/', method: 'GET' })
          .then((res) => {
            const j = typeof res.body === 'string' ? JSON.parse(res.body) : res.body;
            if (j && j.latitude != null && j.longitude != null) {
              const lat = Math.round(j.latitude * 100) / 100;
              const lon = Math.round(j.longitude * 100) / 100;
              console.log('riders side: coords ' + lat + ',' + lon + ' (' + (j.city || '') + ')');
              ctx.response({ data: { result: { ok: true, lat, lon, city: j.city || '' } } });
            } else {
              ctx.response({ data: { result: { ok: false, error: 'NO_FIX' } } });
            }
          })
          .catch((e) => {
            ctx.response({ data: { result: { ok: false, error: String(e).slice(0, 40) } } });
          });
      }
    });
  },

  onRun() {},

  onDestroy() {},
});
