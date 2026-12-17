"use client"

import { useState, useSyncExternalStore, type ReactNode } from "react"
import { CardFace } from "@/components/game/card-face"
import { HERO, SCENE, STAGE_SHORT } from "@/components/game/stages"
import { Button } from "@/components/ui/button"
import { DECKS, FACTIONS, defOf, describe, isUnit, leadersOf, rarityLine } from "@/lib/catalog"
import {
  addCard,
  canAdd,
  canRemove,
  currentLoadout,
  playable,
  poolOf,
  removeCard,
  serverLoadout,
  subscribeLoadout,
  tally,
  writeLoadout,
  type Loadout,
} from "@/lib/deck"
import { play } from "@/lib/sound"
import type { FactionId } from "@/lib/types"
import { cn } from "@/lib/utils"

type Tab = "shop" | "deck" | "battle" | "events" | "clan"

const TABS: { id: Tab; label: string }[] = [
  { id: "shop", label: "Магазин" },
  { id: "deck", label: "Колода" },
  { id: "battle", label: "Бой" },
  { id: "events", label: "События" },
  { id: "clan", label: "Клан" },
]

export function Hub({
  tools,
  onStart,
}: {
  tools: ReactNode
  onStart: (faction: FactionId, leaderId: string, deck: string[]) => void
}) {
  const [tab, setTab] = useState<Tab>("battle")
  const loadout = useSyncExternalStore(subscribeLoadout, currentLoadout, serverLoadout)

  const faction = loadout.faction
  const deck = loadout.decks[faction] ?? []
  const side = FACTIONS[faction]
  function update(recipe: (current: Loadout) => Loadout) {
    writeLoadout(recipe(currentLoadout()))
  }

  function chooseFaction(id: FactionId) {
    play("menu")
    const leaders = leadersOf(id)
    update((current) => ({
      ...current,
      faction: id,
      leaderId: leaders.some((item) => item.id === current.leaderId) ? current.leaderId : leaders[0]!.id,
    }))
  }

  function changeDeck(next: string[]) {
    update((current) => ({
      ...current,
      decks: { ...current.decks, [current.faction]: next },
    }))
  }

  return (
    <main className={cn("hub", tab === "battle" && "is-battle")}>
      {tab === "battle" ? (
        <BattleHub
          faction={faction}
          motto={side.epithet}
          tools={tools}
          ready={playable(deck)}
          onDeck={() => setTab("deck")}
          onStart={() => {
            play("start")
            onStart(faction, loadout.leaderId, deck)
          }}
        />
      ) : null}
      {tab === "deck" ? (
        <DeckBuilder
          faction={faction}
          deck={deck}
          onFaction={chooseFaction}
          onAdd={(id) => changeDeck(addCard(deck, id))}
          onRemove={(id) => changeDeck(removeCard(deck, id))}
          onReset={() => {
            play("tap")
            changeDeck([...DECKS[faction]])
          }}
        />
      ) : null}
      {tab === "shop" ? <Placeholder title="Магазин" kind="shop" /> : null}
      {tab === "events" ? <Placeholder title="События" kind="events" /> : null}
      {tab === "clan" ? <Placeholder title="Клан" kind="clan" /> : null}
      <nav className="dock" aria-label="Разделы">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={cn("dock-tab", item.id === "battle" && "is-center", tab === item.id && "is-on")}
            data-testid={`tab-${item.id}`}
            aria-current={tab === item.id ? "page" : undefined}
            onClick={() => {
              if (tab !== item.id) play("tap")
              setTab(item.id)
            }}
          >
            <DockIcon kind={item.id} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </main>
  )
}

function BattleHub({
  faction,
  motto,
  tools,
  ready,
  onDeck,
  onStart,
}: {
  faction: FactionId
  motto: string
  tools: ReactNode
  ready: boolean
  onDeck: () => void
  onStart: () => void
}) {
  return (
    <section className="hub-battle">
      <img key={faction} src={SCENE[faction].src} alt="" className="hub-scene" />
      <img src={HERO[faction].src} alt="" className="hub-hero" />
      <div className="hub-shade" />
      <header className="hub-top">
        <div>
          <p className="hub-brand">Знамёна</p>
          <button type="button" className="hub-loadout" onClick={onDeck}>
            {FACTIONS[faction].name}
          </button>
        </div>
        <span className="stage-tools">{tools}</span>
      </header>
      <div className="hub-fight">
        <p className="hub-motto">«{motto}»</p>
        <h1>{FACTIONS[faction].name}</h1>
        <Button className="war-button hub-go" data-testid="start-match" disabled={!ready} onClick={onStart}>
          ◆ В бой
        </Button>
      </div>
    </section>
  )
}

function DeckBuilder({
  faction,
  deck,
  onFaction,
  onAdd,
  onRemove,
  onReset,
}: {
  faction: FactionId
  deck: string[]
  onFaction: (id: FactionId) => void
  onAdd: (id: string) => void
  onRemove: (id: string) => void
  onReset: () => void
}) {
  const [focus, setFocus] = useState<string | null>(null)
  const [peek, setPeek] = useState<string | null>(null)
  const sum = tally(deck)
  const counts = new Map<string, number>()
  for (const id of deck) counts.set(id, (counts.get(id) ?? 0) + 1)
  const looked = focus ? defOf(focus) : null
  const lookedCount = focus ? counts.get(focus) ?? 0 : 0

  return (
    <section className="hub-page">
      <header className="deck-head">
        <div>
          <p className="hub-kicker">◆ Колода</p>
          <h1>{FACTIONS[faction].name}</h1>
        </div>
        <p className="deck-sum">
          {sum.cards}/25 · отряды {sum.units} · сила {sum.power}
        </p>
        <button type="button" className="text-button" onClick={onReset}>
          ◆ Сбросить
        </button>
      </header>
      <div className="deck-factions" role="tablist" aria-label="Знамя">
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
      </div>
      {focus ? (
      <VoidCard
        defId={looked?.id ?? null}
        count={lookedCount}
        canAdd={Boolean(focus && canAdd(deck, focus))}
        canRemove={Boolean(focus && canRemove(deck, focus))}
        onAdd={() => {
          if (!focus || !canAdd(deck, focus)) return
          play("tap")
          onAdd(focus)
        }}
        onRemove={() => {
          if (!focus || !canRemove(deck, focus)) return
          play("tap")
          onRemove(focus)
        }}
      />
      ) : null}
      <div className="deck-scroll">
        <section>
          <h2>В колоде</h2>
          <div className="deck-grid">
            {[...counts.entries()].map(([id, count]) => (
              <div key={id} className={cn("deck-tile", focus === id && "is-on", !canRemove(deck, id) && "is-locked")}>
                <CardFace
                  defId={id}
                  size="board"
                  onHold={() => setPeek(id)}
                  onRelease={() => setPeek(null)}
                  onClick={() => {
                    play("tap")
                    setFocus(id)
                  }}
                />
                <i>×{count}</i>
              </div>
            ))}
          </div>
        </section>
        <section>
          <h2>Доступные</h2>
          <div className="deck-grid">
            {poolOf(faction).map((card) => {
              const count = counts.get(card.id) ?? 0
              return (
                <div key={card.id} className={cn("deck-tile", focus === card.id && "is-on", !canAdd(deck, card.id) && "is-full")}>
                  <CardFace
                    defId={card.id}
                    size="board"
                    onHold={() => setPeek(card.id)}
                    onRelease={() => setPeek(null)}
                    onClick={() => {
                      play("tap")
                      setFocus(card.id)
                    }}
                  />
                  {count > 0 ? <i>×{count}</i> : null}
                </div>
              )
            })}
          </div>
        </section>
      </div>
      {peek ? (
        <div className="lens is-peek" role="dialog" aria-modal="true" aria-label={defOf(peek).name}>
          <article className={cn("lens-sheet void-card", (defOf(peek).hero || !isUnit(defOf(peek))) && "is-legend")}>
            <CardFace defId={peek} size="focus" />
            <div className="lens-copy">
              <p className="void-rarity">{rarityLine(defOf(peek))}</p>
              <p className="wordmark void-title">{defOf(peek).name}</p>
              <p className="void-lore">{defOf(peek).flavor}</p>
              <p className="void-perk">{describe(defOf(peek))}</p>
            </div>
          </article>
        </div>
      ) : null}
    </section>
  )
}

function VoidCard({
  defId,
  count,
  canAdd: allowAdd,
  canRemove: allowRemove,
  onAdd,
  onRemove,
}: {
  defId: string | null
  count: number
  canAdd: boolean
  canRemove: boolean
  onAdd: () => void
  onRemove: () => void
}) {
  if (!defId) return null
  const card = defOf(defId)
  const legendary = Boolean(card.hero) || !isUnit(card)
  const power = Math.max(0, Math.min(10, card.power))
  return (
    <article className={cn("void-card", legendary && "is-legend")} data-testid="void-card">
      <p className="void-rarity">{rarityLine(card)}</p>
      <h2>{card.name}</h2>
      <p className="void-lore">{card.flavor}</p>
      <div className="void-stats">
        <b>{card.power === 0 ? "–" : card.power}</b>
        <span>сила</span>
        <span>×{count}</span>
      </div>
      <div className="void-bar" aria-hidden><i style={{ width: `${power * 10}%` }} /></div>
      <p className="void-perk">{describe(card) || card.flavor}</p>
      <div className="void-actions">
        <button type="button" disabled={!allowAdd} onClick={onAdd}>◆ Добавить</button>
        <button type="button" disabled={!allowRemove} onClick={onRemove}>◆ Убрать</button>
      </div>
    </article>
  )
}

function Placeholder({ title, kind }: { title: string; kind: Tab }) {
  return (
    <section className="hub-page hub-soon">
      <DockIcon kind={kind} />
      <h1>{title}</h1>
    </section>
  )
}

function DockIcon({ kind }: { kind: Tab }) {
  const common = { viewBox: "0 0 32 32", className: "dock-icon", "aria-hidden": true } as const
  if (kind === "shop") {
    return (
      <svg {...common}>
        <path d="M6 14h20l-1.5 12h-17z" />
        <path d="M9 14l2.2-6h9.6L23 14" />
        <path className="accent" d="M16 17.2v5.2M13.6 19.8h4.8" />
      </svg>
    )
  }
  if (kind === "deck") {
    return (
      <svg {...common}>
        <path d="M8 8.5l6-3 6 3v13l-6 3-6-3z" />
        <path d="M11 7.2l6-2.4 4.2 2.1" />
        <path className="accent" d="M14 15.2l2-3.2 2 3.2-2 1.2z" />
      </svg>
    )
  }
  if (kind === "battle") {
    return (
      <svg {...common}>
        <path d="M7 6l7 18M25 6l-7 18" />
        <path d="M16 11l5 2.2v4.2c0 3.2-2.1 5.2-5 6.6-2.9-1.4-5-3.4-5-6.6v-4.2z" />
        <path className="accent" d="M16 14.2v4.4" />
      </svg>
    )
  }
  if (kind === "events") {
    return (
      <svg {...common}>
        <path d="M6 18c4-1 6-6 7-12 3 5 6 8 11 9-4 1-7 4-8 9-1-4-4-6-10-6z" />
        <path d="M18 20.5h8v5h-8z" />
        <path className="accent" d="M20 20.5v-2.2h4v2.2" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <path d="M8 26V14l8-8 8 8v12" />
      <path d="M13 26v-6h6v6" />
      <path d="M16 6v-2" />
      <path className="accent" d="M16 4l3 5h-6z" />
    </svg>
  )
}
