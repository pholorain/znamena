"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useCardMotions } from "@/components/game/motion"
import { CardBack, CardFace } from "@/components/game/card-face"
import { HERO, SCENE, STAGE_SHORT } from "@/components/game/stages"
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
  musterChoices,
  reviveOptions,
  rowPower,
  sidePower,
  weatherChoices,
} from "@/lib/engine"
import type { Action, FactionId, GameState, RowId, Side } from "@/lib/types"
import { cn } from "@/lib/utils"

const ENEMY_ROWS: RowId[] = ["siege", "field"]

declare global {
  interface Window {
    __znamenaOnBack?: () => boolean
  }
}

function useAndroidBack(handler: () => boolean) {
  const handlerRef = useRef(handler)
  handlerRef.current = handler
  useEffect(() => {
    window.__znamenaOnBack = () => handlerRef.current()
    return () => {
      delete window.__znamenaOnBack
    }
  }, [])
}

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
  const side = FACTIONS[faction]
  const [rulesOpen, setRulesOpen] = useState(false)
  useAndroidBack(() => {
    if (!rulesOpen) return false
    setRulesOpen(false)
    return true
  })
  return (
    <main className="stage">
      <img key={`${faction}-scene`} src={SCENE[faction].src} alt="" className="stage-scene" />
      <img key={`${faction}-hero`} src={HERO[faction].src} alt="" className="stage-hero" />
      <div className="stage-shade" />
      <header className="stage-nav">
        <span className="stage-brand">Знамёна</span>
        <RulesDialog open={rulesOpen} onOpenChange={setRulesOpen} />
      </header>
      <nav className="stage-list" aria-label="Знамя">
        {(Object.keys(FACTIONS) as FactionId[]).map((id) => (
          <button
            key={id}
            type="button"
            className={cn(faction === id && "is-on")}
            data-testid={`faction-${id}`}
            onClick={() => onFaction(id)}
          >
            {STAGE_SHORT[id]}
          </button>
        ))}
      </nav>
      <section className="stage-copy">
        <p className="stage-quote">«{side.epithet}»</p>
        <h1>{side.name}</h1>
        <p className="stage-passive">{side.passive}</p>
        <div className="stage-leaders">
          {leadersOf(faction).map((leader) => (
            <button
              key={leader.id}
              type="button"
              className={cn("leader-pick", leaderId === leader.id && "is-on")}
              aria-pressed={leaderId === leader.id}
              onClick={() => onLeader(faction, leader.id)}
            >
              <span className="block">{leader.name}</span>
              <span className="leader-text">{leader.text}</span>
            </button>
          ))}
        </div>
        <Button className="war-button" data-testid="start-match" onClick={onStart}>
          К бою
        </Button>
      </section>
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
  const [rulesOpen, setRulesOpen] = useState(false)
  const showCard = (id: string) => {
    setLook(id)
    setLens(id)
  }
  const hideCard = () => {
    setLook(null)
    setLens(null)
  }
  const [pile, setPile] = useState(false)
  const [foePass, setFoePass] = useState<string | null>(null)
  const logHead = useRef<string | null>(null)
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
    const head = match.log[0] ?? null
    if (logHead.current === null) {
      logHead.current = head
      return
    }
    if (head === logHead.current) return
    const previous = logHead.current
    const cut = previous ? match.log.indexOf(previous) : -1
    const added = cut === -1 ? match.log : match.log.slice(0, cut)
    logHead.current = head
    const line = added.find((entry) => entry.includes("пасует") && !entry.startsWith("Вы"))
    if (!line) return
    setFoePass(line.replace(/\s*пасует\.?$/, ""))
    const timer = window.setTimeout(() => setFoePass(null), 2400)
    return () => window.clearTimeout(timer)
  }, [match.log])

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

  useAndroidBack(() => {
    if (lens) {
      hideCard()
      return true
    }
    if (pile) {
      setPile(false)
      return true
    }
    if (rulesOpen) {
      setRulesOpen(false)
      return true
    }
    if (match.pending && match.turn === "player") {
      act(match.pending.kind === "medic" ? { type: "skip" } : { type: "cancel" })
      return true
    }
    if (match.phase === "round-end") {
      act({ type: "continue" })
      return true
    }
    onMenu()
    return true
  })

  const yours = sidePower(match, "player")
  const theirs = sidePower(match, "opponent")
  const leader = leaderById(match.player.leaderId)
  const foe = FACTIONS[match.opponent.faction]
  const you = FACTIONS[match.player.faction]
  const readyLeader = leaderAvailable(match, "player")
  const yourTurn = match.phase === "play" && match.turn === "player" && !match.pending
  const looked = look ? defOf(look) : null

  return (
    <main ref={tableRef} className="table-shell yard felt relative" data-testid="board">
      <div className="seat is-far">
        <span className="seat-mark">{match.round}</span>
        <img className="seat-portrait" src={HERO[match.opponent.faction].src} alt="" />
        <div className="seat-id">
          <p className="seat-name" style={{ color: foe.color }}>{STAGE_SHORT[match.opponent.faction]}</p>
          <p className="seat-title">{leaderById(match.opponent.leaderId).name}</p>
          <Lives lives={match.opponent.lives} color={foe.color} />
          {match.phase === "play" && match.opponent.passed ? <span className="pass-seal">пас</span> : null}
        </div>
        <p className={cn("seat-total", theirs > yours && "is-ahead")}>{theirs}</p>
      </div>
      <div className={cn("foe-hand", match.turn === "opponent" && match.phase === "play" && "is-thinking")}>
          <div className="backs" aria-label={`Карт у соперника: ${match.opponent.hand.length}`}>
          {Array.from({ length: Math.min(match.opponent.hand.length, 10) }, (_, index) => {
            const shown = Math.min(match.opponent.hand.length, 10)
            const turn = (index - (shown - 1) / 2) * 8
            return (
              <span key={index} className="foe-fan" style={{ ["--rot" as string]: `${turn}deg` }}>
                <CardBack factionColor="#c6a15a" />
              </span>
            )
          })}
        </div>
        <span className="foe-count">{match.opponent.hand.length}</span>
      </div>
      {foePass ? (
        <div className="pass-flash" role="status" data-testid="foe-pass">
          <div className="pass-flash-card">
            <p className="pass-flash-word">Пас</p>
            <span className="pass-flash-who">{foePass}</span>
          </div>
        </div>
      ) : null}
      <div className="board-scroll">
        <div className="yard-rows">
          <div className="arena-half is-far">
            {ENEMY_ROWS.map((row) => (
              <BattleRow key={`opponent-${row}`} state={match} side="opponent" row={row} onInspect={showCard} onHold={showCard} onRelease={hideCard} onAct={act} />
            ))}
          </div>
          <div className="arena-half is-near">
            {ROWS.map((row) => (
              <BattleRow key={`player-${row}`} state={match} side="player" row={row} onInspect={showCard} onHold={showCard} onRelease={hideCard} onAct={act} />
            ))}
          </div>
        </div>
        <div className="yard-scores">
          {ENEMY_ROWS.map((row) => (
            <YardScore key={`opponent-${row}`} state={match} side="opponent" row={row} />
          ))}
          {ROWS.map((row) => (
            <YardScore key={`player-${row}`} state={match} side="player" row={row} />
          ))}
        </div>
        <RoundBanner
          state={match}
          onContinue={() => act({ type: "continue" })}
          onChoose={(starter) => act({ type: "choose-starter", starter })}
          onRematch={onRematch}
          onMenu={onMenu}
        />
      </div>
      <div className="seat is-near">
        <img className="seat-portrait" src={HERO[match.player.faction].src} alt="" />
        <div className="seat-id">
          <p className="seat-name" style={{ color: you.color }}>{STAGE_SHORT[match.player.faction]}</p>
          <p className="seat-title">{leader.name}</p>
          <Lives lives={match.player.lives} color={you.color} />
          {match.phase === "play" && match.player.passed ? <span className="pass-seal">пас</span> : null}
        </div>
        <p className={cn("seat-total", yours > theirs && "is-ahead")}>{yours}</p>
      </div>
      {match.phase === "mulligan" ? (
        <Button className="seat-pass" data-testid="confirm-mulligan" onClick={() => act({ type: "confirm-mulligan" })}>
          В бой
        </Button>
      ) : (
        <Button className="seat-pass" data-testid="pass" disabled={!yourTurn} onClick={() => act({ type: "pass" })}>
          Пас
        </Button>
      )}

      <ChoiceBar state={match} onAct={act} onInspect={showCard} onHold={showCard} onRelease={hideCard} />
      <footer className="table-foot flex flex-wrap items-center gap-2">
        <Button variant="outline" disabled={!readyLeader} onClick={() => act({ type: "leader" })}>
          {leader.name}
        </Button>
        <Button variant="outline" onClick={() => setPile(true)}>
          Сброс {match.player.discard.length}/{match.opponent.discard.length}
        </Button>
        <RulesDialog open={rulesOpen} onOpenChange={setRulesOpen} />
        {match.phase !== "match-end" ? (
          <button type="button" className="text-button ml-auto" onClick={() => act({ type: "resign" })}>
            Сдаться
          </button>
        ) : null}
      </footer>
      {looked ? (
        <p className="look-line">
          <span className="text-[var(--ivory)]">{looked.name}. </span>
          {looked.flavor} {describe(looked)}
        </p>
      ) : null}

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

function Lives({ lives }: { lives: number; color: string }) {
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
        <i key={index} className={index < lives ? "is-lit" : undefined} />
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

function YardScore({ state, side, row }: { state: GameState; side: Side; row: RowId }) {
  const weather = state.weather[row]
  const horn = state.rows[side][row].horn
  return (
    <p className="yard-num">
      <span>{rowPower(state, side, row)}</span>
      {weather ? <i>{row === "field" ? "стужа" : "ливень"}</i> : horn ? <i>рог</i> : null}
    </p>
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
        {state.weather[row] ? <span className="row-weather">{row === "field" ? "стужа" : "ливень"}</span> : null}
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

function RulesDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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
