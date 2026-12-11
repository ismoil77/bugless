# Как выбрать шаблоны

Посмотри `git diff --stat` и сами изменения. Бери все подходящие шаблоны, обычно 1–3. В ответе пользователю назови их.

| Что видно в diff | Шаблон |
|---|---|
| `<form>`, `<input>`, валидация (zod, yup, `required`), сохранение настроек | `form.md` |
| login, signup, session, token, password, middleware авторизации, роли | `auth.md` |
| таблица, список, пагинация, create/update/delete | `list.md` |
| `type="file"`, multipart, импорт Excel/CSV, загрузка изображений | `upload.md` |
| поиск, фильтры, автодополнение, `?q=` | `search.md` |
| цена, корзина, заказ, оплата, валюта | `payment.md` |
| роуты API, контроллеры, OpenAPI, GraphQL, вебхуки | `api.md` |
| CSS, вёрстка, новые компоненты, адаптив | `mobile.md` |
| email, push, SMS, уведомления, очереди | `notifications.md` |
| переводы, локали, форматы дат и чисел | `i18n.md` |
| роли, права, доступы, видимость кнопок | `permissions.md` |
| WebSocket, SSE, опрос, «живые» обновления, чат | `realtime.md` |
| даты, часовые пояса, расписания, дедлайны | `dates.md` |

Не подходит ни один — пиши по `rules/steps.md` и `rules/always.md`. Если в проекте есть свои шаблоны в `.bugless/templates/`, они важнее.
