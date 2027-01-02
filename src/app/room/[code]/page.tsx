"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ActionBar } from "@/components/table/ActionBar";
import { PayDialog } from "@/components/table/PayDialog";
import { Hand } from "@/components/table/Hand";
import { IslandBoard } from "@/components/table/IslandBoard";
import { Market } from "@/components/table/Market";
import { ObjectiveCard } from "@/components/table/ObjectiveCard";
import { PlayerSide } from "@/components/table/PlayerSide";
import { RivalStrip } from "@/components/table/RivalStrip";
import { RivalView } from "@/components/table/RivalView";
import { isOwnMessage, RoomChat } from "@/components/table/RoomChat";
import { SpectatorBoard } from "@/components/table/SpectatorBoard";
import { ExpeditionScore } from "@/components/table/ExpeditionScore";
import { ScoreTable } from "@/components/table/ScoreTable";
import { ShiftEndDialog, type ShiftRecall } from "@/components/table/ShiftEndDialog";
import { SupplyBoard } from "@/components/table/SupplyBoard";
import { TableTabs, type TableTab } from "@/components/table/TableTabs";
import { TurnTimer } from "@/components/table/TurnTimer";
import { PlayTimes } from "@/components/table/PlayTimes";
import { applyCatalog, CARD_BY_ID, GOOD_NAME, INDUSTRY_BY_ID, OBJECTIVE_BY_ID, RECALL_COST, SHIP_BY_ID, SHIPYARD_BY_ID } from "@/game/data";
import { TURN_LIMITS, turnLimitLabel } from "@/game/social";
import { actionNeed, canSkipAbsent, canTakeMainAction, needsWorkerPay, planPayment, previewPayment } from "@/game/engine";
import type { GameAction, GameState, PayChoice, PlayerState, PlacedTile, Supply, Tier } from "@/game/types";
import { TIER_LABEL, TIERS } from "@/game/types";
import { applyPayDraft, applyRecallDraft, applyWorkDraft, canAssignWorkplace, canBuyGood, EMPTY_PAY, goodsLeft, withPurchase } from "@/components/table/payDraft";
import { planUpgrades, type WorkplacePick } from "@/game/upgrade";
import { FestivalFx, useFestivalFx } from "@/components/table/festivalFx";
import { useCardMotion } from "@/components/table/useCardMotion";
import { roomAuthHeaders } from "@/lib/seatAuth";
import { playTurnSfx, unlockSfx } from "@/lib/sfx";
import { armTurnAlert, awayFromGame, clearTurnAlert, showTurnAlert } from "@/lib/turnAlert";
import "@/app/lobby.css";

function botLabel(count: number) {
  if (count === 0) return "Без ботов";
  if (count === 1) return "1 бот";
  return `${count} бота`;
}

function tileLabel(tile: PlacedTile) {
  return INDUSTRY_BY_ID[tile.defId]?.name ?? SHIPYARD_BY_ID[tile.defId]?.name ?? SHIP_BY_ID[tile.defId]?.name ?? tile.defId;
}

function builtTileOn(player: PlayerState, cellId: string): PlacedTile | null {
  const cell = player.cells.find((item) => item.id === cellId);
  if (!cell?.tileUid) return null;
  const tile = player.tiles.find((item) => item.uid === cell.tileUid);
  return tile && !tile.printed ? tile : null;
}

function shipyardCountAfterRemove(player: PlayerState | null, removeUid: string) {
  if (!player) return 0;
  const placed = new Set(player.cells.map((cell) => cell.tileUid).filter(Boolean));
  return player.tiles.filter((tile) => tile.kind === "shipyard" && placed.has(tile.uid) && tile.uid !== removeUid).length;
}

function supplyAfterRemove(supply: Supply, player: PlayerState, removeUid: string): Supply {
  if (!removeUid) return supply;
  const tile = player.tiles.find((item) => item.uid === removeUid);
  if (!tile) return supply;
  const next = structuredClone(supply);
  if (tile.kind === "industry") next.industries[tile.defId] = (next.industries[tile.defId] ?? 0) + 1;
  if (tile.kind === "shipyard") next.shipyards[tile.defId] = (next.shipyards[tile.defId] ?? 0) + 1;
  if (tile.kind === "ship") next.ships[tile.defId] = (next.ships[tile.defId] ?? 0) + 1;
  return next;
}

function shiftWorkplacePicks(player: PlayerState, recalls: ShiftRecall[]) {
  const used = new Map<string, number>();
  const picks: { tileUid: string; index: number }[] = [];
  for (const recall of recalls) {
    if (recall.from === "exhausted") continue;
    if (recall.index != null) {
      picks.push({ tileUid: recall.from, index: recall.index });
      continue;
    }
    const tile = player.tiles.find((item) => item.uid === recall.from);
    if (!tile) continue;
    const start = used.get(tile.uid) ?? 0;
    const index = tile.workplaces.findIndex((place, placeIndex) => placeIndex >= start && place.cube === recall.tier);
    if (index < 0) continue;
    used.set(tile.uid, index + 1);
    picks.push({ tileUid: tile.uid, index });
  }
  return picks;
}

function shiftCost(recalls: ShiftRecall[]) {
  return recalls.reduce((sum, recall) => sum + RECALL_COST[recall.tier], 0);
}

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = String(params.code ?? "").toUpperCase();
  const [state, setState] = useState<GameState | null>(null);
  const [seat, setSeat] = useState<number | null>(null);
  const [spectatorId, setSpectatorId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [cell, setCell] = useState("");
  const [pendingShips, setPendingShips] = useState<{ shipId: string; cellId: string }[]>([]);
  const [removeUid, setRemoveUid] = useState("");
  const [shiftOpen, setShiftOpen] = useState(false);
  const [shiftRecalls, setShiftRecalls] = useState<ShiftRecall[]>([]);
  const [joinName, setJoinName] = useState("Игрок");
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatSeenId, setChatSeenId] = useState(0);
  const chatReady = useRef(false);
  const wasMyTurn = useRef(false);
  const myTurnRef = useRef(false);
  const [turnNotice, setTurnNotice] = useState(false);
  const [copied, setCopied] = useState(false);
  const [serverNow, setServerNow] = useState(() => Date.now());
  const [receivedAt, setReceivedAt] = useState(() => Date.now());
  const timeoutSent = useRef(0);
  const [supplyOpen, setSupplyOpen] = useState(false);
  const [marketOpen, setMarketOpen] = useState(false);
  const [objectivesOpen, setObjectivesOpen] = useState(false);
  const [rivalSeat, setRivalSeat] = useState<number | null>(null);
  const [mobileTab, setMobileTab] = useState<TableTab>("island");
  const [actionsOpen, setActionsOpen] = useState(false);
  const [pendingPay, setPendingPay] = useState<GameAction | null>(null);
  const [payClosing, setPayClosing] = useState(false);
  const [pay, setPay] = useState<PayChoice>(EMPTY_PAY);
  const [upgradePicks, setUpgradePicks] = useState<WorkplacePick[]>([]);
  const [pendingCardUpgrade, setPendingCardUpgrade] = useState<{ cardUid: string; tiers: Tier[] } | null>(null);
  const [pendingTuck, setPendingTuck] = useState<{ source: "card" | "objective" | "play"; id: string; count: number; name: string; required: boolean; pay?: PayChoice } | null>(null);
  const [tuckPicks, setTuckPicks] = useState<string[]>([]);
  const [actionNonce, setActionNonce] = useState(0);
  const [scoreOpen, setScoreOpen] = useState(false);
  const [canHostUndo, setCanHostUndo] = useState(false);
  const payLock = useRef(false);
  const payCloseTimer = useRef<number | null>(null);
  const versionRef = useRef(0);
  const viewGen = useRef(0);
  const polling = useRef(false);
  const finishedSeen = useRef(false);
  const lastRoundSeen = useRef(false);
  const salesSeen = useRef<number | null>(null);
  const [saleNotice, setSaleNotice] = useState<{ buyer: string; good: string; gold: number } | null>(null);
  const [lastRoundOpen, setLastRoundOpen] = useState(false);

  async function leaveGame() {
    const freesSeat = state?.phase === "lobby" && seat !== null;
    const watcher = seat === null && spectatorId !== null;
    const question = freesSeat ? "Выйти из комнаты? Ваше место освободится." : watcher ? "Перестать смотреть партию?" : "Выйти из партии?";
    if (!window.confirm(question)) return;
    if (freesSeat || watcher) {
      viewGen.current += 1;
      try {
        const res = await fetch(`/api/rooms/${code}`, {
          method: "POST",
          headers: { "content-type": "application/json", ...roomAuthHeaders(currentSeatKey()) },
          body: JSON.stringify({ type: "leave", seatKey: currentSeatKey() }),
        });
        // 403 and 404 mean there is no seat left to free.
        if (!res.ok && res.status !== 403 && res.status !== 404) {
          const data = await res.json();
          setError(data.error ?? "Не удалось выйти");
          return;
        }
      } catch {
        setError("Связь пропала");
        return;
      }
    }
    router.push("/");
  }

  function currentSeatKey() {
    if (typeof window === "undefined") return "";
    return localStorage.getItem(`seat-${code}`) ?? sessionStorage.getItem(`seat-${code}`) ?? "";
  }

  async function refresh() {
    if (polling.current) return;
    polling.current = true;
    const gen = viewGen.current;
    try {
      const query = versionRef.current ? `?version=${versionRef.current}` : "";
      const res = await fetch(`/api/rooms/${code}${query}`, { headers: roomAuthHeaders(currentSeatKey()), signal: AbortSignal.timeout(10_000) });
      const data = await res.json();
      if (gen !== viewGen.current) return;
      if (!res.ok) return setError(data.error ?? "Нет комнаты");
      if (typeof data.serverNow === "number") {
        setServerNow(data.serverNow);
        setReceivedAt(Date.now());
      }
      if (data.unchanged) {
        setError((current) => current === "Связь пропала" ? "" : current);
        return;
      }
      if (typeof data.version === "number" && data.version < versionRef.current) return;
      if (typeof data.version === "number") versionRef.current = data.version;
      setState(data.state);
      setSeat(data.seat);
      setSpectatorId(data.spectatorId ?? null);
      setCanHostUndo(!!data.canHostUndo);
      setError((current) => current === "Связь пропала" ? "" : current);
    } catch {
      if (gen !== viewGen.current) return;
      setError("Связь пропала");
    } finally {
      polling.current = false;
    }
  }

  useEffect(() => () => {
    if (payCloseTimer.current != null) window.clearTimeout(payCloseTimer.current);
  }, []);

  useEffect(() => {
    unlockSfx();
    const arm = () => armTurnAlert();
    window.addEventListener("pointerdown", arm);
    window.addEventListener("keydown", arm);
    return () => {
      window.removeEventListener("pointerdown", arm);
      window.removeEventListener("keydown", arm);
    };
  }, []);

  useEffect(() => {
    let stopped = false;
    async function loadCatalog() {
      try {
        const res = await fetch("/api/catalog");
        if (!res.ok) return;
        applyCatalog(await res.json());
      } catch {
        // Bundled cards stay in place if the catalog is unavailable.
      }
    }
    void loadCatalog();
    void refresh();
    // A worker timer keeps polling at full rate while the tab is in the background.
    const beat = URL.createObjectURL(new Blob([
      "setInterval(() => postMessage(0), 1500);",
    ], { type: "text/javascript" }));
    const worker = new Worker(beat);
    worker.onmessage = () => {
      if (!stopped) void refresh();
    };
    function onVisible() {
      if (!document.hidden) void refresh();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      worker.terminate();
      URL.revokeObjectURL(beat);
      document.removeEventListener("visibilitychange", onVisible);
    };
    // refresh reads the latest seat key on every poll
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const gameFinished = state?.phase === "finished";
  const hasScores = !!state?.scores;

  useEffect(() => {
    if (gameFinished && hasScores) {
      if (!finishedSeen.current) {
        setScoreOpen(true);
        finishedSeen.current = true;
      }
      return;
    }
    finishedSeen.current = false;
    setScoreOpen(false);
  }, [gameFinished, hasScores]);

  useEffect(() => {
    if (state?.phase === "playing" && state.finalRound) {
      if (!lastRoundSeen.current) {
        setLastRoundOpen(true);
        lastRoundSeen.current = true;
      }
      return;
    }
    lastRoundSeen.current = false;
    setLastRoundOpen(false);
  }, [state?.phase, state?.finalRound]);

  useEffect(() => {
    if (!state || seat === null) return;
    const sales = state.sales ?? [];
    if (salesSeen.current === null) {
      salesSeen.current = sales.length;
      return;
    }
    const fresh = sales.slice(salesSeen.current).filter((sale) => sale.sellerSeat === seat);
    salesSeen.current = sales.length;
    const last = fresh[fresh.length - 1];
    if (!last) return;
    const buyer = state.players.find((player) => player.seat === last.buyerSeat)?.name ?? "Игрок";
    setSaleNotice({ buyer, good: GOOD_NAME[last.good] ?? last.good, gold: last.gold ?? 1 });
  }, [state, seat]);

  async function send(body: object) {
    setError("");
    viewGen.current += 1;
    try {
      const res = await fetch(`/api/rooms/${code}`, {
        method: "POST",
        headers: { "content-type": "application/json", ...roomAuthHeaders(currentSeatKey()) },
        body: JSON.stringify({ ...body, seatKey: currentSeatKey() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Ход не принят");
        return false;
      }
      if (typeof data.version === "number") versionRef.current = data.version;
      setCell("");
      setPendingShips([]);
      setRemoveUid("");
      setShiftOpen(false);
      setShiftRecalls([]);
      setSelected([]);
      setActionsOpen(false);
      setMarketOpen(false);
      setObjectivesOpen(false);
      if (payCloseTimer.current != null) {
        window.clearTimeout(payCloseTimer.current);
        payCloseTimer.current = null;
      }
      setPendingPay(null);
      setPayClosing(false);
      setPay(EMPTY_PAY);
      setUpgradePicks([]);
      setPendingCardUpgrade(null);
      setPendingTuck(null);
      setTuckPicks([]);
      setActionNonce((current) => current + 1);
      setState(data.state);
      setSeat(data.seat);
      setSpectatorId(data.spectatorId ?? null);
      setCanHostUndo(!!data.canHostUndo);
      if (typeof data.serverNow === "number") {
        setServerNow(data.serverNow);
        setReceivedAt(Date.now());
      }
      return true;
    } catch {
      setError("Связь пропала");
      return false;
    }
  }

  /** Takes a free seat or joins as a spectator. */
  async function enter(type: "join" | "watch") {
    setError("");
    const key = currentSeatKey();
    try {
      const res = await fetch(`/api/rooms/${code}`, {
        method: "POST",
        headers: { "content-type": "application/json", ...roomAuthHeaders(key) },
        body: JSON.stringify({ type, name: joinName, seatKey: key || undefined }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error ?? (type === "join" ? "Не удалось занять место" : "Не удалось войти зрителем"));
      localStorage.setItem(`seat-${code}`, data.seatKey);
      sessionStorage.setItem(`seat-${code}`, data.seatKey);
      versionRef.current = 0;
      refresh();
    } catch {
      setError("Связь пропала");
    }
  }

  async function rename(name: string) {
    if (!await send({ type: "rename", name })) return;
    // The home page offers this name next time.
    localStorage.setItem("harbor-name", name);
    setNameDraft(null);
  }

  function hostUndo() {
    if (!canHostUndo) return;
    if (!window.confirm("Откатить последнее действие за столом?")) return;
    void send({ type: "undo" });
  }

  function skipAbsentPlayer() {
    const question = state?.phase === "scoring"
      ? "Посчитать экспедиции за тех, кто не ответил?"
      : "Пропустить ход игрока, который не отвечает?";
    if (window.confirm(question)) void send({ type: "skip" });
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("Не удалось скопировать код");
    }
  }

  async function sendChat(text: string) {
    setError("");
    try {
      const res = await fetch(`/api/rooms/${code}`, {
        method: "POST",
        headers: { "content-type": "application/json", ...roomAuthHeaders(currentSeatKey()) },
        body: JSON.stringify({ type: "chat", text, seatKey: currentSeatKey() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Сообщение не отправлено");
        return false;
      }
      if (typeof data.version === "number") versionRef.current = data.version;
      setState(data.state);
      setSeat(data.seat);
      setSpectatorId(data.spectatorId ?? null);
      setCanHostUndo(!!data.canHostUndo);
      if (typeof data.serverNow === "number") {
        setServerNow(data.serverNow);
        setReceivedAt(Date.now());
      }
      return true;
    } catch {
      setError("Связь пропала");
      return false;
    }
  }

  async function onTurnExpire() {
    if (!state?.turnStartedAt || timeoutSent.current === state.turnStartedAt) return;
    timeoutSent.current = state.turnStartedAt;
    try {
      const res = await fetch(`/api/rooms/${code}`, {
        method: "POST",
        headers: { "content-type": "application/json", ...roomAuthHeaders(currentSeatKey()) },
        body: JSON.stringify({ type: "timeout", seatKey: currentSeatKey() }),
      });
      const data = await res.json();
      if (!res.ok) return;
      if (typeof data.version === "number") versionRef.current = data.version;
      if (data.state) setState(data.state);
      if (typeof data.seat === "number" || data.seat === null) setSeat(data.seat);
      setCanHostUndo(!!data.canHostUndo);
      if (typeof data.serverNow === "number") {
        setServerNow(data.serverNow);
        setReceivedAt(Date.now());
      }
    } catch {
      timeoutSent.current = 0;
    }
  }

  const me = state?.players.find((p) => p.seat === seat) ?? null;
  useCardMotion(me, state?.phase ?? null);
  const myTurn = state?.phase === "playing" && state.current === seat;
  myTurnRef.current = !!myTurn;
  const canMain = !!myTurn && !!state && canTakeMainAction(state);
  const selectedCell = me?.cells.find((item) => item.id === cell) ?? null;
  const watching = !me && spectatorId !== null;
  const inGame = !!state && state.phase !== "lobby" && (!!me || watching);
  const rival = rivalSeat === null ? null : state?.players.find((p) => p.seat === rivalSeat) ?? null;
  const viewingRival = !!rival && rival.seat !== seat;
  const festival = useFestivalFx(state, seat, viewingRival && rival ? rival.seat : seat, () => {
    if (window.matchMedia("(max-width: 860px)").matches) setMobileTab("island");
  });
  const chatMessages = state?.chat ?? [];
  const lastChatId = chatMessages[chatMessages.length - 1]?.id ?? 0;
  const unreadChat = chatOpen
    ? 0
    : chatMessages.filter((message) => message.id > chatSeenId && !isOwnMessage(message, seat, spectatorId)).length;
  const turnLimitSec = state?.turnLimitSec ?? 0;

  useEffect(() => {
    if (!chatReady.current) {
      chatReady.current = true;
      setChatSeenId(lastChatId);
      return;
    }
    if (chatOpen || !inGame) setChatSeenId(lastChatId);
  }, [chatOpen, inGame, lastChatId]);

  useEffect(() => {
    if (myTurn && !wasMyTurn.current) {
      setTurnNotice(true);
      playTurnSfx();
      showTurnAlert();
    }
    if (!myTurn) {
      setTurnNotice(false);
      clearTurnAlert();
    }
    wasMyTurn.current = !!myTurn;
  }, [myTurn]);

  useEffect(() => {
    if (!myTurn) {
      document.title = "Гавань 1800";
      return;
    }
    let flash = true;
    const paint = () => {
      document.title = awayFromGame() && flash ? "● Твой ход" : "Твой ход · Гавань 1800";
      flash = !flash;
    };
    paint();
    const timer = window.setInterval(paint, 1000);
    function onBack() {
      if (!awayFromGame()) clearTurnAlert();
    }
    function onAway() {
      if (myTurnRef.current && awayFromGame()) showTurnAlert();
    }
    window.addEventListener("focus", onBack);
    window.addEventListener("blur", onAway);
    document.addEventListener("visibilitychange", onBack);
    document.addEventListener("visibilitychange", onAway);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onBack);
      window.removeEventListener("blur", onAway);
      document.removeEventListener("visibilitychange", onBack);
      document.removeEventListener("visibilitychange", onAway);
      document.title = "Гавань 1800";
      clearTurnAlert();
    };
  }, [myTurn]);

  useEffect(() => {
    if (!turnNotice) return;
    const timer = window.setTimeout(() => setTurnNotice(false), 4200);
    return () => window.clearTimeout(timer);
  }, [turnNotice]);

  function act(action: GameAction) {
    return send({ type: "action", action });
  }

  function withRemove(action: GameAction): GameAction {
    if (!removeUid) return action;
    if (action.type === "expandIndustry" || action.type === "expandShipyard" || action.type === "expandShips") {
      return { ...action, removeUid };
    }
    return action;
  }

  function requestAct(action: GameAction) {
    action = withRemove(action);
    // With the house rule on, the pay bar also asks about the «Стройка» token, so a free building opens it too.
    const asksToken = !!state?.constructionRule && action.type === "expandIndustry";
    if (state && (asksToken || needsWorkerPay(actionNeed(state, action)))) {
      setActionsOpen(false);
      setMarketOpen(false);
      setObjectivesOpen(false);
      setPay(EMPTY_PAY);
      setUpgradePicks([]);
      setPendingCardUpgrade(null);
      setPendingPay(action);
      setMobileTab("island");
      return;
    }
    if (action.type === "play" && beginPlayTuck(action.cardUid, action.pay)) return;
    return act(action);
  }

  function beginPlayTuck(cardUid: string, pay: PayChoice) {
    if (!me) return false;
    const def = CARD_BY_ID[cardUid];
    if (def?.effect.type !== "tuck") return false;
    const rest = me.hand.filter((id) => id !== cardUid);
    if (rest.length === 0) {
      void act({ type: "play", cardUid, pay, choice: { tuck: [] } });
      return true;
    }
    setActionsOpen(false);
    setMarketOpen(false);
    setObjectivesOpen(false);
    setPendingPay(null);
    setPay(EMPTY_PAY);
    setPendingTuck({ source: "play", id: cardUid, count: def.effect.count, name: def.name, required: false, pay });
    setTuckPicks([]);
    setMobileTab("hand");
    return true;
  }

  function clearBoardPick() {
    setCell("");
    if (pendingShips.length === 0) setRemoveUid("");
  }

  function closeMarket() {
    setMarketOpen(false);
    clearBoardPick();
  }

  function closeDrawers() {
    closeMarket();
    setSupplyOpen(false);
    setChatOpen(false);
    setObjectivesOpen(false);
  }

  function selectCell(id: string) {
    if (pendingPay || pendingCardUpgrade || pendingTuck || shiftOpen) return;
    if (cell === id) {
      clearBoardPick();
      setMarketOpen(false);
      return;
    }
    setCell(id);
    if (id && myTurn && !viewingRival) {
      setSupplyOpen(false);
      setChatOpen(false);
      setObjectivesOpen(false);
      setMarketOpen(true);
    }
  }

  function toggleCard(id: string) {
    setSelected((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 3) return current;
      return [...current, id];
    });
  }

  function playFromHand(id: string) {
    if (!canMain || viewingRival || pendingPay || pendingCardUpgrade || pendingTuck || shiftOpen) {
      toggleCard(id);
      return;
    }
    setSelected([id]);
    if (window.matchMedia("(max-width: 860px)").matches) setMobileTab("island");
    requestAct({ type: "play", cardUid: id, pay: {} });
  }

  function activateObjective(id: string) {
    if (!state || !myTurn || viewingRival || pendingPay || pendingCardUpgrade || pendingTuck || shiftOpen) return;
    const objective = OBJECTIVE_BY_ID[id];
    if (!objective?.effect || objective.kind.type === "exploreAsTrade") return;
    if (state.usedObjectives.includes(id)) return;
    if (objective.kind.type === "tuck") {
      setObjectivesOpen(false);
      setPendingTuck({ source: "objective", id, count: 1, name: objective.name, required: true });
      setTuckPicks(selected.slice(0, 1));
      setMobileTab("hand");
      return;
    }
    setObjectivesOpen(false);
    requestAct({ type: "objective", objectiveId: id, pay: {} });
  }

  function finishCancelPendingPay() {
    if (payCloseTimer.current != null) {
      window.clearTimeout(payCloseTimer.current);
      payCloseTimer.current = null;
    }
    setPendingPay(null);
    setPay(EMPTY_PAY);
    setUpgradePicks([]);
    setPayClosing(false);
  }

  function cancelPendingPay() {
    if (!pendingPay || payClosing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finishCancelPendingPay();
      return;
    }
    setPayClosing(true);
    payCloseTimer.current = window.setTimeout(finishCancelPendingPay, 280);
  }

  function cancelShift() {
    setShiftOpen(false);
    setShiftRecalls([]);
  }

  function recallCostLeft(next: ShiftRecall[]) {
    return (me?.gold ?? 0) - shiftCost(next);
  }

  function addShiftRecall(recall: ShiftRecall) {
    if (!me) return;
    setShiftRecalls((current) => {
      if (recall.from === "exhausted") {
        const picked = current.filter((item) => item.from === "exhausted" && item.tier === recall.tier).length;
        if (picked >= me.exhausted[recall.tier]) {
          let seen = 0;
          let removed = false;
          return current.filter((item) => {
            if (removed || item.from !== "exhausted" || item.tier !== recall.tier) return true;
            seen += 1;
            if (seen === picked) {
              removed = true;
              return false;
            }
            return true;
          });
        }
      }
      if (recallCostLeft([...current, recall]) < 0) return current;
      return [...current, recall];
    });
  }

  function onShiftWorkplace(tileUid: string, index: number) {
    if (!me) return;
    const tile = me.tiles.find((item) => item.uid === tileUid);
    const cube = tile?.workplaces[index]?.cube;
    if (!cube) return;
    setShiftRecalls((current) => {
      const picks = shiftWorkplacePicks(me, current);
      const existing = picks.findIndex((item) => item.tileUid === tileUid && item.index === index);
      if (existing >= 0) {
        let seen = -1;
        return current.filter((recall) => {
          if (recall.from !== tileUid || recall.tier !== cube) return true;
          seen += 1;
          return seen !== existing;
        });
      }
      const next = [...current, { tier: cube, from: tileUid, index }];
      if (recallCostLeft(next) < 0) return current;
      return next;
    });
  }

  function confirmShift() {
    if (!shiftOpen || shiftRecalls.length === 0) return;
    void act({ type: "shiftEnd", cubes: shiftRecalls.map(({ tier, from }) => ({ tier, from })) });
  }

  function toggleTuckCard(id: string) {
    if (!pendingTuck) return;
    if (pendingTuck.source === "play" && id === pendingTuck.id) return;
    setTuckPicks((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= pendingTuck.count) return current;
      return [...current, id];
    });
  }

  function cancelTuck() {
    setPendingTuck(null);
    setTuckPicks([]);
  }

  function confirmTuck() {
    if (!pendingTuck) return;
    if (pendingTuck.required && tuckPicks.length !== pendingTuck.count) return;
    if (pendingTuck.source === "play") {
      void act({ type: "play", cardUid: pendingTuck.id, pay: pendingTuck.pay ?? {}, choice: { tuck: tuckPicks } });
      return;
    }
    if (pendingTuck.source === "card") {
      void act({ type: "activate", cardUid: pendingTuck.id, choice: { tuck: tuckPicks } });
      return;
    }
    void act({ type: "objective", objectiveId: pendingTuck.id, cardUid: tuckPicks[0] });
  }

  const removedTile = me?.tiles.find((tile) => tile.uid === removeUid) ?? null;
  const yards = shipyardCountAfterRemove(me, removeUid);
  const selectedBuilt = selectedCell && me ? builtTileOn(me, selectedCell.id) : null;
  const selectedShipReady = !!selectedCell && selectedCell.kind === "sea" && !pendingShips.some((ship) => ship.cellId === selectedCell.id) && (
    !selectedCell.tileUid || (!!selectedBuilt && selectedBuilt.kind === "ship")
  );
  const marketSupply = state && me ? supplyAfterRemove(state.supply, me, removeUid) : state?.supply;
  const replacingShip = !!(me && pendingShips.some((ship) => builtTileOn(me, ship.cellId)?.kind === "ship"));
  const selectedShipOpen = selectedShipReady && (!selectedBuilt || ((!removeUid || removeUid === selectedBuilt.uid) && !replacingShip));
  const shiftPicks = me ? shiftWorkplacePicks(me, shiftRecalls) : [];
  const shiftPreview = shiftOpen && me ? applyRecallDraft(me, shiftRecalls) : null;
  const shiftExhaustedPicked = TIERS.reduce((counts, tier) => {
    counts[tier] = shiftRecalls.filter((recall) => recall.from === "exhausted" && recall.tier === tier).length;
    return counts;
  }, { farmer: 0, worker: 0, artisan: 0, engineer: 0, investor: 0 } as Record<Tier, number>);
  const payNeed = pendingPay && state ? actionNeed(state, pendingPay) : null;
  const payPreview = pendingPay && state && seat !== null ? applyPayDraft(state, seat, payNeed, pay) : null;
  const payWork = pendingPay && state && seat !== null ? applyWorkDraft(state, seat, pay) : null;
  const payLeft = payNeed && me ? goodsLeft(payNeed, me, pay) : {};
  const payReady = !!(pendingPay && state && seat !== null && payNeed && planPayment(state, seat, payNeed, pay).ok);
  const upgradeBoard = pendingCardUpgrade && me
    ? me
    : pendingPay?.type === "upgrade" && state && seat !== null && payNeed && payReady
      ? previewPayment(state, seat, payNeed, pay).player
      : null;
  const upgradeTiers = pendingCardUpgrade?.tiers ?? (pendingPay?.type === "upgrade" ? pendingPay.steps.map((step) => step.tier) : []);
  const upgradePlan = upgradeBoard && upgradeTiers.length > 0 ? planUpgrades(upgradeBoard, upgradeTiers, upgradePicks) : null;
  const upgradePickMode = upgradePlan?.status === "need-workplace";
  const payConfirmReady = payReady && (pendingPay?.type !== "upgrade" || upgradePlan?.status === "ready");

  function onPayWorkplace(tileUid: string, index: number) {
    if (!me || !payWork) return;
    const tile = payWork.tiles.find((item) => item.uid === tileUid);
    const original = me.tiles.find((item) => item.uid === tileUid);
    const place = tile?.workplaces[index];
    if (!tile || !original || !place) return;
    const wasFilled = !!original.workplaces[index]?.cube;
    if (place.cube && !wasFilled) {
      setPay((current) => {
        const produce = [...(current.produce ?? [])];
        const last = produce.lastIndexOf(tileUid);
        if (last >= 0) produce.splice(last, 1);
        return { ...current, produce };
      });
      return;
    }
    if (!place.cube && canAssignWorkplace(payWork, tile, index, payLeft)) {
      setPay((current) => ({ ...current, produce: [...(current.produce ?? []), tileUid] }));
    }
  }

  function onUpgradeWorkplace(tileUid: string, index: number) {
    if (!upgradeBoard || !upgradePickMode || upgradePlan?.status !== "need-workplace") return;
    const tile = upgradeBoard.tiles.find((item) => item.uid === tileUid);
    const place = tile?.workplaces[index];
    if (!place?.cube) return;
    setUpgradePicks((current) => {
      const existing = current.findIndex((item) => item.tileUid === tileUid && item.index === index);
      if (existing >= 0) return current.filter((_, itemIndex) => itemIndex !== existing);
      if (place.cube !== upgradePlan.tier) return current;
      return [...current, { tileUid, index }];
    });
  }

  function onPayBuy(good: string, fromSeat?: number) {
    if (!state || seat === null || !me || !payNeed) return;
    setPay((current) => {
      if (fromSeat == null) return { ...current, trades: (current.trades ?? []).filter((trade) => trade.good !== good) };
      if (!canBuyGood(state, seat, good, current)) return current;
      return withPurchase(payNeed, me, current, good, fromSeat);
    });
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (saleNotice) {
        setSaleNotice(null);
        return;
      }
      if (supplyOpen) {
        setSupplyOpen(false);
        return;
      }
      if (objectivesOpen) {
        setObjectivesOpen(false);
        return;
      }
      if (chatOpen) {
        setChatOpen(false);
        return;
      }
      if (pendingPay || pendingCardUpgrade || pendingTuck || shiftOpen || viewingRival) return;
      if (marketOpen) setMarketOpen(false);
      if (cell) {
        setCell("");
        if (pendingShips.length === 0) setRemoveUid("");
      }
      if (selected.length > 0) setSelected([]);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cell, chatOpen, marketOpen, objectivesOpen, pendingCardUpgrade, pendingPay, pendingShips.length, pendingTuck, saleNotice, selected.length, shiftOpen, supplyOpen, viewingRival]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (pendingPay || pendingCardUpgrade || pendingTuck || shiftOpen || viewingRival) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const keepCell = target.closest("[data-island-cell], #market-drawer, #supply-drawer, #objectives-drawer, #chat-drawer, .market-launch, .supply-launch, .objectives-launch, .chat-launch, .expand-remove, .pay-hud");
      if (!keepCell && cell) {
        setCell("");
        if (pendingShips.length === 0) setRemoveUid("");
        if (marketOpen) setMarketOpen(false);
      }
      const keepHand = target.closest("[data-hand-card], .table-actions, .action-popup, .objective-row, #objectives-drawer, .pay-hud");
      if (!keepHand && selected.length > 0) setSelected([]);
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [cell, marketOpen, pendingCardUpgrade, pendingPay, pendingShips.length, pendingTuck, selected.length, shiftOpen, viewingRival]);

  useEffect(() => {
    if (viewingRival) {
      setMarketOpen(false);
      setSupplyOpen(false);
      setChatOpen(false);
      setObjectivesOpen(false);
    }
  }, [viewingRival]);

  function confirmPendingPay() {
    if (!pendingPay || payClosing || !state || seat === null || payLock.current) return;
    const need = actionNeed(state, pendingPay);
    if (!need || !planPayment(state, seat, need, pay).ok) return;
    if (!("pay" in pendingPay) && pendingPay.type !== "objective") return;
    if (pendingPay.type === "upgrade") {
      const preview = previewPayment(state, seat, need, pay);
      if (!preview.ok) return;
      const plan = planUpgrades(preview.player, pendingPay.steps.map((step) => step.tier), upgradePicks);
      if (plan.status !== "ready") return;
      payLock.current = true;
      void act({ ...pendingPay, steps: plan.steps, pay }).then((ok) => {
        if (!ok) payLock.current = false;
      });
      return;
    }
    if (pendingPay.type === "play" && beginPlayTuck(pendingPay.cardUid, pay)) return;
    payLock.current = true;
    void act({ ...pendingPay, pay } as GameAction).then((ok) => {
      if (!ok) payLock.current = false;
    });
  }

  useEffect(() => {
    if (!pendingPay && !pendingCardUpgrade) {
      payLock.current = false;
      return;
    }
    if (!state || seat === null || payLock.current) return;
    if (pendingCardUpgrade && me) {
      const plan = planUpgrades(me, pendingCardUpgrade.tiers, upgradePicks);
      if (plan.status !== "ready") return;
      payLock.current = true;
      void act({ type: "activate", cardUid: pendingCardUpgrade.cardUid, choice: { upgrade: plan.steps, tuck: [] } }).then((ok) => {
        if (!ok) payLock.current = false;
      });
    }
    // act closes over the latest send helper
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPay, pendingCardUpgrade, pay, upgradePicks, state, seat]);

  if (!state) return <main className="wrap"><p>Загрузка стола…</p>{error && <p>{error}</p>}</main>;

  if (state.phase === "lobby") {
    const humans = state.seats.filter((item) => item.filled && !item.isBot).length;
    const bots = state.seats.filter((item) => item.filled && item.isBot).length;
    const filled = state.seats.filter((item) => item.filled).length;
    const openSeats = state.seats.length - filled;
    const host = seat === state.hostSeat;
    const myName = seat === null ? "" : state.seats[seat]?.name ?? "";
    const newName = nameDraft ?? myName;
    const canRename = !!newName.trim() && newName !== myName;
    return (
      <main className="lobby room-wait">
        <div className="lobby-stage">
          <header className="lobby-crest">
            <p className="lobby-kicker">Создание игры</p>
            <h1>Гавань <span>1800</span></h1>
            <p className="lobby-crest-sub">Комната {code}</p>
          </header>

          <section className="lobby-panel">
            <div className="room-wait-head">
              <div>
                <p className="room-wait-label">Код комнаты</p>
                <strong className="room-wait-code">{code}</strong>
              </div>
              <div className="room-wait-head-actions">
                <button type="button" className="room-wait-copy" onClick={() => void copyCode()}>
                  {copied ? "Скопировано" : "Копировать"}
                </button>
                <button type="button" className="room-wait-leave" onClick={leaveGame}>Выйти</button>
              </div>
            </div>

            <div className="room-wait-seats">
              {state.seats.map((item) => (
                <article key={item.seat} className={`room-wait-seat${item.filled ? " filled" : ""}${item.isBot ? " bot" : ""}`}>
                  <span>Место {item.seat + 1}</span>
                  <strong>{item.filled ? item.name : "Свободно"}</strong>
                  <em>{item.filled ? (item.isBot ? "бот" : item.seat === state.hostSeat ? "создатель" : "игрок") : "для друга"}</em>
                </article>
              ))}
            </div>

            <div className="lobby-setup">
              {host ? (
                <label className="lobby-field">
                  <span>Боты</span>
                  <select
                    value={bots}
                    onChange={(event) => void send({ type: "bots", count: Number(event.target.value) })}
                    aria-label="Число ботов"
                  >
                    {Array.from({ length: state.seats.length - humans + 1 }, (_, value) => (
                      <option key={value} value={value}>{botLabel(value)}</option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="room-wait-note">{botLabel(bots)}</p>
              )}
              {host ? (
                <label className="lobby-field">
                  <span>Таймер хода</span>
                  <select
                    value={turnLimitSec}
                    onChange={(event) => void send({ type: "timer", seconds: Number(event.target.value) })}
                    aria-label="Таймер хода"
                  >
                    {TURN_LIMITS.map((seconds) => (
                      <option key={seconds} value={seconds}>{seconds ? turnLimitLabel(seconds) : "Без таймера"}</option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="room-wait-note">Таймер хода: {turnLimitLabel(turnLimitSec)}</p>
              )}
              {host ? (
                <label className="lobby-field">
                  <span>Жетон «Стройка»</span>
                  <select
                    value={state.constructionRule ? "on" : "off"}
                    onChange={(event) => void send({ type: "construction", on: event.target.value === "on" })}
                    aria-label="Жетон «Стройка»"
                  >
                    <option value="off">Выключен</option>
                    <option value="on">Включён</option>
                  </select>
                </label>
              ) : (
                <p className="room-wait-note">Жетон «Стройка»: {state.constructionRule ? "включён" : "выключен"}</p>
              )}
            </div>

            <p className="room-wait-hint">
              {openSeats > 0
                ? `Свободных мест: ${openSeats}. Пустые места не входят в партию.`
                : "Все места заняты. Можно начинать партию."}
            </p>

            {host ? (
              <button
                type="button"
                className="room-wait-start"
                onClick={() => send({ type: "start" })}
                disabled={filled < 2}
              >
                Начать партию
              </button>
            ) : (
              <p className="room-wait-note">Ждём, пока создатель начнёт партию.</p>
            )}
            {host && filled < 2 && (
              <p className="room-wait-hint">Для старта нужны хотя бы два игрока. Добавьте бота или дождитесь друга.</p>
            )}

            {(state.spectators?.length ?? 0) > 0 && (
              <p className="room-wait-note">
                Зрители: {state.spectators?.map((item) => item.id === spectatorId ? `${item.name} (вы)` : item.name).join(", ")}
              </p>
            )}

            {seat === null && (
              <div className={`room-wait-join${watching ? " watching" : ""}`}>
                <input value={joinName} onChange={(e) => setJoinName(e.target.value)} aria-label="Имя" maxLength={24} />
                <button type="button" disabled={openSeats === 0} onClick={() => void enter("join")}>Занять свободное место</button>
                {!watching && <button type="button" onClick={() => void enter("watch")}>Войти зрителем</button>}
              </div>
            )}
            {seat !== null && (
              <form
                className="room-wait-join rename"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (canRename) void rename(newName);
                }}
              >
                <input value={newName} onChange={(e) => setNameDraft(e.target.value)} aria-label="Ваше имя" maxLength={24} />
                <button type="submit" disabled={!canRename}>Сменить имя</button>
              </form>
            )}
            {seat !== null && !host && (
              <button type="button" className="room-wait-stand" onClick={() => void send({ type: "stand" })}>Освободить место и смотреть</button>
            )}

            {error && <p className="lobby-error" role="alert">{error}</p>}

            <section className="room-wait-chat">
              <h2>Чат</h2>
              <RoomChat
                messages={chatMessages}
                seat={seat}
                spectatorId={spectatorId}
                canSend={seat !== null || watching}
                onSend={sendChat}
              />
            </section>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className={inGame ? `table-shell${viewingRival ? " viewing-rival" : ""}${marketOpen ? " market-open" : ""}${supplyOpen ? " supply-open" : ""}${chatOpen ? " chat-open" : ""}` : "wrap"}>
      <section className={inGame ? "table-top" : "hero"}>
        {inGame ? (
          <>
            <div className="table-top-line">
              {watching && <span className="spectator-badge">Вы зритель</span>}
              <p className="muted">
                Комната {code}
                <button type="button" className="copy-code" onClick={() => void copyCode()}>
                  {copied ? "Скопировано" : "Копировать"}
                </button>
              </p>
              <h1 className="table-title">Гавань 1800</h1>
              <div className={`muted table-turn${myTurn ? " mine" : ""}`}>
                {state.phase === "finished"
                  ? "Партия окончена"
                  : state.phase === "scoring"
                    ? "Подсчёт экспедиций"
                    : myTurn
                      ? "Твой ход"
                      : state.finalRound
                    ? `Последний круг · Ход: ${state.players[state.current]?.name}`
                    : state.endTriggeredBy !== null
                      ? `Фейерверк · доигрывается круг · Ход: ${state.players[state.current]?.name}`
                      : `Ход: ${state.players[state.current]?.name}`}
              </div>
              <TurnTimer
                limitSec={turnLimitSec}
                startedAt={state.turnStartedAt}
                serverNow={serverNow}
                receivedAt={receivedAt}
                active={state.phase === "playing"}
                mine={!!myTurn}
                onExpire={onTurnExpire}
              />
              <PlayTimes
                players={state.players}
                current={state.current}
                startedAt={state.turnStartedAt}
                serverNow={serverNow}
                receivedAt={receivedAt}
              />
              {state.phase === "finished" && state.scores && (
                <button type="button" className="score-launch" onClick={() => setScoreOpen(true)}>
                  Финальная таблица
                </button>
              )}
              {seat === state.hostSeat && (
                <button type="button" className="undo-launch" disabled={!canHostUndo} onClick={hostUndo}>
                  Откатить
                </button>
              )}
              <button type="button" className="leave-launch" onClick={leaveGame}>Выйти</button>
            </div>
            <div className="table-top-actions">
              <button
                type="button"
                className={`supply-launch${supplyOpen ? " open" : ""}`}
                aria-expanded={supplyOpen}
                aria-controls="supply-drawer"
                onClick={() => {
                  if (supplyOpen) {
                    setSupplyOpen(false);
                    return;
                  }
                  if (marketOpen) closeMarket();
                  setChatOpen(false);
                  setObjectivesOpen(false);
                  setSupplyOpen(true);
                }}
              >
                Запас
              </button>
              {me && (
                <button
                  type="button"
                  className={`market-launch${marketOpen ? " open" : ""}`}
                  aria-expanded={marketOpen}
                  aria-controls="market-drawer"
                  disabled={!!pendingPay || !!pendingCardUpgrade || !!pendingTuck || shiftOpen}
                  onClick={() => {
                    if (marketOpen) closeMarket();
                    else {
                      setSupplyOpen(false);
                      setChatOpen(false);
                      setObjectivesOpen(false);
                      setMarketOpen(true);
                    }
                  }}
                >
                  Рынок
                </button>
              )}
              <button
                type="button"
                className={`objectives-launch${objectivesOpen ? " open" : ""}`}
                aria-expanded={objectivesOpen}
                aria-controls="objectives-drawer"
                onClick={() => {
                  if (objectivesOpen) {
                    setObjectivesOpen(false);
                    return;
                  }
                  closeMarket();
                  setSupplyOpen(false);
                  setChatOpen(false);
                  setObjectivesOpen(true);
                }}
              >
                Задания
              </button>
              <button
                type="button"
                className={`chat-launch${chatOpen ? " open" : ""}${unreadChat > 0 ? " unread" : ""}`}
                aria-expanded={chatOpen}
                aria-controls="chat-drawer"
                onClick={() => {
                  if (chatOpen) {
                    setChatOpen(false);
                    return;
                  }
                  closeMarket();
                  setSupplyOpen(false);
                  setObjectivesOpen(false);
                  setChatOpen(true);
                }}
              >
                Чат
                {unreadChat > 0 && <span className="chat-unread">{unreadChat}</span>}
              </button>
            </div>
          </>
        ) : (
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div>
              <p className="muted">
                Комната {code}
                <button type="button" className="copy-code" onClick={() => void copyCode()}>
                  {copied ? "Скопировано" : "Копировать"}
                </button>
              </p>
              <h1>Гавань 1800</h1>
            </div>
            <div className="row">
              <div className="muted">{state.phase === "scoring" ? "Подсчёт экспедиций" : "Партия окончена"}</div>
              {seat === state.hostSeat && canHostUndo && (
                <button type="button" className="undo-launch" onClick={hostUndo}>Откатить</button>
              )}
              <button type="button" onClick={leaveGame}>Выйти</button>
            </div>
          </div>
        )}
        {error && <p className="error">{error}</p>}
        {seat === null && !watching && (
          <div className="row">
            <input value={joinName} onChange={(e) => setJoinName(e.target.value)} aria-label="Имя" maxLength={24} />
            <button type="button" onClick={() => void enter("watch")}>Смотреть партию</button>
          </div>
        )}
      </section>

      {!me && !watching && <p className="panel" style={{ marginTop: 14 }}>Партия уже идёт. Можно смотреть её зрителем. Если вы играли за этим столом, откройте комнату с того же браузера, где начинали.</p>}

      {saleNotice && (
        <div className="sale-overlay" role="dialog" aria-modal="true" aria-labelledby="sale-title" onClick={() => setSaleNotice(null)}>
          <div className="sale-popup panel" onClick={(event) => event.stopPropagation()}>
            <h2 id="sale-title">Покупка</h2>
            <p>{saleNotice.buyer} купил у вас {saleNotice.good}. Вы получили {saleNotice.gold} {saleNotice.gold === 1 ? "золото" : "золота"}.</p>
            <button type="button" onClick={() => setSaleNotice(null)}>Понятно</button>
          </div>
        </div>
      )}

      {inGame && !me && state.phase === "playing" && state.endTriggeredBy !== null && !state.finalRound && (
        <div className="last-round-banner panel" role="status">
          <p>
            {state.players[state.endTriggeredBy]?.name ?? "Игрок"} остаётся без карт и получает жетон фейерверка.
            Этот круг доигрывается, затем начнётся последний.
          </p>
        </div>
      )}

      {inGame && !me && state.phase === "playing" && state.finalRound && !lastRoundOpen && (
        <div className="last-round-banner panel" role="status">
          <p>Последний круг. У каждого игрока остаётся один ход.</p>
        </div>
      )}

      {state.phase === "scoring" && !me && (
        <div className="last-round-banner panel" role="status">
          <p>Партия окончена. Игроки выбирают, какие пункты экспедиций активировать.</p>
        </div>
      )}

      {inGame && (
        <div className="table-stage">
          {!me && <SpectatorBoard players={state.players} current={state.current} log={state.log} />}
          {me && (<>
          {state.phase === "playing" && state.endTriggeredBy !== null && !state.finalRound && (
            <div className="last-round-banner panel" role="status">
              <p>
                {state.players[state.endTriggeredBy]?.name ?? "Игрок"} остаётся без карт и получает жетон фейерверка.
                Этот круг доигрывается, затем начнётся последний.
              </p>
            </div>
          )}
          {state.phase === "playing" && state.finalRound && !lastRoundOpen && (
            <div className="last-round-banner panel" role="status">
              <p>Последний круг. У каждого игрока остаётся один ход.</p>
            </div>
          )}
          {state.phase === "scoring" && (
            <div className="last-round-banner panel" role="status">
              <p>
                {state.scoringReady?.[seat ?? -1]
                  ? "Выбор экспедиций сохранён. Ждём остальных игроков."
                  : "Выберите, какие пункты карт экспедиций активировать."}
              </p>
            </div>
          )}
          {festival && !festival.onBoard && (
            <div className="festival-toast" role="status">{festival.title}</div>
          )}
          <div className={`table-desktop tab-${mobileTab}${myTurn ? " my-turn" : ""}${logOpen ? "" : " log-collapsed"}`}>
          <RivalStrip
            players={state.players.filter((p) => p.seat !== seat)}
            current={state.current}
            onOpen={setRivalSeat}
          />

          <section className={`table-player${festival?.onBoard && !viewingRival ? " festival-cheer" : ""}`}>
            <div className="player-island panel">
              {festival?.onBoard && !viewingRival && <FestivalFx title={festival.title} />}
              {pendingPay && state && seat !== null && !viewingRival ? (
                <PayDialog
                  state={state}
                  seat={seat}
                  action={pendingPay}
                  pay={pay}
                  error={error}
                  leaving={payClosing}
                  onCancel={cancelPendingPay}
                  onConfirm={confirmPendingPay}
                  confirmReady={payConfirmReady && !payClosing}
                  onBuy={onPayBuy}
                  onConstruction={(construction) => setPendingPay((current) => (
                    current?.type === "expandIndustry" ? { ...current, construction } : current
                  ))}
                />
              ) : (
                <h2 className="island-title">Свой остров</h2>
              )}
              <div className="player-island-stack">
                <IslandBoard
                  player={upgradePickMode && upgradeBoard ? upgradeBoard : shiftPreview ?? payPreview ?? me}
                  selectedCell={cell}
                  selectedCells={pendingShips.map((ship) => ship.cellId)}
                  onCell={selectCell}
                  removeUid={removeUid}
                  pay={!upgradePickMode && pendingPay && payPreview && payWork ? {
                    original: me,
                    preview: payWork,
                    left: payLeft,
                    onWorkplace: onPayWorkplace,
                  } : undefined}
                  upgrade={upgradePickMode && upgradePlan?.status === "need-workplace" ? {
                    tier: upgradePlan.tier,
                    picks: upgradePicks,
                    onWorkplace: onUpgradeWorkplace,
                  } : undefined}
                  recall={shiftOpen && me && !viewingRival ? {
                    picks: shiftPicks,
                    onWorkplace: onShiftWorkplace,
                  } : undefined}
                />
              </div>
              {canMain && selectedBuilt && !pendingPay && !shiftOpen && (
                <div className="row expand-remove">
                  <button
                    type="button"
                    onClick={() => setRemoveUid((current) => current === selectedBuilt.uid ? "" : selectedBuilt.uid)}
                  >
                    {removeUid === selectedBuilt.uid ? "Не снимать жетон" : `Вернуть «${tileLabel(selectedBuilt)}» на рынок`}
                  </button>
                </div>
              )}
              {removeUid && removedTile && !pendingPay && (
                <p className="mobile-build-hint">К снятию при стройке: {tileLabel(removedTile)}. Жители с жетона уйдут в расход.</p>
              )}
              {selectedCell && !pendingPay && !shiftOpen && (
                <p className="mobile-build-hint">Клетка выбрана. Выберите жетон на рынке.</p>
              )}
              {pendingShips.length > 0 && (
                <p className="mobile-build-hint">Кораблей в заказе: {pendingShips.length}. Подтвердите строительство в действиях.</p>
              )}
            </div>
            <div className="player-aside">
              {shiftOpen && me && !viewingRival && (
                <ShiftEndDialog
                  player={me}
                  recalls={shiftRecalls}
                  error={error}
                  onCancel={cancelShift}
                  onConfirm={confirmShift}
                />
              )}
              {pendingCardUpgrade && !viewingRival && (
                <div className="pay-hud panel" role="dialog" aria-labelledby="upgrade-pick-title">
                  <h3 id="upgrade-pick-title">Улучшение</h3>
                  <p className="action-hint">
                    {upgradePickMode && upgradePlan?.status === "need-workplace"
                      ? `Незанятых жителей нет. Укажите ${TIER_LABEL[upgradePlan.tier]} на рабочем месте.`
                      : "Незанятые жители улучшаются сами."}
                  </p>
                  {error && <p className="error">{error}</p>}
                  <button
                    type="button"
                    onClick={() => {
                      setPendingCardUpgrade(null);
                      setUpgradePicks([]);
                    }}
                  >
                    Отмена
                  </button>
                </div>
              )}
              <PlayerSide
                className="panel"
                player={shiftPreview ?? payPreview ?? me}
                canActivate={!!myTurn && !viewingRival && !pendingPay && !pendingCardUpgrade && !pendingTuck && !shiftOpen}
                onRecallExhausted={shiftOpen && myTurn && !viewingRival ? (tier) => addShiftRecall({ tier, from: "exhausted" }) : undefined}
                exhaustedPicked={shiftOpen ? shiftExhaustedPicked : undefined}
                supplyCubes={state.supply.cubes}
                onActivate={(cardUid, choice) => {
                  const played = me.played.find((card) => card.uid === cardUid);
                  const def = played ? CARD_BY_ID[played.defId] : null;
                  if (def?.effect.type === "tuck") {
                    setPendingPay(null);
                    setPay(EMPTY_PAY);
                    setUpgradePicks([]);
                    setPendingCardUpgrade(null);
                    setPendingTuck({ source: "card", id: cardUid, count: def.effect.count, name: def.name, required: false });
                    setTuckPicks([]);
                    setMobileTab("hand");
                    return;
                  }
                  if (choice?.upgrade) {
                    const plan = planUpgrades(me, choice.upgrade.map((step) => step.tier));
                    if (plan.status === "need-workplace") {
                      setPendingPay(null);
                      setPay(EMPTY_PAY);
                      setUpgradePicks([]);
                      setPendingCardUpgrade({ cardUid, tiers: choice.upgrade.map((step) => step.tier) });
                      setMobileTab("island");
                      return;
                    }
                    if (plan.status === "ready") {
                      act({ type: "activate", cardUid, choice: { upgrade: plan.steps, tuck: [] } });
                      return;
                    }
                  }
                  act({ type: "activate", cardUid, choice: { newWorldGood: choice?.newWorldGood, upgrade: choice?.upgrade, tuck: [] } });
                }}
              />
            </div>
          </section>

          <aside className="table-log panel">
            <div className="log-head">
              <h2>Журнал</h2>
              <button type="button" className="log-toggle" onClick={() => setLogOpen((open) => !open)}>
                {logOpen ? "Свернуть" : "Открыть"}
              </button>
            </div>
            <div className="log">{state.log.slice().reverse().map((line, i) => <div key={i}>{line}</div>)}</div>
          </aside>

          <section className="table-hand panel">
            {pendingTuck && !viewingRival && (
              <div className="pay-hud panel" role="dialog" aria-labelledby="tuck-pick-title">
                <h3 id="tuck-pick-title">Сброс карт: {pendingTuck.name}</h3>
                <p className="action-hint">
                  {pendingTuck.required
                    ? `Выберите ${pendingTuck.count} карту на руке.`
                    : `Выберите до ${pendingTuck.count} карт на руке. Можно не сбрасывать ни одной.`}
                  {` Выбрано ${tuckPicks.length}/${pendingTuck.count}.`}
                </p>
                {error && <p className="error">{error}</p>}
                <div className="row">
                  <button type="button" onClick={cancelTuck}>Отмена</button>
                  <button
                    type="button"
                    disabled={pendingTuck.required && tuckPicks.length !== pendingTuck.count}
                    onClick={confirmTuck}
                  >
                    {pendingTuck.source === "objective" ? "Убрать карту" : pendingTuck.source === "play" ? "Разыграть" : "Активировать"}
                  </button>
                </div>
              </div>
            )}
            <Hand
              cards={pendingTuck?.source === "play" ? me.hand.filter((id) => id !== pendingTuck.id) : me.hand}
              selected={pendingTuck ? tuckPicks : selected}
              onSelect={pendingTuck ? toggleTuckCard : toggleCard}
              onPlay={pendingTuck ? undefined : playFromHand}
              orderKey={`harbor-hand-${code}-${seat}`}
              player={me}
            />
          </section>
          <section className="table-actions panel">
            <ActionBar
              myTurn={!!myTurn}
              canMain={canMain}
              open={actionsOpen && !!myTurn && !viewingRival && !pendingPay && !pendingCardUpgrade && !pendingTuck && !shiftOpen}
              player={me}
              supplyCubes={state.supply.cubes}
              selected={selected}
              objectives={state.objectives}
              usedObjectives={state.usedObjectives}
              pendingShips={pendingShips}
              resetKey={actionNonce}
              error={error}
              onOpen={() => setActionsOpen(true)}
              onClose={() => setActionsOpen(false)}
              onSwap={() => {
                act({ type: "swap", cardUids: selected });
                setSelected([]);
              }}
              onBuildShips={() => requestAct({ type: "expandShips", ships: pendingShips, pay: {} })}
              onClearShips={() => {
                setPendingShips([]);
                if (removedTile?.kind === "ship") setRemoveUid("");
              }}
              onAct={(action) => {
                if (action.type === "objective") {
                  const objective = OBJECTIVE_BY_ID[action.objectiveId];
                  if (objective?.kind.type === "tuck") {
                    setActionsOpen(false);
                    setObjectivesOpen(false);
                    setPendingTuck({ source: "objective", id: action.objectiveId, count: 1, name: objective.name, required: true });
                    setTuckPicks(selected.slice(0, 1));
                    setMobileTab("hand");
                    return;
                  }
                }
                requestAct(action);
              }}
            />
            {myTurn && !viewingRival && !pendingCardUpgrade && !pendingTuck && (
              <div className="turn-controls">
                <button
                  type="button"
                  disabled={!!pendingPay || shiftOpen}
                  onClick={() => {
                    setMarketOpen(false);
                    setObjectivesOpen(false);
                    setActionsOpen(false);
                    setShiftOpen(true);
                    setShiftRecalls([]);
                  }}
                >
                  Конец смены
                </button>
                <button
                  type="button"
                  disabled={!state.canUndo && !pendingPay && !shiftOpen}
                  onClick={() => {
                    if (pendingPay) {
                      cancelPendingPay();
                      return;
                    }
                    if (shiftOpen) {
                      cancelShift();
                      return;
                    }
                    act({ type: "undo" });
                  }}
                >
                  Отменить
                </button>
                <button type="button" className="end-turn" disabled={!state.acted || !!pendingPay || shiftOpen} onClick={() => act({ type: "endTurn" })}>Закончить ход</button>
              </div>
            )}
          </section>

          {viewingRival && rival && (
            <div
              className="rival-overlay"
              onClick={() => setRivalSeat(null)}
            >
              <div
                className="rival-popup panel"
                onClick={(event) => event.stopPropagation()}
              >
                <RivalView
                  player={rival}
                  theirTurn={state.current === rival.seat}
                  onClose={() => setRivalSeat(null)}
                  festivalTitle={festival?.onBoard ? festival.title : undefined}
                />
              </div>
            </div>
          )}
        </div>
          </>)}

          <div
            className={`market-overlay${marketOpen || supplyOpen || objectivesOpen || chatOpen ? " open" : ""}`}
            onClick={closeDrawers}
          />
          <section
            id="objectives-drawer"
            className={`objectives-drawer panel${objectivesOpen ? " open" : ""}`}
            aria-hidden={!objectivesOpen}
            inert={!objectivesOpen}
          >
            <div className="market-drawer-head">
              <h2>Задания партии</h2>
              <button type="button" className="market-close" onClick={() => setObjectivesOpen(false)}>Закрыть</button>
            </div>
            <div className="objective-row" aria-label="Задания партии">
              {state.objectives.map((id) => {
                const objective = OBJECTIVE_BY_ID[id];
                if (!objective) return null;
                const used = !!myTurn && state.usedObjectives.includes(id);
                const canUse = !!myTurn && !viewingRival && objective.effect && objective.kind.type !== "exploreAsTrade" && !used && !pendingPay && !pendingCardUpgrade && !pendingTuck && !shiftOpen;
                return (
                  <ObjectiveCard
                    key={id}
                    objective={objective}
                    used={used}
                    canUse={canUse}
                    onUse={canUse ? () => activateObjective(id) : undefined}
                  />
                );
              })}
            </div>
          </section>
          <section
            id="supply-drawer"
            className={`supply-drawer panel${supplyOpen ? " open" : ""}`}
            aria-hidden={!supplyOpen}
            inert={!supplyOpen}
          >
            <div className="market-drawer-head">
              <h2>Общий запас</h2>
              <button type="button" className="market-close" onClick={() => setSupplyOpen(false)}>Закрыть</button>
            </div>
            <SupplyBoard
              supply={state.supply}
              decks={state.decks}
              oldWorldDeck={state.oldWorldDeck}
              newWorldDeck={state.newWorldDeck}
            />
          </section>
          {me && <section
            id="market-drawer"
            className={`market-drawer table-field panel${marketOpen ? " open" : ""}`}
            aria-hidden={!marketOpen}
            inert={!marketOpen}
          >
            <div className="market-drawer-head">
              <div>
                <h2>Рынок построек</h2>
                <p>
                  {selectedCell
                    ? "Клетка выбрана. Нажмите жетон, чтобы построить."
                    : "Сначала выберите клетку на острове, затем жетон."}
                </p>
              </div>
              <button type="button" className="market-close" onClick={closeMarket}>Закрыть</button>
            </div>
            <Market
              supply={marketSupply ?? state.supply}
              selectedKind={selectedCell?.kind ?? null}
              selectedShipReady={!!selectedShipOpen}
              canBuild={canMain && !!cell && !viewingRival && !shiftOpen}
              shipSlotsLeft={Math.max(0, yards - pendingShips.length)}
              onIndustry={(industryId) => requestAct({ type: "expandIndustry", industryId, cellId: cell, pay: {} })}
              onShipyard={(shipyardId) => requestAct({ type: "expandShipyard", shipyardId, cellId: cell, pay: {} })}
              onShip={(shipId) => {
                if (!selectedShipOpen || pendingShips.length >= yards) return;
                if (selectedBuilt?.kind === "ship") setRemoveUid(selectedBuilt.uid);
                setPendingShips((current) => [...current, { shipId, cellId: cell }]);
                setCell("");
                setMarketOpen(false);
                setActionsOpen(true);
              }}
            />
          </section>}
          <section
            id="chat-drawer"
            className={`chat-drawer panel${chatOpen ? " open" : ""}`}
            aria-hidden={!chatOpen}
            inert={!chatOpen}
          >
            <div className="market-drawer-head">
              <h2>Чат</h2>
              <button type="button" className="market-close" onClick={() => setChatOpen(false)}>Закрыть</button>
            </div>
            <RoomChat
              messages={chatMessages}
              seat={seat}
              spectatorId={spectatorId}
              canSend={seat !== null || watching}
              onSend={sendChat}
            />
          </section>
        </div>
      )}

      {canSkipAbsent(state, seat ?? -1, serverNow) && (
        <div className="turn-notice absent-notice" role="status">
          <span>{state.phase === "scoring" ? "Кто-то из игроков не выбирает экспедиции" : `${state.players[state.current]?.name ?? "Игрок"} не отвечает`}</span>
          <button type="button" onClick={skipAbsentPlayer}>{state.phase === "scoring" ? "Подсчитать за них" : "Пропустить ход"}</button>
        </div>
      )}

      {turnNotice && myTurn && (
        <div className="turn-notice" role="status" aria-live="assertive">
          <strong>Твой ход</strong>
          <button type="button" onClick={() => setTurnNotice(false)}>Понятно</button>
        </div>
      )}

      {inGame && me && !viewingRival && (
        <TableTabs tab={mobileTab} onTab={setMobileTab} handCount={me.hand.length} />
      )}

      {lastRoundOpen && state.phase === "playing" && state.finalRound && (
        <div className="last-round-overlay" role="dialog" aria-modal="true" aria-labelledby="last-round-title">
          <div className="last-round-popup panel">
            <h2 id="last-round-title">Последний круг</h2>
            <p>
              {state.endTriggeredBy !== null
                ? `${state.players[state.endTriggeredBy]?.name ?? "Игрок"} остаётся без карт и получает жетон фейерверка.`
                : "Кто-то остаётся без карт и получает жетон фейерверка."}
              {" "}У каждого игрока остаётся один ход.
            </p>
            <button type="button" onClick={() => setLastRoundOpen(false)}>Понятно</button>
          </div>
        </div>
      )}

      {state.phase === "scoring" && me && (
        <ExpeditionScore
          state={state}
          player={me}
          error={error}
          onConfirm={(picks) => {
            void act({ type: "scoreExpeditions", picks });
          }}
        />
      )}

      {state.phase === "finished" && state.scores && scoreOpen && (
        <ScoreTable
          scores={state.scores}
          winnerSeats={state.winnerSeats}
          onClose={() => setScoreOpen(false)}
          onLeave={leaveGame}
        />
      )}
    </main>
  );
}
