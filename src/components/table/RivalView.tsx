"use client";

import { IslandBoard } from "@/components/table/IslandBoard";
import { ResidentCard } from "@/components/table/ResidentCard";
import { fleetStrength } from "@/components/table/RivalStrip";
import { CARD_BY_ID, NEW_WORLD_BY_ID, OLD_WORLD_BY_ID } from "@/game/data";
import { GoodIcons, TierIcon, TokenIcon } from "@/game/icons";
import type { PlayerState } from "@/game/types";
import { TIERS } from "@/game/types";

function shipTokenCount(player: PlayerState, kind: "trade" | "explore") {
  return player.tiles
    .filter((tile) => tile.kind === "ship" && tile.shipKind === kind)
    .reduce((sum, tile) => sum + (tile.tokens ?? 0), 0);
}

export function RivalView({
  player,
  theirTurn,
  onClose,
}: {
  player: PlayerState;
  theirTurn: boolean;
  onClose: () => void;
}) {
  return (
    <div className="rival-view" role="dialog" aria-modal="true" aria-label={`Остров ${player.name}`}>
      <div className="rival-view-head">
        <div>
          <h2>Остров: {player.name}</h2>
          {theirTurn && <span className="rival-turn">сейчас ходит</span>}
        </div>
        <button type="button" className="rival-back" onClick={onClose}>Вернуться к своему столу</button>
      </div>
      <div className="rival-view-body">
        <div className="rival-view-island">
          <IslandBoard player={player} readOnly />
        </div>
        <div className="rival-view-side">
          <div className="player-stock">
            <span className="stat"><TokenIcon kind="gold" /> {player.gold}</span>
            <span className="stat"><TokenIcon kind="trade" /> {shipTokenCount(player, "trade")}</span>
            <span className="stat"><TokenIcon kind="explore" /> {shipTokenCount(player, "explore")}</span>
            <span className="stat">флот {fleetStrength(player)}</span>
            {TIERS.map((tier) => (
              <span className="stat" key={tier}>
                <TierIcon tier={tier} /> {player.home[tier]} / {player.exhausted[tier]}
              </span>
            ))}
            <span className="stat">Экспедиции: {player.expeditions.length}</span>
          </div>
          <div className="world-plaques">
            <div>
              <h3>Старый Свет</h3>
              <div className="plaque-row">
                {player.oldWorld.length === 0 ? <span className="muted-ink">нет</span> : player.oldWorld.map((id) => (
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
                {player.newWorld.length === 0 ? <span className="muted-ink">нет</span> : player.newWorld.map((id) => (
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
            {player.played.length === 0 ? <span className="muted-ink">нет</span> : player.played.map((card) => {
              const def = CARD_BY_ID[card.defId];
              if (!def) return <div className="card" key={card.uid}>Бонус</div>;
              return (
                <ResidentCard
                  key={card.uid}
                  card={def}
                  footer={<div className="resident-card-state">{card.activated ? "бонус получен" : "бонус не получен"}</div>}
                />
              );
            })}
          </div>
          <h3>Рука</h3>
          <div className="rival-hand-backs" aria-label={`Скрытая рука: ${player.hand.length}`}>
            {player.hand.length === 0 ? <span className="muted-ink">пусто</span> : player.hand.map((_, index) => (
              <span className="card-back" key={index} />
            ))}
            <span className="muted-ink">{player.hand.length}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
