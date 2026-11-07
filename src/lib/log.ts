/**
 * Tek satir JSON log'u (stdout). Konteynerde `docker compose logs` ciktisi
 * dogrudan log toplayiciya verilebilsin diye bicim sabittir.
 * Seviye LOG_LEVEL ile ayarlanir: debug < info < warn < error (varsayilan info).
 */

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 } as const;

export type LogLevel = keyof typeof LEVELS;

function configuredLevel(): number {
  const raw = (process.env.LOG_LEVEL ?? "info").toLowerCase();
  return raw in LEVELS ? LEVELS[raw as LogLevel] : LEVELS.info;
}

/** Hata nesneleri JSON.stringify ile bos obje olur; mesaj ve yigin ayrica cikarilir. */
function serializeError(err: unknown): Record<string, unknown> {
  if (err instanceof Error) {
    return { message: err.message, name: err.name, stack: err.stack };
  }
  return { message: String(err) };
}

function emit(level: LogLevel, message: string, fields?: Record<string, unknown>): void {
  if (LEVELS[level] < configuredLevel()) return;

  const entry: Record<string, unknown> = {
    time: new Date().toISOString(),
    level,
    message,
    ...fields,
  };
  if (fields?.err !== undefined) entry.err = serializeError(fields.err);

  const line = JSON.stringify(entry);
  if (level === "error" || level === "warn") console.error(line);
  else console.log(line);
}

export const log = {
  debug: (message: string, fields?: Record<string, unknown>) => emit("debug", message, fields),
  info: (message: string, fields?: Record<string, unknown>) => emit("info", message, fields),
  warn: (message: string, fields?: Record<string, unknown>) => emit("warn", message, fields),
  error: (message: string, fields?: Record<string, unknown>) => emit("error", message, fields),
};
