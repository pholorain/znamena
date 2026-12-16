import type { CSSProperties } from "react"
import type { Mark } from "@/lib/types"

export function MarkIcon({ mark, className, style }: { mark: Mark; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 64 64" className={className} style={style} aria-hidden>
      <Icon mark={mark} />
    </svg>
  )
}

function Icon({ mark }: { mark: Mark }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const }
  switch (mark) {
    case "pike":
      return (
        <g {...common}>
          <path d="M32 8l6 12h-4v28h-4V20h-4L32 8z" fill="currentColor" stroke="none" />
          <path d="M18 34h28" />
        </g>
      )
    case "bow":
      return (
        <g {...common}>
          <path d="M20 12c14 8 14 32 0 40" />
          <path d="M20 12c-8 10-8 30 0 40" />
          <path d="M20 32h28M40 26l8 6-8 6" />
        </g>
      )
    case "tower":
      return (
        <g {...common}>
          <path d="M16 26h8V16h6v10h6V16h6v10h6v30H16V26z" />
          <path d="M28 56V42h8v14" />
        </g>
      )
    case "wolf":
      return (
        <g {...common}>
          <path d="M10 28l10-14 6 10 6-12 6 12 8-8 4 16c2 14-8 26-22 26S8 44 10 28z" />
          <path d="M26 40h4M36 40h4M28 48c3 3 7 3 10 0" />
        </g>
      )
    case "mask":
      return (
        <g {...common}>
          <path d="M8 28c6-8 12-8 16 0 2 6 2 10 0 14-4 6-12 6-16 0-2-4-2-8 0-14z" />
          <path d="M40 28c6-8 12-8 16 0 2 6 2 10 0 14-4 6-12 6-16 0-2-4-2-8 0-14z" />
          <path d="M24 32h16" />
        </g>
      )
    case "cup":
      return (
        <g {...common}>
          <path d="M20 14h24v16c0 10-6 16-12 16s-12-6-12-16V14z" />
          <path d="M44 18h8v8c0 6-4 8-8 8M32 46v8M22 54h20" />
        </g>
      )
    case "crown":
      return (
        <g {...common}>
          <path d="M10 44l6-22 10 12 6-18 6 18 10-12 6 22H10z" fill="currentColor" stroke="none" />
          <path d="M12 50h40" />
        </g>
      )
    case "storm":
      return <path d="M36 6L18 34h14l-6 24 24-32H34l6-20z" fill="currentColor" />
    case "horn":
      return (
        <g {...common}>
          <path d="M14 42c8-2 12-10 12-20 8 2 16 8 22 18" />
          <path d="M14 42c2 8 10 12 18 10" />
          <path d="M48 40c4 2 6 6 4 10" />
        </g>
      )
    case "leaf":
      return (
        <g {...common}>
          <path d="M14 40C18 16 40 10 52 12 50 36 32 52 14 40z" />
          <path d="M18 38c10-4 18-12 26-22" />
        </g>
      )
    case "banner":
      return (
        <g {...common}>
          <path d="M18 8v48" />
          <path d="M18 10h28l-6 10 6 10H18" fill="currentColor" stroke="none" />
        </g>
      )
    case "skull":
      return (
        <g {...common}>
          <path d="M32 10c12 0 18 8 18 18 0 8-4 12-8 14v8H22v-8c-4-2-8-6-8-14 0-10 6-18 18-18z" />
          <path d="M26 30h4M36 30h4M28 46v6M36 46v6" />
        </g>
      )
    case "raven":
      return (
        <g {...common}>
          <path d="M8 36c10-16 20-16 24-8 6-10 18-8 24 2-10 2-16 8-16 16 0 8-6 14-16 14-8 0-14-6-16-14 4 2 8 0 0-10z" fill="currentColor" stroke="none" />
        </g>
      )
    case "catapult":
      return (
        <g {...common}>
          <path d="M8 48h40M14 48l18-24h16" />
          <path d="M48 24c6 0 8 4 8 6H46" />
          <circle cx="18" cy="50" r="4" />
          <circle cx="40" cy="50" r="4" />
        </g>
      )
    default:
      return null
  }
}
