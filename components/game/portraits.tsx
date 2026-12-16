import type { StaticImageData } from "next/image"
import type { FactionId, Mark } from "@/lib/types"
import crownBow from "./art/crown-bow.jpg"
import crownCatapult from "./art/crown-catapult.jpg"
import crownCrown from "./art/crown-crown.jpg"
import crownMask from "./art/crown-mask.jpg"
import crownPike from "./art/crown-pike.jpg"
import crownSkull from "./art/crown-skull.jpg"
import forestBow from "./art/forest-bow.jpg"
import forestCatapult from "./art/forest-catapult.jpg"
import forestCup from "./art/forest-cup.jpg"
import forestLeaf from "./art/forest-leaf.jpg"
import forestPike from "./art/forest-pike.jpg"
import forestTower from "./art/forest-tower.jpg"
import forestWolf from "./art/forest-wolf.jpg"
import neutralBanner from "./art/neutral-banner.jpg"
import neutralHorn from "./art/neutral-horn.jpg"
import neutralMask from "./art/neutral-mask.jpg"
import neutralSkull from "./art/neutral-skull.jpg"
import neutralStorm from "./art/neutral-storm.jpg"
import northBanner from "./art/north-banner.jpg"
import northBow from "./art/north-bow.jpg"
import northCatapult from "./art/north-catapult.jpg"
import northCrown from "./art/north-crown.jpg"
import northCup from "./art/north-cup.jpg"
import northPike from "./art/north-pike.jpg"
import northTower from "./art/north-tower.jpg"
import packCatapult from "./art/pack-catapult.jpg"
import packCrown from "./art/pack-crown.jpg"
import packPike from "./art/pack-pike.jpg"
import packRaven from "./art/pack-raven.jpg"
import packSkull from "./art/pack-skull.jpg"
import packStorm from "./art/pack-storm.jpg"
import packTower from "./art/pack-tower.jpg"
import packWolf from "./art/pack-wolf.jpg"

const sheets: Record<FactionId | "neutral", Partial<Record<Mark, StaticImageData>>> = {
  north: {
    pike: northPike,
    bow: northBow,
    catapult: northCatapult,
    banner: northBanner,
    cup: northCup,
    crown: northCrown,
    tower: northTower,
  },
  crown: {
    mask: crownMask,
    pike: crownPike,
    bow: crownBow,
    catapult: crownCatapult,
    skull: crownSkull,
    crown: crownCrown,
  },
  forest: {
    bow: forestBow,
    wolf: forestWolf,
    cup: forestCup,
    leaf: forestLeaf,
    pike: forestPike,
    catapult: forestCatapult,
    tower: forestTower,
  },
  pack: {
    wolf: packWolf,
    raven: packRaven,
    tower: packTower,
    skull: packSkull,
    crown: packCrown,
    pike: packPike,
    catapult: packCatapult,
    storm: packStorm,
  },
  neutral: {
    storm: neutralStorm,
    banner: neutralBanner,
    horn: neutralHorn,
    skull: neutralSkull,
    mask: neutralMask,
  },
}

export function portraitFor(faction: FactionId | "neutral", mark: Mark): StaticImageData {
  return sheets[faction][mark] ?? sheets.neutral[mark] ?? northPike
}
