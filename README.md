# Гарячий рейс

Навчальна браузерна гра про обробку металів тиском. Ти водій і технолог: везеш метал дорогами України, сам куєш, штампуєш, гартуєш і здаєш партію замовнику.

На карті Дніпро, Харків, Полтава, Кременчук, Світловодськ і Київ.

**Грати: https://serhiinosko.github.io/hariachyi-reis/**

Нічого встановлювати не треба: потрібен комп'ютер із сучасним браузером і клавіатурою. Поступ зберігається у твоєму браузері.

## Керування
Стрілки – їхати. Решту гра показує кнопками на екрані саме тоді, коли вони потрібні, їх можна натискати мишкою. `P` – автопілот, `M` – карта, `Esc` – меню.

Якщо комп'ютер слабкий, гра сама зменшить якість графіки. Її можна вибрати й вручну: меню → «Налаштування».

## Що справжнє, а що спрощене
Нагрів, осадка, штампування, гартування й відпуск рахуються за навчальними інженерними моделями. Це наближення для навчання, а не технологічна документація. Дороги коротші за справжні, деякі відстані умовні. Замовники, фонди й партії вигадані.

## Для розробників
```
npm ci
npm run dev     # http://localhost:5180
npm test
npm run build   # один самодостатній файл dist/index.html
```

## Джерела
- [Three.js](https://threejs.org) – ліцензія MIT.
- Контури будівель і вулиць: © учасники [OpenStreetMap](https://www.openstreetmap.org/copyright), ліцензія ODbL 1.0.
- Рельєф Кременчука й Світловодська: produced using Copernicus WorldDEM™-90 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. Висоти спрощено й змінено. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM™-90.
- Обрис України й річки: [Natural Earth](https://www.naturalearthdata.com), суспільне надбання.
- Тіло людини: [Blender Studio Human Base Meshes](https://www.blender.org/download/demo-files/), CC0. Одяг і рухи власні.
- Фільми в кінотеатрі показує YouTube, права на них мають їхні автори.

---
**Hot Haul** is an educational browser game about metal forming: drive steel across Ukraine, forge, stamp and heat-treat it yourself, then deliver the batch. The interface is available in Ukrainian, English and German.
