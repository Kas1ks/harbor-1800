"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ExpeditionCard } from "@/components/table/ExpeditionCard";
import {
  EXPEDITION_TIERS,
  duplicateExpeditionNameHint,
  expeditionToRow,
  rowToExpedition,
  type ExpeditionTableRow,
} from "@/game/expeditionTable";
import { TIER_LABEL, type ExpeditionDef } from "@/game/types";

export function ExpeditionEditor() {
  const [rows, setRows] = useState<ExpeditionTableRow[]>([]);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [previewId, setPreviewId] = useState("");

  useEffect(() => {
    fetch("/api/expeditions")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Не удалось загрузить колоду экспедиций");
        const next = (data as ExpeditionDef[]).map(expeditionToRow);
        setRows(next);
        setPreviewId(next[0]?.id ?? "");
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const preview = useMemo(() => {
    const row = rows.find((item) => item.id === previewId) ?? rows[0];
    if (!row) return null;
    try {
      return rowToExpedition(row, 0);
    } catch {
      return null;
    }
  }, [rows, previewId]);

  function update(index: number, patch: Partial<ExpeditionTableRow>) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
    setOk("");
  }

  async function save() {
    setError("");
    setOk("");
    try {
      const cards = rows.map((row, index) => rowToExpedition(row, index));
      const duplicateAnimal = rows.map((_, index) => duplicateExpeditionNameHint(rows, index, "animal")).find(Boolean);
      if (duplicateAnimal) throw new Error(`Животные не должны повторяться. Подсказка: ${duplicateAnimal}`);
      const duplicateArtifact = rows.map((_, index) => duplicateExpeditionNameHint(rows, index, "artifact")).find(Boolean);
      if (duplicateArtifact) throw new Error(`Артефакты не должны повторяться. Подсказка: ${duplicateArtifact}`);
      const res = await fetch("/api/expeditions", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(cards),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Не удалось сохранить");
      setOk(`Сохранено карт: ${data.count}. Новая партия возьмёт эту колоду.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить");
    }
  }

  return (
    <main className="wrap cards-editor">
      <section className="panel">
        <p className="muted-ink">
          <Link href="/">На стол</Link>
          <span> · <Link href="/cards">Колода зелёных и синих</Link></span>
          <span> · <Link href="/cards/advanced">Колода красных, фиолетовых и бирюзовых</Link></span>
          <span> · <Link href="/cards/new-world">Колода жителей Нового Света</Link></span>
          <span> · <Link href="/tiles">Острова Старого и Нового Света</Link></span>
          <span> · <Link href="/objectives">Колода заданий</Link></span>
        </p>
        <h1>Колода экспедиций</h1>
        <p>
          22 карты экспедиций. На каждой карте животное и артефакт: чтобы взять очки, нужен свободный ремесленник, инженер или инвестор.
          Правьте строки и сохраните. Животные и артефакты не должны повторяться. Пока в таблице временные карты, их можно заменить.
        </p>
        <div className="row">
          <button type="button" onClick={save}>Сохранить колоду</button>
          {ok && <span className="ok">{ok}</span>}
          {error && <span className="error">{error}</span>}
        </div>
        {preview && (
          <div className="cards-preview">
            <ExpeditionCard card={preview} />
          </div>
        )}
        <div className="cards-table-wrap">
          <table className="cards-table">
            <thead>
              <tr>
                <th>№</th>
                <th>Животное</th>
                <th>Житель</th>
                <th>Очки</th>
                <th>Артефакт</th>
                <th>Житель</th>
                <th>Очки</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={row.id} className={previewId === row.id ? "selected" : ""} onClick={() => setPreviewId(row.id)}>
                  <td>{index + 1}</td>
                  <td>
                    <input
                      value={row.animal}
                      className={duplicateExpeditionNameHint(rows, index, "animal") ? "name-dup" : ""}
                      onChange={(e) => update(index, { animal: e.target.value })}
                    />
                    {duplicateExpeditionNameHint(rows, index, "animal") && (
                      <button
                        type="button"
                        className="name-hint"
                        onClick={(event) => {
                          event.stopPropagation();
                          update(index, { animal: duplicateExpeditionNameHint(rows, index, "animal") ?? row.animal });
                        }}
                      >
                        Уже есть. Подсказка: {duplicateExpeditionNameHint(rows, index, "animal")}
                      </button>
                    )}
                  </td>
                  <td>
                    <select
                      value={row.animalTier}
                      onChange={(e) => update(index, { animalTier: e.target.value as ExpeditionTableRow["animalTier"] })}
                    >
                      {EXPEDITION_TIERS.map((tier) => (
                        <option key={tier} value={tier}>{TIER_LABEL[tier]}</option>
                      ))}
                    </select>
                  </td>
                  <td><input value={row.animalPoints} onChange={(e) => update(index, { animalPoints: e.target.value })} /></td>
                  <td>
                    <input
                      value={row.artifact}
                      className={duplicateExpeditionNameHint(rows, index, "artifact") ? "name-dup" : ""}
                      onChange={(e) => update(index, { artifact: e.target.value })}
                    />
                    {duplicateExpeditionNameHint(rows, index, "artifact") && (
                      <button
                        type="button"
                        className="name-hint"
                        onClick={(event) => {
                          event.stopPropagation();
                          update(index, { artifact: duplicateExpeditionNameHint(rows, index, "artifact") ?? row.artifact });
                        }}
                      >
                        Уже есть. Подсказка: {duplicateExpeditionNameHint(rows, index, "artifact")}
                      </button>
                    )}
                  </td>
                  <td>
                    <select
                      value={row.artifactTier}
                      onChange={(e) => update(index, { artifactTier: e.target.value as ExpeditionTableRow["artifactTier"] })}
                    >
                      {EXPEDITION_TIERS.map((tier) => (
                        <option key={tier} value={tier}>{TIER_LABEL[tier]}</option>
                      ))}
                    </select>
                  </td>
                  <td><input value={row.artifactPoints} onChange={(e) => update(index, { artifactPoints: e.target.value })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
