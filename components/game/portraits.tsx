import type { StaticImageData } from "next/image"
import type { Mark } from "@/lib/types"
import banner from "./art/banner.jpg"
import bow from "./art/bow.jpg"
import catapult from "./art/catapult.jpg"
import crown from "./art/crown.jpg"
import cup from "./art/cup.jpg"
import horn from "./art/horn.jpg"
import leaf from "./art/leaf.jpg"
import mask from "./art/mask.jpg"
import pike from "./art/pike.jpg"
import raven from "./art/raven.jpg"
import skull from "./art/skull.jpg"
import storm from "./art/storm.jpg"
import tower from "./art/tower.jpg"
import wolf from "./art/wolf.jpg"

export const portraits: Record<Mark, StaticImageData> = {
  pike,
  bow,
  tower,
  wolf,
  mask,
  cup,
  crown,
  storm,
  horn,
  leaf,
  banner,
  skull,
  raven,
  catapult,
}
