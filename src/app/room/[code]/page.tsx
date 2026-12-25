"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ActionBar } from "@/components/table/ActionBar";
import { PayDialog } from "@/components/table/PayDialog";
import { Hand } from "@/components/table/Hand";
import { ResidentCard } from "@/components/table/ResidentCard";
import { IslandBoard } from "@/components/table/IslandBoard";
import { Market } from "@/components/table/Market";
import { RivalStrip } from "@/components/table/RivalStrip";
import { RivalView } from "@/components/table/RivalView";
import { SupplyBoard } from "@/components/table/SupplyBoard";
import { TableTabs, type TableTab } from "@/components/table/TableTabs";
import { CARD_BY_ID, OBJECTIVE_BY_ID, OLD_WORLD_BY_ID, NEW_WORLD_BY_ID } from "@/game/data";
import { actionNeed, canTakeMainAction, needsWorkerPay } from "@/game/engine";
import { GoodIcons, TierIcon, TokenIcon } from "@/game/icons";
import type { GameAction, GameState, PlayerState } from "@/game/types";
import { TIERS } from "@/game/types";

function shipTokenCount(player: PlayerState, kind: "trade" | "explore") {
  const placed = new Set(player.cells.map((cell) => cell.tileUid).filter(Boolean));
  return player.tiles
    .filter((tile) => tile.kind === "ship" && tile.shipKind === kind && placed.has(tile.uid))
    .reduce((sum, tile) => sum + (tile.tokens ?? 0), 0);
}

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const code = String(params.code ?? "").toUpperCase();
  const [state, setState] = useState<GameState | null>(null);
  const [seat, setSeat] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [cell, setCell] = useState("");
  const [pendingShips, setPendingShips] = useState<{ shipId: string; cellId: string }[]>([]);
  const [joinName, setJoinName] = useState("Игрок");
  const [openObjective, setOpenObjective] = useState<string | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [supplyOpen, setSupplyOpen] = useState(false);
  const [rivalSeat, setRivalSeat] = useState<number | null>(null);
  const [mobileTab, setMobileTab] = useState<TableTab>("island");
  const [actionsOpen, setActionsOpen] = useState(false);
  const [pendingPay, setPendingPay] = useState<GameAction | null>(null);
  const [actionNonce, setActionNonce] = useState(0);

  function currentSeatKey() {
    if (typeof window === "undefined") return "";
    return localStorage.getItem(`seat-${code}`) ?? sessionStorage.getItem(`seat-${code}`) ?? "";
  }

  async function refresh() {
    const res = await fetch(`/api/rooms/${code}?seatKey=${encodeURIComponent(currentSeatKey())}`);
    const data = await res.json();
    if (!res.ok) return setError(data.error ?? "Нет комнаты");
    setState(data.state);
    setSeat(data.seat);
  }

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 1500);
    return () => clearInterval(timer);
    // refresh reads the latest seat key on every poll
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  async function send(body: object) {
    setError("");
    const res = await fetch(`/api/rooms/${code}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...body, seatKey: currentSeatKey() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Ход не принят");
      return false;
    }
    setPendingShips([]);
    setSelected([]);
    setActionsOpen(false);
    setPendingPay(null);
    setActionNonce((current) => current + 1);
    setState(data.state);
    setSeat(data.seat);
    return true;
  }

  const me = state?.players.find((p) => p.seat === seat) ?? null;
  const myTurn = state?.phase === "playing" && state.current === seat;
  const canMain = !!myTurn && !!state && canTakeMainAction(state);
  const selectedCell = me?.cells.find((item) => item.id === cell) ?? null;
  const inGame = !!state && state.phase !== "lobby" && !!me;
  const rival = rivalSeat === null ? null : state?.players.find((p) => p.seat === rivalSeat) ?? null;
  const viewingRival = !!rival && rival.seat !== seat;

  function act(action: GameAction) {
    return send({ type: "action", action });
  }

  function requestAct(action: GameAction) {
    if (state && needsWorkerPay(actionNeed(state, action))) {
      setActionsOpen(false);
      setPendingPay(action);
      return;
    }
    return act(action);
  }

  function toggleCard(id: string) {
    setSelected((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 3) return current;
      return [...current, id];
    });
  }

  const yards = me?.tiles.filter((tile) => tile.kind === "shipyard").length ?? 0;
  const selectedEmpty = !!selectedCell && !selectedCell.tileUid && !pendingShips.some((ship) => ship.cellId === selectedCell.id);

  if (!state) return <main className="wrap"><p>Загрузка стола…</p>{error && <p>{error}</p>}</main>;

  return (
    <main className={inGame ? `table-shell${viewingRival ? " viewing-rival" : ""}` : "wrap"}>
      <section className={inGame ? "table-top" : "hero"}>
        {inGame ? (
          <>
            <div className="table-top-line">
              <p className="muted">Комната {code}</p>
              <h1 className="table-title">Гавань 1800</h1>
              <div className="muted table-turn">{state.phase === "finished" ? "Партия окончена" : `Ход: ${state.players[state.current]?.name}`}</div>
            </div>
            <div className="objective-row">
              {state.objectives.map((id) => {
                const objective = OBJECTIVE_BY_ID[id];
                if (!objective) return null;
                const open = openObjective === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`objective-chip${open ? " open" : ""}`}
                    onClick={() => setOpenObjective(open ? null : id)}
                  >
                    <b>{objective.name}</b>
                    {open && <span>{objective.text}</span>}
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div>
              <p className="muted">Комната {code}</p>
              <h1>Гавань 1800</h1>
            </div>
            <div className="muted">{state.phase === "lobby" ? "Ожидание" : "Партия окончена"}</div>
          </div>
        )}
        {state.phase === "lobby" && (
          <div className="row">
            {state.seats.map((s) => <span key={s.seat}>{s.filled ? s.name : "свободно"}</span>)}
            {seat === state.hostSeat && <button onClick={() => send({ type: "start" })}>Начать, боты займут пустые места</button>}
          </div>
        )}
        {error && <p className="error">{error}</p>}
        {seat === null && (
          <div className="row">
            <input value={joinName} onChange={(e) => setJoinName(e.target.value)} aria-label="Имя" />
            <button onClick={async () => {
              const key = localStorage.getItem("harbor-seat") ?? sessionStorage.getItem("harbor-seat") ?? crypto.randomUUID();
              localStorage.setItem("harbor-seat", key);
              sessionStorage.setItem("harbor-seat", key);
              const res = await fetch(`/api/rooms/${code}`, {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ type: "join", name: joinName, seatKey: key }),
              });
              const data = await res.json();
              if (!res.ok) return setError(data.error ?? "Не удалось занять место");
              localStorage.setItem(`seat-${code}`, data.seatKey);
              sessionStorage.setItem(`seat-${code}`, data.seatKey);
              refresh();
            }}>Занять свободное место</button>
          </div>
        )}
      </section>

      {state.phase !== "lobby" && !me && <p className="panel" style={{ marginTop: 14 }}>Стол открыт, но ваше место не найдено. Займите свободное место или откройте комнату с того же браузера, где начинали партию.</p>}

      {inGame && me && (
        <div className={`table-desktop tab-${mobileTab}${myTurn ? " my-turn" : ""}${logOpen ? "" : " log-collapsed"}${supplyOpen ? "" : " supply-collapsed"}`}>
          <RivalStrip
            players={state.players.filter((p) => p.seat !== seat)}
            current={state.current}
            onOpen={setRivalSeat}
          />

          <div className="table-common">
            <section className="table-field panel">
              <Market
                supply={state.supply}
                selectedKind={selectedCell?.kind ?? null}
                selectedEmpty={selectedEmpty}
                canBuild={canMain && !!cell && !viewingRival}
                shipSlotsLeft={Math.max(0, yards - pendingShips.length)}
                onIndustry={(industryId) => requestAct({ type: "expandIndustry", industryId, cellId: cell, pay: {} })}
                onShipyard={(shipyardId) => requestAct({ type: "expandShipyard", shipyardId, cellId: cell, pay: {} })}
                onShip={(shipId) => {
                  if (!selectedEmpty || pendingShips.length >= yards) return;
                  setPendingShips((current) => [...current, { shipId, cellId: cell }]);
                  setCell("");
                  setActionsOpen(true);
                }}
              />
            </section>

            <section className="table-supply panel">
              <div className="supply-head">
                <h3>Общий запас</h3>
                <button
                  type="button"
                  className="supply-toggle"
                  aria-expanded={supplyOpen}
                  onClick={() => setSupplyOpen((open) => !open)}
                >
                  {supplyOpen ? "Свернуть" : "Открыть"}
                </button>
              </div>
              <div className="supply-fold">
                <SupplyBoard
                  supply={state.supply}
                  decks={state.decks}
                  oldWorldDeck={state.oldWorldDeck}
                  newWorldDeck={state.newWorldDeck}
                />
              </div>
            </section>
          </div>

          <section className="table-player panel">
            <div className="player-island">
              <h2>Свой остров</h2>
              <IslandBoard
                player={me}
                selectedCell={cell}
                selectedCells={pendingShips.map((ship) => ship.cellId)}
                onCell={setCell}
              />
              {selectedCell && (
                <p className="mobile-build-hint">Клетка выбрана. Откройте Рынок, чтобы поставить жетон.</p>
              )}
              {pendingShips.length > 0 && (
                <p className="mobile-build-hint">Кораблей в заказе: {pendingShips.length}. Подтвердите строительство в действиях.</p>
              )}
            </div>
            <div className="player-side">
              <div className="player-stock">
                <span className="stat"><TokenIcon kind="gold" /> {me.gold}</span>
                <span className="stat"><TokenIcon kind="trade" /> {shipTokenCount(me, "trade")}</span>
                <span className="stat"><TokenIcon kind="explore" /> {shipTokenCount(me, "explore")}</span>
                {TIERS.map((tier) => (
                  <span className="stat" key={tier}><TierIcon tier={tier} /> {me.home[tier]} / {me.exhausted[tier]}</span>
                ))}
                <span className="stat">Экспедиции: {me.expeditions.length}</span>
              </div>
              <div className="world-plaques">
                <div>
                  <h3>Старый Свет</h3>
                  <div className="plaque-row">
                    {me.oldWorld.length === 0 ? <span className="muted-ink">нет</span> : me.oldWorld.map((id) => (
                      <span className="world-plaque" key={id}>
                        <b>{OLD_WORLD_BY_ID[id]?.name}</b>
                        <span>{OLD_WORLD_BY_ID[id]?.bonusText}</span>
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <h3>Новый Свет</h3>
                  <div className="plaque-row">
                    {me.newWorld.length === 0 ? <span className="muted-ink">нет</span> : me.newWorld.map((id) => (
                      <span className="world-plaque" key={id}>
                        <b>{NEW_WORLD_BY_ID[id]?.name}</b>
                        <GoodIcons goods={NEW_WORLD_BY_ID[id]?.goods ?? []} />
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <h3>Сыгранные карты</h3>
              <div className="cards">
                {me.played.map((card) => {
                  const def = CARD_BY_ID[card.defId];
                  if (!def) return <div className="card" key={card.uid}>Бонус</div>;
                  return (
                    <ResidentCard
                      key={card.uid}
                      card={def}
                      footer={(
                        <>
                          <div className="resident-card-state">{card.activated ? "бонус получен" : "можно получить бонус"}</div>
                          {!card.activated && myTurn && <button onClick={() => {
                            const effect = def.effect;
                            act({ type: "activate", cardUid: card.uid, choice: { newWorldGood: effect?.type === "newWorld" ? effect.goods[0] : undefined, tuck: [] } });
                          }}>Активировать</button>}
                        </>
                      )}
                    />
                  );
                })}
              </div>
              {state.scores && (
                <div>
                  <h3>Итог</h3>
                  {state.scores.map((line) => <p key={line.seat}>{line.name}: {line.total}</p>)}
                </div>
              )}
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
            <div className="hand-toolbar">
              <Hand cards={me.hand} selected={selected} onSelect={toggleCard} />
              <ActionBar
                myTurn={!!myTurn}
                canMain={canMain}
                open={actionsOpen && !!myTurn && !viewingRival}
                player={me}
                selected={selected}
                objectives={state.objectives}
                pendingShips={pendingShips}
                resetKey={actionNonce}
                error={error}
                onOpen={() => setActionsOpen(true)}
                onClose={() => setActionsOpen(false)}
                onPlay={() => {
                  if (selected.length !== 1) return;
                  requestAct({ type: "play", cardUid: selected[0], pay: {} });
                }}
                onSwap={() => {
                  act({ type: "swap", cardUids: selected });
                  setSelected([]);
                }}
                onBuildShips={() => requestAct({ type: "expandShips", ships: pendingShips, pay: {} })}
                onClearShips={() => setPendingShips([])}
                onAct={requestAct}
              />
              {myTurn && !viewingRival && (
                <div className="turn-controls">
                  <button type="button" disabled={!state.canUndo} onClick={() => act({ type: "undo" })}>Отменить</button>
                  <button type="button" className="end-turn" disabled={!state.acted} onClick={() => act({ type: "endTurn" })}>Закончить ход</button>
                </div>
              )}
            </div>
          </section>

          {pendingPay && state && seat !== null && (
            <PayDialog
              state={state}
              seat={seat}
              action={pendingPay}
              error={error}
              onCancel={() => setPendingPay(null)}
              onConfirm={(pay) => {
                if (!("pay" in pendingPay) && pendingPay.type !== "objective") return;
                void act({ ...pendingPay, pay } as GameAction);
              }}
            />
          )}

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
                />
              </div>
            </div>
          )}
        </div>
      )}

      {inGame && me && !viewingRival && (
        <TableTabs tab={mobileTab} onTab={setMobileTab} />
      )}
    </main>
  );
}
