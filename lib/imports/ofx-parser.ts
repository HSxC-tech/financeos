export type ParsedOfxRow = {
  date: Date;
  amount: number;
  description: string;
  history: string;
  externalId: string | null;
  balanceAfter: number | null;
  raw: Record<string, string>;
  valid: boolean;
  errors: string[];
};

export type ParsedOfxResult = {
  rows: ParsedOfxRow[];
  ledgerBalance: number | null;
  currency: string;
};

export function parseOfx(ofxContent: string): ParsedOfxResult {
  if (!ofxContent || ofxContent.trim().length === 0) {
    throw new Error("Arquivo OFX vazio.");
  }

  if (ofxContent.length > 1024 * 1024) {
    throw new Error("Arquivo OFX excede o tamanho máximo permitido de 1 MB.");
  }

  const stmtTrnRegex = /<STMTTRN>([\s\S]*?)(?:<\/STMTTRN>|(?=<STMTTRN>|<\/BANKTRANLIST>))/gi;
  const rows: ParsedOfxRow[] = [];

  let match: RegExpExecArray | null;
  while ((match = stmtTrnRegex.exec(ofxContent)) !== null) {
    const block = match[1];

    const getTagValue = (tagName: string): string => {
      const tagRegex = new RegExp(`<${tagName}>([^<\r\n]+)`, "i");
      const m = tagRegex.exec(block);
      return m ? m[1].trim() : "";
    };

    const trnAmtStr = getTagValue("TRNAMT");
    const dtPostedStr = getTagValue("DTPOSTED");
    const fitId = getTagValue("FITID") || null;
    const name = getTagValue("NAME");
    const memo = getTagValue("MEMO");

    const errors: string[] = [];
    const amount = parseFloat(trnAmtStr);
    if (isNaN(amount)) {
      errors.push("Valor numérico de transação inválido no OFX.");
    }

    let date = new Date();
    if (dtPostedStr && dtPostedStr.length >= 8) {
      const year = parseInt(dtPostedStr.slice(0, 4), 10);
      const month = parseInt(dtPostedStr.slice(4, 6), 10) - 1;
      const day = parseInt(dtPostedStr.slice(6, 8), 10);
      date = new Date(Date.UTC(year, month, day, 12, 0, 0));
    } else {
      errors.push("Data da transação (DTPOSTED) inválida no OFX.");
    }

    const description = name || memo || "Transação OFX";
    const history = memo || name || "";

    rows.push({
      date,
      amount,
      description,
      history,
      externalId: fitId,
      balanceAfter: null,
      raw: { TRNAMT: trnAmtStr, DTPOSTED: dtPostedStr, FITID: fitId ?? "", NAME: name, MEMO: memo },
      valid: errors.length === 0,
      errors,
    });
  }

  if (rows.length === 0) {
    throw new Error("Nenhuma transação válida encontrada no arquivo OFX.");
  }

  let ledgerBalance: number | null = null;
  const balAmtRegex = /<LEDGERBAL>[\s\S]*?<BALAMT>([^<\r\n]+)/i;
  const balMatch = balAmtRegex.exec(ofxContent);
  if (balMatch) {
    const balVal = parseFloat(balMatch[1].trim());
    if (!isNaN(balVal)) ledgerBalance = balVal;
  }

  return {
    rows,
    ledgerBalance,
    currency: "BRL",
  };
}
