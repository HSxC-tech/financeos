import { parseOfx } from "./ofx-parser";
import type { ImportedFile, ParsedStatement, StatementImporter } from "./statement-importer";

export const ofxStatementImporter: StatementImporter = {
  canHandle: (file: ImportedFile) =>
    file.name.toLowerCase().endsWith(".ofx") || (file.mimeType?.includes("ofx") ?? false),
  parse: (file: ImportedFile): ParsedStatement => {
    const text = new TextDecoder("utf-8").decode(file.content);
    const parsedOfx = parseOfx(text);

    return {
      format: "ofx",
      rows: parsedOfx.rows.map((r, index) => ({
        date: r.date,
        amount: r.amount,
        description: r.description,
        history: r.history,
        externalId: r.externalId,
        balanceAfter: r.balanceAfter,
        raw: r.raw,
        rowNumber: index + 1,
        valid: r.valid,
        errors: r.errors,
      })),
      ledgerBalance: parsedOfx.ledgerBalance,
    };
  },
};
