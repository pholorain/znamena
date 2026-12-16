import type { ReactNode } from "react"
import type { Mark } from "@/lib/types"

const INK = "#2a2118"
const SKIN = "#f3c7a6"
const HAIR = "#3a2a1c"
const IRON = "#d7dee3"
const WOOD = "#8a5a32"
const GOLD = "#e8b84a"
const BOOT = "#2c1e14"

function Ground() {
  return <ellipse cx="32" cy="58" rx="12" ry="2.2" fill="rgba(20,14,8,0.28)" />
}

function Person({
  cloth,
  hair = HAIR,
  helm,
  extra,
}: {
  cloth: string
  hair?: string
  helm?: ReactNode
  extra?: ReactNode
}) {
  return (
    <g stroke={INK} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
      <Ground />
      <path d="M27 34c-3 2-4 8-3 14l3 8h4l-1-8h4l-1 8h4l3-8c1-6 0-12-3-14-2 3-7 4-10 0z" fill={cloth} />
      <path d="M24 40c-4 1-6 5-5 8" fill="none" />
      <path d="M40 40c4 1 6 5 5 8" fill="none" />
      <path d="M29 56l-1 4M35 56l1 4" stroke={BOOT} strokeWidth="2.4" />
      <circle cx="32" cy="24" r="7.2" fill={SKIN} />
      <path d="M25.5 23c1-7 12-7 13 0-2-2-4-2-6.5-1-2.2-1-4.4-1-6.5 1z" fill={hair} stroke="none" />
      <circle cx="29.4" cy="24.2" r="0.7" fill={INK} stroke="none" />
      <circle cx="34.6" cy="24.2" r="0.7" fill={INK} stroke="none" />
      {helm}
      {extra}
    </g>
  )
}

function Spear() {
  return (
    <g stroke={INK} strokeWidth="1.5" fill="none">
      <path d="M44 10v40" stroke={WOOD} strokeWidth="2.2" />
      <path d="M44 8l4 6h-8z" fill={IRON} />
    </g>
  )
}

function Bow() {
  return (
    <g fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round">
      <path d="M46 16c6 6 6 22 0 28" stroke={WOOD} strokeWidth="2.4" />
      <path d="M46 16c-1 8-1 20 0 28" />
      <path d="M22 30h22" stroke={WOOD} strokeWidth="1.5" />
      <path d="M40 27l6 3-6 3" fill={IRON} stroke={INK} />
    </g>
  )
}

export function Sprite({ mark, color, className }: { mark: Mark; color: string; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <Scene mark={mark} color={color} />
    </svg>
  )
}

function Scene({ mark, color }: { mark: Mark; color: string }) {
  switch (mark) {
    case "pike":
      return (
        <Person cloth={color} extra={<Spear />} helm={<path d="M25 20h14v3H25z" fill={IRON} stroke={INK} strokeWidth="1.2" />} />
      )
    case "bow":
      return <Person cloth={color} extra={<Bow />} />
    case "banner":
      return (
        <Person
          cloth={color}
          extra={
            <g stroke={INK} strokeWidth="1.4">
              <path d="M46 12v36" stroke={WOOD} strokeWidth="2.2" />
              <path d="M46 14h12l-3 5 3 5H46z" fill={color} />
            </g>
          }
        />
      )
    case "crown":
      return (
        <Person
          cloth={color}
          helm={
            <path d="M24 18l3 5 5-6 5 6 3-5v6H24z" fill={GOLD} stroke={INK} strokeWidth="1.2" />
          }
          extra={
            <path d="M48 22l3 16h-4l2-10-3 8" fill="none" stroke={IRON} strokeWidth="2" />
          }
        />
      )
    case "mask":
      return (
        <Person
          cloth={color}
          hair="#1c1814"
          helm={<path d="M26 21h12v6c0 2-2 3-6 3s-6-1-6-3z" fill="#f7f1e4" stroke={INK} strokeWidth="1.2" />}
        />
      )
    case "cup":
      return (
        <Person
          cloth={color}
          extra={
            <g stroke={INK} strokeWidth="1.3">
              <path d="M44 30h8v6c0 4-2 6-4 6s-4-2-4-6z" fill="#f4efe4" />
              <path d="M48 42v6M44 48h8" />
            </g>
          }
        />
      )
    case "horn":
      return (
        <Person
          cloth={color}
          extra={
            <path d="M40 26c8-2 14 2 16 8-6 1-12 0-16-4z" fill={GOLD} stroke={INK} strokeWidth="1.3" />
          }
        />
      )
    case "leaf":
      return (
        <Person
          cloth={color}
          helm={
            <g fill="#6d8f4e" stroke={INK} strokeWidth="1.1">
              <path d="M28 16c2-5 6-5 8 0-3 1-5 1-8 0z" />
              <path d="M24 18c-3-3-2-6 1-6 2 2 2 5-1 6z" />
              <path d="M40 18c3-3 2-6-1-6-2 2-2 5 1 6z" />
            </g>
          }
          extra={<path d="M46 18v30" stroke={WOOD} strokeWidth="2.2" />}
        />
      )
    case "skull":
      return (
        <Person
          cloth={color}
          helm={
            <g>
              <path d="M25 18h14v8a7 7 0 0 1-14 0z" fill="#f4efe4" stroke={INK} strokeWidth="1.2" />
              <circle cx="29" cy="21" r="1.1" fill={INK} />
              <circle cx="35" cy="21" r="1.1" fill={INK} />
            </g>
          }
        />
      )
    case "wolf":
      return (
        <g stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
          <Ground />
          <path d="M10 40c2-8 8-12 14-12 2-6 6-10 8-8 4 0 8 4 10 8 6 1 12 6 12 12 0 6-6 8-12 7l-2 7h-5l1-7H22l1 7h-5l-2-7c-4 1-8-1-6-7z" fill="#c4a574" />
          <path d="M30 22l-4-8 6 4zM40 20l6-8-2 9z" fill="#8d6a3c" />
          <circle cx="46" cy="32" r="1.1" fill={INK} />
          <path d="M48 34h6" />
          <path d="M16 46v8M24 47v8M40 47v8M48 46v8" stroke={BOOT} strokeWidth="2.2" />
          <path d="M12 36c-4 2-6 6-4 8" fill="#8d6a3c" />
        </g>
      )
    case "raven":
      return (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <Ground />
          <path d="M18 34c6-10 16-14 24-8 6 4 10 4 14 0-2 8-8 12-16 12-2 6-4 10-8 10 2-4 2-8 0-12-6 2-12 1-14-2z" fill="#2c3138" />
          <path d="M46 28l10 2-10 4z" fill="#e0a15a" />
          <circle cx="40" cy="28" r="1.1" fill="#f4efe4" />
          <path d="M30 48v6M36 48v6" stroke={WOOD} strokeWidth="2" />
        </g>
      )
    case "tower":
      return (
        <g stroke={INK} strokeWidth="1.4">
          <Ground />
          <path d="M18 50V28h6v-6h4v6h4v-6h4v6h6v22z" fill="#b7c0c4" />
          <path d="M28 50v-8h8v8" fill="#6a5344" />
          <circle cx="32" cy="34" r="2" fill={SKIN} />
        </g>
      )
    case "catapult":
      return (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <Ground />
          <path d="M14 48h28l-4 6H18z" fill={WOOD} />
          <circle cx="20" cy="52" r="3" fill={BOOT} />
          <circle cx="36" cy="52" r="3" fill={BOOT} />
          <path d="M18 46l22-18" stroke={WOOD} strokeWidth="3" />
          <circle cx="42" cy="26" r="3.2" fill="#6a5344" />
          <circle cx="30" cy="40" r="3.4" fill={SKIN} />
        </g>
      )
    case "storm":
      return (
        <g stroke={INK} strokeWidth="1.3">
          <path d="M14 28c0-8 7-12 14-10 2-6 10-8 15-3 6-2 12 3 11 9 6 1 8 8 3 12H16c-6 0-8-4-2-8z" fill="#e7eef2" />
          <path d="M34 36l-6 12h8l-4 10 12-14h-8z" fill="#e8b84a" />
        </g>
      )
    default:
      return <Person cloth={color} />
  }
}

export function Shield({ color, className }: { color: string; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <path d="M32 8l18 6v16c0 12-8 20-18 24C22 50 14 42 14 30V14z" fill={color} stroke={INK} strokeWidth="1.8" />
      <path d="M32 16v28" stroke="#f4efe4" strokeWidth="1.4" opacity="0.7" />
    </svg>
  )
}
