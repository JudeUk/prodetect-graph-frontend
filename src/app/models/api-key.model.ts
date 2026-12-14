export interface ApiKeySummary {
  id: string;
  name: string;
  keyPrefix: string;
  status: string;
  createdAt?: string;
  lastUsedAt?: string;
}

export interface ApiKeyResponse extends ApiKeySummary {
  key: string;
}
