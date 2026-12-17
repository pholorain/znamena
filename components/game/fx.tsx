"use client"

import { useEffect, useRef } from "react"
import { rowPower } from "@/lib/engine"
import type { GameState, RowId, Side } from "@/lib/types"

type Puff = {
  x: number
  y: number
  r: number
  vx: number
  vy: number
  life: number
  max: number
  color: string
  kind: "smoke" | "ember" | "spark" | "text"
  text?: string
}

function fieldWeather(state: GameState): "frost" | "fog" {
  for (const line of state.log) {
    if (line.startsWith("Туман")) return "fog"
    if (line.startsWith("Мороз")) return "frost"
  }
  return "frost"
}

export function weatherWord(state: GameState, row: RowId): string | null {
  if (!state.weather[row]) return null
  if (row === "siege") return "ливень"
  return fieldWeather(state) === "fog" ? "туман" : "стужа"
}

export function FogCanvas({ phase }: { phase: "in" | "out" }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    let frame = 0
    let alive = true
    const puffs: Puff[] = []
    const seed = () => {
      puffs.length = 0
      const width = canvas.width
      const height = canvas.height
      for (let index = 0; index < 54; index += 1) {
        const edge = index % 4
        const x = edge === 0 ? Math.random() * width * 0.22 : edge === 1 ? width - Math.random() * width * 0.22 : Math.random() * width
        const y = edge === 2 ? Math.random() * height * 0.22 : edge === 3 ? height - Math.random() * height * 0.22 : Math.random() * height
        const ember = index % 7 === 0
        puffs.push({
          x,
          y,
          r: ember ? 6 + Math.random() * 10 : 46 + Math.random() * 110,
          vx: (width / 2 - x) * 0.012,
          vy: (height / 2 - y) * 0.012,
          life: 0,
          max: 1,
          color: ember ? "ember" : "smoke",
          kind: ember ? "ember" : "smoke",
        })
      }
    }
    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
      seed()
    }
    resize()
    window.addEventListener("resize", resize)
    const draw = () => {
      if (!alive) return
      frame += 1
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const cover = phase === "in" ? Math.min(1, frame / 32) : Math.max(0, 1 - frame / 42)
      ctx.fillStyle = `rgba(4, 3, 2, ${0.42 * cover})`
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      const pull = phase === "in" ? 1 : -1.05
      for (const puff of puffs) {
        puff.x += puff.vx * pull + Math.sin(frame * 0.09 + puff.r) * 0.7
        puff.y += puff.vy * pull + Math.cos(frame * 0.07 + puff.x * 0.01) * 0.55
        const alpha = cover * (puff.kind === "ember" ? 0.9 : 0.62)
        const grad = ctx.createRadialGradient(puff.x, puff.y, 1, puff.x, puff.y, puff.r)
        if (puff.kind === "ember") {
          grad.addColorStop(0, `rgba(255, 196, 92, ${alpha})`)
          grad.addColorStop(0.4, `rgba(180, 72, 24, ${alpha * 0.45})`)
        } else {
          grad.addColorStop(0, `rgba(22, 18, 16, ${alpha})`)
          grad.addColorStop(0.45, `rgba(8, 7, 6, ${alpha * 0.7})`)
        }
        grad.addColorStop(1, "rgba(0,0,0,0)")
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(puff.x, puff.y, puff.r, 0, Math.PI * 2)
        ctx.fill()
      }
      requestAnimationFrame(draw)
    }
    draw()
    return () => {
      alive = false
      window.removeEventListener("resize", resize)
    }
  }, [phase])
  return <canvas ref={ref} className="fx-fog" aria-hidden />
}

export function BoardFx({ state }: { state: GameState }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const stateRef = useRef(state)
  const puffs = useRef<Puff[]>([])
  const seen = useRef(new Set<string>())
  const powers = useRef(new Map<string, number>())
  const logHead = useRef<string | null>(null)

  useEffect(() => {
    stateRef.current = state
  })

  useEffect(() => {
    const canvas = ref.current
    const host = canvas?.parentElement
    if (!canvas || !host) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    let alive = true
    let frame = 0
    const resize = () => {
      const box = host.getBoundingClientRect()
      canvas.width = Math.max(1, Math.floor(box.width))
      canvas.height = Math.max(1, Math.floor(box.height))
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    const draw = () => {
      if (!alive) return
      frame += 1
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const portrait = window.matchMedia("(orientation: portrait)").matches
      if (portrait) {
        const current = stateRef.current
        const hostBox = host.getBoundingClientRect()
        host.querySelectorAll<HTMLElement>(".row-plate").forEach((row) => {
          const box = row.getBoundingClientRect()
          const x = box.left - hostBox.left
          const y = box.top - hostBox.top
          const id = row.dataset.testid ?? ""
          const field = id.includes("field") && current.weather.field
          const siege = id.includes("siege") && current.weather.siege
          if (field && fieldWeather(current) === "frost") {
            const glow = ctx.createLinearGradient(x, y, x, y + box.height)
            glow.addColorStop(0, "rgba(176, 214, 240, 0.16)")
            glow.addColorStop(1, "rgba(176, 214, 240, 0)")
            ctx.fillStyle = glow
            ctx.fillRect(x, y, box.width, box.height)
            for (let i = 0; i < 9; i += 1) {
              const px = x + ((frame * 0.55 + i * 41) % box.width)
              const py = y + ((Math.sin(frame * 0.03 + i) * 0.5 + 0.5) * box.height)
              ctx.fillStyle = i % 2 === 0 ? "rgba(236, 248, 255, 0.9)" : "rgba(186, 220, 245, 0.75)"
              ctx.beginPath()
              ctx.moveTo(px, py - 5)
              ctx.lineTo(px + 1.4, py - 1.2)
              ctx.lineTo(px + 5, py)
              ctx.lineTo(px + 1.4, py + 1.2)
              ctx.lineTo(px, py + 5)
              ctx.lineTo(px - 1.4, py + 1.2)
              ctx.lineTo(px - 5, py)
              ctx.lineTo(px - 1.4, py - 1.2)
              ctx.closePath()
              ctx.fill()
            }
          }
          if (field && fieldWeather(current) === "fog") {
            for (let i = 0; i < 3; i += 1) {
              const px = x + ((frame * 0.35 + i * 70) % (box.width + 40)) - 20
              const py = y + box.height * (0.3 + i * 0.2)
              const grad = ctx.createRadialGradient(px, py, 4, px, py, 36)
              grad.addColorStop(0, "rgba(198, 204, 208, 0.28)")
              grad.addColorStop(1, "rgba(198, 204, 208, 0)")
              ctx.fillStyle = grad
              ctx.beginPath()
              ctx.ellipse(px, py, 36, 14, 0, 0, Math.PI * 2)
              ctx.fill()
            }
          }
          if (siege) {
            ctx.strokeStyle = "rgba(190, 214, 230, 0.45)"
            ctx.lineWidth = 1
            for (let i = 0; i < 8; i += 1) {
              const px = x + ((i * 41 + frame * 7) % box.width)
              const py = y + ((frame * 5 + i * 13) % box.height)
              ctx.beginPath()
              ctx.moveTo(px, py)
              ctx.lineTo(px - 7, py + 16)
              ctx.stroke()
              if ((frame + i) % 18 === 0) {
                ctx.beginPath()
                ctx.arc(px - 7, y + box.height - 4, 3 + ((frame + i) % 5), 0, Math.PI * 2)
                ctx.stroke()
              }
            }
          }
          if (row.classList.contains("is-horn")) {
            const pulse = 0.12 + Math.sin(frame * 0.12) * 0.06
            const grad = ctx.createRadialGradient(x + box.width / 2, y + box.height * 0.7, 4, x + box.width / 2, y + box.height / 2, box.width * 0.45)
            grad.addColorStop(0, `rgba(232, 186, 84, ${pulse + 0.12})`)
            grad.addColorStop(1, "rgba(232, 186, 84, 0)")
            ctx.fillStyle = grad
            ctx.fillRect(x, y, box.width, box.height)
            if (frame % 6 === 0) {
              puffs.current.push({
                x: x + Math.random() * box.width,
                y: y + box.height * 0.7,
                r: 2 + Math.random() * 3,
                vx: (Math.random() - 0.5) * 0.4,
                vy: -0.6 - Math.random() * 0.6,
                life: 0,
                max: 36,
                color: "rgba(244, 196, 92, ALPHA)",
                kind: "ember",
              })
            }
          }
        })
        puffs.current = puffs.current.filter((puff) => puff.life < puff.max)
        for (const puff of puffs.current) {
          puff.life += 1
          puff.x += puff.vx
          puff.y += puff.vy
          const alpha = 1 - puff.life / puff.max
          if (puff.kind === "text" && puff.text) {
            ctx.font = "700 18px Georgia, serif"
            ctx.fillStyle = `rgba(243, 212, 138, ${alpha})`
            ctx.fillText(puff.text, puff.x, puff.y)
            continue
          }
          const grad = ctx.createRadialGradient(puff.x, puff.y, 0, puff.x, puff.y, Math.max(puff.r, 1))
          grad.addColorStop(0, puff.color.replace("ALPHA", alpha.toFixed(3)))
          grad.addColorStop(1, "rgba(0,0,0,0)")
          ctx.fillStyle = grad
          ctx.beginPath()
          ctx.arc(puff.x, puff.y, puff.r, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      requestAnimationFrame(draw)
    }
    draw()
    return () => {
      alive = false
      observer.disconnect()
    }
  }, [])

  useEffect(() => {
    const canvas = ref.current
    const host = canvas?.parentElement
    if (!host || !window.matchMedia("(orientation: portrait)").matches) return
    const hostBox = host.getBoundingClientRect()
    const burst = (x: number, y: number, color: string, count: number) => {
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2
        const speed = 0.5 + Math.random() * 2.1
        puffs.current.push({
          x,
          y,
          r: 3 + Math.random() * 7,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.3,
          life: 0,
          max: 22 + Math.random() * 16,
          color,
          kind: "spark",
        })
      }
    }
    const ids = new Set<string>()
    ;(["player", "opponent"] as Side[]).forEach((side) => {
      ;(["field", "siege"] as RowId[]).forEach((row) => {
        const power = rowPower(state, side, row)
        const key = `${side}-${row}`
        const prev = powers.current.get(key)
        if (prev != null && prev !== power) {
          const rowEl = host.querySelector<HTMLElement>(`[data-testid="row-${side}-${row}"]`)
          if (rowEl) {
            const box = rowEl.getBoundingClientRect()
            puffs.current.push({
              x: box.right - hostBox.left - 18,
              y: box.top - hostBox.top + 16,
              r: 0,
              vx: 0.15,
              vy: -0.55,
              life: 0,
              max: 50,
              color: "",
              kind: "text",
              text: `${power - prev > 0 ? "+" : ""}${power - prev}`,
            })
          }
        }
        powers.current.set(key, power)
        for (const card of state.rows[side][row].cards) {
          ids.add(card.instanceId)
          if (seen.current.size > 0 && !seen.current.has(card.instanceId)) {
            const node = host.querySelector<HTMLElement>(`[data-card="${card.instanceId}"]`)
            if (node) {
              const box = node.getBoundingClientRect()
              burst(box.left - hostBox.left + box.width / 2, box.top - hostBox.top + box.height / 2, "rgba(214, 176, 96, ALPHA)", 12)
            }
          }
        }
      })
    })
    seen.current = ids
    const head = state.log[0] ?? null
    if (logHead.current != null && head && head !== logHead.current) {
      const added: string[] = []
      for (const line of state.log) {
        if (line === logHead.current) break
        added.push(line)
      }
      const text = added.join(" ")
      if (text.includes("Кара")) {
        host.querySelectorAll<HTMLElement>(".arena-half").forEach((node) => {
          const box = node.getBoundingClientRect()
          burst(box.left - hostBox.left + box.width / 2, box.top - hostBox.top + box.height / 2, "rgba(220, 64, 28, ALPHA)", 18)
        })
      }
      if (text.includes("рог") || text.includes("плащ") || text.includes("зовёт")) {
        const box = host.getBoundingClientRect()
        burst(box.width / 2, box.height / 2, "rgba(236, 204, 120, ALPHA)", 22)
      }
    }
    logHead.current = head
  }, [state])

  return <canvas ref={ref} className="fx-board" aria-hidden />
}
