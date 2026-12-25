"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function DeckAccessPage() {
  const router = useRouter();
  const [key, setKey] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const res = await fetch("/api/deck-access", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key }),
    });
    if (!res.ok) {
      setError("Нет доступа");
      return;
    }
    router.push("/cards");
  }

  return (
    <main className="wrap">
      <section className="hero">
        <h1>Доступ к колодам</h1>
        <form className="row" onSubmit={submit}>
          <input
            type="password"
            value={key}
            onChange={(event) => setKey(event.target.value)}
            aria-label="Ключ доступа"
            autoComplete="current-password"
          />
          <button type="submit">Открыть</button>
        </form>
        {error && <p className="error">{error}</p>}
      </section>
    </main>
  );
}
