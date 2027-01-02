"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { CHAT_TEXT_LIMIT } from "@/game/social";
import type { ChatMessage } from "@/game/types";

const CHAT_EMOJI = ["😀", "😂", "👍", "👎", "❤️", "🎉", "👏", "🔥", "⚓", "🚢"];

export function isOwnMessage(message: ChatMessage, seat: number | null, spectatorId: number | null) {
  return seat !== null ? message.seat === seat : spectatorId !== null && message.spectatorId === spectatorId;
}

export function RoomChat({
  messages,
  seat,
  spectatorId = null,
  canSend,
  onSend,
}: {
  messages: ChatMessage[];
  seat: number | null;
  spectatorId?: number | null;
  canSend: boolean;
  onSend: (text: string) => Promise<boolean>;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const lastId = messages[messages.length - 1]?.id ?? 0;

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    list.scrollTop = list.scrollHeight;
  }, [messages.length, lastId]);

  function addEmoji(emoji: string) {
    setText((current) => `${current}${emoji}`.slice(0, CHAT_TEXT_LIMIT));
  }

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    const next = text.replace(/\s+/g, " ").trim();
    if (!next || busy || !canSend) return;
    setBusy(true);
    const ok = await onSend(next);
    setBusy(false);
    if (ok) setText("");
  }

  return (
    <div className="room-chat">
      <div className="room-chat-list" ref={listRef} aria-live="polite">
        {messages.length === 0 && <p className="room-chat-empty">Пока тихо. Напишите первое сообщение.</p>}
        {messages.map((message) => (
          <div key={message.id} className={`room-chat-line${isOwnMessage(message, seat, spectatorId) ? " mine" : ""}`}>
            <b>{message.name}{message.spectatorId != null && " (зритель)"}</b>
            <span>{message.text}</span>
          </div>
        ))}
      </div>
      {canSend ? (
        <form className="room-chat-form" onSubmit={submit}>
          <div className="room-chat-emoji" role="group" aria-label="Смайлики">
            {CHAT_EMOJI.map((emoji) => (
              <button
                key={emoji}
                type="button"
                className="room-chat-emoji-btn"
                onClick={() => addEmoji(emoji)}
                disabled={busy}
                aria-label={`Добавить ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
          <div className="room-chat-compose">
            <input
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={CHAT_TEXT_LIMIT}
              placeholder="Сообщение"
              aria-label="Сообщение в чат"
              disabled={busy}
            />
            <button type="submit" disabled={busy || !text.trim()}>Отправить</button>
          </div>
        </form>
      ) : (
        <p className="room-chat-empty">Займите место или войдите зрителем, чтобы писать в чат.</p>
      )}
    </div>
  );
}
