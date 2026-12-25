import type { CSSProperties } from "react";
import { TierIcon, TokenIcon } from "@/game/icons";
import type { GameState } from "@/game/types";
import { TIER_LABEL, TIERS, type Tier } from "@/game/types";

const DECKS = [
  { id: "basic", label: "Базовые", full: 46 },
  { id: "advanced", label: "Продвинутые", full: 32 },
  { id: "newWorld", label: "Новый Свет", full: 24 },
  { id: "expedition", label: "Экспедиции", full: 22 },
] as const;

const CUBE_FULL: Record<Tier, number> = {
  farmer: 25,
  worker: 40,
  artisan: 25,
  engineer: 20,
  investor: 15,
};

function shownLayers(count: number, full: number, max: number) {
  if (count <= 0) return 0;
  return Math.max(1, Math.min(max, Math.ceil((count / full) * max)));
}

function lift(index: number): CSSProperties {
  return { ["--lift" as string]: String(index) };
}

export function SupplyBoard({
  supply,
  decks,
  oldWorldDeck,
  newWorldDeck,
}: {
  supply: GameState["supply"];
  decks: GameState["decks"];
  oldWorldDeck: string[];
  newWorldDeck: string[];
}) {
  return (
    <div className="supply-board">
      <h3>Общий запас</h3>

      <section className="supply-section" aria-label="Жители">
        <h4>Жители</h4>
        <div className="supply-residents">
          {TIERS.map((tier) => (
            <CubeStack key={tier} tier={tier} count={supply.cubes[tier]} />
          ))}
        </div>
      </section>

      <section className="supply-section" aria-label="Жетоны">
        <h4>Жетоны</h4>
        <div className="supply-tokens">
          <TokenPile kind="gold" count={supply.gold} full={86} />
          <TokenPile kind="trade" count={supply.trade} full={77} />
          <TokenPile kind="explore" count={supply.explore} full={53} />
        </div>
      </section>

      <section className="supply-section" aria-label="Колоды">
        <h4>Колоды</h4>
        <div className="supply-decks">
          {DECKS.map((deck) => (
            <CardDeck key={deck.id} id={deck.id} label={deck.label} count={decks[deck.id].length} full={deck.full} />
          ))}
        </div>
      </section>

      <section className="supply-section" aria-label="Острова">
        <h4>Острова</h4>
        <div className="supply-islands">
          <IslandStack world="old" label="Старый Свет" count={oldWorldDeck.length} full={12} />
          <IslandStack world="new" label="Новый Свет" count={newWorldDeck.length} full={8} />
        </div>
      </section>
    </div>
  );
}

function CubeStack({ tier, count }: { tier: Tier; count: number }) {
  const layers = shownLayers(count, CUBE_FULL[tier], 6);
  const label = TIER_LABEL[tier];
  return (
    <div className={`supply-stack cube-stack${count <= 0 ? " empty" : ""}`} title={`${label}: ${count}`}>
      <div className="cube-pile" style={{ height: 20 + Math.max(0, layers - 1) * 5 }} aria-hidden="true">
        {layers === 0 ? <span className={`cube-piece cube-${tier} ghost`} /> : null}
        {Array.from({ length: layers }, (_, index) => (
          <span key={index} className="cube-icon" style={lift(index)}>
            <TierIcon tier={tier} />
          </span>
        ))}
      </div>
      <span className="supply-stack-meta"><b>{count}</b></span>
      <span className="supply-stack-name">{label}</span>
    </div>
  );
}

function TokenPile({ kind, count, full }: { kind: "gold" | "trade" | "explore"; count: number; full: number }) {
  const layers = shownLayers(count, full, 7);
  const label = kind === "trade" ? "Торговля" : kind === "explore" ? "Исследование" : "Золото";
  return (
    <div className={`supply-stack token-stack${count <= 0 ? " empty" : ""}`} title={`${label}: ${count}`}>
      <div className="token-pile" style={{ height: 20 + Math.max(0, layers - 1) * 4 }} aria-hidden="true">
        {layers === 0 ? <span className={`token-chip token-${kind} ghost`} /> : null}
        {Array.from({ length: layers }, (_, index) => (
          <span key={index} className="token-icon" style={lift(index)}>
            <TokenIcon kind={kind} />
          </span>
        ))}
      </div>
      <span className="supply-stack-meta"><b>{count}</b></span>
      <span className="supply-stack-name">{label}</span>
    </div>
  );
}

function CardDeck({ id, label, count, full }: { id: string; label: string; count: number; full: number }) {
  const layers = shownLayers(count, full, 5);
  return (
    <div className={`supply-stack deck-stack${count <= 0 ? " empty" : ""}`} title={`${label}: ${count}`}>
      <div className="deck-pile" style={{ height: 34 + Math.max(0, layers - 1) * 3 }} aria-hidden="true">
        {layers === 0 ? <span className={`deck-card deck-${id} ghost`} /> : null}
        {Array.from({ length: layers }, (_, index) => (
          <span key={index} className={`deck-card deck-${id}`} style={lift(index)} />
        ))}
      </div>
      <span className="supply-stack-meta"><b>{count}</b></span>
      <span className="supply-stack-name">{label}</span>
    </div>
  );
}

function IslandStack({ world, label, count, full }: { world: "old" | "new"; label: string; count: number; full: number }) {
  const layers = shownLayers(count, full, 5);
  return (
    <div className={`supply-stack island-stack${count <= 0 ? " empty" : ""}`} title={`Острова ${label}: ${count}`}>
      <div className="island-pile" style={{ height: 22 + Math.max(0, layers - 1) * 4 }} aria-hidden="true">
        {layers === 0 ? <span className={`island-tile island-${world} ghost`} /> : null}
        {Array.from({ length: layers }, (_, index) => (
          <span key={index} className={`island-tile island-${world}`} style={lift(index)} />
        ))}
      </div>
      <span className="supply-stack-meta"><b>{count}</b></span>
      <span className="supply-stack-name">{label}</span>
    </div>
  );
}
