# Bobrs Battle Part 4 — Ultimate Edition

Сережа и Данечек проводят два драфта в заброшенной больнице. `main` содержит актуальный снимок Part 4. В Dynamic Soundtrack сохранены микшер и звуковые привязки. Музыкальные стемы, записи эффектов и звуковой мастер Captain Clash ещё нужны. AAC-дорожка исходного ролика Captain Clash содержит цифровую тишину. [Спецификация аудио](docs/part-4-audio-production.md)

## Локальный запуск

1. Скачайте полный [ZIP Ultimate Edition](https://github.com/BobrikIndeadlock/Bobrs-Battle-Part-2/raw/refs/heads/downloads/part-4-ultimate-edition/downloads/ultimate-edition/Bobrs-Battle-Part-4-Ultimate-Edition.zip?download=1).
2. Распакуйте архив целиком и откройте `index.html`. На iPhone откройте распакованную папку в HTML Web Preview.
3. Откройте двери, запустите гримуар и завершите оба драфта. Игре достаточно локальных файлов.

Для работы с исходниками установите Git LFS и выполните команды ниже. При клонировании обычным способом Git LFS также может скачать исторические сборки из `downloads/`. Вариант ниже загружает игровые ресурсы отдельно.

```sh
git lfs install
GIT_LFS_SKIP_SMUDGE=1 git clone --branch main https://github.com/BobrikIndeadlock/Bobrs-Battle-Part-2.git
cd Bobrs-Battle-Part-2
git lfs pull --include='media/**'
```

Переменная в примере использует синтаксис POSIX. В PowerShell задайте `$env:GIT_LFS_SKIP_SMUDGE = '1'` перед клонированием и удалите переменную перед `git lfs pull` командой `Remove-Item Env:GIT_LFS_SKIP_SMUDGE`.

## Механики

- **Первый драфт.** Десять уникальных карточек на 70 очков, по пять участников у каждого капитана. Допустимый итог составляет от 34:36 до 36:34. Balance Evolution показывает прогноз по достижимым итогам. На сенсорном экране просмотр и подтверждение разделены.
- **Сюжет и финал.** Chronos Rebirth, Bananchik Judgment и Character Connections запускаются по правилам Part 4. Captain Clash показывает оригинальный ролик, составы и постер.
- **Deadlock.** Монета определяет первый ход. После 18 ходов с шестью банами и двенадцатью пиками капитаны распределяют героев среди участников. Финальные постеры сохраняются в PNG 2560×1440 и 3840×2160.

## Сетевая игра

Откройте действующую [версию GitHub Pages](https://bobrikindeadlock.github.io/Bobrs-Battle-Part-2/). Ведущий открывает двери и выбирает «Играть по сети» до активации гримуара, затем передаёт второму капитану приглашение. Оставляйте вкладку ведущего открытой, пока нужна комната. PeerJS/WebRTC использует внешний сервер сигнализации. Веб-версия также сохраняет переход к отдельной комнате Deadlock из итогов первого драфта.

Для локальной проверки сетевой версии сначала подтяните Git LFS, затем выполните команды. Каталог `_site` должен быть новым.

```sh
python3 online-deadlock/build.py _site
DEADLOCK_SITE=_site node --test online-deadlock/rules.test.mjs
python3 -m http.server 8766 --directory _site
```

Откройте `http://localhost:8766/` в двух независимых браузерных профилях. Для двух устройств используйте опубликованную HTTPS-страницу. Существующий workflow Pages собирает веб-вариант из `main`. ZIP запускается отдельно через `file://`.

## Структура репозитория

| Путь | Содержимое |
| --- | --- |
| `index.html`, `code/` | Локальный вход, сцены, логика драфта и интерфейс |
| `media/` | Карточки, окружение, шрифты, видео и звуковой каталог |
| `online-deadlock/` | PeerJS, сборка веб-версии и тесты сетевых правил |
| `tests/` | Локальные тесты баланса и сюжетных сцен |
| `scripts/` | Подготовка локальных данных постеров и аудиокаталога |
| `docs/`, `downloads/` | Аудиты, спецификации и предыдущие сборки |
| `AGENTS.md`, `.agents/skills/` | Правила работы и семь Skills проекта |

## Совместная разработка

1. Обновите `main` через `git pull --ff-only` и создайте отдельную ветку через `git switch -c feature/имя`.
2. Выполните `node --test tests/*.test.cjs` и тесты веб-сборки. Для изменений сцен проверьте `file://` с отключённой сетью и мобильный профиль.
3. Оформите Pull Request в `main`. Укажите проверенные сценарии и изменения ресурсов. Согласуйте замену оригинальных карточек, роликов и правил игры.
4. Храните видео через Git LFS по `.gitattributes`. Включайте в коммиты исходники и нужные ресурсы. Учетные данные, кэши и временные файлы оставляйте в локальной среде.

[Финальный Game Audit](docs/part-4-main-release.md) · [Deadlock Evolution](docs/part-4-deadlock-evolution.md) · [Captain Clash](docs/part-4-ultimate-vs.md) · [Dynamic Soundtrack](docs/part-4-dynamic-soundtrack.md)
