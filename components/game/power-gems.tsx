import type { StaticImageData } from "next/image"
import type { FactionId } from "@/lib/types"
import digit0 from "./art/digit-0.png"
import digit1 from "./art/digit-1.png"
import digit2 from "./art/digit-2.png"
import digit3 from "./art/digit-3.png"
import digit4 from "./art/digit-4.png"
import digit5 from "./art/digit-5.png"
import digit6 from "./art/digit-6.png"
import digit7 from "./art/digit-7.png"
import digit8 from "./art/digit-8.png"
import digit9 from "./art/digit-9.png"
import plateCrown from "./art/plate-crown.png"
import plateForest from "./art/plate-forest.png"
import plateNeutral from "./art/plate-neutral.png"
import plateNorth from "./art/plate-north.png"
import platePack from "./art/plate-pack.png"

const digits: Record<string, StaticImageData> = {
  "0": digit0,
  "1": digit1,
  "2": digit2,
  "3": digit3,
  "4": digit4,
  "5": digit5,
  "6": digit6,
  "7": digit7,
  "8": digit8,
  "9": digit9,
}

const plates: Record<FactionId | "neutral", StaticImageData> = {
  north: plateNorth,
  crown: plateCrown,
  forest: plateForest,
  pack: platePack,
  neutral: plateNeutral,
}

export function PowerGem({ value, faction }: { value: number; faction: FactionId | "neutral" }) {
  const text = String(Math.max(0, Math.round(value)))
  return (
    <span className="card-gem" aria-hidden>
      <img src={plates[faction].src} alt="" className="card-gem-plate" draggable={false} />
      <span className="card-gem-num">
        {[...text].map((digit, index) => (
          <img key={`${text}-${index}`} src={digits[digit].src} alt="" draggable={false} />
        ))}
      </span>
    </span>
  )
}
