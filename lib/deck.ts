import { CARD_MAP, DECKS, isUnit, leadersOf } from "@/lib/catalog"
import type { CardDef, FactionId } from "@/lib/types"

export const MIN_DECK = 15
export const MAX_DECK = 25
export const MIN_UNITS = 10

const KEY = "znamena-loadout"
const listeners = new Set<() => void>()
let memory: Loadout | null = null
const serverSnapshot: Loadout = {
  faction: "north",
  leaderId: "north-banner",
  decks: {
    north: [...DECKS.north],
    crown: [...DECKS.crown],
    forest: [...DECKS.forest],
    pack: [...DECKS.pack],
  },
}

export type Loadout = {
  faction: FactionId
  leaderId: string
  decks: Partial<Record<FactionId, string[]>>
}

export function poolOf(faction: FactionId): CardDef[] {
  const cards = Object.values(CARD_MAP)
  return [
    ...cards.filter((card) => card.faction === faction),
    ...cards.filter((card) => card.faction === "neutral"),
  ]
}

export function copyLimit(card: CardDef) {
  return isUnit(card) ? 3 : 1
}

export function tally(ids: readonly string[]) {
  let units = 0
  let power = 0
  for (const id of ids) {
    const card = CARD_MAP[id]
    if (!card) continue
    if (isUnit(card)) units += 1
    power += card.power
  }
  return { cards: ids.filter((id) => CARD_MAP[id]).length, units, power }
}

export function playable(ids: readonly string[]) {
  const sum = tally(ids)
  return sum.cards >= MIN_DECK && sum.cards <= MAX_DECK && sum.units >= MIN_UNITS
}

function dropOne(ids: readonly string[], id: string) {
  const index = ids.indexOf(id)
  if (index < 0) return [...ids]
  return [...ids.slice(0, index), ...ids.slice(index + 1)]
}

export function canAdd(ids: readonly string[], id: string) {
  const card = CARD_MAP[id]
  if (!card || ids.length >= MAX_DECK) return false
  return ids.filter((item) => item === id).length < copyLimit(card)
}

export function canRemove(ids: readonly string[], id: string) {
  if (!ids.includes(id)) return false
  return playable(dropOne(ids, id))
}

export function addCard(ids: readonly string[], id: string) {
  return canAdd(ids, id) ? [...ids, id] : [...ids]
}

export function removeCard(ids: readonly string[], id: string) {
  return canRemove(ids, id) ? dropOne(ids, id) : [...ids]
}

function cleanList(faction: FactionId, ids: readonly string[] | undefined) {
  if (!ids) return [...DECKS[faction]]
  const allowed = new Set(poolOf(faction).map((card) => card.id))
  const next: string[] = []
  for (const id of ids) {
    const card = CARD_MAP[id]
    if (!card || !allowed.has(id)) continue
    if (next.filter((item) => item === id).length >= copyLimit(card)) continue
    if (next.length >= MAX_DECK) break
    next.push(id)
  }
  return playable(next) ? next : [...DECKS[faction]]
}

export function freshLoadout(): Loadout {
  return {
    faction: serverSnapshot.faction,
    leaderId: serverSnapshot.leaderId,
    decks: {
      north: [...serverSnapshot.decks.north!],
      crown: [...serverSnapshot.decks.crown!],
      forest: [...serverSnapshot.decks.forest!],
      pack: [...serverSnapshot.decks.pack!],
    },
  }
}

export function subscribeLoadout(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function currentLoadout() {
  if (!memory) memory = loadLoadout()
  return memory
}

export function serverLoadout() {
  return serverSnapshot
}

export function writeLoadout(next: Loadout) {
  memory = next
  saveLoadout(next)
  listeners.forEach((listener) => listener())
}

export function loadLoadout(): Loadout {
  const base = freshLoadout()
  if (typeof window === "undefined") return base
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return base
    const parsed = JSON.parse(raw) as Partial<Loadout>
    const faction = parsed.faction && parsed.faction in DECKS ? parsed.faction : base.faction
    const leaders = leadersOf(faction)
    const leaderId = leaders.some((leader) => leader.id === parsed.leaderId) ? parsed.leaderId! : leaders[0]!.id
    const decks = { ...base.decks }
    for (const id of Object.keys(DECKS) as FactionId[]) {
      decks[id] = cleanList(id, parsed.decks?.[id])
    }
    return { faction, leaderId, decks }
  } catch {
    return base
  }
}

export function saveLoadout(loadout: Loadout) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(KEY, JSON.stringify(loadout))
  } catch {
    /* private mode */
  }
}
