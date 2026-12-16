package io.github.pholorain.znamena.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.pholorain.znamena.engine.FactionId
import io.github.pholorain.znamena.engine.defOf
import io.github.pholorain.znamena.engine.tags

private val PlayEase = CubicBezierEasing(0.22f, 0.82f, 0.2f, 1f)

fun lineColor(id: FactionId): Color = when (id) {
    FactionId.North -> Color(0xFF7EC8E3)
    FactionId.Crown -> Color(0xFFE06A78)
    FactionId.Forest -> Color(0xFF7DCE6A)
    FactionId.Pack -> Color(0xFFE0A15A)
    FactionId.Neutral -> Color(0xFFD4C4A0)
}

enum class CardEnter { Rise, FromDeck, FromAbove }

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun GameCard(
    defId: String,
    width: Dp,
    modifier: Modifier = Modifier,
    power: Int? = null,
    hot: Boolean = false,
    lifted: Boolean = false,
    linger: Boolean = false,
    board: Boolean = false,
    enter: CardEnter = CardEnter.Rise,
    onClick: (() -> Unit)? = null,
    onInspect: (() -> Unit)? = null,
) {
    val card = defOf(defId)
    val shown = power ?: card.power
    val line = when {
        power != null && card.power > 0 && shown > card.power -> Color(0xFFE8C56A)
        power != null && card.power > 0 && shown < card.power -> Color(0xFFE06A78)
        else -> lineColor(card.faction)
    }
    val mark = if (shown == 0) "–" else shown.toString()
    val art = LocalArt.current.bitmap(portraitAsset(card.faction, card.mark))
    val height = width / 0.74f
    val arrival = remember(defId, width) { Animatable(0f) }
    LaunchedEffect(defId, width) {
        arrival.snapTo(0f)
        arrival.animateTo(1f, tween(if (enter == CardEnter.FromDeck) 680 else 460, easing = PlayEase))
    }
    val lift = if (lifted) (-12).dp else 0.dp
    Box(
        modifier
            .offset(y = lift)
            .width(width)
            .height(height)
            .graphicsLayer {
                val p = arrival.value
                alpha = p
                val travel = (1f - p)
                translationY = when (enter) {
                    CardEnter.FromAbove -> travel * -28f
                    else -> travel * 22f
                }
                scaleX = 0.9f + 0.1f * p
                scaleY = scaleX
                if (enter == CardEnter.FromDeck) rotationY = travel * 180f
                transformOrigin = TransformOrigin(0.5f, 1f)
                cameraDistance = 12f * density
            }
            .clip(RoundedCornerShape(if (board) 3.dp else 4.dp))
            .background(Color(0xFF070707))
            .border(
                width = if (hot) 2.dp else if (board) 2.dp else 3.dp,
                color = if (hot) Brass else Color(0xFF070707),
                shape = RoundedCornerShape(if (board) 3.dp else 4.dp),
            )
            .combinedClickable(onClick = { onClick?.invoke() }, onLongClick = onInspect),
    ) {
        Image(bitmap = art, contentDescription = card.name, modifier = Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
        Box(
            Modifier
                .align(Alignment.TopStart)
                .padding(0.dp)
                .width(if (board) 16.dp else 26.dp)
                .height(if (board) 14.dp else 22.dp)
                .background(line),
            contentAlignment = Alignment.Center,
        ) {
            Text(mark, color = Color(0xFF111111), fontFamily = CardFont, fontWeight = FontWeight.Bold, fontSize = if (board) 9.sp else 14.sp)
        }
        Box(
            Modifier
                .align(Alignment.BottomEnd)
                .padding(2.dp)
                .background(Color(0xFF0C0C0C))
                .padding(horizontal = 3.dp, vertical = 1.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(mark, color = line, fontFamily = CardFont, fontWeight = FontWeight.Bold, fontSize = if (board) 8.sp else 11.sp)
        }
        if (!board) {
            val label = tags(card).firstOrNull()
            if (label != null) {
                Text(
                    label.uppercase(),
                    modifier = Modifier.align(Alignment.BottomStart).padding(start = 3.dp, bottom = 3.dp, end = 18.dp),
                    color = Color.White,
                    fontFamily = CardFont,
                    fontSize = 8.sp,
                    letterSpacing = 0.6.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        if (linger) {
            Text(
                "остался",
                modifier = Modifier.align(Alignment.Center).background(Brass).padding(horizontal = 3.dp),
                color = Ink,
                fontFamily = SansFont,
                fontSize = 8.sp,
            )
        }
    }
}

@Composable
fun CardBack(width: Dp, modifier: Modifier = Modifier) {
    Box(
        modifier
            .width(width)
            .height(width / 0.72f)
            .background(Color(0xFF14110E))
            .border(1.dp, BrassDeep),
        contentAlignment = Alignment.Center,
    ) {
        Text("⚑", color = Brass, fontSize = (width.value * 0.34f).sp)
    }
}
