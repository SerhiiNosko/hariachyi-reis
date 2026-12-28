# Плагін процесу — специфікація

Кожен технологічний процес — один об'єкт за замовчуванням (`export default`) у `src/processes/<id>.js`, плюс фізика в `src/sim/<id>.js` і 3D-сцена в `src/card/<id>View.js`. Зразки: `upsetting.js` (осадка), `drawing.js` (волочіння). Реєстрація — один рядок у `src/processes/index.js`.

## Поля плагіна

| Поле | Тип | Призначення |
|---|---|---|
| `id` | string | `upsetting`, `drawing`, `deepdrawing`, `rolling`, `extrusion` … |
| `building` | string | тип будівлі на мапі: `forge`, `wire`, `stamp`, `roll`, `extrude` |
| `unit` | `'pc'` \| `'kg'` | одиниця замовлення |
| `cycle` | number | реальних секунд (при 1×) на одиницю продукції в серії |
| `name` | `{uk,en,de}` | назва процесу |
| `defaults(tpl, game)` | → params | стартові параметри техкарти із шаблону замовлення `tpl` (+ `tpl.material`) |
| `controls(p, tpl, game)` | → array | опис керування: `{type:'spec', lines:[html…]}`, `{type:'seg', name, label, options:[[value,label,disabled?]…]}`, `{type:'range', name, label, min, max, step, unit?, live?, rerender?}`. Значення пишуться в `p[name]`. `live:true` — викликати `view.live(p)` під час руху повзунка; `rerender:true` — перебудувати панель. Заблоковані дослідженням варіанти: `disabled = !game.has('<research id>')`. Класи в `spec`: `hl` (вимога), `bad` (порушення), `muted`. |
| `simulate(p)` | → res | **чиста функція** без DOM. Обов'язково: `quality` 0–100, `scrap` bool, `defects:[{key, penalty, scrap, vars}]`. Текст дефекту — ключ `def.<key>` у `texts` з підстановками `{var}`. |
| `View` | class | `new View(canvas)`; методи `setup(p)` (статичний вигляд), `live(p)`, `play(res, p)` (анімація проби), `dispose()`; під час анімації викликати `this.onProgress?.(upto)` і в кінці **рівно один раз** `this.onProgress?.(upto, true)`. Використовуйте `Stage` з `src/card/stage.js` (рендер, світло, підлога, орбіта) і `metalMat`, `MAT_COLORS`. |
| `chart(canvas, res, upto, p)` | fn | малює графік на canvas (≈ 330×200 CSS px); `res == null` — показати підказку `t('noTrial')`. Кольори: CSS-змінні `--ink2 --line --acc --bad --ok --sup` через `getComputedStyle`. Можна взяти `setup`-підхід з `src/card/chart.js`, але свій код тримайте у своєму файлі. |
| `economics(res, p)` | → `{unitCost, coalPerUnit, scrapRate, trialCost}` | ₴ на одиницю (без вугілля), кг вугілля на одиницю, частка браку в серії (0–0,9), вартість однієї проби |
| `kv(res, p)` | → `[[label, value]…]` | ключові числа результату (собівартість і прибуток картка додає сама) |
| `orderSpec(tpl)` | → `[string…]` | короткі вимоги для списку замовлень |
| `validate(order)` | throws | перевірка полів процесу в замовленні з модуля викладача |
| `product(tpl)` | → `{shape, …}` | як одиниця продукції виглядає в купі біля майстерні: `disc {d,h}`, `coil {d}`, `cup {d,h}`, `sheet {w,t}`, `profile {d}` |
| `buildingModel()` | → THREE.Group | (необов'язково) модель будівлі на мапі ≈ 10×7 м; хелпери `box, cyl, gable, windows, M, PAL` з `src/world/models.js` |
| `texts` | `{uk:{…}, en:{…}, de:{…}}` | усі тексти процесу: підписи параметрів (з префіксом процесу, напр. `dd.blankD`), `def.<key>` для дефектів, `bld.<building>`, `bdesc.<building>` |
| `content` | `{id, title, orders, articles, research}` | замовлення (формат `docs/MODULE_FORMAT.md`, поле параметрів має ім'я = `id` процесу), 2–3 статті з тестами, дослідження `{id, cost, money?, req?, name, desc}` |

## Правила

- Матеріали — лише з `src/sim/materials.js` (`st3, st45, s65g, cu, al, dc04`). Специфічні для процесу коефіцієнти тримайте у своєму `sim`-файлі з коментарем-джерелом.
- Фізика — стандартні інженерні формули з підручників, коефіцієнти з посиланням. Спрощення назвати в коментарі.
- Тести `tests/<id>.test.js` (node:test): поведінка моделі (кілька очевидних фізичних фактів) і **розв'язність кожного замовлення** перебором параметрів.
- Кожне замовлення розв'язне базовим обладнанням процесу; хоча б одне — тільки після додаткового дослідження.
- Тексти — три мови, фахова термінологія (uk за ДСТУ, de за DIN 8580…).
- Спільні файли (`index.js`, `card.js`, `game.js`, `main.js`, `base.js`, `i18n.js`, `materials.js`, `chart.js`, `style.css`, `models.js`) не змінювати.
