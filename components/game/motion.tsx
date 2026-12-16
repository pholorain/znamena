"use client"

import { useLayoutEffect, useRef, type RefObject } from "react"

const EASE = "cubic-bezier(.22, .82, .2, 1)"

function reduced() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

export function useCardMotions(root: RefObject<HTMLElement | null>, signature: string) {
  const prev = useRef(new Map<string, DOMRect>())
  const live = useRef<Animation[]>([])

  useLayoutEffect(() => {
    const host = root.current
    if (!host) return
    const nodes = [...host.querySelectorAll<HTMLElement>("[data-card]")]
    const next = new Map<string, DOMRect>()
    const fresh: HTMLElement[] = []

    for (const node of nodes) {
      const id = node.dataset.card
      if (!id) continue
      const box = node.getBoundingClientRect()
      const old = prev.current.get(id)
      next.set(id, box)
      if (reduced()) continue
      if (!old) {
        fresh.push(node)
        continue
      }
      const dx = old.left - box.left
      const dy = old.top - box.top
      if (Math.hypot(dx, dy) < 3 && Math.abs(old.width - box.width) < 3) continue
      if (Math.abs(dy) > 20) fly(node, old, box, live.current)
      else {
        live.current.push(
          node.animate(
            [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }],
            { duration: 380, easing: EASE },
          ),
        )
      }
    }

    if (!reduced() && fresh.length) {
      const pile = host.querySelector(".foe-hand .card-back")?.getBoundingClientRect()
      const deck = host.querySelector(".round-meta")?.getBoundingClientRect()
      const stagger = fresh.length >= 4
      fresh.forEach((node, index) => {
        const box = node.getBoundingClientRect()
        const origin =
          !stagger && node.dataset.where === "board" && node.dataset.owner === "opponent" && pile
            ? pile
            : !stagger && node.dataset.where === "hand" && deck
              ? deck
              : null
        if (origin) {
          fly(node, origin, box, live.current)
          return
        }
        live.current.push(
          node.animate(
            [
              { opacity: 0, transform: "translateY(18px) scale(.92)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 460, delay: stagger ? index * 46 : 0, easing: EASE, fill: "backwards" },
          ),
        )
      })
    }

    prev.current = next
    return () => {
      for (const anim of live.current) anim.cancel()
      live.current = []
      host.querySelectorAll<HTMLElement>("[data-card]").forEach((node) => {
        node.style.opacity = ""
      })
    }
  }, [signature, root])
}

function fly(node: HTMLElement, from: DOMRect, to: DOMRect, bucket: Animation[]) {
  const ghost = node.cloneNode(true) as HTMLElement
  ghost.removeAttribute("data-card")
  ghost.style.position = "fixed"
  ghost.style.left = "0"
  ghost.style.top = "0"
  ghost.style.margin = "0"
  ghost.style.width = `${to.width}px`
  ghost.style.height = `${to.height}px`
  ghost.style.zIndex = "36"
  ghost.style.pointerEvents = "none"
  ghost.style.transformOrigin = "top left"
  document.body.appendChild(ghost)
  node.style.opacity = "0"
  const sx = Math.max(from.width, 8) / Math.max(to.width, 8)
  const sy = Math.max(from.height, 8) / Math.max(to.height, 8)
  const arcX = (from.left + to.left) / 2
  const arcY = Math.min(from.top, to.top) - 48
  const anim = ghost.animate(
    [
      { transform: `translate(${from.left}px, ${from.top}px) scale(${sx}, ${sy})` },
      { transform: `translate(${arcX}px, ${arcY}px) scale(${(sx + 1) / 2}, ${(sy + 1) / 2})`, offset: 0.42 },
      { transform: `translate(${to.left}px, ${to.top}px) scale(1.05, 1.05)`, offset: 0.84 },
      { transform: `translate(${to.left}px, ${to.top}px) scale(1, 1)` },
    ],
    { duration: 560, easing: EASE },
  )
  const done = () => {
    ghost.remove()
    node.style.opacity = ""
  }
  anim.onfinish = done
  anim.oncancel = done
  bucket.push(anim)
}
