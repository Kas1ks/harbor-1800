"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { objectiveText } from "@/game/data";
import {
  OBJECTIVE_KINDS,
  defaultObjectiveDetail,
  duplicateObjectiveNameHint,
  objectiveKindHint,
  objectiveToRow,
  objectiveWhen,
  rowToObjective,
  type ObjectiveTableRow,
} from "@/game/objectiveTable";
import type { ObjectiveDef } from "@/game/types";

export function ObjectiveEditor() {
  const [rows, setRows] = useState<ObjectiveTableRow[]>([]);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  useEffect(() => {
    fetch("/api/objectives")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Не удалось загрузить колоду заданий");
        setRows((data as ObjectiveDef[]).map(objectiveToRow));
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  function update(index: number, patch: Partial<ObjectiveTableRow>) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
    setOk("");
  }

  async function save() {
    setError("");
    setOk("");
    try {
      const objectives = rows.map((row, index) => rowToObjective(row, index));
      const duplicate = rows.map((_, index) => duplicateObjectiveNameHint(rows, index)).find(Boolean);
      if (duplicate) throw new Error(`Названия не должны повторяться. Подсказка: ${duplicate}`);
      const res = await fetch("/api/objectives", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(objectives),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Не удалось сохранить");
      setOk(`Сохранено заданий: ${data.count}. Новая партия возьмёт эту колоду.`);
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
          <span> · <Link href="/expeditions">Колода экспедиций</Link></span>
        </p>
        <h1>Колода заданий</h1>
        <p>
          20 карт заданий. В начале партии из колоды открываются 5. Правьте строки и сохраните.
          Производство пишите названием: велосипед, 6. Большинство пишите так: население, 10, 4.
        </p>
        <div className="row">
          <button type="button" onClick={save}>Сохранить колоду</button>
          {ok && <span className="ok">{ok}</span>}
          {error && <span className="error">{error}</span>}
        </div>
        <div className="cards-table-wrap">
          <table className="cards-table">
            <thead>
              <tr>
                <th>№</th>
                <th>Название</th>
                <th>Когда</th>
                <th>Задание</th>
                <th>Детали</th>
                <th>Текст</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                let text = "";
                try {
                  text = objectiveText(rowToObjective(row, index).kind);
                } catch {
                  text = "";
                }
                return (
                  <tr key={row.id}>
                    <td>{index + 1}</td>
                    <td>
                      <input
                        value={row.name}
                        className={duplicateObjectiveNameHint(rows, index) ? "name-dup" : ""}
                        onChange={(e) => update(index, { name: e.target.value })}
                      />
                      {duplicateObjectiveNameHint(rows, index) && (
                        <button
                          type="button"
                          className="name-hint"
                          onClick={() => update(index, { name: duplicateObjectiveNameHint(rows, index) ?? row.name })}
                        >
                          Уже есть. Подсказка: {duplicateObjectiveNameHint(rows, index)}
                        </button>
                      )}
                    </td>
                    <td>{objectiveWhen(row.kindType)}</td>
                    <td>
                      <select
                        value={row.kindType}
                        onChange={(e) => {
                          const kindType = e.target.value as ObjectiveTableRow["kindType"];
                          update(index, { kindType, detail: defaultObjectiveDetail(kindType) });
                        }}
                      >
                        {OBJECTIVE_KINDS.map((option) => (
                          <option key={option.id} value={option.id}>{option.label}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        value={row.detail}
                        placeholder={objectiveKindHint(row.kindType)}
                        onChange={(e) => update(index, { detail: e.target.value })}
                      />
                    </td>
                    <td>{text}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
