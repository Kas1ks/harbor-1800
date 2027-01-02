"use client";

import { FestivalFx } from "@/components/table/festivalFx";
import { IslandBoard } from "@/components/table/IslandBoard";
import { PlayerSide } from "@/components/table/PlayerSide";
import { hiddenHandDeck } from "@/game/data";
import type { DeckId, PlayerState } from "@/game/types";

const DECK_BACK_LABEL: Record<DeckId, string> = {
  basic: "Базовая карта",
  advanced: "Продвинутая карта",
  newWorld: "Карта Нового Света",
};

const DECK_BACK_SRC: Record<DeckId, string> = {
  basic: "/card-backs/basic.webp",
  advanced: "/card-backs/advanced.webp",
  newWorld: "/card-backs/new-world.webp",
};

export function RivalView({
  player,
  theirTurn,
  onClose,
  festivalTitle,
}: {
  player: PlayerState;
  theirTurn: boolean;
  /** Absent when the island is part of the page (spectators) rather than a popup. */
  onClose?: () => void;
  festivalTitle?: string;
}) {
  return (
    <div className={`rival-view${festivalTitle ? " festival-cheer" : ""}`} role={onClose ? "dialog" : undefined} aria-modal={onClose ? true : undefined} aria-label={`Остров ${player.name}`}>
      <div className="rival-view-head">
        <div>
          <h2>Остров: {player.name}</h2>
          {theirTurn && <span className="rival-turn">сейчас ходит</span>}
        </div>
        {onClose && <button type="button" className="rival-back" onClick={onClose}>Вернуться к своему столу</button>}
      </div>
      <div className="rival-view-body">
        <div className="rival-view-island panel">
          {festivalTitle && <FestivalFx title={festivalTitle} />}
          <IslandBoard player={player} readOnly />
        </div>
        <div className="rival-view-side panel">
          <PlayerSide player={player} placedTokensOnly={false} />
          <h3>Рука</h3>
          <div className="rival-hand-backs" aria-label={`Скрытая рука: ${player.hand.length}`}>
            {player.hand.length === 0 ? <span className="muted-ink">пусто</span> : player.hand.map((id, index) => {
              const deck = hiddenHandDeck(id) ?? "basic";
              const label = `${DECK_BACK_LABEL[deck]}, лицо скрыто`;
              return (
                <span
                  className="card-back"
                  key={`${id}-${index}`}
                  title={label}
                  aria-label={label}
                  style={{ backgroundImage: `url("${DECK_BACK_SRC[deck]}")` }}
                />
              );
            })}
            <span className="muted-ink">{player.hand.length}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
