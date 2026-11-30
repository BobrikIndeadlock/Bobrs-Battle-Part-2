# Bobrs Battle Part 2

Эта ветка содержит Balanced Draft с Сережей и Данечком. После призыва выберите любую доступную открытую карту. Стоимость читается на табличке под картой. Печать означает, что после этого пика уже нельзя собрать два состава по пять персонажей с результатом от 34 до 36 очков у каждого. Нажмите на карту с печатью, чтобы узнать причину.

Откройте `index.html` из полностью распакованного ZIP. На iPhone откройте распакованную папку в HTML Web Preview и предоставьте приложению доступ ко всем файлам игры. [Отчёт Game Audit](docs/part-2-balanced-draft.md)

## Локальный запуск

1. Скачайте `Bobrs-Battle-Part-2-Balanced-Draft.zip` из папки `downloads/balanced-draft/` в ветке `part-2/balanced-draft`.
2. Распакуйте архив целиком. Оставьте каталоги `code/` и `media/` рядом с `index.html`.
3. Откройте `index.html` в браузере или в HTML Web Preview на iPhone.


Распакованная игра запускается по `file://` без интернета, сервера и сборки. Видео и остальные ресурсы уже входят в ZIP.

### Запуск из Git

Для рабочей копии укажите ветку обновления и загрузите финальный ролик через Git LFS.
Инструкции по установке доступны на [Git LFS](https://git-lfs.com/).

```sh
git lfs install
git clone --branch part-2/balanced-draft https://github.com/BobrikIndeadlock/Bobrs-Battle-Part-2.git
cd Bobrs-Battle-Part-2
git lfs pull
```

После загрузки откройте `index.html` в браузере.

- `code/js/` и `code/css/` содержат код и стили игры, включая анимации.
- `media/images/` и `media/video/` содержат изображения и ролик из исходной версии.
- `media/deadlock/portraits.js` содержит исходные миниатюры из [Deadlock Wiki](https://deadlock.wiki/Heroes)
  в формате data URL для локальных анимаций героев и экспорта составов в PNG.

## Предыдущая стабильная версия

Тег `v2.0-gothic-final` и резервная ветка `backup/v2.0-gothic-final` указывают на коммит `d64a9f65091cecd1758d7b04848c06095ce5c6a2`. [Скачать архив v2.0](https://github.com/BobrikIndeadlock/Bobrs-Battle-Part-2/raw/gothic-visual-upgrade-downloads/Bobrs-Battle-Part-2-Gothic-Final.zip)

## Deadlock и веб-сборка

После первого драфта и VS выберите «Перейти к драфту Deadlock». Составы передаются автоматически, монета определяет место 1, прежний порядок 18 ходов сохраняется.

ZIP запускает оба этапа локально. Режим с подключением второго капитана доступен в веб-сборке этой же версии, которая сохраняет оба этапа и комнату при переподключении. Опубликованная версия `main` использует предыдущий состав персонажей. [Инструкции веб-сборки](online-deadlock/README.md)
