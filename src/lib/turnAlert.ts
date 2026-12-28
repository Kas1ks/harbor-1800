let permissionAsked = false;
let activeNote: Notification | null = null;

export function awayFromGame() {
  if (typeof document === "undefined") return false;
  return document.hidden || !document.hasFocus();
}

export function armTurnAlert() {
  if (typeof window === "undefined" || permissionAsked || !("Notification" in window)) return;
  permissionAsked = true;
  if (Notification.permission === "default") void Notification.requestPermission();
}

export function clearTurnAlert() {
  activeNote?.close();
  activeNote = null;
}

export function showTurnAlert() {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted" || !awayFromGame()) return;
  clearTurnAlert();
  const note = new Notification("Твой ход", {
    body: "Гавань 1800 ждёт тебя. Нажми, чтобы вернуться в игру.",
    tag: "harbor-your-turn",
    requireInteraction: true,
  });
  note.onclick = () => {
    window.focus();
    note.close();
    if (activeNote === note) activeNote = null;
  };
  note.onclose = () => {
    if (activeNote === note) activeNote = null;
  };
  activeNote = note;
}
