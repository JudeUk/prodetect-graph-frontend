import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { UserResponse } from '../../models/auth.model';
import { InviteUserRequest } from '../../models/user.model';

@Injectable({ providedIn: 'root' })
export class UserService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiBaseUrl}/api/users`;

  list(): Observable<UserResponse[]> {
    return this.http.get<UserResponse[]>(this.apiUrl);
  }

  invite(request: InviteUserRequest): Observable<UserResponse> {
    return this.http.post<UserResponse>(
      `${this.apiUrl}/invitations`,
      request
    );
  }

  setStatus(userId: string, status: 'ACTIVE' | 'DEACTIVATED'): Observable<UserResponse> {
    return this.http.patch<UserResponse>(
      `${this.apiUrl}/${encodeURIComponent(userId)}/status`,
      { status }
    );
  }

  resendInvitation(userId: string): Observable<void> {
    return this.http.post<void>(
      `${this.apiUrl}/${encodeURIComponent(userId)}/invitation/resend`,
      {}
    );
  }

  revokeInvitation(userId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/${encodeURIComponent(userId)}/invitation`
    );
  }
}
