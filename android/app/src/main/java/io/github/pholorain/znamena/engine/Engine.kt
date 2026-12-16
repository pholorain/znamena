package io.github.pholorain.znamena.engine

import kotlin.math.floor

private val QUIET_LEADER: Map<FactionId, String> = mapOf(
    FactionId.North to "north-shield",
    FactionId.Crown to "crown-edict",
    FactionId.Forest to "forest-path",
    FactionId.Pack to "pack-blood",
)

fun other(side: Side): Side = if (side == Side.Player) Side.Opponent else Side.Player

fun mulliganLimit(leaderId: String): Int = if (leaderId == "forest-path") 4 else 2

private fun seedToken(seed: Long): String = seed.toUInt().toString(36)

private fun roll(state: GameState): Pair<GameState, Double> {
    var t = (state.seed + 0x6D2B79F5L).toInt()
    t = (t xor (t ushr 15)) * (t or 1)
    t = t xor (t + ((t xor (t ushr 7)) * (t or 61)))
    val mixed = (t xor (t ushr 14)).toUInt().toLong()
    return state.copy(seed = mixed) to (mixed.toDouble() / 4294967296.0)
}

private fun <T> shuffle(state: GameState, items: List<T>): Pair<GameState, List<T>> {
    val arr = items.toMutableList()
    var next = state
    for (i in arr.lastIndex downTo 1) {
        val rolled = roll(next)
        next = rolled.first
        val j = floor(rolled.second * (i + 1)).toInt()
        val swap = arr[i]
        arr[i] = arr[j]
        arr[j] = swap
    }
    return next to arr
}

private fun emptyRows() = TableRows()

private fun blankSide(faction: FactionId, leaderId: String) = SideState(faction = faction, leaderId = leaderId)

private fun baseState(seed: Long) = GameState(
    seed = seed,
    seq = 1,
    phase = Phase.Play,
    round = 1,
    turn = Side.Player,
    opening = Side.Player,
    weather = Weather(),
    player = blankSide(FactionId.North, QUIET_LEADER.getValue(FactionId.North)),
    opponent = blankSide(FactionId.Pack, QUIET_LEADER.getValue(FactionId.Pack)),
    rows = emptyRows(),
    pending = null,
    mulligan = emptyList(),
    stayed = null,
    recap = emptyList(),
    log = emptyList(),
    matchWinner = null,
    lastPlay = null,
)

fun fresh(
    seed: Long = 1,
    playerFaction: FactionId = FactionId.North,
    opponentFaction: FactionId = FactionId.Pack,
): GameState = baseState(seed).copy(
    player = blankSide(playerFaction, QUIET_LEADER.getValue(playerFaction)),
    opponent = blankSide(opponentFaction, QUIET_LEADER.getValue(opponentFaction)),
)

private fun mint(state: GameState, defId: String, owner: Side): Pair<GameState, CardRef> {
    val rolled = roll(state)
    return rolled.first to CardRef(
        instanceId = "$defId-${seedToken(rolled.first.seed)}",
        defId = defId,
        owner = owner,
    )
}

enum class Zone { Hand, Deck, Discard, Field, Siege }

fun give(state: GameState, side: Side, zone: Zone, defId: String, owner: Side = side): GameState {
    val minted = mint(state, defId, owner)
    val card = minted.second
    val next = minted.first
    if (zone == Zone.Hand || zone == Zone.Deck || zone == Zone.Discard) {
        val current = next.of(side)
        val updated = when (zone) {
            Zone.Hand -> current.copy(hand = current.hand + card)
            Zone.Deck -> current.copy(deck = current.deck + card)
            Zone.Discard -> current.copy(discard = current.discard + card)
            else -> current
        }
        return next.with(side, updated)
    }
    val row = if (zone == Zone.Field) RowId.Field else RowId.Siege
    val current = next.rows.of(side).row(row)
    return updateRow(next, side, row, current.copy(cards = current.cards + card))
}

private fun updateRow(state: GameState, side: Side, row: RowId, rowState: RowState): GameState =
    state.copy(rows = state.rows.with(side, state.rows.of(side).with(row, rowState)))

private fun log(state: GameState, line: String): GameState =
    state.copy(log = listOf(line) + state.log.take(9))

private fun label(state: GameState, side: Side): String =
    if (side == Side.Player) "Вы" else FACTIONS.getValue(state.opponent.faction).name

private fun sortHand(cards: List<CardRef>): List<CardRef> {
    val order = mapOf(RowId.Field to 0, RowId.Siege to 1, RowId.Special to 2)
    return cards.sortedWith { a, b ->
        val da = defOf(a.defId)
        val db = defOf(b.defId)
        val rowDelta = order.getValue(da.row) - order.getValue(db.row)
        if (rowDelta != 0) rowDelta else db.power - da.power
    }
}

private fun keepScore(card: CardDef): Int = when {
    card.hero -> 100
    card.spy -> 92
    card.muster != null -> 84
    card.medic -> 74
    card.weather != null || card.scorch || card.horn -> 66
    card.morale -> 55
    card.bond != null -> 50
    card.agile -> 40 + card.power
    card.decoy -> 22
    else -> 30 + card.power
}

fun cardPower(state: GameState, side: Side, row: RowId, card: CardRef): Int {
    val cardDef = defOf(card.defId)
    if (!isUnit(cardDef)) return 0
    if (cardDef.hero) return cardDef.power
    val mates = state.rows.of(side).row(row).cards
    var power = cardDef.power
    if (cardDef.bond != null) {
        val copies = mates.count { mate ->
            val mateDef = defOf(mate.defId)
            !mateDef.hero && mateDef.bond == cardDef.bond
        }
        power = cardDef.power * copies
    }
    if (state.weather.on(row)) power = 1
    val morale = mates.count { mate ->
        if (mate.instanceId == card.instanceId) return@count false
        val mateDef = defOf(mate.defId)
        mateDef.morale && !mateDef.hero
    }
    power += morale
    if (state.rows.of(side).row(row).horn) power *= 2
    return power
}

fun rowPower(state: GameState, side: Side, row: RowId): Int =
    state.rows.of(side).row(row).cards.sumOf { cardPower(state, side, row, it) }

fun sidePower(state: GameState, side: Side): Int =
    ROWS.sumOf { rowPower(state, side, it) }

fun decoyTargets(state: GameState, side: Side): List<Pair<RowId, CardRef>> {
    val targets = mutableListOf<Pair<RowId, CardRef>>()
    for (row in ROWS) {
        for (card in state.rows.of(side).row(row).cards) {
            if (card.owner == side && isReviveable(defOf(card.defId))) targets += row to card
        }
    }
    return targets
}

fun reviveOptions(state: GameState, side: Side): List<CardRef> =
    state.of(side).discard.filter { isReviveable(defOf(it.defId)) }

fun weatherChoices(state: GameState, side: Side): List<CardRef> {
    val seen = mutableSetOf<String>()
    val choices = mutableListOf<CardRef>()
    for (card in state.of(side).deck) {
        if (defOf(card.defId).weather == null || !seen.add(card.defId)) continue
        choices += card
    }
    return choices
}

fun musterChoices(state: GameState, side: Side): List<MusterChoice> {
    val groups = linkedMapOf<String, MusterChoice>()
    for (card in state.of(side).deck) {
        val cardDef = defOf(card.defId)
        val muster = cardDef.muster ?: continue
        val current = groups[muster]
        if (current != null) current.count += 1
        else groups[muster] = MusterChoice(muster, cardDef.name, 1)
    }
    return groups.values.toList()
}

fun leaderAvailable(state: GameState, side: Side): Boolean {
    if (state.phase != Phase.Play || state.turn != side || state.pending != null || state.of(side).passed) return false
    if (state.of(side).leaderUsed) return false
    val leader = leaderById(state.of(side).leaderId)
    return when (leader.kind) {
        LeaderKind.Mulligan -> false
        LeaderKind.Clear -> state.weather.field || state.weather.siege
        LeaderKind.Horn -> ROWS.any { !state.rows.of(side).row(it).horn }
        LeaderKind.Spy -> state.of(side).deck.any { defOf(it.defId).spy }
        LeaderKind.Edict -> reviveOptions(state, other(side)).isNotEmpty()
        LeaderKind.Weather -> weatherChoices(state, side).isNotEmpty()
        LeaderKind.Muster -> musterChoices(state, side).isNotEmpty()
        LeaderKind.Revive -> reviveOptions(state, side).isNotEmpty()
    }
}

private fun place(state: GameState, side: Side, row: RowId, card: CardRef): GameState {
    val current = state.rows.of(side).row(row)
    return updateRow(state, side, row, current.copy(cards = current.cards + card))
}

private fun removeFromRow(state: GameState, side: Side, row: RowId, instanceId: String): GameState {
    val current = state.rows.of(side).row(row)
    return updateRow(state, side, row, current.copy(cards = current.cards.filter { it.instanceId != instanceId }))
}

private fun strip(card: CardRef) = CardRef(card.instanceId, card.defId, card.owner)

private fun toDiscard(state: GameState, owner: Side, card: CardRef): GameState {
    val side = state.of(owner)
    return state.with(owner, side.copy(discard = side.discard + strip(card)))
}

private fun draw(state: GameState, side: Side, count: Int): GameState {
    val who = state.of(side)
    val take = minOf(count, who.deck.size)
    if (take == 0) return state
    return state.with(
        side,
        who.copy(deck = who.deck.drop(take), hand = who.hand + who.deck.take(take)),
    )
}

private fun setHorn(state: GameState, side: Side, row: RowId): GameState {
    val current = state.rows.of(side).row(row)
    return updateRow(state, side, row, current.copy(horn = true))
}

private fun applyWeather(state: GameState, weather: WeatherKind): GameState {
    if (weather == WeatherKind.Clear) return state.copy(weather = Weather())
    return if (weather == WeatherKind.Field) state.copy(weather = state.weather.copy(field = true))
    else state.copy(weather = state.weather.copy(siege = true))
}

private fun pullMuster(state: GameState, owner: Side, musterId: String, agileRow: RowId?): GameState {
    val pulled = state.of(owner).deck.filter { defOf(it.defId).muster == musterId }
    if (pulled.isEmpty()) return state
    var next = state.with(owner, state.of(owner).copy(deck = state.of(owner).deck.filter { defOf(it.defId).muster != musterId }))
    for (card in pulled) {
        val cardDef = defOf(card.defId)
        val row = if (cardDef.agile && agileRow != null) agileRow else cardDef.row
        if (row != RowId.Field && row != RowId.Siege) continue
        val destination = if (cardDef.spy) other(owner) else owner
        next = place(next, destination, row, card)
        if (cardDef.spy) next = draw(next, owner, 2)
    }
    return next
}

private fun applyScorch(state: GameState): Pair<GameState, List<String>> {
    data class Hit(val side: Side, val row: RowId, val card: CardRef, val power: Int)
    val found = mutableListOf<Hit>()
    for (side in listOf(Side.Player, Side.Opponent)) {
        for (row in ROWS) {
            for (card in state.rows.of(side).row(row).cards) {
                val cardDef = defOf(card.defId)
                if (cardDef.hero || !isUnit(cardDef)) continue
                found += Hit(side, row, card, cardPower(state, side, row, card))
            }
        }
    }
    val max = found.maxOfOrNull { it.power } ?: 0
    if (max <= 0) return state to emptyList()
    val victims = found.filter { it.power == max }
    var next = state
    for (victim in victims) {
        next = removeFromRow(next, victim.side, victim.row, victim.card.instanceId)
        next = toDiscard(next, victim.card.owner, victim.card)
    }
    return next to victims.map { defOf(it.card.defId).name }
}

private fun finish(state: GameState, actor: Side): GameState {
    if (state.phase != Phase.Play) return state
    val foe = other(actor)
    if (state.of(foe).passed) return autoPass(state, actor)
    return autoPass(state.copy(turn = foe), foe)
}

private fun autoPass(state: GameState, side: Side): GameState {
    if (state.phase != Phase.Play || state.pending != null || state.turn != side || state.of(side).passed) return state
    if (state.of(side).hand.isNotEmpty() || leaderAvailable(state, side)) return state
    return pass(state, side)
}

private fun pass(state: GameState, side: Side): GameState {
    if (state.phase != Phase.Play || state.pending != null || state.turn != side || state.of(side).passed) return state
    var next = state.with(side, state.of(side).copy(passed = true))
    next = log(next, if (side == Side.Player) "Вы пасуете." else "${label(next, side)} пасует.")
    if (next.of(other(side)).passed) return endRound(next)
    return autoPass(next.copy(turn = other(side)), other(side))
}

private fun forestStarter(state: GameState, forestSide: Side): Side {
    val foe = other(forestSide)
    return if (state.of(forestSide).lives >= state.of(foe).lives) foe else forestSide
}

private fun endRound(state: GameState): GameState {
    val playerScore = sidePower(state, Side.Player)
    val opponentScore = sidePower(state, Side.Opponent)
    val winner = when {
        playerScore > opponentScore -> RoundWinner.Player
        opponentScore > playerScore -> RoundWinner.Opponent
        state.player.faction == FactionId.Crown && state.opponent.faction != FactionId.Crown -> RoundWinner.Player
        state.opponent.faction == FactionId.Crown && state.player.faction != FactionId.Crown -> RoundWinner.Opponent
        else -> RoundWinner.Tie
    }
    var next = state.copy(
        pending = null,
        player = state.player.copy(
            lives = state.player.lives - if (winner == RoundWinner.Opponent || winner == RoundWinner.Tie) 1 else 0,
            passed = false,
        ),
        opponent = state.opponent.copy(
            lives = state.opponent.lives - if (winner == RoundWinner.Player || winner == RoundWinner.Tie) 1 else 0,
            passed = false,
        ),
        recap = state.recap + RoundRecap(state.round, playerScore, opponentScore, winner),
    )
    next = when (winner) {
        RoundWinner.Tie -> log(next, "Ничья, $playerScore:$opponentScore. Гаснет по знамени.")
        RoundWinner.Player -> log(next, "Раунд ваш, $playerScore:$opponentScore.")
        RoundWinner.Opponent -> log(next, "Раунд за соперником, $playerScore:$opponentScore.")
    }
    if (winner != RoundWinner.Tie) {
        val winnerSide = if (winner == RoundWinner.Player) Side.Player else Side.Opponent
        if (next.of(winnerSide).faction == FactionId.North && next.of(other(winnerSide)).lives > 0) {
            val before = next.of(winnerSide).deck.size
            next = draw(next, winnerSide, 1)
            if (next.of(winnerSide).deck.size < before) {
                next = log(
                    next,
                    if (winnerSide == Side.Player) "За победу дозор берёт карту." else "Чужой дозор берёт карту за победу.",
                )
            }
        }
    }
    val dead = next.player.lives <= 0 || next.opponent.lives <= 0
    if (dead) {
        val matchWinner = when {
            next.player.lives <= 0 && next.opponent.lives <= 0 -> RoundWinner.Tie
            next.player.lives <= 0 -> RoundWinner.Opponent
            else -> RoundWinner.Player
        }
        return next.copy(phase = Phase.MatchEnd, matchWinner = matchWinner, stayed = null)
    }
    val stayedPick = pickStay(next)
    return stayedPick.first.copy(phase = Phase.RoundEnd, stayed = stayedPick.second, matchWinner = null)
}

private fun pickStay(state: GameState): Pair<GameState, Stayed?> {
    val pool = mutableListOf<Stayed>()
    for (side in listOf(Side.Player, Side.Opponent)) {
        if (state.of(side).faction != FactionId.Pack) continue
        for (row in ROWS) {
            for (card in state.rows.of(side).row(row).cards) {
                if (card.owner == side && isReviveable(defOf(card.defId))) pool += Stayed(side, row, card)
            }
        }
    }
    if (pool.isEmpty()) return state to null
    val rolled = roll(state)
    return rolled.first to pool[floor(rolled.second * pool.size).toInt()]
}

private fun sweep(state: GameState): GameState {
    val keep = state.stayed
    var next = state
    val rows = emptyRows()
    var built = rows
    for (side in listOf(Side.Player, Side.Opponent)) {
        for (row in ROWS) {
            for (card in state.rows.of(side).row(row).cards) {
                val stays = keep != null && card.instanceId == keep.card.instanceId && keep.side == side && keep.row == row
                if (stays) {
                    val current = built.of(side).row(row)
                    built = built.with(side, built.of(side).with(row, current.copy(cards = current.cards + card.copy(linger = true))))
                } else {
                    next = toDiscard(next, card.owner, card)
                }
            }
        }
    }
    return next.copy(rows = built, weather = Weather(), stayed = null)
}

private fun continueMatch(state: GameState): GameState {
    if (state.phase != Phase.RoundEnd) return state
    var next = sweep(state)
    next = next.copy(round = state.round + 1, phase = Phase.Play, pending = null, lastPlay = null)
    if (state.stayed != null) next = log(next, "${defOf(state.stayed.card.defId).name} остаётся на поле.")
    if (next.player.faction == FactionId.Forest) return next.copy(phase = Phase.ChooseStarter, turn = Side.Player)
    val last = state.recap.lastOrNull()
    var starter = if (last?.winner == RoundWinner.Opponent) Side.Opponent else Side.Player
    if (next.opponent.faction == FactionId.Forest) starter = forestStarter(next, Side.Opponent)
    return autoPass(next.copy(turn = starter), starter)
}

private fun commit(state: GameState, actor: Side, card: CardRef, row: RowId?): GameState {
    val cardDef = defOf(card.defId)
    var next = state.copy(pending = null, lastPlay = LastPlay(actor, card.defId))
    val who = label(next, actor)
    if (cardDef.weather != null) {
        next = applyWeather(next, cardDef.weather)
        next = toDiscard(next, actor, card)
        val line = if (cardDef.weather == WeatherKind.Clear) "Вёдро снимает погоду."
        else "${cardDef.name} ложится на ${ROW_NAME.getValue(if (cardDef.weather == WeatherKind.Field) RowId.Field else RowId.Siege)}."
        return finish(log(next, line), actor)
    }
    if (cardDef.scorch) {
        next = toDiscard(next, actor, card)
        val burned = applyScorch(next)
        next = burned.first
        val line = if (burned.second.isNotEmpty()) "Кара забирает: ${burned.second.joinToString(", ")}." else "Кара не находит цели."
        return finish(log(next, line), actor)
    }
    if (cardDef.horn) {
        if (row == null) return state
        next = setHorn(next, actor, row)
        next = toDiscard(next, actor, card)
        return finish(log(next, "$who: рог на ряд «${ROW_NAME.getValue(row)}»."), actor)
    }
    if (cardDef.decoy || (cardDef.row == RowId.Special && row == null && !cardDef.scorch)) return state
    val destination = if (cardDef.spy) other(actor) else actor
    val destRow = if (cardDef.agile) row else cardDef.row
    if (destRow != RowId.Field && destRow != RowId.Siege) return state
    next = place(next, destination, destRow, card)
    next = log(next, if (actor == Side.Player) "Вы кладёте «${cardDef.name}»." else "$who кладёт «${cardDef.name}».")
    if (cardDef.muster != null) {
        val arriving = next.of(actor).deck.count { defOf(it.defId).muster == cardDef.muster }
        next = pullMuster(next, actor, cardDef.muster, if (cardDef.agile) destRow else null)
        if (arriving > 0) next = log(next, "Из колоды выходит ещё $arriving.")
    }
    if (cardDef.spy) next = draw(next, actor, 2)
    if (cardDef.medic && reviveOptions(next, actor).isNotEmpty()) return next.copy(pending = Pending.Medic)
    return finish(next, actor)
}

private fun play(state: GameState, actor: Side, instanceId: String): GameState {
    val card = state.of(actor).hand.find { it.instanceId == instanceId } ?: return state
    val cardDef = defOf(card.defId)
    if (cardDef.decoy && decoyTargets(state, actor).isEmpty()) return state
    val next = state.with(actor, state.of(actor).copy(hand = state.of(actor).hand.filter { it.instanceId != instanceId }))
    if (cardDef.horn) return next.copy(pending = Pending.Horn(card))
    if (cardDef.decoy) return next.copy(pending = Pending.Decoy(card))
    if (cardDef.row == RowId.Special) return commit(next, actor, card, null)
    return commit(next, actor, card, cardDef.row)
}

private fun resolveDecoy(state: GameState, actor: Side, instanceId: String): GameState {
    val pending = state.pending as? Pending.Decoy ?: return state
    val located = findOnSide(state, actor, instanceId) ?: return state
    if (located.second.owner != actor || !isReviveable(defOf(located.second.defId))) return state
    var next = removeFromRow(state, actor, located.first, instanceId)
    val hand = next.of(actor).hand + strip(located.second)
    next = next.copy(pending = null).with(actor, next.of(actor).copy(hand = hand))
    next = place(next, actor, located.first, pending.card)
    next = log(next, "${label(next, actor)} прячет «${defOf(located.second.defId).name}» под плащ.")
    return finish(next, actor)
}

private fun resolveFromDiscard(state: GameState, actor: Side, instanceId: String, leader: Boolean): GameState {
    val card = state.of(actor).discard.find { it.instanceId == instanceId } ?: return state
    if (!isReviveable(defOf(card.defId))) return state
    val cardDef = defOf(card.defId)
    val who = state.of(actor)
    val next = state.copy(pending = null).with(
        actor,
        who.copy(
            leaderUsed = if (leader) true else who.leaderUsed,
            discard = who.discard.filter { it.instanceId != instanceId },
        ),
    )
    val row = cardDef.row
    if (row != RowId.Field && row != RowId.Siege) return state
    return commit(next, actor, card, row)
}

private fun resolveEdict(state: GameState, actor: Side, instanceId: String): GameState {
    val foe = other(actor)
    val card = state.of(foe).discard.find { it.instanceId == instanceId } ?: return state
    if (!isReviveable(defOf(card.defId))) return state
    val taken = strip(card).copy(owner = actor)
    var next = state.copy(pending = null)
        .with(foe, state.of(foe).copy(discard = state.of(foe).discard.filter { it.instanceId != instanceId }))
    val who = next.of(actor)
    next = next.with(actor, who.copy(leaderUsed = true, hand = who.hand + taken))
    next = log(next, "${label(next, actor)} забирает из чужого сброса «${defOf(card.defId).name}».")
    return finish(next, actor)
}

private fun findOnSide(state: GameState, side: Side, instanceId: String): Pair<RowId, CardRef>? {
    for (row in ROWS) {
        val card = state.rows.of(side).row(row).cards.find { it.instanceId == instanceId }
        if (card != null) return row to card
    }
    return null
}

private fun pickRow(state: GameState, actor: Side, row: RowId): GameState {
    val pending = state.pending ?: return state
    if (pending is Pending.Agile && row == RowId.Field) return commit(state, actor, pending.card, row)
    if (pending is Pending.Horn && row in ROWS) return commit(state, actor, pending.card, row)
    if (pending is Pending.LeaderHorn && row in ROWS && !state.rows.of(actor).row(row).horn) {
        var next = setHorn(state, actor, row)
        next = next.copy(pending = null).with(actor, next.of(actor).copy(leaderUsed = true))
        return finish(log(next, "${label(next, actor)} поднимает рог: ${ROW_NAME.getValue(row)}."), actor)
    }
    return state
}

private fun startLeader(state: GameState, actor: Side): GameState {
    if (!leaderAvailable(state, actor)) return state
    val leader = leaderById(state.of(actor).leaderId)
    if (leader.kind == LeaderKind.Clear) {
        val next = state.copy(weather = Weather()).with(actor, state.of(actor).copy(leaderUsed = true))
        return finish(log(next, "${label(next, actor)} снимает погоду."), actor)
    }
    if (leader.kind == LeaderKind.Spy) {
        val card = state.of(actor).deck.find { defOf(it.defId).spy } ?: return state
        val who = state.of(actor)
        val next = state.with(
            actor,
            who.copy(leaderUsed = true, deck = who.deck.filter { it.instanceId != card.instanceId }),
        )
        val row = defOf(card.defId).row
        if (row != RowId.Field && row != RowId.Siege) return state
        return commit(next, actor, card, row)
    }
    val pending: Pending? = when (leader.kind) {
        LeaderKind.Horn -> Pending.LeaderHorn
        LeaderKind.Weather -> Pending.LeaderWeather
        LeaderKind.Muster -> Pending.LeaderMuster
        LeaderKind.Edict -> Pending.LeaderEdict
        LeaderKind.Revive -> Pending.LeaderRevive
        else -> null
    }
    return if (pending != null) state.copy(pending = pending) else state
}

private fun cancel(state: GameState, actor: Side): GameState {
    val pending = state.pending ?: return state
    if (pending is Pending.Medic) return finish(state.copy(pending = null), actor)
    if (pending is Pending.Agile && pending.origin == Origin.Discard) {
        val who = state.of(actor)
        val next = state.copy(pending = null).with(actor, who.copy(discard = who.discard + strip(pending.card)))
        return finish(next, actor)
    }
    if (pending is Pending.Agile || pending is Pending.Horn || pending is Pending.Decoy) {
        val card = when (pending) {
            is Pending.Agile -> pending.card
            is Pending.Horn -> pending.card
            is Pending.Decoy -> pending.card
            else -> return state
        }
        val who = state.of(actor)
        return state.copy(pending = null).with(actor, who.copy(hand = who.hand + strip(card)))
    }
    return state.copy(pending = null)
}

private fun replaceCards(state: GameState, side: Side, ids: List<String>): GameState {
    if (ids.isEmpty()) return state
    val who = state.of(side)
    val moving = who.hand.filter { it.instanceId in ids }
    if (moving.isEmpty()) return state
    val stay = who.hand.filter { it.instanceId !in ids }
    val take = minOf(moving.size, who.deck.size)
    val drawn = who.deck.take(take)
    val rest = who.deck.drop(take) + moving
    val shuffled = shuffle(state, rest)
    return shuffled.first.with(side, who.copy(hand = stay + drawn, deck = shuffled.second))
}

private fun aiMulligan(state: GameState): GameState {
    val limit = mulliganLimit(state.opponent.leaderId)
    val ids = state.opponent.hand
        .sortedBy { keepScore(defOf(it.defId)) }
        .filter { keepScore(defOf(it.defId)) < 36 }
        .take(limit)
        .map { it.instanceId }
    return replaceCards(state, Side.Opponent, ids)
}

private fun confirmMulligan(state: GameState): GameState {
    var next = replaceCards(state, Side.Player, state.mulligan)
    next = next.copy(mulligan = emptyList())
    next = aiMulligan(next)
    next = log(next, "Карты розданы.")
    if (next.player.faction == FactionId.Forest) return next.copy(phase = Phase.ChooseStarter, turn = Side.Player)
    val starter = if (next.opponent.faction == FactionId.Forest) forestStarter(next, Side.Opponent) else next.opening
    return autoPass(next.copy(phase = Phase.Play, turn = starter), starter)
}

private fun toggleMulligan(state: GameState, instanceId: String): GameState {
    if (state.player.hand.none { it.instanceId == instanceId }) return state
    if (instanceId in state.mulligan) return state.copy(mulligan = state.mulligan.filter { it != instanceId })
    if (state.mulligan.size >= mulliganLimit(state.player.leaderId)) return state
    return state.copy(mulligan = state.mulligan + instanceId)
}

private fun buildDeck(state: GameState, side: Side): GameState {
    var next = state
    val cards = mutableListOf<CardRef>()
    for (id in DECKS.getValue(state.of(side).faction)) {
        val minted = mint(next, id, side)
        next = minted.first
        cards += minted.second
    }
    val shuffled = shuffle(next, cards)
    return shuffled.first.with(
        side,
        shuffled.first.of(side).copy(
            hand = sortHand(shuffled.second.take(10)),
            deck = shuffled.second.drop(10),
            discard = emptyList(),
        ),
    )
}

fun createMatch(faction: FactionId, leaderId: String, seed: Long): GameState {
    val ownLeaders = leadersOf(faction)
    val leader = if (ownLeaders.any { it.id == leaderId }) leaderId else ownLeaders.first().id
    var state = baseState(seed.toUInt().toLong())
    val foeRoll = roll(state)
    state = foeRoll.first
    val pool = FACTION_IDS.filter { it != faction }
    val foeFaction = pool[floor(foeRoll.second * pool.size).toInt()]
    val foeLeaders = leadersOf(foeFaction)
    val leaderRoll = roll(state)
    state = leaderRoll.first
    val foeLeader = foeLeaders[floor(leaderRoll.second * foeLeaders.size).toInt()].id
    val coin = roll(state)
    state = coin.first
    state = state.copy(
        phase = Phase.Mulligan,
        opening = if (coin.second < 0.5) Side.Player else Side.Opponent,
        player = blankSide(faction, leader),
        opponent = blankSide(foeFaction, foeLeader),
        rows = emptyRows(),
        log = emptyList(),
    )
    state = buildDeck(state, Side.Player)
    state = buildDeck(state, Side.Opponent)
    state = log(state, "${FACTIONS.getValue(faction).name} против ${FACTIONS.getValue(foeFaction).name}.")
    return state.copy(seq = 1)
}

private fun dispatch(state: GameState, actor: Side, action: Action): GameState {
    if (action is Action.Resign) {
        if (actor != Side.Player || state.phase == Phase.MatchEnd) return state
        return log(state.copy(phase = Phase.MatchEnd, matchWinner = RoundWinner.Opponent, pending = null), "Вы сворачиваете знамя.")
    }
    if (action is Action.ToggleMulligan) {
        if (actor != Side.Player || state.phase != Phase.Mulligan) return state
        return toggleMulligan(state, action.instanceId)
    }
    if (action is Action.ConfirmMulligan) {
        if (actor != Side.Player || state.phase != Phase.Mulligan) return state
        return confirmMulligan(state)
    }
    if (action is Action.ChooseStarter) {
        if (actor != Side.Player || state.phase != Phase.ChooseStarter || state.player.faction != FactionId.Forest) return state
        val next = log(
            state.copy(phase = Phase.Play, turn = action.starter),
            if (action.starter == Side.Player) "Вы ходите первым." else "Первым ходит соперник.",
        )
        return autoPass(next, action.starter)
    }
    if (action is Action.Continue) {
        if (actor != Side.Player) return state
        return continueMatch(state)
    }
    if (state.phase != Phase.Play || state.turn != actor || state.of(actor).passed) return state
    return when (action) {
        Action.Pass -> if (state.pending != null) state else pass(state, actor)
        Action.Cancel, Action.Skip -> cancel(state, actor)
        is Action.Play -> if (state.pending != null) state else play(state, actor, action.instanceId)
        Action.Leader -> if (state.pending != null) state else startLeader(state, actor)
        is Action.PickRow -> pickRow(state, actor, action.row)
        is Action.PickCard -> when (state.pending) {
            is Pending.Decoy -> resolveDecoy(state, actor, action.instanceId)
            is Pending.Medic -> resolveFromDiscard(state, actor, action.instanceId, false)
            is Pending.LeaderRevive -> resolveFromDiscard(state, actor, action.instanceId, true)
            is Pending.LeaderEdict -> resolveEdict(state, actor, action.instanceId)
            else -> state
        }
        is Action.PickWeather -> {
            if (state.pending !is Pending.LeaderWeather) state
            else {
                val card = state.of(actor).deck.find { it.defId == action.defId && defOf(it.defId).weather != null }
                if (card == null) state
                else {
                    val who = state.of(actor)
                    val next = state.copy(pending = null).with(
                        actor,
                        who.copy(leaderUsed = true, deck = who.deck.filter { it.instanceId != card.instanceId }),
                    )
                    commit(next, actor, card, null)
                }
            }
        }
        is Action.PickMuster -> {
            if (state.pending !is Pending.LeaderMuster) state
            else {
                val count = state.of(actor).deck.count { defOf(it.defId).muster == action.musterId }
                if (count == 0) state
                else {
                    var next = state.copy(pending = null).with(actor, state.of(actor).copy(leaderUsed = true))
                    next = pullMuster(next, actor, action.musterId, null)
                    finish(log(next, "${label(next, actor)} зовёт стаю: $count."), actor)
                }
            }
        }
        else -> state
    }
}

fun applyAction(state: GameState, actor: Side, action: Action): GameState {
    val next = dispatch(state, actor, action)
    if (next === state) return state
    return next.copy(seq = state.seq + 1)
}
