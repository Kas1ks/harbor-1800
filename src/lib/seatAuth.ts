export function newSeatKey() {
  return crypto.randomUUID();
}

export function readSeatKey(request: Request, body?: { seatKey?: unknown }) {
  const header = request.headers.get("authorization") ?? "";
  if (header.toLowerCase().startsWith("bearer ")) return header.slice(7).trim();
  const named = request.headers.get("x-seat-key")?.trim() ?? "";
  if (named) return named;
  if (typeof body?.seatKey === "string") return body.seatKey;
  return "";
}

export function roomAuthHeaders(seatKey: string): HeadersInit {
  return seatKey ? { authorization: `Bearer ${seatKey}` } : {};
}
