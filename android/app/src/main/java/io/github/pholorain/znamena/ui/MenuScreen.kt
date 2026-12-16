package io.github.pholorain.znamena.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.pholorain.znamena.engine.FACTIONS
import io.github.pholorain.znamena.engine.FactionId
import io.github.pholorain.znamena.engine.LeaderDef
import io.github.pholorain.znamena.engine.leadersOf

@Composable
fun MenuScreen(
    faction: FactionId,
    leaderId: String,
    onFaction: (FactionId) -> Unit,
    onLeader: (String) -> Unit,
    onStart: () -> Unit,
    onExit: () -> Unit,
) {
    var rules by rememberSaveable { mutableStateOf(false) }
    BackHandler {
        if (rules) rules = false else onExit()
    }
    val side = FACTIONS.getValue(faction)
    val art = LocalArt.current
    Box(Modifier.fillMaxSize().background(Ink)) {
        Image(
            bitmap = art.bitmap(sceneAsset(faction)),
            contentDescription = null,
            modifier = Modifier.fillMaxSize(),
            contentScale = ContentScale.Crop,
        )
        Image(
            bitmap = art.bitmap(heroAsset(faction)),
            contentDescription = side.name,
            modifier = Modifier.fillMaxHeight().align(Alignment.CenterStart),
            contentScale = ContentScale.FillHeight,
        )
        Box(
            Modifier
                .fillMaxSize()
                .background(
                    Brush.horizontalGradient(
                        0f to Color.Transparent,
                        0.42f to Color(0x22000000),
                        0.68f to Color(0xCC000000),
                        1f to Color(0xF0100C09),
                    ),
                ),
        )
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text("ЗНАМЁНА", color = Ivory, fontFamily = DisplayFont, fontSize = 22.sp, letterSpacing = 4.sp)
            Text(
                "Как играть",
                color = IvoryDim,
                fontFamily = SansFont,
                fontSize = 16.sp,
                modifier = Modifier.clickable { rules = true }.padding(8.dp),
            )
        }
        Row(
            Modifier.align(Alignment.CenterEnd).padding(end = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(
                Modifier.widthIn(max = 380.dp).fillMaxHeight(0.92f).verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text("«${side.epithet}»", color = IvoryDim, fontFamily = DisplayFont, fontStyle = FontStyle.Italic, fontSize = 20.sp)
                Text(side.name, color = Ivory, fontFamily = DisplayFont, fontSize = 40.sp, lineHeight = 38.sp)
                Text(side.passive, color = Ivory.copy(alpha = 0.86f), fontFamily = SansFont, fontSize = 15.sp)
                Spacer(Modifier.height(4.dp))
                leadersOf(faction).forEach { leader ->
                    LeaderPick(leader, leader.id == leaderId) { onLeader(leader.id) }
                }
                Spacer(Modifier.height(6.dp))
                BrassButton("К бою", onClick = onStart)
            }
            Column(
                Modifier.padding(start = 8.dp).width(132.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp),
                horizontalAlignment = Alignment.End,
            ) {
                listOf(FactionId.North, FactionId.Crown, FactionId.Forest, FactionId.Pack).forEach { id ->
                    val on = id == faction
                    Text(
                        SHORT_NAME.getValue(id).uppercase(),
                        color = if (on) Ivory else IvoryDim.copy(alpha = 0.7f),
                        fontFamily = DisplayFont,
                        fontSize = 18.sp,
                        letterSpacing = 1.5.sp,
                        modifier = Modifier.clickable { onFaction(id) }.padding(horizontal = 8.dp, vertical = 12.dp),
                    )
                }
            }
        }
        if (rules) RulesSheet(onClose = { rules = false })
    }
}

@Composable
private fun LeaderPick(leader: LeaderDef, selected: Boolean, onClick: () -> Unit) {
    Column(
        Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .border(width = 0.dp, color = Color.Transparent)
            .padding(start = 10.dp, top = 4.dp, bottom = 4.dp)
            .background(if (selected) Brass.copy(alpha = 0.08f) else Color.Transparent),
    ) {
        Text(leader.name, color = if (selected) Ivory else IvoryDim, fontFamily = DisplayFont, fontSize = 20.sp)
        Text(leader.text, color = IvoryDim, fontFamily = SansFont, fontSize = 13.sp)
    }
}

@Composable
fun BrassButton(label: String, enabled: Boolean = true, onClick: () -> Unit) {
    val art = LocalArt.current.bitmap("images/brush-bar.png")
    Box(
        Modifier
            .height(42.dp)
            .widthIn(min = 112.dp)
            .clickable(enabled = enabled, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Image(bitmap = art, contentDescription = null, modifier = Modifier.fillMaxSize(), contentScale = ContentScale.FillBounds)
        Text(label, color = if (enabled) Ivory else IvoryDim, fontFamily = DisplayFont, fontSize = 22.sp)
    }
}

@Composable
fun RulesSheet(onClose: () -> Unit) {
    Box(Modifier.fillMaxSize().background(Color(0xCC080806)).clickable(onClick = onClose), contentAlignment = Alignment.Center) {
        Column(
            Modifier
                .fillMaxHeight(0.86f)
                .fillMaxWidth(0.72f)
                .background(Color(0xF2100C09))
                .border(1.dp, Brass.copy(alpha = 0.45f))
                .padding(18.dp)
                .clickable(onClick = {}),
        ) {
            Text("Как держать знамя", color = Ivory, fontFamily = DisplayFont, fontSize = 32.sp)
            Text("Коротко о дуэли, без строевого устава.", color = IvoryDim, fontFamily = SansFont, fontSize = 14.sp)
            Column(Modifier.verticalScroll(rememberScrollState()).padding(top = 10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                io.github.pholorain.znamena.engine.RULES.forEach { rule ->
                    Text(rule.title, color = Brass, fontFamily = DisplayFont, fontSize = 22.sp)
                    Text(rule.body, color = IvoryDim, fontFamily = SansFont, fontSize = 14.sp, lineHeight = 18.sp)
                }
                Text("Четыре знамени", color = Brass, fontFamily = DisplayFont, fontSize = 22.sp)
                listOf(FactionId.North, FactionId.Crown, FactionId.Forest, FactionId.Pack).forEach { id ->
                    val info = FACTIONS.getValue(id)
                    Text("${info.name}. ${info.passive}", color = IvoryDim, fontFamily = SansFont, fontSize = 14.sp)
                }
            }
        }
    }
}
