import { decodeCsv, getCsvDelimiter, getCsvHeaders, inferColumnMapping, parseMappedCsv, type CsvColumnMapping, type ParsedMappedCsvRow } from "@/lib/imports/csv-parser";
import { ofxStatementImporter } from "./ofx-statement-importer";

export type ImportedFile = { name: string; mimeType?: string; content: ArrayBuffer };

export type ParsedStatement = {
  format: "csv" | "ofx";
  delimiter?: string;
  headers?: string[];
  suggestedMapping?: CsvColumnMapping;
  rows: ParsedMappedCsvRow[];
  ledgerBalance?: number | null;
};

export interface StatementImporter {
  canHandle(file: ImportedFile): boolean;
  parse(file: ImportedFile, mapping?: CsvColumnMapping): ParsedStatement;
}

export const csvStatementImporter: StatementImporter = {
  canHandle: (file) => file.name.toLowerCase().endsWith(".csv") || file.mimeType === "text/csv",
  parse: (file, mapping) => {
    const content = decodeCsv(file.content);
    const headers = getCsvHeaders(content);
    const suggestedMapping = inferColumnMapping(headers);
    return { format: "csv", delimiter: getCsvDelimiter(content), headers, suggestedMapping, rows: parseMappedCsv(content, mapping || suggestedMapping) };
  },
};

export const statementImporters: StatementImporter[] = [csvStatementImporter, ofxStatementImporter];

export function resolveStatementImporter(file: ImportedFile): StatementImporter {
  const importer = statementImporters.find((imp) => imp.canHandle(file));
  if (!importer) {
    throw new Error("Formato de arquivo não suportado. Envie um arquivo CSV ou OFX válido.");
  }
  return importer;
}
