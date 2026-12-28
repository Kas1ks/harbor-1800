"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ResidentCard } from "@/components/table/ResidentCard";
import { cardToRow, duplicateNameHint, effectOptions, rowToCard, type CardTableRow, type TableDeck } from "@/game/cardTable";
import type { CardDef } from "@/game/types";

export function DeckEditor({
  deck,
  title,
  intro,
  apiPath,
  links,
}: {
  deck: TableDeck;
  title: string;
  intro: string;
  apiPath: string;
  links: { href: string; label: string }[];
}) {
  const [rows, setRows] = useState<CardTableRow[]>([]);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [previewId, setPreviewId] = useState("");
  const options = effectOptions(deck);

  useEffect(() => {
    fetch(apiPath)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Не удалось загрузить колоду");
        const next = (data as CardDef[]).map((card) => cardToRow(card, deck));
        setRows(next);
        setPreviewId(next[0]?.id ?? "");
      })
      .catch((err: Error) => setError(err.message));
  }, [apiPath, deck]);

  const preview = useMemo(() => {
    const row = rows.find((item) => item.id === previewId) ?? rows[0];
    if (!row) return null;
    try {
      return rowToCard(row, 0, deck);
    } catch {
      return null;
    }
  }, [rows, previewId, deck]);

  function update(index: number, patch: Partial<CardTableRow>) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
    setOk("");
  }

  async function save() {
    setError("");
    setOk("");
    try {
      const cards = rows.map((row, index) => rowToCard(row, index, deck));
      const duplicate = rows.map((_, index) => duplicateNameHint(rows, index)).find(Boolean);
      if (duplicate) throw new Error(`Названия не должны повторяться. Подсказка: ${duplicate}`);
      const res = await fetch(apiPath, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(cards),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Не удалось сохранить");
      setOk(`Сохранено карт: ${data.count}. Новая партия возьмёт эту колоду с сервера.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить");
    }
  }

  return (
    <main className="wrap cards-editor">
      <section className="panel">
        <p className="muted-ink">
          <Link href="/">На стол</Link>
          {links.map((link) => (
            <span key={link.href}> · <Link href={link.href}>{link.label}</Link></span>
          ))}
        </p>
        <h1>{title}</h1>
        <p>{intro}</p>
        <div className="row">
          <button type="button" onClick={save}>Сохранить колоду</button>
          {ok && <span className="ok">{ok}</span>}
          {error && <span className="error">{error}</span>}
        </div>
        {preview && (
          <div className="cards-preview">
            <ResidentCard card={preview} />
          </div>
        )}
        <div className="cards-table-wrap">
          <table className="cards-table">
            <thead>
              <tr>
                <th>№</th>
                <th>Название</th>
                <th>Требования: товары</th>
                <th>Жители</th>
                <th>Торг.</th>
                <th>Иссл.</th>
                <th>Эксп.</th>
                <th>Бонус</th>
                <th>Детали бонуса</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={row.id} className={previewId === row.id ? "selected" : ""} onClick={() => setPreviewId(row.id)}>
                  <td>{index + 1}</td>
                  <td>
                    <input
                      value={row.name}
                      className={duplicateNameHint(rows, index) ? "name-dup" : ""}
                      onChange={(e) => update(index, { name: e.target.value })}
                    />
                    {duplicateNameHint(rows, index) && (
                      <button
                        type="button"
                        className="name-hint"
                        onClick={(event) => {
                          event.stopPropagation();
                          update(index, { name: duplicateNameHint(rows, index) ?? row.name });
                        }}
                      >
                        Уже есть. Подсказка: {duplicateNameHint(rows, index)}
                      </button>
                    )}
                  </td>
                  <td><input value={row.goods} onChange={(e) => update(index, { goods: e.target.value })} /></td>
                  <td><input value={row.cubes} onChange={(e) => update(index, { cubes: e.target.value })} /></td>
                  <td><input value={row.trade} onChange={(e) => update(index, { trade: e.target.value })} /></td>
                  <td><input value={row.explore} onChange={(e) => update(index, { explore: e.target.value })} /></td>
                  <td><input value={row.expedition} onChange={(e) => update(index, { expedition: e.target.value })} /></td>
                  <td>
                    <select
                      value={row.effectType}
                      onChange={(e) => update(index, {
                        effectType: e.target.value as CardTableRow["effectType"],
                        effectDetail: e.target.value === "trade" || e.target.value === "explore"
                          ? (row.effectDetail || "1")
                          : e.target.value === "goldTrade"
                            ? (row.effectDetail.includes("золот") ? row.effectDetail : "золото 1, торговля 1")
                            : e.target.value === "newWorld" && deck === "advanced"
                            ? ""
                            : e.target.value === "expedition" && deck === "advanced"
                              ? "2"
                              : row.effectDetail,
                      })}
                    >
                      {options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                    </select>
                  </td>
                  <td>
                    <input
                      value={row.effectDetail}
                      placeholder={options.find((option) => option.id === row.effectType)?.hint}
                      onChange={(e) => update(index, { effectDetail: e.target.value })}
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
