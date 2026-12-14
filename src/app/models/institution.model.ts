export type InstitutionType =
  | 'BANK'
  | 'FINTECH'
  | 'PAYMENT_SERVICE_PROVIDER'
  | 'OTHER';

export type InstitutionStatus = 'ACTIVE' | 'PENDING' | 'SUSPENDED';

export interface Institution {
  id: string;
  name: string;
  institutionType: InstitutionType;
  country: string;
  officialEmail: string;
  contactPerson: string;
  status: InstitutionStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface InstitutionRequest {
  name: string;
  institutionType: InstitutionType;
  country: string;
  officialEmail: string;
  contactPerson: string;
  status: InstitutionStatus;
}

export interface InstitutionAdminRequest {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
}
