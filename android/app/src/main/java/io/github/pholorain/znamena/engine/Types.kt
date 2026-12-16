package io.github.pholorain.znamena.engine

enum class FactionId(val wire: String) {
    North("north"),
    Crown("crown"),
    Forest("forest"),
    Pack("pack"),
    Neutral("neutral"),
}

enum class RowId { Field, Siege, Special }

enum class Side { Player, Opponent }

enum class Mark {
    Pike, Bow, Tower, Wolf, Mask, Cup, Crown, Storm, Horn, Leaf, Banner, Skull, Raven, Catapult,
}

enum class WeatherKind { Field, Siege, Clear }

enum class LeaderKind { Horn, Clear, Spy, Edict, Weather, Mulligan, Muster, Revive }

enum class Phase { Mulligan, ChooseStarter, Play, RoundEnd, MatchEnd }

enum class RoundWinner { Player, Opponent, Tie }

enum class Origin { Hand, Discard }

data class CardDef(
    val id: String,
    val name: String,
    val faction: FactionId,
    val power: Int,
    val row: RowId,
    val mark: Mark,
    val flavor: String,
    val hero: Boolean = false,
    val spy: Boolean = false,
    val medic: Boolean = false,
    val morale: Boolean = false,
    val agile: Boolean = false,
    val bond: String? = null,
    val muster: String? = null,
    val scorch: Boolean = false,
    val decoy: Boolean = false,
    val horn: Boolean = false,
    val weather: WeatherKind? = null,
)

data class LeaderDef(
    val id: String,
    val faction: FactionId,
    val name: String,
    val text: String,
    val kind: LeaderKind,
)

data class CardRef(
    val instanceId: String,
    val defId: String,
    val owner: Side,
    val linger: Boolean = false,
)

data class RowState(
    val cards: List<CardRef> = emptyList(),
    val horn: Boolean = false,
)

data class SideRows(
    val field: RowState = RowState(),
    val siege: RowState = RowState(),
) {
    fun row(id: RowId): RowState = if (id == RowId.Field) field else siege

    fun with(id: RowId, row: RowState): SideRows = if (id == RowId.Field) copy(field = row) else copy(siege = row)
}

data class TableRows(
    val player: SideRows = SideRows(),
    val opponent: SideRows = SideRows(),
) {
    fun of(side: Side): SideRows = if (side == Side.Player) player else opponent

    fun with(side: Side, rows: SideRows): TableRows =
        if (side == Side.Player) copy(player = rows) else copy(opponent = rows)
}

data class Weather(
    val field: Boolean = false,
    val siege: Boolean = false,
) {
    fun on(row: RowId): Boolean = if (row == RowId.Field) field else siege
}

data class SideState(
    val faction: FactionId,
    val leaderId: String,
    val leaderUsed: Boolean = false,
    val hand: List<CardRef> = emptyList(),
    val deck: List<CardRef> = emptyList(),
    val discard: List<CardRef> = emptyList(),
    val passed: Boolean = false,
    val lives: Int = 2,
)

sealed interface Pending {
    data class Agile(val card: CardRef, val origin: Origin) : Pending
    data class Horn(val card: CardRef) : Pending
    data class Decoy(val card: CardRef) : Pending
    data object Medic : Pending
    data object LeaderHorn : Pending
    data object LeaderWeather : Pending
    data object LeaderMuster : Pending
    data object LeaderEdict : Pending
    data object LeaderRevive : Pending
}

data class RoundRecap(
    val round: Int,
    val player: Int,
    val opponent: Int,
    val winner: RoundWinner,
)

data class Stayed(
    val side: Side,
    val row: RowId,
    val card: CardRef,
)

data class LastPlay(
    val side: Side,
    val defId: String,
)

data class GameState(
    val seed: Long,
    val seq: Int,
    val phase: Phase,
    val round: Int,
    val turn: Side,
    val opening: Side,
    val weather: Weather,
    val player: SideState,
    val opponent: SideState,
    val rows: TableRows,
    val pending: Pending?,
    val mulligan: List<String>,
    val stayed: Stayed?,
    val recap: List<RoundRecap>,
    val log: List<String>,
    val matchWinner: RoundWinner?,
    val lastPlay: LastPlay?,
) {
    fun of(side: Side): SideState = if (side == Side.Player) player else opponent

    fun with(side: Side, value: SideState): GameState =
        if (side == Side.Player) copy(player = value) else copy(opponent = value)
}

sealed interface Action {
    data class ToggleMulligan(val instanceId: String) : Action
    data object ConfirmMulligan : Action
    data class ChooseStarter(val starter: Side) : Action
    data class Play(val instanceId: String) : Action
    data class PickRow(val row: RowId) : Action
    data class PickCard(val instanceId: String) : Action
    data class PickWeather(val defId: String) : Action
    data class PickMuster(val musterId: String) : Action
    data object Skip : Action
    data object Cancel : Action
    data object Pass : Action
    data object Leader : Action
    data object Continue : Action
    data object Resign : Action
}

data class MusterChoice(
    val musterId: String,
    val name: String,
    var count: Int,
)
