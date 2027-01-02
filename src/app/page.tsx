"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { applyCatalog } from "@/game/data";
import { DEFAULT_TURN_LIMIT_SEC, TURN_LIMITS, turnLimitLabel } from "@/game/social";
import { roomAuthHeaders } from "@/lib/seatAuth";
import "./lobby.css";

type Panel = "rules" | "about" | "settings" | null;

function FactoryIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="M8 38V20l8 5v-5l8 5V12h6v8l10-6v24H8z" fill="currentColor" />
      <path d="M28 12h4v-4h-4v4zm8 6h3v-5h-3v5z" fill="currentColor" />
      <rect x="14" y="28" width="5" height="10" fill="#1a140c" />
      <rect x="23" y="28" width="5" height="10" fill="#1a140c" />
      <rect x="32" y="28" width="5" height="10" fill="#1a140c" />
    </svg>
  );
}

function ShipIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="M8 30h32l-4 8H12l-4-8z" fill="currentColor" />
      <path d="M14 30V16h3v14h4V12h3v18h5V18h3v12h4" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M22 12c4 2 8 2 12 0" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function PeopleIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="16" cy="16" r="5" fill="currentColor" />
      <circle cx="32" cy="16" r="5" fill="currentColor" />
      <circle cx="24" cy="14" r="6" fill="currentColor" />
      <path d="M8 36c1-7 6-10 12-10 2 0 4 .4 6 1.2C28 26 30.4 26 32 26c6 0 11 3 12 10H8z" fill="currentColor" />
    </svg>
  );
}

function PersonIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="8" r="3.2" fill="currentColor" />
      <path d="M5.5 19c.6-3.6 3.2-5.4 6.5-5.4S17.9 15.4 18.5 19" fill="currentColor" />
    </svg>
  );
}

function SeatIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 11V7.5A2.5 2.5 0 0 1 9.5 5h5A2.5 2.5 0 0 1 17 7.5V11" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M5 12h14v3.5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V12z" fill="currentColor" />
      <path d="M8 17.5V20M16 17.5V20" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v16H7.5A2.5 2.5 0 0 0 5 21.5V5.5z" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <path d="M5 18.5A2.5 2.5 0 0 1 7.5 16H19" fill="none" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function CubeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3 20 7.5v9L12 21 4 16.5v-9L12 3z" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <path d="M12 12 20 7.5M12 12v9M12 12 4 7.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function ImageIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="5" width="16" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="9" cy="10" r="1.6" fill="currentColor" />
      <path d="m7 16 3.2-3.4 2.3 2.2L16 11l3 5H7z" fill="currentColor" />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M10.2 3h3.6l.5 2.2 2 .9 2-1.1 2.5 2.5-1.1 2 .9 2 2.2.5v3.6l-2.2.5-.9 2 1.1 2-2.5 2.5-2-1.1-2 .9-.5 2.2h-3.6l-.5-2.2-2-.9-2 1.1L3.2 17.4l1.1-2-.9-2L1.2 13V9.4l2.2-.5.9-2-1.1-2L5.7 2.4l2 1.1 2-.9L10.2 3z" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function CrestShip() {
  return (
    <svg viewBox="0 0 64 36" aria-hidden="true">
      <path d="M10 24h44l-5 8H15l-5-8z" fill="currentColor" />
      <path d="M18 24V12h3v12M28 24V8h3v16M40 24V14h3v10" stroke="currentColor" strokeWidth="2" />
      <path d="M21 12c5 3 11 3 16 0" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export default function HomePage() {
  const router = useRouter();
  const [name, setName] = useState("Игрок");
  const [count, setCount] = useState(3);
  const [bots, setBots] = useState(0);
  const [turnLimitSec, setTurnLimitSec] = useState<number>(DEFAULT_TURN_LIMIT_SEC);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const savedName = localStorage.getItem("harbor-name");
    const savedCount = Number(localStorage.getItem("harbor-seats"));
    const savedBots = Number(localStorage.getItem("harbor-bots"));
    const savedTimerRaw = localStorage.getItem("harbor-timer");
    const savedTimer = savedTimerRaw == null || savedTimerRaw === "" ? NaN : Number(savedTimerRaw);
    if (savedName) setName(savedName);
    const nextCount = savedCount >= 2 && savedCount <= 4 ? savedCount : 3;
    if (savedCount >= 2 && savedCount <= 4) setCount(savedCount);
    if (Number.isInteger(savedBots) && savedBots >= 0 && savedBots < nextCount) setBots(savedBots);
    if ((TURN_LIMITS as readonly number[]).includes(savedTimer)) setTurnLimitSec(savedTimer);
    setReady(true);
    void fetch("/api/catalog")
      .then(async (res) => {
        if (res.ok) applyCatalog(await res.json());
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem("harbor-name", name);
  }, [name, ready]);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem("harbor-seats", String(count));
  }, [count, ready]);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem("harbor-bots", String(bots));
  }, [bots, ready]);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem("harbor-timer", String(turnLimitSec));
  }, [turnLimitSec, ready]);

  useEffect(() => {
    if (!panel) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setPanel(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panel]);

  function changeCount(next: number) {
    setCount(next);
    setBots((current) => Math.min(current, next - 1));
  }

  async function create(botsOnly: boolean) {
    if (busy) return;
    const botCount = botsOnly ? (bots > 0 ? bots : count - 1) : bots;
    const playerCount = botsOnly ? botCount + 1 : count;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, playerCount, turnLimitSec, botCount }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Не удалось создать комнату");
        return;
      }
      localStorage.setItem(`seat-${data.code}`, data.seatKey);
      sessionStorage.setItem(`seat-${data.code}`, data.seatKey);
      if (botsOnly) {
        await fetch(`/api/rooms/${data.code}`, {
          method: "POST",
          headers: { "content-type": "application/json", ...roomAuthHeaders(data.seatKey) },
          body: JSON.stringify({ type: "start" }),
        });
      }
      router.push(`/room/${data.code}`);
    } catch {
      setError("Не удалось создать комнату");
    } finally {
      setBusy(false);
    }
  }

  async function join(event?: FormEvent, watch = false) {
    event?.preventDefault();
    if (busy) return;
    const room = code.trim().toUpperCase();
    if (!room) {
      setError("Введите код комнаты");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const existingKey = localStorage.getItem(`seat-${room}`) ?? sessionStorage.getItem(`seat-${room}`) ?? "";
      const res = await fetch(`/api/rooms/${room}`, {
        method: "POST",
        headers: { "content-type": "application/json", ...roomAuthHeaders(existingKey) },
        body: JSON.stringify({ type: watch ? "watch" : "join", name, seatKey: existingKey || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error === "Свободных мест нет" ? "Свободных мест нет. Можно войти зрителем." : data.error ?? "Не удалось войти");
        return;
      }
      localStorage.setItem(`seat-${room}`, data.seatKey);
      sessionStorage.setItem(`seat-${room}`, data.seatKey);
      router.push(`/room/${room}`);
    } catch {
      setError("Не удалось войти");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="lobby">
      <div className="lobby-stage">
        <header className="lobby-crest">
          <div className="lobby-crest-ship"><CrestShip /></div>
          <p className="lobby-kicker">Неофициальная цифровая партия</p>
          <h1>Гавань <span>1800</span></h1>
          <p className="lobby-crest-sub">Настольная игра</p>
        </header>

        <section className="lobby-panel">
          <div className="lobby-modes">
            <button type="button" className="lobby-mode lobby-mode-create" onClick={() => create(false)} disabled={busy}>
              <span className="lobby-mode-icon"><FactoryIcon /></span>
              <strong>Создать игру</strong>
              <span>Новая комната для вас и друзей</span>
            </button>
            <button type="button" className="lobby-mode lobby-mode-bots" onClick={() => create(true)} disabled={busy}>
              <span className="lobby-mode-icon"><ShipIcon /></span>
              <strong>Играть с ботами</strong>
              <span>Сразу начать против выбранных ботов</span>
            </button>
          </div>

          <form className="lobby-join" onSubmit={join}>
            <div className="lobby-join-label">
              <PeopleIcon />
              <span>Войти в комнату</span>
            </div>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Код комнаты"
              aria-label="Код комнаты"
              autoCapitalize="characters"
              autoComplete="off"
              maxLength={12}
            />
            <button type="submit" className="lobby-join-go" disabled={busy} aria-label="Войти в комнату">
              <span aria-hidden="true">›</span>
            </button>
            <button type="button" className="lobby-join-watch" disabled={busy} onClick={() => void join(undefined, true)}>
              Смотреть как зритель
            </button>
          </form>

          <div className="lobby-setup">
            <label className="lobby-field">
              <span><PersonIcon /> Игрок (ваше имя)</span>
              <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Имя" maxLength={24} />
            </label>
            <label className="lobby-field">
              <span><SeatIcon /> Количество мест</span>
              <select value={count} onChange={(e) => changeCount(Number(e.target.value))} aria-label="Число мест">
                <option value={2}>2 места</option>
                <option value={3}>3 места</option>
                <option value={4}>4 места</option>
              </select>
            </label>
            <label className="lobby-field">
              <span>Боты</span>
              <select value={bots} onChange={(e) => setBots(Number(e.target.value))} aria-label="Число ботов">
                {Array.from({ length: count }, (_, value) => (
                  <option key={value} value={value}>{value === 0 ? "Без ботов" : value === 1 ? "1 бот" : `${value} бота`}</option>
                ))}
              </select>
            </label>
            <label className="lobby-field">
              <span>Таймер хода</span>
              <select value={turnLimitSec} onChange={(e) => setTurnLimitSec(Number(e.target.value))} aria-label="Таймер хода">
                {TURN_LIMITS.map((seconds) => (
                  <option key={seconds} value={seconds}>{seconds ? turnLimitLabel(seconds) : "Без таймера"}</option>
                ))}
              </select>
            </label>
          </div>

          {error && <p className="lobby-error" role="alert">{error}</p>}
          {busy && <p className="lobby-busy">Открываем стол…</p>}

          <nav className="lobby-nav" aria-label="Разделы">
            <button type="button" onClick={() => setPanel("rules")}><BookIcon /><span>Правила</span></button>
            <button type="button" onClick={() => setPanel("about")}><CubeIcon /><span>Об игре</span></button>
            <Link href="/icons"><ImageIcon /><span>Иконки</span></Link>
            <button type="button" onClick={() => setPanel("settings")}><GearIcon /><span>Настройки</span></button>
          </nav>
        </section>
      </div>

      {panel && (
        <div className="lobby-overlay" onClick={() => setPanel(null)}>
          <section className="lobby-dialog" role="dialog" aria-modal="true" aria-labelledby="lobby-dialog-title" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="lobby-dialog-close" onClick={() => setPanel(null)} aria-label="Закрыть">×</button>
            {panel === "rules" && (
              <>
                <h2 id="lobby-dialog-title">Правила</h2>
                <p>Партия идёт за столом на 2–4 места. Ботов можно не добавлять или выбрать, сколько их сядет за стол. Пустые места остаются свободными, пока создатель не начнёт партию. Первый игрок выбирается случайно. В свой ход сыграйте карту жителя или возьмите карты, затем развивайте остров.</p>
                <ul>
                  <li>Производства на острове дают товары, если на плашке есть рабочий.</li>
                  <li>Товары тратятся на стройку, торговлю, корабли и карты жителей.</li>
                  <li>Первый игрок получает 0 золота, каждый следующий по кругу — на 1 золото больше.</li>
                  <li>При покупке товара у другого игрока продавец получает 1 золото. Если товар произведён фиолетовой постройкой инженера, продавец получает 2 золота.</li>
                  <li>Жителей можно нанимать и улучшать: фермеры, рабочие, ремесленники, инженеры, инвесторы.</li>
                  <li>На стартовые руки не приходят карты с бонусом фиолетовых рабочих.</li>
                  <li>Корабли исследуют новые острова, возят товары и помогают в экспедициях.</li>
                  <li>В конце партии считают очки влияния: жители, задания, золото, экспедиции и особые постройки.</li>
                </ul>
              </>
            )}
            {panel === "about" && (
              <>
                <h2 id="lobby-dialog-title">Об игре</h2>
                <p>Гавань 1800 — неофициальная онлайн-партия по мотивам индустриальной настольной игры. Карты, острова и оформление сделаны заново.</p>
                <p>Создайте комнату и передайте код друзьям или сразу начните партию против выбранного числа ботов. Место за столом хранится в этом браузере, отдельный вход не нужен.</p>
              </>
            )}
            {panel === "settings" && (
              <>
                <h2 id="lobby-dialog-title">Настройки</h2>
                <label className="lobby-field">
                  <span><PersonIcon /> Имя игрока</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} />
                </label>
                <label className="lobby-field">
                  <span><SeatIcon /> Мест за столом</span>
                  <select value={count} onChange={(e) => changeCount(Number(e.target.value))}>
                    <option value={2}>2 места</option>
                    <option value={3}>3 места</option>
                    <option value={4}>4 места</option>
                  </select>
                </label>
                <label className="lobby-field">
                  <span>Боты</span>
                  <select value={bots} onChange={(e) => setBots(Number(e.target.value))}>
                    {Array.from({ length: count }, (_, value) => (
                      <option key={value} value={value}>{value === 0 ? "Без ботов" : value === 1 ? "1 бот" : `${value} бота`}</option>
                    ))}
                  </select>
                </label>
                <label className="lobby-field">
                  <span>Таймер хода</span>
                  <select value={turnLimitSec} onChange={(e) => setTurnLimitSec(Number(e.target.value))}>
                    {TURN_LIMITS.map((seconds) => (
                      <option key={seconds} value={seconds}>{seconds ? turnLimitLabel(seconds) : "Без таймера"}</option>
                    ))}
                  </select>
                </label>
                <p>Имя, число мест, боты и таймер запоминаются в этом браузере и подставляются при следующем входе.</p>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
