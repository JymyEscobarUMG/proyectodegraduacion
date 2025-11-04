// ---- Tipos y utilidades tipadas para COA ----
export const CLASSES = ['ASSET','LIABILITY','EQUITY','REVENUE','EXPENSE'] as const;
export type AccountClass = typeof CLASSES[number];

export type NormalBalance = 'DEBIT' | 'CREDIT';
export type TaxTag = 'VAT_PAYABLE' | 'VAT_CREDIT' | 'WITHHOLDING_ISR' | null;
export type CashflowTag = 'OPERATING' | 'INVESTING' | 'FINANCING' | null;
export type CurrencyCode = 'GTQ' | 'USD';

// Type guards
export function isAccountClass(x: unknown): x is AccountClass {
  return typeof x === 'string' && (CLASSES as readonly string[]).includes(x);
}
export function isNormalBalance(x: unknown): x is NormalBalance {
  return x === 'DEBIT' || x === 'CREDIT';
}

// Normal balance por clase (seguro para TS)
const DEFAULT_NB: Record<AccountClass, NormalBalance> = {
  ASSET: 'DEBIT',
  EXPENSE: 'DEBIT',
  LIABILITY: 'CREDIT',
  EQUITY: 'CREDIT',
  REVENUE: 'CREDIT',
};
export function defaultNormalBalance(c: AccountClass): NormalBalance {
  return DEFAULT_NB[c];
}

export interface Account {
  id: string;
  code: string;
  name: string;
  class: AccountClass;
  parentCode?: string;
  level: number;
  allowPosting: boolean;
  normalBalance: NormalBalance;
  currency?: CurrencyCode;
  isBank?: boolean;
  isCash?: boolean;
  isReconcilable?: boolean;
  requiresThird?: boolean;
  requiresCostCenter?: boolean;
  taxTag?: TaxTag;
  cashflowTag?: CashflowTag;
  status: 'ACTIVE' | 'INACTIVE';
  order?: number;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}
