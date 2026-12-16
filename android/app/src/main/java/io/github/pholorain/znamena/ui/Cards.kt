package io.github.pholorain.znamena.ui

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.pholorain.znamena.engine.defOf
import io.github.pholorain.znamena.engine.tags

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
    onClick: (() -> Unit)? = null,
    onInspect: (() -> Unit)? = null,
) {
    val card = defOf(defId)
    val shown = power ?: card.power
    val mark = if (shown == 0) "–" else shown.toString()
    val label = tags(card).firstOrNull()
    val art = LocalArt.current.bitmap(portraitAsset(card.faction, card.mark))
    val shape = RoundedCornerShape(5.dp)
    val height = width / 0.72f
    Box(
        modifier
            .offset(y = if (lifted) (-10).dp else 0.dp)
            .width(width)
            .height(height)
            .clip(shape)
            .background(Ink)
            .border(if (hot) 2.dp else 1.dp, if (hot) Brass else factionColor(card.faction).copy(alpha = 0.85f), shape)
            .combinedClickable(
                onClick = { onClick?.invoke() },
                onLongClick = onInspect,
            ),
    ) {
        Image(bitmap = art, contentDescription = card.name, modifier = Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
        Box(
            Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        0f to Color.Transparent,
                        0.55f to Color.Transparent,
                        1f to Color(0xE6110C08),
                    ),
                ),
        )
        Text(
            mark,
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(3.dp)
                .background(Color(0xCC120C09), RoundedCornerShape(3.dp))
                .padding(horizontal = 4.dp, vertical = 1.dp),
            color = Brass,
            fontFamily = CardFont,
            fontWeight = FontWeight.Bold,
            fontSize = (width.value * 0.22f).sp,
        )
        Column(Modifier.align(Alignment.BottomCenter).padding(horizontal = 3.dp, vertical = 3.dp)) {
            if (label != null) {
                Text(
                    label,
                    color = Ink,
                    fontFamily = SansFont,
                    fontSize = (width.value * 0.13f).coerceAtLeast(8f).sp,
                    modifier = Modifier
                        .align(Alignment.CenterHorizontally)
                        .background(Brass, RoundedCornerShape(2.dp))
                        .padding(horizontal = 3.dp),
                    maxLines = 1,
                )
            }
            Text(
                card.name,
                color = Ivory,
                fontFamily = CardFont,
                fontSize = (width.value * 0.14f).coerceAtLeast(8f).sp,
                lineHeight = (width.value * 0.15f).coerceAtLeast(9f).sp,
                textAlign = TextAlign.Center,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.align(Alignment.CenterHorizontally),
            )
        }
        if (linger) {
            Text(
                "остался",
                modifier = Modifier.align(Alignment.Center).background(Color(0xCC120C09)).padding(horizontal = 4.dp),
                color = Brass,
                fontFamily = SansFont,
                fontSize = 9.sp,
            )
        }
    }
}

@Composable
fun CardBack(width: Dp, modifier: Modifier = Modifier) {
    val shape = RoundedCornerShape(4.dp)
    Box(
        modifier
            .width(width)
            .height(width / 0.72f)
            .clip(shape)
            .background(Brush.verticalGradient(listOf(Color(0xFF3A3126), Color(0xFF14110E))))
            .border(1.dp, BrassDeep, shape),
        contentAlignment = Alignment.Center,
    ) {
        Text("⚑", color = Brass, fontSize = (width.value * 0.38f).sp)
    }
}
