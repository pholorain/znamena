import { ROWS, defOf, leaderById } from "@/lib/catalog"
import {
  applyAction,
  leaderAvailable,
  musterChoices,
  reviveOptions,
  rowPower,
  sidePower,
  weatherChoices,
} from "@/lib/engine"
import type { Action, CardDef, GameState, RowId } from "@/lib/types"

type Idea = {
  value: number
  swing: number
  draws: number
  spy: boolean
  tactical: boolean
  after: GameState
  apply: () => GameState
}

function lead(state: GameState): number {
  return sidePower(state, "opponent") - sidePower(state, "player")
}

function pendingAction(state: GameState): Action {
  const pending = state.pending
  if (!pending) return { type: "pass" }
  if (pending.kind === "agile") return { type: "pick-row", row: "melee" }
  if (pending.kind === "horn" || pending.kind === "leader-horn") {
    let best: RowId = "melee"
    let bestPower = -1
    for (const row of ROWS) {
      if (state.rows.opponent[row].horn) continue
      const power = rowPower(state, "opponent", row)
      if (power >= bestPower) {
        best = row
        bestPower = power
      }
    }
    return { type: "pick-row", row: best }
  }
  if (pending.kind === "medic" || pending.kind === "leader-revive") {
    const best = reviveOptions(state, "opponent").slice().sort((a, b) => defOf(b.defId).power - defOf(a.defId).power)[0]
    return best ? { type: "pick-card", instanceId: best.instanceId } : { type: "skip" }
  }
  if (pending.kind === "leader-edict") {
    const best = reviveOptions(state, "player").slice().sort((a, b) => defOf(b.defId).power - defOf(a.defId).power)[0]
    return best ? { type: "pick-card", instanceId: best.instanceId } : { type: "cancel" }
  }
  if (pending.kind === "leader-weather") {
    const card = weatherChoices(state, "opponent")[0]
    return card ? { type: "pick-weather", defId: card.defId } : { type: "cancel" }
  }
  if (pending.kind === "leader-muster") {
    const group = musterChoices(state, "opponent").slice().sort((a, b) => b.count - a.count)[0]
    return group ? { type: "pick-muster", musterId: group.musterId } : { type: "cancel" }
  }
  return { type: "cancel" }
}

function playOut(state: GameState, action: Action, follow?: Action): GameState {
  let next = applyAction(state, "opponent", action)
  if (next === state) return state
  if (follow && next.pending) {
    const stepped = applyAction(next, "opponent", follow)
    if (stepped !== next) next = stepped
  }
  for (let guard = 0; next.pending && next.turn === "opponent" && next.phase === "play" && guard < 4; guard += 1) {
    const stepped = applyAction(next, "opponent", pendingAction(next))
    if (stepped === next) break
    next = stepped
  }
  return next
}

function assess(
  before: GameState,
  after: GameState,
  fromHand: boolean,
  card: CardDef | null,
  forceTactical = false,
): Omit<Idea, "apply"> {
  const delta = after.opponent.hand.length - before.opponent.hand.length
  const draws = Math.max(0, fromHand ? delta + 1 : delta)
  const swing = lead(after) - lead(before)
  const spy = Boolean(card?.spy)
  const tactical = forceTactical || Boolean(card && (card.spy || card.weather || card.scorch || card.horn))
  const heroTax =
    card?.hero && before.opponent.lives > 1 && sidePower(before, "opponent") + 6 >= sidePower(before, "player") ? 6 : 0
  const spyBonus = spy && before.round === 1 ? 6 : 0
  let value = swing + draws * 8 + spyBonus - heroTax - 2
  if (after.matchWinner === "opponent") value = 5000
  if (after.matchWinner === "player") value = -5000
  return { value, swing, draws, spy, tactical, after }
}

function idea(before: GameState, after: GameState, fromHand: boolean, card: CardDef | null, apply: () => GameState, tactical = false): Idea | null {
  if (after.seq === before.seq) return null
  return { ...assess(before, after, fromHand, card, tactical), apply }
}

function ideas(state: GameState): Idea[] {
  const list: Idea[] = []
  for (const card of state.opponent.hand) {
    const cardDef = defOf(card.defId)
    if (cardDef.decoy) continue
    if (cardDef.agile) {
      for (const row of ["melee", "ranged"] as const) {
        const built = idea(state, playOut(state, { type: "play", instanceId: card.instanceId }, { type: "pick-row", row }), true, cardDef, () =>
          playOut(state, { type: "play", instanceId: card.instanceId }, { type: "pick-row", row }),
        )
        if (built) list.push(built)
      }
      continue
    }
    if (cardDef.horn) {
      for (const row of ROWS) {
        const built = idea(state, playOut(state, { type: "play", instanceId: card.instanceId }, { type: "pick-row", row }), true, cardDef, () =>
          playOut(state, { type: "play", instanceId: card.instanceId }, { type: "pick-row", row }),
        )
        if (built) list.push(built)
      }
      continue
    }
    const built = idea(state, playOut(state, { type: "play", instanceId: card.instanceId }), true, cardDef, () =>
      playOut(state, { type: "play", instanceId: card.instanceId }),
    )
    if (built) list.push(built)
  }
  if (!leaderAvailable(state, "opponent")) return list
  const leader = leaderById(state.opponent.leaderId)
  if (leader.kind === "clear" || leader.kind === "spy") {
    const card = leader.kind === "spy" ? state.opponent.deck.find(item => defOf(item.defId).spy) : undefined
    const built = idea(
      state,
      playOut(state, { type: "leader" }),
      false,
      card ? defOf(card.defId) : null,
      () => playOut(state, { type: "leader" }),
      true,
    )
    if (built) list.push(built)
  }
  if (leader.kind === "horn") {
    for (const row of ROWS) {
      if (state.rows.opponent[row].horn) continue
      const built = idea(state, playOut(state, { type: "leader" }, { type: "pick-row", row }), false, null, () =>
        playOut(state, { type: "leader" }, { type: "pick-row", row }),
      true)
      if (built) list.push(built)
    }
  }
  if (leader.kind === "weather") {
    for (const card of weatherChoices(state, "opponent")) {
      const built = idea(state, playOut(state, { type: "leader" }, { type: "pick-weather", defId: card.defId }), false, defOf(card.defId), () =>
        playOut(state, { type: "leader" }, { type: "pick-weather", defId: card.defId }),
      true)
      if (built) list.push(built)
    }
  }
  if (leader.kind === "muster") {
    for (const group of musterChoices(state, "opponent")) {
      const built = idea(state, playOut(state, { type: "leader" }, { type: "pick-muster", musterId: group.musterId }), false, null, () =>
        playOut(state, { type: "leader" }, { type: "pick-muster", musterId: group.musterId }),
      true)
      if (built) list.push(built)
    }
  }
  if (leader.kind === "edict" || leader.kind === "revive") {
    const options = reviveOptions(state, leader.kind === "edict" ? "player" : "opponent")
    const best = options.slice().sort((a, b) => defOf(b.defId).power - defOf(a.defId).power)[0]
    if (best) {
      const built = idea(state, playOut(state, { type: "leader" }, { type: "pick-card", instanceId: best.instanceId }), false, null, () =>
        playOut(state, { type: "leader" }, { type: "pick-card", instanceId: best.instanceId }),
      true)
      if (built) list.push(built)
    }
  }
  return list
}

function wins(before: GameState, ideaMove: Idea): boolean {
  const mine = sidePower(ideaMove.after, "opponent")
  const theirs = sidePower(ideaMove.after, "player")
  const winTie = before.opponent.faction === "crown" && before.player.faction !== "crown"
  return mine > theirs || (mine === theirs && winTie)
}

function bestOf(list: Idea[]): Idea | null {
  return list.slice().sort((a, b) => b.value - a.value)[0] ?? null
}

function choose(state: GameState, list: Idea[]): Idea | null {
  if (!list.length) return null
  const mine = sidePower(state, "opponent")
  const theirs = sidePower(state, "player")
  const gap = mine - theirs
  const winTie = state.opponent.faction === "crown" && state.player.faction !== "crown"
  const ahead = gap > 0 || (gap === 0 && winTie)
  const safeTie = gap === 0 && !winTie && state.player.lives === 1 && state.opponent.lives > 1
  const bestSwing = Math.max(...list.map(item => item.swing))
  const winning = list.filter(item => wins(state, item) && item.swing >= 0).sort((a, b) => a.swing - b.swing)

  if (state.player.passed) {
    if (ahead || safeTie) return null
    if (winning[0]) return winning[0]
    if (state.opponent.lives > 1) {
      const spy = list.filter(item => item.spy && item.draws > 0).sort((a, b) => b.draws - a.draws || b.value - a.value)[0]
      return spy ?? null
    }
    const dump = list.slice().sort((a, b) => b.swing - a.swing)[0]
    return dump && dump.swing > 0 ? dump : null
  }

  if (state.opponent.lives > 1 && theirs - mine > bestSwing + 3) {
    const spy = list.filter(item => item.spy && item.draws > 0 && state.round === 1).sort((a, b) => b.value - a.value)[0]
    return spy ?? null
  }

  const bank = gap >= 6 || (gap > 0 && state.opponent.lives > 1)
  if (bank) {
    const safe = list.filter(item => item.tactical && item.value >= 4 && sidePower(item.after, "opponent") >= sidePower(item.after, "player"))
    return bestOf(safe)
  }

  const best = bestOf(list)
  if (best && best.value >= 0) return best
  if (state.opponent.lives === 1) {
    const urgent = list.slice().sort((a, b) => b.swing - a.swing)[0]
    if (urgent && urgent.swing > 0) return urgent
  }
  return null
}

export function takeAiTurn(state: GameState): GameState {
  if (state.phase !== "play" || state.turn !== "opponent" || state.opponent.passed) return state
  let next = state
  if (!next.pending) {
    const choice = choose(next, ideas(next))
    next = choice ? choice.apply() : applyAction(next, "opponent", { type: "pass" })
  }
  for (let guard = 0; next.pending && next.turn === "opponent" && next.phase === "play" && guard < 5; guard += 1) {
    const stepped = applyAction(next, "opponent", pendingAction(next))
    if (stepped === next) break
    next = stepped
  }
  return next
}
