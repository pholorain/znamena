import assert from "node:assert/strict"
import { test } from "node:test"
import { takeAiTurn } from "./ai"
import { DECKS, FACTION_IDS, defOf } from "./catalog"
import {
  applyAction,
  cardPower,
  createMatch,
  decoyTargets,
  fresh,
  give,
  musterChoices,
  reviveOptions,
  sidePower,
  weatherChoices,
} from "./engine"
import type { Action, FactionId, GameState } from "./types"

test("decks are full and every card exists", () => {
  for (const faction of FACTION_IDS) {
    assert.equal(DECKS[faction].length, 25)
    for (const id of DECKS[faction]) defOf(id)
  }
})

test("a custom deck replaces only the player's cards", () => {
  const custom = DECKS.north.slice(0, 16)
  const state = createMatch("north", "north-banner", 3, custom)
  assert.equal(state.player.hand.length + state.player.deck.length, 16)
  assert.equal(state.opponent.hand.length + state.opponent.deck.length, 25)
  const fallback = createMatch("north", "north-banner", 3, ["missing-card"])
  assert.equal(fallback.player.hand.length + fallback.player.deck.length, 25)
})

test("bond, weather and horn stack in that order, heroes ignore them", () => {
  let state = fresh()
  state = give(state, "player", "field", "north-pike")
  state = give(state, "player", "field", "north-pike")
  const pike = state.rows.player.field.cards[0]!
  assert.equal(cardPower(state, "player", "field", pike), 8)
  state = { ...state, weather: { ...state.weather, field: true } }
  assert.equal(cardPower(state, "player", "field", pike), 1)
  state = {
    ...state,
    rows: {
      ...state.rows,
      player: { ...state.rows.player, field: { ...state.rows.player.field, horn: true } },
    },
  }
  assert.equal(cardPower(state, "player", "field", pike), 2)
  state = give(state, "player", "field", "north-marshal")
  const hero = state.rows.player.field.cards.find(card => card.defId === "north-marshal")!
  assert.equal(cardPower(state, "player", "field", hero), 10)
})

test("scorch burns every tied non-hero and leaves heroes", () => {
  let state = fresh()
  state = give(state, "player", "field", "north-marshal")
  state = give(state, "opponent", "field", "pack-berserk")
  state = give(state, "opponent", "field", "pack-berserk")
  state = give(state, "player", "hand", "scorch")
  const id = state.player.hand[0]!.instanceId
  state = applyAction(state, "player", { type: "play", instanceId: id })
  assert.equal(state.rows.player.field.cards.length, 1)
  assert.equal(state.rows.opponent.field.cards.length, 0)
  assert.equal(state.opponent.discard.filter(card => card.defId === "pack-berserk").length, 2)
})

test("spy scores for the opponent and draws two", () => {
  let state = fresh()
  state = give(state, "player", "hand", "crown-silk")
  state = give(state, "player", "deck", "north-pike")
  state = give(state, "player", "deck", "north-cross")
  state = give(state, "player", "deck", "frost")
  const id = state.player.hand[0]!.instanceId
  state = applyAction(state, "player", { type: "play", instanceId: id })
  assert.equal(state.rows.opponent.field.cards[0]?.defId, "crown-silk")
  assert.equal(state.player.hand.length, 2)
  assert.equal(state.player.deck.length, 1)
  assert.equal(sidePower(state, "opponent"), 9)
  assert.equal(sidePower(state, "player"), 0)
})

test("muster pulls the rest of the pack onto the chosen row", () => {
  let state = fresh(1, "forest", "pack")
  state = give(state, "player", "hand", "forest-archer")
  state = give(state, "player", "deck", "forest-archer")
  state = give(state, "player", "deck", "forest-archer")
  state = give(state, "player", "deck", "frost")
  const id = state.player.hand[0]!.instanceId
  state = applyAction(state, "player", { type: "play", instanceId: id })
  assert.equal(state.pending, null)
  assert.equal(state.rows.player.field.cards.length, 3)
  assert.equal(state.player.deck.length, 1)
  assert.equal(sidePower(state, "player"), 9)
})

test("decoy returns your own unit", () => {
  let state = fresh()
  state = give(state, "player", "field", "north-captain")
  state = give(state, "player", "hand", "decoy")
  const target = state.rows.player.field.cards[0]!.instanceId
  const id = state.player.hand[0]!.instanceId
  state = applyAction(state, "player", { type: "play", instanceId: id })
  state = applyAction(state, "player", { type: "pick-card", instanceId: target })
  assert.equal(state.player.hand[0]?.defId, "north-captain")
  assert.equal(state.rows.player.field.cards[0]?.defId, "decoy")
  assert.equal(sidePower(state, "player"), 0)
})

test("horn doubles a row", () => {
  let state = fresh()
  state = give(state, "player", "field", "north-sapper")
  state = give(state, "player", "hand", "horn")
  const id = state.player.hand[0]!.instanceId
  state = applyAction(state, "player", { type: "play", instanceId: id })
  state = applyAction(state, "player", { type: "pick-row", row: "field" })
  assert.equal(state.rows.player.field.horn, true)
  assert.equal(sidePower(state, "player"), 10)
})

test("a tie costs both banners unless the Black Crown is seated", () => {
  const tied = applyAction(fresh(1, "north", "pack"), "player", { type: "pass" })
  assert.equal(tied.phase, "round-end")
  assert.equal(tied.recap[0]?.winner, "tie")
  assert.equal(tied.player.lives, 1)
  assert.equal(tied.opponent.lives, 1)

  const crowned = applyAction(fresh(1, "north", "crown"), "player", { type: "pass" })
  assert.equal(crowned.recap[0]?.winner, "opponent")
  assert.equal(crowned.player.lives, 1)
  assert.equal(crowned.opponent.lives, 2)
})

test("the watch draws after a won round and the pack keeps a body", () => {
  let state = fresh(1, "north", "pack")
  state = give(state, "player", "field", "north-marshal")
  state = give(state, "player", "deck", "north-pike")
  state = applyAction(state, "player", { type: "pass" })
  assert.equal(state.phase, "round-end")
  assert.equal(state.player.hand[0]?.defId, "north-pike")
  assert.equal(state.opponent.lives, 1)

  let pack = fresh(2, "pack", "north")
  pack = give(pack, "player", "field", "pack-alpha")
  pack = applyAction(pack, "player", { type: "pass" })
  assert.equal(pack.stayed?.card.defId, "pack-alpha")
  pack = applyAction(pack, "player", { type: "continue" })
  assert.equal(pack.round, 2)
  assert.equal(pack.rows.player.field.cards[0]?.defId, "pack-alpha")
  assert.equal(pack.rows.player.field.cards[0]?.linger, true)
  assert.equal(pack.weather.field, false)
})

test("forest path can swap four cards and not five", () => {
  let state = createMatch("forest", "forest-path", 1)
  assert.equal(state.phase, "mulligan")
  assert.equal(state.player.hand.length, 10)
  for (const card of state.player.hand.slice(0, 5)) {
    state = applyAction(state, "player", { type: "toggle-mulligan", instanceId: card.instanceId })
  }
  assert.equal(state.mulligan.length, 4)
})

test("a player cannot act on the opponent's turn", () => {
  let state = fresh()
  state = give(state, "player", "hand", "north-pike")
  state = { ...state, turn: "opponent" }
  const next = applyAction(state, "player", { type: "play", instanceId: state.player.hand[0]!.instanceId })
  assert.equal(next, state)
})

test("the opponent passes a safe lead and closes a round it is already winning", () => {
  let ahead = fresh()
  ahead = give(ahead, "opponent", "siege", "pack-giant")
  ahead = give(ahead, "opponent", "hand", "pack-berserk")
  ahead = { ...ahead, turn: "opponent" }
  ahead = takeAiTurn(ahead)
  assert.equal(ahead.phase, "round-end")
  assert.equal(ahead.recap.at(-1)?.winner, "opponent")
  assert.ok(ahead.opponent.hand.some(card => card.defId === "pack-berserk"))

  let closing = fresh()
  closing = give(closing, "opponent", "field", "pack-alpha")
  closing = { ...closing, turn: "opponent", player: { ...closing.player, passed: true } }
  closing = takeAiTurn(closing)
  assert.equal(closing.phase, "round-end")
  assert.equal(closing.recap.at(-1)?.winner, "opponent")
})

test("the opponent spends a closer, not a card that still loses", () => {
  let state = fresh()
  state = give(state, "player", "field", "north-captain")
  state = give(state, "opponent", "hand", "pack-berserk")
  state = give(state, "opponent", "hand", "pack-giant")
  state = { ...state, turn: "opponent", player: { ...state.player, passed: true } }
  state = takeAiTurn(state)
  assert.ok(state.rows.opponent.siege.cards.some(card => card.defId === "pack-giant"))
  assert.equal(state.rows.opponent.field.cards.some(card => card.defId === "pack-berserk"), false)
})

function human(state: GameState): GameState {
  const pending = state.pending
  if (pending?.kind === "agile" || pending?.kind === "horn" || pending?.kind === "leader-horn") {
    return applyAction(state, "player", { type: "pick-row", row: "field" })
  }
  if (pending?.kind === "decoy") {
    const target = decoyTargets(state, "player")[0]
    return applyAction(state, "player", target ? { type: "pick-card", instanceId: target.card.instanceId } : { type: "cancel" })
  }
  if (pending?.kind === "medic" || pending?.kind === "leader-revive") {
    const target = reviveOptions(state, "player")[0]
    return applyAction(state, "player", target ? { type: "pick-card", instanceId: target.instanceId } : { type: "skip" })
  }
  if (pending?.kind === "leader-edict") {
    const target = reviveOptions(state, "opponent")[0]
    return applyAction(state, "player", target ? { type: "pick-card", instanceId: target.instanceId } : { type: "cancel" })
  }
  if (pending?.kind === "leader-weather") {
    const card = weatherChoices(state, "player")[0]
    return applyAction(state, "player", card ? { type: "pick-weather", defId: card.defId } : { type: "cancel" })
  }
  if (pending?.kind === "leader-muster") {
    const group = musterChoices(state, "player")[0]
    return applyAction(state, "player", group ? { type: "pick-muster", musterId: group.musterId } : { type: "cancel" })
  }
  const card = state.player.hand[0]
  if (!card) return applyAction(state, "player", { type: "pass" })
  const played = applyAction(state, "player", { type: "play", instanceId: card.instanceId })
  return played === state ? applyAction(state, "player", { type: "pass" }) : played
}

test("full matches between every faction finish", () => {
  const leaders: Record<FactionId, string> = {
    north: "north-banner",
    crown: "crown-shadow",
    forest: "forest-fog",
    pack: "pack-howl",
  }
  for (const faction of FACTION_IDS) {
    for (const seed of [3, 11, 21]) {
      let state = createMatch(faction, leaders[faction], seed)
      let guard = 0
      while (state.phase !== "match-end" && guard < 250) {
        guard += 1
        const before = state.seq
        let next: GameState
        if (state.phase === "mulligan") next = applyAction(state, "player", { type: "confirm-mulligan" })
        else if (state.phase === "choose-starter") next = applyAction(state, "player", { type: "choose-starter", starter: "player" })
        else if (state.phase === "round-end") next = applyAction(state, "player", { type: "continue" })
        else if (state.turn === "opponent") next = takeAiTurn(state)
        else next = human(state)
        if (next === state || (next.seq === before && next.phase === state.phase)) {
          const forced: Action = { type: "pass" }
          const passed = state.turn === "player" && state.phase === "play" ? applyAction(state, "player", forced) : next
          if (passed === state) assert.fail(`${faction} seed ${seed} stalled in ${state.phase}`)
          state = passed
        } else state = next
      }
      assert.equal(state.phase, "match-end", `${faction} seed ${seed} did not finish`)
      assert.ok(state.player.lives === 0 || state.opponent.lives === 0)
      assert.ok(state.player.lives >= 0 && state.opponent.lives >= 0)
    }
  }
})
