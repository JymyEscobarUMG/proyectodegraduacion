export type AccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE';

export interface Account {
  id: string;
  code: string;
  name: string;
  type: AccountType;
  parentCode?: string | null;
  active: boolean;
}

export interface Party {
  id: string;
  nit: string;
  name: string;
  status: 'ACTIVE' | 'INACTIVE';
  kind: 'CUSTOMER' | 'SUPPLIER';
}

export interface BudgetLine {
  id: string;
  year: number;
  costCenter: string;
  accountCode: string;
  amount: number;
}

export interface TransactionLine {
  accountCode: string;
  dc: 'D' | 'C';
  amount: number;
}

export interface JournalEntry {
  id: string;
  date: string;
  reference: string;
  currency?: string;
  memo?: string;
  lines: TransactionLine[];
}

export interface Invoice {
  id: string;
  kind: 'AR' | 'AP';
  partyId: string;
  date: string;
  dueDate?: string;
  currency: string;
  reference: string;
  amount: number;
  status: 'OPEN' | 'PAID' | 'VOID';
  accountCode: string;
  applications?: { date: string; amount: number; reference?: string }[];
}

export type CustomerProfile = 'NORMAL' | 'MOROSO' | 'PROBLEMATICO' | 'IMPORTANTE';
export interface Customer {
  id: string;
  nit: string;               // 8 dígitos
  firstName: string;
  lastName: string;
  email: string;             // nombre.apellido@{gmail,outlook}.com
  phone: string;             // 8 dígitos
  status: 'ACTIVE' | 'INACTIVE';   // soft-delete
  profile: CustomerProfile;        // etiqueta (moroso, importante, etc.)
  creditBalance: number;     // crédito a favor
  kind: 'CUSTOMER';
  createdAt: string;
}
