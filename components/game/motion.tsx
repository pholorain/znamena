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
      if (Math.abs(dy) > 20) fly(node, old, place(node), live.current)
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
      const deck = host.querySelector(".draw-deck")?.getBoundingClientRect()
      const stagger = fresh.length >= 4
      fresh.forEach((node, index) => {
        const box = place(node)
        if (node.dataset.where === "hand" && deck) {
          fly(node, deck, box, live.current, { flip: true, delay: stagger ? index * 90 : 0 })
          return
        }
        if (node.dataset.where === "board" && node.dataset.owner === "opponent" && pile) {
          fly(node, pile, box, live.current, { flip: true, delay: index * 70 })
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

    let alive = true
    queueMicrotask(() => {
      if (alive) prev.current = next
    })
    return () => {
      alive = false
      for (const anim of live.current) anim.cancel()
      live.current = []
      host.querySelectorAll<HTMLElement>("[data-card]").forEach((node) => {
        node.style.opacity = ""
      })
    }
  }, [signature, root])
}

function place(node: HTMLElement) {
  const box = node.getBoundingClientRect()
  const width = node.offsetWidth
  const height = node.offsetHeight
  return new DOMRect(box.left + box.width / 2 - width / 2, box.top + box.height / 2 - height / 2, width, height)
}

function fly(
  node: HTMLElement,
  from: DOMRect,
  to: DOMRect,
  bucket: Animation[],
  options: { flip?: boolean; delay?: number } = {},
) {
  const stage = document.createElement("div")
  stage.style.position = "fixed"
  stage.style.inset = "0"
  stage.style.perspective = "900px"
  stage.style.pointerEvents = "none"
  stage.style.zIndex = "36"
  const ghost = node.cloneNode(true) as HTMLElement
  ghost.removeAttribute("data-card")
  ghost.removeAttribute("data-where")
  ghost.style.position = "absolute"
  ghost.style.margin = "0"
  ghost.style.width = `${to.width}px`
  ghost.style.height = `${to.height}px`
  ghost.style.transformOrigin = "center center"
  ghost.style.transformStyle = "preserve-3d"
  if (options.flip) {
    ghost.querySelectorAll<HTMLElement>(".card-face").forEach((face) => {
      face.style.backfaceVisibility = "hidden"
      face.style.transform = "translateZ(1px)"
    })
    const back = document.createElement("span")
    back.className = "fly-back"
    ghost.appendChild(back)
  }
  stage.appendChild(ghost)
  document.body.appendChild(stage)
  node.style.opacity = "0"
  const sx = Math.max(from.width, 8) / Math.max(to.width, 8)
  const sy = Math.max(from.height, 8) / Math.max(to.height, 8)
  const fromCx = from.left + from.width / 2
  const toCx = to.left + to.width / 2
  const fromCy = from.top + from.height / 2
  const toCy = to.top + to.height / 2
  const at = (cx: number, cy: number) => ({ left: `${cx - to.width / 2}px`, top: `${cy - to.height / 2}px` })
  const arc = at((fromCx + toCx) / 2, Math.min(fromCy, toCy) - 64)
  const turn = options.flip ? " rotateY(180deg)" : ""
  const half = options.flip ? " rotateY(90deg)" : ""
  const anim = ghost.animate(
    [
      { ...at(fromCx, fromCy), transform: `scale(${sx}, ${sy})${turn}` },
      { ...arc, transform: `scale(${(sx + 1) / 2}, ${(sy + 1) / 2})${half}`, offset: 0.46 },
      { ...at(toCx, toCy), transform: "scale(1.04, 1.04) rotateY(0deg)", offset: 0.82 },
      { ...at(toCx, toCy), transform: "scale(1, 1) rotateY(0deg)" },
    ],
    { duration: options.flip ? 680 : 560, delay: options.delay ?? 0, easing: EASE, fill: "both" },
  )
  const done = () => {
    stage.remove()
    node.style.opacity = ""
  }
  anim.onfinish = done
  anim.oncancel = done
  bucket.push(anim)
}
