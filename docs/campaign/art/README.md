# Графические ресурсы кампании

## Боссы

| Образ | Файл | Дебафф |
| --- | --- | --- |
| Конь | [knight.png](../../../images/campaign/bosses/knight.png) | `knight` |
| Клён | [maple.png](../../../images/campaign/bosses/maple.png) | `tornado` |
| Король печенья | [cookie-king.png](../../../images/campaign/bosses/cookie-king.png) | `cookie` |
| Грозовая капля | [rain-lord.png](../../../images/campaign/bosses/rain-lord.png) | `rain` |
| Королева пауков | [spider-queen.png](../../../images/campaign/bosses/spider-queen.png) | `spider` |
| Королева сердец | [heart-queen.png](../../../images/campaign/bosses/heart-queen.png) | `kiss` |
| Снеговик | [snowman.png](../../../images/campaign/bosses/snowman.png) | `freeze` |
| Шут | [jester.png](../../../images/campaign/bosses/jester.png) | `question` |
| Портной | [tailor.png](../../../images/campaign/bosses/tailor.png) | `scissors` |
| Клякса | [acid-blob.png](../../../images/campaign/bosses/acid-blob.png) | `acid` |
| Тюремщик | [jailer.png](../../../images/campaign/bosses/jailer.png) | `lock` |
| Огонь | [flame-lord.png](../../../images/campaign/bosses/flame-lord.png) | `fire` |

Все 12 портретов имеют размер 768 × 768 пикселей и прозрачный фон. Игра показывает их на карте, в диалогах, в дуэли и в уведомлениях об атаках. Обычные и элитные соперники сохраняют свои эмодзи.

Промпты для Коня, Клёна и Снеговика — в [boss-prompts.md](boss-prompts.md).

## Узлы карты

Девять независимых PNG 256×256 с прозрачным фоном лежат в [images/campaign/nodes](../../../images/campaign/nodes/):

- `battle.png` — обычный бой, `elite.png` — элитный бой, `boss.png` — универсальный узел босса;
- `treasure.png` — сундук, `event.png` — неизвестное событие, `rest.png` — отдых;
- `exit.png` — портал, `start.png` — старт, `defense.png` — защитная награда.

![Лист узлов](node-sheet.webp)

## Сборка карты

![Пример карты](map-preview.webp)

[map-example.json](map-example.json) — демонстрационная структура карты: нормализованные координаты узлов, идентификаторы, связи и состояния. Это визуальный пример, не утвержденная схема уровней. Круглые подложки, статусы, золотые рамки, галочки и пунктирные связи отрисовывать CSS/SVG независимо от PNG; так можно генерировать маршруты, менять связи и темы, а также анимировать доступные узлы. Превью сохранены в WebP; индивидуальные PNG — исходные отдельные ресурсы.

В примере Королева пауков уже побеждена, игрок получил паутину и выбирает между обычным и элитным боем. Никаких изменений игровой логики или загрузки ассетов при старте игры.
