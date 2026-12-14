const sensitiveKeyPattern = /(token|secret|password|authorization|api[_-]?key|credential)/i;
const financialKeyPattern = /(description|memo|historico|histórico|rawData|payload)/i;

export function redactValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactValue);

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => {
        if (sensitiveKeyPattern.test(key)) return [key, "[REDACTED]"];
        if (financialKeyPattern.test(key)) return [key, "[FINANCIAL_DATA_REDACTED]"];
        return [key, redactValue(entry)];
      })
    );
  }

  return value;
}
