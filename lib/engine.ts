import {
  DECKS,
  FACTIONS,
  LEADERS,
  ROW_NAME,
  ROWS,
  defOf,
  isReviveable,
  leaderById,
  leadersOf,
} from "@/lib/catalog"
import type {
  Action,
  CardDef,
  CardRef,
  FactionId,
  GameState,
  LeaderDef,
  Pending,
  RowId,
  RowState,
  Side,
  SideState,
  Zone,
} from "@/lib/types"

const SIDES: Side[] = ["player", "opponent"]

const QUIET_LEADER: Record<FactionId, string> = {
  north: "north-shield",
  crown: "crown-edict",
  forest: "forest-path",
  pack: "pack-blood",
}

export function other(side: Side): Side {
  return side === "player" ? "opponent" : "player"
}

export function mulliganLimit(leaderId: string): number {
  return leaderId === "forest-path" ? 4 : 2
}

function roll(state: GameState): { state: GameState; value: number } {
  let t = (state.seed + 0x6d2b79f5) | 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296
  return { state: { ...state, seed: t >>> 0 }, value }
}

function shuffle<T>(state: GameState, items: T[]): { state: GameState; items: T[] } {
  const arr = items.slice()
  let next = state
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const rolled = roll(next)
    next = rolled.state
    const j = Math.floor(rolled.value * (i + 1))
    const swap = arr[i]!
    arr[i] = arr[j]!
    arr[j] = swap
  }
  return { state: next, items: arr }
}

function emptyRows(): GameState["rows"] {
  const row = (): RowState => ({ cards: [], horn: false })
  return {
    player: { melee: row(), ranged: row(), siege: row() },
    opponent: { melee: row(), ranged: row(), siege: row() },
  }
}

function blankSide(faction: FactionId, leaderId: string): SideState {
  return {
    faction,
    leaderId,
    leaderUsed: false,
    hand: [],
    deck: [],
    discard: [],
    passed: false,
    lives: 2,
  }
}

function baseState(seed: number): GameState {
  return {
    seed,
    seq: 1,
    phase: "play",
    round: 1,
    turn: "player",
    opening: "player",
    weather: { melee: false, ranged: false, siege: false },
    player: blankSide("north", QUIET_LEADER.north),
    opponent: blankSide("pack", QUIET_LEADER.pack),
    rows: emptyRows(),
    pending: null,
    mulligan: [],
    stayed: null,
    recap: [],
    log: [],
    matchWinner: null,
    lastPlay: null,
  }
}

export function fresh(
  seed = 1,
  playerFaction: FactionId = "north",
  opponentFaction: FactionId = "pack",
): GameState {
  return {
    ...baseState(seed),
    player: blankSide(playerFaction, QUIET_LEADER[playerFaction]),
    opponent: blankSide(opponentFaction, QUIET_LEADER[opponentFaction]),
  }
}

function mint(state: GameState, defId: string, owner: Side): { state: GameState; card: CardRef } {
  const rolled = roll(state)
  return {
    state: rolled.state,
    card: { instanceId: `${defId}-${rolled.state.seed.toString(36)}`, defId, owner },
  }
}

export function give(state: GameState, side: Side, zone: Zone, defId: string, owner: Side = side): GameState {
  const minted = mint(state, defId, owner)
  const card = minted.card
  if (zone === "hand" || zone === "deck" || zone === "discard") {
    return {
      ...minted.state,
      [side]: { ...minted.state[side], [zone]: [...minted.state[side][zone], card] },
    }
  }
  const current = minted.state.rows[side][zone]
  return updateRow(minted.state, side, zone, { ...current, cards: [...current.cards, card] })
}

function updateRow(state: GameState, side: Side, row: RowId, rowState: RowState): GameState {
  return {
    ...state,
    rows: {
      ...state.rows,
      [side]: { ...state.rows[side], [row]: rowState },
    },
  }
}

function log(state: GameState, line: string): GameState {
  return { ...state, log: [line, ...state.log].slice(0, 10) }
}

function label(state: GameState, side: Side): string {
  return side === "player" ? "Вы" : FACTIONS[state.opponent.faction].name
}

function sortHand(cards: CardRef[]): CardRef[] {
  const order: Record<CardDef["row"], number> = { melee: 0, ranged: 1, siege: 2, special: 3 }
  return cards.slice().sort((a, b) => {
    const da = defOf(a.defId)
    const db = defOf(b.defId)
    const rowDelta = order[da.row] - order[db.row]
    if (rowDelta !== 0) return rowDelta
    return db.power - da.power
  })
}

function keepScore(card: CardDef): number {
  if (card.hero) return 100
  if (card.spy) return 92
  if (card.muster) return 84
  if (card.medic) return 74
  if (card.weather || card.scorch || card.horn) return 66
  if (card.morale) return 55
  if (card.bond) return 50
  if (card.agile) return 40 + card.power
  if (card.decoy) return 22
  return 30 + card.power
}

export function cardPower(state: GameState, side: Side, row: RowId, card: CardRef): number {
  const cardDef = defOf(card.defId)
  if (!isUnit(cardDef)) return 0
  if (cardDef.hero) return cardDef.power
  const mates = state.rows[side][row].cards
  let power = cardDef.power
  if (cardDef.bond) {
    const copies = mates.filter(mate => {
      const mateDef = defOf(mate.defId)
      return !mateDef.hero && mateDef.bond === cardDef.bond
    }).length
    power = cardDef.power * copies
  }
  if (state.weather[row]) power = 1
  const morale = mates.filter(mate => {
    if (mate.instanceId === card.instanceId) return false
    const mateDef = defOf(mate.defId)
    return Boolean(mateDef.morale) && !mateDef.hero
  }).length
  power += morale
  if (state.rows[side][row].horn) power *= 2
  return power
}

function isUnit(card: CardDef): boolean {
  return !card.scorch && !card.decoy && !card.horn && !card.weather
}

export function rowPower(state: GameState, side: Side, row: RowId): number {
  return state.rows[side][row].cards.reduce((sum, card) => sum + cardPower(state, side, row, card), 0)
}

export function sidePower(state: GameState, side: Side): number {
  return ROWS.reduce((sum, row) => sum + rowPower(state, side, row), 0)
}

export function decoyTargets(state: GameState, side: Side): { row: RowId; card: CardRef }[] {
  const targets: { row: RowId; card: CardRef }[] = []
  for (const row of ROWS) {
    for (const card of state.rows[side][row].cards) {
      if (card.owner === side && isReviveable(defOf(card.defId))) targets.push({ row, card })
    }
  }
  return targets
}

export function reviveOptions(state: GameState, side: Side): CardRef[] {
  return state[side].discard.filter(card => isReviveable(defOf(card.defId)))
}

export function weatherChoices(state: GameState, side: Side): CardRef[] {
  const seen = new Set<string>()
  const choices: CardRef[] = []
  for (const card of state[side].deck) {
    if (!defOf(card.defId).weather || seen.has(card.defId)) continue
    seen.add(card.defId)
    choices.push(card)
  }
  return choices
}

export type MusterChoice = { musterId: string; name: string; count: number }

export function musterChoices(state: GameState, side: Side): MusterChoice[] {
  const groups = new Map<string, MusterChoice>()
  for (const card of state[side].deck) {
    const cardDef = defOf(card.defId)
    if (!cardDef.muster) continue
    const current = groups.get(cardDef.muster)
    if (current) current.count += 1
    else groups.set(cardDef.muster, { musterId: cardDef.muster, name: cardDef.name, count: 1 })
  }
  return [...groups.values()]
}

export function leaderAvailable(state: GameState, side: Side): boolean {
  if (state.phase !== "play" || state.turn !== side || state.pending || state[side].passed) return false
  if (state[side].leaderUsed) return false
  const leader = leaderById(state[side].leaderId)
  switch (leader.kind) {
    case "mulligan":
      return false
    case "clear":
      return state.weather.melee || state.weather.ranged || state.weather.siege
    case "horn":
      return ROWS.some(row => !state.rows[side][row].horn)
    case "spy":
      return state[side].deck.some(card => defOf(card.defId).spy)
    case "edict":
      return reviveOptions(state, other(side)).length > 0
    case "weather":
      return weatherChoices(state, side).length > 0
    case "muster":
      return musterChoices(state, side).length > 0
    case "revive":
      return reviveOptions(state, side).length > 0
    default:
      return false
  }
}

function place(state: GameState, side: Side, row: RowId, card: CardRef): GameState {
  const current = state.rows[side][row]
  return updateRow(state, side, row, { ...current, cards: [...current.cards, card] })
}

function removeFromRow(state: GameState, side: Side, row: RowId, instanceId: string): GameState {
  const current = state.rows[side][row]
  return updateRow(state, side, row, {
    ...current,
    cards: current.cards.filter(card => card.instanceId !== instanceId),
  })
}

function strip(card: CardRef): CardRef {
  return { instanceId: card.instanceId, defId: card.defId, owner: card.owner }
}

function toDiscard(state: GameState, owner: Side, card: CardRef): GameState {
  return {
    ...state,
    [owner]: { ...state[owner], discard: [...state[owner].discard, strip(card)] },
  }
}

function draw(state: GameState, side: Side, count: number): GameState {
  const take = Math.min(count, state[side].deck.length)
  if (take === 0) return state
  return {
    ...state,
    [side]: {
      ...state[side],
      deck: state[side].deck.slice(take),
      hand: [...state[side].hand, ...state[side].deck.slice(0, take)],
    },
  }
}

function setHorn(state: GameState, side: Side, row: RowId): GameState {
  return updateRow(state, side, row, { ...state.rows[side][row], horn: true })
}

function applyWeather(state: GameState, weather: NonNullable<CardDef["weather"]>): GameState {
  if (weather === "clear") return { ...state, weather: { melee: false, ranged: false, siege: false } }
  return { ...state, weather: { ...state.weather, [weather]: true } }
}

function pullMuster(state: GameState, owner: Side, musterId: string, agileRow: RowId | null): GameState {
  const pulled = state[owner].deck.filter(card => defOf(card.defId).muster === musterId)
  if (!pulled.length) return state
  let next: GameState = {
    ...state,
    [owner]: {
      ...state[owner],
      deck: state[owner].deck.filter(card => defOf(card.defId).muster !== musterId),
    },
  }
  for (const card of pulled) {
    const cardDef = defOf(card.defId)
    const row = cardDef.agile && agileRow ? agileRow : (cardDef.row as RowId)
    const destination = cardDef.spy ? other(owner) : owner
    next = place(next, destination, row, card)
    if (cardDef.spy) next = draw(next, owner, 2)
  }
  return next
}

function applyScorch(state: GameState): { state: GameState; names: string[] } {
  const found: { side: Side; row: RowId; card: CardRef; power: number }[] = []
  for (const side of SIDES) {
    for (const row of ROWS) {
      for (const card of state.rows[side][row].cards) {
        const cardDef = defOf(card.defId)
        if (cardDef.hero || !isUnit(cardDef)) continue
        found.push({ side, row, card, power: cardPower(state, side, row, card) })
      }
    }
  }
  const max = found.reduce((highest, entry) => Math.max(highest, entry.power), 0)
  if (max <= 0) return { state, names: [] }
  const victims = found.filter(entry => entry.power === max)
  let next = state
  for (const victim of victims) {
    next = removeFromRow(next, victim.side, victim.row, victim.card.instanceId)
    next = toDiscard(next, victim.card.owner, victim.card)
  }
  return { state: next, names: victims.map(victim => defOf(victim.card.defId).name) }
}

function finish(state: GameState, actor: Side): GameState {
  if (state.phase !== "play") return state
  const foe = other(actor)
  if (state[foe].passed) return autoPass(state, actor)
  return autoPass({ ...state, turn: foe }, foe)
}

function autoPass(state: GameState, side: Side): GameState {
  if (state.phase !== "play" || state.pending || state.turn !== side || state[side].passed) return state
  if (state[side].hand.length > 0 || leaderAvailable(state, side)) return state
  return pass(state, side)
}

function pass(state: GameState, side: Side): GameState {
  if (state.phase !== "play" || state.pending || state.turn !== side || state[side].passed) return state
  let next: GameState = {
    ...state,
    [side]: { ...state[side], passed: true },
  }
  next = log(next, side === "player" ? "Вы пасуете." : `${label(next, side)} пасует.`)
  if (next[other(side)].passed) return endRound(next)
  return autoPass({ ...next, turn: other(side) }, other(side))
}

function forestStarter(state: GameState, forestSide: Side): Side {
  const foe = other(forestSide)
  return state[forestSide].lives >= state[foe].lives ? foe : forestSide
}

function endRound(state: GameState): GameState {
  const playerScore = sidePower(state, "player")
  const opponentScore = sidePower(state, "opponent")
  let winner: Side | "tie"
  if (playerScore > opponentScore) winner = "player"
  else if (opponentScore > playerScore) winner = "opponent"
  else if (state.player.faction === "crown" && state.opponent.faction !== "crown") winner = "player"
  else if (state.opponent.faction === "crown" && state.player.faction !== "crown") winner = "opponent"
  else winner = "tie"

  let next: GameState = {
    ...state,
    pending: null,
    player: {
      ...state.player,
      lives: state.player.lives - (winner === "opponent" || winner === "tie" ? 1 : 0),
      passed: false,
    },
    opponent: {
      ...state.opponent,
      lives: state.opponent.lives - (winner === "player" || winner === "tie" ? 1 : 0),
      passed: false,
    },
    recap: [...state.recap, { round: state.round, player: playerScore, opponent: opponentScore, winner }],
  }

  if (winner === "tie") next = log(next, `Ничья, ${playerScore}:${opponentScore}. Гаснет по знамени.`)
  else if (winner === "player") next = log(next, `Раунд ваш, ${playerScore}:${opponentScore}.`)
  else next = log(next, `Раунд за соперником, ${playerScore}:${opponentScore}.`)

  if (winner !== "tie" && next[winner].faction === "north" && next[other(winner)].lives > 0) {
    const before = next[winner].deck.length
    next = draw(next, winner, 1)
    if (next[winner].deck.length < before) {
      next = log(next, winner === "player" ? "За победу дозор берёт карту." : "Чужой дозор берёт карту за победу.")
    }
  }

  const dead = next.player.lives <= 0 || next.opponent.lives <= 0
  if (dead) {
    const matchWinner: Side | "tie" =
      next.player.lives <= 0 && next.opponent.lives <= 0 ? "tie" : next.player.lives <= 0 ? "opponent" : "player"
    return { ...next, phase: "match-end", matchWinner, stayed: null }
  }

  const stayedPick = pickStay(next)
  return { ...stayedPick.state, phase: "round-end", stayed: stayedPick.stayed, matchWinner: null }
}

function pickStay(state: GameState): { state: GameState; stayed: GameState["stayed"] } {
  const pool: NonNullable<GameState["stayed"]>[] = []
  for (const side of SIDES) {
    if (state[side].faction !== "pack") continue
    for (const row of ROWS) {
      for (const card of state.rows[side][row].cards) {
        if (card.owner === side && isReviveable(defOf(card.defId))) pool.push({ side, row, card })
      }
    }
  }
  if (!pool.length) return { state, stayed: null }
  const rolled = roll(state)
  return { state: rolled.state, stayed: pool[Math.floor(rolled.value * pool.length)] ?? null }
}

function sweep(state: GameState): GameState {
  const keep = state.stayed
  let next = state
  const rows = emptyRows()
  for (const side of SIDES) {
    for (const row of ROWS) {
      for (const card of state.rows[side][row].cards) {
        const stays = keep && card.instanceId === keep.card.instanceId && keep.side === side && keep.row === row
        if (stays) rows[side][row].cards.push({ ...card, linger: true })
        else next = toDiscard(next, card.owner, card)
      }
    }
  }
  return { ...next, rows, weather: { melee: false, ranged: false, siege: false }, stayed: null }
}

function continueMatch(state: GameState): GameState {
  if (state.phase !== "round-end") return state
  let next = sweep(state)
  next = { ...next, round: state.round + 1, phase: "play", pending: null, lastPlay: null }
  if (state.stayed) next = log(next, `${defOf(state.stayed.card.defId).name} остаётся на поле.`)
  if (next.player.faction === "forest") return { ...next, phase: "choose-starter", turn: "player" }
  const last = state.recap[state.recap.length - 1]
  let starter: Side = last?.winner === "opponent" ? "opponent" : "player"
  if (next.opponent.faction === "forest") starter = forestStarter(next, "opponent")
  return autoPass({ ...next, turn: starter }, starter)
}

function commit(state: GameState, actor: Side, card: CardRef, row: RowId | null): GameState {
  const cardDef = defOf(card.defId)
  let next: GameState = {
    ...state,
    pending: null,
    lastPlay: { side: actor, defId: card.defId },
  }
  const who = label(next, actor)

  if (cardDef.weather) {
    next = applyWeather(next, cardDef.weather)
    next = toDiscard(next, actor, card)
    const weatherLine =
      cardDef.weather === "clear"
        ? "Вёдро снимает погоду."
        : `${cardDef.name} ложится на ${ROW_NAME[cardDef.weather]}.`
    return finish(log(next, weatherLine), actor)
  }
  if (cardDef.scorch) {
    next = toDiscard(next, actor, card)
    const burned = applyScorch(next)
    next = burned.state
    const line = burned.names.length ? `Кара забирает: ${burned.names.join(", ")}.` : "Кара не находит цели."
    return finish(log(next, line), actor)
  }
  if (cardDef.horn) {
    if (!row) return state
    next = setHorn(next, actor, row)
    next = toDiscard(next, actor, card)
    return finish(log(next, `${who}: рог на ряд «${ROW_NAME[row]}».`), actor)
  }
  if (cardDef.decoy || cardDef.row === "special" && !row && !cardDef.weather && !cardDef.scorch) return state

  const destination = cardDef.spy ? other(actor) : actor
  const destRow = (cardDef.agile ? row : cardDef.row) as RowId
  if (destRow !== "melee" && destRow !== "ranged" && destRow !== "siege") return state
  next = place(next, destination, destRow, card)
  next = log(next, actor === "player" ? `Вы кладёте «${cardDef.name}».` : `${who} кладёт «${cardDef.name}».`)
  if (cardDef.muster) {
    const arriving = next[actor].deck.filter(item => defOf(item.defId).muster === cardDef.muster).length
    next = pullMuster(next, actor, cardDef.muster, cardDef.agile ? destRow : null)
    if (arriving) next = log(next, `Из колоды выходит ещё ${arriving}.`)
  }
  if (cardDef.spy) next = draw(next, actor, 2)
  if (cardDef.medic && reviveOptions(next, actor).length) return { ...next, pending: { kind: "medic" } }
  return finish(next, actor)
}

function play(state: GameState, actor: Side, instanceId: string): GameState {
  const card = state[actor].hand.find(item => item.instanceId === instanceId)
  if (!card) return state
  const cardDef = defOf(card.defId)
  if (cardDef.decoy && decoyTargets(state, actor).length === 0) return state
  const next: GameState = {
    ...state,
    [actor]: { ...state[actor], hand: state[actor].hand.filter(item => item.instanceId !== instanceId) },
  }
  if (cardDef.agile) return { ...next, pending: { kind: "agile", card, origin: "hand" } }
  if (cardDef.horn) return { ...next, pending: { kind: "horn", card } }
  if (cardDef.decoy) return { ...next, pending: { kind: "decoy", card } }
  if (cardDef.row === "special") return commit(next, actor, card, null)
  return commit(next, actor, card, cardDef.row)
}

function resolveDecoy(state: GameState, actor: Side, instanceId: string): GameState {
  const pending = state.pending
  if (!pending || pending.kind !== "decoy") return state
  const located = findOnSide(state, actor, instanceId)
  if (!located || located.card.owner !== actor || !isReviveable(defOf(located.card.defId))) return state
  let next = removeFromRow(state, actor, located.row, instanceId)
  next = {
    ...next,
    pending: null,
    [actor]: { ...next[actor], hand: [...next[actor].hand, strip(located.card)] },
  }
  next = place(next, actor, located.row, pending.card)
  next = log(next, `${label(next, actor)} прячет «${defOf(located.card.defId).name}» под плащ.`)
  return finish(next, actor)
}

function resolveFromDiscard(state: GameState, actor: Side, instanceId: string, leader: boolean): GameState {
  const card = state[actor].discard.find(item => item.instanceId === instanceId)
  if (!card || !isReviveable(defOf(card.defId))) return state
  const cardDef = defOf(card.defId)
  const next: GameState = {
    ...state,
    pending: null,
    [actor]: {
      ...state[actor],
      leaderUsed: leader ? true : state[actor].leaderUsed,
      discard: state[actor].discard.filter(item => item.instanceId !== instanceId),
    },
  }
  if (cardDef.agile) return { ...next, pending: { kind: "agile", card, origin: "discard" } }
  return commit(next, actor, card, cardDef.row as RowId)
}

function resolveEdict(state: GameState, actor: Side, instanceId: string): GameState {
  const foe = other(actor)
  const card = state[foe].discard.find(item => item.instanceId === instanceId)
  if (!card || !isReviveable(defOf(card.defId))) return state
  const taken = { ...strip(card), owner: actor }
  let next: GameState = {
    ...state,
    pending: null,
    [foe]: { ...state[foe], discard: state[foe].discard.filter(item => item.instanceId !== instanceId) },
    [actor]: { ...state[actor], leaderUsed: true, hand: [...state[actor].hand, taken] },
  }
  next = log(next, `${label(next, actor)} забирает из чужого сброса «${defOf(card.defId).name}».`)
  return finish(next, actor)
}

function findOnSide(state: GameState, side: Side, instanceId: string): { row: RowId; card: CardRef } | null {
  for (const row of ROWS) {
    const card = state.rows[side][row].cards.find(item => item.instanceId === instanceId)
    if (card) return { row, card }
  }
  return null
}

function pickRow(state: GameState, actor: Side, row: RowId): GameState {
  const pending = state.pending
  if (!pending) return state
  if (pending.kind === "agile" && (row === "melee" || row === "ranged")) return commit(state, actor, pending.card, row)
  if (pending.kind === "horn" && ROWS.includes(row)) return commit(state, actor, pending.card, row)
  if (pending.kind === "leader-horn" && ROWS.includes(row) && !state.rows[actor][row].horn) {
    let next = setHorn(state, actor, row)
    next = {
      ...next,
      pending: null,
      [actor]: { ...next[actor], leaderUsed: true },
    }
    return finish(log(next, `${label(next, actor)} поднимает рог: ${ROW_NAME[row]}.`), actor)
  }
  return state
}

function startLeader(state: GameState, actor: Side): GameState {
  if (!leaderAvailable(state, actor)) return state
  const leader: LeaderDef = leaderById(state[actor].leaderId)
  if (leader.kind === "clear") {
    const next: GameState = {
      ...state,
      weather: { melee: false, ranged: false, siege: false },
      [actor]: { ...state[actor], leaderUsed: true },
    }
    return finish(log(next, `${label(next, actor)} снимает погоду.`), actor)
  }
  if (leader.kind === "spy") {
    const card = state[actor].deck.find(item => defOf(item.defId).spy)
    if (!card) return state
    const next: GameState = {
      ...state,
      [actor]: {
        ...state[actor],
        leaderUsed: true,
        deck: state[actor].deck.filter(item => item.instanceId !== card.instanceId),
      },
    }
    return commit(next, actor, card, defOf(card.defId).row as RowId)
  }
  const pending: Pending | null =
    leader.kind === "horn"
      ? { kind: "leader-horn" }
      : leader.kind === "weather"
        ? { kind: "leader-weather" }
        : leader.kind === "muster"
          ? { kind: "leader-muster" }
          : leader.kind === "edict"
            ? { kind: "leader-edict" }
            : leader.kind === "revive"
              ? { kind: "leader-revive" }
              : null
  return pending ? { ...state, pending } : state
}

function cancel(state: GameState, actor: Side): GameState {
  const pending = state.pending
  if (!pending) return state
  if (pending.kind === "medic") return finish({ ...state, pending: null }, actor)
  if (pending.kind === "agile" && pending.origin === "discard") {
    const next: GameState = {
      ...state,
      pending: null,
      [actor]: { ...state[actor], discard: [...state[actor].discard, strip(pending.card)] },
    }
    return finish(next, actor)
  }
  if (pending.kind === "agile" || pending.kind === "horn" || pending.kind === "decoy") {
    return {
      ...state,
      pending: null,
      [actor]: { ...state[actor], hand: [...state[actor].hand, strip(pending.card)] },
    }
  }
  return { ...state, pending: null }
}

function replaceCards(state: GameState, side: Side, ids: string[]): GameState {
  if (!ids.length) return state
  const moving = state[side].hand.filter(card => ids.includes(card.instanceId))
  if (!moving.length) return state
  const stay = state[side].hand.filter(card => !ids.includes(card.instanceId))
  const take = Math.min(moving.length, state[side].deck.length)
  const drawn = state[side].deck.slice(0, take)
  const rest = state[side].deck.slice(take).concat(moving)
  const shuffled = shuffle(state, rest)
  return {
    ...shuffled.state,
    [side]: { ...state[side], hand: stay.concat(drawn), deck: shuffled.items },
  }
}

function aiMulligan(state: GameState): GameState {
  const limit = mulliganLimit(state.opponent.leaderId)
  const ids = state.opponent.hand
    .slice()
    .sort((a, b) => keepScore(defOf(a.defId)) - keepScore(defOf(b.defId)))
    .filter(card => keepScore(defOf(card.defId)) < 36)
    .slice(0, limit)
    .map(card => card.instanceId)
  return replaceCards(state, "opponent", ids)
}

function confirmMulligan(state: GameState): GameState {
  let next = replaceCards(state, "player", state.mulligan)
  next = { ...next, mulligan: [] }
  next = aiMulligan(next)
  next = log(next, "Карты розданы.")
  if (next.player.faction === "forest") return { ...next, phase: "choose-starter", turn: "player" }
  const starter = next.opponent.faction === "forest" ? forestStarter(next, "opponent") : next.opening
  return autoPass({ ...next, phase: "play", turn: starter }, starter)
}

function toggleMulligan(state: GameState, instanceId: string): GameState {
  if (!state.player.hand.some(card => card.instanceId === instanceId)) return state
  if (state.mulligan.includes(instanceId)) {
    return { ...state, mulligan: state.mulligan.filter(id => id !== instanceId) }
  }
  if (state.mulligan.length >= mulliganLimit(state.player.leaderId)) return state
  return { ...state, mulligan: [...state.mulligan, instanceId] }
}

function buildDeck(state: GameState, side: Side): GameState {
  let next = state
  const cards: CardRef[] = []
  for (const id of DECKS[state[side].faction]) {
    const minted = mint(next, id, side)
    next = minted.state
    cards.push(minted.card)
  }
  const shuffled = shuffle(next, cards)
  return {
    ...shuffled.state,
    [side]: {
      ...shuffled.state[side],
      hand: sortHand(shuffled.items.slice(0, 10)),
      deck: shuffled.items.slice(10),
      discard: [],
    },
  }
}

export function createMatch(faction: FactionId, leaderId: string, seed: number): GameState {
  const ownLeaders = leadersOf(faction)
  const leader = ownLeaders.some(item => item.id === leaderId) ? leaderId : ownLeaders[0]!.id
  let state = baseState(seed >>> 0)
  const foeRoll = roll(state)
  state = foeRoll.state
  const pool = (Object.keys(FACTIONS) as FactionId[]).filter(item => item !== faction)
  const foeFaction = pool[Math.floor(foeRoll.value * pool.length)]!
  const foeLeaders = leadersOf(foeFaction)
  const leaderRoll = roll(state)
  state = leaderRoll.state
  const foeLeader = foeLeaders[Math.floor(leaderRoll.value * foeLeaders.length)]!.id
  const coin = roll(state)
  state = coin.state
  state = {
    ...state,
    phase: "mulligan",
    opening: coin.value < 0.5 ? "player" : "opponent",
    player: blankSide(faction, leader),
    opponent: blankSide(foeFaction, foeLeader),
    rows: emptyRows(),
    log: [],
  }
  state = buildDeck(state, "player")
  state = buildDeck(state, "opponent")
  state = log(state, `${FACTIONS[faction].name} против ${FACTIONS[foeFaction].name}.`)
  return { ...state, seq: 1 }
}

function dispatch(state: GameState, actor: Side, action: Action): GameState {
  if (action.type === "resign") {
    if (actor !== "player" || state.phase === "match-end") return state
    return log({ ...state, phase: "match-end", matchWinner: "opponent", pending: null }, "Вы сворачиваете знамя.")
  }
  if (action.type === "toggle-mulligan") {
    if (actor !== "player" || state.phase !== "mulligan") return state
    return toggleMulligan(state, action.instanceId)
  }
  if (action.type === "confirm-mulligan") {
    if (actor !== "player" || state.phase !== "mulligan") return state
    return confirmMulligan(state)
  }
  if (action.type === "choose-starter") {
    if (actor !== "player" || state.phase !== "choose-starter" || state.player.faction !== "forest") return state
    const next = log(
      { ...state, phase: "play", turn: action.starter },
      action.starter === "player" ? "Вы ходите первым." : "Первым ходит соперник.",
    )
    return autoPass(next, action.starter)
  }
  if (action.type === "continue") {
    if (actor !== "player") return state
    return continueMatch(state)
  }
  if (state.phase !== "play" || state.turn !== actor || state[actor].passed) return state
  switch (action.type) {
    case "pass":
      return state.pending ? state : pass(state, actor)
    case "cancel":
    case "skip":
      return cancel(state, actor)
    case "play":
      return state.pending ? state : play(state, actor, action.instanceId)
    case "leader":
      return state.pending ? state : startLeader(state, actor)
    case "pick-row":
      return pickRow(state, actor, action.row)
    case "pick-card":
      if (state.pending?.kind === "decoy") return resolveDecoy(state, actor, action.instanceId)
      if (state.pending?.kind === "medic") return resolveFromDiscard(state, actor, action.instanceId, false)
      if (state.pending?.kind === "leader-revive") return resolveFromDiscard(state, actor, action.instanceId, true)
      if (state.pending?.kind === "leader-edict") return resolveEdict(state, actor, action.instanceId)
      return state
    case "pick-weather": {
      if (state.pending?.kind !== "leader-weather") return state
      const card = state[actor].deck.find(item => item.defId === action.defId && defOf(item.defId).weather)
      if (!card) return state
      const next: GameState = {
        ...state,
        pending: null,
        [actor]: {
          ...state[actor],
          leaderUsed: true,
          deck: state[actor].deck.filter(item => item.instanceId !== card.instanceId),
        },
      }
      return commit(next, actor, card, null)
    }
    case "pick-muster": {
      if (state.pending?.kind !== "leader-muster") return state
      const count = state[actor].deck.filter(item => defOf(item.defId).muster === action.musterId).length
      if (!count) return state
      let next: GameState = {
        ...state,
        pending: null,
        [actor]: { ...state[actor], leaderUsed: true },
      }
      next = pullMuster(next, actor, action.musterId, null)
      return finish(log(next, `${label(next, actor)} зовёт стаю: ${count}.`), actor)
    }
    default:
      return state
  }
}

export function applyAction(state: GameState, actor: Side, action: Action): GameState {
  const next = dispatch(state, actor, action)
  if (next === state) return state
  return { ...next, seq: state.seq + 1 }
}

export const LEADER_LIST = LEADERS
