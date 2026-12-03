import {
  DEFAULT_CFG,
  CFG_KEY,
  CACHE_KEY,
  CACHE_TTL_MS,
} from '../shared/constants';

// ==================== Настройки ====================
// Глобальный объект `settings` доступен в app-side service (см. шаблон todo-list)
function readCfg() {
  try {
    const raw = settings.settingsStorage.getItem(CFG_KEY);
    if (!raw) return Object.assign({}, DEFAULT_CFG);
    return Object.assign({}, DEFAULT_CFG, JSON.parse(raw));
  } catch (e) {
    return Object.assign({}, DEFAULT_CFG);
  }
}

// Записать конфиг (например, пришедший с часов), сохранив ключи API из телефонных настроек
function writeCfg(patch) {
  const merged = Object.assign({}, readCfg(), patch);
  try {
    settings.settingsStorage.setItem(CFG_KEY, JSON.stringify(merged));
  } catch (e) {
    // ignore
  }
  return merged;
}

// Сбросить кеш погоды (меняется город/режим гео)
function invalidateCache() {
  try {
    settings.settingsStorage.removeItem(CACHE_KEY);
  } catch (e) {
    try {
      settings.settingsStorage.setItem(CACHE_KEY, JSON.stringify({ ts: 0 }));
    } catch (e2) {
      // ignore
    }
  }
}

function readCache() {
  try {
    const raw = settings.settingsStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function writeCache(obj) {
  try {
    settings.settingsStorage.setItem(CACHE_KEY, JSON.stringify(obj));
  } catch (e) {
    // ignore
  }
}

function jsonOf(res) {
  if (!res) throw new Error('empty response');
  const body = typeof res.body === 'string' ? JSON.parse(res.body) : res.body;
  if (!body) throw new Error('bad body');
  return body;
}

// ==================== Сезон ====================
function parseDateDM(s, fallbackM, fallbackD) {
  const m = /^(\d{1,2})\.(\d{1,2})$/.exec(String(s || '').trim());
  if (!m) return { m: fallbackM, d: fallbackD };
  const month = parseInt(m[1], 10);
  const day = parseInt(m[2], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return { m: fallbackM, d: fallbackD };
  return { m: month, d: day };
}

// state: 'off' (отсчёт до старта) | 'on' (сезон идёт, дней до конца)
function seasonInfo(cfg, now) {
  const start = parseDateDM(cfg.seasonStart, 4, 15);
  const end = parseDateDM(cfg.seasonEnd, 10, 15);
  const y = now.getFullYear();

  let startDate = new Date(y, start.m - 1, start.d, 0, 0, 0);
  let endDate = new Date(y, end.m - 1, end.d, 23, 59, 59);
  if (endDate.getTime() < startDate.getTime()) {
    // сезон через новый год (например 15.10 -> 15.04)
    endDate.setFullYear(y + 1);
  }
  if (now.getTime() > endDate.getTime()) {
    startDate.setFullYear(y + 1);
    const days = Math.ceil((startDate.getTime() - now.getTime()) / 86400000);
    return { state: 'off', days };
  }
  if (now.getTime() < startDate.getTime()) {
    const days = Math.ceil((startDate.getTime() - now.getTime()) / 86400000);
    return { state: 'off', days };
  }
  const days = Math.ceil((endDate.getTime() - now.getTime()) / 86400000);
  return { state: 'on', days };
}

// ==================== Локация ====================
// 'gps' — координаты, полученные часами (приходят в cfg при выборе режима GPS),
// 'city' — город по названию через бесплатный geocoder Open-Meteo
async function geocodeCity(name) {
  const url =
    'https://geocoding-api.open-meteo.com/v1/search?count=1&language=ru&format=json&name=' +
    encodeURIComponent(name);
  const res = await fetch({ url, method: 'GET' });
  const j = jsonOf(res);
  const hit = j && j.results && j.results[0];
  if (!hit) throw new Error('city not found');
  return { lat: hit.latitude, lon: hit.longitude, city: hit.name };
}

async function resolveLocation(cfg, cache, coords) {
  if (coords && coords.lat != null) {
    return { lat: coords.lat, lon: coords.lon, city: 'GPS' };
  }
  const name = cfg.city || DEFAULT_CFG.city;
  // координаты, сохранённые ранее для этого города
  if (cache && cache.geoCity === name && cache.geoLat != null) {
    return { lat: cache.geoLat, lon: cache.geoLon, city: cache.geoCity };
  }
  try {
    const loc = await geocodeCity(name);
    return loc;
  } catch (e) {
    return { lat: cfg.lat, lon: cfg.lon, city: name };
  }
}

// ==================== Светофор ====================
// Матрица «температура × осадки», строки — температурные полосы:
// 0: ≥ +10°, 1: +5…+10°, 2: 0…+5°, 3: < 0°
// Столбцы — полосы осадков:
// 0: сухо (<20%), 1: морось (20–50%), 2: дождь (50–70%), 3: ливень/снег (≥70%)
// строки — температурные полосы: 0: >= +15°, 1: +5..+15°, 2: < +5°
// столбцы — вероятность осадков: 0: <20%, 1: 20-50%, 2: 50-70%, 3: >=70%
// < +5° — всегда красный; >= +15° ливень — оранжевый
const MATRIX = [
  [0, 1, 1, 2],
  [1, 2, 2, 3],
  [3, 3, 3, 3],
];

function tempBand(t) {
  if (t == null || isNaN(t)) return 1;
  if (t < 5) return 2;
  if (t < 15) return 1;
  return 0;
}

function precipBand(prob) {
  if (prob == null || isNaN(prob)) return 1;
  if (prob >= 70) return 3;
  if (prob >= 50) return 2;
  if (prob >= 20) return 1;
  return 0;
}

function forecastOf(temp, prob, code) {
  const tb = tempBand(temp);
  const pb = precipBand(prob);
  let color = MATRIX[tb][pb];
  const c = code | 0;
  // тип осадков: гроза или ливень/сильный снег — хуже базовой оценки
  if (c >= 95 || [65, 67, 75, 82, 86].indexOf(c) >= 0) {
    color = Math.max(color, tb === 0 ? 2 : 3);
  }
  return {
    color,
    temp: temp == null ? null : Math.round(temp),
    prob: prob == null ? null : Math.round(prob),
  };
}

// «худшая» точка периода: минимум температуры и максимум вероятности осадков
function worstOf(list) {
  let temp = null;
  let prob = null;
  let code = 0;
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    if (it == null) continue;
    if (it.temp != null && (temp == null || it.temp < temp)) temp = it.temp;
    if (it.prob != null && (prob == null || it.prob > prob)) prob = it.prob;
    if (it.code != null && precipBand(it.prob, it.code) > precipBand(prob, code)) code = it.code;
  }
  return forecastOf(temp, prob, code);
}

// ==================== Источники ====================
// Open-Meteo: бесплатно, без ключа (зарубежный источник, работает всегда)
async function fetchOpenMeteo(loc) {
  const url =
    'https://api.open-meteo.com/v1/forecast' +
    '?latitude=' + loc.lat +
    '&longitude=' + loc.lon +
    '&timezone=auto&forecast_days=2' +
    '&current=temperature_2m,weather_code' +
    '&hourly=temperature_2m,precipitation_probability,weather_code' +
    '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code';
  console.log('[riders] side: open-meteo url ' + url);
  const res = await fetch({ url, method: 'GET' });
  const j = jsonOf(res);

  const times = (j.hourly && j.hourly.time) || [];
  let curIdx = 0;
  if (j.current && j.current.time) {
    for (let i = 0; i < times.length; i++) {
      if (times[i] <= j.current.time) curIdx = i;
    }
  } else {
    curIdx = 0;
  }

  const pointAt = (idx) => ({
    temp: j.hourly.temperature_2m[idx],
    prob: j.hourly.precipitation_probability[idx],
    code: j.hourly.weather_code[idx],
  });

  // прогноз «3 часа» сразу считаем через матрицу светофора
  const idx3 = Math.min(curIdx + 3, times.length - 1);
  const three = forecastOf(
    j.hourly.temperature_2m[idx3],
    j.hourly.precipitation_probability[idx3],
    j.hourly.weather_code[idx3]
  );

  // «сегодня» — худшие условия до конца суток
  const todayDate = times.length ? String(times[curIdx]).slice(0, 10) : '';
  const rest = [];
  for (let i = curIdx; i < times.length; i++) {
    if (String(times[i]).slice(0, 10) !== todayDate) break;
    rest.push(pointAt(i));
  }
  const today = rest.length ? worstOf(rest) : null;

  // «завтра» — суточный блок
  let tomorrow = null;
  if (j.daily && j.daily.time && j.daily.time.length > 1) {
    tomorrow = forecastOf(
      Math.min(j.daily.temperature_2m_min[1], j.daily.temperature_2m_max[1]),
      j.daily.precipitation_probability_max[1],
      j.daily.weather_code[1]
    );
  }

  if (!three && !today && !tomorrow) throw new Error('open-meteo: empty');
  return {
    three: three || today,
    today: today || three,
    tomorrow: tomorrow || today || three,
  };
}

// Яндекс Погода API (РФ): нужен ключ, бесплатный тариф частных лиц
async function fetchYandex(loc, key) {
  const url =
    'https://api.weather.yandex.ru/v2/forecast?lat=' + loc.lat +
    '&lon=' + loc.lon + '&lang=ru_RU';
  const res = await fetch({
    url,
    method: 'GET',
    headers: { 'X-Yandex-API-Key': key },
  });
  const j = jsonOf(res);
  if (j && j.status && j.status >= 400) throw new Error('yandex: http ' + j.status);

  const fc = j.forecast || {};
  let three = null;
  // прогноз по часам, если вернулся
  const hours = fc.hours || [];
  if (j.fact) {
    const target = new Date(Date.now() + 3 * 3600 * 1000);
    const hh = ('0' + target.getHours()).slice(-2);
    for (let i = 0; i < hours.length; i++) {
      const h = hours[i] || {};
      if (String(h.hour || '').slice(0, 2) === hh) {
        three = forecastOf(h.temp, h.prec_prob, h.condition === 'thunder' ? 97 : 0);
        break;
      }
    }
    if (!three) three = forecastOf(j.fact.temp, j.fact.prec_prob, 0);
  }

  // части суток: [0] сегодня, [1] завтра
  const parts = fc.parts || [];
  const dayWorst = (part) => {
    if (!part) return null;
    const sub = part.parts || [part];
    const list = sub.map((p) => ({
      temp: p.temp_avg != null ? p.temp_avg : p.temp,
      prob: p.prec_prob != null ? p.prec_prob : p.prec_probability,
      code: p.condition === 'thunder' ? 97 : 0,
    }));
    return worstOf(list);
  };
  const today = dayWorst(parts[0]);
  const tomorrow = dayWorst(parts[1]);

  if (!three && !today) throw new Error('yandex: empty');
  return {
    three: three || today,
    today: today || three,
    tomorrow: tomorrow || today || three,
  };
}

// Gismeteo API (РФ): нужен X-Gismeteo-Token; эндпоинты public API v2
async function fetchGismeteo(loc, key) {
  const headers = { 'X-Gismeteo-Token': key };
  const base = 'https://api.gismeteo.net/v2';

  // прогноз по координатам: ищем ближайший город и берём его прогноз
  const searchRes = await fetch({
    url: base + '/search/cities/?lang=ru&query=' + encodeURIComponent(loc.city || ''),
    method: 'GET',
    headers,
  });
  const found = jsonOf(searchRes);
  const hit = (found && found.value && found.value[0]) || null;
  if (!hit || hit.id == null) throw new Error('gismeteo: city not found');

  const fcRes = await fetch({
    url: base + '/weather/forecast/' + hit.id + '/?lang=ru&days=2',
    method: 'GET',
    headers,
  });
  const j = jsonOf(fcRes);
  const items = (j && (j.value || j.items)) || [];
  if (!items.length) throw new Error('gismeteo: empty forecast');

  const read = (it) => ({
    temp: it && it.temp && it.temp.air ? it.temp.air.C : null,
    prob: it && it.prec ? (it.prec.prob != null ? it.prec.prob : it.prec.intensity * 25) : null,
    code: 0,
  });

  const firstDate = items[0] && items[0].date && items[0].date.ts != null ? items[0].date.ts : null;
  const nowDay = new Date().toISOString().slice(0, 10);
  const todayItems = [];
  const tomorrowItems = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const d = it && it.date && it.date.time ? String(it.date.time).slice(0, 10) : null;
    if (d === nowDay) todayItems.push(read(it));
    else if (d && d !== nowDay && todayItems.length) tomorrowItems.push(read(it));
  }

  const today = todayItems.length ? worstOf(todayItems) : worstOf(items.slice(0, 4).map(read));
  const tomorrow = tomorrowItems.length ? worstOf(tomorrowItems) : today;
  const three = today;
  return { three, today, tomorrow };
}

// ==================== Сборка ====================
function mergeSources(sources) {
  const horizons = ['three', 'today', 'tomorrow'];
  const out = {};
  for (let h = 0; h < horizons.length; h++) {
    const key = horizons[h];
    let best = null;
    for (let i = 0; i < sources.length; i++) {
      const f = sources[i][key];
      if (!f) continue;
      if (!best || f.color > best.color) best = f; // худший прогноз
    }
    out[key] = best;
  }
  return out;
}

async function buildData(coords) {
  const cfg = readCfg();
  const info = seasonInfo(cfg, new Date());

  const cache = readCache() || {};
  const cacheFresh = cache.wx && cache.ts && Date.now() - cache.ts < CACHE_TTL_MS;
  const cityChanged = cfg.city && cache.geoCity && cache.geoCity !== cfg.city;

  const coordsChanged = coords && cache.geoLat != null && (cache.geoLat !== coords.lat || cache.geoLon !== coords.lon);
  if (!cacheFresh || cityChanged || coordsChanged) {
    const loc = await resolveLocation(cfg, cache, coords);
    console.log('riders side: loc ' + JSON.stringify(loc));
    const sources = [];

    try {
      sources.push(await fetchOpenMeteo(loc));
      console.log('riders side: open-meteo ok');
    } catch (e) {
      console.log('riders side: open-meteo fail ' + (e && e.message ? e.message : String(e)));
    }
    if (cfg.yandexKey) {
      try {
        sources.push(await fetchYandex(loc, cfg.yandexKey));
        console.log('riders side: yandex ok');
      } catch (e) {
        console.log('riders side: yandex fail ' + (e && e.message ? e.message : String(e)));
      }
    }
    if (cfg.gismeteoKey) {
      try {
        sources.push(await fetchGismeteo(loc, cfg.gismeteoKey));
        console.log('riders side: gismeteo ok');
      } catch (e) {
        console.log('riders side: gismeteo fail ' + (e && e.message ? e.message : String(e)));
      }
    }

    if (!sources.length) {
      // нет свежих данных — отдать устаревший кэш, если он есть
      if (cache.wx) return assemble(cfg, info, cache);
      return { ok: false, error: 'NO_SOURCES' };
    }

    cache.wx = mergeSources(sources);
    cache.ts = Date.now();
    cache.geoCity = loc.city || cfg.city;
    cache.geoLat = loc.lat;
    cache.geoLon = loc.lon;
    writeCache(cache);
  }

  return assemble(cfg, info, cache);
}

function assemble(cfg, info, cache) {
  return {
    ok: true,
    state: info.state,
    days: info.days,
    seasonStart: cfg.seasonStart,
    seasonEnd: cfg.seasonEnd,
    city: (cache && cache.geoCity) || cfg.city,
    showWeatherOffseason: cfg.showWeatherOffseason !== false,
    cardMode: cfg.cardMode || 'auto',
    forecasts: [cache.wx.three, cache.wx.today, cache.wx.tomorrow],
  };
}

export { buildData, readCfg, writeCfg, invalidateCache };
