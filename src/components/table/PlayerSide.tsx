"use client";

import { useEffect, useRef, useState } from "react";
import { ExpeditionCard } from "@/components/table/ExpeditionCard";
import { ResidentsHint } from "@/components/table/ResidentsHint";
import { islandGoods, ResidentCard } from "@/components/table/ResidentCard";
import { NEXT_TIER, canAddUpgradeStep, workplaceCount } from "@/game/upgrade";
import { CARD_BY_ID, EXPEDITION_BY_ID, GOOD_NAME, NEW_WORLD_BY_ID } from "@/game/data";
import { expeditionFillNeed, leftoverCardTokens } from "@/game/engine";
import { GoodIcon, GoodIcons, TierIcon, TokenIcon, TokenIcons } from "@/game/icons";
import { playNewWorldSfx, unlockSfx } from "@/lib/sfx";
import type { CardEffect, DeckId, PlayerState, PlayedCard, Tier } from "@/game/types";
import { TIER_LABEL, TIERS } from "@/game/types";

const PLAYED_DECKS: { id: DeckId; label: string }[] = [
  { id: "basic", label: "Базовые" },
  { id: "advanced", label: "Продвинутые" },
  { id: "newWorld", label: "Новый Свет" },
];

const OPEN_SUPPLY: Record<Tier, number> = { farmer: 1, worker: 1, artisan: 1, engineer: 1, investor: 1 };
const NEW_WORLD_OPEN_MS = 820;

function useJustOpenedNewWorld(player: PlayerState) {
  const seen = useRef<{ seat: number; ids: string[] } | null>(null);
  const timers = useRef<number[]>([]);
  const [opening, setOpening] = useState<Record<string, number>>({});
  const key = `${player.seat}|${player.newWorld.join(",")}`;

  useEffect(() => {
    unlockSfx();
  }, []);

  useEffect(() => {
    const ids = player.newWorld;
    if (!seen.current || seen.current.seat !== player.seat) {
      seen.current = { seat: player.seat, ids };
      setOpening({});
      return;
    }
    const added = ids.filter((id) => !seen.current!.ids.includes(id));
    seen.current = { seat: player.seat, ids };
    if (added.length === 0) return;
    playNewWorldSfx();
    const stamp = Date.now();
    setOpening((prev) => {
      const next = { ...prev };
      for (const id of added) next[id] = stamp;
      return next;
    });
    const timer = window.setTimeout(() => {
      setOpening((prev) => {
        const next = { ...prev };
        for (const id of added) {
          if (next[id] === stamp) delete next[id];
        }
        return next;
      });
    }, NEW_WORLD_OPEN_MS);
    timers.current.push(timer);
    // New World island ids are the only change that should start an opening effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => () => {
    for (const timer of timers.current) window.clearTimeout(timer);
  }, []);

  return opening;
}

export function shipTokenCount(player: PlayerState, kind: "trade" | "explore", placedOnly: boolean) {
  const placed = placedOnly ? new Set(player.cells.map((cell) => cell.tileUid).filter(Boolean)) : null;
  const ships = player.tiles
    .filter((tile) => tile.kind === "ship" && tile.shipKind === kind && (!placed || placed.has(tile.uid)))
    .reduce((sum, tile) => sum + (tile.tokens ?? 0), 0);
  const cards = player.played.reduce((sum, card) => sum + (kind === "trade" ? card.tradeTokens : card.exploreTokens), 0);
  const bonus = kind === "trade" ? player.bonusTrade : player.bonusExplore;
  return ships + cards + bonus;
}

function cardGoods(card: PlayedCard) {
  return card.goods ?? [];
}

export function PlayerSide({
  player,
  placedTokensOnly = true,
  canActivate = false,
  onActivate,
  onRecallExhausted,
  exhaustedPicked,
  supplyCubes,
  className,
}: {
  player: PlayerState;
  placedTokensOnly?: boolean;
  canActivate?: boolean;
  onActivate?: (cardUid: string, choice?: { newWorldGood?: string; upgrade?: { tier: Tier }[] }) => void;
  onRecallExhausted?: (tier: Tier) => void;
  exhaustedPicked?: Partial<Record<Tier, number>>;
  supplyCubes?: Record<Tier, number>;
  className?: string;
}) {
  const trade = shipTokenCount(player, "trade", placedTokensOnly);
  const explore = shipTokenCount(player, "explore", placedTokensOnly);
  const [upgradeCard, setUpgradeCard] = useState<{ uid: string; name: string; effect: Extract<CardEffect, { type: "upgrade" }> } | null>(null);
  const [upgradeSteps, setUpgradeSteps] = useState<Tier[]>([]);
  const [newWorldCard, setNewWorldCard] = useState<{ uid: string; name: string; goods: string[] } | null>(null);
  const [expeditionsOpen, setExpeditionsOpen] = useState(false);
  const [residentsHint, setResidentsHint] = useState(false);
  const workersRef = useRef<HTMLDivElement>(null);
  const availableGoods = islandGoods(player);
  const waitingCards = player.played.filter((card) => !card.activated);
  const holdingCards = player.played.filter((card) => card.activated && leftoverCardTokens(card));
  const spentCards = player.played.filter((card) => card.activated && !leftoverCardTokens(card));
  const canViewExpeditions = player.expeditions.every((id) => !!EXPEDITION_BY_ID[id]);
  const fillNeed = canViewExpeditions ? expeditionFillNeed(player.expeditions) : null;
  const justOpenedNewWorld = useJustOpenedNewWorld(player);

  function closeUpgrade() {
    setUpgradeCard(null);
    setUpgradeSteps([]);
  }

  useEffect(() => {
    if (!expeditionsOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setExpeditionsOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expeditionsOpen]);

  return (
    <div className={className ? `player-side ${className}` : "player-side"}>
      <div className="player-stock">
        <div className="stock-row" title="Золото" aria-label={`Золото: ${player.gold}`}>
          <TokenIcon kind="gold" />
          <b>{player.gold}</b>
        </div>
        <div className="stock-row" title="Торговля" aria-label={`Торговля: ${trade}`}>
          <TokenIcon kind="trade" />
          <b>{trade}</b>
        </div>
        <div className="stock-row" title="Исследование" aria-label={`Исследование: ${explore}`}>
          <TokenIcon kind="explore" />
          <b>{explore}</b>
        </div>
        {canViewExpeditions ? (
          <button
            type="button"
            className="stock-row stock-row-open"
            onClick={() => setExpeditionsOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={expeditionsOpen}
            aria-label={`Экспедиции: ${player.expeditions.length}`}
            title="Посмотреть карты экспедиций"
          >
            <TokenIcon kind="expedition" />
            <b>{player.expeditions.length}</b>
          </button>
        ) : (
          <div className="stock-row" title="Экспедиции" aria-label={`Экспедиции: ${player.expeditions.length}`}>
            <TokenIcon kind="expedition" />
            <b>{player.expeditions.length}</b>
          </div>
        )}
        {player.fireworks && (
          <div className="stock-row fireworks-row" title="Фейерверк" aria-label="Фейерверк: 7">
            <span className="fireworks-token" aria-hidden="true" />
            <b>7</b>
          </div>
        )}
      </div>
      <div className="player-workers" ref={workersRef}>
        {TIERS.map((tier) => (
          <div className="worker-row" key={tier}>
            <button
              type="button"
              className="worker-row-open"
              onClick={() => setResidentsHint((open) => !open)}
              aria-haspopup="dialog"
              aria-expanded={residentsHint}
              aria-label={`${TIER_LABEL[tier]}: подсказка по найму и улучшению`}
              title="Подсказка: найм и улучшение"
            >
              <TierIcon tier={tier} />
              <span>{TIER_LABEL[tier]}</span>
              <b>{player.home[tier]} дома</b>
              <b>{workplaceCount(player, tier)} работа</b>
              {!onRecallExhausted && <em>{player.exhausted[tier]} расход</em>}
            </button>
            {onRecallExhausted && (
              <button
                type="button"
                className="worker-recall"
                disabled={player.exhausted[tier] <= 0 && (exhaustedPicked?.[tier] ?? 0) <= 0}
                title={(exhaustedPicked?.[tier] ?? 0) > 0 && player.exhausted[tier] <= 0
                  ? `Вернуть ${TIER_LABEL[tier]} в расход`
                  : `Отозвать ${TIER_LABEL[tier]} из расхода`}
                onClick={() => onRecallExhausted(tier)}
              >
                {player.exhausted[tier]} расход
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="world-plaques">
        <div>
          <h3>Новый Свет</h3>
          <div className="plaque-row">
            {player.newWorld.length === 0 ? <span className="muted-ink">нет</span> : player.newWorld.map((id) => (
              <span
                className={`world-plaque new-world-plaque${justOpenedNewWorld[id] ? " opening" : ""}`}
                key={justOpenedNewWorld[id] ? `${id}-${justOpenedNewWorld[id]}` : id}
              >
                <b>{NEW_WORLD_BY_ID[id]?.name}</b>
                <GoodIcons goods={NEW_WORLD_BY_ID[id]?.goods ?? []} />
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="played-cards" data-played-block>
        <div className="played-cards-head">
          <h3>Сыгранные карты</h3>
          {player.played.length === 0 ? (
            <span className="muted-ink">нет</span>
          ) : spentCards.length > 0 ? (
            <PlayedDecks cards={spentCards} />
          ) : null}
        </div>
        {(waitingCards.length > 0 || holdingCards.length > 0) && (
          <div className="cards">
            {waitingCards.map((card) => {
              const def = CARD_BY_ID[card.defId];
              if (!def) return <div className="card" key={card.uid} data-played-uid={card.uid} data-played-def={card.defId}>Бонус</div>;
              return (
                <ResidentCard
                  key={card.uid}
                  card={def}
                  motionUid={card.uid}
                  selected={canActivate}
                  availableGoods={availableGoods}
                  footer={(
                    <>
                      <div className="resident-card-state">{onActivate ? "можно получить бонус" : "бонус не получен"}</div>
                      {canActivate && onActivate && (
                        <button
                          type="button"
                          className="resident-activate"
                          onClick={() => {
                            const effect = def.effect;
                            if (effect.type === "upgrade") {
                              setUpgradeSteps([]);
                              setUpgradeCard({ uid: card.uid, name: def.name, effect });
                              return;
                            }
                            if (effect.type === "newWorld") {
                              setNewWorldCard({ uid: card.uid, name: def.name, goods: effect.goods });
                              return;
                            }
                            onActivate(card.uid);
                          }}
                        >
                          Активировать
                        </button>
                      )}
                    </>
                  )}
                />
              );
            })}
            {holdingCards.map((card) => {
              const def = CARD_BY_ID[card.defId];
              if (!def) return <div className="card" key={card.uid} data-played-uid={card.uid} data-played-def={card.defId}>Бонус</div>;
              return (
                <ResidentCard
                  key={card.uid}
                  card={def}
                  motionUid={card.uid}
                  holding
                  availableGoods={availableGoods}
                  footer={(
                    <>
                      <div className="resident-card-tokens">
                        <TokenIcons kind="trade" count={card.tradeTokens} />
                        <TokenIcons kind="explore" count={card.exploreTokens} />
                        <GoodIcons goods={cardGoods(card)} />
                      </div>
                      <div className="resident-card-state">можно потратить до фестиваля</div>
                    </>
                  )}
                />
              );
            })}
          </div>
        )}
      </div>
      {residentsHint && (
        <ResidentsHint anchor={workersRef.current} onClose={() => setResidentsHint(false)} />
      )}
      {expeditionsOpen && canViewExpeditions && (
        <div className="action-overlay" onClick={() => setExpeditionsOpen(false)}>
          <div className="action-popup expedition-popup panel" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="expedition-view-title">
            <div className="action-popup-head">
              <h3 id="expedition-view-title">Карты экспедиций</h3>
              <button type="button" className="action-close" onClick={() => setExpeditionsOpen(false)}>Закрыть</button>
            </div>
            <p className="action-hint">В конце партии вы сами выбираете, какие половины карт активировать. Нужен житель нужного уровня, и каждый житель засчитывается один раз.</p>
            {fillNeed && player.expeditions.length > 0 && (
              <p className="expedition-fill-need">
                <span>Для полного заполнения нужно:</span>
                {TIERS.filter((tier) => fillNeed[tier] > 0).map((tier) => (
                  <span className="expedition-fill-item" key={tier}>
                    <TierIcon tier={tier} />
                    <span>{TIER_LABEL[tier]}</span>
                    <b>{fillNeed[tier]}</b>
                  </span>
                ))}
              </p>
            )}
            {player.expeditions.length === 0 ? (
              <p className="muted-ink">Карт экспедиций пока нет.</p>
            ) : (
              <div className="expedition-cards">
                {player.expeditions.map((id, index) => (
                  <ExpeditionCard key={`${id}-${index}`} id={id} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {newWorldCard && onActivate && (
        <div className="action-overlay" onClick={() => setNewWorldCard(null)}>
          <div className="action-popup panel" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="new-world-activate-title">
            <div className="action-popup-head">
              <h3 id="new-world-activate-title">Товар: {newWorldCard.name}</h3>
              <button type="button" className="action-close" onClick={() => setNewWorldCard(null)}>Закрыть</button>
            </div>
            <p className="action-hint">Выберите жетон товара. Он останется на карте, пока вы его не потратите. Неиспользованный жетон сгорит на фестивале.</p>
            <div className="new-world-pick">
              {newWorldCard.goods.map((good) => (
                <button
                  key={good}
                  type="button"
                  onClick={() => {
                    onActivate(newWorldCard.uid, { newWorldGood: good });
                    setNewWorldCard(null);
                  }}
                >
                  <GoodIcon id={good} />
                  {GOOD_NAME[good] ?? good}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {upgradeCard && onActivate && (
        <div className="action-overlay" onClick={closeUpgrade}>
          <div className="action-popup panel" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="upgrade-activate-title">
            <div className="action-popup-head">
              <h3 id="upgrade-activate-title">Улучшение: {upgradeCard.name}</h3>
              <button type="button" className="action-close" onClick={closeUpgrade}>Закрыть</button>
            </div>
            <p className="action-hint">
              До {upgradeCard.effect.count} бесплатных улучшений: {upgradeCard.effect.tiers.map((tier) => TIER_LABEL[tier]).join(", ")}. Сначала выберите шаги. Незанятые жители улучшатся сами; если таких нет, нужно указать жителей на рабочих местах. Выбрано {upgradeSteps.length}/{upgradeCard.effect.count}.
            </p>
            <div className="row">
              {upgradeCard.effect.tiers.map((tier) => {
                const next = NEXT_TIER[tier];
                if (!next) return null;
                return (
                  <button
                    key={tier}
                    type="button"
                    disabled={upgradeSteps.length >= upgradeCard.effect.count || !canAddUpgradeStep(player, upgradeSteps, tier, supplyCubes ?? OPEN_SUPPLY)}
                    onClick={() => setUpgradeSteps((current) => [...current, tier])}
                  >
                    <TierIcon tier={tier} /> → <TierIcon tier={next} />
                  </button>
                );
              })}
            </div>
            {upgradeCard.effect.tiers.every((tier) => !canAddUpgradeStep(player, [], tier, supplyCubes ?? OPEN_SUPPLY)) && upgradeSteps.length === 0 && (
              <p className="action-hint">Нет подходящих жителей для улучшения.</p>
            )}
            {upgradeSteps.length > 0 && (
              <p className="action-hint">
                Шаги: {upgradeSteps.map((tier) => `${TIER_LABEL[tier]} → ${TIER_LABEL[NEXT_TIER[tier]!]}`).join(", ")}
              </p>
            )}
            <div className="row">
              <button type="button" disabled={upgradeSteps.length === 0} onClick={() => setUpgradeSteps([])}>Сброс</button>
              <button
                type="button"
                onClick={() => {
                  onActivate(upgradeCard.uid, { upgrade: upgradeSteps.map((tier) => ({ tier })) });
                  closeUpgrade();
                }}
              >
                Активировать
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PlayedDecks({ cards }: { cards: PlayedCard[] }) {
  const counts: Record<DeckId, number> = { basic: 0, advanced: 0, newWorld: 0 };
  for (const card of cards) {
    const deck = CARD_BY_ID[card.defId]?.deck;
    if (deck) counts[deck] += 1;
  }
  const decks = PLAYED_DECKS.filter((deck) => counts[deck.id] > 0);
  return (
    <div className="played-decks" aria-label={`Сыгранные карты по колодам: ${decks.map((deck) => `${deck.label} ${counts[deck.id]}`).join(", ")}`}>
      {decks.map((deck) => (
        <span className="played-deck" key={deck.id} title={`${deck.label}: ${counts[deck.id]}`}>
          <span className={`deck-card deck-${deck.id}`} aria-hidden="true" />
          <b>{counts[deck.id]}</b>
        </span>
      ))}
    </div>
  );
}
