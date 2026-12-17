import { CARD_MAP } from "@/lib/catalog"
import type { CardDef } from "@/lib/types"

export type Cue =
  | "tap"
  | "deal"
  | "place"
  | "place-heavy"
  | "horn"
  | "frost"
  | "wind"
  | "rain"
  | "clear"
  | "scorch"
  | "pass"
  | "round-win"
  | "round-loss"
  | "match-win"
  | "match-loss"
  | "menu"
  | "start"
  | "whoosh"

type HapticKind = "tap" | "play" | "heavy" | "round_win" | "round_loss"

const MUTE_KEY = "znamena-sound"

let context: AudioContext | null = null
let rustle: AudioBuffer | null = null
let bound = false
let muted = false
const muteListeners = new Set<() => void>()

export function subscribeMute(listener: () => void) {
  muteListeners.add(listener)
  return () => muteListeners.delete(listener)
}

function browser() {
  return typeof window !== "undefined"
}

function readMuted() {
  if (!browser()) return false
  try {
    return window.localStorage.getItem(MUTE_KEY) === "off"
  } catch {
    return false
  }
}

muted = readMuted()

export function isMuted() {
  return muted
}

export function setMuted(next: boolean) {
  muted = next
  if (browser()) {
    try {
      window.localStorage.setItem(MUTE_KEY, next ? "off" : "on")
    } catch {
      /* private mode */
    }
  }
  if (next) stopMusic()
  else startMusic()
  muteListeners.forEach((listener) => listener())
}

export function toggleMuted() {
  setMuted(!muted)
  return muted
}

type NativeBridge = { haptic?: (kind: string) => void }

function haptic(kind: HapticKind) {
  if (!browser() || muted) return
  const bridge = (window as Window & { ZnamenaNative?: NativeBridge }).ZnamenaNative
  try {
    bridge?.haptic?.(kind)
  } catch {
    /* desktop */
  }
}

function audio(): AudioContext | null {
  if (!browser()) return null
  const Ctx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return null
  if (!context) context = new Ctx()
  if (!rustle) {
    const length = context.sampleRate
    const buffer = context.createBuffer(1, length, context.sampleRate)
    const data = buffer.getChannelData(0)
    let brown = 0
    for (let i = 0; i < length; i++) {
      brown = brown * 0.98 + (Math.random() * 2 - 1) * 0.02
      data[i] = brown * 3.2 + (Math.random() * 2 - 1) * 0.08
    }
    rustle = buffer
  }
  return context
}

export function bindSoundUnlock() {
  if (!browser() || bound) return () => {}
  bound = true
  const resume = () => {
    const ctx = audio()
    if (ctx && ctx.state === "suspended") void ctx.resume().then(() => startMusic())
    else startMusic()
  }
  const onHide = () => {
    if (document.hidden) stopMusic()
    else if (!muted) startMusic()
  }
  window.addEventListener("pointerdown", resume, { passive: true })
  window.addEventListener("keydown", resume)
  document.addEventListener("visibilitychange", onHide)
  return () => {
    window.removeEventListener("pointerdown", resume)
    window.removeEventListener("keydown", resume)
    document.removeEventListener("visibilitychange", onHide)
    bound = false
  }
}

let musicGain: GainNode | null = null
let musicTimer: number | null = null
let musicStep = 0
const MODE = [146.83, 164.81, 174.61, 196, 220, 246.94, 261.63, 293.66]

function ensureMusic() {
  const ctx = audio()
  if (!ctx || musicGain) return
  musicGain = ctx.createGain()
  musicGain.gain.value = 0.16
  const warm = ctx.createBiquadFilter()
  warm.type = "lowpass"
  warm.frequency.value = 880
  musicGain.connect(warm).connect(ctx.destination)
  for (const freq of [73.42, 110]) {
    const osc = ctx.createOscillator()
    osc.type = "sine"
    osc.frequency.value = freq
    const gain = ctx.createGain()
    gain.gain.value = freq < 80 ? 0.22 : 0.12
    osc.connect(gain).connect(musicGain)
    osc.start()
  }
}

function pluck() {
  if (muted || (browser() && document.hidden) || !musicGain) return
  const ctx = audio()
  if (!ctx) return
  const freq = MODE[musicStep % MODE.length] ?? 146.83
  musicStep += 1
  const osc = ctx.createOscillator()
  osc.type = "triangle"
  osc.frequency.value = freq
  const gain = ctx.createGain()
  const now = ctx.currentTime
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.2, now + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72)
  osc.connect(gain).connect(musicGain)
  osc.start(now)
  osc.stop(now + 0.76)
}

function startMusic() {
  if (!browser() || muted || musicTimer != null) return
  ensureMusic()
  pluck()
  musicTimer = window.setInterval(pluck, 560)
}

function stopMusic() {
  if (musicTimer != null) {
    window.clearInterval(musicTimer)
    musicTimer = null
  }
}

function envGain(ctx: AudioContext, when: number, attack: number, hold: number, decay: number, peak: number) {
  const amp = ctx.createGain()
  amp.gain.setValueAtTime(0.0001, when)
  amp.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), when + attack)
  amp.gain.setValueAtTime(Math.max(peak * 0.85, 0.0002), when + attack + hold)
  amp.gain.exponentialRampToValueAtTime(0.0001, when + attack + hold + decay)
  return amp
}

function noise(
  ctx: AudioContext,
  when: number,
  freq: number,
  q: number,
  type: BiquadFilterType,
  peak: number,
  attack: number,
  decay: number,
) {
  if (!rustle) return
  const src = ctx.createBufferSource()
  src.buffer = rustle
  src.loop = true
  const filter = ctx.createBiquadFilter()
  filter.type = type
  filter.frequency.setValueAtTime(freq, when)
  filter.Q.value = q
  const amp = envGain(ctx, when, attack, 0.01, decay, peak)
  src.connect(filter).connect(amp).connect(ctx.destination)
  src.start(when)
  src.stop(when + attack + decay + 0.08)
}

function tone(
  ctx: AudioContext,
  when: number,
  freq: number,
  slide: number,
  type: OscillatorType,
  peak: number,
  attack: number,
  decay: number,
  cutoff = 1400,
) {
  const osc = ctx.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(freq, when)
  if (slide > 0) osc.frequency.exponentialRampToValueAtTime(Math.max(slide, 1), when + attack + decay)
  const filter = ctx.createBiquadFilter()
  filter.type = "lowpass"
  filter.frequency.setValueAtTime(cutoff, when)
  const amp = envGain(ctx, when, attack, 0.02, decay, peak)
  osc.connect(filter).connect(amp).connect(ctx.destination)
  osc.start(when)
  osc.stop(when + attack + decay + 0.06)
}

const HAPTIC: Record<Cue, HapticKind> = {
  tap: "tap",
  deal: "tap",
  menu: "tap",
  frost: "tap",
  wind: "tap",
  rain: "tap",
  clear: "tap",
  place: "play",
  start: "play",
  whoosh: "play",
  "place-heavy": "heavy",
  horn: "heavy",
  scorch: "heavy",
  pass: "heavy",
  "round-win": "round_win",
  "match-win": "round_win",
  "round-loss": "round_loss",
  "match-loss": "round_loss",
}

function perform(cue: Cue) {
  const ctx = audio()
  if (!ctx) return
  if (ctx.state === "suspended") void ctx.resume()
  const now = ctx.currentTime + 0.01
  if (cue === "tap" || cue === "menu") {
    noise(ctx, now, cue === "menu" ? 1400 : 1900, 0.7, "bandpass", 0.045, 0.004, 0.07)
    tone(ctx, now, cue === "menu" ? 520 : 680, 420, "triangle", 0.02, 0.005, 0.09, 1800)
    return
  }
  if (cue === "deal") {
    noise(ctx, now, 900, 0.6, "bandpass", 0.05, 0.006, 0.09)
    noise(ctx, now + 0.045, 1500, 0.8, "bandpass", 0.04, 0.004, 0.07)
    return
  }
  if (cue === "place" || cue === "place-heavy") {
    const heavy = cue === "place-heavy"
    tone(ctx, now, heavy ? 78 : 118, heavy ? 52 : 74, "sine", heavy ? 0.11 : 0.07, 0.008, heavy ? 0.22 : 0.14, 420)
    noise(ctx, now, heavy ? 380 : 620, 0.5, "lowpass", heavy ? 0.06 : 0.04, 0.003, 0.06)
    return
  }
  if (cue === "horn" || cue === "start") {
    tone(ctx, now, 196, 294, "triangle", 0.045, 0.04, 0.42, 900)
    tone(ctx, now + 0.03, 294, 392, "sine", 0.03, 0.05, 0.38, 1200)
    if (cue === "start") tone(ctx, now, 98, 70, "sine", 0.06, 0.01, 0.2, 300)
    return
  }
  if (cue === "frost") {
    tone(ctx, now, 1560, 2100, "sine", 0.02, 0.02, 0.35, 3200)
    noise(ctx, now, 2400, 4, "bandpass", 0.025, 0.03, 0.4)
    return
  }
  if (cue === "wind" || cue === "clear") {
    noise(ctx, now, cue === "clear" ? 700 : 420, 0.4, "lowpass", 0.04, 0.05, 0.45)
    if (cue === "clear") tone(ctx, now + 0.05, 660, 880, "sine", 0.025, 0.02, 0.25, 2000)
    return
  }
  if (cue === "rain") {
    noise(ctx, now, 1800, 0.4, "highpass", 0.035, 0.02, 0.4)
    noise(ctx, now + 0.08, 900, 0.3, "bandpass", 0.03, 0.03, 0.35)
    return
  }
  if (cue === "scorch") {
    noise(ctx, now, 500, 0.4, "lowpass", 0.07, 0.01, 0.22)
    noise(ctx, now + 0.04, 1400, 1.4, "bandpass", 0.04, 0.004, 0.08)
    noise(ctx, now + 0.09, 900, 1.1, "bandpass", 0.03, 0.004, 0.07)
    tone(ctx, now, 90, 48, "sine", 0.05, 0.01, 0.2, 280)
    return
  }
  if (cue === "whoosh") {
    noise(ctx, now, 280, 0.35, "lowpass", 0.07, 0.04, 0.55)
    tone(ctx, now, 90, 46, "sine", 0.05, 0.03, 0.5, 240)
    return
  }
  if (cue === "pass") {
    tone(ctx, now, 86, 60, "sine", 0.08, 0.006, 0.16, 320)
    noise(ctx, now, 240, 0.6, "lowpass", 0.04, 0.004, 0.07)
    return
  }
  if (cue === "round-win" || cue === "match-win") {
    const long = cue === "match-win"
    tone(ctx, now, 220, 220, "sine", long ? 0.05 : 0.04, 0.03, long ? 0.7 : 0.45, 1600)
    tone(ctx, now + 0.04, 330, 330, "triangle", long ? 0.035 : 0.028, 0.04, long ? 0.65 : 0.4, 1800)
    return
  }
  tone(ctx, now, 130, 98, "sine", 0.05, 0.04, 0.55, 500)
  tone(ctx, now + 0.06, 164, 123, "triangle", 0.03, 0.05, 0.5, 700)
}

export function play(cue: Cue) {
  if (!browser()) return
  haptic(HAPTIC[cue])
  if (muted) return
  perform(cue)
}

function namedCard(line: string): CardDef | null {
  const found = line.match(/«([^»]+)»/)
  if (!found) return null
  return Object.values(CARD_MAP).find((card) => card.name === found[1]) ?? null
}

export function voice(line: string) {
  if (line.includes("Карты розданы") || line.includes("Из колоды")) {
    play("deal")
    return
  }
  if (line.includes("пасует")) {
    play("pass")
    return
  }
  if (line.includes("рог")) {
    play("horn")
    return
  }
  if (line.includes("Кара")) {
    play("scorch")
    return
  }
  if (line.includes("Вёдро") || line.includes("снимает погоду")) {
    play("clear")
    return
  }
  if (line.includes("Мороз")) {
    play("frost")
    return
  }
  if (line.includes("Туман")) {
    play("wind")
    return
  }
  if (line.includes("Ливень")) {
    play("rain")
    return
  }
  if (line.includes("Раунд ваш") || line.includes("Ничья ваша")) {
    play("round-win")
    return
  }
  if (line.includes("Раунд за") || line.includes("Ничью") || line.startsWith("Ничья")) {
    play("round-loss")
    return
  }
  if (line.includes("клад")) {
    const card = namedCard(line)
    play(card && (card.hero || card.power >= 8) ? "place-heavy" : "place")
  }
}
