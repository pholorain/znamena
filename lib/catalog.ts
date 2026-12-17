import type { CardDef, FactionId, LeaderDef, RowId } from "@/lib/types"

export const ROWS: RowId[] = ["field", "siege"]

export const ROW_NAME: Record<RowId, string> = {
  field: "Поле",
  siege: "Осада",
}

export const FACTION_IDS: FactionId[] = ["north", "crown", "forest", "pack"]

export const FACTIONS: Record<
  FactionId,
  { id: FactionId; name: string; epithet: string; passive: string; color: string }
> = {
  north: {
    id: "north",
    name: "Северный Дозор",
    epithet: "Стена и знамя",
    passive: "Выигранный раунд приносит одну карту из колоды.",
    color: "#8eacbf",
  },
  crown: {
    id: "crown",
    name: "Чёрная Корона",
    epithet: "Шёпот и эдикт",
    passive: "Ничья на поле считается вашей победой.",
    color: "#d06572",
  },
  forest: {
    id: "forest",
    name: "Лесной Союз",
    epithet: "Тропа и туман",
    passive: "В каждом раунде вы решаете, кто ходит первым.",
    color: "#86a678",
  },
  pack: {
    id: "pack",
    name: "Дикая Стая",
    epithet: "Вой и кость",
    passive: "После раунда один ваш отряд остаётся на поле.",
    color: "#e0a15a",
  },
}

export const LEADERS: LeaderDef[] = [
  {
    id: "north-banner",
    faction: "north",
    name: "Железный стяг",
    text: "Один раз за партию: рог на один ваш ряд.",
    kind: "horn",
  },
  {
    id: "north-shield",
    faction: "north",
    name: "Щит заставы",
    text: "Один раз за партию: снять погоду с поля.",
    kind: "clear",
  },
  {
    id: "crown-shadow",
    faction: "crown",
    name: "Тень двора",
    text: "Один раз за партию: разыграть шпиона из колоды.",
    kind: "spy",
  },
  {
    id: "crown-edict",
    faction: "crown",
    name: "Чёрный эдикт",
    text: "Один раз за партию: забрать отряд из сброса соперника.",
    kind: "edict",
  },
  {
    id: "forest-fog",
    faction: "forest",
    name: "Туман над рекой",
    text: "Один раз за партию: разыграть погоду из колоды.",
    kind: "weather",
  },
  {
    id: "forest-path",
    faction: "forest",
    name: "Лесная тропа",
    text: "До партии можно сменить четыре карты вместо двух.",
    kind: "mulligan",
  },
  {
    id: "pack-howl",
    faction: "pack",
    name: "Вой стаи",
    text: "Один раз за партию: вывести из колоды одну стаю.",
    kind: "muster",
  },
  {
    id: "pack-blood",
    faction: "pack",
    name: "Кровавый след",
    text: "Один раз за партию: вернуть отряд из своего сброса.",
    kind: "revive",
  },
]

const cards: CardDef[] = [
  { id: "frost", name: "Мороз", faction: "neutral", power: 0, row: "special", mark: "storm", weather: "field", flavor: "Стынет дыхание, копья тяжелеют." },
  { id: "fog", name: "Туман", faction: "neutral", power: 0, row: "special", mark: "storm", weather: "field", flavor: "Дальние выстрелы глохнут в белой мути." },
  { id: "rain", name: "Ливень", faction: "neutral", power: 0, row: "special", mark: "storm", weather: "siege", flavor: "Порох и канаты раскисают." },
  { id: "clear", name: "Вёдро", faction: "neutral", power: 0, row: "special", mark: "banner", weather: "clear", flavor: "Ветер сдувает дурную погоду." },
  { id: "horn", name: "Рог командира", faction: "neutral", power: 0, row: "special", mark: "horn", horn: true, flavor: "Один сигнал — и ряд держит вдвое." },
  { id: "scorch", name: "Кара", faction: "neutral", power: 0, row: "special", mark: "skull", scorch: true, flavor: "Самое сильное на поле сгорает первым." },
  { id: "decoy", name: "Чужой плащ", faction: "neutral", power: 0, row: "special", mark: "mask", decoy: true, flavor: "Чужая тряпка вместо своего бойца." },

  { id: "north-pike", name: "Копейщик заставы", faction: "north", power: 4, row: "field", mark: "pike", bond: "pike", flavor: "Плечо к плечу держат стену." },
  { id: "north-cross", name: "Арбалетчик стены", faction: "north", power: 4, row: "field", mark: "bow", bond: "cross", flavor: "Стреляет только когда видит глаз." },
  { id: "north-ballista", name: "Баллиста", faction: "north", power: 6, row: "siege", mark: "catapult", flavor: "Тяжёлый болт для тяжёлых ворот." },
  { id: "north-onager", name: "Катапульта двора", faction: "north", power: 8, row: "siege", mark: "catapult", flavor: "Камень летит дальше приказа." },
  { id: "north-standard", name: "Знаменосец", faction: "north", power: 3, row: "field", mark: "banner", morale: true, flavor: "Пока полотно поднято, ряд не пятится." },
  { id: "north-sister", name: "Сестра обоза", faction: "north", power: 5, row: "field", mark: "cup", medic: true, flavor: "Возвращает тех, кого уже списали." },
  { id: "north-captain", name: "Капитан дозора", faction: "north", power: 7, row: "field", mark: "pike", flavor: "Голос хриплый, строй ровный." },
  { id: "north-marshal", name: "Стальной маршал", faction: "north", power: 10, row: "field", mark: "crown", hero: true, flavor: "Погода для него — чужая забота." },
  { id: "north-keeper", name: "Хранительница врат", faction: "north", power: 10, row: "siege", mark: "tower", hero: true, flavor: "Ворота помнят её имя, не наоборот." },
  { id: "north-sentry", name: "Дозорный", faction: "north", power: 3, row: "field", mark: "banner", flavor: "Ночь делит пополам с костром." },
  { id: "north-towerbow", name: "Лучник башни", faction: "north", power: 5, row: "field", mark: "bow", flavor: "С башни каждый кажется медленным." },
  { id: "north-sapper", name: "Осадный мастер", faction: "north", power: 5, row: "siege", mark: "tower", flavor: "Считает шаги до стены, не до славы." },

  { id: "crown-silk", name: "Шпионка в шелках", faction: "crown", power: 9, row: "field", mark: "mask", spy: true, flavor: "Улыбается тем, кого уже продала." },
  { id: "crown-ear", name: "Ухо короны", faction: "crown", power: 7, row: "field", mark: "mask", spy: true, flavor: "Слышит приказ раньше полководца." },
  { id: "crown-agent", name: "Двойной агент", faction: "crown", power: 4, row: "siege", mark: "mask", spy: true, flavor: "Кормит обе стороны и голодает сам." },
  { id: "crown-guard", name: "Гвардеец трона", faction: "crown", power: 4, row: "field", mark: "pike", bond: "guard", flavor: "Чёрный лак, тихий шаг." },
  { id: "crown-arbalest", name: "Чёрный арбалет", faction: "crown", power: 6, row: "field", mark: "bow", flavor: "Болт без герба." },
  { id: "crown-siege", name: "Осадный клинок", faction: "crown", power: 7, row: "siege", mark: "catapult", flavor: "Ломает ворота так же, как клятвы." },
  { id: "crown-plotter", name: "Интриган", faction: "crown", power: 2, row: "field", mark: "mask", medic: true, flavor: "Поднимает павших, если они ещё полезны." },
  { id: "crown-headsman", name: "Палач эдикта", faction: "crown", power: 8, row: "field", mark: "skull", flavor: "Читает приговор по складам." },
  { id: "crown-chancellor", name: "Чёрный канцлер", faction: "crown", power: 10, row: "field", mark: "crown", hero: true, flavor: "Его подпись тяжелее меча." },
  { id: "crown-queen", name: "Вдовья королева", faction: "crown", power: 10, row: "field", mark: "crown", hero: true, flavor: "Смотрит поверх строя и не моргает." },
  { id: "crown-court", name: "Придворный клинок", faction: "crown", power: 3, row: "field", mark: "pike", flavor: "Дуэль для него — форма приветствия." },
  { id: "crown-cauldron", name: "Огненный котёл", faction: "crown", power: 8, row: "siege", mark: "catapult", flavor: "Смола кипит раньше храбрости." },
  { id: "crown-whisper", name: "Шёпот", faction: "crown", power: 5, row: "field", mark: "mask", flavor: "Имя, сказанное один раз." },

  { id: "forest-archer", name: "Стрелок чащи", faction: "forest", power: 3, row: "field", mark: "bow", agile: true, muster: "archers", flavor: "Выходит не один: чаща не любит одиночек." },
  { id: "forest-wolf", name: "Волк тропы", faction: "forest", power: 4, row: "field", mark: "wolf", muster: "wolves", flavor: "За ним из кустов смотрит ещё один." },
  { id: "forest-druid", name: "Друид тумана", faction: "forest", power: 2, row: "field", mark: "cup", medic: true, flavor: "Зовёт назад тех, кого туман уже спрятал." },
  { id: "forest-warden", name: "Хранитель рощи", faction: "forest", power: 7, row: "field", mark: "leaf", morale: true, flavor: "Где он стоит, корни не пускают бежать." },
  { id: "forest-root", name: "Копейщик корней", faction: "forest", power: 5, row: "field", mark: "pike", flavor: "Древко ещё помнит, что было веткой." },
  { id: "forest-sling", name: "Пращник", faction: "forest", power: 5, row: "field", mark: "bow", flavor: "Камень круглый, глаз точный." },
  { id: "forest-ash", name: "Ясеневая баллиста", faction: "forest", power: 7, row: "siege", mark: "catapult", flavor: "Собрана без единого гвоздя." },
  { id: "forest-lady", name: "Хозяйка троп", faction: "forest", power: 10, row: "field", mark: "leaf", hero: true, agile: true, flavor: "Выбирает, с какой стороны подойти к войне." },
  { id: "forest-ancient", name: "Древний страж", faction: "forest", power: 10, row: "siege", mark: "tower", hero: true, flavor: "Старше стены, в которую его ставят." },
  { id: "forest-scout", name: "Разведчик листвы", faction: "forest", power: 2, row: "field", mark: "leaf", agile: true, flavor: "Приносит весть раньше, чем след." },
  { id: "forest-ivy", name: "Осадный плющ", faction: "forest", power: 6, row: "siege", mark: "leaf", flavor: "Лезет на камень, как на ствол." },
  { id: "forest-longbow", name: "Роговой лук", faction: "forest", power: 7, row: "field", mark: "bow", flavor: "Тетива поёт коротко." },

  { id: "pack-hound", name: "Гончая стаи", faction: "pack", power: 3, row: "field", mark: "wolf", muster: "hounds", flavor: "Одна залаяла — ответили все." },
  { id: "pack-raven", name: "Ворон круга", faction: "pack", power: 3, row: "field", mark: "raven", muster: "ravens", flavor: "Кружит, пока не сядет вся стая." },
  { id: "pack-troll", name: "Морозный тролль", faction: "pack", power: 6, row: "siege", mark: "tower", flavor: "Тащит бревно так, будто это хворост." },
  { id: "pack-alpha", name: "Вожак", faction: "pack", power: 6, row: "field", mark: "wolf", morale: true, flavor: "Стая держит шаг по его дыханию." },
  { id: "pack-witch", name: "Ведьма костей", faction: "pack", power: 5, row: "field", mark: "skull", medic: true, flavor: "Стучит по ребру и слушает ответ." },
  { id: "pack-mother", name: "Мать стаи", faction: "pack", power: 10, row: "field", mark: "crown", hero: true, flavor: "Её не берёт ни стужа, ни огонь." },
  { id: "pack-giant", name: "Каменный великан", faction: "pack", power: 10, row: "siege", mark: "tower", hero: true, flavor: "Стоит, где встал. Погода обходит стороной." },
  { id: "pack-berserk", name: "Берсерк", faction: "pack", power: 5, row: "field", mark: "skull", flavor: "Смеётся в тот удар, который должен был остановить." },
  { id: "pack-javelin", name: "Метатель копий", faction: "pack", power: 4, row: "field", mark: "pike", flavor: "Копьё уходит, он уже берёт следующее." },
  { id: "pack-ram", name: "Костяной таран", faction: "pack", power: 7, row: "siege", mark: "catapult", flavor: "Череп на бревне смотрит в ворота." },
  { id: "pack-shaman", name: "Шаман бури", faction: "pack", power: 4, row: "siege", mark: "storm", flavor: "Бьёт в бубен, и небо морщится." },
]

export const CARD_MAP: Record<string, CardDef> = Object.fromEntries(cards.map(card => [card.id, card]))

export function defOf(id: string): CardDef {
  const card = CARD_MAP[id]
  if (!card) throw new Error(`unknown card ${id}`)
  return card
}

export function leadersOf(faction: FactionId): LeaderDef[] {
  return LEADERS.filter(leader => leader.faction === faction)
}

export function leaderById(id: string): LeaderDef {
  const leader = LEADERS.find(item => item.id === id)
  if (!leader) throw new Error(`unknown leader ${id}`)
  return leader
}

export function isUnit(card: CardDef): boolean {
  return !card.scorch && !card.decoy && !card.horn && !card.weather
}

export function isReviveable(card: CardDef): boolean {
  return isUnit(card) && !card.hero
}

export function rarityLine(card: CardDef): string {
  const kind = card.hero ? "Герой" : card.row === "special" ? "Особая" : "Отряд"
  const place =
    card.row === "field" ? "Ближний бой" : card.row === "siege" ? "Осада" : tags(card)[0] ?? "Нейтральная"
  return `${kind} · ${place}`
}

export function tags(card: CardDef): string[] {
  const out: string[] = []
  if (card.hero) out.push("герой")
  if (card.spy) out.push("шпион")
  if (card.medic) out.push("лекарь")
  if (card.morale) out.push("знамя")
  if (card.agile) out.push("ловкий")
  if (card.bond) out.push("связка")
  if (card.muster) out.push("стая")
  if (card.scorch) out.push("кара")
  if (card.decoy) out.push("подмена")
  if (card.horn) out.push("рог")
  if (card.id === "frost") out.push("мороз")
  if (card.id === "fog") out.push("туман")
  if (card.weather === "siege") out.push("ливень")
  if (card.weather === "clear") out.push("вёдро")
  return out
}

export function describe(card: CardDef): string {
  const bits: string[] = []
  if (card.hero) bits.push("Герой. Погода, рог, знамя и кара его не берут.")
  if (card.spy) bits.push("Шпион. Ложится на сторону соперника, а вы берёте две карты.")
  if (card.medic) bits.push("Лекарь. Можно вернуть отряд из своего сброса и сразу разыграть.")
  if (card.morale) bits.push("Знамя. Остальные на этом ряду получают +1.")
  if (card.agile) bits.push("Ловкий. Встаёт на общее поле вместе с ближними и дальними.")
  if (card.bond) bits.push("Связка. Каждая такая же карта на ряду умножает силу. Погода это снимает.")
  if (card.muster) bits.push("Стая. Вместе с ней выходят все такие же карты из колоды.")
  if (card.scorch) bits.push("Кара. Уничтожает все негероические отряды с самой высокой силой на поле.")
  if (card.decoy) bits.push("Подмена. Забирает ваш отряд с поля обратно в руку.")
  if (card.horn) bits.push("Рог. Удваивает один ваш ряд. Героев не удваивает.")
  if (card.id === "frost") bits.push("Мороз. Общее поле всех, кроме героев, падает до 1. Потом считаются знамя и рог.")
  if (card.id === "fog") bits.push("Туман. Общее поле всех, кроме героев, падает до 1. Потом считаются знамя и рог.")
  if (card.weather === "siege") bits.push("Ливень. Осада всех, кроме героев, падает до 1. Потом считаются знамя и рог.")
  if (card.weather === "clear") bits.push("Вёдро. Снимает стужу с поля и ливень с осады.")
  return bits.join(" ")
}

function copies(id: string, count: number): string[] {
  return Array.from({ length: count }, () => id)
}

const SPECIALS = ["frost", "fog", "rain", "clear", "horn", "scorch", "decoy"]

export const DECKS: Record<FactionId, string[]> = {
  north: [
    ...copies("north-pike", 3),
    ...copies("north-cross", 3),
    ...copies("north-ballista", 2),
    "north-onager",
    "north-standard",
    "north-sister",
    "north-captain",
    "north-marshal",
    "north-keeper",
    ...copies("north-sentry", 2),
    "north-towerbow",
    "north-sapper",
    ...SPECIALS,
  ],
  crown: [
    "crown-silk",
    "crown-ear",
    "crown-agent",
    ...copies("crown-guard", 3),
    ...copies("crown-arbalest", 2),
    ...copies("crown-siege", 2),
    "crown-plotter",
    "crown-headsman",
    "crown-chancellor",
    "crown-queen",
    ...copies("crown-court", 2),
    "crown-cauldron",
    "crown-whisper",
    ...SPECIALS,
  ],
  forest: [
    ...copies("forest-archer", 3),
    ...copies("forest-wolf", 2),
    "forest-druid",
    "forest-warden",
    ...copies("forest-root", 2),
    ...copies("forest-sling", 2),
    "forest-ash",
    "forest-lady",
    "forest-ancient",
    ...copies("forest-scout", 2),
    "forest-ivy",
    "forest-longbow",
    ...SPECIALS,
  ],
  pack: [
    ...copies("pack-hound", 3),
    ...copies("pack-raven", 3),
    ...copies("pack-troll", 2),
    "pack-alpha",
    "pack-witch",
    "pack-mother",
    "pack-giant",
    ...copies("pack-berserk", 2),
    ...copies("pack-javelin", 2),
    "pack-ram",
    "pack-shaman",
    ...SPECIALS,
  ],
}

export const RULES: { title: string; body: string }[] = [
  {
    title: "Партия",
    body: "У каждой стороны два знамени. Раунд берёт тот, у кого больше силы на поле. Проигравший теряет знамя. Потеряли оба — партия кончена. Ничья гасит по знамени у обоих, если только за столом нет Чёрной Короны: она забирает равный счёт себе.",
  },
  {
    title: "Ход",
    body: "В свой ход разыграйте одну карту или спасуйте. После паса в этот раунд вы уже не вернётесь. Когда спасовали оба, раунд закрывается. Следующий открывает победитель. Лесной Союз вместо этого сам выбирает, кто ходит первым.",
  },
  {
    title: "Два ряда",
    body: "Общее поле и осада. Ближние и дальние отряды стоят на одном поле: связка, знамя, рог и погода считаются для них вместе. Сила стороны — сумма поля и осады. Победа часто решается не самой сильной картой, а тем, кто раньше вышел из раунда и сохранил руку.",
  },
  {
    title: "Погода, рог, знамя",
    body: "Мороз и туман бьют по общему полю у обеих сторон, ливень — по осаде: обычные отряды падают до 1. Связка при этом не работает. Затем знамя даёт остальным на ряду +1, а рог удваивает ряд. Герой игнорирует погоду, рог, знамя и кару.",
  },
  {
    title: "Особые карты",
    body: "Шпион ложится к сопернику и даёт вам две карты. Стая вытаскивает таких же из колоды. Лекарь возвращает отряд из сброса. Кара сжигает все негероические отряды с самой высокой текущей силой. Подмена забирает вашего бойца с поля в руку. Вёдро снимает погоду.",
  },
]
