"use client";

import { EXPEDITION_BY_ID } from "@/game/data";
import { InfluenceIcon, TierIcon } from "@/game/icons";
import { TIER_LABEL, type ExpeditionDef, type ExpeditionHalf } from "@/game/types";

function ExpeditionHalfView({
  kind,
  name,
  tier,
  points,
  active,
  disabled,
  onToggle,
}: {
  kind: ExpeditionHalf;
  name: string;
  tier: ExpeditionDef["animalTier"];
  points: number;
  active?: boolean;
  disabled?: boolean;
  onToggle?: () => void;
}) {
  const body = (
    <>
      <div className="expedition-half-name">
        <span>{kind === "animal" ? "Животное" : "Артефакт"}</span>
        <b>{name}</b>
      </div>
      <div className="expedition-need">
        <TierIcon tier={tier} />
        <span>{TIER_LABEL[tier]}</span>
        <InfluenceIcon />
        <b>{points}</b>
      </div>
      {onToggle && <em>{active ? "активировано" : "не выбрано"}</em>}
    </>
  );
  if (!onToggle) return <div className="expedition-half">{body}</div>;
  return (
    <button
      type="button"
      className={`expedition-half expedition-half-pick${active ? " on" : ""}`}
      aria-pressed={!!active}
      disabled={disabled && !active}
      onClick={onToggle}
    >
      {body}
    </button>
  );
}

export function ExpeditionCard({
  id,
  card,
  animalOn,
  artifactOn,
  animalDisabled,
  artifactDisabled,
  onToggleAnimal,
  onToggleArtifact,
}: {
  id?: string;
  card?: ExpeditionDef;
  animalOn?: boolean;
  artifactOn?: boolean;
  animalDisabled?: boolean;
  artifactDisabled?: boolean;
  onToggleAnimal?: () => void;
  onToggleArtifact?: () => void;
}) {
  const def = card ?? (id ? EXPEDITION_BY_ID[id] : undefined);
  if (!def) {
    return <div className="expedition-card expedition-card-back" aria-label="Скрытая карта экспедиции" />;
  }
  return (
    <div className={`expedition-card${onToggleAnimal || onToggleArtifact ? " expedition-card-pick" : ""}`}>
      <ExpeditionHalfView
        kind="animal"
        name={def.animal}
        tier={def.animalTier}
        points={def.animalPoints}
        active={animalOn}
        disabled={animalDisabled}
        onToggle={onToggleAnimal}
      />
      <ExpeditionHalfView
        kind="artifact"
        name={def.artifact}
        tier={def.artifactTier}
        points={def.artifactPoints}
        active={artifactOn}
        disabled={artifactDisabled}
        onToggle={onToggleArtifact}
      />
    </div>
  );
}
