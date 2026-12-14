export type ManagedUserRole = 'INSTITUTION_ADMIN' | 'ANALYST';

export interface InviteUserRequest {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  role: ManagedUserRole;
}
