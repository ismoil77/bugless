# eval — проверка точности чек-листов

Описание метода и результаты: [docs/accuracy-research.md](../docs/accuracy-research.md).

## Состав
- `fixtures/` — 11 фич-стендов (8 первых плюс cart-promo, orders-report, article-comments) (`base/`, `feature/`, `task.md`, `truth.json`) и общая основа `_common/`.
- `build.js <work> [фичи]` — git-репозиторий на каждую фичу: `base` коммитом, `feature` поверх без коммита.
- `stand.js <work> [фичи]` — `seed.js` и запуск всех приложений (порты 4101–4108).
- `prompt.js <plugin> <work> <фича> <run>` — промпт генератора (как шаг 3 `SKILL.md`).
- `review-prompt.js <plugin> <work> <фича> <run>` — промпт второго помощника-ревьюера (`review-guide.md`); эталон `truth.json` он не видит.
- `review-pre.sh <n> <фича>` — сохраняет шаги первого помощника до ревью (`steps.before-review.json`, `results/iter-<n>-pre/`).
- `review-collect.sh <n> <фича>` — собирает результат после ревью в `results/iter-<n>/<фича>` и печатает промпт судьи.
- `judge.md`, `judge-prompt.js <work> <фича> <results>` — инструкция и промпт судьи.
- `score.js <results> [server.js]` — `--check`, запрещённые фразы, таблица, `scores.json`.
- `iterate.sh`, `collect.sh`, `plugin-copy.sh` — обвязка одной итерации.
- `results/iter-*` — все прогоны: `steps.json`, `inventory.md`, `report.txt`, `judge.json`, `scores.json`.

## Одна итерация
```sh
F="signup-form tasks-list csv-import product-search orders-api roles-admin cart-promo orders-report article-comments profile-settings reminders"
sh eval/iterate.sh 10 $F
# 1. генератор: для каждой фичи — агент сессии с промптом /home/user/prompts/gen10-<фича>.txt
# 2. когда генератор закончил:
sh eval/review-pre.sh 10 <фича>
node eval/review-prompt.js /home/user/put-10 /home/user/eval-work <фича> 2026-12-14-eval-10 > /home/user/prompts/rev10-<фича>.txt
#    ревьюер — агент с промптом rev10-<фича>.txt
# 3. когда ревьюер закончил:
sh eval/review-collect.sh 10 <фича> > /home/user/prompts/judge10-<фича>.txt
#    судья — агент с промптом judge10-<фича>.txt
node eval/score.js eval/results/iter-10 /home/user/put-10/skills/bugless/server.js
node eval/score.js eval/results/iter-10-pre /home/user/put-10/skills/bugless/server.js   # то же без ревью, если судить и его
pkill -f eval/stand.js
```
Шаги 2–3 идут по каждой фиче отдельно, как только закончил предыдущий агент: так 33 агента одной итерации работают параллельно. Не запускайте `iterate.sh`, пока работают агенты: он перезапускает стенды и пересобирает репозитории.

Пути `/home/user/...` — рабочие папки по умолчанию, их можно поменять в `iterate.sh`. Генераторы и судьи — агенты той же сессии Claude Code, ключи API не нужны. Контрольные фичи (`profile-settings`, `reminders`, `cart-promo`, `orders-report`, `article-comments`) не используйте для подбора правил.

## Трудные фикстуры и параллельный прогон

- `invoice-editor` (4112), `booking-slots` (4113), `invites-api` (4114) помечены `"set":"hard"`. Это holdout, ошибки там в расчётах, лимитах и правах.
- `sh eval/run.sh <n> <копия плагина> <рабочая папка> <сдвиг порта> <фикстуры...>` собирает репозитории, поднимает стенд и пишет промпты генераторов.
- `PORT_OFFSET` сдвигает порт стенда, чтобы база и новая версия шли одновременно.
- `node skills/bugless/facts.js <проект> [папка запуска]` пишет facts.md, список фактов из диффа.

## Сравнение с прошлым прогоном вслепую

Так сделан iter-14: судья получает старый и новый чеклисты одной фичи в папках `A/` и `B/` (`steps.json`, `report.txt`, `checks.json`) и не знает, какой из них новый. Его просят засчитывать пункт только целиком. Оценка нового лежит в `judge.json`, старого в `judge-previous.json`. В `claims` записаны только неверные утверждения, всего их `claims_total`, поэтому `score.js` для iter-14 не подходит.

Коротко, для любых фикстур:

```sh
sh eval/plugin-copy.sh /home/user/put-19
# bugless-lite: sh eval/plugin-copy.sh /home/user/put-19 ../bugless-lite, дальше всё так же
sh eval/run.sh 19 /home/user/put-19 /home/user/work-19 0 invoice-editor
export WORK=/home/user/work-19
sh eval/live.sh 19 /home/user/put-19 invoice-editor          # автор, ревьюер, --check, preflight через claude -p
sh eval/blind.sh 19 invoice-editor 18 A /home/user/put-19    # судья: новый чеклист под буквой A, старый из iter-18
node eval/usage.js $WORK                                     # время, токены, стоимость
node eval/blind-table.js 19                                  # что потеряно
```

Меняйте букву нового чеклиста от фикстуры к фикстуре.
