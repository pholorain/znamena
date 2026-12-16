package io.github.pholorain.znamena.engine

private data class Idea(
    val value: Int,
    val swing: Int,
    val draws: Int,
    val spy: Boolean,
    val tactical: Boolean,
    val after: GameState,
    val apply: () -> GameState,
)

private fun lead(state: GameState): Int = sidePower(state, Side.Opponent) - sidePower(state, Side.Player)

private fun pendingAction(state: GameState): Action {
    val pending = state.pending ?: return Action.Pass
    if (pending is Pending.Agile) return Action.PickRow(RowId.Field)
    if (pending is Pending.Horn || pending is Pending.LeaderHorn) {
        var best = RowId.Field
        var bestPower = -1
        for (row in ROWS) {
            if (state.rows.of(Side.Opponent).row(row).horn) continue
            val power = rowPower(state, Side.Opponent, row)
            if (power >= bestPower) {
                best = row
                bestPower = power
            }
        }
        return Action.PickRow(best)
    }
    if (pending is Pending.Medic || pending is Pending.LeaderRevive) {
        val best = reviveOptions(state, Side.Opponent).maxByOrNull { defOf(it.defId).power }
        return if (best != null) Action.PickCard(best.instanceId) else Action.Skip
    }
    if (pending is Pending.LeaderEdict) {
        val best = reviveOptions(state, Side.Player).maxByOrNull { defOf(it.defId).power }
        return if (best != null) Action.PickCard(best.instanceId) else Action.Cancel
    }
    if (pending is Pending.LeaderWeather) {
        val card = weatherChoices(state, Side.Opponent).firstOrNull()
        return if (card != null) Action.PickWeather(card.defId) else Action.Cancel
    }
    if (pending is Pending.LeaderMuster) {
        val group = musterChoices(state, Side.Opponent).maxByOrNull { it.count }
        return if (group != null) Action.PickMuster(group.musterId) else Action.Cancel
    }
    return Action.Cancel
}

private fun playOut(state: GameState, action: Action, follow: Action? = null): GameState {
    var next = applyAction(state, Side.Opponent, action)
    if (next === state) return state
    if (follow != null && next.pending != null) {
        val stepped = applyAction(next, Side.Opponent, follow)
        if (stepped !== next) next = stepped
    }
    var guard = 0
    while (next.pending != null && next.turn == Side.Opponent && next.phase == Phase.Play && guard < 4) {
        val stepped = applyAction(next, Side.Opponent, pendingAction(next))
        if (stepped === next) break
        next = stepped
        guard += 1
    }
    return next
}

private fun assess(
    before: GameState,
    after: GameState,
    fromHand: Boolean,
    card: CardDef?,
    forceTactical: Boolean,
): IdeaParts {
    val delta = after.opponent.hand.size - before.opponent.hand.size
    val draws = maxOf(0, if (fromHand) delta + 1 else delta)
    val swing = lead(after) - lead(before)
    val spy = card?.spy == true
    val tactical = forceTactical || (card != null && (card.spy || card.weather != null || card.scorch || card.horn))
    val heroTax = if (card?.hero == true && before.opponent.lives > 1 && sidePower(before, Side.Opponent) + 6 >= sidePower(before, Side.Player)) 6 else 0
    val spyBonus = if (spy && before.round == 1) 6 else 0
    var value = swing + draws * 8 + spyBonus - heroTax - 2
    if (after.matchWinner == RoundWinner.Opponent) value = 5000
    if (after.matchWinner == RoundWinner.Player) value = -5000
    return IdeaParts(value, swing, draws, spy, tactical, after)
}

private data class IdeaParts(
    val value: Int,
    val swing: Int,
    val draws: Int,
    val spy: Boolean,
    val tactical: Boolean,
    val after: GameState,
)

private fun idea(
    before: GameState,
    after: GameState,
    fromHand: Boolean,
    card: CardDef?,
    tactical: Boolean = false,
    apply: () -> GameState,
): Idea? {
    if (after.seq == before.seq) return null
    val parts = assess(before, after, fromHand, card, tactical)
    return Idea(parts.value, parts.swing, parts.draws, parts.spy, parts.tactical, parts.after, apply)
}

private fun ideas(state: GameState): List<Idea> {
    val list = mutableListOf<Idea>()
    for (card in state.opponent.hand) {
        val cardDef = defOf(card.defId)
        if (cardDef.decoy) continue
        if (cardDef.horn) {
            for (row in ROWS) {
                val built = idea(
                    state,
                    playOut(state, Action.Play(card.instanceId), Action.PickRow(row)),
                    true,
                    cardDef,
                ) { playOut(state, Action.Play(card.instanceId), Action.PickRow(row)) }
                if (built != null) list += built
            }
            continue
        }
        val built = idea(state, playOut(state, Action.Play(card.instanceId)), true, cardDef) {
            playOut(state, Action.Play(card.instanceId))
        }
        if (built != null) list += built
    }
    if (!leaderAvailable(state, Side.Opponent)) return list
    val leader = leaderById(state.opponent.leaderId)
    if (leader.kind == LeaderKind.Clear || leader.kind == LeaderKind.Spy) {
        val card = if (leader.kind == LeaderKind.Spy) state.opponent.deck.find { defOf(it.defId).spy } else null
        val built = idea(
            state,
            playOut(state, Action.Leader),
            false,
            card?.let { defOf(it.defId) },
            tactical = true,
        ) { playOut(state, Action.Leader) }
        if (built != null) list += built
    }
    if (leader.kind == LeaderKind.Horn) {
        for (row in ROWS) {
            if (state.rows.of(Side.Opponent).row(row).horn) continue
            val built = idea(
                state,
                playOut(state, Action.Leader, Action.PickRow(row)),
                false,
                null,
                tactical = true,
            ) { playOut(state, Action.Leader, Action.PickRow(row)) }
            if (built != null) list += built
        }
    }
    if (leader.kind == LeaderKind.Weather) {
        for (card in weatherChoices(state, Side.Opponent)) {
            val built = idea(
                state,
                playOut(state, Action.Leader, Action.PickWeather(card.defId)),
                false,
                defOf(card.defId),
                tactical = true,
            ) { playOut(state, Action.Leader, Action.PickWeather(card.defId)) }
            if (built != null) list += built
        }
    }
    if (leader.kind == LeaderKind.Muster) {
        for (group in musterChoices(state, Side.Opponent)) {
            val built = idea(
                state,
                playOut(state, Action.Leader, Action.PickMuster(group.musterId)),
                false,
                null,
                tactical = true,
            ) { playOut(state, Action.Leader, Action.PickMuster(group.musterId)) }
            if (built != null) list += built
        }
    }
    if (leader.kind == LeaderKind.Edict || leader.kind == LeaderKind.Revive) {
        val options = reviveOptions(state, if (leader.kind == LeaderKind.Edict) Side.Player else Side.Opponent)
        val best = options.maxByOrNull { defOf(it.defId).power }
        if (best != null) {
            val built = idea(
                state,
                playOut(state, Action.Leader, Action.PickCard(best.instanceId)),
                false,
                null,
                tactical = true,
            ) { playOut(state, Action.Leader, Action.PickCard(best.instanceId)) }
            if (built != null) list += built
        }
    }
    return list
}

private fun wins(before: GameState, ideaMove: Idea): Boolean {
    val mine = sidePower(ideaMove.after, Side.Opponent)
    val theirs = sidePower(ideaMove.after, Side.Player)
    val winTie = before.opponent.faction == FactionId.Crown && before.player.faction != FactionId.Crown
    return mine > theirs || (mine == theirs && winTie)
}

private fun bestOf(list: List<Idea>): Idea? = list.maxByOrNull { it.value }

private fun choose(state: GameState, list: List<Idea>): Idea? {
    if (list.isEmpty()) return null
    val mine = sidePower(state, Side.Opponent)
    val theirs = sidePower(state, Side.Player)
    val gap = mine - theirs
    val winTie = state.opponent.faction == FactionId.Crown && state.player.faction != FactionId.Crown
    val ahead = gap > 0 || (gap == 0 && winTie)
    val safeTie = gap == 0 && !winTie && state.player.lives == 1 && state.opponent.lives > 1
    val bestSwing = list.maxOf { it.swing }
    val winning = list.filter { wins(state, it) && it.swing >= 0 }.sortedBy { it.swing }
    if (state.player.passed) {
        if (ahead || safeTie) return null
        if (winning.isNotEmpty()) return winning.first()
        if (state.opponent.lives > 1) {
            return list.filter { it.spy && it.draws > 0 }
                .sortedWith(compareByDescending<Idea> { it.draws }.thenByDescending { it.value })
                .firstOrNull()
        }
        val dump = list.maxByOrNull { it.swing }
        return if (dump != null && dump.swing > 0) dump else null
    }
    if (state.opponent.lives > 1 && theirs - mine > bestSwing + 3) {
        return list.filter { it.spy && it.draws > 0 && state.round == 1 }
            .maxByOrNull { it.value }
    }
    val bank = gap >= 6 || (gap > 0 && state.opponent.lives > 1)
    if (bank) {
        val safe = list.filter { it.tactical && it.value >= 4 && sidePower(it.after, Side.Opponent) >= sidePower(it.after, Side.Player) }
        return bestOf(safe)
    }
    val best = bestOf(list)
    if (best != null && best.value >= 0) return best
    if (state.opponent.lives == 1) {
        val urgent = list.maxByOrNull { it.swing }
        if (urgent != null && urgent.swing > 0) return urgent
    }
    return null
}

fun takeAiTurn(state: GameState): GameState {
    if (state.phase != Phase.Play || state.turn != Side.Opponent || state.opponent.passed) return state
    var next = state
    if (next.pending == null) {
        val choice = choose(next, ideas(next))
        next = if (choice != null) choice.apply() else applyAction(next, Side.Opponent, Action.Pass)
    }
    var guard = 0
    while (next.pending != null && next.turn == Side.Opponent && next.phase == Phase.Play && guard < 5) {
        val stepped = applyAction(next, Side.Opponent, pendingAction(next))
        if (stepped === next) break
        next = stepped
        guard += 1
    }
    return next
}
