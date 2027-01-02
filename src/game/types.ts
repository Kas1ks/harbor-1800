export const TIERS = ["farmer", "worker", "artisan", "engineer", "investor"] as const;
export type Tier = (typeof TIERS)[number];

export const TIER_LABEL: Record<Tier, string> = {
  farmer: "Фермер",
  worker: "Рабочий",
  artisan: "Ремесленник",
  engineer: "Инженер",
  investor: "Инвестор",
};

export type DeckId = "basic" | "advanced" | "newWorld";

export type GoodId = string;

export interface GoodDef {
  id: GoodId;
  name: string;
  newWorld?: boolean;
}

export interface IndustryDef {
  id: string;
  name: string;
  cost: GoodId[];
  costCubes?: Partial<Record<Tier, number>>;
  output: GoodId;
  worker: Tier;
  copies: number;
  printed?: boolean;
}

export interface ShipyardDef {
  id: string;
  name: string;
  strength: 1 | 2 | 3;
  cost: GoodId[];
  costCubes?: Partial<Record<Tier, number>>;
  copies: number;
}

export interface ShipDef {
  id: string;
  name: string;
  kind: "trade" | "explore";
  strength: 1 | 2 | 3;
  cost: GoodId[];
  costCubes?: Partial<Record<Tier, number>>;
  copies: number;
}

export type CardEffect =
  | { type: "cubes"; cubes: Partial<Record<Tier, number>> }
  | { type: "tokens"; trade?: number; explore?: number }
  | { type: "gold"; amount: number }
  | { type: "goldTrade"; gold: number; trade: number }
  | { type: "expedition"; count: number }
  | { type: "newWorld"; goods: GoodId[] }
  | { type: "upgrade"; tiers: Tier[]; count: number }
  | { type: "extraAction" }
  | { type: "tuck"; count: number };

export interface CardDef {
  id: string;
  deck: DeckId;
  name: string;
  points: number;
  costGoods: GoodId[];
  costCubes: Partial<Record<Tier, number>>;
  costTrade?: number;
  costExplore?: number;
  costExpedition?: number;
  effect: CardEffect;
  effectText: string;
}

export interface ExpeditionDef {
  id: string;
  animal: string;
  artifact: string;
  animalTier: Tier;
  artifactTier: Tier;
  animalPoints: number;
  artifactPoints: number;
}

export type ExpeditionHalf = "animal" | "artifact";

export interface ExpeditionPick {
  index: number;
  half: ExpeditionHalf;
}

export type ObjectiveKind =
  | { type: "extraAction" }
  | { type: "investorGold" }
  | { type: "tuck" }
  | { type: "exploreAsTrade" }
  | { type: "industryPoints"; industryIds: string[]; points: number }
  | { type: "majority"; metric: MajorityMetric; first: number; second: number }
  | { type: "zoo" }
  | { type: "museum" }
  | { type: "fewOldWorld"; points: number }
  | { type: "newWorldPoints"; points: number }
  | { type: "handPenalty"; points: number };

export type MajorityMetric = "cubes" | "engineers" | "investors" | "tradeTokens" | "expeditions";

export interface ObjectiveDef {
  id: string;
  name: string;
  text: string;
  kind: ObjectiveKind;
  effect: boolean;
}

export interface OldWorldDef {
  id: string;
  name: string;
  bonusText: string;
  bonus:
    | { type: "tokens"; trade?: number; explore?: number }
    | { type: "gold"; amount: number }
    | { type: "expedition"; count: number }
    | { type: "industry"; industryId: string }
    | { type: "shipyard"; shipyardId: string }
    | { type: "ship"; shipId: string }
    | { type: "cubes"; cubes: Partial<Record<Tier, number>> }
    | { type: "upgrade"; count: number };
}

export interface NewWorldDef {
  id: string;
  name: string;
  goods: GoodId[];
}

export type CellKind = "sea" | "coast" | "land";

export interface Cell {
  id: string;
  kind: CellKind;
  tileUid: string | null;
  coveredPrinted: boolean;
}

export interface PlacedTile {
  uid: string;
  defId: string;
  kind: "industry" | "shipyard" | "ship";
  printed: boolean;
  workplaces: { need: Tier; cube: Tier | null }[];
  shipKind?: "trade" | "explore";
  tokens?: number;
  strength?: number;
  /** House rule: a «Стройка» token closes this building to other players until the owner's next turn. */
  underConstruction?: boolean;
}

export interface PlayedCard {
  uid: string;
  defId: string;
  activated: boolean;
  tradeTokens: number;
  exploreTokens: number;
  goods?: GoodId[];
}

export interface PlayerState {
  seat: number;
  name: string;
  isBot: boolean;
  /** Total time of finished turns. Absent in rooms saved before it was counted. */
  timeMs?: number;
  gold: number;
  home: Record<Tier, number>;
  exhausted: Record<Tier, number>;
  cells: Cell[];
  tiles: PlacedTile[];
  hand: string[];
  played: PlayedCard[];
  expeditions: string[];
  oldWorld: string[];
  newWorld: string[];
  fireworks: boolean;
  freeGoods: string[];
  bonusTrade: number;
  bonusExplore: number;
}

export interface Supply {
  industries: Record<string, number>;
  shipyards: Record<string, number>;
  ships: Record<string, number>;
  gold: number;
  trade: number;
  explore: number;
  cubes: Record<Tier, number>;
}

export interface TradeSale {
  id: number;
  buyerSeat: number;
  sellerSeat: number;
  good: GoodId;
  gold: number;
}

/** Watches the table without a seat. The key that proves it is kept outside the state. */
export interface Spectator {
  id: number;
  name: string;
}

export interface ChatMessage {
  id: number;
  /** -1 for a spectator or a player who left the room. */
  seat: number;
  spectatorId?: number;
  name: string;
  text: string;
  at: number;
}

export interface GameState {
  phase: "lobby" | "playing" | "scoring" | "finished";
  seed: number;
  seq: number;
  playerCount: number;
  players: PlayerState[];
  seats: { seat: number; name: string; isBot: boolean; filled: boolean }[];
  hostSeat: number;
  supply: Supply;
  decks: Record<DeckId | "expedition", string[]>;
  discards: Record<DeckId, string[]>;
  oldWorldDeck: string[];
  newWorldDeck: string[];
  objectives: string[];
  current: number;
  startSeat: number;
  turn: number;
  acted: boolean;
  extraActions: number;
  turnHistory: GameState[];
  canUndo: boolean;
  traded: string[];
  sales: TradeSale[];
  usedObjectives: string[];
  removedTileThisExpand: boolean;
  endTriggeredBy: number | null;
  finalRound: boolean;
  turnsLeftInRound: number;
  log: string[];
  chat: ChatMessage[];
  chatSeq: number;
  /** Absent in rooms saved before spectators existed. */
  spectators?: Spectator[];
  spectatorSeq?: number;
  turnLimitSec: number;
  /** House rule «Стройка». Absent in rooms saved before the rule existed. */
  constructionRule?: boolean;
  turnStartedAt: number | null;
  /** Last time the table moved; used to let players skip someone who left. */
  waitingSince?: number;
  winnerSeats: number[];
  scores: ScoreLine[] | null;
  expeditionPicks: (ExpeditionPick[] | null)[];
  scoringReady: boolean[];
}

export interface ScorePart {
  key: string;
  label: string;
  detail: string;
  points: number;
}

export interface ScoreLine {
  seat: number;
  name: string;
  cards: number;
  expeditions: number;
  gold: number;
  fireworks: number;
  objectives: number;
  total: number;
  buildings: number;
  hand: number;
  goldLeft?: number;
  cardParts?: ScorePart[];
  expeditionParts?: ScorePart[];
  objectiveParts?: ScorePart[];
}

export type GameAction =
  | { type: "festival" }
  | { type: "shiftEnd"; cubes: { tier: Tier; from: "exhausted" | string }[] }
  | { type: "swap"; cardUids: string[] }
  | { type: "play"; cardUid: string; pay: PayChoice; choice?: EffectChoice }
  | { type: "activate"; cardUid: string; choice?: EffectChoice }
  | { type: "hire"; tiers: Tier[]; pay: PayChoice }
  | { type: "upgrade"; steps: { tier: Tier; from?: "home" | string }[]; pay: PayChoice }
  | { type: "expandIndustry"; industryId: string; cellId: string; pay: PayChoice; removeUid?: string; construction?: boolean }
  | { type: "expandShipyard"; shipyardId: string; cellId: string; pay: PayChoice; removeUid?: string }
  | { type: "expandShips"; ships: { shipId: string; cellId: string }[]; pay: PayChoice; removeUid?: string }
  | { type: "oldWorld"; pay: PayChoice; place?: OldWorldPlace }
  | { type: "newWorld"; pay?: PayChoice }
  | { type: "expedition" }
  | { type: "objective"; objectiveId: string; cardUid?: string; pay?: PayChoice }
  | { type: "endTurn" }
  | { type: "scoreExpeditions"; picks: ExpeditionPick[] }
  | { type: "undo" };

export interface OldWorldPlace {
  industryCell?: string;
  shipCell?: string;
  upgrade?: { tier: Tier; from?: "home" | string }[];
}

export interface EffectChoice {
  newWorldGood?: GoodId;
  tuck?: string[];
  upgrade?: { tier: Tier; from?: "home" | string }[];
}

export interface PayChoice {
  trades?: { good: GoodId; fromSeat: number }[];
  newWorld?: GoodId[];
  recalls?: { tier: Tier; from: "exhausted" | string }[];
  produce?: string[];
  manual?: boolean;
}
