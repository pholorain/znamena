package io.github.pholorain.znamena.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import io.github.pholorain.znamena.engine.Action
import io.github.pholorain.znamena.engine.FactionId
import io.github.pholorain.znamena.engine.GameState
import io.github.pholorain.znamena.engine.Phase
import io.github.pholorain.znamena.engine.Side
import io.github.pholorain.znamena.engine.applyAction
import io.github.pholorain.znamena.engine.createMatch
import io.github.pholorain.znamena.engine.leadersOf
import io.github.pholorain.znamena.engine.takeAiTurn
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

@Composable
fun ZnamenaApp(onExit: () -> Unit) {
    var faction by remember { mutableStateOf(FactionId.North) }
    var leaderId by remember { mutableStateOf(leadersOf(FactionId.North).first().id) }
    var match by remember { mutableStateOf<GameState?>(null) }

    LaunchedEffect(match?.seq, match?.phase, match?.turn, match?.pending) {
        val current = match ?: return@LaunchedEffect
        if (current.phase != Phase.Play || current.turn != Side.Opponent || current.opponent.passed) return@LaunchedEffect
        delay(700)
        if (match?.seq != current.seq) return@LaunchedEffect
        val next = withContext(Dispatchers.Default) { takeAiTurn(current) }
        if (match?.seq == current.seq) match = next
    }

    Box(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing)) {
        val current = match
        if (current == null) {
            MenuScreen(
                faction = faction,
                leaderId = leaderId,
                onFaction = {
                    faction = it
                    leaderId = leadersOf(it).first().id
                },
                onLeader = { leaderId = it },
                onStart = {
                    match = createMatch(faction, leaderId, (System.nanoTime() and 0x7fffffff))
                },
                onExit = onExit,
            )
        } else {
            TableScreen(
                match = current,
                onAct = { action -> match = applyAction(current, Side.Player, action) },
                onMenu = { match = null },
                onRematch = { match = createMatch(current.player.faction, current.player.leaderId, System.nanoTime() and 0x7fffffff) },
            )
        }
    }
}
