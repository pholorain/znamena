package io.github.pholorain.znamena.ui

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import io.github.pholorain.znamena.R
import io.github.pholorain.znamena.engine.FACTIONS
import io.github.pholorain.znamena.engine.FactionId

val Ink = Color(0xFF120C09)
val Brass = Color(0xFFE0C17A)
val BrassDeep = Color(0xFFA68442)
val Ivory = Color(0xFFF3E6C8)
val IvoryDim = Color(0xFFCBBD9E)
val Felt = Color(0xFF14201B)

val DisplayFont = FontFamily(Font(R.font.cormorant_garamond, FontWeight.SemiBold))

val SansFont = FontFamily(Font(R.font.manrope, FontWeight.Medium))

val CardFont = FontFamily(Font(R.font.oswald, FontWeight.Medium))

fun factionColor(id: FactionId): Color {
    if (id == FactionId.Neutral) return Brass
    return Color(0xFF000000 or FACTIONS.getValue(id).color)
}

val SHORT_NAME = mapOf(
    FactionId.North to "Дозор",
    FactionId.Crown to "Корона",
    FactionId.Forest to "Союз",
    FactionId.Pack to "Стая",
)
