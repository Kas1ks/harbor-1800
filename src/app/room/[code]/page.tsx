"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { CARD_BY_ID, GOODS, INDUSTRIES, INDUSTRY_BY_ID, OBJECTIVE_BY_ID, OLD_WORLD_BY_ID, NEW_WORLD_BY_ID, SHIPS, SHIPYARD_BY_ID, SHIP_BY_ID, SHIPYARDS } from "@/game/data";
import { GoodIcons, IconLegend, TierIcon, TokenIcon, TokenIcons } from "@/game/icons";
import type { CardDef, GameAction, GameState, PlayerState, Tier } from "@/game/types";
import { TIERS } from "@/game/types";

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const code = String(params.code ?? "").toUpperCase();
  const [state, setState] = useState<GameState | null>(null);
  const [seat, setSeat] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<string>("");
  const [cell, setCell] = useState("");
  const [joinName, setJoinName] = useState("Игрок");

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
    if (!res.ok) return setError(data.error ?? "Ход не принят");
    setState(data.state);
    setSeat(data.seat);
  }

  const me = state?.players.find((p) => p.seat === seat) ?? null;
  const myTurn = state?.phase === "playing" && state.current === seat;

  const market = useMemo(() => INDUSTRIES.filter((item) => (state?.supply.industries[item.id] ?? 0) > 0), [state]);

  function act(action: GameAction) {
    return send({ type: "action", action });
  }

  if (!state) return <main className="wrap"><p>Загрузка стола…</p>{error && <p>{error}</p>}</main>;

  return (
    <main className="wrap">
      <section className="hero">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div>
            <p className="muted">Комната {code}</p>
            <h1>Гавань 1800</h1>
          </div>
          <div className="muted">{state.phase === "lobby" ? "Ожидание" : state.phase === "finished" ? "Партия окончена" : `Ход: ${state.players[state.current]?.name}`}</div>
        </div>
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

      {state.phase !== "lobby" && me && (
        <div className="grid">
          <aside className="panel">
            <h2>Задания</h2>
            {state.objectives.map((id) => <p key={id}><b>{OBJECTIVE_BY_ID[id].name}.</b> {OBJECTIVE_BY_ID[id].text}</p>)}
            <h2>Журнал</h2>
            <div className="log">{state.log.slice().reverse().map((line, i) => <div key={i}>{line}</div>)}</div>
          </aside>
          <section className="panel">
            <PlayerBoard player={me} selectedCell={cell} onCell={setCell} />
            <div className="row">
              <span className="stat"><TokenIcon kind="gold" /> {me.gold}</span>
              <span className="stat"><TokenIcon kind="trade" /> на кораблях</span>
              <span className="stat"><TokenIcon kind="explore" /> на кораблях</span>
            </div>
            <div className="row">
              {TIERS.map((tier) => (
                <span className="stat" key={tier}><TierIcon tier={tier} /> {me.home[tier]} / {me.exhausted[tier]}</span>
              ))}
            </div>
            <h3>Рука</h3>
            <div className="cards">
              {me.hand.map((id) => {
                const card = CARD_BY_ID[id];
                if (!card) return <div className="card" key={id}>Скрытая карта</div>;
                return (
                  <button key={id} className={`card ${selected === id ? "selected" : ""}`} onClick={() => setSelected(id)}>
                    <b>{card.name}</b>
                    <div>{card.points} очк.</div>
                    <CardCost card={card} />
                    <div>{card.effectText}</div>
                  </button>
                );
              })}
            </div>
            <h3>Сыгранные карты</h3>
            <div className="cards">
              {me.played.map((card) => (
                <div className="card" key={card.uid}>
                  <b>{CARD_BY_ID[card.defId]?.name ?? "Бонус"}</b>
                  {CARD_BY_ID[card.defId] && <CardCost card={CARD_BY_ID[card.defId]} />}
                  <div>{card.activated ? "активирована" : "можно активировать"}</div>
                  {!card.activated && myTurn && <button onClick={() => {
                    const effect = CARD_BY_ID[card.defId]?.effect;
                    act({ type: "activate", cardUid: card.uid, choice: { newWorldGood: effect?.type === "newWorld" ? effect.goods[0] : undefined, tuck: [] } });
                  }}>Активировать</button>}
                </div>
              ))}
            </div>
            <h3>Острова</h3>
            <p>Старый Свет: {me.oldWorld.map((id) => OLD_WORLD_BY_ID[id]?.name).join(", ") || "нет"}</p>
            <p>Новый Свет: {me.newWorld.length === 0 ? "нет" : me.newWorld.map((id) => (
              <span className="stat" key={id}>{NEW_WORLD_BY_ID[id]?.name} <GoodIcons goods={NEW_WORLD_BY_ID[id]?.goods ?? []} /></span>
            ))}</p>
            <p>Экспедиции: {me.expeditions.length}</p>
            <div className="row">
              <button disabled={!myTurn || !selected} onClick={() => act({ type: "play", cardUid: selected, pay: {} })}>Разыграть карту</button>
              <button disabled={!myTurn || !selected} onClick={() => act({ type: "swap", cardUids: [selected] })}>Обменять карту</button>
              <button disabled={!myTurn} onClick={() => act({ type: "hire", tiers: ["farmer"], pay: {} })}><TierIcon tier="farmer" /> Нанять</button>
              <button disabled={!myTurn} onClick={() => act({ type: "hire", tiers: ["worker"], pay: {} })}><TierIcon tier="worker" /> Нанять</button>
              <button disabled={!myTurn} onClick={() => act({ type: "hire", tiers: ["artisan"], pay: {} })}><TierIcon tier="artisan" /> Нанять</button>
              <button disabled={!myTurn} onClick={() => act({ type: "hire", tiers: ["engineer"], pay: {} })}><TierIcon tier="engineer" /> Нанять</button>
              <button disabled={!myTurn} onClick={() => act({ type: "hire", tiers: ["investor"], pay: {} })}><TierIcon tier="investor" /> Нанять</button>
              <button disabled={!myTurn} onClick={() => act({ type: "upgrade", steps: [{ tier: "farmer", from: "home" }], pay: {} })}><TierIcon tier="farmer" /> → <TierIcon tier="worker" /></button>
              <button disabled={!myTurn} onClick={() => act({ type: "upgrade", steps: [{ tier: "worker", from: "home" }], pay: {} })}><TierIcon tier="worker" /> → <TierIcon tier="artisan" /></button>
              <button disabled={!myTurn} onClick={() => act({ type: "upgrade", steps: [{ tier: "artisan", from: "home" }], pay: {} })}><TierIcon tier="artisan" /> → <TierIcon tier="engineer" /></button>
              <button disabled={!myTurn} onClick={() => act({ type: "upgrade", steps: [{ tier: "engineer", from: "home" }], pay: {} })}><TierIcon tier="engineer" /> → <TierIcon tier="investor" /></button>
              <button disabled={!myTurn} onClick={() => act({ type: "oldWorld", pay: {} })}>Старый Свет</button>
              <button disabled={!myTurn} onClick={() => act({ type: "newWorld" })}>Новый Свет</button>
              <button disabled={!myTurn} onClick={() => act({ type: "expedition" })}>Экспедиция</button>
              <button disabled={!myTurn} onClick={() => act({ type: "festival" })}>Праздник</button>
            </div>
            <h3>Стройка</h3>
            <p>Сначала выберите клетку на острове, затем жетон.</p>
            <div className="row">
              {market.map((item) => (
                <button key={item.id} disabled={!myTurn || !cell} onClick={() => act({ type: "expandIndustry", industryId: item.id, cellId: cell, pay: {} })}>
                  <span className="stat">{item.name} {item.cost.length ? <GoodIcons goods={item.cost} /> : "бесплатно"}</span>
                </button>
              ))}
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              {SHIPYARDS.map((yard) => (
                <button key={yard.id} disabled={!myTurn || !cell} onClick={() => act({ type: "expandShipyard", shipyardId: yard.id, cellId: cell, pay: {} })}>
                  <span className="stat">{yard.name} {yard.cost.length ? <GoodIcons goods={yard.cost} /> : "бесплатно"}</span>
                </button>
              ))}
              {SHIPS.map((ship) => (
                <button key={ship.id} disabled={!myTurn || !cell} onClick={() => act({ type: "expandShips", ships: [{ shipId: ship.id, cellId: cell }], pay: {} })}>
                  <span className="stat">{ship.name} <GoodIcons goods={ship.cost} /></span>
                </button>
              ))}
            </div>
            <div className="row">
              {state.objectives.filter((id) => OBJECTIVE_BY_ID[id].effect && OBJECTIVE_BY_ID[id].kind.type !== "exploreAsTrade").map((id) => (
                <button key={id} disabled={!myTurn} onClick={() => act({ type: "objective", objectiveId: id, cardUid: selected || undefined })}>{OBJECTIVE_BY_ID[id].name}</button>
              ))}
            </div>
            <h3>Иконки</h3>
            <IconLegend goods={GOODS} />
            <h3>Соперники</h3>
            {state.players.filter((p) => p.seat !== seat).map((p) => (
              <p key={p.seat}>{p.name}: рука {p.hand.length}, сыграно {p.played.length}, золото {p.gold}, построек {p.tiles.length}</p>
            ))}
            {state.scores && (
              <div>
                <h3>Итог</h3>
                {state.scores.map((line) => <p key={line.seat}>{line.name}: {line.total}</p>)}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

function CardCost({ card }: { card: CardDef }) {
  const cubes = TIERS.flatMap((tier) => Array.from({ length: card.costCubes[tier] ?? 0 }, () => tier));
  return (
    <div className="icons">
      <GoodIcons goods={card.costGoods} />
      {cubes.map((tier, index) => <TierIcon key={`${tier}-${index}`} tier={tier as Tier} />)}
      <TokenIcons kind="trade" count={card.costTrade ?? 0} />
      <TokenIcons kind="explore" count={card.costExplore ?? 0} />
    </div>
  );
}

function PlayerBoard({ player, selectedCell, onCell }: { player: PlayerState; selectedCell: string; onCell: (id: string) => void }) {
  return (
    <div className="island">
      {player.cells.map((item) => {
        const tile = player.tiles.find((t) => t.uid === item.tileUid);
        const kindLabel = item.kind === "sea" ? "море" : item.kind === "coast" ? "берег" : "суша";
        const label = tile ? (INDUSTRY_BY_ID[tile.defId]?.name ?? SHIPYARD_BY_ID[tile.defId]?.name ?? SHIP_BY_ID[tile.defId]?.name ?? tile.defId) : kindLabel;
        return (
          <div key={item.id} className={`cell ${item.kind} ${selectedCell === item.id ? "selected" : ""}`}>
            <button onClick={() => onCell(item.id)}>{label}</button>
          </div>
        );
      })}
    </div>
  );
}
