"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  OLD_WORLD_BONUSES,
  duplicateBonusHint,
  duplicateTileNameHint,
  newWorldToRow,
  oldWorldToRow,
  rowToNewWorld,
  rowToOldWorld,
  type NewWorldTableRow,
  type OldWorldTableRow,
} from "@/game/tileTable";
import type { NewWorldDef, OldWorldDef } from "@/game/types";

export function TileEditor() {
  const [oldRows, setOldRows] = useState<OldWorldTableRow[]>([]);
  const [newRows, setNewRows] = useState<NewWorldTableRow[]>([]);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/tiles/old-world").then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Не удалось загрузить острова Старого Света");
        return (data as OldWorldDef[]).map(oldWorldToRow);
      }),
      fetch("/api/tiles/new-world").then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Не удалось загрузить острова Нового Света");
        return (data as NewWorldDef[]).map(newWorldToRow);
      }),
    ])
      .then(([oldWorld, newWorld]) => {
        setOldRows(oldWorld);
        setNewRows(newWorld);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  function updateOld(index: number, patch: Partial<OldWorldTableRow>) {
    setOldRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
    setOk("");
  }

  function updateNew(index: number, patch: Partial<NewWorldTableRow>) {
    setNewRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
    setOk("");
  }

  async function saveOld() {
    setError("");
    setOk("");
    try {
      const tiles = oldRows.map((row, index) => rowToOldWorld(row, index));
      const duplicate = oldRows.map((_, index) => duplicateTileNameHint(oldRows, index)).find(Boolean);
      if (duplicate) throw new Error(`Названия не должны повторяться. Подсказка: ${duplicate}`);
      const duplicateBonus = oldRows.map((_, index) => duplicateBonusHint(oldRows, index)).find(Boolean);
      if (duplicateBonus) throw new Error(`Каждый бонус Старого Света может быть только на одном острове. Подсказка: ${duplicateBonus}`);
      const res = await fetch("/api/tiles/old-world", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(tiles),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Не удалось сохранить");
      setOk(`Сохранено островов Старого Света: ${data.count}. Новая партия возьмёт эту колоду.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить");
    }
  }

  async function saveNew() {
    setError("");
    setOk("");
    try {
      const tiles = newRows.map((row, index) => rowToNewWorld(row, index));
      const duplicate = newRows.map((_, index) => duplicateTileNameHint(newRows, index)).find(Boolean);
      if (duplicate) throw new Error(`Названия не должны повторяться. Подсказка: ${duplicate}`);
      const res = await fetch("/api/tiles/new-world", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(tiles),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Не удалось сохранить");
      setOk(`Сохранено островов Нового Света: ${data.count}. Новая партия возьмёт эту колоду.`);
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
          <span> · <Link href="/objectives">Колода заданий</Link></span>
          <span> · <Link href="/expeditions">Колода экспедиций</Link></span>
        </p>
        <h1>Острова Старого и Нового Света</h1>
        <p>
          12 островов Старого Света и 8 островов Нового Света. Правьте строки и сохраните нужную колоду.
          У Старого Света на каждом острове один бонус из закрытого списка.
          У Нового Света пишите три ресурса названиями: сахарный тростник, табак, какао.
        </p>
        <div className="row">
          {ok && <span className="ok">{ok}</span>}
          {error && <span className="error">{error}</span>}
        </div>

        <h2>Старый Свет</h2>
        <p>На каждом острове один бонус из списка: карты экспедиций, верфь 1 уровня, производства с синими работниками, корабли, красный рабочий, 2 зелёных или 2 синих рабочих. Других бонусов нет, и каждый бонус встречается один раз.</p>
        <div className="row">
          <button type="button" onClick={saveOld}>Сохранить Старый Свет</button>
        </div>
        <div className="cards-table-wrap">
          <table className="cards-table">
            <thead>
              <tr>
                <th>№</th>
                <th>Название</th>
                <th>Бонус</th>
              </tr>
            </thead>
            <tbody>
              {oldRows.map((row, index) => (
                <tr key={row.id}>
                  <td>{index + 1}</td>
                  <td>
                    <input
                      value={row.name}
                      className={duplicateTileNameHint(oldRows, index) ? "name-dup" : ""}
                      onChange={(e) => updateOld(index, { name: e.target.value })}
                    />
                    {duplicateTileNameHint(oldRows, index) && (
                      <button
                        type="button"
                        className="name-hint"
                        onClick={() => updateOld(index, { name: duplicateTileNameHint(oldRows, index) ?? row.name })}
                      >
                        Уже есть. Подсказка: {duplicateTileNameHint(oldRows, index)}
                      </button>
                    )}
                  </td>
                  <td>
                    <select
                      value={row.bonusId}
                      className={duplicateBonusHint(oldRows, index) ? "name-dup" : ""}
                      onChange={(e) => updateOld(index, { bonusId: e.target.value as OldWorldTableRow["bonusId"] })}
                    >
                      {OLD_WORLD_BONUSES.map((option) => (
                        <option key={option.id} value={option.id}>{option.label}</option>
                      ))}
                    </select>
                    {duplicateBonusHint(oldRows, index) && (
                      <button
                        type="button"
                        className="name-hint"
                        onClick={() => {
                          const free = OLD_WORLD_BONUSES.find((item) => item.label === duplicateBonusHint(oldRows, index));
                          if (free) updateOld(index, { bonusId: free.id });
                        }}
                      >
                        Уже есть. Подсказка: {duplicateBonusHint(oldRows, index)}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2>Новый Свет</h2>
        <p>На каждом острове три ресурса Нового Света: хлопок, кофейные зёрна, какао, каучук, табак, сахарный тростник.</p>
        <div className="row">
          <button type="button" onClick={saveNew}>Сохранить Новый Свет</button>
        </div>
        <div className="cards-table-wrap">
          <table className="cards-table">
            <thead>
              <tr>
                <th>№</th>
                <th>Название</th>
                <th>Ресурсы</th>
              </tr>
            </thead>
            <tbody>
              {newRows.map((row, index) => (
                <tr key={row.id}>
                  <td>{index + 1}</td>
                  <td>
                    <input
                      value={row.name}
                      className={duplicateTileNameHint(newRows, index) ? "name-dup" : ""}
                      onChange={(e) => updateNew(index, { name: e.target.value })}
                    />
                    {duplicateTileNameHint(newRows, index) && (
                      <button
                        type="button"
                        className="name-hint"
                        onClick={() => updateNew(index, { name: duplicateTileNameHint(newRows, index) ?? row.name })}
                      >
                        Уже есть. Подсказка: {duplicateTileNameHint(newRows, index)}
                      </button>
                    )}
                  </td>
                  <td>
                    <input
                      value={row.goods}
                      onChange={(e) => updateNew(index, { goods: e.target.value })}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
