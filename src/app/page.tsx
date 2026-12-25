"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

function seatKey() {
  const key = "harbor-seat";
  const existing = localStorage.getItem(key) ?? sessionStorage.getItem(key);
  if (existing) return existing;
  const created = crypto.randomUUID();
  localStorage.setItem(key, created);
  sessionStorage.setItem(key, created);
  return created;
}

export default function HomePage() {
  const router = useRouter();
  const [name, setName] = useState("Игрок");
  const [count, setCount] = useState(3);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  async function create(botsOnly: boolean) {
    setError("");
    const res = await fetch("/api/rooms", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, playerCount: count, seatKey: seatKey() }),
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error ?? "Не удалось создать комнату");
    localStorage.setItem(`seat-${data.code}`, data.seatKey);
    sessionStorage.setItem(`seat-${data.code}`, data.seatKey);
    if (botsOnly) {
      await fetch(`/api/rooms/${data.code}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: "start", seatKey: data.seatKey }),
      });
    }
    router.push(`/room/${data.code}`);
  }

  async function join() {
    setError("");
    const room = code.trim().toUpperCase();
    const res = await fetch(`/api/rooms/${room}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: "join", name, seatKey: seatKey() }),
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error ?? "Не удалось войти");
    localStorage.setItem(`seat-${room}`, data.seatKey);
    sessionStorage.setItem(`seat-${room}`, data.seatKey);
    router.push(`/room/${room}`);
  }

  return (
    <main className="wrap">
      <section className="hero">
        <p className="muted">Неофициальная цифровая партия</p>
        <h1>Гавань 1800</h1>
        <p>Онлайн-стол на 2–4 места. Пустые места занимают боты. Правила следуют индустриальной настольной игре: производство, торговля, карты жителей, острова и подсчёт влияния. Карты и оформление свои.</p>
        <div className="row" style={{ marginTop: 16 }}>
          <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Имя" />
          <select value={count} onChange={(e) => setCount(Number(e.target.value))} aria-label="Число мест">
            <option value={2}>2 места</option>
            <option value={3}>3 места</option>
            <option value={4}>4 места</option>
          </select>
          <button onClick={() => create(true)}>Играть с ботами</button>
          <button onClick={() => create(false)}>Создать комнату</button>
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Код комнаты" aria-label="Код комнаты" />
          <button onClick={join}>Войти</button>
        </div>
        {error && <p className="error">{error}</p>}
        <p style={{ marginTop: 16 }}><a href="/cards">Колода зелёных и синих</a> · <a href="/cards/advanced">Колода красных, фиолетовых и бирюзовых</a> · <a href="/cards/new-world">Колода жителей Нового Света</a> · <a href="/tiles">Острова Старого и Нового Света</a> · <a href="/objectives">Колода заданий</a> · <a href="/icons">Иконки</a></p>
      </section>
    </main>
  );
}
