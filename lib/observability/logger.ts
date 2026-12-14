import { redactValue } from "./redaction";

type LogLevel = "info" | "warn" | "error";

export function logEvent(level: LogLevel, message: string, metadata: Record<string, unknown> = {}) {
  const entry = {
    level,
    message,
    metadata: redactValue(metadata),
    timestamp: new Date().toISOString(),
  };

  if (level === "error") {
    console.error(JSON.stringify(entry));
    return;
  }

  if (level === "warn") {
    console.warn(JSON.stringify(entry));
    return;
  }

  console.info(JSON.stringify(entry));
}
