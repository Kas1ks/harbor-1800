"use client";

import { useEffect, useRef, useState } from "react";
import { INDUSTRY_BY_ID, OLD_WORLD_BY_ID, SHIPYARD_BY_ID, SHIP_BY_ID } from "@/game/data";
import { ShipIcon, TierIcon, TokenIcons, YardIcon } from "@/game/icons";
import type { Cell, CellKind, PlacedTile, PlayerState, Tier } from "@/game/types";
import { TIER_LABEL, TIERS } from "@/game/types";
import { IndustryTile } from "@/components/table/IndustryTile";
import { canAssignWorkplace } from "@/components/table/payDraft";
import { playConstructSfx, playOldWorldSfx, unlockSfx, type BuildKind } from "@/lib/sfx";

const CONSTRUCT_MS: Record<BuildKind, number> = {
  industry: 1520,
  shipyard: 1160,
  ship: 1050,
};
const ISLAND_OPEN_MS = 1000;

function buildKindOf(player: PlayerState, cellId: string): BuildKind {
  const cell = player.cells.find((item) => item.id === cellId);
  const tile = cell?.tileUid ? player.tiles.find((item) => item.uid === cell.tileUid) : undefined;
  if (tile) return tile.kind;
  if (cell?.kind === "sea") return "ship";
  if (cell?.kind === "coast") return "shipyard";
  return "industry";
}

function extraCubeBonus(player: PlayerState, prefix: string) {
  if (!prefix.startsWith("o")) return undefined;
  const tile = OLD_WORLD_BY_ID[player.oldWorld[Number(prefix.slice(1)) - 1] ?? ""];
  return tile?.bonus.type === "cubes" ? tile.bonus.cubes : undefined;
}

function ExtraCubeBonus({ cubes }: { cubes: Partial<Record<Tier, number>> }) {
  const icons = TIERS.flatMap((tier) => Array.from({ length: cubes[tier] ?? 0 }, (_, index) => (
    <TierIcon key={`${tier}-${index}`} tier={tier} />
  )));
  if (icons.length === 0) return null;
  return (
    <div className="island-extra-bonus" aria-label="Жители с планшета Старого Света">
      {icons}
    </div>
  );
}

function occupancyOf(player: PlayerState) {
  const map: Record<string, string | null> = {};
  for (const cell of player.cells) map[cell.id] = cell.tileUid;
  return map;
}

function newlyBuiltCells(previous: Record<string, string | null> | null, player: PlayerState) {
  if (!previous) return [];
  return player.cells
    .filter((cell) => cell.id in previous && cell.tileUid && previous[cell.id] !== cell.tileUid)
    .map((cell) => cell.id);
}

function extraPrefixes(player: PlayerState) {
  return [...new Set(player.cells.filter((cell) => !cell.id.startsWith("h-")).map((cell) => cell.id.split("-")[0]))];
}

function useJustOpenedIslands(player: PlayerState) {
  const seen = useRef<{ seat: number; prefixes: string[] } | null>(null);
  const timers = useRef<number[]>([]);
  const [opening, setOpening] = useState<Record<string, number>>({});
  const key = `${player.seat}|${extraPrefixes(player).join(",")}`;

  useEffect(() => {
    const prefixes = extraPrefixes(player);
    if (!seen.current || seen.current.seat !== player.seat) {
      seen.current = { seat: player.seat, prefixes };
      setOpening({});
      return;
    }
    const added = prefixes.filter((prefix) => !seen.current!.prefixes.includes(prefix));
    seen.current = { seat: player.seat, prefixes };
    if (added.length === 0) return;
    playOldWorldSfx();
    const stamp = Date.now();
    setOpening((prev) => {
      const next = { ...prev };
      for (const prefix of added) next[prefix] = stamp;
      return next;
    });
    const timer = window.setTimeout(() => {
      setOpening((prev) => {
        const next = { ...prev };
        for (const prefix of added) {
          if (next[prefix] === stamp) delete next[prefix];
        }
        return next;
      });
    }, ISLAND_OPEN_MS);
    timers.current.push(timer);
    // Extra island prefixes are the only change that should start an opening effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => () => {
    for (const timer of timers.current) window.clearTimeout(timer);
  }, []);

  return opening;
}

function occupancyKey(player: PlayerState) {
  return `${player.seat}|${player.cells.map((cell) => `${cell.id}:${cell.tileUid ?? ""}`).join(",")}`;
}

function useJustBuilt(player: PlayerState) {
  const seen = useRef<{ seat: number; cells: Record<string, string | null> } | null>(null);
  const timers = useRef<number[]>([]);
  const [built, setBuilt] = useState<Record<string, number>>({});
  const key = occupancyKey(player);

  useEffect(() => {
    const current = occupancyOf(player);
    if (!seen.current || seen.current.seat !== player.seat) {
      seen.current = { seat: player.seat, cells: current };
      setBuilt({});
      return;
    }
    const ids = newlyBuiltCells(seen.current.cells, player);
    seen.current = { seat: player.seat, cells: current };
    if (ids.length === 0) return;
    const kinds = ids.map((id) => buildKindOf(player, id));
    playConstructSfx(kinds);
    const stamp = Date.now();
    setBuilt((prev) => {
      const next = { ...prev };
      for (const id of ids) next[id] = stamp;
      return next;
    });
    for (const id of ids) {
      const timer = window.setTimeout(() => {
        setBuilt((prev) => {
          if (prev[id] !== stamp) return prev;
          const next = { ...prev };
          delete next[id];
          return next;
        });
      }, CONSTRUCT_MS[buildKindOf(player, id)]);
      timers.current.push(timer);
    }
    // Occupancy is the only board change that should start a construction effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => () => {
    for (const timer of timers.current) window.clearTimeout(timer);
  }, []);

  return built;
}

function ConstructFx({ kind }: { kind: BuildKind }) {
  if (kind === "ship") {
    return (
      <span className="construct-fx ship" aria-hidden="true">
        <i className="construct-ripple r1" />
        <i className="construct-ripple r2" />
        <i className="construct-splash" />
      </span>
    );
  }
  return (
    <span className={`construct-fx ${kind}`} aria-hidden="true">
      <i className="construct-frame" />
      <i className="construct-beam a" />
      <i className="construct-beam b" />
      <i className="construct-hammer" />
      <i className="construct-dust d1" />
      <i className="construct-dust d2" />
      <i className="construct-dust d3" />
      <i className="construct-flash" />
      {kind === "shipyard" && <i className="construct-ripple r1" />}
    </span>
  );
}

function kindLabel(kind: CellKind) {
  return kind === "sea" ? "Море" : kind === "coast" ? "Берег" : "Суша";
}

function tileName(tile: PlacedTile) {
  return INDUSTRY_BY_ID[tile.defId]?.name ?? SHIPYARD_BY_ID[tile.defId]?.name ?? SHIP_BY_ID[tile.defId]?.name ?? tile.defId;
}

function cellIndex(id: string) {
  const part = id.split("-").pop() ?? "0";
  return Number(part);
}

function byIndex(cells: Cell[]) {
  return [...cells].sort((a, b) => cellIndex(a.id) - cellIndex(b.id));
}

export type PayPlace = {
  original: PlayerState;
  preview: PlayerState;
  left: Record<string, number>;
  onWorkplace: (tileUid: string, index: number) => void;
};

export type UpgradePlace = {
  tier: Tier;
  picks: { tileUid: string; index: number }[];
  onWorkplace: (tileUid: string, index: number) => void;
};

export type RecallPlace = {
  picks: { tileUid: string; index: number }[];
  onWorkplace: (tileUid: string, index: number) => void;
};

function workplaceMeta(pay: PayPlace | undefined, upgrade: UpgradePlace | undefined, recall: RecallPlace | undefined, tile: PlacedTile, index: number) {
  const place = tile.workplaces[index];
  if (recall) {
    const picked = recall.picks.some((item) => item.tileUid === tile.uid && item.index === index);
    const recallable = !!place?.cube || picked;
    const title = picked
      ? "Оставить жителя на месте"
      : recallable
        ? `Снять ${TIER_LABEL[place!.cube!]}`
        : place?.cube
          ? TIER_LABEL[place.cube]
          : TIER_LABEL[place.need];
    const className = [recallable && !picked ? "recallable" : "", picked ? "upgrade-picked" : ""].filter(Boolean).join(" ");
    return { title, className, clickable: recallable };
  }
  if (upgrade) {
    const picked = upgrade.picks.some((item) => item.tileUid === tile.uid && item.index === index);
    const upgradeable = place?.cube === upgrade.tier;
    const title = picked
      ? `Снять улучшение ${TIER_LABEL[upgrade.tier]}`
      : upgradeable
        ? `Улучшить ${TIER_LABEL[upgrade.tier]}`
        : place?.cube
          ? TIER_LABEL[place.cube]
          : TIER_LABEL[place.need];
    const className = [upgradeable ? "upgradeable" : "", picked ? "upgrade-picked" : ""].filter(Boolean).join(" ");
    return { title, className, clickable: upgradeable || picked };
  }
  if (!pay) {
    return {
      title: place?.cube ? TIER_LABEL[place.cube] : TIER_LABEL[place.need],
      className: "",
      clickable: false,
    };
  }
  const original = pay.original.tiles.find((item) => item.uid === tile.uid);
  const wasFilled = !!original?.workplaces[index]?.cube;
  const draft = !!place?.cube && !wasFilled;
  const assignable = canAssignWorkplace(pay.preview, tile, index, pay.left);
  const title = draft
    ? "Снять жителя"
    : assignable
      ? `Поставить ${TIER_LABEL[place.need]}`
      : place?.cube
        ? TIER_LABEL[place.cube]
        : TIER_LABEL[place.need];
  const className = [
    draft ? "draft" : "",
    assignable ? "assignable" : "",
  ].filter(Boolean).join(" ");
  return { title, className, clickable: draft || assignable };
}

function CellFace({ tile, pay, upgrade, recall }: { tile: PlacedTile; pay?: PayPlace; upgrade?: UpgradePlace; recall?: RecallPlace }) {
  const industry = INDUSTRY_BY_ID[tile.defId];
  const yard = SHIPYARD_BY_ID[tile.defId];
  const ship = SHIP_BY_ID[tile.defId];
  if (industry) {
    const interactive = pay || upgrade || recall;
    const face = (
      <IndustryTile
        industry={industry}
        side="production"
        workplaces={tile.workplaces}
        onWorkplace={interactive ? (index) => {
          const meta = workplaceMeta(pay, upgrade, recall, tile, index);
          if (!meta.clickable) return;
          if (recall) recall.onWorkplace(tile.uid, index);
          else if (upgrade) upgrade.onWorkplace(tile.uid, index);
          else pay?.onWorkplace(tile.uid, index);
        } : undefined}
        workplaceInteractive={interactive ? (index) => workplaceMeta(pay, upgrade, recall, tile, index).clickable : undefined}
        workplaceClass={interactive ? (index) => workplaceMeta(pay, upgrade, recall, tile, index).className : undefined}
        workplaceTitle={interactive ? (index) => workplaceMeta(pay, upgrade, recall, tile, index).title : undefined}
      />
    );
    if (!tile.underConstruction) return face;
    return (
      <>
        {face}
        <span className="construction-token" title="Стройка: другие игроки не могут покупать здесь">Стройка</span>
      </>
    );
  }
  return (
    <>
      <span className="cell-token">
        {yard && <YardIcon id={yard.id} />}
        {ship && <ShipIcon id={ship.id} />}
      </span>
      {tile.kind === "ship" && tile.shipKind ? (
        <TokenIcons kind={tile.shipKind} count={tile.tokens ?? 0} />
      ) : null}
    </>
  );
}

function IslandRow({
  kind,
  label,
  cells,
  player,
  selectedCell,
  selectedCells,
  onCell,
  canSelect,
  pay,
  upgrade,
  recall,
  removeUid,
  home = false,
  justBuilt,
}: {
  kind: CellKind;
  label: string;
  cells: Cell[];
  player: PlayerState;
  selectedCell: string;
  selectedCells: string[];
  onCell?: (id: string) => void;
  canSelect: boolean;
  pay?: PayPlace;
  upgrade?: UpgradePlace;
  recall?: RecallPlace;
  removeUid?: string;
  home?: boolean;
  justBuilt: Record<string, number>;
}) {
  return (
    <div className={`island-row ${kind}`}>
      <div className="island-row-label">{label}</div>
      <div className={`island-cells${home || cells.length === 5 ? " cols-5" : " cols-fit"}`}>
        {cells.map((item) => {
          const tile = player.tiles.find((placed) => placed.uid === item.tileUid);
          const terrain = kindLabel(item.kind);
          const tip = tile ? `${tileName(tile)} · ${terrain}${tile.underConstruction ? " · Стройка" : ""}` : terrain;
          const selected = canSelect && (selectedCell === item.id || selectedCells.includes(item.id));
          const body = tile ? <CellFace tile={tile} pay={pay} upgrade={upgrade} recall={recall} /> : <span className="cell-kind">{terrain}</span>;
          const industry = tile ? INDUSTRY_BY_ID[tile.defId] : undefined;
          const needed = !!(pay && industry && (pay.left[industry.output] ?? 0) > 0);
          const draft = !!(pay && tile && tile.workplaces.some((place, index) => {
            const original = pay.original.tiles.find((entry) => entry.uid === tile.uid);
            return !!place.cube && !original?.workplaces[index]?.cube;
          }));
          const constructing = !!justBuilt[item.id];
          const buildKind = constructing ? (tile?.kind ?? buildKindOf(player, item.id)) : null;
          const removing = !!removeUid && tile?.uid === removeUid;
          const className = `cell ${item.kind}${tile ? " filled" : " empty"}${industry ? " industry-cell" : ""}${selected ? " selected" : ""}${needed ? " pay-needed" : ""}${draft ? " pay-draft" : ""}${buildKind ? ` constructing build-${buildKind}` : ""}${removing ? " removing" : ""}`;
          const payFace = (!!pay || !!upgrade || !!recall) && !!industry;
          return (
            <div key={constructing ? `${item.id}-${justBuilt[item.id]}` : item.id} className={className}>
              {payFace ? (
                <div className="cell-body" title={tip} aria-label={tip}>
                  {body}
                </div>
              ) : canSelect ? (
                <button type="button" data-island-cell={item.id} title={tip} aria-label={tip} aria-pressed={selected} onClick={() => onCell?.(item.id)}>
                  {body}
                </button>
              ) : (
                <div className="cell-body" title={tip} aria-label={tip}>
                  {body}
                </div>
              )}
              {buildKind && <ConstructFx kind={buildKind} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function IslandBoard({
  player,
  selectedCell = "",
  selectedCells = [],
  onCell,
  readOnly = false,
  pay,
  upgrade,
  recall,
  removeUid,
}: {
  player: PlayerState;
  selectedCell?: string;
  selectedCells?: string[];
  onCell?: (id: string) => void;
  readOnly?: boolean;
  pay?: PayPlace;
  upgrade?: UpgradePlace;
  recall?: RecallPlace;
  removeUid?: string;
}) {
  const canSelect = !readOnly && !!onCell && !pay && !upgrade && !recall;
  const justBuilt = useJustBuilt(player);
  const justOpened = useJustOpenedIslands(player);

  useEffect(() => {
    unlockSfx();
  }, []);
  const home = player.cells.filter((cell) => cell.id.startsWith("h-"));
  const homeLand = byIndex(home.filter((cell) => cell.kind === "land"));
  const extras = [...new Set(player.cells.filter((cell) => !cell.id.startsWith("h-")).map((cell) => cell.id.split("-")[0]))];
  const rowProps = { player, selectedCell, selectedCells, onCell, canSelect, pay, upgrade, recall, removeUid, justBuilt };
  const homeRow = { ...rowProps, home: true };

  return (
    <div className={`island island-mat${readOnly || !canSelect ? " readonly" : ""}${pay || upgrade ? " pay-mode" : ""}${recall ? " recall-mode" : ""}`}>
      <div className="island-home">
        <IslandRow kind="land" label="Суша" cells={homeLand.slice(0, 5)} {...homeRow} />
        <IslandRow kind="land" label="Суша" cells={homeLand.slice(5, 10)} {...homeRow} />
        <IslandRow kind="coast" label="Берег" cells={byIndex(home.filter((cell) => cell.kind === "coast"))} {...homeRow} />
        <IslandRow kind="sea" label="Море" cells={byIndex(home.filter((cell) => cell.kind === "sea"))} {...homeRow} />
      </div>
      {extras.length > 0 && (
        <div className="island-extras">
          {extras.map((prefix) => {
            const cells = player.cells.filter((cell) => cell.id.startsWith(`${prefix}-`));
            const cubes = extraCubeBonus(player, prefix);
            return (
              <div className={`island-extra${justOpened[prefix] ? " opening" : ""}`} key={justOpened[prefix] ? `${prefix}-${justOpened[prefix]}` : prefix}>
                {cubes && <ExtraCubeBonus cubes={cubes} />}
                <IslandRow kind="land" label="Суша" cells={byIndex(cells.filter((cell) => cell.kind === "land"))} {...rowProps} />
                <IslandRow kind="coast" label="Берег" cells={byIndex(cells.filter((cell) => cell.kind === "coast"))} {...rowProps} />
                <IslandRow kind="sea" label="Море" cells={byIndex(cells.filter((cell) => cell.kind === "sea"))} {...rowProps} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
