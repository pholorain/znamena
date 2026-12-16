"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useCardMotions } from "@/components/game/motion"
import { CardBack, CardFace } from "@/components/game/card-face"
import { Sprite } from "@/components/game/sprites"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { takeAiTurn } from "@/lib/ai"
import {
  FACTIONS,
  ROW_NAME,
  ROWS,
  RULES,
  defOf,
  describe,
  tags,
  isReviveable,
  leaderById,
  leadersOf,
} from "@/lib/catalog"
import {
  applyAction,
  cardPower,
  createMatch,
  leaderAvailable,
  mulliganLimit,
  musterChoices,
  reviveOptions,
  rowPower,
  sidePower,
  weatherChoices,
} from "@/lib/engine"
import type { Action, FactionId, GameState, RowId, Side } from "@/lib/types"
import { cn } from "@/lib/utils"

const ENEMY_ROWS: RowId[] = ["siege", "field"]

export function Game() {
  const [faction, setFaction] = useState<FactionId>("north")
  const [leaderId, setLeaderId] = useState("north-banner")
  const [match, setMatch] = useState<GameState | null>(null)

  function begin(nextFaction = faction, nextLeader = leaderId) {
    setFaction(nextFaction)
    setLeaderId(nextLeader)
    setMatch(createMatch(nextFaction, nextLeader, Math.floor(Math.random() * 1_000_000_000)))
  }

  if (!match) {
    return (
      <Menu
        faction={faction}
        leaderId={leaderId}
        onFaction={(id) => {
          setFaction(id)
          setLeaderId(leadersOf(id)[0]!.id)
        }}
        onLeader={(factionId, id) => {
          setFaction(factionId)
          setLeaderId(id)
        }}
        onStart={() => begin()}
      />
    )
  }

  return (
    <Table
      match={match}
      setMatch={setMatch}
      onRematch={() => begin(match.player.faction, match.player.leaderId)}
      onMenu={() => setMatch(null)}
    />
  )
}

function Menu({
  faction,
  leaderId,
  onFaction,
  onLeader,
  onStart,
}: {
  faction: FactionId
  leaderId: string
  onFaction: (id: FactionId) => void
  onLeader: (factionId: FactionId, id: string) => void
  onStart: () => void
}) {
  return (
    <main className="menu-shell felt mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8 sm:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.28em] text-[var(--brass)] uppercase">Поле и осада</p>
          <h1 className="wordmark mt-2 text-6xl sm:text-7xl">Знамёна</h1>
          <p className="mt-3 max-w-xl text-lg text-[var(--ivory-dim)]">
            Два знамени. Кто соберёт больше силы — забирает раунд. Потеряли оба — партия кончена.
          </p>
        </div>
        <RulesDialog />
      </header>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(Object.keys(FACTIONS) as FactionId[]).map((id) => {
          const side = FACTIONS[id]
          const selected = faction === id
          return (
            <div key={id} className={cn("faction-card", selected && "is-on")}>
              <button type="button" className="text-left" data-testid={`faction-${id}`} onClick={() => onFaction(id)}>
                <Sprite mark={id === "north" ? "banner" : id === "crown" ? "crown" : id === "forest" ? "leaf" : "wolf"} color={side.color} className="mb-3 h-16 w-16" />
                <span className="wordmark block text-4xl" style={{ color: side.color }}>
                  {side.name}
                </span>
                <span className="mt-1 block text-sm text-[var(--ivory-dim)]">{side.epithet}</span>
                <span className="mt-3 block text-sm leading-snug">{side.passive}</span>
              </button>
              <div className="mt-auto grid gap-2">
                {leadersOf(id).map((leader) => (
                  <button
                    key={leader.id}
                    type="button"
                    className={cn("leader-pick", leaderId === leader.id && "is-on")}
                    aria-pressed={leaderId === leader.id}
                    onClick={() => onLeader(id, leader.id)}
                  >
                    <span className="block font-semibold">{leader.name}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-[var(--ivory-dim)]">{leader.text}</span>
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      <div className="menu-start flex flex-wrap items-center gap-4">
        <Button className="war-button" data-testid="start-match" onClick={onStart}>
          К бою
        </Button>
        <p className="max-w-md text-sm text-[var(--ivory-dim)]">
          Соперник сядет напротив со своей колодой. Пас бережёт руку: иногда раунд дешевле отдать, чем выложить героя.
        </p>
      </div>
    </main>
  )
}

function Table({
  match,
  setMatch,
  onRematch,
  onMenu,
}: {
  match: GameState
  setMatch: (value: GameState | ((current: GameState | null) => GameState | null)) => void
  onRematch: () => void
  onMenu: () => void
}) {
  const [look, setLook] = useState<string | null>(null)
  const [lens, setLens] = useState<string | null>(null)
  const showCard = (id: string) => {
    setLook(id)
    setLens(id)
  }
  const hideCard = () => {
    setLook(null)
    setLens(null)
  }
  const [pile, setPile] = useState(false)
  const tableRef = useRef<HTMLElement>(null)
  const handRef = useRef<HTMLDivElement>(null)
  useCardMotions(tableRef, layoutKey(match))
  useLayoutEffect(() => {
    const row = handRef.current
    if (!row) return
    const fit = () => {
      const card = row.querySelector<HTMLElement>(".card-hand")
      const count = row.querySelectorAll(".fan").length
      const cardW = card?.offsetWidth ?? 0
      const styles = getComputedStyle(row)
      const pad = parseFloat(styles.paddingLeft) + parseFloat(styles.paddingRight)
      const available = row.clientWidth - pad
      const fitted = count <= 1 ? cardW : (available - cardW) / (count - 1)
      const step = Math.min(cardW * 0.82, Math.max(12, fitted))
      row.style.setProperty("--step", `${step}px`)
      row.style.setProperty("--card-w", `${cardW}px`)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(row)
    return () => observer.disconnect()
  }, [match.player.hand.length])

  useEffect(() => {
    if (match.phase !== "play" || match.turn !== "opponent") return
    const seq = match.seq
    const timer = window.setTimeout(() => {
      setMatch((current) => {
        if (!current || current.seq !== seq || current.turn !== "opponent" || current.phase !== "play") return current
        return takeAiTurn(current)
      })
    }, 880)
    return () => window.clearTimeout(timer)
  }, [match, setMatch])

  function act(action: Action) {
    setMatch((current) => (current ? applyAction(current, "player", action) : current))
  }

  const yours = sidePower(match, "player")
  const theirs = sidePower(match, "opponent")
  const leader = leaderById(match.player.leaderId)
  const foe = FACTIONS[match.opponent.faction]
  const you = FACTIONS[match.player.faction]
  const readyLeader = leaderAvailable(match, "player")
  const yourTurn = match.phase === "play" && match.turn === "player" && !match.pending
  const looked = look ? defOf(look) : null

  return (
    <main ref={tableRef} className="table-shell felt relative mx-auto flex min-h-dvh max-w-[1240px] flex-col gap-2 px-2 py-2 sm:px-4" data-testid="board">
      <header className="table-head flex flex-wrap items-center justify-between gap-3">
        <SideTitle name={foe.name} leader={leaderById(match.opponent.leaderId).name} lives={match.opponent.lives} color={foe.color} passed={match.phase === "play" && match.opponent.passed} />
        <div className="round-meta text-center">
          <p className="text-xs tracking-[0.22em] text-[var(--brass)] uppercase">Раунд {match.round}</p>
          <p className="text-sm text-[var(--ivory-dim)]">
            Колода {match.player.deck.length} · у соперника {match.opponent.deck.length}
          </p>
        </div>
        <SideTitle name={you.name} leader={leader.name} lives={match.player.lives} color={you.color} passed={match.phase === "play" && match.player.passed} align="end" />
      </header>

      <div className={cn("foe-hand flex items-center gap-2", match.turn === "opponent" && match.phase === "play" && "is-thinking")}>
        <div className="backs flex gap-1" aria-label={`Карт у соперника: ${match.opponent.hand.length}`}>
          {Array.from({ length: Math.min(match.opponent.hand.length, 12) }, (_, index) => (
            <CardBack key={index} factionColor={foe.color} />
          ))}
        </div>
        <span className="text-sm text-[var(--ivory-dim)]">{match.opponent.hand.length} в руке</span>
      </div>

      <div className="board-scroll relative">
        <div className="arena">
          <div className="arena-half is-far">
            {ENEMY_ROWS.map((row) => (
              <BattleRow key={`opponent-${row}`} state={match} side="opponent" row={row} onInspect={showCard} onHold={showCard} onRelease={hideCard} onAct={act} />
            ))}
          </div>
          <aside className="tally">
            <ScoreNum value={theirs} ahead={theirs > yours} />
            <WeatherPills state={match} />
            <ScoreNum value={yours} ahead={yours > theirs} />
          </aside>
          <div className="arena-half is-near">
            {ROWS.map((row) => (
              <BattleRow key={`player-${row}`} state={match} side="player" row={row} onInspect={showCard} onHold={showCard} onRelease={hideCard} onAct={act} />
            ))}
          </div>
        </div>
        <p key={match.log[0]} className="score-log arena-log">
          {match.log[0]}
        </p>
        <RoundBanner
          state={match}
          onContinue={() => act({ type: "continue" })}
          onChoose={(starter) => act({ type: "choose-starter", starter })}
          onRematch={onRematch}
          onMenu={onMenu}
        />
      </div>

      <ChoiceBar state={match} onAct={act} onInspect={showCard} onHold={showCard} onRelease={hideCard} />
      <footer className="table-foot flex flex-wrap items-center gap-2">
        {match.phase === "mulligan" ? (
          <Button className="war-button" data-testid="confirm-mulligan" onClick={() => act({ type: "confirm-mulligan" })}>
            В бой
          </Button>
        ) : (
          <Button className="war-button" data-testid="pass" disabled={!yourTurn} onClick={() => act({ type: "pass" })}>
            Пас
          </Button>
        )}
        <Button variant="outline" disabled={!readyLeader} onClick={() => act({ type: "leader" })}>
          {leader.name}
        </Button>
        <Button variant="outline" onClick={() => setPile(true)}>
          Сброс {match.player.discard.length}/{match.opponent.discard.length}
        </Button>
        <RulesDialog />
        {match.phase !== "match-end" ? (
          <button type="button" className="text-button ml-auto" onClick={() => act({ type: "resign" })}>
            Сдаться
          </button>
        ) : null}
      </footer>
      <p className="look-line">
        {looked ? (
          <>
            <span className="text-[var(--ivory)]">{looked.name}. </span>
            {looked.flavor} {describe(looked)}
          </>
        ) : (
          statusLine(match)
        )}
      </p>

      <div className="hand-bay">
      <div className="hand-row" ref={handRef}>
        {match.player.hand.map((card, index) => {
          const count = match.player.hand.length
          const shift = index - (count - 1) / 2
          const spread = Math.min(1.05, 6.5 / Math.max(count - 1, 1))
          return (
          <span key={card.instanceId} className="fan" style={{ ["--i" as string]: index, ["--rot" as string]: `${shift * spread}deg` }}>
          <span className="card-slot" data-card={card.instanceId} data-where="hand" data-owner="player">
            <CardFace
              defId={card.defId}
              size="hand"
              lifted={match.mulligan.includes(card.instanceId)}
              testId={`hand-${card.instanceId}`}
              onInspect={() => showCard(card.defId)}
              onHold={() => showCard(card.defId)}
              onRelease={hideCard}
              onClick={() => {
                if (match.phase === "mulligan") act({ type: "toggle-mulligan", instanceId: card.instanceId })
                else if (yourTurn) act({ type: "play", instanceId: card.instanceId })
              }}
            />
          </span>
          </span>
          )
        })}
        {match.player.hand.length === 0 ? <p className="row-empty self-center">В руке пусто.</p> : null}
      </div>
      <div className="draw-deck" aria-label={`В колоде ${match.player.deck.length}`}>
        {match.player.deck.length > 0 ? (
          <>
            <i />
            <i />
            <i />
            <span>{match.player.deck.length}</span>
          </>
        ) : (
          <span className="deck-empty">пусто</span>
        )}
      </div>
      </div>

      <DiscardDialog open={pile} onOpenChange={setPile} state={match} onInspect={showCard} onHold={showCard} onRelease={hideCard} />
      {lens ? <CardLens defId={lens} onClose={hideCard} /> : null}
      <p className="sr-only" aria-live="polite">
        {match.log[0]}
      </p>
    </main>
  )
}

function SideTitle({
  name,
  leader,
  lives,
  color,
  passed,
  align = "start",
}: {
  name: string
  leader: string
  lives: number
  color: string
  passed: boolean
  align?: "start" | "end"
}) {
  return (
    <div className={cn("side-title min-w-40", align === "end" && "text-right")}>
      <p className="font-heading text-xl leading-none" style={{ color }}>
        {name}
      </p>
      <p className="leader-line mt-1 text-xs text-[var(--ivory-dim)]">{leader}</p>
      <div className={cn("mt-1 flex items-center gap-2", align === "end" && "justify-end")}>
        <Lives lives={lives} color={color} />
        {passed ? <span className="pass-seal">пас</span> : null}
      </div>
    </div>
  )
}

function Lives({ lives, color }: { lives: number; color: string }) {
  const prev = useRef(lives)
  const [hit, setHit] = useState(false)
  useEffect(() => {
    if (lives < prev.current) {
      setHit(true)
      const timer = window.setTimeout(() => setHit(false), 480)
      prev.current = lives
      return () => window.clearTimeout(timer)
    }
    prev.current = lives
  }, [lives])
  return (
    <span className={cn("lives", hit && "is-hit")} aria-label={`Знамени: ${lives}`}>
      {[0, 1].map((index) => (
        <i key={index} style={index < lives ? { background: color } : undefined} />
      ))}
    </span>
  )
}

function RowPower({ value }: { value: number }) {
  const prev = useRef(value)
  const [bump, setBump] = useState(false)
  useEffect(() => {
    if (prev.current === value) return
    setBump(true)
    prev.current = value
    const timer = window.setTimeout(() => setBump(false), 420)
    return () => window.clearTimeout(timer)
  }, [value])
  return <p className={cn("row-power font-heading text-2xl leading-none", bump && "is-bump")}>{value}</p>
}

function ScoreNum({ value, ahead, align }: { value: number; ahead: boolean; align?: "end" }) {
  const prev = useRef(value)
  const [bump, setBump] = useState(false)
  useEffect(() => {
    if (prev.current === value) return
    setBump(true)
    prev.current = value
    const timer = window.setTimeout(() => setBump(false), 460)
    return () => window.clearTimeout(timer)
  }, [value])
  return <p className={cn("score-num", align === "end" && "text-right", ahead && "is-ahead", bump && "is-bump")}>{value}</p>
}

function WeatherPills({ state }: { state: GameState }) {
  const active = ROWS.filter((row) => state.weather[row])
  if (!active.length) return <span className="text-xs text-[var(--ivory-dim)]">небо чистое</span>
  return (
    <span className="text-xs text-[var(--ivory)]">
      {active.map((row) => (row === "field" ? "стужа" : "ливень")).join(" · ")}
    </span>
  )
}

function usePackedRow(count: number) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const row = ref.current
    if (!row) return
    const fit = () => {
      const card = row.querySelector<HTMLElement>(".card-board")
      const n = row.querySelectorAll(".card-slot").length
      const cardW = card?.offsetWidth ?? 0
      const fitted = n <= 1 ? cardW : (row.clientWidth - cardW) / Math.max(n - 1, 1)
      const step = n <= 1 ? cardW : Math.min(cardW + 8, Math.max(18, fitted))
      row.style.setProperty("--step", `${step}px`)
      row.style.setProperty("--card-w", `${Math.max(cardW, 1)}px`)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(row)
    return () => observer.disconnect()
  }, [count])
  return ref
}

function BattleRow({
  state,
  side,
  row,
  onInspect,
  onHold,
  onRelease,
  onAct,
}: {
  state: GameState
  side: Side
  row: RowId
  onInspect: (id: string) => void
  onHold: (id: string) => void
  onRelease: () => void
  onAct: (action: Action) => void
}) {
  const pending = state.pending
  const hot =
    state.turn === "player" &&
    side === "player" &&
    (pending?.kind === "horn" || pending?.kind === "leader-horn") &&
    !state.rows.player[row].horn
  const weatherClass = state.weather[row] ? (row === "field" ? "is-frost" : "is-rain") : ""
  const cards = state.rows[side][row].cards
  const rowRef = usePackedRow(cards.length)

  return (
    <div
      className={cn("row-plate", weatherClass, hot && "is-hot")}
      data-testid={`row-${side}-${row}`}
      onClick={() => {
        if (hot) onAct({ type: "pick-row", row })
      }}
    >
      <div className="row-meta">
        <p className="row-label text-[0.68rem] tracking-wide text-[var(--ivory-dim)] uppercase">
          <span className="row-long">{ROW_NAME[row]}</span>
          <span className="row-short">{row === "field" ? "Поле" : "Осада"}</span>
        </p>
        <RowPower value={rowPower(state, side, row)} />
        {state.rows[side][row].horn ? <span className="row-horn text-[0.68rem] text-[var(--brass)]">рог</span> : null}
      </div>
      <div className="row-cards" ref={rowRef}>
        {cards.length === 0 ? <span className="row-empty">пусто</span> : null}
        {cards.map((card, index) => {
          const decoyHot =
            pending?.kind === "decoy" && side === "player" && card.owner === "player" && isReviveable(defOf(card.defId))
          return (
            <span key={card.instanceId} className="card-slot" data-card={card.instanceId} data-where="board" data-owner={side} style={{ ["--i" as string]: index }}>
              <CardFace
                defId={card.defId}
                power={cardPower(state, side, row, card)}
                linger={Boolean(card.linger) || (state.phase === "round-end" && state.stayed?.card.instanceId === card.instanceId)}
                hot={Boolean(decoyHot)}
                onInspect={() => onInspect(card.defId)}
                onHold={() => onHold(card.defId)}
                onRelease={onRelease}
                onClick={
                  decoyHot
                    ? () => onAct({ type: "pick-card", instanceId: card.instanceId })
                    : undefined
                }
              />
            </span>
          )
        })}
      </div>
    </div>
  )
}

function ChoiceBar({
  state,
  onAct,
  onInspect,
  onHold,
  onRelease,
}: {
  state: GameState
  onAct: (action: Action) => void
  onInspect: (id: string) => void
  onHold: (id: string) => void
  onRelease: () => void
}) {
  const pending = state.pending
  if (!pending || state.turn !== "player") return null
  const medicLike = pending.kind === "medic" || pending.kind === "leader-revive"
  const options = medicLike
    ? reviveOptions(state, "player")
    : pending.kind === "leader-edict"
      ? reviveOptions(state, "opponent")
      : []
  const weather = pending.kind === "leader-weather" ? weatherChoices(state, "player") : []
  const musters = pending.kind === "leader-muster" ? musterChoices(state, "player") : []
  const showCancel = !(pending.kind === "agile" && pending.origin === "discard")

  return (
    <div className="choice-bar flex items-center gap-2 overflow-x-auto">
      {options.map((card) => (
        <span key={card.instanceId} className="card-slot" data-card={card.instanceId} data-where="choice" data-owner="player">
          <CardFace
            defId={card.defId}
            hot
            onInspect={() => onInspect(card.defId)}
            onHold={() => onHold(card.defId)}
            onRelease={onRelease}
            onClick={() => onAct({ type: "pick-card", instanceId: card.instanceId })}
          />
        </span>
      ))}
      {weather.map((card) => (
        <CardFace
          key={card.instanceId}
          defId={card.defId}
          hot
          onInspect={() => onInspect(card.defId)}
          onHold={() => onHold(card.defId)}
          onRelease={onRelease}
          onClick={() => onAct({ type: "pick-weather", defId: card.defId })}
        />
      ))}
      {musters.map((group) => (
        <Button key={group.musterId} variant="outline" onClick={() => onAct({ type: "pick-muster", musterId: group.musterId })}>
          {group.name} ×{group.count}
        </Button>
      ))}
      {showCancel ? (
        <Button variant="ghost" onClick={() => onAct(pending.kind === "medic" ? { type: "skip" } : { type: "cancel" })}>
          {pending.kind === "medic" ? "Не возвращать" : "Отмена"}
        </Button>
      ) : null}
    </div>
  )
}

function RoundBanner({
  state,
  onContinue,
  onChoose,
  onRematch,
  onMenu,
}: {
  state: GameState
  onContinue: () => void
  onChoose: (starter: Side) => void
  onRematch: () => void
  onMenu: () => void
}) {
  if (state.phase === "choose-starter") {
    return (
      <div className="board-overlay absolute inset-0 z-10 flex items-center justify-center bg-black/45 p-4">
        <div className="banner-panel">
          <p className="wordmark text-4xl">Кто открывает раунд?</p>
          <p className="mt-2 text-sm text-[var(--ivory-dim)]">Лесной Союз ходит первым только если сам так решил. Вторым обычно спокойнее.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button className="war-button" data-testid="start-self" onClick={() => onChoose("player")}>
              Я
            </Button>
            <Button variant="outline" data-testid="start-foe" onClick={() => onChoose("opponent")}>
              Соперник
            </Button>
          </div>
        </div>
      </div>
    )
  }

  if (state.phase !== "round-end" && state.phase !== "match-end") return null
  const last = state.recap[state.recap.length - 1]
  const copy = resultCopy(state)
  return (
    <div className="board-overlay absolute inset-0 z-10 flex items-center justify-center bg-black/45 p-4">
      <div className="banner-panel">
        <p className="wordmark text-5xl">{copy.title}</p>
        {last ? (
          <p className="mt-2 font-heading text-3xl tabular-nums">
            {last.player} : {last.opponent}
          </p>
        ) : null}
        <p className="mt-2 text-sm text-[var(--ivory-dim)]">{copy.detail}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {state.phase === "round-end" ? (
            <Button className="war-button" data-testid="continue-round" onClick={onContinue}>
              Дальше
            </Button>
          ) : (
            <>
              <Button className="war-button" data-testid="rematch" onClick={onRematch}>
                Ещё партия
              </Button>
              <Button variant="outline" onClick={onMenu}>
                Другое знамя
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function resultCopy(state: GameState): { title: string; detail: string } {
  if (state.matchWinner === "player") return { title: "Знамёна ваши", detail: "Соперник потерял оба знамени." }
  if (state.matchWinner === "opponent") return { title: "Знамя пало", detail: "Два потерянных раунда, и стол остаётся за соперником." }
  if (state.matchWinner === "tie") return { title: "Оба знамени пали", detail: "Ничья погасила последние жизни." }
  const last = state.recap[state.recap.length - 1]
  if (!last) return { title: "Раунд закрыт", detail: "" }
  if (last.winner === "tie") return { title: "Ничья на поле", detail: "Гаснет по знамени с каждой стороны." }
  if (last.player === last.opponent) {
    return {
      title: last.winner === "player" ? "Ничья ваша" : "Ничью забрали",
      detail: "Чёрная Корона решает равный счёт.",
    }
  }
  if (last.winner === "player") {
    return {
      title: "Раунд ваш",
      detail: state.player.faction === "forest" ? "Дальше выберете, кто откроет следующий раунд." : "Следующий раунд вы начнёте первыми.",
    }
  }
  return {
    title: "Раунд за соперником",
    detail: state.player.faction === "forest" ? "Вы всё равно выберете, кто откроет следующий." : "Следующий раунд откроет соперник.",
  }
}

function layoutKey(state: GameState) {
  const rowIds = (side: Side) => ROWS.map((row) => state.rows[side][row].cards.map((card) => card.instanceId).join(",")).join(";")
  return [state.seq, state.phase, state.player.hand.map((card) => card.instanceId).join(","), rowIds("player"), rowIds("opponent")].join("|")
}

function statusLine(state: GameState): string {
  if (state.phase === "mulligan") {
    const limit = mulliganLimit(state.player.leaderId)
    return `Смените до ${limit} карт и нажмите «В бой». Выбрано ${state.mulligan.length}.`
  }
  if (state.phase === "choose-starter") return "Выберите, кто ходит первым."
  if (state.turn === "opponent" && state.phase === "play") return "Соперник думает."
  const pending = state.pending
  if (pending?.kind === "agile") return "Ловкая карта встаёт на общее поле."
  if (pending?.kind === "horn" || pending?.kind === "leader-horn") return "Нажмите на свой ряд, который нужно удвоить."
  if (pending?.kind === "decoy") return "Нажмите на своего бойца, чтобы вернуть его в руку."
  if (pending?.kind === "medic" || pending?.kind === "leader-revive") return "Кого вернуть из сброса?"
  if (pending?.kind === "leader-weather") return "Какую погоду разыграть?"
  if (pending?.kind === "leader-muster") return "Какую стаю вызвать из колоды?"
  if (pending?.kind === "leader-edict") return "Кого забрать из сброса соперника?"
  if (state.phase === "play" && state.player.hand.length === 0) return "В руке пусто. Остаётся пас или умение командира."
  if (state.phase === "play") return "Ваш ход. Карта или пас: пас сохраняет то, что ещё в руке."
  return state.log[0] ?? ""
}

function CardLens({ defId, onClose }: { defId: string; onClose: () => void }) {
  const card = defOf(defId)
  const faction = card.faction === "neutral" ? "Нейтральная" : FACTIONS[card.faction].name
  const row = card.row === "special" ? "Особая карта" : ROW_NAME[card.row]
  const marks = tags(card)

  return (
    <div className="lens" role="dialog" aria-modal="true" aria-label={card.name} onPointerDown={onClose}>
      <article className="lens-sheet" onPointerDown={(event) => event.stopPropagation()}>
        <CardFace defId={defId} size="focus" />
        <div className="lens-copy">
          <p className="wordmark text-4xl">{card.name}</p>
          <p className="lens-stat">Сила {card.power === 0 ? "—" : card.power}</p>
          <p>
            {faction} · {row}
          </p>
          {marks.length ? <p className="lens-tags">{marks.join(" · ")}</p> : null}
          <p className="lens-flavor">{card.flavor}</p>
          <p>{describe(card)}</p>
        </div>
      </article>
    </div>
  )
}

function RulesDialog() {
  return (
    <Dialog>
      <DialogTrigger className="text-button">Как играть</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl">Как держать знамя</DialogTitle>
          <DialogDescription>Коротко о дуэли, без строевого устава.</DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
          {RULES.map((rule) => (
            <section key={rule.title}>
              <h3 className="font-heading text-xl">{rule.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{rule.body}</p>
            </section>
          ))}
          <section>
            <h3 className="font-heading text-xl">Четыре знамени</h3>
            <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
              {(Object.keys(FACTIONS) as FactionId[]).map((id) => (
                <li key={id}>
                  <span className="text-foreground">{FACTIONS[id].name}.</span> {FACTIONS[id].passive}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function DiscardDialog({
  open,
  onOpenChange,
  state,
  onInspect,
  onHold,
  onRelease,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  state: GameState
  onInspect: (id: string) => void
  onHold: (id: string) => void
  onRelease: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl">Сброс</DialogTitle>
          <DialogDescription>Сыгранные карты. Лекарь и эдикт берут отсюда.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Pile title="Ваш" cards={state.player.discard} onInspect={onInspect} onHold={onHold} onRelease={onRelease} />
          <Pile title={FACTIONS[state.opponent.faction].name} cards={state.opponent.discard} onInspect={onInspect} onHold={onHold} onRelease={onRelease} />
        </div>
      </DialogContent>
    </Dialog>
  )
}

function Pile({
  title,
  cards,
  onInspect,
  onHold,
  onRelease,
}: {
  title: string
  cards: GameState["player"]["discard"]
  onInspect: (id: string) => void
  onHold: (id: string) => void
  onRelease: () => void
}) {
  return (
    <section>
      <h3 className="mb-2 font-heading text-xl">{title}</h3>
      {cards.length === 0 ? <p className="text-sm text-muted-foreground">Пока пусто.</p> : null}
      <div className="flex flex-wrap gap-2">
        {cards.map((card) => (
          <CardFace key={card.instanceId} defId={card.defId} onInspect={() => onInspect(card.defId)} onHold={() => onHold(card.defId)} onRelease={onRelease} />
        ))}
      </div>
    </section>
  )
}
