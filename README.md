# RidersApp

Мини-приложение Zepp OS для мотоциклистов: обратный отсчёт до мотосезона, а в сезон —
дней до конца + прогноз «светофором» на 3 часа / сегодня / завтра.

Целевое устройство: **Amazfit T-Rex 3 Pro 48mm** (480×480, круглый AMOLED, Zepp OS 6 / API 2.0).

## Установка по QR-коду

Отсканируйте QR в приложении Zepp (Developer Mode → сканирование):

![Install QR](qr-install.png)

Ссылка внутри QR:

```
zpkd1://raw.githubusercontent.com/Volosatiyslon/ridersapp/main/release/ridersapp-1.4.1.zab
```

(готовый пакет лежит в `release/ridersapp-1.4.1.zab`; новый QR после пересборки:
`npx qrcode -o qr-install.png -w 512 -m 2 "zpkd1://raw.githubusercontent.com/Volosatiyslon/ridersapp/main/release/ridersapp-<версия>.zab"`)

## URL запроса прогноза (Open-Meteo)

Один запрос покрывает все три горизонта (3 часа / сегодня / завтра):

```
https://api.open-meteo.com/v1/forecast?latitude=<lat>&longitude=<lon>&timezone=auto&forecast_days=2&current=temperature_2m,weather_code&hourly=temperature_2m,precipitation_probability,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code
```

Пример для Москвы:

```
https://api.open-meteo.com/v1/forecast?latitude=55.75&longitude=37.62&timezone=auto&forecast_days=2&current=temperature_2m,weather_code&hourly=temperature_2m,precipitation_probability,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code
```

Координаты часы берут со своего GPS (точность до сотых градуса) при каждом обновлении и передают их в side-сервис; полный URL также пишется в лог side-сервиса (`[riders] side: open-meteo url …`).

## Настройки на часах

Страница настроек открывается кнопкой ⚙ на главном экране (или прокруткой вниз в скролл-режиме) и содержит три больших селектора: «Сезон: с …», «Сезон: по …», «Карточка: …» — нажатие переключает значение. Даты сезона — пресеты: 01.03 / 15.03 / 01.04 / 15.04 / 01.05 (старт) и 15.09 / 01.10 / 15.10 / 31.10 (конец).

## Логика

## Логика

- **Вне сезона** — крупный отсчёт «N дней до сезона», дата старта задаётся в настройках (по умолчанию 15.04).
- **Сезон идёт** — «до конца сезона N дней» + три плашки `3HOURS / TODAY / TOMORROW`.
  Плашка целиком окрашена в цвет прогноза:
  - 🟢 зелёный — ≥ +10° и сухо
  - 🟡 жёлтый — +5…+10° или морось
  - 🟠 оранжевый — 0…+5° или сильный дождь
  - 🔴 красный — ниже 0°, гололёд, ливень

  Таблица «температура × осадки» — в `app-side/weather.js` (`MATRIX`).
- **Shortcut-карточка** (быстрый доступ с циферблата): вне сезона — «N DAYS BEFORE SEASON»,
  в сезоне — `RIDE FORECAST` + цветная полоса прогноза на 3 часа.
- **Легенда** — кнопка `?` внизу основного экрана.

## Источники погоды

| Источник | Ключ | Примечание |
|---|---|---|
| Open-Meteo | не нужен | зарубежный, работает из коробки |
| Яндекс Погода API | опционально | РФ, бесплатный тариф для частных лиц |
| Gismeteo API | опционально | РФ, `X-Gismeteo-Token` |

Агрегация — **худший прогноз** из доступных источников (консервативно, для безопасности).
Кэш погоды на 3 часа хранится в app-side service.

## Локация

- «Определять по телефону (IP)» — через `ipwho.is`;
- город из настроек — координаты подтягиваются бесплатным geocoder Open-Meteo;
- точность — город, без уточнения до района.

## Структура

```
app.json            — конфиг приложения (цель: rocky / T-Rex 3 Pro 48mm, designWidth 480)
app.js              — входная точка, MessageBuilder (связь device <-> side)
page/index.js       — основной экран (отсчёт / плашки прогноза)
page/legend.js      — легенда светофора
app-widget/index.js — shortcut-карточка
app-side/index.js   — side-сервис (принимает запросы, отвечает данными)
app-side/weather.js — источники погоды, матрица светофора, кэш, сезон
setting/index.js    — настройки в приложении Zepp на телефоне
setting/cities.js   — быстрые города
shared/             — messaging (из официального шаблона fetch-api) и константы
```

## Сборка и установка

Требуется Node.js 16+.

```bash
npm install -g @zeppos/zeus-cli
zeus build          # пакет появится в dist/*.zab
```

Установка на часы через приложение Zepp (Developer Mode):

```bash
zeus login          # аккаунт Zepp (нужен один раз)
zeus preview        # сгенерирует QR-код
```

На телефоне: Zepp → Профиль → Настройки → **О программе** → тапните по логотипу до появления
«Developer Mode» → включите его → отсканируйте QR-код в разделе Developer Mode.

## Замечания

- `appId` в `app.json` (1000001) — заглушка для локальной разработки. Для публикации в
  маркетплейсе зарегистрируйте приложение на developer.zepp.com и подставьте свой appId.
- Эндпоинты Gismeteo v2 могут отличаться в зависимости от тарифа API — при ошибке источник
  просто пропускается, приложение продолжает работать на остальных.
- Высота shortcut-карточки принята 240 px (50% экрана, стандарт по умолчанию).
