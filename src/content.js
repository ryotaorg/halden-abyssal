// Every word on the page in three languages: t(English, Ukrainian, Russian).
// Figures come from the 3D model and from what is engraved on the watch.
class Text { constructor(en, uk, ru) { Object.assign(this, { en, uk, ru }); } }
const t = (en, uk, ru) => new Text(en, uk, ru);

export const LANGS = { en: { label: 'EN', name: 'English' }, uk: { label: 'UA', name: 'Українська' }, ru: { label: 'RU', name: 'Русский' } };
export const DEPTH = '300M / 1000FT';
export const DESCRIPTION = t(
  'Halden Abyssal dive watch presentation with an interactive 3D model.',
  'Презентація дайверського годинника Halden Abyssal з інтерактивною 3D-моделлю.',
  'Сайт-презентация дайверских часов Halden Abyssal с интерактивной 3D-моделью.');

const SOURCE = {
  UI: {
    language: t('Language', 'Мова', 'Язык'),
    sections: t('Sections', 'Розділи', 'Разделы'),
    openMenu: t('Open menu', 'Відкрити меню', 'Открыть меню'),
    closeMenu: t('Close menu', 'Закрити меню', 'Закрыть меню'),
    canvas: t('3D model of the Halden Abyssal watch', '3D-модель годинника Halden Abyssal', '3D-модель часов Halden Abyssal'),
    loading: t('Loading', 'Завантаження', 'Загрузка'),
    failed: t('The model did not load. Refresh the page.', 'Модель не завантажилася. Оновіть сторінку.', 'Модель не загрузилась. Обновите страницу.'),
    fullOn: t('Full screen', 'На весь екран', 'Во весь экран'),
    fullOff: t('Exit full screen', 'Закрити повний екран', 'Закрыть полный экран'),
    turn: t('Watch rotation', 'Поворот годинника', 'Поворот часов'),
    views: t('Views', 'Ракурси', 'Ракурсы'),
    zoomOut: t('Zoom out', 'Віддалити', 'Отдалить'),
    zoom: t('Zoom', 'Наближення', 'Приближение'),
    zoomIn: t('Zoom in', 'Наблизити', 'Приблизить'),
    bezel: t('Turn the bezel', 'Повернути безель', 'Повернуть безель'),
    strapOpen: t('Open the bracelet', 'Розкрити браслет', 'Раскрыть браслет'),
    strapClose: t('Close the bracelet', 'Застебнути браслет', 'Застегнуть браслет'),
    finishes: t('Halden Abyssal finishes', 'Виконання Halden Abyssal', 'Исполнения Halden Abyssal'),
    closeCollection: t('Close the collection', 'Закрити колекцію', 'Закрыть коллекцию'),
    top: t('Back to top', 'Нагору', 'Наверх'),
    mm: t('mm', 'мм', 'мм'),
    decimal: t('.', ',', ','),
  },

  NAV: [
    { id: 'design', label: t('Design', 'Дизайн', 'Дизайн') },
    { id: 'engineering', label: t('Engineering', 'Інженерія', 'Инженерия') },
    { id: 'explore', label: '360°' },
    { id: 'specs', label: t('Specifications', 'Характеристики', 'Характеристики') },
  ],

  HERO: {
    lead: t('The art of precision. Perfection in detail.', 'Мистецтво точності. Досконалість деталей.', 'Искусство точности. Совершенство деталей.'),
    cta: t('Explore the watch', 'Дослідити годинник', 'Исследовать часы'),
  },

  DESIGN: {
    title: t('Light does half the work.', 'Світло робить половину роботи.', 'Свет делает половину работы.'),
    text: t('The other half is done by the edges that catch it. Scroll closer.', 'Другу половину роблять грані, які його ловлять. Прокрутіть ближче.', 'Вторую половину делают грани, которые его ловят. Прокрутите ближе.'),
    steps: [
      { shot: 'design-case', side: 'left',
        title: t('One line from lug to lug.', 'Одна лінія від вушка до вушка.', 'Одна линия от ушка до ушка.'),
        text: t('A polished bevel splits the case into two steels: matte on top with a fine lengthwise grain, mirror-bright on the sides.', 'Полірована фаска ділить корпус на дві сталі: зверху матову, з тонким поздовжнім шліфуванням, з боків дзеркальну.', 'Полированная фаска делит корпус на две стали: сверху матовую, с тонкой продольной шлифовкой, по бокам зеркальную.') },
      { shot: 'design-dial', side: 'right',
        title: t('Black without halftones.', 'Чорний без півтонів.', 'Чёрный без полутонов.'),
        text: t('Applied markers in steel frames, faceted hands and a single green line. There is no other color on the dial.', 'Накладні мітки в сталевих оправах, огранені стрілки й один зелений рядок. Більше на циферблаті немає жодного кольору.', 'Накладные метки в стальных оправах, огранённые стрелки и одна зелёная строка. Больше на циферблате нет ни одного цвета.') },
      { shot: 'design-bezel', side: 'left',
        title: t('Sixty minutes in a circle.', 'Шістдесят хвилин по колу.', 'Шестьдесят минут по кругу.'),
        text: t('The bezel turns independently of the case. The scale is recessed into black ceramic, and a luminous dot glows at zero.', 'Безель повертається окремо від корпусу. Шкала втоплена в чорну кераміку, біля нуля світиться крапка люмінофора.', 'Безель поворачивается отдельно от корпуса. Шкала утоплена в чёрную керамику, у нуля светится точка люминофора.') },
      { shot: 'design-strap', side: 'right',
        title: t('Matte. Mirror. Matte.', 'Матове. Дзеркальне. Матове.', 'Матовое. Зеркальное. Матовое.'),
        text: t('The outer links are satin-finished, the center ones polished. The joints are staggered, so the bracelet falls in a smooth arc.', 'Крайні ланки сатиновані, центральні відполіровані. Стики йдуть врозбіж, і браслет лягає плавною дугою.', 'Крайние звенья сатинированы, центральные отполированы. Стыки идут вразбежку, и браслет ложится плавной дугой.') },
    ],
  },

  ENGINEERING: {
    title: t('Built without compromise.', 'Створений без компромісів.', 'Созданы без компромиссов.'),
    steps: [
      { shot: 'eng-case', side: 'left', name: t('Case', 'Корпус', 'Корпус'), title: t('316L steel', 'Сталь 316L', 'Сталь 316L'),
        text: t('41 mm in diameter. The bezel sits on a turned ring, and the case back screws in: six slots for the key run around its edge.', 'Діаметр 41 мм. Безель сидить на точеному кільці, задня кришка загвинчується: по краю шість пазів під ключ.', 'Диаметр 41 мм. Безель сидит на точёном кольце, задняя крышка завинчивается: по краю шесть пазов под ключ.') },
      { shot: 'eng-movement', side: 'left', name: t('Movement', 'Механізм', 'Механизм'), title: t('Self-winding', 'Автоматичний підзавод', 'Автоматический подзавод'),
        text: t('The motion of your arm winds the spring. The movement drives three central hands and the date disc.', 'Пружину зводить рух руки. Механізм веде три центральні стрілки й диск дати.', 'Пружину взводит движение руки. Механизм ведёт три центральные стрелки и диск даты.') },
      { shot: 'eng-crown', side: 'right', name: t('Crown', 'Заводна головка', 'Заводная головка'), title: t('A grip of 34 ridges', 'Хват на 34 грані', 'Хват на 34 грани'),
        text: t('Deep fluting and a raised crown emblem on the end. Shoulders of the case guard it on both sides.', 'Глибоке рифлення та рельєфна корона на торці. З двох боків головку прикривають виступи корпусу.', 'Глубокое рифление и рельефная корона на торце. С двух сторон головку прикрывают выступы корпуса.') },
      { shot: 'eng-bezel', side: 'left', name: t('Bezel', 'Безель', 'Безель'), title: t('Steel and black ceramic', 'Сталь і чорна кераміка', 'Сталь и чёрная керамика'),
        text: t('84 notches around the edge of the steel ring. Numerals and minute marks are sunk into the ceramic insert.', '84 виїмки по краю сталевого кільця. Цифри та хвилинні риски заглиблені в керамічну вставку.', '84 выемки по краю стального кольца. Цифры и минутные риски углублены в керамическую вставку.') },
      { shot: 'eng-glass', side: 'left', name: t('Crystal', 'Скло', 'Стекло'), title: t('Domed sapphire', 'Опуклий сапфір', 'Выпуклый сапфир'),
        text: t('A lens sits above the date. It makes the number almost twice as large, so you can read it at a glance.', 'Над датою стоїть лінза. Вона збільшує число майже вдвічі, тому дату видно з першого погляду.', 'Над датой стоит линза. Она увеличивает число почти вдвое, поэтому дату видно с первого взгляда.') },
      { shot: 'eng-strap', side: 'left', name: t('Bracelet', 'Браслет', 'Браслет'), title: t('46 links on their own axes', '46 ланок на власних осях', '46 звеньев на своих осях'),
        text: t('Every link turns separately. A folding clasp with a safety lock and five holes for adjustment.', 'Кожна ланка повертається окремо. Складана застібка із захисним замком і п’ятьма отворами для підгонки.', 'Каждое звено поворачивается отдельно. Складная застёжка с защитным замком и пятью отверстиями для подгонки.') },
    ],
  },

  EXPLORE: {
    title: t('See it from every side.', 'Роздивіться з усіх боків.', 'Рассмотрите со всех сторон.'),
    hint: t('Drag the watch to turn it. Double-tap a detail to zoom in.', 'Потягніть годинник, щоб повернути. Подвійне натискання наближає деталь.', 'Потяните часы, чтобы повернуть. Двойное нажатие приближает деталь.'),
    presets: [
      { id: 'hero', label: t('Overview', 'Загальний вигляд', 'Общий вид') }, { id: 'front', label: t('Front', 'Спереду', 'Спереди') },
      { id: 'dial', label: t('Dial', 'Циферблат', 'Циферблат') }, { id: 'side', label: t('Profile', 'Профіль', 'Профиль') },
      { id: 'crown', label: t('Crown', 'Головка', 'Головка') }, { id: 'strap', label: t('Links', 'Ланки', 'Звенья') },
      { id: 'clasp', label: t('Clasp', 'Застібка', 'Застёжка') }, { id: 'back', label: t('Back', 'Ззаду', 'Сзади') }, { id: 'caseback', label: t('Case back', 'Кришка', 'Крышка') },
    ],
  },

  SPECS: {
    title: t('Specifications', 'Характеристики', 'Характеристики'),
    front: {
      figures: [
        { value: 41, unit: t('mm', 'мм', 'мм'), label: t('case diameter', 'діаметр корпусу', 'диаметр корпуса') },
        { value: 48, unit: t('mm', 'мм', 'мм'), label: t('lug to lug', 'від вушка до вушка', 'от ушка до ушка') },
        { value: 21, unit: t('mm', 'мм', 'мм'), label: t('bracelet width at the case', 'ширина браслета біля корпусу', 'ширина браслета у корпуса') },
      ],
    },
    side: {
      figures: [
        { value: 12.2, unit: t('mm', 'мм', 'мм'), label: t('thickness including the crystal', 'товщина разом зі склом', 'толщина вместе со стеклом') },
        { value: 300, unit: t('m', 'м', 'м'), label: t('water resistance, 1000 feet', 'водонепроникність, 1000 футів', 'водонепроницаемость, 1000 футов') },
      ],
    },
    list: [
      [t('Case', 'Корпус', 'Корпус'), t('316L stainless steel, matte and polished finish', 'Нержавна сталь 316L, матове й поліроване оздоблення', 'Нержавеющая сталь 316L, матовая и полированная отделка')],
      [t('Bezel', 'Безель', 'Безель'), t('Rotating, black ceramic insert, 60-minute scale', 'Обертовий, чорна керамічна вставка, шкала на 60 хвилин', 'Вращающийся, чёрная керамическая вставка, шкала на 60 минут')],
      [t('Crystal', 'Скло', 'Стекло'), t('Domed sapphire, lens above the date', 'Опукле сапфірове, лінза над датою', 'Выпуклое сапфировое, линза над датой')],
      [t('Movement', 'Механізм', 'Механизм'), t('Self-winding', 'Автоматичний підзавод', 'Автоматический подзавод')],
      [t('Functions', 'Функції', 'Функции'), t('Hours, minutes, central seconds hand, date', 'Години, хвилини, центральна секундна стрілка, дата', 'Часы, минуты, центральная секундная стрелка, дата')],
      [t('Dial', 'Циферблат', 'Циферблат'), t('Black, applied luminous markers', 'Чорний, накладні мітки з люмінофором', 'Чёрный, накладные метки с люминофором')],
      [t('Bracelet', 'Браслет', 'Браслет'), t('Three-row steel, 46 moving links, removable links on screws', 'Трирядний сталевий, 46 рухомих ланок, знімні ланки на гвинтах', 'Трёхрядный стальной, 46 подвижных звеньев, съёмные звенья на винтах')],
      [t('Clasp', 'Застібка', 'Застёжка'), t('Folding, with a safety lock, five adjustment positions', 'Складана, із захисним замком, п’ять положень підгонки', 'Складная, с защитным замком, пять положений подгонки')],
      [t('Case back', 'Задня кришка', 'Задняя крышка'), t('Screw-in, engraved', 'Загвинчувана, з гравіюванням', 'Завинчивающаяся, с гравировкой')],
    ],
  },

  FINALE: { title: ['Time is', 'deeper', 'than you', 'think.'], name: 'HALDEN ABYSSAL', cta: t('Explore the collection', 'Дослідити колекцію', 'Исследовать коллекцию') },

  COLLECTION: [
    { id: 'graphite', name: 'Graphite', text: t('Steel and black ceramic', 'Сталь і чорна кераміка', 'Сталь и чёрная керамика'), swatch: ['#c9ccd0', '#0b0b0d'] },
    { id: 'meridian', name: 'Meridian', text: t('Steel and blue ceramic', 'Сталь і синя кераміка', 'Сталь и синяя керамика'), swatch: ['#c9ccd0', '#10306f'] },
    { id: 'solstice', name: 'Solstice', text: t('Yellow gold and black ceramic', 'Жовте золото й чорна кераміка', 'Жёлтое золото и чёрная керамика'), swatch: ['#d9ae67', '#0b0b0d'] },
  ],

  FOOTER: t(
    'Halden Abyssal, a concept project. The model, light and reflections are calculated in your browser.',
    'Halden Abyssal, концепт-проєкт. Модель, світло й відображення розраховуються у вашому браузері.',
    'Halden Abyssal, концепт-проект. Модель, свет и отражения рассчитываются в вашем браузере.'),
};

const resolve = (v, l) => v instanceof Text ? v[l] : Array.isArray(v) ? v.map(x => resolve(x, l))
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolve(x, l)])) : v;

// The same key as in the RYOTA.DEV portfolio, so the chosen language carries over.
const KEY = 'ryota.lang';
function firstLang() {
  const asked = new URLSearchParams(location.search).get('lang');
  const linked = Object.keys(LANGS).find(l => l === asked || LANGS[l].label.toLowerCase() === asked);
  if (linked) return linked;
  try { const saved = localStorage.getItem(KEY); if (Object.hasOwn(LANGS, saved)) return saved; } catch { /* no storage */ }
  return 'en';
}

// Live bindings: components read the current language every time they render.
export let lang, UI, NAV, HERO, DESIGN, ENGINEERING, EXPLORE, SPECS, FINALE, COLLECTION, FOOTER;
function apply(l) {
  lang = l;
  ({ UI, NAV, HERO, DESIGN, ENGINEERING, EXPLORE, SPECS, FINALE, COLLECTION, FOOTER } = resolve(SOURCE, l));
  document.documentElement.lang = l;
  document.querySelector('meta[name="description"]')?.setAttribute('content', DESCRIPTION[l]);
}
apply(firstLang());

export function setLang(l) {
  apply(l);
  try { localStorage.setItem(KEY, l); } catch { /* no storage */ }
  const url = new URL(location.href);
  if (url.searchParams.has('lang')) { url.searchParams.delete('lang'); history.replaceState(null, '', url); }
}
export const num = (v, digits) => (digits === undefined ? String(v) : v.toFixed(digits)).replace('.', UI.decimal);