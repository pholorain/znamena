"use client"

import { useRef } from "react"
import { portraits } from "@/components/game/portraits"
import { Shield } from "@/components/game/sprites"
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
  onHold,
  testId,
}: {
  defId: string
  power?: number
  linger?: boolean
  hot?: boolean
  lifted?: boolean
  size?: "hand" | "board" | "focus"
  onClick?: () => void
  onInspect?: () => void
  onHold?: () => void
  testId?: string
}) {
  const card = defOf(defId)
  const shown = power ?? card.power
  const special = !isUnit(card)
  const color = card.faction === "neutral" ? "#c8b48a" : FACTIONS[card.faction].color
  const label = tags(card)[0]
  const held = useRef(false)
  const timer = useRef<number | null>(null)
  const origin = useRef({ x: 0, y: 0 })

  function clearTimer() {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = null
  }

  return (
    <button
      type="button"
      data-testid={testId}
      className={cn(
        "card-face",
        size === "hand" ? "card-hand" : size === "focus" ? "card-focus" : "card-board",
        card.hero && "is-hero",
        special && "is-special",
        hot && "is-hot",
        lifted && "is-lifted",
      )}
      onPointerDown={(event) => {
        if (event.button !== 0 || !onHold) return
        held.current = false
        origin.current = { x: event.clientX, y: event.clientY }
        clearTimer()
        timer.current = window.setTimeout(() => {
          held.current = true
          onHold()
        }, 380)
      }}
      onPointerMove={(event) => {
        if (Math.hypot(event.clientX - origin.current.x, event.clientY - origin.current.y) > 12) clearTimer()
      }}
      onPointerUp={clearTimer}
      onPointerCancel={clearTimer}
      onContextMenu={(event) => event.preventDefault()}
      onClick={() => {
        if (held.current) {
          held.current = false
          return
        }
        onClick?.()
      }}
      onMouseEnter={onInspect}
      onFocus={onInspect}
    >
      <img src={portraits[card.mark].src} alt="" className="card-art" draggable={false} />
      <span key={shown} className="card-gem" style={{ borderColor: color }}>
        <span>{shown === 0 ? "·" : shown}</span>
      </span>
      {power !== undefined && power !== card.power ? <span className="card-was">{card.power}</span> : null}
      {linger ? <span className="card-linger">остался</span> : null}
      <span className="card-name">{card.name}</span>
      {label ? <span className="card-tag">{label}</span> : null}
    </button>
  )
}

export function CardBack({ factionColor }: { factionColor: string }) {
  return (
    <span className="card-back" style={{ color: factionColor }} aria-hidden>
      <Shield color={factionColor} className="card-mark" />
    </span>
  )
}
