export type FactionId = "north" | "crown" | "forest" | "pack"

export type RowId = "melee" | "ranged" | "siege"

export type Side = "player" | "opponent"

export type Mark =
  | "pike"
  | "bow"
  | "tower"
  | "wolf"
  | "mask"
  | "cup"
  | "crown"
  | "storm"
  | "horn"
  | "leaf"
  | "banner"
  | "skull"
  | "raven"
  | "catapult"

export type CardDef = {
  id: string
  name: string
  faction: FactionId | "neutral"
  power: number
  row: RowId | "special"
  mark: Mark
  flavor: string
  hero?: boolean
  spy?: boolean
  medic?: boolean
  morale?: boolean
  agile?: boolean
  bond?: string
  muster?: string
  scorch?: boolean
  decoy?: boolean
  horn?: boolean
  weather?: "melee" | "ranged" | "siege" | "clear"
}

export type LeaderKind =
  | "horn"
  | "clear"
  | "spy"
  | "edict"
  | "weather"
  | "mulligan"
  | "muster"
  | "revive"

export type LeaderDef = {
  id: string
  faction: FactionId
  name: string
  text: string
  kind: LeaderKind
}

export type CardRef = {
  instanceId: string
  defId: string
  owner: Side
  linger?: boolean
}

export type RowState = {
  cards: CardRef[]
  horn: boolean
}

export type SideState = {
  faction: FactionId
  leaderId: string
  leaderUsed: boolean
  hand: CardRef[]
  deck: CardRef[]
  discard: CardRef[]
  passed: boolean
  lives: number
}

export type Pending =
  | { kind: "agile"; card: CardRef; origin: "hand" | "discard" }
  | { kind: "horn"; card: CardRef }
  | { kind: "decoy"; card: CardRef }
  | { kind: "medic" }
  | { kind: "leader-horn" }
  | { kind: "leader-weather" }
  | { kind: "leader-muster" }
  | { kind: "leader-edict" }
  | { kind: "leader-revive" }

export type Phase = "mulligan" | "choose-starter" | "play" | "round-end" | "match-end"

export type RoundRecap = {
  round: number
  player: number
  opponent: number
  winner: Side | "tie"
}

export type GameState = {
  seed: number
  seq: number
  phase: Phase
  round: number
  turn: Side
  opening: Side
  weather: Record<RowId, boolean>
  player: SideState
  opponent: SideState
  rows: Record<Side, Record<RowId, RowState>>
  pending: Pending | null
  mulligan: string[]
  stayed: { side: Side; row: RowId; card: CardRef } | null
  recap: RoundRecap[]
  log: string[]
  matchWinner: Side | "tie" | null
  lastPlay: { side: Side; defId: string } | null
}

export type Action =
  | { type: "toggle-mulligan"; instanceId: string }
  | { type: "confirm-mulligan" }
  | { type: "choose-starter"; starter: Side }
  | { type: "play"; instanceId: string }
  | { type: "pick-row"; row: RowId }
  | { type: "pick-card"; instanceId: string }
  | { type: "pick-weather"; defId: string }
  | { type: "pick-muster"; musterId: string }
  | { type: "skip" }
  | { type: "cancel" }
  | { type: "pass" }
  | { type: "leader" }
  | { type: "continue" }
  | { type: "resign" }

export type Zone = "hand" | "deck" | "discard" | RowId
