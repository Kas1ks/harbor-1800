export class HttpError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function statusFor(error: unknown, fallback = 400): number {
  if (error instanceof HttpError) return error.status;
  if (error instanceof Error) {
    if (error.message === "Комната не найдена") return 404;
    if (error.message.includes("обновилась")) return 409;
    if (error.message === "Вы не за этим столом") return 403;
  }
  return fallback;
}

export function publicError(error: unknown, fallback: string): string {
  if (error instanceof HttpError) return error.message;
  if (error instanceof Error && error.message && !/database|postgres|econn|timeout|pglite/i.test(error.message)) {
    return error.message;
  }
  return fallback;
}
