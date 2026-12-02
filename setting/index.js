import { CFG_KEY, DEFAULT_CFG } from '../shared/constants';
import { QUICK_CITIES } from './cities';

// Экран настроек в приложении Zepp на телефоне.
// View/Text/TextInput/Toggle/Button — глобальные для settings-страницы.
AppSettingsPage({
  build(props) {
    try {
      return this.buildInner(props);
    } catch (e) {
      console.log('riders settings: crash ' + (e && e.message ? e.message : String(e)));
      return View({ style: { padding: '10px' } }, [
        Text({ style: { fontSize: '14px', color: '#b3261e' } }, ['Ошибка: ' + String(e)]),
        Text({ style: { fontSize: '12px', color: '#333' } }, ['riders 1.0.3']),
      ]);
    }
  },

  buildInner(props) {
    console.log('riders settings: build start');
    const storage = props.settingsStorage;

    let cfg = Object.assign({}, DEFAULT_CFG);
    try {
      const raw = storage.getItem(CFG_KEY);
      if (raw) cfg = Object.assign({}, DEFAULT_CFG, JSON.parse(raw));
    } catch (e) {
      // повреждённые настройки — начинаем с дефолта
    }

    const save = (patch) => {
      const next = Object.assign({}, cfg, patch);
      storage.setItem(CFG_KEY, JSON.stringify(next));
    };

    const children = [Text({ style: { fontSize: '11px', color: '#0a84ff' } }, ['riders 1.0.3'])];

    const safe = (label, make) => {
      try {
        return make();
      } catch (e) {
        return Text({ style: { fontSize: '12px', color: '#b3261e' } }, [
          'ERR ' + label + ': ' + String(e && e.message ? e.message : e),
        ]);
      }
    };

    // --- ЛОКАЦИЯ ---
    children.push(...safe('loc', () => [
      Text({ style: { fontSize: '13px', fontWeight: '700', color: '#8e8e93', margin: '14px 0 6px 4px' } }, ['ЛОКАЦИЯ']),
      Toggle({
        label: 'Определять по телефону (IP)',
        value: !!cfg.geoAuto,
        onChange: (v) => save({ geoAuto: !!v }),
      }),
      TextInput({
        bold: false,
        value: cfg.city == null ? '' : String(cfg.city),
        placeholder: 'Город',
        subStyle: { color: '#111', fontSize: '15px' },
        onChange: (v) => {
          const clean = String(v == null ? '' : v);
          if (clean !== String(cfg.city == null ? '' : cfg.city)) save({ city: clean, geoAuto: false });
        },
      }),
      Text({ style: { fontSize: '11px', color: '#8e8e93', margin: '2px 4px 0 4px' } }, ['Город (точность прогноза — город)']),
      View(
        { style: { display: 'flex', flexWrap: 'wrap', margin: '4px 0' } },
        QUICK_CITIES.map((c) =>
          Button({
            label: c.name,
            style: {
              fontSize: '12px',
              fontWeight: '600',
              borderRadius: '16px',
              background: cfg.city === c.name && !cfg.geoAuto ? '#0a84ff' : '#e0e0e0',
              color: cfg.city === c.name && !cfg.geoAuto ? 'white' : '#333',
              padding: '6px 12px',
              margin: '3px',
            },
            onClick: () => save({ city: c.name, lat: c.lat, lon: c.lon, geoAuto: false }),
          })
        )
      ),
    ]));

    // --- ЭКРАН ---
    children.push(...safe('screen', () => [
      Text({ style: { fontSize: '13px', fontWeight: '700', color: '#8e8e93', margin: '14px 0 6px 4px' } }, ['ЭКРАН ЧАСОВ']),
      Toggle({
        label: 'Показывать погоду вне сезона',
        value: cfg.showWeatherOffseason !== false,
        onChange: (v) => save({ showWeatherOffseason: !!v }),
      }),
      Text({ style: { fontSize: '11px', color: '#8e8e93', margin: '2px 4px 0 4px' } }, [
        'Включено: до старта сезона на главном экране прогноз-светофор. Выключено: отсчёт дней до сезона.',
      ]),
    ]));

    // --- СЕЗОН ---
    children.push(...safe('season', () => [
      Text({ style: { fontSize: '13px', fontWeight: '700', color: '#8e8e93', margin: '14px 0 6px 4px' } }, ['СЕЗОН']),
      TextInput({
        bold: false,
        value: cfg.seasonStart == null ? '' : String(cfg.seasonStart),
        placeholder: '15.04',
        subStyle: { color: '#111', fontSize: '15px' },
        onChange: (v) => {
          const clean = String(v == null ? '' : v);
          if (clean !== String(cfg.seasonStart == null ? '' : cfg.seasonStart)) save({ seasonStart: clean });
        },
      }),
      Text({ style: { fontSize: '11px', color: '#8e8e93', margin: '2px 4px 0 4px' } }, ['Начало сезона (ДД.ММ)']),
      TextInput({
        bold: false,
        value: cfg.seasonEnd == null ? '' : String(cfg.seasonEnd),
        placeholder: '15.10',
        subStyle: { color: '#111', fontSize: '15px' },
        onChange: (v) => {
          const clean = String(v == null ? '' : v);
          if (clean !== String(cfg.seasonEnd == null ? '' : cfg.seasonEnd)) save({ seasonEnd: clean });
        },
      }),
      Text({ style: { fontSize: '11px', color: '#8e8e93', margin: '2px 4px 0 4px' } }, ['Конец сезона (ДД.ММ)']),
    ]));

    // --- ИСТОЧНИКИ ---
    children.push(...safe('sources', () => [
      Text({ style: { fontSize: '13px', fontWeight: '700', color: '#8e8e93', margin: '14px 0 6px 4px' } }, ['ИСТОЧНИКИ ПОГОДЫ']),
      Text({ style: { fontSize: '11px', color: '#8e8e93', margin: '0 4px 6px 4px' } }, [
        'Open-Meteo работает без ключа. С российскими источниками прогноз надёжнее: берётся худший из доступных.',
      ]),
      TextInput({
        bold: false,
        value: cfg.yandexKey == null ? '' : String(cfg.yandexKey),
        placeholder: 'необязательно',
        subStyle: { color: '#111', fontSize: '15px' },
        onChange: (v) => {
          const clean = String(v == null ? '' : v).trim();
          if (clean !== String(cfg.yandexKey == null ? '' : cfg.yandexKey)) save({ yandexKey: clean });
        },
      }),
      Text({ style: { fontSize: '11px', color: '#8e8e93', margin: '2px 4px 0 4px' } }, ['Яндекс Погода — API-ключ']),
      TextInput({
        bold: false,
        value: cfg.gismeteoKey == null ? '' : String(cfg.gismeteoKey),
        placeholder: 'необязательно',
        subStyle: { color: '#111', fontSize: '15px' },
        onChange: (v) => {
          const clean = String(v == null ? '' : v).trim();
          if (clean !== String(cfg.gismeteoKey == null ? '' : cfg.gismeteoKey)) save({ gismeteoKey: clean });
        },
      }),
      Text({ style: { fontSize: '11px', color: '#8e8e93', margin: '2px 4px 0 4px' } }, ['Gismeteo — API-токен']),
    ]));

    return View({ style: { padding: '10px' } }, children);
  },
});
