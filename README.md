# Bobrs Battle Part 4 — Hospital Horror

Драфт в заброшенной больнице. Сережа и Данечек поочерёдно выбирают десять открытых персонажей, затем проводят драфт героев Deadlock. Баланс, стоимость карточек и правила основаны на Balanced Draft из Part 2.

## Локальный запуск

1. Скачайте [Bobrs-Battle-Part-4-Deadlock-Evolution.zip](downloads/deadlock-evolution/Bobrs-Battle-Part-4-Deadlock-Evolution.zip?raw=1) из ветки `part-4/hospital-horror`.
2. Распакуйте архив целиком. Откройте `index.html` в браузере. На iPhone откройте распакованную папку в HTML Web Preview.
3. Нажмите на стальные двери, затем на гримуар на инструментальной тележке. Стоимость персонажа указана под карточкой. При нажатии на карту с печатью появится объяснение.
4. После первого драфта дождитесь финальной сцены или выберите «К итоговому постеру». Из постера можно сохранить составы в PNG или перейти к Deadlock.
5. В Deadlock бросьте монету и завершите 18 ходов. Нажмите на героя, затем на участника команды. Подтвердите состав каждой команды, чтобы открыть заключительную сцену и постер в 2K или 4K.

Обе стадии работают по `file://` без сети, сервера и сборки. Веб-сборка той же версии поддерживает комнату PeerJS. Она проходит по тому же игровому пути. [Веб-сборка](online-deadlock/README.md)

## Проверка и исходная версия

- [Deadlock Evolution, Game Audit и замеры](docs/part-4-deadlock-evolution.md)
- [Ultimate VS, Game Audit и замеры](docs/part-4-ultimate-vs.md)
- [Исходный Game Audit Hospital Horror](docs/part-4-hospital-horror.md)
- [Промпты для отдельных постановочных ресурсов](docs/part-4-hospital-media.md)
- Техническая база Part 2 Balanced Draft — `095aba187f0a327868ffe179eeb3700f838efe7f`.

## Dynamic Soundtrack

В технической сборке кнопка «Звук» открывает пять регуляторов и полное отключение звука. Подключены события обоих этапов. Музыкальные стемы и записи эффектов находятся на этапе производства. [Спецификация и промпты](docs/part-4-audio-production.md) · [Аудит технической сборки](docs/part-4-dynamic-soundtrack.md) · [Технический ZIP](downloads/dynamic-soundtrack-technical/Bobrs-Battle-Part-4-Dynamic-Soundtrack-Technical.zip?raw=1)
