export type DC = 'D' | 'C';
export type CurrencyCode = 'GTQ' | 'USD';

export interface JournalLine {
  accountCode: string;     // ej: "1.1.01"
  dc: DC;                  // D = Débito, C = Crédito
  amount: number;          // > 0
}

export interface JournalEntry {
  id: string;
  date: string;            // YYYY-MM-DD
  reference: string;       // alfanum
  memo?: string;
  currency: CurrencyCode;  // GTQ por defecto
  lines: JournalLine[];    // suma(D) == suma(C)
  createdAt: string;
  updatedAt?: string;
}
