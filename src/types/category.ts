export type CategoryStatus = 'ACTIVE' | 'INACTIVE';
export interface Category {
  id: string;
  code: string;
  name: string;
  status: CategoryStatus;
  createdAt: string;
  updatedAt?: string;
}
