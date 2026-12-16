"use client"

import { useRef } from "react"
import { portraitFor } from "@/components/game/portraits"
import { Shield } from "@/components/game/sprites"
import { defOf, isUnit, tags } from "@/lib/catalog"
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
  onRelease,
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
  onRelease?: () => void
  testId?: string
}) {
  const card = defOf(defId)
  const shown = power ?? card.power
  const special = !isUnit(card)
  const label = tags(card)[0]
  const held = useRef(false)
  const timer = useRef<number | null>(null)
  const origin = useRef({ x: 0, y: 0 })
  const downAt = useRef(0)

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
        `is-${card.faction}`,
        size === "hand" ? "card-hand" : size === "focus" ? "card-focus" : "card-board",
        card.hero && "is-hero",
        special && "is-special",
        hot && "is-hot",
        lifted && "is-lifted",
      )}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        downAt.current = Date.now()
        held.current = false
        event.currentTarget.classList.add("is-pressed")
        if (!onHold) return
        origin.current = { x: event.clientX, y: event.clientY }
        clearTimer()
        event.currentTarget.setPointerCapture(event.pointerId)
        timer.current = window.setTimeout(() => {
          held.current = true
          onInspect?.()
          onHold()
        }, 280)
      }}
      onPointerMove={(event) => {
        if (Math.hypot(event.clientX - origin.current.x, event.clientY - origin.current.y) > 12) clearTimer()
      }}
      onPointerUp={(event) => {
        const node = event.currentTarget
        node.classList.remove("is-pressed")
        node.blur()
        clearTimer()
        if (held.current) onRelease?.()
        if (node.hasPointerCapture(event.pointerId)) node.releasePointerCapture(event.pointerId)
      }}
      onPointerCancel={(event) => {
        event.currentTarget.classList.remove("is-pressed")
        clearTimer()
        if (held.current) onRelease?.()
      }}
      onContextMenu={(event) => event.preventDefault()}
      onClick={(event) => {
        const started = downAt.current
        const pressed = started ? Date.now() - started : 0
        downAt.current = 0
        if (held.current || (started && pressed > 240)) {
          event.preventDefault()
          event.stopPropagation()
          held.current = false
          return
        }
        onClick?.()
      }}
    >
      <img src={portraitFor(card.faction, card.mark).src} alt="" className="card-art" draggable={false} />
      <span className="card-sheet">
        <span className="card-rule" />
        <span className="card-power">{shown}</span>
        <span className="card-notch" />
        <span className="card-name">{card.name}</span>
        {label ? <span className="card-tag">{label}</span> : null}
        <span className="card-blurb">{card.flavor}</span>
        {linger ? <span className="card-linger">остался</span> : null}
      </span>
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
