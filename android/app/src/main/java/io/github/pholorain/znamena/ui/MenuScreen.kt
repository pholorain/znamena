package io.github.pholorain.znamena.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.pholorain.znamena.engine.FACTIONS
import io.github.pholorain.znamena.engine.FactionId
import io.github.pholorain.znamena.engine.LeaderDef
import io.github.pholorain.znamena.engine.RULES
import io.github.pholorain.znamena.engine.leadersOf
import kotlinx.coroutines.delay

private val HeroEase = CubicBezierEasing(0.16f, 0.84f, 0.28f, 1f)

@Composable
fun MenuScreen(
    faction: FactionId,
    leaderId: String,
    onFaction: (FactionId) -> Unit,
    onLeader: (String) -> Unit,
    onStart: () -> Unit,
    onExit: () -> Unit,
) {
    var rules by remember { mutableStateOf(false) }
    BackHandler {
        if (rules) rules = false else onExit()
    }
    val art = LocalArt.current
    BoxWithConstraints(Modifier.fillMaxSize().background(Color(0xFF07080A))) {
        val heroW = minOf(maxWidth * 0.46f, 544.dp)
        val copyW = minOf(maxWidth * 0.38f, 448.dp)
        key(faction) {
            val scene = remember { Animatable(0f) }
            LaunchedEffect(Unit) { scene.animateTo(1f, tween(680)) }
            Image(
                bitmap = art.bitmap(sceneAsset(faction)),
                contentDescription = null,
                modifier = Modifier.fillMaxSize().graphicsLayer {
                    val p = scene.value
                    alpha = p
                    val scale = 1.045f - 0.045f * p
                    scaleX = scale
                    scaleY = scale
                },
                contentScale = ContentScale.Crop,
                alignment = Alignment.CenterStart,
            )
        }
        Box(
            Modifier.fillMaxSize().background(
                Brush.horizontalGradient(
                    0f to Color(0x05000000),
                    0.42f to Color(0x0A000000),
                    0.64f to Color(0xBD000000),
                    1f to Color(0xE6000000),
                ),
            ),
        )
        key(faction) {
            val hero = remember { Animatable(0f) }
            LaunchedEffect(Unit) {
                delay(460)
                hero.animateTo(1f, tween(860, easing = HeroEase))
            }
            Image(
                bitmap = art.bitmap(heroAsset(faction)),
                contentDescription = FACTIONS.getValue(faction).name,
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .width(heroW)
                    .fillMaxHeight()
                    .graphicsLayer {
                        val p = hero.value
                        alpha = p
                        translationY = (1f - p) * size.height * 0.07f
                    },
                contentScale = ContentScale.Fit,
                alignment = Alignment.BottomStart,
            )
        }
        Text(
            "ЗНАМЁНА",
            modifier = Modifier.align(Alignment.TopStart).padding(start = 22.dp, top = 14.dp),
            color = Ivory,
            fontFamily = DisplayFont,
            fontSize = 17.sp,
            letterSpacing = 5.sp,
        )
        Text(
            "Как играть",
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(end = 22.dp, top = 10.dp)
                .clickable { rules = true }
                .padding(8.dp),
            color = Ivory.copy(alpha = 0.78f),
            fontFamily = SansFont,
            fontSize = 15.sp,
        )
        AnimatedContent(
            targetState = faction,
            modifier = Modifier
                .align(Alignment.CenterStart)
                .offset(x = maxWidth * 0.46f)
                .width(copyW)
                .graphicsLayer { translationY = -size.height * 0.04f },
            transitionSpec = {
                (fadeIn(tween(320)) + slideInVertically { it / 10 }) togetherWith fadeOut(tween(160))
            },
            label = "faction-copy",
        ) { id ->
            val side = FACTIONS.getValue(id)
            Column(Modifier.heightIn(max = maxHeight * 0.86f).verticalScroll(rememberScrollState())) {
                Text("«${side.epithet}»", color = Ivory, fontFamily = DisplayFont, fontStyle = FontStyle.Italic, fontSize = 20.sp)
                Text(
                    side.name,
                    color = Ivory,
                    fontFamily = DisplayFont,
                    fontSize = 52.sp,
                    lineHeight = 46.sp,
                    modifier = Modifier.padding(top = 6.dp, bottom = 10.dp),
                )
                Text(side.passive, color = Ivory.copy(alpha = 0.78f), fontFamily = SansFont, fontSize = 15.sp, lineHeight = 21.sp)
                Spacer(Modifier.height(16.dp))
                leadersOf(id).forEach { leader ->
                    LeaderPick(leader, leader.id == leaderId) { onLeader(leader.id) }
                    Spacer(Modifier.height(7.dp))
                }
                Spacer(Modifier.height(10.dp))
                BrassButton("К бою", onClick = onStart)
            }
        }
        Column(
            Modifier.align(Alignment.CenterEnd).padding(end = 22.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
            horizontalAlignment = Alignment.End,
        ) {
            listOf(FactionId.North, FactionId.Crown, FactionId.Forest, FactionId.Pack).forEach { id ->
                FactionName(SHORT_NAME.getValue(id), id == faction) { onFaction(id) }
            }
        }
        AnimatedVisibility(visible = rules, enter = fadeIn(tween(180)) + scaleIn(initialScale = 0.96f), exit = fadeOut(tween(120))) {
            RulesSheet(onClose = { rules = false })
        }
    }
}

@Composable
private fun FactionName(label: String, selected: Boolean, onClick: () -> Unit) {
    val source = remember { MutableInteractionSource() }
    val pressed by source.collectIsPressedAsState()
    Row(
        Modifier
            .graphicsLayer { scaleX = if (pressed) 0.96f else 1f; scaleY = scaleX }
            .clickable(interactionSource = source, indication = null, onClick = onClick)
            .padding(vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            Modifier
                .padding(end = 12.dp)
                .width(7.dp)
                .height(7.dp)
                .graphicsLayer { rotationZ = 45f }
                .background(if (selected) Ivory else Color.Transparent),
        )
        Text(
            label.uppercase(),
            color = if (selected) Ivory else Ivory.copy(alpha = 0.48f),
            fontFamily = DisplayFont,
            fontSize = 17.sp,
            letterSpacing = 3.sp,
        )
    }
}

@Composable
private fun LeaderPick(leader: LeaderDef, selected: Boolean, onClick: () -> Unit) {
    val source = remember { MutableInteractionSource() }
    val pressed by source.collectIsPressedAsState()
    Column(
        Modifier
            .fillMaxWidth()
            .graphicsLayer { alpha = if (pressed) 0.72f else 1f }
            .drawBehind {
                drawLine(
                    color = if (selected) Color(0xFFF4EFE6) else Color(0x47F4EFE6),
                    start = androidx.compose.ui.geometry.Offset(0f, 0f),
                    end = androidx.compose.ui.geometry.Offset(0f, size.height),
                    strokeWidth = 1.dp.toPx(),
                )
            }
            .clickable(interactionSource = source, indication = null, onClick = onClick)
            .padding(start = 11.dp, top = 2.dp, bottom = 2.dp),
    ) {
        Text(
            leader.name,
            color = if (selected) Ivory else Ivory.copy(alpha = 0.62f),
            fontFamily = DisplayFont,
            fontSize = 22.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        Text(leader.text, color = Ivory.copy(alpha = 0.62f), fontFamily = SansFont, fontSize = 12.sp, lineHeight = 16.sp)
    }
}

@Composable
fun BrassButton(label: String, enabled: Boolean = true, onClick: () -> Unit) {
    val art = LocalArt.current.bitmap("images/brush-bar.png")
    val source = remember { MutableInteractionSource() }
    val pressed by source.collectIsPressedAsState()
    Box(
        Modifier
            .graphicsLayer {
                scaleX = if (pressed && enabled) 0.97f else 1f
                scaleY = scaleX
                alpha = if (enabled) 1f else 0.4f
            }
            .height(43.dp)
            .clickable(enabled = enabled, interactionSource = source, indication = null, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Image(bitmap = art, contentDescription = null, modifier = Modifier.matchParentSize(), contentScale = ContentScale.FillBounds)
        Text(label, modifier = Modifier.padding(horizontal = 22.dp), color = Ivory, fontFamily = DisplayFont, fontSize = 22.sp)
    }
}

@Composable
fun RulesSheet(onClose: () -> Unit) {
    Box(Modifier.fillMaxSize().background(Color(0xCC080806)).clickable(onClick = onClose), contentAlignment = Alignment.Center) {
        Column(
            Modifier
                .fillMaxHeight(0.86f)
                .fillMaxWidth(0.62f)
                .widthIn(max = 640.dp)
                .background(Color(0xF00A0B0D))
                .border(1.dp, Ivory.copy(alpha = 0.28f))
                .padding(18.dp)
                .clickable(onClick = {}),
        ) {
            Text("Как держать знамя", color = Ivory, fontFamily = DisplayFont, fontSize = 32.sp)
            Text("Коротко о дуэли, без строевого устава.", color = IvoryDim, fontFamily = SansFont, fontSize = 14.sp)
            Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(top = 10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                RULES.forEach { rule ->
                    Text(rule.title, color = Ivory, fontFamily = DisplayFont, fontSize = 22.sp)
                    Text(rule.body, color = IvoryDim, fontFamily = SansFont, fontSize = 14.sp, lineHeight = 18.sp)
                }
                Text("Четыре знамени", color = Ivory, fontFamily = DisplayFont, fontSize = 22.sp)
                listOf(FactionId.North, FactionId.Crown, FactionId.Forest, FactionId.Pack).forEach { id ->
                    val info = FACTIONS.getValue(id)
                    Text("${info.name}. ${info.passive}", color = IvoryDim, fontFamily = SansFont, fontSize = 14.sp)
                }
            }
        }
    }
}
