// Общие константы RiderApp (device + side)
// Цвета светофора: индекс 0 = зелёный ... 3 = красный
export const TRAFFIC_COLORS = [0x2fbf44, 0xe6c21a, 0xe8850c, 0xe0342b];
export const TRAFFIC_NAMES = ["GREEN", "YELLOW", "ORANGE", "RED"];

export const COLOR_BG = 0x000000;
export const COLOR_WHITE = 0xffffff;
export const COLOR_GRAY = 0x8e8e93;

export const METHOD_GET_DATA = "GET_DATA";
export const METHOD_GET_CFG = "GET_CFG";
export const METHOD_SET_CFG = "SET_CFG";
export const METHOD_GET_COORDS = "GET_COORDS";

// пресеты селекторов настроек на часах
export const START_PRESETS = ["01.03", "15.03", "01.04", "15.04", "01.05"];
export const END_PRESETS = ["15.09", "01.10", "15.10", "31.10"];
export const CARD_MODES = ["auto", "forecast", "countdown"];
export const CARD_LABELS = { auto: "авто", forecast: "прогноз", countdown: "отсчёт" };

// Дефолтная конфигурация, пока пользователь не открыл настройки
export const DEFAULT_CFG = {
  city: "Москва",
  lat: 55.7522,
  lon: 37.6156,
  seasonStart: "15.04",
  seasonEnd: "15.10",
  showWeatherOffseason: true,
  cardMode: "auto", // 'auto' | 'forecast' | 'countdown'
  yandexKey: "",
  gismeteoKey: "",
};

export const CFG_KEY = "riders_cfg";
export const CACHE_KEY = "_wx_cache";
export const CACHE_TTL_MS = 3 * 60 * 60 * 1000; // обновление погоды раз в 3 часа
export const STALE_MS = 30 * 60 * 1000; // главный экран обновляет данные, если кеш старше
