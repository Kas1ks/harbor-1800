import type { ReactNode } from "react";
import { GOOD_NAME } from "./data";
import { TIER_LABEL, type CardEffect, type Tier } from "./types";

function Frame({ bg, label, children }: { bg: string; label: string; children: ReactNode }) {
  return (
    <svg className="icon good-icon" viewBox="0 0 32 32" role="img" aria-label={label}>
      <title>{label}</title>
      <rect x="1" y="1" width="30" height="30" rx="7" fill={bg} stroke="#2a241c" strokeWidth="1.2" />
      {children}
    </svg>
  );
}

const GOOD_ICON: Record<string, ReactNode> = {
  timber: (
    <Frame bg="#c4a574" label="Древесина">
      <rect x="6" y="8" width="20" height="4" rx="1" fill="#8a5a2b" />
      <rect x="6" y="14" width="20" height="4" rx="1" fill="#a56b34" />
      <rect x="6" y="20" width="20" height="4" rx="1" fill="#8a5a2b" />
    </Frame>
  ),
  grain: (
    <Frame bg="#e6d39a" label="Зерно">
      <path d="M16 6v20" stroke="#8a6a2a" strokeWidth="1.6" />
      <path d="M16 10c-5 1-6 4-6 4s3 1 6-1M16 14c5 1 6 4 6 4s-3 1-6-1M16 18c-5 1-6 4-6 4s3 1 6-1" fill="#d4a017" />
    </Frame>
  ),
  potatoes: (
    <Frame bg="#d7c08a" label="Картофель">
      <ellipse cx="12" cy="17" rx="6" ry="4.5" fill="#c4a15a" />
      <ellipse cx="20" cy="15" rx="5.5" ry="4" fill="#b89048" />
    </Frame>
  ),
  pigs: (
    <Frame bg="#e7b7b0" label="Свиньи">
      <ellipse cx="16" cy="18" rx="8" ry="6" fill="#d9898a" />
      <circle cx="12" cy="16" r="1.2" fill="#5a3030" />
      <ellipse cx="20" cy="18" rx="2.2" ry="1.6" fill="#c46d72" />
    </Frame>
  ),
  wool: (
    <Frame bg="#efe6d2" label="Шерсть">
      <circle cx="16" cy="16" r="8" fill="#f7f1e4" stroke="#cbb892" />
      <circle cx="12" cy="14" r="3" fill="#fffaf1" />
      <circle cx="19" cy="18" r="3.2" fill="#fffaf1" />
    </Frame>
  ),
  sails: (
    <Frame bg="#d9e4ea" label="Паруса">
      <path d="M16 6v20" stroke="#5b4632" strokeWidth="1.6" />
      <path d="M16 8c8 3 9 10 0 14Z" fill="#f4f7f8" stroke="#6d7d86" />
      <path d="M10 25h12" stroke="#5b4632" strokeWidth="1.6" />
    </Frame>
  ),
  bricks: (
    <Frame bg="#d9896a" label="Кирпичи">
      <rect x="6" y="8" width="9" height="5" fill="#a34732" />
      <rect x="16" y="8" width="10" height="5" fill="#b5523a" />
      <rect x="6" y="14" width="6" height="5" fill="#b5523a" />
      <rect x="13" y="14" width="13" height="5" fill="#a34732" />
      <rect x="6" y="20" width="10" height="5" fill="#a34732" />
      <rect x="17" y="20" width="9" height="5" fill="#b5523a" />
    </Frame>
  ),
  coal: (
    <Frame bg="#6d7178" label="Уголь">
      <polygon points="8,20 12,10 18,12 16,22" fill="#1d1f22" />
      <polygon points="15,21 19,9 25,14 22,23" fill="#111214" />
    </Frame>
  ),
  glass: (
    <Frame bg="#b9d7e6" label="Стекло">
      <rect x="8" y="7" width="16" height="18" rx="1.5" fill="#e8f6fb" stroke="#5f8ea3" />
      <path d="M11 10h6" stroke="#ffffff" strokeWidth="1.6" />
    </Frame>
  ),
  goods: (
    <Frame bg="#c9a36a" label="Товары">
      <rect x="7" y="11" width="18" height="13" fill="#8a5a2b" />
      <path d="M7 11l9-5 9 5" fill="#a56b34" />
      <path d="M16 6v18" stroke="#6d4520" strokeWidth="1.2" />
    </Frame>
  ),
  bread: (
    <Frame bg="#e0b56a" label="Хлеб">
      <ellipse cx="16" cy="18" rx="10" ry="6" fill="#c9843a" />
      <path d="M9 17c2-4 12-4 14 0" stroke="#f0d39a" strokeWidth="1.4" fill="none" />
    </Frame>
  ),
  beer: (
    <Frame bg="#e8c56a" label="Пиво">
      <rect x="9" y="10" width="12" height="15" rx="2" fill="#d4922a" />
      <rect x="21" y="14" width="4" height="8" rx="2" fill="none" stroke="#8a5a18" strokeWidth="1.6" />
      <rect x="9" y="8" width="12" height="4" rx="1.5" fill="#f4efe4" />
    </Frame>
  ),
  sausage: (
    <Frame bg="#d9a08a" label="Колбаса">
      <path d="M8 20c2-8 14-10 16-4 1 4-4 8-10 7-4 0-6-1-6-3Z" fill="#a3453a" />
      <path d="M10 18c3-1 8-2 12 0" stroke="#e8c2b4" strokeWidth="1.2" fill="none" />
    </Frame>
  ),
  soap: (
    <Frame bg="#cfe4d8" label="Мыло">
      <rect x="8" y="12" width="16" height="10" rx="3" fill="#7fb59a" />
      <circle cx="12" cy="10" r="2" fill="#e8f6ef" />
      <circle cx="18" cy="8" r="1.5" fill="#e8f6ef" />
    </Frame>
  ),
  workClothes: (
    <Frame bg="#d7c4e0" label="Рабочая одежда">
      <path d="M11 8h10l3 5-3 2v10H11V15L8 13Z" fill="#3f5f8a" />
    </Frame>
  ),
  steel: (
    <Frame bg="#b7c0c8" label="Стальные балки">
      <rect x="8" y="8" width="16" height="3.5" fill="#4d5963" />
      <rect x="13.5" y="8" width="5" height="16" fill="#4d5963" />
      <rect x="8" y="20.5" width="16" height="3.5" fill="#4d5963" />
    </Frame>
  ),
  weapons: (
    <Frame bg="#8f8a84" label="Оружие">
      <rect x="7" y="14" width="16" height="5" rx="1.5" fill="#2f3338" />
      <circle cx="23" cy="16.5" r="3.2" fill="#2f3338" />
      <rect x="10" y="19" width="3" height="5" fill="#5b4632" />
      <rect x="16" y="19" width="3" height="5" fill="#5b4632" />
    </Frame>
  ),
  windows: (
    <Frame bg="#c5d8e4" label="Окна">
      <rect x="8" y="7" width="16" height="18" fill="#eef6fa" stroke="#4d6d7c" />
      <path d="M16 7v18M8 16h16" stroke="#4d6d7c" strokeWidth="1.4" />
    </Frame>
  ),
  canned: (
    <Frame bg="#c9d0c4" label="Консервы">
      <rect x="10" y="8" width="12" height="17" rx="2" fill="#8a9490" />
      <rect x="10" y="8" width="12" height="4" fill="#d9e0dc" />
      <rect x="12" y="15" width="8" height="5" fill="#c45a3a" />
    </Frame>
  ),
  sewing: (
    <Frame bg="#d8c7b0" label="Швейные машины">
      <rect x="7" y="18" width="18" height="5" fill="#4a4038" />
      <path d="M10 18V12h8v6" fill="#6d5a48" />
      <circle cx="20" cy="14" r="3" fill="#8a7460" />
      <path d="M20 11v8" stroke="#2a241c" strokeWidth="1.2" />
    </Frame>
  ),
  pennyFarthing: (
    <Frame bg="#c9d8c4" label="Велосипед">
      <circle cx="12" cy="18" r="7" fill="none" stroke="#2a241c" strokeWidth="1.6" />
      <circle cx="23" cy="22" r="3" fill="none" stroke="#2a241c" strokeWidth="1.6" />
      <path d="M12 18l6-8h4M18 10v8" stroke="#2f5d4a" strokeWidth="1.6" fill="none" />
    </Frame>
  ),
  bulbs: (
    <Frame bg="#efe0a4" label="Лампочки">
      <circle cx="16" cy="14" r="6" fill="#f4d35e" />
      <rect x="13" y="19" width="6" height="4" fill="#8a8478" />
      <path d="M14 24h4" stroke="#8a8478" strokeWidth="1.4" />
    </Frame>
  ),
  gramophone: (
    <Frame bg="#d2b48c" label="Граммофоны">
      <path d="M8 12h8l6-5v16l-6-5H8Z" fill="#5b4632" />
      <rect x="8" y="20" width="10" height="4" fill="#3d3026" />
    </Frame>
  ),
  motor: (
    <Frame bg="#b0b6bc" label="Паровые двигатели">
      <rect x="7" y="14" width="14" height="10" rx="1.5" fill="#4d5963" />
      <rect x="12" y="8" width="4" height="6" fill="#6d7882" />
      <circle cx="23" cy="19" r="4" fill="#2f3338" />
    </Frame>
  ),
  cottonCloth: (
    <Frame bg="#e8eef2" label="Хлопковая ткань">
      <path d="M8 10h16v4H8Z" fill="#8aa4b5" />
      <path d="M8 15h16v4H8Z" fill="#d9e4ea" />
      <path d="M8 20h16v4H8Z" fill="#8aa4b5" />
    </Frame>
  ),
  brass: (
    <Frame bg="#e0c27a" label="Латунь">
      <rect x="8" y="10" width="16" height="12" rx="2" fill="#c4922a" />
      <path d="M10 14h12" stroke="#f0d78a" strokeWidth="1.4" />
    </Frame>
  ),
  champagne: (
    <Frame bg="#e8d9a0" label="Шампанское">
      <path d="M13 6h6v6l2 12h-10l2-12Z" fill="#d4c06a" />
      <rect x="12" y="22" width="8" height="3" fill="#8a7460" />
    </Frame>
  ),
  schnapps: (
    <Frame bg="#d7e0c4" label="Шнапс">
      <rect x="12" y="6" width="8" height="4" fill="#5b4632" />
      <path d="M11 10h10v14a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2Z" fill="#8aa35a" />
    </Frame>
  ),
  glasses: (
    <Frame bg="#d9e4ea" label="Очки">
      <circle cx="11" cy="16" r="5" fill="none" stroke="#2a241c" strokeWidth="1.6" />
      <circle cx="21" cy="16" r="5" fill="none" stroke="#2a241c" strokeWidth="1.6" />
      <path d="M16 16h0M6 15h0M26 15h0" stroke="#2a241c" strokeWidth="1.6" />
    </Frame>
  ),
  watches: (
    <Frame bg="#e6d7b8" label="Карманные часы">
      <circle cx="16" cy="17" r="8" fill="#f4efe4" stroke="#8a6a1e" strokeWidth="1.6" />
      <path d="M16 17V12M16 17l4 2" stroke="#5b4632" strokeWidth="1.4" />
      <rect x="14" y="6" width="4" height="3" fill="#8a6a1e" />
    </Frame>
  ),
  furCoat: (
    <Frame bg="#c4a882" label="Шуба">
      <path d="M10 9h12l3 6-3 2v9H10v-9L7 15Z" fill="#8a5a2b" />
    </Frame>
  ),
  dynamite: (
    <Frame bg="#d9896a" label="Динамит">
      <rect x="8" y="12" width="5" height="12" rx="1" fill="#a3453a" />
      <rect x="14" y="12" width="5" height="12" rx="1" fill="#c45a3a" />
      <rect x="20" y="12" width="5" height="12" rx="1" fill="#a3453a" />
      <path d="M16 12V7" stroke="#2a241c" strokeWidth="1.4" />
    </Frame>
  ),
  carriage: (
    <Frame bg="#c5cdd4" label="Паровые повозки">
      <rect x="6" y="12" width="16" height="8" rx="1.5" fill="#4d5963" />
      <circle cx="11" cy="22" r="3" fill="#2a241c" />
      <circle cx="20" cy="22" r="3" fill="#2a241c" />
      <rect x="20" y="9" width="5" height="6" fill="#6d7882" />
    </Frame>
  ),
  advancedWeapons: (
    <Frame bg="#8f8a84" label="Усовершенствованное оружие">
      <rect x="6" y="13" width="18" height="4" rx="1.2" fill="#2f3338" />
      <rect x="8" y="18" width="3" height="6" fill="#5b4632" />
      <circle cx="23" cy="15" r="3" fill="#2f3338" />
    </Frame>
  ),
  rum: (
    <Frame bg="#c9895a" label="Ром">
      <rect x="13" y="6" width="6" height="5" fill="#5b4632" />
      <path d="M11 11h10v14a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2Z" fill="#7a3e1d" />
      <rect x="13" y="16" width="6" height="4" fill="#e0b56a" />
    </Frame>
  ),
  cigars: (
    <Frame bg="#c4a882" label="Сигары">
      <rect x="6" y="13" width="20" height="6" rx="3" fill="#6b4226" />
      <rect x="22" y="13" width="4" height="6" rx="2" fill="#c45a3a" />
    </Frame>
  ),
  chocolate: (
    <Frame bg="#c4a07a" label="Шоколад">
      <rect x="8" y="8" width="16" height="16" rx="1.5" fill="#5a3320" />
      <path d="M16 8v16M8 16h16" stroke="#3d2216" strokeWidth="1.2" />
    </Frame>
  ),
  coffee: (
    <Frame bg="#cbb59a" label="Кофе">
      <path d="M9 12h12v8a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4Z" fill="#5a3320" />
      <path d="M21 14h3a2 2 0 0 1 0 5h-3" fill="none" stroke="#5a3320" strokeWidth="1.6" />
      <path d="M13 8c0 2 2 2 2 4M17 8c0 2 2 2 2 4" stroke="#8a7460" strokeWidth="1.2" fill="none" />
    </Frame>
  ),
  sugarcane: (
    <Frame bg="#b7d38a" label="Сахарный тростник">
      <path d="M12 25V8" stroke="#3f7a32" strokeWidth="2.2" />
      <path d="M16 25V7" stroke="#4f8f3c" strokeWidth="2.2" />
      <path d="M20 25V9" stroke="#3f7a32" strokeWidth="2.2" />
      <path d="M10 12h4M14 16h4M18 11h4" stroke="#d9efb0" strokeWidth="1.2" />
    </Frame>
  ),
  tobacco: (
    <Frame bg="#c5d39a" label="Табак">
      <path d="M10 24c-2-8 2-14 8-17 1 6-1 12-8 17Z" fill="#4f7a32" />
      <path d="M22 24c2-8-2-14-8-17-1 6 1 12 8 17Z" fill="#6a9a40" />
      <path d="M16 8v16" stroke="#d9efb0" strokeWidth="1.2" />
    </Frame>
  ),
  cocoa: (
    <Frame bg="#d2b08a" label="Какао">
      <ellipse cx="16" cy="16" rx="6" ry="9" fill="#8a4b28" />
      <path d="M16 8c2 3 2 13 0 16" stroke="#e0b56a" strokeWidth="1.2" fill="none" />
    </Frame>
  ),
  coffeeBeans: (
    <Frame bg="#cbb59a" label="Кофейные зёрна">
      <ellipse cx="12" cy="16" rx="4.5" ry="7" fill="#5a3320" transform="rotate(-20 12 16)" />
      <ellipse cx="20" cy="16" rx="4.5" ry="7" fill="#6b3e26" transform="rotate(18 20 16)" />
      <path d="M12 10c1 4 1 8 0 12M20 10c-1 4-1 8 0 12" stroke="#cbb59a" strokeWidth="1" />
    </Frame>
  ),
  cotton: (
    <Frame bg="#d7e4c8" label="Хлопок">
      <circle cx="16" cy="13" r="5" fill="#ffffff" stroke="#c5cdd4" />
      <circle cx="11.5" cy="16.5" r="4" fill="#f7fafc" stroke="#c5cdd4" />
      <circle cx="20.5" cy="16.5" r="4" fill="#f7fafc" stroke="#c5cdd4" />
      <path d="M16 20v6" stroke="#3f7a32" strokeWidth="1.8" />
      <path d="M16 23c-3 0-5 2-5 2M16 23c3 0 5 2 5 2" stroke="#3f7a32" strokeWidth="1.3" fill="none" />
    </Frame>
  ),
  rubber: (
    <Frame bg="#d8c7a4" label="Каучук">
      <path d="M16 7c6 6 8 10 8 13a8 8 0 1 1-16 0c0-3 2-7 8-13Z" fill="#e8e0c8" stroke="#8a7460" />
      <path d="M16 12v10" stroke="#8a7460" strokeWidth="1.2" />
    </Frame>
  ),
};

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
  return GOOD_ICON[id] ?? (
    <Frame bg="#ddd" label={GOOD_NAME[id] ?? id}>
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
  const color = TIER_COLOR[tier];
  const label = TIER_LABEL[tier];
  return (
    <svg className="icon cube" viewBox="0 0 32 32" role="img" aria-label={label}>
      <title>{label}</title>
      <polygon points="8,12 16,7 24,12 16,17" fill={color} />
      <polygon points="8,12 16,17 16,26 8,21" fill={color} opacity="0.78" />
      <polygon points="24,12 16,17 16,26 24,21" fill={color} opacity="0.9" />
      <polygon points="8,12 16,7 24,12 16,17" fill="none" stroke="#1c2421" strokeWidth="1" />
      <polygon points="8,12 8,21 16,26 16,17" fill="none" stroke="#1c2421" strokeWidth="1" />
      <polygon points="24,12 24,21 16,26 16,17" fill="none" stroke="#1c2421" strokeWidth="1" />
    </svg>
  );
}

export function TokenIcon({ kind }: { kind: "trade" | "explore" | "expedition" | "gold" }) {
  const label = kind === "trade" ? "Торговля" : kind === "explore" ? "Исследование" : kind === "expedition" ? "Жетон экспедиции" : "Золото";
  const fill = kind === "trade" ? "#b87333" : kind === "explore" ? "#c5cdd4" : kind === "expedition" ? "#6d8f7a" : "#e0b43a";
  const stroke = kind === "trade" ? "#7a4a1e" : kind === "explore" ? "#6d7882" : kind === "expedition" ? "#2f5340" : "#9a7420";
  return (
    <svg className="icon token" viewBox="0 0 32 32" role="img" aria-label={label}>
      <title>{label}</title>
      <circle cx="16" cy="16" r="12" fill={fill} stroke={stroke} strokeWidth="1.6" />
      <circle cx="16" cy="16" r="8.5" fill="none" stroke={stroke} strokeWidth="1.2" />
      {kind === "trade" && <path d="M11 18h10M16 11v10" stroke="#f4efe4" strokeWidth="1.6" />}
      {kind === "explore" && <path d="M16 9l2.2 5.2 5.6.4-4.4 3.6 1.5 5.4L16 20.6 10.1 23.6l1.5-5.4-4.4-3.6 5.6-.4Z" fill="#4d5963" />}
      {kind === "expedition" && <path d="M16 8v16M11 13l5-5 5 5M12 22h8" stroke="#f4efe4" strokeWidth="1.6" fill="none" />}
      {kind === "gold" && <circle cx="16" cy="16" r="4.5" fill="#f3d27a" stroke="#9a7420" strokeWidth="1.1" />}
    </svg>
  );
}

export function TokenIcons({ kind, count }: { kind: "trade" | "explore" | "expedition" | "gold"; count: number }) {
  if (count <= 0) return null;
  return (
    <span className="icons">
      {Array.from({ length: count }, (_, index) => <TokenIcon key={`${kind}-${index}`} kind={kind} />)}
    </span>
  );
}

export function ResidentPlaceholder({ name }: { name: string }) {
  return (
    <svg className="resident-portrait" viewBox="0 0 120 96" role="img" aria-label={name}>
      <title>{name}</title>
      <rect width="120" height="96" fill="#d9c7a4" />
      <rect x="18" y="14" width="84" height="68" rx="8" fill="#cbb892" stroke="#8a7460" strokeWidth="1.4" />
      <circle cx="60" cy="40" r="14" fill="#b7a27c" />
      <path d="M36 74c6-16 42-16 48 0" fill="#b7a27c" />
    </svg>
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
  return (
    <svg className="icon" viewBox="0 0 32 32" role="img" aria-label="Карта экспедиции">
      <title>Карта экспедиции</title>
      <rect x="7" y="4" width="18" height="24" rx="2.5" fill="#6d8f7a" stroke="#2a241c" strokeWidth="1.3" />
      <path d="M16 9v12M12 13l4-4 4 4" stroke="#f4efe4" strokeWidth="1.6" fill="none" />
    </svg>
  );
}

function HandCardIcon() {
  return (
    <svg className="icon" viewBox="0 0 32 32" role="img" aria-label="Карта с руки">
      <title>Карта с руки</title>
      <rect x="8" y="4" width="16" height="20" rx="2.5" fill="#f4efe4" stroke="#2a241c" strokeWidth="1.3" />
      <path d="M16 12v10M12 18l4 4 4-4" stroke="#1c2421" strokeWidth="1.6" fill="none" />
    </svg>
  );
}

function UpgradeIcon() {
  return (
    <svg className="icon" viewBox="0 0 32 32" role="img" aria-label="Улучшение">
      <title>Улучшение</title>
      <path d="M16 6l8 10h-5v10h-6V16H8Z" fill="#1c2421" />
    </svg>
  );
}

function ExtraActionIcon() {
  return (
    <svg className="icon" viewBox="0 0 32 32" role="img" aria-label="Дополнительное действие">
      <title>Дополнительное действие</title>
      <circle cx="16" cy="16" r="11" fill="#f6ead0" stroke="#1c2421" strokeWidth="1.4" />
      <path d="M16 10v12M10 16h12" stroke="#1c2421" strokeWidth="2" />
    </svg>
  );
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
      </div>
      <div className="icons">
        {goods.map((good) => (
          <span className="legend-item" key={good.id}><GoodIcon id={good.id} /><span>{good.name}</span></span>
        ))}
      </div>
    </div>
  );
}
