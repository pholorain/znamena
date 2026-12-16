import { MarkIcon } from "@/components/game/marks"
import { FACTIONS, defOf, isUnit, tags } from "@/lib/catalog"
import { cn } from "@/lib/utils"

export function CardFace({
  defId,
  power,
  linger = false,
  hot = false,
  lifted = false,
  size = "board",
  onClick,
  onInspect,
  testId,
}: {
  defId: string
  power?: number
  linger?: boolean
  hot?: boolean
  lifted?: boolean
  size?: "hand" | "board"
  onClick?: () => void
  onInspect?: () => void
  testId?: string
}) {
  const card = defOf(defId)
  const shown = power ?? card.power
  const special = !isUnit(card)
  const color = card.faction === "neutral" ? "#c8b48a" : FACTIONS[card.faction].color
  const label = tags(card)[0]

  return (
    <button
      type="button"
      data-testid={testId}
      className={cn(
        "card-face",
        size === "hand" ? "card-hand" : "card-board",
        card.hero && "is-hero",
        special && "is-special",
        hot && "is-hot",
        lifted && "is-lifted",
      )}
      onClick={onClick}
      onMouseEnter={onInspect}
      onFocus={onInspect}
    >
      <span className="card-stripe" style={{ background: color }} />
      <span className="card-power">
        {shown === 0 ? label ?? "·" : shown}
        {power !== undefined && power !== card.power ? <small>{card.power}</small> : null}
      </span>
      {linger ? <span className="card-linger">остался</span> : null}
      <MarkIcon mark={card.mark} className="card-mark" />
      <span className="card-name">{card.name}</span>
      {label && shown !== 0 ? <span className="card-tag">{label}</span> : null}
    </button>
  )
}

export function CardBack({ factionColor }: { factionColor: string }) {
  return (
    <span className="card-back" style={{ color: factionColor }} aria-hidden>
      <MarkIcon mark="banner" className="card-mark" />
    </span>
  )
}
