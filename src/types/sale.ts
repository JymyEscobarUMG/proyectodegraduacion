export interface SaleLine {
  productId: string;
  sku: string;
  name: string;
  qty: number;
  unitPrice: number;
  lineTotal: number; // qty * unitPrice
}

export type SaleStatus = 'OPEN' | 'CLOSED' | 'CANCELED';

export interface Sale {
  id: string;
  number: string;           // FAC-2025-00001
  date: string;             // YYYY-MM-DD
  customerId: string;
  nit: string;              // 8 dígitos GT
  customerName: string;     // denormalizado
  currency: 'GTQ' | 'USD';
  lines: SaleLine[];
  subTotal: number;
  vatRate: number;          // 0.12
  vat: number;
  total: number;
  status: SaleStatus;
  createdAt: string;
  updatedAt?: string;
}
