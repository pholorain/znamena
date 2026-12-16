package io.github.pholorain.znamena.ui

import androidx.activity.compose.BackHandler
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
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import io.github.pholorain.znamena.engine.Action
import io.github.pholorain.znamena.engine.FACTIONS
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
import io.github.pholorain.znamena.engine.mulliganLimit
import io.github.pholorain.znamena.engine.musterChoices
import io.github.pholorain.znamena.engine.reviveOptions
import io.github.pholorain.znamena.engine.rowPower
import io.github.pholorain.znamena.engine.sidePower
import io.github.pholorain.znamena.engine.tags
import io.github.pholorain.znamena.engine.weatherChoices

private val enemyRows = listOf(RowId.Siege, RowId.Field)
private val playerRows = listOf(RowId.Field, RowId.Siege)

@Composable
fun TableScreen(
    match: GameState,
    onAct: (Action) -> Unit,
    onMenu: () -> Unit,
    onRematch: () -> Unit,
) {
    var inspect by rememberSaveable { mutableStateOf<String?>(null) }
    var discardOpen by rememberSaveable { mutableStateOf(false) }
    var rules by rememberSaveable { mutableStateOf(false) }
    val yourTurn = match.phase == Phase.Play && match.turn == Side.Player && match.pending == null
    BackHandler {
        when {
            inspect != null -> inspect = null
            discardOpen -> discardOpen = false
            rules -> rules = false
            match.pending != null && match.turn == Side.Player -> {
                onAct(if (match.pending is Pending.Medic) Action.Skip else Action.Cancel)
            }
            match.phase == Phase.RoundEnd -> onAct(Action.Continue)
            else -> onMenu()
        }
    }
    val art = LocalArt.current
    BoxWithConstraints(Modifier.fillMaxSize().background(Ink)) {
        val handW = (maxHeight * 0.20f).coerceIn(68.dp, 118.dp)
        val boardW = (maxHeight * 0.115f).coerceIn(46.dp, 78.dp)
        Image(
            bitmap = art.bitmap("images/yard.jpg"),
            contentDescription = null,
            modifier = Modifier.fillMaxSize(),
            contentScale = ContentScale.Crop,
        )
        Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0x66120C09), Color(0x22120C09), Color(0x99120C09)))))
        Column(Modifier.fillMaxSize().padding(horizontal = 8.dp, vertical = 4.dp)) {
            TopBar(match, yourTurn, onAct, onDiscard = { discardOpen = true }, onRules = { rules = true })
            Text(statusLine(match), color = IvoryDim, fontFamily = SansFont, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Row(Modifier.weight(1f).fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Column(Modifier.weight(1f).fillMaxHeight(), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    enemyRows.forEach { row ->
                        BattleRow(match, Side.Opponent, row, boardW, onAct, { inspect = it }, Modifier.weight(1f))
                    }
                    playerRows.forEach { row ->
                        BattleRow(match, Side.Player, row, boardW, onAct, { inspect = it }, Modifier.weight(1f))
                    }
                }
                ScoreColumn(match)
            }
            ChoiceStrip(match, boardW, onAct, onInspect = { inspect = it })
            HandBay(match, handW, yourTurn, onAct, onInspect = { inspect = it })
        }
        if (match.phase == Phase.ChooseStarter || match.phase == Phase.RoundEnd || match.phase == Phase.MatchEnd) {
            RoundOverlay(match, onAct, onRematch, onMenu)
        }
        if (discardOpen) DiscardSheet(match, boardW, onInspect = { inspect = it }, onClose = { discardOpen = false })
        if (rules) RulesSheet(onClose = { rules = false })
        if (inspect != null) CardLens(inspect!!, onClose = { inspect = null })
    }
}

@Composable
private fun TopBar(
    match: GameState,
    yourTurn: Boolean,
    onAct: (Action) -> Unit,
    onDiscard: () -> Unit,
    onRules: () -> Unit,
) {
    val you = FACTIONS.getValue(match.player.faction)
    val foe = FACTIONS.getValue(match.opponent.faction)
    val leader = leaderById(match.player.leaderId)
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        SeatChip(SHORT_NAME.getValue(match.opponent.faction), foe.color, match.opponent.lives, sidePower(match, Side.Opponent), heroAsset(match.opponent.faction))
        Text("р.${match.round}", color = Brass, fontFamily = DisplayFont, fontSize = 16.sp)
        Row(
            Modifier.weight(1f).horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(2.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            TextButton(leader.name, enabled = leaderAvailable(match, Side.Player)) { onAct(Action.Leader) }
            TextButton("Сброс ${match.player.discard.size}/${match.opponent.discard.size}") { onDiscard() }
            TextButton("Как играть") { onRules() }
            if (match.phase != Phase.MatchEnd) TextButton("Сдаться") { onAct(Action.Resign) }
        }
        SeatChip(SHORT_NAME.getValue(match.player.faction), you.color, match.player.lives, sidePower(match, Side.Player), heroAsset(match.player.faction))
        if (match.phase == Phase.Mulligan) {
            BrassButton("В бой") { onAct(Action.ConfirmMulligan) }
        } else {
            BrassButton("Пас", enabled = yourTurn) { onAct(Action.Pass) }
        }
    }
}

@Composable
private fun SeatChip(name: String, color: Long, lives: Int, score: Int, hero: String) {
    val art = LocalArt.current.bitmap(hero)
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Image(
            bitmap = art,
            contentDescription = null,
            modifier = Modifier.width(36.dp).height(36.dp).clip(CircleShape).border(1.dp, Brass, CircleShape),
            contentScale = ContentScale.Crop,
        )
        Column {
            Text(name, color = Color(0xFF000000 or color), fontFamily = DisplayFont, fontSize = 16.sp, maxLines = 1)
            Lives(lives)
        }
        Text(score.toString(), color = if (score > 0) Brass else IvoryDim, fontFamily = DisplayFont, fontSize = 26.sp)
    }
}

@Composable
private fun Lives(lives: Int) {
    Row(horizontalArrangement = Arrangement.spacedBy(3.dp)) {
        repeat(2) { index ->
            Box(
                Modifier
                    .width(10.dp)
                    .height(12.dp)
                    .background(if (index < lives) Brass else Color(0xFF3A3128)),
            )
        }
    }
}

@Composable
private fun TextButton(label: String, enabled: Boolean = true, onClick: () -> Unit) {
    Text(
        label,
        color = if (enabled) Ivory else IvoryDim.copy(alpha = 0.45f),
        fontFamily = SansFont,
        fontSize = 13.sp,
        maxLines = 1,
        modifier = Modifier
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 6.dp, vertical = 10.dp),
    )
}

@Composable
private fun BattleRow(
    match: GameState,
    side: Side,
    row: RowId,
    cardW: Dp,
    onAct: (Action) -> Unit,
    onInspect: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val pending = match.pending
    val hot = match.turn == Side.Player && side == Side.Player &&
        (pending is Pending.Horn || pending is Pending.LeaderHorn) &&
        !match.rows.of(side).row(row).horn
    val weather = match.weather.on(row)
    val horn = match.rows.of(side).row(row).horn
    val cards = match.rows.of(side).row(row).cards
    Row(
        modifier
            .fillMaxWidth()
            .background(if (hot) Brass.copy(alpha = 0.16f) else Color(0x66140E0A))
            .border(1.dp, if (hot) Brass else Color(0x55E0C17A))
            .clickable(enabled = hot) { onAct(Action.PickRow(row)) }
            .padding(horizontal = 4.dp, vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.width(54.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(ROW_NAME.getValue(row), color = IvoryDim, fontFamily = SansFont, fontSize = 10.sp)
            Text(rowPower(match, side, row).toString(), color = Brass, fontFamily = DisplayFont, fontSize = 20.sp)
            if (weather) Text(if (row == RowId.Field) "стужа" else "ливень", color = Color(0xFFD7E6F0), fontSize = 9.sp, fontFamily = SansFont)
            if (horn) Text("рог", color = Brass, fontSize = 9.sp, fontFamily = SansFont)
        }
        Row(
            Modifier.weight(1f).horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (cards.isEmpty()) Text("пусто", color = IvoryDim, fontFamily = SansFont, fontSize = 12.sp)
            cards.forEach { card ->
                val decoyHot = pending is Pending.Decoy && side == Side.Player && card.owner == Side.Player && isReviveable(defOf(card.defId))
                GameCard(
                    defId = card.defId,
                    width = cardW,
                    power = cardPower(match, side, row, card),
                    hot = decoyHot,
                    linger = card.linger || (match.phase == Phase.RoundEnd && match.stayed?.card?.instanceId == card.instanceId),
                    onClick = if (decoyHot) ({ onAct(Action.PickCard(card.instanceId)) }) else null,
                    onInspect = { onInspect(card.defId) },
                )
            }
        }
    }
}

@Composable
private fun ScoreColumn(match: GameState) {
    Column(Modifier.width(46.dp).fillMaxHeight(), verticalArrangement = Arrangement.SpaceEvenly, horizontalAlignment = Alignment.CenterHorizontally) {
        enemyRows.forEach { row -> ScoreNum(rowPower(match, Side.Opponent, row)) }
        playerRows.forEach { row -> ScoreNum(rowPower(match, Side.Player, row)) }
    }
}

@Composable
private fun ScoreNum(value: Int) {
    Text(value.toString(), color = Brass, fontFamily = DisplayFont, fontSize = 18.sp)
}

@Composable
private fun ChoiceStrip(match: GameState, cardW: Dp, onAct: (Action) -> Unit, onInspect: (String) -> Unit) {
    val pending = match.pending
    if (pending == null || match.turn != Side.Player) return
    val medicLike = pending is Pending.Medic || pending is Pending.LeaderRevive
    val options = when {
        medicLike -> reviveOptions(match, Side.Player)
        pending is Pending.LeaderEdict -> reviveOptions(match, Side.Opponent)
        else -> emptyList()
    }
    val weather = if (pending is Pending.LeaderWeather) weatherChoices(match, Side.Player) else emptyList()
    val musters = if (pending is Pending.LeaderMuster) musterChoices(match, Side.Player) else emptyList()
    Row(
        Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(vertical = 2.dp),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(choiceHint(pending), color = Brass, fontFamily = SansFont, fontSize = 12.sp)
        options.forEach { card ->
            GameCard(card.defId, cardW * 0.9f, hot = true, onClick = { onAct(Action.PickCard(card.instanceId)) }, onInspect = { onInspect(card.defId) })
        }
        weather.forEach { card ->
            GameCard(card.defId, cardW * 0.9f, hot = true, onClick = { onAct(Action.PickWeather(card.defId)) }, onInspect = { onInspect(card.defId) })
        }
        musters.forEach { group ->
            TextButton("${group.name} ×${group.count}") { onAct(Action.PickMuster(group.musterId)) }
        }
        if (pending !is Pending.Agile) {
            TextButton(if (pending is Pending.Medic) "Не возвращать" else "Отмена") {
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
) {
    val cards = match.player.hand
    Row(Modifier.fillMaxWidth().height(cardW / 0.72f + 8.dp), verticalAlignment = Alignment.Bottom) {
        Box(Modifier.weight(1f).fillMaxHeight()) {
            if (cards.isEmpty()) {
                Text("В руке пусто.", color = IvoryDim, fontFamily = SansFont, modifier = Modifier.align(Alignment.Center))
            } else {
                val count = cards.size
                BoxWithConstraints(Modifier.fillMaxSize()) {
                    val step = if (count <= 1) cardW else ((maxWidth - cardW) / (count - 1)).coerceIn(18.dp, cardW * 0.62f)
                    cards.forEachIndexed { index, card ->
                        val lifted = match.mulligan.contains(card.instanceId)
                        GameCard(
                            defId = card.defId,
                            width = cardW,
                            lifted = lifted,
                            modifier = Modifier.zIndex(index.toFloat()).align(Alignment.BottomStart).padding(start = step * index),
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
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(start = 6.dp)) {
            if (match.player.deck.isNotEmpty()) CardBack(cardW * 0.62f)
            Text(if (match.player.deck.isEmpty()) "пусто" else match.player.deck.size.toString(), color = Ivory, fontFamily = DisplayFont, fontSize = 14.sp)
        }
    }
}

@Composable
private fun RoundOverlay(match: GameState, onAct: (Action) -> Unit, onRematch: () -> Unit, onMenu: () -> Unit) {
    val copy = resultCopy(match)
    Box(Modifier.fillMaxSize().background(Color(0xB0080A08)).zIndex(8f), contentAlignment = Alignment.Center) {
        Column(
            Modifier.background(Color(0xF2100C09)).border(1.dp, Brass.copy(alpha = 0.4f)).padding(22.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            if (match.phase == Phase.ChooseStarter) {
                Text("Кто открывает раунд?", color = Ivory, fontFamily = DisplayFont, fontSize = 32.sp)
                Text("Лесной Союз ходит первым только если сам так решил.", color = IvoryDim, fontFamily = SansFont)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    BrassButton("Я") { onAct(Action.ChooseStarter(Side.Player)) }
                    TextButton("Соперник") { onAct(Action.ChooseStarter(Side.Opponent)) }
                }
            } else {
                Text(copy.first, color = Ivory, fontFamily = DisplayFont, fontSize = 36.sp)
                val last = match.recap.lastOrNull()
                if (last != null) Text("${last.player} : ${last.opponent}", color = Brass, fontFamily = DisplayFont, fontSize = 28.sp)
                Text(copy.second, color = IvoryDim, fontFamily = SansFont, fontSize = 14.sp)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (match.phase == Phase.RoundEnd) BrassButton("Дальше") { onAct(Action.Continue) }
                    else {
                        BrassButton("Ещё партия", onClick = onRematch)
                        TextButton("Другое знамя", onClick = onMenu)
                    }
                }
            }
        }
    }
}

@Composable
private fun DiscardSheet(match: GameState, cardW: Dp, onInspect: (String) -> Unit, onClose: () -> Unit) {
    Box(Modifier.fillMaxSize().background(Color(0xCC080806)).zIndex(12f).clickable(onClick = onClose), contentAlignment = Alignment.Center) {
        Column(
            Modifier
                .fillMaxWidth(0.8f)
                .fillMaxHeight(0.8f)
                .background(Color(0xF2100C09))
                .border(1.dp, Brass.copy(alpha = 0.35f))
                .padding(14.dp)
                .clickable(onClick = {}),
        ) {
            Text("Сброс", color = Ivory, fontFamily = DisplayFont, fontSize = 28.sp)
            Text("Сыгранные карты. Лекарь и эдикт берут отсюда.", color = IvoryDim, fontFamily = SansFont, fontSize = 13.sp)
            Row(Modifier.weight(1f).padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Pile("Ваш", match.player.discard.map { it.defId }, cardW, onInspect, Modifier.weight(1f))
                Pile(FACTIONS.getValue(match.opponent.faction).name, match.opponent.discard.map { it.defId }, cardW, onInspect, Modifier.weight(1f))
            }
        }
    }
}

@Composable
private fun Pile(title: String, ids: List<String>, cardW: Dp, onInspect: (String) -> Unit, modifier: Modifier) {
    Column(modifier.verticalScroll(rememberScrollState())) {
        Text(title, color = Brass, fontFamily = DisplayFont, fontSize = 20.sp)
        if (ids.isEmpty()) Text("Пока пусто.", color = IvoryDim, fontFamily = SansFont, fontSize = 13.sp)
        Row(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            // wrap by chunking into rows of 4
        }
        ids.chunked(4).forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp), modifier = Modifier.padding(bottom = 4.dp)) {
                row.forEach { id ->
                    GameCard(id, cardW, onInspect = { onInspect(id) })
                }
            }
        }
    }
}

@Composable
private fun CardLens(defId: String, onClose: () -> Unit) {
    val card = defOf(defId)
    val faction = if (card.faction == io.github.pholorain.znamena.engine.FactionId.Neutral) "Нейтральная" else FACTIONS.getValue(card.faction).name
    val row = if (card.row == RowId.Special) "Особая карта" else ROW_NAME.getValue(card.row)
    Box(Modifier.fillMaxSize().background(Color(0xE0080A08)).zIndex(20f).clickable(onClick = onClose), contentAlignment = Alignment.Center) {
        Row(
            Modifier
                .background(Color(0xF2100C09))
                .border(1.dp, Brass.copy(alpha = 0.4f))
                .padding(16.dp)
                .clickable(onClick = {}),
            horizontalArrangement = Arrangement.spacedBy(16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            GameCard(defId, 150.dp)
            Column(Modifier.width(320.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(card.name, color = Ivory, fontFamily = DisplayFont, fontSize = 34.sp)
                Text("Сила ${if (card.power == 0) "—" else card.power}", color = Brass, fontFamily = DisplayFont, fontSize = 20.sp)
                Text("$faction · $row", color = IvoryDim, fontFamily = SansFont)
                if (tags(card).isNotEmpty()) Text(tags(card).joinToString(" · "), color = Brass, fontFamily = SansFont, fontSize = 13.sp)
                Text(card.flavor, color = Ivory, fontFamily = SansFont, fontSize = 14.sp)
                Text(describe(card), color = IvoryDim, fontFamily = SansFont, fontSize = 14.sp, lineHeight = 18.sp)
            }
        }
    }
}

private fun statusLine(match: GameState): String = when {
    match.phase == Phase.Mulligan -> "Смените до ${mulliganLimit(match.player.leaderId)} карт, затем «В бой»."
    match.phase == Phase.ChooseStarter -> "Лесной Союз выбирает, кто откроет раунд."
    match.pending is Pending.Horn || match.pending is Pending.LeaderHorn -> "Выберите свой ряд для рога."
    match.pending is Pending.Decoy -> "Выберите свой отряд, который вернётся в руку."
    match.pending != null && match.turn == Side.Player -> "Выберите карту или отмените."
    match.phase == Phase.Play && match.turn == Side.Player && !match.player.passed -> "Ваш ход. Карта — короткое нажатие, осмотр — долгое."
    match.phase == Phase.Play && match.player.passed -> "Вы пасуете."
    match.phase == Phase.Play -> "Ход соперника."
    else -> match.log.firstOrNull().orEmpty()
}

private fun choiceHint(pending: Pending): String = when (pending) {
    is Pending.Horn, Pending.LeaderHorn -> "Ряд"
    is Pending.Decoy -> "Подмена"
    is Pending.Medic, Pending.LeaderRevive -> "Вернуть"
    Pending.LeaderEdict -> "Из чужого сброса"
    Pending.LeaderWeather -> "Погода"
    Pending.LeaderMuster -> "Стая"
    is Pending.Agile -> "Поле"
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
        val detail = if (state.player.faction == io.github.pholorain.znamena.engine.FactionId.Forest) {
            "Дальше выберете, кто откроет следующий раунд."
        } else {
            "Следующий раунд вы начнёте первыми."
        }
        return "Раунд ваш" to detail
    }
    val detail = if (state.player.faction == io.github.pholorain.znamena.engine.FactionId.Forest) {
        "Вы всё равно выберете, кто откроет следующий."
    } else {
        "Следующий раунд откроет соперник."
    }
    return "Раунд за соперником" to detail
}
