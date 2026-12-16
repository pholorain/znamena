package io.github.pholorain.znamena.engine

data class FactionInfo(
    val id: FactionId,
    val name: String,
    val epithet: String,
    val passive: String,
    val color: Long,
)

val ROWS: List<RowId> = listOf(RowId.Field, RowId.Siege)

val ROW_NAME: Map<RowId, String> = mapOf(
    RowId.Field to "Поле",
    RowId.Siege to "Осада",
)

val FACTION_IDS: List<FactionId> = listOf(FactionId.North, FactionId.Crown, FactionId.Forest, FactionId.Pack)

val FACTIONS: Map<FactionId, FactionInfo> = mapOf(
    FactionId.North to FactionInfo(
        id = FactionId.North,
        name = "Северный Дозор",
        epithet = "Стена и знамя",
        passive = "Выигранный раунд приносит одну карту из колоды.",
        color = 0x8EACBF,
    ),
    FactionId.Crown to FactionInfo(
        id = FactionId.Crown,
        name = "Чёрная Корона",
        epithet = "Шёпот и эдикт",
        passive = "Ничья на поле считается вашей победой.",
        color = 0xD06572,
    ),
    FactionId.Forest to FactionInfo(
        id = FactionId.Forest,
        name = "Лесной Союз",
        epithet = "Тропа и туман",
        passive = "В каждом раунде вы решаете, кто ходит первым.",
        color = 0x86A678,
    ),
    FactionId.Pack to FactionInfo(
        id = FactionId.Pack,
        name = "Дикая Стая",
        epithet = "Вой и кость",
        passive = "После раунда один ваш отряд остаётся на поле.",
        color = 0xE0A15A,
    ),
)

val LEADERS: List<LeaderDef> = listOf(
    LeaderDef(
        id = "north-banner",
        faction = FactionId.North,
        name = "Железный стяг",
        text = "Один раз за партию: рог на один ваш ряд.",
        kind = LeaderKind.Horn,
    ),
    LeaderDef(
        id = "north-shield",
        faction = FactionId.North,
        name = "Щит заставы",
        text = "Один раз за партию: снять погоду с поля.",
        kind = LeaderKind.Clear,
    ),
    LeaderDef(
        id = "crown-shadow",
        faction = FactionId.Crown,
        name = "Тень двора",
        text = "Один раз за партию: разыграть шпиона из колоды.",
        kind = LeaderKind.Spy,
    ),
    LeaderDef(
        id = "crown-edict",
        faction = FactionId.Crown,
        name = "Чёрный эдикт",
        text = "Один раз за партию: забрать отряд из сброса соперника.",
        kind = LeaderKind.Edict,
    ),
    LeaderDef(
        id = "forest-fog",
        faction = FactionId.Forest,
        name = "Туман над рекой",
        text = "Один раз за партию: разыграть погоду из колоды.",
        kind = LeaderKind.Weather,
    ),
    LeaderDef(
        id = "forest-path",
        faction = FactionId.Forest,
        name = "Лесная тропа",
        text = "До партии можно сменить четыре карты вместо двух.",
        kind = LeaderKind.Mulligan,
    ),
    LeaderDef(
        id = "pack-howl",
        faction = FactionId.Pack,
        name = "Вой стаи",
        text = "Один раз за партию: вывести из колоды одну стаю.",
        kind = LeaderKind.Muster,
    ),
    LeaderDef(
        id = "pack-blood",
        faction = FactionId.Pack,
        name = "Кровавый след",
        text = "Один раз за партию: вернуть отряд из своего сброса.",
        kind = LeaderKind.Revive,
    ),
)

private val CARDS: List<CardDef> = listOf(
    CardDef(id = "frost", name = "Мороз", faction = FactionId.Neutral, power = 0, row = RowId.Special, mark = Mark.Storm, flavor = "Стынет дыхание, копья тяжелеют.", weather = WeatherKind.Field),
    CardDef(id = "fog", name = "Туман", faction = FactionId.Neutral, power = 0, row = RowId.Special, mark = Mark.Storm, flavor = "Дальние выстрелы глохнут в белой мути.", weather = WeatherKind.Field),
    CardDef(id = "rain", name = "Ливень", faction = FactionId.Neutral, power = 0, row = RowId.Special, mark = Mark.Storm, flavor = "Порох и канаты раскисают.", weather = WeatherKind.Siege),
    CardDef(id = "clear", name = "Вёдро", faction = FactionId.Neutral, power = 0, row = RowId.Special, mark = Mark.Banner, flavor = "Ветер сдувает дурную погоду.", weather = WeatherKind.Clear),
    CardDef(id = "horn", name = "Рог командира", faction = FactionId.Neutral, power = 0, row = RowId.Special, mark = Mark.Horn, flavor = "Один сигнал — и ряд держит вдвое.", horn = true),
    CardDef(id = "scorch", name = "Кара", faction = FactionId.Neutral, power = 0, row = RowId.Special, mark = Mark.Skull, flavor = "Самое сильное на поле сгорает первым.", scorch = true),
    CardDef(id = "decoy", name = "Чужой плащ", faction = FactionId.Neutral, power = 0, row = RowId.Special, mark = Mark.Mask, flavor = "Чужая тряпка вместо своего бойца.", decoy = true),
    CardDef(id = "north-pike", name = "Копейщик заставы", faction = FactionId.North, power = 4, row = RowId.Field, mark = Mark.Pike, flavor = "Плечо к плечу держат стену.", bond = "pike"),
    CardDef(id = "north-cross", name = "Арбалетчик стены", faction = FactionId.North, power = 4, row = RowId.Field, mark = Mark.Bow, flavor = "Стреляет только когда видит глаз.", bond = "cross"),
    CardDef(id = "north-ballista", name = "Баллиста", faction = FactionId.North, power = 6, row = RowId.Siege, mark = Mark.Catapult, flavor = "Тяжёлый болт для тяжёлых ворот."),
    CardDef(id = "north-onager", name = "Катапульта двора", faction = FactionId.North, power = 8, row = RowId.Siege, mark = Mark.Catapult, flavor = "Камень летит дальше приказа."),
    CardDef(id = "north-standard", name = "Знаменосец", faction = FactionId.North, power = 3, row = RowId.Field, mark = Mark.Banner, flavor = "Пока полотно поднято, ряд не пятится.", morale = true),
    CardDef(id = "north-sister", name = "Сестра обоза", faction = FactionId.North, power = 5, row = RowId.Field, mark = Mark.Cup, flavor = "Возвращает тех, кого уже списали.", medic = true),
    CardDef(id = "north-captain", name = "Капитан дозора", faction = FactionId.North, power = 7, row = RowId.Field, mark = Mark.Pike, flavor = "Голос хриплый, строй ровный."),
    CardDef(id = "north-marshal", name = "Стальной маршал", faction = FactionId.North, power = 10, row = RowId.Field, mark = Mark.Crown, flavor = "Погода для него — чужая забота.", hero = true),
    CardDef(id = "north-keeper", name = "Хранительница врат", faction = FactionId.North, power = 10, row = RowId.Siege, mark = Mark.Tower, flavor = "Ворота помнят её имя, не наоборот.", hero = true),
    CardDef(id = "north-sentry", name = "Дозорный", faction = FactionId.North, power = 3, row = RowId.Field, mark = Mark.Banner, flavor = "Ночь делит пополам с костром."),
    CardDef(id = "north-towerbow", name = "Лучник башни", faction = FactionId.North, power = 5, row = RowId.Field, mark = Mark.Bow, flavor = "С башни каждый кажется медленным."),
    CardDef(id = "north-sapper", name = "Осадный мастер", faction = FactionId.North, power = 5, row = RowId.Siege, mark = Mark.Tower, flavor = "Считает шаги до стены, не до славы."),
    CardDef(id = "crown-silk", name = "Шпионка в шелках", faction = FactionId.Crown, power = 9, row = RowId.Field, mark = Mark.Mask, flavor = "Улыбается тем, кого уже продала.", spy = true),
    CardDef(id = "crown-ear", name = "Ухо короны", faction = FactionId.Crown, power = 7, row = RowId.Field, mark = Mark.Mask, flavor = "Слышит приказ раньше полководца.", spy = true),
    CardDef(id = "crown-agent", name = "Двойной агент", faction = FactionId.Crown, power = 4, row = RowId.Siege, mark = Mark.Mask, flavor = "Кормит обе стороны и голодает сам.", spy = true),
    CardDef(id = "crown-guard", name = "Гвардеец трона", faction = FactionId.Crown, power = 4, row = RowId.Field, mark = Mark.Pike, flavor = "Чёрный лак, тихий шаг.", bond = "guard"),
    CardDef(id = "crown-arbalest", name = "Чёрный арбалет", faction = FactionId.Crown, power = 6, row = RowId.Field, mark = Mark.Bow, flavor = "Болт без герба."),
    CardDef(id = "crown-siege", name = "Осадный клинок", faction = FactionId.Crown, power = 7, row = RowId.Siege, mark = Mark.Catapult, flavor = "Ломает ворота так же, как клятвы."),
    CardDef(id = "crown-plotter", name = "Интриган", faction = FactionId.Crown, power = 2, row = RowId.Field, mark = Mark.Mask, flavor = "Поднимает павших, если они ещё полезны.", medic = true),
    CardDef(id = "crown-headsman", name = "Палач эдикта", faction = FactionId.Crown, power = 8, row = RowId.Field, mark = Mark.Skull, flavor = "Читает приговор по складам."),
    CardDef(id = "crown-chancellor", name = "Чёрный канцлер", faction = FactionId.Crown, power = 10, row = RowId.Field, mark = Mark.Crown, flavor = "Его подпись тяжелее меча.", hero = true),
    CardDef(id = "crown-queen", name = "Вдовья королева", faction = FactionId.Crown, power = 10, row = RowId.Field, mark = Mark.Crown, flavor = "Смотрит поверх строя и не моргает.", hero = true),
    CardDef(id = "crown-court", name = "Придворный клинок", faction = FactionId.Crown, power = 3, row = RowId.Field, mark = Mark.Pike, flavor = "Дуэль для него — форма приветствия."),
    CardDef(id = "crown-cauldron", name = "Огненный котёл", faction = FactionId.Crown, power = 8, row = RowId.Siege, mark = Mark.Catapult, flavor = "Смола кипит раньше храбрости."),
    CardDef(id = "crown-whisper", name = "Шёпот", faction = FactionId.Crown, power = 5, row = RowId.Field, mark = Mark.Mask, flavor = "Имя, сказанное один раз."),
    CardDef(id = "forest-archer", name = "Стрелок чащи", faction = FactionId.Forest, power = 3, row = RowId.Field, mark = Mark.Bow, flavor = "Выходит не один: чаща не любит одиночек.", agile = true, muster = "archers"),
    CardDef(id = "forest-wolf", name = "Волк тропы", faction = FactionId.Forest, power = 4, row = RowId.Field, mark = Mark.Wolf, flavor = "За ним из кустов смотрит ещё один.", muster = "wolves"),
    CardDef(id = "forest-druid", name = "Друид тумана", faction = FactionId.Forest, power = 2, row = RowId.Field, mark = Mark.Cup, flavor = "Зовёт назад тех, кого туман уже спрятал.", medic = true),
    CardDef(id = "forest-warden", name = "Хранитель рощи", faction = FactionId.Forest, power = 7, row = RowId.Field, mark = Mark.Leaf, flavor = "Где он стоит, корни не пускают бежать.", morale = true),
    CardDef(id = "forest-root", name = "Копейщик корней", faction = FactionId.Forest, power = 5, row = RowId.Field, mark = Mark.Pike, flavor = "Древко ещё помнит, что было веткой."),
    CardDef(id = "forest-sling", name = "Пращник", faction = FactionId.Forest, power = 5, row = RowId.Field, mark = Mark.Bow, flavor = "Камень круглый, глаз точный."),
    CardDef(id = "forest-ash", name = "Ясеневая баллиста", faction = FactionId.Forest, power = 7, row = RowId.Siege, mark = Mark.Catapult, flavor = "Собрана без единого гвоздя."),
    CardDef(id = "forest-lady", name = "Хозяйка троп", faction = FactionId.Forest, power = 10, row = RowId.Field, mark = Mark.Leaf, flavor = "Выбирает, с какой стороны подойти к войне.", hero = true, agile = true),
    CardDef(id = "forest-ancient", name = "Древний страж", faction = FactionId.Forest, power = 10, row = RowId.Siege, mark = Mark.Tower, flavor = "Старше стены, в которую его ставят.", hero = true),
    CardDef(id = "forest-scout", name = "Разведчик листвы", faction = FactionId.Forest, power = 2, row = RowId.Field, mark = Mark.Leaf, flavor = "Приносит весть раньше, чем след.", agile = true),
    CardDef(id = "forest-ivy", name = "Осадный плющ", faction = FactionId.Forest, power = 6, row = RowId.Siege, mark = Mark.Leaf, flavor = "Лезет на камень, как на ствол."),
    CardDef(id = "forest-longbow", name = "Роговой лук", faction = FactionId.Forest, power = 7, row = RowId.Field, mark = Mark.Bow, flavor = "Тетива поёт коротко."),
    CardDef(id = "pack-hound", name = "Гончая стаи", faction = FactionId.Pack, power = 3, row = RowId.Field, mark = Mark.Wolf, flavor = "Одна залаяла — ответили все.", muster = "hounds"),
    CardDef(id = "pack-raven", name = "Ворон круга", faction = FactionId.Pack, power = 3, row = RowId.Field, mark = Mark.Raven, flavor = "Кружит, пока не сядет вся стая.", muster = "ravens"),
    CardDef(id = "pack-troll", name = "Морозный тролль", faction = FactionId.Pack, power = 6, row = RowId.Siege, mark = Mark.Tower, flavor = "Тащит бревно так, будто это хворост."),
    CardDef(id = "pack-alpha", name = "Вожак", faction = FactionId.Pack, power = 6, row = RowId.Field, mark = Mark.Wolf, flavor = "Стая держит шаг по его дыханию.", morale = true),
    CardDef(id = "pack-witch", name = "Ведьма костей", faction = FactionId.Pack, power = 5, row = RowId.Field, mark = Mark.Skull, flavor = "Стучит по ребру и слушает ответ.", medic = true),
    CardDef(id = "pack-mother", name = "Мать стаи", faction = FactionId.Pack, power = 10, row = RowId.Field, mark = Mark.Crown, flavor = "Её не берёт ни стужа, ни огонь.", hero = true),
    CardDef(id = "pack-giant", name = "Каменный великан", faction = FactionId.Pack, power = 10, row = RowId.Siege, mark = Mark.Tower, flavor = "Стоит, где встал. Погода обходит стороной.", hero = true),
    CardDef(id = "pack-berserk", name = "Берсерк", faction = FactionId.Pack, power = 5, row = RowId.Field, mark = Mark.Skull, flavor = "Смеётся в тот удар, который должен был остановить."),
    CardDef(id = "pack-javelin", name = "Метатель копий", faction = FactionId.Pack, power = 4, row = RowId.Field, mark = Mark.Pike, flavor = "Копьё уходит, он уже берёт следующее."),
    CardDef(id = "pack-ram", name = "Костяной таран", faction = FactionId.Pack, power = 7, row = RowId.Siege, mark = Mark.Catapult, flavor = "Череп на бревне смотрит в ворота."),
    CardDef(id = "pack-shaman", name = "Шаман бури", faction = FactionId.Pack, power = 4, row = RowId.Siege, mark = Mark.Storm, flavor = "Бьёт в бубен, и небо морщится."),
)

val CARD_MAP: Map<String, CardDef> = CARDS.associateBy { it.id }

fun defOf(id: String): CardDef = CARD_MAP[id] ?: error("unknown card $id")

fun leadersOf(factionId: FactionId): List<LeaderDef> = LEADERS.filter { it.faction == factionId }

fun leaderById(id: String): LeaderDef = LEADERS.firstOrNull { it.id == id } ?: error("unknown leader $id")

fun isUnit(card: CardDef): Boolean = !card.scorch && !card.decoy && !card.horn && card.weather == null

fun isReviveable(card: CardDef): Boolean = isUnit(card) && !card.hero

fun tags(card: CardDef): List<String> {
    val out = mutableListOf<String>()
    if (card.hero) out += "герой"
    if (card.spy) out += "шпион"
    if (card.medic) out += "лекарь"
    if (card.morale) out += "знамя"
    if (card.agile) out += "ловкий"
    if (card.bond != null) out += "связка"
    if (card.muster != null) out += "стая"
    if (card.scorch) out += "кара"
    if (card.decoy) out += "подмена"
    if (card.horn) out += "рог"
    if (card.id == "frost") out += "мороз"
    if (card.id == "fog") out += "туман"
    if (card.weather == WeatherKind.Siege) out += "ливень"
    if (card.weather == WeatherKind.Clear) out += "вёдро"
    return out
}

fun describe(card: CardDef): String {
    val bits = mutableListOf<String>()
    if (card.hero) bits += "Герой. Погода, рог, знамя и кара его не берут."
    if (card.spy) bits += "Шпион. Ложится на сторону соперника, а вы берёте две карты."
    if (card.medic) bits += "Лекарь. Можно вернуть отряд из своего сброса и сразу разыграть."
    if (card.morale) bits += "Знамя. Остальные на этом ряду получают +1."
    if (card.agile) bits += "Ловкий. Встаёт на общее поле вместе с ближними и дальними."
    if (card.bond != null) bits += "Связка. Каждая такая же карта на ряду умножает силу. Погода это снимает."
    if (card.muster != null) bits += "Стая. Вместе с ней выходят все такие же карты из колоды."
    if (card.scorch) bits += "Кара. Уничтожает все негероические отряды с самой высокой силой на поле."
    if (card.decoy) bits += "Подмена. Забирает ваш отряд с поля обратно в руку."
    if (card.horn) bits += "Рог. Удваивает один ваш ряд. Героев не удваивает."
    if (card.id == "frost") bits += "Мороз. Общее поле всех, кроме героев, падает до 1. Потом считаются знамя и рог."
    if (card.id == "fog") bits += "Туман. Общее поле всех, кроме героев, падает до 1. Потом считаются знамя и рог."
    if (card.weather == WeatherKind.Siege) bits += "Ливень. Осада всех, кроме героев, падает до 1. Потом считаются знамя и рог."
    if (card.weather == WeatherKind.Clear) bits += "Вёдро. Снимает стужу с поля и ливень с осады."
    return bits.joinToString(" ")
}

val DECKS: Map<FactionId, List<String>> = mapOf(
    FactionId.North to listOf("north-pike", "north-pike", "north-pike", "north-cross", "north-cross", "north-cross", "north-ballista", "north-ballista", "north-onager", "north-standard", "north-sister", "north-captain", "north-marshal", "north-keeper", "north-sentry", "north-sentry", "north-towerbow", "north-sapper", "frost", "fog", "rain", "clear", "horn", "scorch", "decoy"),
    FactionId.Crown to listOf("crown-silk", "crown-ear", "crown-agent", "crown-guard", "crown-guard", "crown-guard", "crown-arbalest", "crown-arbalest", "crown-siege", "crown-siege", "crown-plotter", "crown-headsman", "crown-chancellor", "crown-queen", "crown-court", "crown-court", "crown-cauldron", "crown-whisper", "frost", "fog", "rain", "clear", "horn", "scorch", "decoy"),
    FactionId.Forest to listOf("forest-archer", "forest-archer", "forest-archer", "forest-wolf", "forest-wolf", "forest-druid", "forest-warden", "forest-root", "forest-root", "forest-sling", "forest-sling", "forest-ash", "forest-lady", "forest-ancient", "forest-scout", "forest-scout", "forest-ivy", "forest-longbow", "frost", "fog", "rain", "clear", "horn", "scorch", "decoy"),
    FactionId.Pack to listOf("pack-hound", "pack-hound", "pack-hound", "pack-raven", "pack-raven", "pack-raven", "pack-troll", "pack-troll", "pack-alpha", "pack-witch", "pack-mother", "pack-giant", "pack-berserk", "pack-berserk", "pack-javelin", "pack-javelin", "pack-ram", "pack-shaman", "frost", "fog", "rain", "clear", "horn", "scorch", "decoy"),
)

val RULES: List<RuleText> = listOf(
    RuleText("Партия", "У каждой стороны два знамени. Раунд берёт тот, у кого больше силы на поле. Проигравший теряет знамя. Потеряли оба — партия кончена. Ничья гасит по знамени у обоих, если только за столом нет Чёрной Короны: она забирает равный счёт себе."),
    RuleText("Ход", "В свой ход разыграйте одну карту или спасуйте. После паса в этот раунд вы уже не вернётесь. Когда спасовали оба, раунд закрывается. Следующий открывает победитель. Лесной Союз вместо этого сам выбирает, кто ходит первым."),
    RuleText("Два ряда", "Общее поле и осада. Ближние и дальние отряды стоят на одном поле: связка, знамя, рог и погода считаются для них вместе. Сила стороны — сумма поля и осады. Победа часто решается не самой сильной картой, а тем, кто раньше вышел из раунда и сохранил руку."),
    RuleText("Погода, рог, знамя", "Мороз и туман бьют по общему полю у обеих сторон, ливень — по осаде: обычные отряды падают до 1. Связка при этом не работает. Затем знамя даёт остальным на ряду +1, а рог удваивает ряд. Герой игнорирует погоду, рог, знамя и кару."),
    RuleText("Особые карты", "Шпион ложится к сопернику и даёт вам две карты. Стая вытаскивает таких же из колоды. Лекарь возвращает отряд из сброса. Кара сжигает все негероические отряды с самой высокой текущей силой. Подмена забирает вашего бойца с поля в руку. Вёдро снимает погоду."),
)

data class RuleText(val title: String, val body: String)
