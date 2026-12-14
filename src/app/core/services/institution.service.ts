import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  Institution,
  InstitutionAdminRequest,
  InstitutionRequest
} from '../../models/institution.model';
import { UserResponse } from '../../models/auth.model';

@Injectable({ providedIn: 'root' })
export class InstitutionService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiBaseUrl}/api/institutions`;

  list(): Observable<Institution[]> {
    return this.http.get<Institution[]>(this.apiUrl);
  }

  get(institutionId: string): Observable<Institution> {
    return this.http.get<Institution>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}`
    );
  }

  create(request: InstitutionRequest): Observable<Institution> {
    return this.http.post<Institution>(this.apiUrl, request);
  }

  update(
    institutionId: string,
    request: InstitutionRequest
  ): Observable<Institution> {
    return this.http.put<Institution>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}`,
      request
    );
  }

  setStatus(
    institutionId: string,
    status: string
  ): Observable<Institution> {
    return this.http.patch<Institution>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}/status`,
      { status }
    );
  }

  createFirstAdmin(
    institutionId: string,
    request: InstitutionAdminRequest
  ): Observable<UserResponse> {
    return this.http.post<UserResponse>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}/admins`,
      request
    );
  }
}
