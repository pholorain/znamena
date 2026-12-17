"use client"

import { useState, useSyncExternalStore, type ReactNode } from "react"
import battleIcon from "../../app/menu/icon-battle.png"
import clanIcon from "../../app/menu/icon-clan.png"
import deckIcon from "../../app/menu/icon-deck.png"
import eventsIcon from "../../app/menu/icon-events.png"
import shopIcon from "../../app/menu/icon-shop.png"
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
  const leaderId = loadout.leaderId
  const deck = loadout.decks[faction] ?? []
  const side = FACTIONS[faction]
  const leader = leadersOf(faction).find((item) => item.id === leaderId) ?? leadersOf(faction)[0]!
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

  function chooseLeader(id: string) {
    play("tap")
    update((current) => ({ ...current, leaderId: id }))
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
          leaderName={leader.name}
          motto={side.epithet}
          tools={tools}
          ready={playable(deck)}
          onDeck={() => setTab("deck")}
          onStart={() => {
            play("start")
            onStart(faction, leader.id, deck)
          }}
        />
      ) : null}
      {tab === "deck" ? (
        <DeckBuilder
          faction={faction}
          leaderId={leader.id}
          deck={deck}
          onFaction={chooseFaction}
          onLeader={chooseLeader}
          onAdd={(id) => changeDeck(addCard(deck, id))}
          onRemove={(id) => changeDeck(removeCard(deck, id))}
          onReset={() => {
            play("tap")
            changeDeck([...DECKS[faction]])
          }}
        />
      ) : null}
      {tab === "shop" ? <Placeholder title="Магазин" note="Лавка скоро откроется" mark="chest" /> : null}
      {tab === "events" ? <Placeholder title="События" note="Раздел в разработке" mark="banner" /> : null}
      {tab === "clan" ? <Placeholder title="Клан" note="Раздел в разработке" mark="shield" /> : null}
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
  leaderName,
  motto,
  tools,
  ready,
  onDeck,
  onStart,
}: {
  faction: FactionId
  leaderName: string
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
            {FACTIONS[faction].name} · {leaderName}
          </button>
        </div>
        <span className="stage-tools">{tools}</span>
      </header>
      <div className="hub-fight">
        <p className="hub-motto">«{motto}»</p>
        <h1>{FACTIONS[faction].name}</h1>
        <p className="hub-leader">{leaderName}</p>
        <Button className="war-button hub-go" data-testid="start-match" disabled={!ready} onClick={onStart}>
          ◆ В бой
        </Button>
      </div>
    </section>
  )
}

function DeckBuilder({
  faction,
  leaderId,
  deck,
  onFaction,
  onLeader,
  onAdd,
  onRemove,
  onReset,
}: {
  faction: FactionId
  leaderId: string
  deck: string[]
  onFaction: (id: FactionId) => void
  onLeader: (id: string) => void
  onAdd: (id: string) => void
  onRemove: (id: string) => void
  onReset: () => void
}) {
  const [focus, setFocus] = useState<string | null>(null)
  const sum = tally(deck)
  const leader = leadersOf(faction).find((item) => item.id === leaderId) ?? leadersOf(faction)[0]!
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
      <div className="deck-leaders">
        {leadersOf(faction).map((item) => (
          <button
            key={item.id}
            type="button"
            className={cn("leader-pick", item.id === leader.id && "is-on")}
            aria-pressed={item.id === leader.id}
            onClick={() => onLeader(item.id)}
          >
            <span className="block">{item.id === leader.id ? "◆" : "◇"} {item.name}</span>
            <span className="leader-text">{item.text}</span>
          </button>
        ))}
      </div>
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
      <p className="deck-rule">Не меньше 15 карт и 10 отрядов. Одинаковых отрядов — до трёх, особых — по одной.</p>
      <div className="deck-scroll">
        <section>
          <h2>В колоде</h2>
          <div className="deck-grid">
            {[...counts.entries()].map(([id, count]) => (
              <div key={id} className={cn("deck-tile", focus === id && "is-on", !canRemove(deck, id) && "is-locked")}>
                <CardFace
                  defId={id}
                  size="board"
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
                    onClick={() => {
                      play("tap")
                      setFocus(card.id)
                    }}
                  />
                  <i>{count > 0 ? `×${count}` : isUnit(card) ? "отряд" : "особая"}</i>
                </div>
              )
            })}
          </div>
        </section>
      </div>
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
  if (!defId) {
    return (
      <article className="void-card" data-testid="void-card">
        <p className="void-rarity">Карта</p>
        <h2>Выберите карту</h2>
        <p className="void-lore">Нажмите отряд в колоде или среди доступных.</p>
      </article>
    )
  }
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

function Placeholder({ title, note, mark }: { title: string; note: string; mark: "chest" | "banner" | "shield" }) {
  return (
    <section className="hub-page hub-soon">
      <DockIcon kind={mark === "chest" ? "shop" : mark === "banner" ? "events" : "clan"} />
      <h1>{title}</h1>
      <p>{note}</p>
      <p className="hub-kicker">◆ Скоро</p>
    </section>
  )
}

const DOCK_ICONS = {
  shop: shopIcon,
  deck: deckIcon,
  battle: battleIcon,
  events: eventsIcon,
  clan: clanIcon,
} as const

function DockIcon({ kind }: { kind: Tab }) {
  const icon = DOCK_ICONS[kind]
  return <img src={icon.src} alt="" className="dock-icon" width={38} height={38} draggable={false} />
}
