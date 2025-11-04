// src/types/product.ts
export type ProductStatus = 'ACTIVE' | 'INACTIVE';

export interface Product {
  id: string;
  sku: string;
  name: string;
  unit?: string;          // "unidad", "paquete", etc.
  priceGTQ: number;
  costGTQ: number;
  stockQty: number;
  minStock?: number;
  vatRate?: number;       // default 0.12
  barCode?: string;
  status: ProductStatus;

  // 🔹 Nueva relación a categorías (categories.json)
  categoryId?: string;

  // 🔹 Sólo lectura: el backend la “rellena” al hacer join con categories.json
  categoryName?: string;

  createdAt: string;
  updatedAt?: string;
}
