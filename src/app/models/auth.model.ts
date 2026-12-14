export type UserRole =
  | 'PRODETECT_SUPER_ADMIN'
  | 'INSTITUTION_ADMIN'
  | 'ANALYST';

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  userId: string;
  role: UserRole;
  institutionId: string | null;
}

export interface AuthIdentity {
  userId: string;
  role: UserRole;
  institutionId: string | null;
}

export interface UserResponse {
  id: string;
  institutionId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  role: UserRole;
  status: string;
  invitedAt?: string;
  activatedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}
