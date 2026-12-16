package io.github.pholorain.znamena.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import io.github.pholorain.znamena.engine.Action
import io.github.pholorain.znamena.engine.FACTIONS
import io.github.pholorain.znamena.engine.FactionId
import io.github.pholorain.znamena.engine.GameState
import io.github.pholorain.znamena.engine.Pending
import io.github.pholorain.znamena.engine.Phase
import io.github.pholorain.znamena.engine.ROW_NAME
import io.github.pholorain.znamena.engine.RoundWinner
import io.github.pholorain.znamena.engine.RowId
import io.github.pholorain.znamena.engine.Side
import io.github.pholorain.znamena.engine.cardPower
import io.github.pholorain.znamena.engine.defOf
import io.github.pholorain.znamena.engine.describe
import io.github.pholorain.znamena.engine.isReviveable
import io.github.pholorain.znamena.engine.leaderAvailable
import io.github.pholorain.znamena.engine.leaderById
import io.github.pholorain.znamena.engine.musterChoices
import io.github.pholorain.znamena.engine.reviveOptions
import io.github.pholorain.znamena.engine.rowPower
import io.github.pholorain.znamena.engine.sidePower
import io.github.pholorain.znamena.engine.tags
import io.github.pholorain.znamena.engine.weatherChoices
import kotlinx.coroutines.delay

private val enemyRows = listOf(RowId.Siege, RowId.Field)
private val playerRows = listOf(RowId.Field, RowId.Siege)
private val PopEase = CubicBezierEasing(0.2f, 0.8f, 0.2f, 1f)

@Composable
fun TableScreen(
    match: GameState,
    onAct: (Action) -> Unit,
    onMenu: () -> Unit,
    onRematch: () -> Unit,
) {
    var inspect by remember { mutableStateOf<String?>(null) }
    var discardOpen by remember { mutableStateOf(false) }
    var rules by remember { mutableStateOf(false) }
    var foePass by remember { mutableStateOf<String?>(null) }
    val yourTurn = match.phase == Phase.Play && match.turn == Side.Player && match.pending == null
    LaunchedEffect(match.log.firstOrNull()) {
        val line = match.log.firstOrNull() ?: return@LaunchedEffect
        if (line.contains("пасует") && !line.startsWith("Вы")) {
            foePass = line.replace(Regex("\\s*пасует\\.?$"), "")
            delay(2400)
            foePass = null
        }
    }
    BackHandler {
        when {
            inspect != null -> inspect = null
            discardOpen -> discardOpen = false
            rules -> rules = false
            match.pending != null && match.turn == Side.Player -> onAct(if (match.pending is Pending.Medic) Action.Skip else Action.Cancel)
            match.phase == Phase.RoundEnd -> onAct(Action.Continue)
            else -> onMenu()
        }
    }
    val art = LocalArt.current
    val breathe by rememberInfiniteTransition(label = "think").animateFloat(
        initialValue = 0f,
        targetValue = -3f,
        animationSpec = infiniteRepeatable(tween(1500, easing = FastOutSlowInEasing), RepeatMode.Reverse),
        label = "breathe",
    )
    Box(Modifier.fillMaxSize().background(Ink)) {
        Image(art.bitmap("images/yard.jpg"), null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
        Box(
            Modifier.fillMaxSize().background(
                Brush.verticalGradient(listOf(Color(0x2E000000), Color(0x00000000), Color(0x00000000), Color(0x61000000))),
            ),
        )
        BoxWithConstraints(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.displayCutout)) {
            val short = maxHeight < 520.dp
            val boardW = if (short) 40.dp else 72.dp
            val handW = if (short) 54.dp else 92.dp
            Seat(
                name = SHORT_NAME.getValue(match.opponent.faction),
                title = leaderById(match.opponent.leaderId).name,
                color = FACTIONS.getValue(match.opponent.faction).color,
                lives = match.opponent.lives,
                score = sidePower(match, Side.Opponent),
                ahead = sidePower(match, Side.Opponent) > sidePower(match, Side.Player),
                hero = heroAsset(match.opponent.faction),
                mark = match.round.toString(),
                passed = match.phase == Phase.Play && match.opponent.passed,
                showTitle = !short,
                modifier = Modifier.align(Alignment.TopStart).padding(start = 8.dp, top = 6.dp),
            )
            Seat(
                name = SHORT_NAME.getValue(match.player.faction),
                title = leaderById(match.player.leaderId).name,
                color = FACTIONS.getValue(match.player.faction).color,
                lives = match.player.lives,
                score = sidePower(match, Side.Player),
                ahead = sidePower(match, Side.Player) > sidePower(match, Side.Opponent),
                hero = heroAsset(match.player.faction),
                mark = null,
                passed = match.phase == Phase.Play && match.player.passed,
                showTitle = !short,
                modifier = Modifier.align(Alignment.BottomStart).padding(start = 8.dp, bottom = 8.dp),
            )
            FoeFan(
                count = match.opponent.hand.size,
                thinking = match.turn == Side.Opponent && match.phase == Phase.Play,
                breathe = breathe,
                modifier = Modifier.align(Alignment.TopCenter).padding(top = if (short) 18.dp else 22.dp),
            )
            Row(
                Modifier.align(Alignment.TopEnd).padding(top = 8.dp, end = 10.dp).background(Color(0x9E080604), CircleShape).padding(horizontal = 12.dp, vertical = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                QuietButton(leaderById(match.player.leaderId).name, leaderAvailable(match, Side.Player)) { onAct(Action.Leader) }
                QuietButton("Сброс ${match.player.discard.size}/${match.opponent.discard.size}") { discardOpen = true }
                QuietButton("Как играть") { rules = true }
                if (match.phase != Phase.MatchEnd) QuietButton("Сдаться") { onAct(Action.Resign) }
            }
            PassButton(
                label = if (match.phase == Phase.Mulligan) "В бой" else "Пас",
                enabled = match.phase == Phase.Mulligan || yourTurn,
                modifier = Modifier.align(Alignment.CenterStart).padding(start = 14.dp).offset(y = (-6).dp),
                onClick = { onAct(if (match.phase == Phase.Mulligan) Action.ConfirmMulligan else Action.Pass) },
            )
            Row(
                Modifier
                    .align(Alignment.Center)
                    .padding(start = if (short) 78.dp else 120.dp, end = if (short) 18.dp else 36.dp, top = if (short) 46.dp else 64.dp, bottom = if (short) 86.dp else 150.dp)
                    .fillMaxSize()
                    .graphicsLayer {
                        rotationX = 34f
                        cameraDistance = 18f * density
                    },
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.weight(1f).fillMaxHeight(), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    enemyRows.forEach { row ->
                        BattleRow(match, Side.Opponent, row, boardW, upsideDown = true, onAct, { inspect = it }, Modifier.weight(1f))
                    }
                    playerRows.forEach { row ->
                        BattleRow(match, Side.Player, row, boardW, upsideDown = false, onAct, { inspect = it }, Modifier.weight(1f))
                    }
                }
                Column(Modifier.width(if (short) 28.dp else 52.dp).fillMaxHeight(), verticalArrangement = Arrangement.SpaceEvenly, horizontalAlignment = Alignment.CenterHorizontally) {
                    enemyRows.forEach { row -> YardScore(match, Side.Opponent, row, short) }
                    playerRows.forEach { row -> YardScore(match, Side.Player, row, short) }
                }
            }
            if (foePass != null) {
                PassFlash(foePass!!, Modifier.align(Alignment.TopCenter).padding(top = 72.dp))
            }
            ChoiceStrip(match, boardW, onAct, { inspect = it }, Modifier.align(Alignment.BottomCenter).padding(bottom = if (short) 78.dp else 148.dp, start = 120.dp, end = 80.dp))
            HandBay(
                match, handW, yourTurn, onAct, { inspect = it },
                Modifier.align(Alignment.BottomCenter).padding(start = if (short) 120.dp else 220.dp, end = if (short) 64.dp else 120.dp, bottom = 2.dp),
            )
            DeckPile(match.player.deck.size, Modifier.align(Alignment.BottomEnd).padding(end = 8.dp, bottom = 6.dp).graphicsLayer { rotationZ = -7f })
        }
        if (match.phase == Phase.ChooseStarter || match.phase == Phase.RoundEnd || match.phase == Phase.MatchEnd) {
            RoundOverlay(match, onAct, onRematch, onMenu)
        }
        if (discardOpen) DiscardSheet(match, onInspect = { inspect = it }, onClose = { discardOpen = false })
        if (rules) RulesSheet(onClose = { rules = false })
        if (inspect != null) CardLens(inspect!!, onClose = { inspect = null })
    }
}

@Composable
private fun Seat(
    name: String,
    title: String,
    color: Long,
    lives: Int,
    score: Int,
    ahead: Boolean,
    hero: String,
    mark: String?,
    passed: Boolean,
    showTitle: Boolean,
    modifier: Modifier,
) {
    val art = LocalArt.current.bitmap(hero)
    Row(
        modifier.background(Brush.horizontalGradient(listOf(Color(0xC7080604), Color(0x6A080604), Color.Transparent)), CircleShape).padding(start = 4.dp, end = 14.dp, top = 3.dp, bottom = 3.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        if (mark != null) Text(mark, color = Ivory.copy(alpha = 0.8f), fontFamily = DisplayFont, fontSize = 18.sp)
        Image(art, null, Modifier.width(36.dp).height(36.dp).clip(CircleShape).border(2.dp, Brass.copy(alpha = 0.75f), CircleShape), contentScale = ContentScale.Crop)
        Column {
            Text(name.uppercase(), color = Color(0xFF000000 or color), fontFamily = DisplayFont, fontSize = 16.sp, letterSpacing = 1.sp, maxLines = 1)
            if (showTitle) Text(title, color = Ivory.copy(alpha = 0.72f), fontFamily = SansFont, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
                Lives(lives)
                if (passed) Text("пас", color = Ivory, fontFamily = DisplayFont, fontSize = 11.sp)
            }
        }
        PopText(score.toString(), if (ahead) Color(0xFFFFE7A8) else Brass, if (showTitle) 28.sp else 20.sp)
    }
}

@Composable
private fun Lives(lives: Int) {
    val shake = remember { Animatable(0f) }
    var seen by remember { mutableStateOf(lives) }
    LaunchedEffect(lives) {
        if (lives < seen) {
            shake.snapTo(-3f)
            shake.animateTo(0f, tween(420))
        }
        seen = lives
    }
    Row(Modifier.graphicsLayer { translationX = shake.value }, horizontalArrangement = Arrangement.spacedBy(3.dp)) {
        repeat(2) { index ->
            Box(Modifier.width(7.dp).height(7.dp).graphicsLayer { rotationZ = 45f }.background(if (index < lives) Ivory else Color.Transparent).border(1.dp, Ivory))
        }
    }
}

@Composable
private fun PopText(text: String, color: Color, size: androidx.compose.ui.unit.TextUnit) {
    val scale = remember { Animatable(1f) }
    LaunchedEffect(text) {
        scale.snapTo(1.16f)
        scale.animateTo(1f, tween(440, easing = PopEase))
    }
    Text(text, color = color, fontFamily = DisplayFont, fontSize = size, modifier = Modifier.graphicsLayer { scaleX = scale.value; scaleY = scale.value })
}

@Composable
private fun FoeFan(count: Int, thinking: Boolean, breathe: Float, modifier: Modifier) {
    val shown = count.coerceAtMost(10)
    Row(modifier.graphicsLayer { translationY = if (thinking) breathe else 0f; scaleY = -1f }, horizontalArrangement = Arrangement.Center) {
        repeat(shown) { index ->
            val turn = (index - (shown - 1) / 2f) * 8f
            CardBack(28.dp, Modifier.graphicsLayer { rotationZ = turn; transformOrigin = androidx.compose.ui.graphics.TransformOrigin(0.5f, 1.3f) }.padding(horizontal = 1.dp))
        }
    }
}

@Composable
private fun QuietButton(label: String, enabled: Boolean = true, onClick: () -> Unit) {
    Text(
        label,
        color = if (enabled) Ivory.copy(alpha = 0.78f) else Ivory.copy(alpha = 0.35f),
        fontFamily = SansFont,
        fontSize = 12.sp,
        maxLines = 1,
        modifier = Modifier.clickable(enabled = enabled, onClick = onClick).padding(vertical = 6.dp),
    )
}

@Composable
private fun PassButton(label: String, enabled: Boolean, modifier: Modifier, onClick: () -> Unit) {
    Text(
        label.uppercase(),
        color = Ivory,
        fontFamily = DisplayFont,
        fontSize = 16.sp,
        letterSpacing = 2.sp,
        modifier = modifier
            .graphicsLayer { alpha = if (enabled) 1f else 0.38f }
            .border(1.dp, Brass.copy(alpha = 0.7f))
            .background(Color(0xB8080604))
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 8.dp),
    )
}

@Composable
private fun BattleRow(
    match: GameState,
    side: Side,
    row: RowId,
    cardW: Dp,
    upsideDown: Boolean,
    onAct: (Action) -> Unit,
    onInspect: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val pending = match.pending
    val hot = match.turn == Side.Player && side == Side.Player &&
        (pending is Pending.Horn || pending is Pending.LeaderHorn) &&
        !match.rows.of(side).row(row).horn
    val weather = match.weather.on(row)
    val pulse by rememberInfiniteTransition(label = "hot").animateFloat(
        0.35f, 1f, infiniteRepeatable(tween(700), RepeatMode.Reverse), label = "pulse",
    )
    val cards = match.rows.of(side).row(row).cards
    Box(
        modifier
            .fillMaxWidth()
            .border(1.dp, if (hot) Brass.copy(alpha = pulse) else Color.Transparent)
            .clickable(enabled = hot) { onAct(Action.PickRow(row)) },
        contentAlignment = Alignment.Center,
    ) {
        if (weather) {
            Box(
                Modifier.fillMaxSize().background(
                    if (row == RowId.Field) Color(0x557EC8E3) else Color(0x664A6A88),
                ),
            )
        }
        if (cards.isEmpty()) {
            Text("пусто", color = Ivory.copy(alpha = 0.38f), fontFamily = SansFont, fontSize = 12.sp)
        } else {
            Row(
                Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                cards.forEach { card ->
                    val decoyHot = pending is Pending.Decoy && side == Side.Player && card.owner == Side.Player && isReviveable(defOf(card.defId))
                    GameCard(
                        defId = card.defId,
                        width = cardW,
                        power = cardPower(match, side, row, card),
                        hot = decoyHot,
                        linger = card.linger || (match.phase == Phase.RoundEnd && match.stayed?.card?.instanceId == card.instanceId),
                        board = true,
                        enter = if (side == Side.Opponent) CardEnter.FromAbove else CardEnter.Rise,
                        modifier = Modifier.padding(horizontal = 2.dp).graphicsLayer { if (upsideDown) rotationZ = 180f },
                        onClick = if (decoyHot) ({ onAct(Action.PickCard(card.instanceId)) }) else null,
                        onInspect = { onInspect(card.defId) },
                    )
                }
            }
        }
    }
}

@Composable
private fun YardScore(match: GameState, side: Side, row: RowId, short: Boolean) {
    val weather = match.weather.on(row)
    val horn = match.rows.of(side).row(row).horn
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        PopText(rowPower(match, side, row).toString(), Brass, if (short) 16.sp else 28.sp)
        if (weather) Text(if (row == RowId.Field) "стужа" else "ливень", color = Color(0xFFD5E4EE), fontFamily = SansFont, fontSize = 8.sp)
        else if (horn) Text("рог", color = Brass, fontFamily = SansFont, fontSize = 8.sp)
    }
}

@Composable
private fun ChoiceStrip(match: GameState, cardW: Dp, onAct: (Action) -> Unit, onInspect: (String) -> Unit, modifier: Modifier) {
    val pending = match.pending ?: return
    if (match.turn != Side.Player) return
    val options = when (pending) {
        is Pending.Medic, Pending.LeaderRevive -> reviveOptions(match, Side.Player)
        is Pending.LeaderEdict -> reviveOptions(match, Side.Opponent)
        else -> emptyList()
    }
    val weather = if (pending is Pending.LeaderWeather) weatherChoices(match, Side.Player) else emptyList()
    val musters = if (pending is Pending.LeaderMuster) musterChoices(match, Side.Player) else emptyList()
    Row(modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
        options.forEach { card ->
            GameCard(card.defId, cardW, hot = true, board = true, onClick = { onAct(Action.PickCard(card.instanceId)) }, onInspect = { onInspect(card.defId) })
        }
        weather.forEach { card ->
            GameCard(card.defId, cardW, hot = true, board = true, onClick = { onAct(Action.PickWeather(card.defId)) }, onInspect = { onInspect(card.defId) })
        }
        musters.forEach { group -> QuietButton("${group.name} ×${group.count}") { onAct(Action.PickMuster(group.musterId)) } }
        if (pending !is Pending.Agile) {
            QuietButton(if (pending is Pending.Medic) "Не возвращать" else "Отмена") {
                onAct(if (pending is Pending.Medic) Action.Skip else Action.Cancel)
            }
        }
    }
}

@Composable
private fun HandBay(
    match: GameState,
    cardW: Dp,
    yourTurn: Boolean,
    onAct: (Action) -> Unit,
    onInspect: (String) -> Unit,
    modifier: Modifier,
) {
    val cards = match.player.hand
    BoxWithConstraints(modifier.fillMaxWidth().height(cardW / 0.74f + 16.dp)) {
        if (cards.isEmpty()) {
            Text("В руке пусто.", color = IvoryDim, fontFamily = SansFont, modifier = Modifier.align(Alignment.Center))
        } else {
            val count = cards.size
            val step = if (count <= 1) cardW else ((maxWidth - cardW) / (count - 1)).coerceIn(22.dp, cardW * 0.72f)
            val rowW = step * (count - 1) + cardW
            val start = ((maxWidth - rowW) / 2).coerceAtLeast(0.dp)
            cards.forEachIndexed { index, card ->
                val mid = (count - 1) / 2f
                val rot = (index - mid) * (6.5f / count.coerceAtLeast(2))
                GameCard(
                    defId = card.defId,
                    width = cardW,
                    lifted = match.mulligan.contains(card.instanceId),
                    enter = CardEnter.FromDeck,
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(start = start + step * index)
                        .zIndex(if (match.mulligan.contains(card.instanceId)) 40f else index.toFloat())
                        .graphicsLayer {
                            rotationZ = rot
                            transformOrigin = androidx.compose.ui.graphics.TransformOrigin(0.5f, 1f)
                        },
                    onClick = {
                        when {
                            match.phase == Phase.Mulligan -> onAct(Action.ToggleMulligan(card.instanceId))
                            yourTurn -> onAct(Action.Play(card.instanceId))
                        }
                    },
                    onInspect = { onInspect(card.defId) },
                )
            }
        }
    }
}

@Composable
private fun DeckPile(count: Int, modifier: Modifier) {
    Box(modifier.width(42.dp).height(58.dp)) {
        if (count == 0) {
            Text("пусто", color = IvoryDim, fontFamily = SansFont, fontSize = 11.sp, modifier = Modifier.align(Alignment.Center))
        } else {
            repeat(3) { index ->
                CardBack(36.dp, Modifier.align(Alignment.Center).offset(x = (index - 1).dp * 3, y = (1 - index).dp * 2))
            }
            Text(count.toString(), color = Ivory, fontFamily = DisplayFont, fontSize = 14.sp, modifier = Modifier.align(Alignment.BottomEnd).padding(2.dp))
        }
    }
}

@Composable
private fun PassFlash(who: String, modifier: Modifier) {
    val scale = remember { Animatable(0.86f) }
    val alpha = remember { Animatable(0f) }
    LaunchedEffect(who) {
        alpha.animateTo(1f, tween(180))
        scale.animateTo(1f, tween(220))
        delay(1600)
        alpha.animateTo(0f, tween(400))
    }
    Column(
        modifier
            .graphicsLayer { scaleX = scale.value; scaleY = scale.value; this.alpha = alpha.value }
            .border(2.dp, Brass)
            .background(Brush.radialGradient(listOf(Brass.copy(alpha = 0.72f), Color(0xF5120C07))))
            .padding(horizontal = 28.dp, vertical = 10.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("ПАС", color = Color(0xFFFFF4D2), fontFamily = DisplayFont, fontSize = 42.sp, letterSpacing = 6.sp)
        Text(who.uppercase(), color = Brass, fontFamily = SansFont, fontSize = 13.sp, letterSpacing = 1.5.sp)
    }
}

@Composable
private fun RoundOverlay(match: GameState, onAct: (Action) -> Unit, onRematch: () -> Unit, onMenu: () -> Unit) {
    AnimatedVisibility(visible = true, enter = fadeIn(tween(180)) + scaleIn(initialScale = 0.96f, animationSpec = tween(340))) {
        Box(Modifier.fillMaxSize().background(Color(0xB8080A08)).zIndex(8f), contentAlignment = Alignment.Center) {
            Column(
                Modifier.background(Color(0xF00A0B0D)).border(1.dp, Ivory.copy(alpha = 0.28f)).padding(22.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                if (match.phase == Phase.ChooseStarter) {
                    Text("Кто открывает раунд?", color = Ivory, fontFamily = DisplayFont, fontSize = 32.sp)
                    Text("Лесной Союз ходит первым только если сам так решил.", color = IvoryDim, fontFamily = SansFont)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        BrassButton("Я") { onAct(Action.ChooseStarter(Side.Player)) }
                        QuietButton("Соперник") { onAct(Action.ChooseStarter(Side.Opponent)) }
                    }
                } else {
                    val copy = resultCopy(match)
                    Text(copy.first, color = Ivory, fontFamily = DisplayFont, fontSize = 36.sp)
                    val last = match.recap.lastOrNull()
                    if (last != null) PopText("${last.player} : ${last.opponent}", Brass, 28.sp)
                    Text(copy.second, color = IvoryDim, fontFamily = SansFont, fontSize = 14.sp)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        if (match.phase == Phase.RoundEnd) BrassButton("Дальше") { onAct(Action.Continue) }
                        else {
                            BrassButton("Ещё партия", onClick = onRematch)
                            QuietButton("Другое знамя") { onMenu() }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DiscardSheet(match: GameState, onInspect: (String) -> Unit, onClose: () -> Unit) {
    Box(Modifier.fillMaxSize().background(Color(0xCC080806)).zIndex(12f).clickable(onClick = onClose), contentAlignment = Alignment.Center) {
        Column(
            Modifier.fillMaxWidth(0.78f).fillMaxHeight(0.78f).background(Color(0xF00A0B0D)).border(1.dp, Ivory.copy(alpha = 0.28f)).padding(14.dp).clickable(onClick = {}),
        ) {
            Text("Сброс", color = Ivory, fontFamily = DisplayFont, fontSize = 28.sp)
            Text("Сыгранные карты. Лекарь и эдикт берут отсюда.", color = IvoryDim, fontFamily = SansFont, fontSize = 13.sp)
            Row(Modifier.weight(1f).padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Pile("Ваш", match.player.discard.map { it.defId }, onInspect, Modifier.weight(1f))
                Pile(FACTIONS.getValue(match.opponent.faction).name, match.opponent.discard.map { it.defId }, onInspect, Modifier.weight(1f))
            }
        }
    }
}

@Composable
private fun Pile(title: String, ids: List<String>, onInspect: (String) -> Unit, modifier: Modifier) {
    Column(modifier.verticalScroll(rememberScrollState())) {
        Text(title, color = Ivory, fontFamily = DisplayFont, fontSize = 20.sp)
        if (ids.isEmpty()) Text("Пока пусто.", color = IvoryDim, fontFamily = SansFont, fontSize = 13.sp)
        ids.chunked(4).forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp), modifier = Modifier.padding(bottom = 4.dp)) {
                row.forEach { id -> GameCard(id, 52.dp, board = true, onInspect = { onInspect(id) }) }
            }
        }
    }
}

@Composable
private fun CardLens(defId: String, onClose: () -> Unit) {
    val card = defOf(defId)
    val faction = if (card.faction == FactionId.Neutral) "Нейтральная" else FACTIONS.getValue(card.faction).name
    val row = if (card.row == RowId.Special) "Особая карта" else ROW_NAME.getValue(card.row)
    AnimatedVisibility(visible = true, enter = fadeIn(tween(180)) + scaleIn(initialScale = 0.96f)) {
        Box(Modifier.fillMaxSize().background(Color(0xE0080A08)).zIndex(20f).clickable(onClick = onClose), contentAlignment = Alignment.Center) {
            Row(
                Modifier.background(Color(0xF00A0B0D)).border(1.dp, Ivory.copy(alpha = 0.28f)).padding(16.dp).clickable(onClick = {}),
                horizontalArrangement = Arrangement.spacedBy(16.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                GameCard(defId, 130.dp, enter = CardEnter.Rise)
                Column(Modifier.width(300.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(card.name, color = Ivory, fontFamily = DisplayFont, fontSize = 32.sp)
                    Text("Сила ${if (card.power == 0) "—" else card.power}", color = Brass, fontFamily = DisplayFont, fontSize = 20.sp)
                    Text("$faction · $row", color = IvoryDim, fontFamily = SansFont)
                    if (tags(card).isNotEmpty()) Text(tags(card).joinToString(" · "), color = Brass, fontFamily = SansFont, fontSize = 13.sp)
                    Text(card.flavor, color = Ivory, fontFamily = SansFont, fontSize = 14.sp)
                    Text(describe(card), color = IvoryDim, fontFamily = SansFont, fontSize = 14.sp, lineHeight = 18.sp)
                }
            }
        }
    }
}

private fun resultCopy(state: GameState): Pair<String, String> {
    if (state.matchWinner == RoundWinner.Player) return "Знамёна ваши" to "Соперник потерял оба знамени."
    if (state.matchWinner == RoundWinner.Opponent) return "Знамя пало" to "Два потерянных раунда, и стол остаётся за соперником."
    if (state.matchWinner == RoundWinner.Tie) return "Оба знамени пали" to "Ничья погасила последние жизни."
    val last = state.recap.lastOrNull() ?: return "Раунд закрыт" to ""
    if (last.winner == RoundWinner.Tie) return "Ничья на поле" to "Гаснет по знамени с каждой стороны."
    if (last.player == last.opponent) {
        return if (last.winner == RoundWinner.Player) "Ничья ваша" to "Чёрная Корона решает равный счёт."
        else "Ничью забрали" to "Чёрная Корона решает равный счёт."
    }
    if (last.winner == RoundWinner.Player) {
        val detail = if (state.player.faction == FactionId.Forest) "Дальше выберете, кто откроет следующий раунд." else "Следующий раунд вы начнёте первыми."
        return "Раунд ваш" to detail
    }
    val detail = if (state.player.faction == FactionId.Forest) "Вы всё равно выберете, кто откроет следующий." else "Следующий раунд откроет соперник."
    return "Раунд за соперником" to detail
}
