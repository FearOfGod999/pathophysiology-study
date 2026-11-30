# Формат учебных данных

Источник истины описан в [src/schema.ts](src/schema.ts). Основная база модуля содержит сведения о версии, учебные сущности и ссылки между ними. ID сохраняются между обновлениями и уникальны внутри своей коллекции.

| Коллекция | Обязательные поля и назначение |
|---|---|
| Корень базы | `schema_version`, `language`, `title`, `description`, `source_policy`, `topics`, `questions`. Остальные коллекции могут быть пустыми или отсутствовать. |
| `topics` | `id`, `title`, `question_ids` со всеми вопросами темы. |
| `questions` | `id`, целый `number`, `topic_id`, `title`, непустой `answer_sections` из объектов `heading` и `text`. |
| Дополнительные поля вопроса | `definition_and_context`, `oral_outline`, `oral_answer`, `pathogenesis_summary`, `graph`, `related_question_ids`, `table_ids`, `source_note`, `source_ids`, `scientific_notes`, `follow_up_questions`, `key_recall` с `prompt` и `answer`. |
| `graph` | `kind`, `nodes` с `id` и `label`, `edges` с `source`, `target` и `label`. У узла допустимы `kind`, `description`, `question_ids`, у ребра `kind`, `explanation`. |
| `topic_maps` | `id`, необязательный `topic_id`, `nodes`, `edges`. Корневой узел имеет `kind: "topic"`. Узел вопроса использует его ID и `kind: "question"`. При отсутствии `topic_id` используется ID `MAP-<topic-id>`. |
| `flashcards` | `id`, `question_id`, `front`, `back`, необязательные `kind` и `explanation`. |
| `exercises` | Общие `id`, `kind`, `question_id`, `prompt`. |
| `single_choice` | `choices` из `id` и `text`, один `correct_choice_id`, `explanation`. |
| `ordering` | `steps` из `id` и `label`, `correct_order` перечисляет каждый ID ровно раз, `explanation`. Необязательный массив `transition_explanations` описывает соседние шаги по порядку. |
| `case`, `short_answer` | `model_answer`, `grading: "self_assessment"`. Допустимы `scenario`, `explanation`, `related_question_ids`. |
| `tables` | `id`, `title`, `question_ids`, массив `columns` и `rows`. Каждая строка имеет столько ячеек, сколько колонок. |
| `glossary` | `term`, `definition`, при наличии `aliases`, `question_ids`, `topic_ids`. |
| `sources` | `id`, `name`, `kind`, при наличии `sections`, `url`, `alternate_url`. |
| `reference_sections` | `id`, `topic_id`, `source_file`, `page`, `text`, при наличии `status` с редакцией. |

Графы поддерживают циклы. `directed_graph` сохраняет направление рёбер, `explanatory_chain` задаёт учебный ход объяснения. На тематических картах связи читаются как принадлежность или тематическое пересечение.

Необязательный `questions[].expanded_graph` имеет поля механизма и добавляет `title` и `origin` для подписи и указания происхождения альтернативной схемы.

Резервная копия прогресса имеет `version: 1` и включает `theme`, `questions`, `cards`, `modules`, `history`. Поведение при несовместимой версии — отказ при импорте с сохранением текущих данных. Историю предыдущих версий следует переносить явной миграцией перед изменением версии.
