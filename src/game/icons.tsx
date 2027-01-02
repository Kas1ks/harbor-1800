import type { ReactNode } from "react";
import { GOOD_NAME } from "./data";
import { TIER_LABEL, type CardEffect, type DeckId, type Tier } from "./types";

const RESIDENT_PORTRAIT: Record<DeckId, string> = {
  basic: "/portraits/basic.webp",
  advanced: "/portraits/advanced.webp",
  newWorld: "/portraits/new-world.webp",
};

function Frame({ bg, label, children }: { bg: string; label: string; children: ReactNode }) {
  return (
    <svg className="icon good-icon" viewBox="0 0 32 32" role="img" aria-label={label}>
      <title>{label}</title>
      <rect x="1" y="1" width="30" height="30" rx="7" fill={bg} stroke="#2a241c" strokeWidth="1.2" />
      {children}
    </svg>
  );
}

function RasterIcon({
  src,
  label,
  className,
}: {
  src: string;
  label: string;
  className: string;
}) {
  // eslint-disable-next-line @next/next/no-img-element -- small local icons need no optimizer
  return <img className={className} src={src} alt={label} title={label} draggable={false} />;
}

const GOOD_ICON_SRC = new Set([
  "timber", "grain", "potatoes", "pigs", "wool", "coal", "bricks", "beer", "bread", "brass",
  "windows", "champagne", "goods", "steel", "sails", "schnapps", "glass", "glasses", "watches",
  "sewing", "cottonCloth", "coffee", "sausage", "soap", "furCoat", "dynamite", "weapons", "rum",
  "cigars", "chocolate", "canned", "workClothes", "pennyFarthing", "bulbs", "gramophone",
  "advancedWeapons", "cotton", "coffeeBeans", "cocoa", "rubber", "tobacco", "sugarcane",
  "motor", "carriage",
]);

export const TIER_COLOR: Record<Tier, string> = {
  farmer: "#3f9a45",
  worker: "#2f6fbf",
  artisan: "#c4453a",
  engineer: "#7a4aa8",
  investor: "#2aa8a0",
};

export const TIER_TILE: Record<Tier, string> = {
  farmer: "#3d8f3a",
  worker: "#2b6cb0",
  artisan: "#c0392b",
  engineer: "#6d3d9a",
  investor: "#1f9a92",
};

export function GoodIcon({ id }: { id: string }) {
  const label = GOOD_NAME[id] ?? id;
  if (GOOD_ICON_SRC.has(id)) {
    return <RasterIcon className="icon good-icon" src={`/icons/goods/${id}.png`} label={label} />;
  }
  return (
    <Frame bg="#ddd" label={label}>
      <text x="16" y="20" textAnchor="middle" fontSize="10" fill="#2a241c">?</text>
    </Frame>
  );
}

export function GoodIcons({ goods }: { goods: string[] }) {
  if (goods.length === 0) return null;
  return (
    <span className="icons">
      {goods.map((good, index) => <GoodIcon key={`${good}-${index}`} id={good} />)}
    </span>
  );
}

export function TierIcon({ tier }: { tier: Tier }) {
  return <RasterIcon className="icon cube" src={`/icons/citizen/${tier}.png`} label={TIER_LABEL[tier]} />;
}

const TOKEN_LABEL: Record<"trade" | "explore" | "expedition" | "gold", string> = {
  trade: "Торговля",
  explore: "Исследование",
  expedition: "Жетон экспедиции",
  gold: "Золото",
};

export function TokenIcon({ kind }: { kind: "trade" | "explore" | "expedition" | "gold" }) {
  return <RasterIcon className="icon token" src={`/icons/tokens/${kind}.png`} label={TOKEN_LABEL[kind]} />;
}

export function TokenIcons({ kind, count }: { kind: "trade" | "explore" | "expedition" | "gold"; count: number }) {
  if (count <= 0) return null;
  return (
    <span className="icons">
      {Array.from({ length: count }, (_, index) => <TokenIcon key={`${kind}-${index}`} kind={kind} />)}
    </span>
  );
}

export function ShipIcon({ id }: { id: string }) {
  const trade = id.startsWith("trade");
  const label = trade ? "Торговый корабль" : "Исследовательский корабль";
  return <RasterIcon className="icon market-ship-icon cell-mark" src={`/icons/ships/${id}.png`} label={label} />;
}

export function YardIcon({ id }: { id: string }) {
  return <RasterIcon className="icon market-yard-icon cell-mark" src={`/icons/ships/${id}.png`} label="Верфь" />;
}

export function ResidentPlaceholder({
  name,
  deck = "basic",
}: {
  name: string;
  deck?: DeckId;
}) {
  return (
    <RasterIcon
      className="resident-portrait"
      src={RESIDENT_PORTRAIT[deck]}
      label={name}
    />
  );
}

export function InfluenceIcon() {
  return (
    <svg className="icon influence" viewBox="0 0 32 32" role="img" aria-label="Очки влияния">
      <title>Очки влияния</title>
      <circle cx="16" cy="16" r="12" fill="#e0b43a" stroke="#9a7420" strokeWidth="1.6" />
      <circle cx="16" cy="16" r="7.5" fill="none" stroke="#9a7420" strokeWidth="1.4" />
      <circle cx="16" cy="16" r="3" fill="#9a7420" />
    </svg>
  );
}

function repeatIcons(count: number, render: (index: number) => ReactNode) {
  return Array.from({ length: Math.max(0, count) }, (_, index) => render(index));
}

function ExpeditionCardIcon() {
  return <RasterIcon className="icon" src="/icons/tokens/expedition.png" label="Карта экспедиции" />;
}

export function HandCardIcon() {
  return <RasterIcon className="icon" src="/icons/tokens/discard.png" label="Сброс карты" />;
}

function UpgradeIcon() {
  return <RasterIcon className="icon" src="/icons/tokens/upgrade.png" label="Улучшение" />;
}

export function ExtraActionIcon() {
  return <RasterIcon className="icon" src="/icons/tokens/extraAction.png" label="Дополнительное действие" />;
}

export function BonusMark({ effect }: { effect: CardEffect }) {
  return (
    <span className="bonus-mark" title={effectLabel(effect)}>
      {bonusGlyph(effect)}
    </span>
  );
}

function effectLabel(effect: CardEffect): string {
  switch (effect.type) {
    case "cubes":
      return "Получить жителей";
    case "tokens":
      return "Жетоны торговли или исследования";
    case "gold":
      return `Получить ${effect.amount} золота`;
    case "goldTrade":
      return `Получить ${effect.gold} золота и ${effect.trade} жетонов торговли`;
    case "expedition":
      return `Взять ${effect.count} карты экспедиции`;
    case "newWorld":
      return "Ресурс Нового Света";
    case "upgrade":
      return `До ${effect.count} улучшений: ${effect.tiers.map((tier) => TIER_LABEL[tier]).join(", ")}`;
    case "extraAction":
      return "Дополнительное действие";
    case "tuck":
      return "Убрать карты с руки";
  }
}

function bonusGlyph(effect: CardEffect) {
  switch (effect.type) {
    case "cubes":
      return (["farmer", "worker", "artisan", "engineer", "investor"] as Tier[]).flatMap((tier) =>
        repeatIcons(effect.cubes[tier] ?? 0, (index) => <TierIcon key={`${tier}-${index}`} tier={tier} />),
      );
    case "tokens":
      return (
        <>
          {repeatIcons(effect.trade ?? 0, (index) => <TokenIcon key={`trade-${index}`} kind="trade" />)}
          {repeatIcons(effect.explore ?? 0, (index) => <TokenIcon key={`explore-${index}`} kind="explore" />)}
        </>
      );
    case "gold":
      return repeatIcons(effect.amount, (index) => <TokenIcon key={`gold-${index}`} kind="gold" />);
    case "goldTrade":
      return (
        <>
          {repeatIcons(effect.gold, (index) => <TokenIcon key={`gold-${index}`} kind="gold" />)}
          {repeatIcons(effect.trade, (index) => <TokenIcon key={`trade-${index}`} kind="trade" />)}
        </>
      );
    case "expedition":
      return repeatIcons(effect.count, (index) => <ExpeditionCardIcon key={`expedition-${index}`} />);
    case "newWorld":
      return (
        <span className="bonus-new-world">
          {effect.goods.map((id) => <GoodIcon key={id} id={id} />)}
        </span>
      );
    case "upgrade":
      return (
        <>
          {effect.tiers.map((tier) => <TierIcon key={tier} tier={tier} />)}
          {repeatIcons(effect.count, (index) => <UpgradeIcon key={`upgrade-${index}`} />)}
        </>
      );
    case "extraAction":
      return <ExtraActionIcon />;
    case "tuck":
      return repeatIcons(effect.count, (index) => <HandCardIcon key={`tuck-${index}`} />);
  }
}

export function IconLegend({ goods }: { goods: { id: string; name: string }[] }) {
  return (
    <div className="legend">
      <div className="icons">
        {(["farmer", "worker", "artisan", "engineer", "investor"] as Tier[]).map((tier) => (
          <span className="legend-item" key={tier}><TierIcon tier={tier} /><span>{TIER_LABEL[tier]}</span></span>
        ))}
        <span className="legend-item"><TokenIcon kind="trade" /><span>Торговля</span></span>
        <span className="legend-item"><TokenIcon kind="explore" /><span>Исследование</span></span>
        <span className="legend-item"><TokenIcon kind="expedition" /><span>Жетон экспедиции</span></span>
        <span className="legend-item"><TokenIcon kind="gold" /><span>Золото</span></span>
        <span className="legend-item"><ExtraActionIcon /><span>Доп. действие</span></span>
        <span className="legend-item"><HandCardIcon /><span>Сброс карты</span></span>
      </div>
      <div className="icons">
        {goods.map((good) => (
          <span className="legend-item" key={good.id}><GoodIcon id={good.id} /><span>{good.name}</span></span>
        ))}
      </div>
    </div>
  );
}
