import { CFG_KEY, DEFAULT_CFG } from '../shared/constants';
import { QUICK_CITIES } from './cities';

// Экран настроек в приложении Zepp на телефоне.
// Компоненты View/Text/TextInput/Toggle/Button — глобальные для settings-страницы.
AppSettingsPage({
  build(props) {
    try {
      console.log('[riders] settings: build start');
    } catch (e) {}
    try {
      return this.buildInner(props);
    } catch (e) {
      console.log('[riders] settings: CRASH ' + (e && e.message ? e.message : String(e)));
      return View({ style: { padding: '10px' } }, [
        Text({ style: { fontSize: '14px', color: '#b3261e' } }, ['Ошибка: ' + String(e)]),
        Text({ style: { fontSize: '12px', color: '#333' } }, ['riders 1.0.5']),
      ]);
    }
  },

  buildInner(props) {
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

    const sectionTitle = (text) =>
      Text({
        paragraph: false,
        style: {
          fontSize: '13px',
          fontWeight: '700',
          color: '#8e8e93',
          letterSpacing: '1px',
          margin: '14px 0 6px 4px',
        },
      }, [text]);

    const textField = (label, value, onValue, placeholder) =>
      View({ style: { margin: '6px 0' } }, [
        TextInput({
          bold: false,
          value: value == null ? '' : String(value),
          placeholder: placeholder || label,
          subStyle: { color: '#111', fontSize: '15px' },
          onChange: (v) => {
            const clean = String(v == null ? '' : v);
            if (clean === String(value == null ? '' : value)) return;
            onValue(clean);
          },
        }),
        Text({
          paragraph: false,
          style: { fontSize: '11px', color: '#8e8e93', margin: '2px 4px 0 4px' },
        }, [label]),
      ]);

    const cityButtons = View(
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
          onClick: () =>
            save({ city: c.name, lat: c.lat, lon: c.lon, geoAuto: false }),
        })
      )
    );

    console.log('[riders] settings: build ok, city=' + cfg.city);

    return View(
      { style: { padding: '10px' } },
      [
        Text({ style: { fontSize: '10px', color: '#0a84ff', margin: '0 0 4px 4px' } }, ['riders 1.0.5']),
        sectionTitle('ЛОКАЦИЯ'),
        Toggle({
          label: 'Определять по телефону (IP)',
          value: !!cfg.geoAuto,
          subStyle: { color: '#8e8e93', fontSize: '11px' },
          onChange: (v) => save({ geoAuto: !!v }),
        }),
        textField('Город (точность прогноза — город)', cfg.city, (v) =>
          save({ city: v, geoAuto: false })
        ),
        cityButtons,

        sectionTitle('ЭКРАН ЧАСОВ'),
        Toggle({
          label: 'Показывать погоду вне сезона',
          value: cfg.showWeatherOffseason !== false,
          subStyle: { color: '#8e8e93', fontSize: '11px' },
          onChange: (v) => save({ showWeatherOffseason: !!v }),
        }),
        Text({
          paragraph: true,
          style: { fontSize: '11px', color: '#8e8e93', margin: '2px 4px 0 4px' },
        }, [
          'Включено: до старта сезона на главном экране прогноз-светофор. Выключено: отсчёт дней до сезона.',
        ]),

        sectionTitle('СЕЗОН'),
        textField('Начало сезона (ДД.ММ)', cfg.seasonStart, (v) => save({ seasonStart: v }), '15.04'),
        textField('Конец сезона (ДД.ММ)', cfg.seasonEnd, (v) => save({ seasonEnd: v }), '15.10'),

        sectionTitle('ИСТОЧНИКИ ПОГОДЫ'),
        Text({
          paragraph: true,
          style: { fontSize: '11px', color: '#8e8e93', margin: '0 4px 6px 4px' },
        }, [
          'Open-Meteo работает без ключа. С российскими источниками прогноз надёжнее: агрегатор берёт худший из доступных прогнозов.',
        ]),
        textField('Яндекс Погода — API-ключ', cfg.yandexKey, (v) => save({ yandexKey: v.trim() }), 'необязательно'),
        textField('Gismeteo — API-токен', cfg.gismeteoKey, (v) => save({ gismeteoKey: v.trim() }), 'необязательно'),
        textField('WeatherAPI.com — ключ', cfg.weatherapiKey, (v) => save({ weatherapiKey: v.trim() }), 'необязательно'),
        textField('OpenWeather — APPID', cfg.openweatherKey, (v) => save({ openweatherKey: v.trim() }), 'необязательно'),
      ]
    );
  },
});
