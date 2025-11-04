export type UserRole = 'ADMIN' | 'USER';

export type User = {
  id: string;
  email: string;             // único
  firstName: string;
  lastName: string;
  phone?: string;            // 8 dígitos
  dpi?: string;              // 13 dígitos opcional
  role: UserRole;
  active: boolean;           // login solo si true
  passwordHash: string;      // bcrypt
  createdAt: string;
  updatedAt: string;
};
