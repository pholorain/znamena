package io.github.pholorain.znamena.ui

import android.content.res.AssetManager
import android.graphics.BitmapFactory
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import io.github.pholorain.znamena.engine.FactionId
import io.github.pholorain.znamena.engine.Mark

class ArtStore(private val assets: AssetManager) {
    private val cache = HashMap<String, ImageBitmap>()

    fun bitmap(path: String): ImageBitmap = synchronized(cache) {
        cache.getOrPut(path) {
            assets.open(path).use { stream ->
                BitmapFactory.decodeStream(stream)?.asImageBitmap()
                    ?: error("unreadable image $path")
            }
        }
    }
}

val LocalArt = staticCompositionLocalOf<ArtStore> { error("ArtStore is missing") }

fun sceneAsset(faction: FactionId) = "images/bg-${faction.wire}.jpg"

fun heroAsset(faction: FactionId) = "images/hero-${faction.wire}.png"

fun portraitAsset(faction: FactionId, mark: Mark): String {
    val specific = "${faction.wire}-${mark.wire}"
    val neutral = "neutral-${mark.wire}"
    val name = when {
        specific in PORTRAITS -> specific
        neutral in PORTRAITS -> neutral
        else -> "north-pike"
    }
    return "images/$name.jpg"
}

private val Mark.wire: String
    get() = when (this) {
        Mark.Pike -> "pike"
        Mark.Bow -> "bow"
        Mark.Tower -> "tower"
        Mark.Wolf -> "wolf"
        Mark.Mask -> "mask"
        Mark.Cup -> "cup"
        Mark.Crown -> "crown"
        Mark.Storm -> "storm"
        Mark.Horn -> "horn"
        Mark.Leaf -> "leaf"
        Mark.Banner -> "banner"
        Mark.Skull -> "skull"
        Mark.Raven -> "raven"
        Mark.Catapult -> "catapult"
    }

private val PORTRAITS = setOf(
    "north-pike", "north-bow", "north-catapult", "north-banner", "north-cup", "north-crown", "north-tower",
    "crown-mask", "crown-pike", "crown-bow", "crown-catapult", "crown-skull", "crown-crown",
    "forest-bow", "forest-wolf", "forest-cup", "forest-leaf", "forest-pike", "forest-catapult", "forest-tower",
    "pack-wolf", "pack-raven", "pack-tower", "pack-skull", "pack-crown", "pack-pike", "pack-catapult", "pack-storm",
    "neutral-storm", "neutral-banner", "neutral-horn", "neutral-skull", "neutral-mask",
)
