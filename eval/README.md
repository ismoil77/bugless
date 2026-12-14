# eval — проверка точности чек-листов

Описание метода и результаты: [docs/accuracy-research.md](../docs/accuracy-research.md).

## Состав
- `fixtures/` — 8 фич-стендов (`base/`, `feature/`, `task.md`, `truth.json`) и общая основа `_common/`.
- `build.js <work> [фичи]` — git-репозиторий на каждую фичу: `base` коммитом, `feature` поверх без коммита.
- `stand.js <work> [фичи]` — `seed.js` и запуск всех приложений (порты 4101–4108).
- `prompt.js <plugin> <work> <фича> <run>` — промпт генератора (как шаг 3 `SKILL.md`).
- `judge.md`, `judge-prompt.js <work> <фича> <results>` — инструкция и промпт судьи.
- `score.js <results> [server.js]` — `--check`, запрещённые фразы, таблица, `scores.json`.
- `iterate.sh`, `collect.sh`, `plugin-copy.sh` — обвязка одной итерации.
- `results/iter-*` — все прогоны: `steps.json`, `inventory.md`, `report.txt`, `judge.json`, `scores.json`.

## Одна итерация
```sh
sh eval/iterate.sh 5 signup-form tasks-list csv-import product-search orders-api roles-admin profile-settings reminders
# для каждой фичи — агент сессии с промптом /home/user/prompts/gen5-<фича>.txt
sh eval/collect.sh /home/user/eval-work 2026-12-14-eval-5 eval/results/iter-5
for f in eval/results/iter-5/*/; do n=$(basename $f)
  cp /home/user/eval-work/$n/.bugless/threads/2026-12-14-eval-5/inventory.md $f
  node eval/judge-prompt.js /home/user/eval-work $n eval/results/iter-5 > /home/user/prompts/judge5-$n.txt
done
# для каждой фичи — агент-судья с промптом judge5-<фича>.txt
node eval/score.js eval/results/iter-5 /home/user/put-5/skills/bugless/server.js
pkill -f eval/stand.js
```
Пути `/home/user/...` — рабочие папки по умолчанию, их можно поменять в `iterate.sh`. Генераторы и судьи — агенты той же сессии Claude Code, ключи API не нужны. Контрольные фичи (`profile-settings`, `reminders`) не используйте для подбора правил.
