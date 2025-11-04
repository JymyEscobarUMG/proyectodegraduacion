export type DocKind = 'AR' | 'AP';
export type DocStatus = 'OPEN' | 'CLOSED' | 'PARTIAL';

export interface DocBase {
  id: string;
  kind: DocKind;              // 'AR' o 'AP'
  ref: string;                // ej. FAC-1001
  date: string;               // YYYY-MM-DD
  partyId: string;            // clienteId o proveedorId
  currency: 'GTQ'|'USD';
  amount: number;             // monto total
  applied: number;            // cuánto se ha aplicado
  balance: number;            // amount - applied
  status: DocStatus;
  arAccount?: string;         // p.ej. 1.2.01 (para AR)
  apAccount?: string;         // p.ej. 2.1.01 (para AP)
  revAccount?: string;        // ingresos (AR)
  expAccount?: string;        // gastos/inventario (AP)
  memo?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Application {
  id: string;
  docId: string;              // al que se aplica
  date: string;
  ref: string;
  amount: number;
  cashAccount: string;        // caja/banco usado
  createdAt: string;
}
