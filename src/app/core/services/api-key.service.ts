import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { ApiKeyResponse, ApiKeySummary } from '../../models/api-key.model';

@Injectable({ providedIn: 'root' })
export class ApiKeyService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiBaseUrl}/api/institutions`;

  list(institutionId: string): Observable<ApiKeySummary[]> {
    return this.http.get<ApiKeySummary[]>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}/api-keys`
    );
  }

  create(institutionId: string, name: string): Observable<ApiKeyResponse> {
    return this.http.post<ApiKeyResponse>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}/api-keys`,
      { name }
    );
  }

  revoke(institutionId: string, keyId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}/api-keys/${encodeURIComponent(keyId)}`
    );
  }
}
