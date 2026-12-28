import type { PlacedTile } from "@/game/types";

export type BuildKind = PlacedTile["kind"];

let ctx: AudioContext | null = null;
let unlocked = false;
let lastPlay = 0;

function audioContext() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext
      ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  return ctx;
}

const samples = {
  oldWorld: { src: "/sfx/old-world.wav", volume: 0.27, audio: null as HTMLAudioElement | null },
  newWorld: { src: "/sfx/new-world.wav", volume: 0.32, audio: null as HTMLAudioElement | null },
};

const clips = {
  festival: { src: "/sfx/festival.wav", volume: 0.23 },
  festival2: { src: "/sfx/festival-2.wav", volume: 0.23 },
  festival3: { src: "/sfx/festival-3.wav", volume: 0.23 },
  festival4: { src: "/sfx/festival-4.wav", volume: 0.23 },
  festival5: { src: "/sfx/festival-5.wav", volume: 0.23 },
  cardSlide: { src: "/sfx/card-slide.wav", volume: 0.4 },
  cardPlace: { src: "/sfx/card-place.wav", volume: 0.44 },
  cardShuffle: { src: "/sfx/card-shuffle.wav", volume: 0.32 },
  cardShove: { src: "/sfx/card-shove.wav", volume: 0.38 },
  constructIndustry: { src: "/sfx/construct-industry.wav", volume: 0.42 },
  constructYard: { src: "/sfx/construct-yard.wav", volume: 0.4 },
  constructShip: { src: "/sfx/construct-ship.wav", volume: 0.4 },
  turnBell: { src: "/sfx/turn-bell.wav", volume: 0.294 },
} as const;

type ClipKey = keyof typeof clips;

const clipBuffers = new Map<ClipKey, AudioBuffer>();
let clipLoad: Promise<void> | null = null;

function loadClips() {
  if (clipLoad) return clipLoad;
  const context = audioContext();
  if (!context) return Promise.resolve();
  clipLoad = Promise.all((Object.keys(clips) as ClipKey[]).map(async (key) => {
    const res = await fetch(clips[key].src);
    if (!res.ok) throw new Error(key);
    const data = await res.arrayBuffer();
    clipBuffers.set(key, await context.decodeAudioData(data.slice(0)));
  })).then(() => undefined).catch(() => {
    clipLoad = null;
  });
  return clipLoad;
}

function playClip(key: ClipKey, volume: number, delaySec = 0) {
  const context = audioContext();
  const buffer = clipBuffers.get(key);
  if (!context || !buffer) return false;
  if (context.state === "suspended") void context.resume();
  const source = context.createBufferSource();
  source.buffer = buffer;
  const gain = context.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(context.destination);
  source.start(context.currentTime + Math.max(0, delaySec));
  return true;
}

function playClipSoon(key: ClipKey, volume: number, delayMs: number, fallback: () => void) {
  const started = performance.now();
  const go = () => {
    const late = (performance.now() - started) / 1000;
    if (!playClip(key, volume, delayMs / 1000 - late)) fallback();
  };
  if (clipBuffers.has(key)) {
    go();
    return;
  }
  void loadClips().then(go);
}

function sampleAudio(key: keyof typeof samples) {
  if (typeof window === "undefined") return null;
  const item = samples[key];
  if (!item.audio) {
    item.audio = new Audio(item.src);
    item.audio.preload = "auto";
  }
  return item.audio;
}

function preloadSamples() {
  sampleAudio("oldWorld");
  sampleAudio("newWorld");
}

let turnBellAudio: HTMLAudioElement | null = null;
let turnBellPrimed = false;
let turnBellPriming = false;

function turnBellSample() {
  if (typeof window === "undefined") return null;
  if (!turnBellAudio) {
    turnBellAudio = new Audio(clips.turnBell.src);
    turnBellAudio.preload = "auto";
  }
  return turnBellAudio;
}

function primeTurnBell() {
  if (turnBellPrimed) return;
  const audio = turnBellSample();
  if (!audio) return;
  turnBellPrimed = true;
  turnBellPriming = true;
  audio.volume = 0;
  const restore = () => {
    if (!turnBellPriming) return;
    turnBellPriming = false;
    audio.pause();
    audio.currentTime = 0;
    audio.volume = clips.turnBell.volume;
  };
  try {
    const pending = audio.play();
    if (pending) void pending.then(restore).catch(() => {
      turnBellPrimed = false;
      restore();
    });
    else restore();
  } catch {
    turnBellPrimed = false;
    restore();
  }
}

export function unlockSfx() {
  if (typeof window === "undefined" || unlocked) return;
  const resume = () => {
    const context = audioContext();
    if (context?.state === "suspended") void context.resume();
    primeTurnBell();
  };
  window.addEventListener("pointerdown", resume);
  window.addEventListener("keydown", resume);
  preloadSamples();
  turnBellSample();
  void loadClips();
  unlocked = true;
}

function playSample(key: keyof typeof samples, fallback: () => void) {
  const nowMs = Date.now();
  if (nowMs - lastPlay < 80) return;
  lastPlay = nowMs;
  const audio = sampleAudio(key);
  if (!audio) {
    fallback();
    return;
  }
  const fail = () => {
    lastPlay = 0;
    fallback();
  };
  try {
    audio.pause();
    audio.currentTime = 0;
    audio.volume = samples[key].volume;
    const pending = audio.play();
    if (pending) void pending.catch(fail);
  } catch {
    fail();
  }
}

function noiseBuffer(context: AudioContext, seconds: number) {
  const buffer = context.createBuffer(1, Math.max(1, Math.floor(context.sampleRate * seconds)), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function envGain(context: AudioContext, when: number, peak: number, attack: number, release: number) {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), when + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + attack + release);
  return gain;
}

function hammerHit(context: AudioContext, dest: AudioNode, when: number, peak: number) {
  const click = context.createBufferSource();
  click.buffer = noiseBuffer(context, 0.05);
  const clickFilter = context.createBiquadFilter();
  clickFilter.type = "bandpass";
  clickFilter.frequency.value = 1800 + Math.random() * 500;
  clickFilter.Q.value = 1.1;
  const clickGain = envGain(context, when, peak, 0.003, 0.045);
  click.connect(clickFilter).connect(clickGain).connect(dest);
  click.start(when);
  click.stop(when + 0.06);

  const wood = context.createBufferSource();
  wood.buffer = noiseBuffer(context, 0.09);
  const woodFilter = context.createBiquadFilter();
  woodFilter.type = "bandpass";
  woodFilter.frequency.value = 420 + Math.random() * 80;
  woodFilter.Q.value = 0.7;
  const woodGain = envGain(context, when, peak * 0.85, 0.004, 0.08);
  wood.connect(woodFilter).connect(woodGain).connect(dest);
  wood.start(when);
  wood.stop(when + 0.1);

  const thud = context.createOscillator();
  thud.type = "triangle";
  thud.frequency.setValueAtTime(168, when);
  thud.frequency.exponentialRampToValueAtTime(72, when + 0.09);
  const thudGain = envGain(context, when, peak * 0.55, 0.004, 0.09);
  thud.connect(thudGain).connect(dest);
  thud.start(when);
  thud.stop(when + 0.11);
}

function woodSettle(context: AudioContext, dest: AudioNode, when: number) {
  const knock = context.createOscillator();
  knock.type = "sine";
  knock.frequency.setValueAtTime(210, when);
  knock.frequency.exponentialRampToValueAtTime(96, when + 0.14);
  const knockGain = envGain(context, when, 0.16, 0.006, 0.14);
  knock.connect(knockGain).connect(dest);
  knock.start(when);
  knock.stop(when + 0.16);

  const scrape = context.createBufferSource();
  scrape.buffer = noiseBuffer(context, 0.12);
  const scrapeFilter = context.createBiquadFilter();
  scrapeFilter.type = "lowpass";
  scrapeFilter.frequency.value = 900;
  const scrapeGain = envGain(context, when, 0.08, 0.01, 0.11);
  scrape.connect(scrapeFilter).connect(scrapeGain).connect(dest);
  scrape.start(when);
  scrape.stop(when + 0.13);
}

function splash(context: AudioContext, dest: AudioNode, when: number, peak: number) {
  const water = context.createBufferSource();
  water.buffer = noiseBuffer(context, 0.28);
  const waterFilter = context.createBiquadFilter();
  waterFilter.type = "bandpass";
  waterFilter.frequency.setValueAtTime(1400, when);
  waterFilter.frequency.exponentialRampToValueAtTime(380, when + 0.24);
  waterFilter.Q.value = 0.6;
  const waterGain = envGain(context, when, peak, 0.012, 0.24);
  water.connect(waterFilter).connect(waterGain).connect(dest);
  water.start(when);
  water.stop(when + 0.28);

  const drop = context.createOscillator();
  drop.type = "sine";
  drop.frequency.setValueAtTime(520, when);
  drop.frequency.exponentialRampToValueAtTime(180, when + 0.16);
  const dropGain = envGain(context, when, peak * 0.35, 0.008, 0.15);
  drop.connect(dropGain).connect(dest);
  drop.start(when);
  drop.stop(when + 0.18);
}

function paperBurst(context: AudioContext, dest: AudioNode, when: number, peak: number, bright: number, seconds: number) {
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(context, seconds);
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(bright, when);
  filter.frequency.exponentialRampToValueAtTime(Math.max(280, bright * 0.45), when + seconds * 0.9);
  filter.Q.value = 0.8;
  const gain = envGain(context, when, peak, 0.004, seconds * 0.85);
  source.connect(filter).connect(gain).connect(dest);
  source.start(when);
  source.stop(when + seconds);
}

function cardFlick(context: AudioContext, dest: AudioNode, when: number, peak: number) {
  paperBurst(context, dest, when, peak, 2600 + Math.random() * 400, 0.08);
  const snap = context.createOscillator();
  snap.type = "triangle";
  snap.frequency.setValueAtTime(780 + Math.random() * 80, when);
  snap.frequency.exponentialRampToValueAtTime(220, when + 0.045);
  const snapGain = envGain(context, when, peak * 0.28, 0.002, 0.04);
  snap.connect(snapGain).connect(dest);
  snap.start(when);
  snap.stop(when + 0.05);
}

function cardLand(context: AudioContext, dest: AudioNode, when: number, peak: number, heavy: boolean) {
  paperBurst(context, dest, when, peak, heavy ? 1400 : 1900, heavy ? 0.09 : 0.07);
  const thud = context.createOscillator();
  thud.type = "sine";
  thud.frequency.setValueAtTime(heavy ? 168 : 210, when);
  thud.frequency.exponentialRampToValueAtTime(heavy ? 74 : 110, when + 0.08);
  const thudGain = envGain(context, when, peak * (heavy ? 0.55 : 0.32), 0.004, 0.08);
  thud.connect(thudGain).connect(dest);
  thud.start(when);
  thud.stop(when + 0.1);
}

function cardContext() {
  const context = audioContext();
  if (!context) return null;
  if (context.state === "suspended") void context.resume();
  const master = context.createGain();
  master.gain.value = 0.42;
  master.connect(context.destination);
  return { context, master, start: context.currentTime };
}

function playCardMotionSynth(
  kind: "play" | "draw" | "return" | "discard",
  timing: { delay: number; duration: number },
  quiet: boolean,
) {
  const started = cardContext();
  if (!started) return;
  const { context, master, start } = started;
  const when = start + Math.max(0, timing.delay) / 1000;
  const landAt = when + Math.max(0.12, timing.duration / 1000) * 0.92;
  const peak = quiet ? 0.16 : 0.24;
  cardFlick(context, master, when, peak);
  cardLand(context, master, landAt, peak, kind === "play");
}

export function playCardDealSfx() {
  playClipSoon("cardShuffle", clips.cardShuffle.volume, 0, () => undefined);
}

export function playCardMotionSfx(
  kind: "play" | "draw" | "return" | "discard",
  timing: { delay: number; duration: number },
  quiet = false,
) {
  const slide = kind === "discard" ? "cardShove" : "cardSlide";
  const slideVol = clips[slide].volume * (quiet ? 0.62 : 1);
  const placeVol = clips.cardPlace.volume * (quiet ? 0.58 : kind === "play" ? 1 : 0.86);
  const landAt = timing.delay + Math.max(120, timing.duration * 0.78);
  playClipSoon(slide, slideVol, timing.delay, () => playCardMotionSynth(kind, timing, quiet));
  playClipSoon("cardPlace", placeVol, landAt, () => undefined);
}

export function playCardMotionStillSfx(kind: "play" | "draw" | "return" | "discard") {
  const key = kind === "discard" ? "cardShove" : "cardPlace";
  playClipSoon(key, clips[key].volume, 0, () => playCardMotionSynth(kind, { delay: 0, duration: 180 }, false));
}

function beginSfx(peak: number) {
  const context = audioContext();
  if (!context) return null;
  const nowMs = Date.now();
  if (nowMs - lastPlay < 80) return null;
  lastPlay = nowMs;
  if (context.state === "suspended") void context.resume();
  const master = context.createGain();
  master.gain.value = peak;
  master.connect(context.destination);
  return { context, master, start: context.currentTime + 0.02 };
}

function seaWash(context: AudioContext, dest: AudioNode, when: number, peak: number, bright: boolean) {
  const water = context.createBufferSource();
  water.buffer = noiseBuffer(context, 0.7);
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(bright ? 980 : 620, when);
  filter.frequency.exponentialRampToValueAtTime(bright ? 420 : 280, when + 0.62);
  filter.Q.value = 0.55;
  const gain = envGain(context, when, peak, 0.04, 0.62);
  water.connect(filter).connect(gain).connect(dest);
  water.start(when);
  water.stop(when + 0.7);
}

function horn(context: AudioContext, dest: AudioNode, when: number, freq: number, peak: number) {
  const tone = context.createOscillator();
  tone.type = "sawtooth";
  tone.frequency.setValueAtTime(freq, when);
  tone.frequency.exponentialRampToValueAtTime(freq * 1.18, when + 0.28);
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 1400;
  const gain = envGain(context, when, peak, 0.05, 0.34);
  tone.connect(filter).connect(gain).connect(dest);
  tone.start(when);
  tone.stop(when + 0.42);
}

function chime(context: AudioContext, dest: AudioNode, when: number, freq: number, peak: number) {
  const tone = context.createOscillator();
  tone.type = "sine";
  tone.frequency.setValueAtTime(freq, when);
  const gain = envGain(context, when, peak, 0.01, 0.38);
  tone.connect(gain).connect(dest);
  tone.start(when);
  tone.stop(when + 0.42);
}

function chirp(context: AudioContext, dest: AudioNode, when: number) {
  const tone = context.createOscillator();
  tone.type = "triangle";
  tone.frequency.setValueAtTime(1480, when);
  tone.frequency.exponentialRampToValueAtTime(2140, when + 0.07);
  tone.frequency.exponentialRampToValueAtTime(1320, when + 0.16);
  const gain = envGain(context, when, 0.09, 0.008, 0.15);
  tone.connect(gain).connect(dest);
  tone.start(when);
  tone.stop(when + 0.18);
}

function playOldWorldSynth() {
  const started = beginSfx(0.32);
  if (!started) return;
  const { context, master, start } = started;
  seaWash(context, master, start, 0.34, false);
  splash(context, master, start + 0.08, 0.38);
  horn(context, master, start + 0.16, 146, 0.12);
  splash(context, master, start + 0.34, 0.22);
  woodSettle(context, master, start + 0.52);
}

function playNewWorldSynth() {
  const started = beginSfx(0.3);
  if (!started) return;
  const { context, master, start } = started;
  seaWash(context, master, start, 0.28, true);
  splash(context, master, start + 0.06, 0.32);
  chime(context, master, start + 0.14, 523, 0.16);
  chime(context, master, start + 0.28, 659, 0.14);
  chirp(context, master, start + 0.22);
  chirp(context, master, start + 0.4);
}

export function playOldWorldSfx() {
  playSample("oldWorld", playOldWorldSynth);
}

export function playNewWorldSfx() {
  playSample("newWorld", playNewWorldSynth);
}

function fanfare(context: AudioContext, dest: AudioNode, when: number, freq: number, peak: number) {
  const tone = context.createOscillator();
  tone.type = "triangle";
  tone.frequency.setValueAtTime(freq, when);
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 2400;
  const gain = envGain(context, when, peak, 0.02, 0.28);
  tone.connect(filter).connect(gain).connect(dest);
  tone.start(when);
  tone.stop(when + 0.34);
}

function fireworkPop(context: AudioContext, dest: AudioNode, when: number, peak: number) {
  const burst = context.createBufferSource();
  burst.buffer = noiseBuffer(context, 0.22);
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(1800, when);
  filter.frequency.exponentialRampToValueAtTime(420, when + 0.18);
  filter.Q.value = 0.7;
  const gain = envGain(context, when, peak, 0.006, 0.18);
  burst.connect(filter).connect(gain).connect(dest);
  burst.start(when);
  burst.stop(when + 0.22);

  const crack = context.createOscillator();
  crack.type = "sine";
  crack.frequency.setValueAtTime(240, when);
  crack.frequency.exponentialRampToValueAtTime(70, when + 0.12);
  const crackGain = envGain(context, when, peak * 0.45, 0.004, 0.12);
  crack.connect(crackGain).connect(dest);
  crack.start(when);
  crack.stop(when + 0.14);
}

function cheer(context: AudioContext, dest: AudioNode, when: number, peak: number) {
  const voice = context.createBufferSource();
  voice.buffer = noiseBuffer(context, 0.7);
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(900, when);
  filter.frequency.exponentialRampToValueAtTime(520, when + 0.6);
  filter.Q.value = 0.55;
  const gain = envGain(context, when, peak, 0.08, 0.55);
  voice.connect(filter).connect(gain).connect(dest);
  voice.start(when);
  voice.stop(when + 0.7);
}

function playFestivalSynth(loud: boolean) {
  const context = audioContext();
  if (!context) return;
  if (context.state === "suspended") void context.resume();
  const master = context.createGain();
  master.gain.value = loud ? 0.17 : 0.1;
  master.connect(context.destination);
  const start = context.currentTime + 0.02;
  fanfare(context, master, start, 392, 0.16);
  fanfare(context, master, start + 0.14, 494, 0.15);
  fanfare(context, master, start + 0.28, 587, 0.16);
  fanfare(context, master, start + 0.46, 784, 0.18);
  cheer(context, master, start + 0.2, 0.12);
  fireworkPop(context, master, start + 0.42, 0.28);
  fireworkPop(context, master, start + 0.7, 0.22);
  fireworkPop(context, master, start + 0.98, 0.26);
}

const FESTIVAL_CLIPS = ["festival", "festival2", "festival3", "festival4", "festival5"] as const;
let festivalBag: ClipKey[] = [];
let lastFestivalClip: ClipKey | null = null;

function nextFestivalClip() {
  if (festivalBag.length === 0) {
    festivalBag = [...FESTIVAL_CLIPS];
    for (let i = festivalBag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [festivalBag[i], festivalBag[j]] = [festivalBag[j], festivalBag[i]];
    }
    if (lastFestivalClip && festivalBag.length > 1 && festivalBag[0] === lastFestivalClip) {
      [festivalBag[0], festivalBag[1]] = [festivalBag[1], festivalBag[0]];
    }
  }
  const key = festivalBag.shift() ?? "festival";
  lastFestivalClip = key;
  return key;
}

export function playFestivalSfx(loud = true) {
  const key = nextFestivalClip();
  playClipSoon(key, loud ? clips[key].volume : clips[key].volume * 0.55, 0, () => playFestivalSynth(loud));
}

function shipBell(context: AudioContext, dest: AudioNode, when: number, peak: number) {
  const strike = context.createBufferSource();
  strike.buffer = noiseBuffer(context, 0.04);
  const strikeFilter = context.createBiquadFilter();
  strikeFilter.type = "highpass";
  strikeFilter.frequency.value = 1800;
  const strikeGain = envGain(context, when, peak * 0.35, 0.002, 0.035);
  strike.connect(strikeFilter).connect(strikeGain).connect(dest);
  strike.start(when);
  strike.stop(when + 0.05);

  const partials = [
    { freq: 784, gain: 1, decay: 0.95 },
    { freq: 1176, gain: 0.42, decay: 0.72 },
    { freq: 1568, gain: 0.28, decay: 0.55 },
    { freq: 2090, gain: 0.16, decay: 0.38 },
    { freq: 2630, gain: 0.1, decay: 0.26 },
  ];
  for (const partial of partials) {
    const tone = context.createOscillator();
    tone.type = "sine";
    tone.frequency.setValueAtTime(partial.freq, when);
    tone.frequency.exponentialRampToValueAtTime(partial.freq * 0.992, when + partial.decay);
    const gain = envGain(context, when, peak * partial.gain, 0.004, partial.decay);
    tone.connect(gain).connect(dest);
    tone.start(when);
    tone.stop(when + partial.decay + 0.04);
  }
}

function playTurnSynth() {
  const context = audioContext();
  if (!context) return;
  if (context.state === "suspended") void context.resume();
  const master = context.createGain();
  master.gain.value = 0.238;
  master.connect(context.destination);
  const start = context.currentTime + 0.02;
  shipBell(context, master, start, 0.196);
  shipBell(context, master, start + 0.42, 0.168);
}

export function playTurnSfx() {
  const audio = turnBellSample();
  const fallback = () => playClipSoon("turnBell", clips.turnBell.volume, 0, playTurnSynth);
  if (!audio) {
    fallback();
    return;
  }
  try {
    turnBellPriming = false;
    audio.pause();
    audio.currentTime = 0;
    audio.volume = clips.turnBell.volume;
    const pending = audio.play();
    if (pending) void pending.catch(fallback);
  } catch {
    fallback();
  }
}

function sawStroke(context: AudioContext, dest: AudioNode, when: number, seconds: number, peak: number) {
  const stroke = context.createBufferSource();
  stroke.buffer = noiseBuffer(context, seconds);
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(1680, when);
  filter.frequency.exponentialRampToValueAtTime(920, when + seconds * 0.85);
  filter.Q.value = 0.8;
  const gain = envGain(context, when, peak, 0.03, seconds * 0.9);
  stroke.connect(filter).connect(gain).connect(dest);
  stroke.start(when);
  stroke.stop(when + seconds);
}

function playConstructSynth(kinds: BuildKind[]) {
  const started = beginSfx(0.34);
  if (!started) return;
  const { context, master, start } = started;
  const unique = new Set(kinds);

  if (unique.has("industry")) {
    sawStroke(context, master, start, 1.42, 0.1);
    hammerHit(context, master, start + 0.12, 0.42);
    hammerHit(context, master, start + 0.74, 0.38);
    hammerHit(context, master, start + 1.36, 0.34);
    woodSettle(context, master, start + 1.44);
  }
  if (unique.has("shipyard")) {
    hammerHit(context, master, start + 0.04, 0.4);
    hammerHit(context, master, start + 0.36, 0.38);
    hammerHit(context, master, start + 0.68, 0.36);
    woodSettle(context, master, start + 0.86);
  }
  if (unique.has("ship")) {
    splash(context, master, start + 0.02, 0.46);
    splash(context, master, start + 0.18, 0.22);
  }
}

const CONSTRUCT_CLIP = {
  industry: "constructIndustry",
  shipyard: "constructYard",
  ship: "constructShip",
} as const;

export function playConstructSfx(kinds: BuildKind[]) {
  if (kinds.length === 0) return;
  const unique = [...new Set(kinds)];
  let fellBack = false;
  const fallback = () => {
    if (fellBack) return;
    fellBack = true;
    playConstructSynth(unique);
  };
  for (const kind of unique) {
    const key = CONSTRUCT_CLIP[kind];
    playClipSoon(key, clips[key].volume, 0, fallback);
  }
}
