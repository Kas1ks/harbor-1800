"use client";

import { useEffect } from "react";
import type { ScoreLine, ScorePart } from "@/game/types";

function pointsText(points: number): string {
  return points > 0 ? `+${points}` : String(points);
}

function cardWord(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return "карта";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "карты";
  return "карт";
}

function groupCardsByPoints(parts: ScorePart[]) {
  const groups = new Map<number, number>();
  for (const part of parts) groups.set(part.points, (groups.get(part.points) ?? 0) + 1);
  return [...groups.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([points, count]) => ({ points, count, total: points * count }));
}

function CardPartsList({ parts }: { parts?: ScorePart[] }) {
  if (!parts) return <p className="score-empty">Нет расшифровки карт.</p>;
  if (parts.length === 0) return <p className="score-empty">Нет разыгранных карт.</p>;
  return (
    <ul className="score-parts">
      {groupCardsByPoints(parts).map((group) => (
        <li key={group.points}>
          <div>
            <b>по {group.points} ПО — {group.count}</b>
            <span>{group.count} {cardWord(group.count)} по {group.points} ПО</span>
          </div>
          <strong>{pointsText(group.total)}</strong>
        </li>
      ))}
    </ul>
  );
}

function PartsList({ parts, empty }: { parts?: ScorePart[]; empty: string }) {
  if (!parts) return <p className="score-empty">{empty}</p>;
  if (parts.length === 0) return <p className="score-empty">{empty}</p>;
  return (
    <ul className="score-parts">
      {parts.map((part) => (
        <li key={part.key}>
          <div>
            <b>{part.label}</b>
            {part.detail && <span>{part.detail}</span>}
          </div>
          <strong>{pointsText(part.points)}</strong>
        </li>
      ))}
    </ul>
  );
}

export function ScoreTable({
  scores,
  winnerSeats,
  onClose,
  onLeave,
}: {
  scores: ScoreLine[];
  winnerSeats: number[];
  onClose: () => void;
  onLeave?: () => void;
}) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const winners = scores.filter((line) => winnerSeats.includes(line.seat));
  const winnerLabel = winners.length > 1
    ? `Ничья: ${winners.map((line) => line.name).join(", ")}`
    : `Победитель: ${winners[0]?.name ?? scores[0]?.name ?? ""}`;

  return (
    <div className="score-overlay" onClick={onClose}>
      <div
        className="score-popup panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="score-table-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="score-popup-head">
          <div>
            <p className="muted-ink">Партия окончена</p>
            <h2 id="score-table-title">Финальная таблица</h2>
            <p className="score-winner">{winnerLabel}</p>
          </div>
          <div className="row">
            <button type="button" className="action-close" onClick={onClose}>Закрыть</button>
            {onLeave && <button type="button" className="action-close" onClick={onLeave}>Выйти</button>}
          </div>
        </div>

        <div className="score-table-wrap">
          <table className="score-table">
            <thead>
              <tr>
                <th>Место</th>
                <th>Игрок</th>
                <th>Карты</th>
                <th>Экспедиции</th>
                <th>Золото</th>
                <th>Фейерверк</th>
                <th>Задания</th>
                <th>Итого</th>
                <th>Постройки</th>
                <th>Рука</th>
              </tr>
            </thead>
            <tbody>
              {scores.map((line, index) => (
                <tr key={line.seat} className={winnerSeats.includes(line.seat) ? "winner" : undefined}>
                  <td>{index + 1}</td>
                  <td>{line.name}</td>
                  <td>{line.cards}</td>
                  <td>{line.expeditions}</td>
                  <td>{line.gold}</td>
                  <td>{line.fireworks}</td>
                  <td>{line.objectives}</td>
                  <td><b>{line.total}</b></td>
                  <td>{line.buildings}</td>
                  <td>{line.hand}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="score-note">При равенстве очков выше тот, у кого больше построенных жетонов на планшете. Если снова равенство, выше тот, у кого меньше карт на руке.</p>

        <h3>Расшифровка</h3>
        <div className="score-breakdown">
          {scores.map((line) => (
            <section className={`score-player${winnerSeats.includes(line.seat) ? " winner" : ""}`} key={line.seat}>
              <header>
                <h4>{line.name}</h4>
                <b>{line.total}</b>
              </header>

              <div className="score-block">
                <div className="score-block-head"><span>Карты жителей</span><b>{line.cards}</b></div>
                <CardPartsList parts={line.cardParts} />
              </div>

              <div className="score-block">
                <div className="score-block-head"><span>Экспедиции</span><b>{line.expeditions}</b></div>
                <PartsList parts={line.expeditionParts} empty="Нет карт экспедиций." />
              </div>

              <div className="score-block">
                <div className="score-block-head"><span>Золото</span><b>{line.gold}</b></div>
                <ul className="score-parts">
                  <li>
                    <div>
                      <b>Остаток золота</b>
                      <span>
                        {line.goldLeft ?? "?"} золота, каждые 3 золота дают 1 очко
                      </span>
                    </div>
                    <strong>{pointsText(line.gold)}</strong>
                  </li>
                </ul>
              </div>

              <div className="score-block">
                <div className="score-block-head"><span>Фейерверк</span><b>{line.fireworks}</b></div>
                <ul className="score-parts">
                  <li>
                    <div>
                      <b>{line.fireworks ? "Жетон фейерверка" : "Фейерверка нет"}</b>
                      <span>{line.fireworks ? "7 очков за пустую руку" : "пустую руку первым собрал другой игрок"}</span>
                    </div>
                    <strong>{pointsText(line.fireworks)}</strong>
                  </li>
                </ul>
              </div>

              <div className="score-block">
                <div className="score-block-head"><span>Задания</span><b>{line.objectives}</b></div>
                <PartsList parts={line.objectiveParts} empty="Нет заданий на очки." />
              </div>

              <div className="score-tiebreak">
                <span>Построенные жетоны: {line.buildings}</span>
                <span>Карт на руке: {line.hand}</span>
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
