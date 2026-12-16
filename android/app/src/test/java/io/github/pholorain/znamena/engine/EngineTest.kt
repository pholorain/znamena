package io.github.pholorain.znamena.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

class EngineTest {
    @Test
    fun decksAreFullAndEveryCardExists() {
        for (faction in FACTION_IDS) {
            assertEquals(25, DECKS.getValue(faction).size)
            for (id in DECKS.getValue(faction)) defOf(id)
        }
    }

    @Test
    fun bondWeatherAndHornStackAndHeroesIgnoreThem() {
        var state = fresh()
        state = give(state, Side.Player, Zone.Field, "north-pike")
        state = give(state, Side.Player, Zone.Field, "north-pike")
        val pike = state.rows.player.field.cards.first()
        assertEquals(8, cardPower(state, Side.Player, RowId.Field, pike))
        state = state.copy(weather = state.weather.copy(field = true))
        assertEquals(1, cardPower(state, Side.Player, RowId.Field, pike))
        state = state.copy(rows = state.rows.copy(player = state.rows.player.copy(field = state.rows.player.field.copy(horn = true))))
        assertEquals(2, cardPower(state, Side.Player, RowId.Field, pike))
        state = give(state, Side.Player, Zone.Field, "north-marshal")
        val hero = state.rows.player.field.cards.first { it.defId == "north-marshal" }
        assertEquals(10, cardPower(state, Side.Player, RowId.Field, hero))
    }

    @Test
    fun scorchBurnsEveryTiedNonHeroAndLeavesHeroes() {
        var state = fresh()
        state = give(state, Side.Player, Zone.Field, "north-marshal")
        state = give(state, Side.Opponent, Zone.Field, "pack-berserk")
        state = give(state, Side.Opponent, Zone.Field, "pack-berserk")
        state = give(state, Side.Player, Zone.Hand, "scorch")
        val id = state.player.hand.first().instanceId
        state = applyAction(state, Side.Player, Action.Play(id))
        assertEquals(1, state.rows.player.field.cards.size)
        assertEquals(0, state.rows.opponent.field.cards.size)
        assertEquals(2, state.opponent.discard.count { it.defId == "pack-berserk" })
    }

    @Test
    fun spyScoresForTheOpponentAndDrawsTwo() {
        var state = fresh()
        state = give(state, Side.Player, Zone.Hand, "crown-silk")
        state = give(state, Side.Player, Zone.Deck, "north-pike")
        state = give(state, Side.Player, Zone.Deck, "north-cross")
        state = give(state, Side.Player, Zone.Deck, "frost")
        val id = state.player.hand.first().instanceId
        state = applyAction(state, Side.Player, Action.Play(id))
        assertEquals("crown-silk", state.rows.opponent.field.cards.firstOrNull()?.defId)
        assertEquals(2, state.player.hand.size)
        assertEquals(1, state.player.deck.size)
        assertEquals(9, sidePower(state, Side.Opponent))
        assertEquals(0, sidePower(state, Side.Player))
    }

    @Test
    fun musterPullsTheRestOfThePackOntoTheChosenRow() {
        var state = fresh(1, FactionId.Forest, FactionId.Pack)
        state = give(state, Side.Player, Zone.Hand, "forest-archer")
        state = give(state, Side.Player, Zone.Deck, "forest-archer")
        state = give(state, Side.Player, Zone.Deck, "forest-archer")
        state = give(state, Side.Player, Zone.Deck, "frost")
        val id = state.player.hand.first().instanceId
        state = applyAction(state, Side.Player, Action.Play(id))
        assertNull(state.pending)
        assertEquals(3, state.rows.player.field.cards.size)
        assertEquals(1, state.player.deck.size)
        assertEquals(9, sidePower(state, Side.Player))
    }

    @Test
    fun decoyReturnsYourOwnUnit() {
        var state = fresh()
        state = give(state, Side.Player, Zone.Field, "north-captain")
        state = give(state, Side.Player, Zone.Hand, "decoy")
        val target = state.rows.player.field.cards.first().instanceId
        val id = state.player.hand.first().instanceId
        state = applyAction(state, Side.Player, Action.Play(id))
        state = applyAction(state, Side.Player, Action.PickCard(target))
        assertEquals("north-captain", state.player.hand.firstOrNull()?.defId)
        assertEquals("decoy", state.rows.player.field.cards.firstOrNull()?.defId)
        assertEquals(0, sidePower(state, Side.Player))
    }

    @Test
    fun hornDoublesARow() {
        var state = fresh()
        state = give(state, Side.Player, Zone.Field, "north-sapper")
        state = give(state, Side.Player, Zone.Hand, "horn")
        val id = state.player.hand.first().instanceId
        state = applyAction(state, Side.Player, Action.Play(id))
        state = applyAction(state, Side.Player, Action.PickRow(RowId.Field))
        assertTrue(state.rows.player.field.horn)
        assertEquals(10, sidePower(state, Side.Player))
    }

    @Test
    fun aTieCostsBothBannersUnlessTheBlackCrownIsSeated() {
        val tied = applyAction(fresh(1, FactionId.North, FactionId.Pack), Side.Player, Action.Pass)
        assertEquals(Phase.RoundEnd, tied.phase)
        assertEquals(RoundWinner.Tie, tied.recap.firstOrNull()?.winner)
        assertEquals(1, tied.player.lives)
        assertEquals(1, tied.opponent.lives)

        val crowned = applyAction(fresh(1, FactionId.North, FactionId.Crown), Side.Player, Action.Pass)
        assertEquals(RoundWinner.Opponent, crowned.recap.firstOrNull()?.winner)
        assertEquals(1, crowned.player.lives)
        assertEquals(2, crowned.opponent.lives)
    }

    @Test
    fun theWatchDrawsAfterAWonRoundAndThePackKeepsABody() {
        var state = fresh(1, FactionId.North, FactionId.Pack)
        state = give(state, Side.Player, Zone.Field, "north-marshal")
        state = give(state, Side.Player, Zone.Deck, "north-pike")
        state = applyAction(state, Side.Player, Action.Pass)
        assertEquals(Phase.RoundEnd, state.phase)
        assertEquals("north-pike", state.player.hand.firstOrNull()?.defId)
        assertEquals(1, state.opponent.lives)

        var pack = fresh(2, FactionId.Pack, FactionId.North)
        pack = give(pack, Side.Player, Zone.Field, "pack-alpha")
        pack = applyAction(pack, Side.Player, Action.Pass)
        assertEquals("pack-alpha", pack.stayed?.card?.defId)
        pack = applyAction(pack, Side.Player, Action.Continue)
        assertEquals(2, pack.round)
        assertEquals("pack-alpha", pack.rows.player.field.cards.firstOrNull()?.defId)
        assertEquals(true, pack.rows.player.field.cards.firstOrNull()?.linger)
        assertFalse(pack.weather.field)
    }

    @Test
    fun forestPathCanSwapFourCardsAndNotFive() {
        var state = createMatch(FactionId.Forest, "forest-path", 1)
        assertEquals(Phase.Mulligan, state.phase)
        assertEquals(10, state.player.hand.size)
        for (card in state.player.hand.take(5)) {
            state = applyAction(state, Side.Player, Action.ToggleMulligan(card.instanceId))
        }
        assertEquals(4, state.mulligan.size)
    }

    @Test
    fun aPlayerCannotActOnTheOpponentsTurn() {
        var state = fresh()
        state = give(state, Side.Player, Zone.Hand, "north-pike")
        state = state.copy(turn = Side.Opponent)
        val next = applyAction(state, Side.Player, Action.Play(state.player.hand.first().instanceId))
        assertSame(state, next)
    }

    @Test
    fun theOpponentPassesASafeLeadAndClosesARoundItIsAlreadyWinning() {
        var ahead = fresh()
        ahead = give(ahead, Side.Opponent, Zone.Siege, "pack-giant")
        ahead = give(ahead, Side.Opponent, Zone.Hand, "pack-berserk")
        ahead = ahead.copy(turn = Side.Opponent)
        ahead = takeAiTurn(ahead)
        assertEquals(Phase.RoundEnd, ahead.phase)
        assertEquals(RoundWinner.Opponent, ahead.recap.lastOrNull()?.winner)
        assertTrue(ahead.opponent.hand.any { it.defId == "pack-berserk" })

        var closing = fresh()
        closing = give(closing, Side.Opponent, Zone.Field, "pack-alpha")
        closing = closing.copy(turn = Side.Opponent, player = closing.player.copy(passed = true))
        closing = takeAiTurn(closing)
        assertEquals(Phase.RoundEnd, closing.phase)
        assertEquals(RoundWinner.Opponent, closing.recap.lastOrNull()?.winner)
    }

    @Test
    fun theOpponentSpendsACloserNotACardThatStillLoses() {
        var state = fresh()
        state = give(state, Side.Player, Zone.Field, "north-captain")
        state = give(state, Side.Opponent, Zone.Hand, "pack-berserk")
        state = give(state, Side.Opponent, Zone.Hand, "pack-giant")
        state = state.copy(turn = Side.Opponent, player = state.player.copy(passed = true))
        state = takeAiTurn(state)
        assertTrue(state.rows.opponent.siege.cards.any { it.defId == "pack-giant" })
        assertFalse(state.rows.opponent.field.cards.any { it.defId == "pack-berserk" })
    }

    @Test
    fun fullMatchesBetweenEveryFactionFinish() {
        val leaders = mapOf(
            FactionId.North to "north-banner",
            FactionId.Crown to "crown-shadow",
            FactionId.Forest to "forest-fog",
            FactionId.Pack to "pack-howl",
        )
        for (faction in FACTION_IDS) {
            for (seed in listOf(3L, 11L, 21L)) {
                var state = createMatch(faction, leaders.getValue(faction), seed)
                var guard = 0
                while (state.phase != Phase.MatchEnd && guard < 250) {
                    guard += 1
                    val before = state.seq
                    val next = when {
                        state.phase == Phase.Mulligan -> applyAction(state, Side.Player, Action.ConfirmMulligan)
                        state.phase == Phase.ChooseStarter -> applyAction(state, Side.Player, Action.ChooseStarter(Side.Player))
                        state.phase == Phase.RoundEnd -> applyAction(state, Side.Player, Action.Continue)
                        state.turn == Side.Opponent -> takeAiTurn(state)
                        else -> human(state)
                    }
                    state = if (next === state || (next.seq == before && next.phase == state.phase)) {
                        val passed = if (state.turn == Side.Player && state.phase == Phase.Play) {
                            applyAction(state, Side.Player, Action.Pass)
                        } else {
                            next
                        }
                        if (passed === state) fail("${faction.wire} seed $seed stalled in ${state.phase}")
                        passed
                    } else {
                        next
                    }
                }
                assertEquals("${faction.wire} seed $seed did not finish", Phase.MatchEnd, state.phase)
                assertTrue(state.player.lives == 0 || state.opponent.lives == 0)
                assertTrue(state.player.lives >= 0 && state.opponent.lives >= 0)
            }
        }
    }

    private fun human(state: GameState): GameState {
        val pending = state.pending
        if (pending is Pending.Agile || pending is Pending.Horn || pending is Pending.LeaderHorn) {
            return applyAction(state, Side.Player, Action.PickRow(RowId.Field))
        }
        if (pending is Pending.Decoy) {
            val target = decoyTargets(state, Side.Player).firstOrNull()
            return applyAction(state, Side.Player, if (target != null) Action.PickCard(target.second.instanceId) else Action.Cancel)
        }
        if (pending is Pending.Medic || pending is Pending.LeaderRevive) {
            val target = reviveOptions(state, Side.Player).firstOrNull()
            return applyAction(state, Side.Player, if (target != null) Action.PickCard(target.instanceId) else Action.Skip)
        }
        if (pending is Pending.LeaderEdict) {
            val target = reviveOptions(state, Side.Opponent).firstOrNull()
            return applyAction(state, Side.Player, if (target != null) Action.PickCard(target.instanceId) else Action.Cancel)
        }
        if (pending is Pending.LeaderWeather) {
            val card = weatherChoices(state, Side.Player).firstOrNull()
            return applyAction(state, Side.Player, if (card != null) Action.PickWeather(card.defId) else Action.Cancel)
        }
        if (pending is Pending.LeaderMuster) {
            val group = musterChoices(state, Side.Player).firstOrNull()
            return applyAction(state, Side.Player, if (group != null) Action.PickMuster(group.musterId) else Action.Cancel)
        }
        val card = state.player.hand.firstOrNull() ?: return applyAction(state, Side.Player, Action.Pass)
        val played = applyAction(state, Side.Player, Action.Play(card.instanceId))
        return if (played === state) applyAction(state, Side.Player, Action.Pass) else played
    }
}
