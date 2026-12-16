import type { StaticImageData } from "next/image"
import type { FactionId } from "@/lib/types"
import bgCrown from "./art/bg-crown.jpg"
import bgForest from "./art/bg-forest.jpg"
import bgNorth from "./art/bg-north.jpg"
import bgPack from "./art/bg-pack.jpg"
import heroCrown from "./art/hero-crown.png"
import heroForest from "./art/hero-forest.png"
import heroNorth from "./art/hero-north.png"
import heroPack from "./art/hero-pack.png"

export const SCENE: Record<FactionId, StaticImageData> = {
  north: bgNorth,
  crown: bgCrown,
  forest: bgForest,
  pack: bgPack,
}

export const HERO: Record<FactionId, StaticImageData> = {
  north: heroNorth,
  crown: heroCrown,
  forest: heroForest,
  pack: heroPack,
}

export const STAGE_SHORT: Record<FactionId, string> = {
  north: "Дозор",
  crown: "Корона",
  forest: "Союз",
  pack: "Стая",
}
