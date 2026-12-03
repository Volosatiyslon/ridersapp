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

// Дефолтная конфигурация, пока пользователь не открыл настройки
export const DEFAULT_CFG = {
  city: "Москва",
  lat: 55.7522,
  lon: 37.6156,
  geoMode: "city", // 'city' | 'gps' — координаты берутся с часов
  seasonStart: "15.04",
  seasonEnd: "15.10",
  showWeatherOffseason: true,
  cardMode: "auto", // 'auto' | 'forecast' | 'countdown'
  yandexKey: "",
  gismeteoKey: "",
  weatherapiKey: "",
  openweatherKey: "",
};

export const CFG_KEY = "riders_cfg";
export const CACHE_KEY = "_wx_cache";
export const CACHE_TTL_MS = 3 * 60 * 60 * 1000; // обновление погоды раз в 3 часа
export const STALE_MS = 30 * 60 * 1000; // главный экран обновляет данные, если кеш старше
