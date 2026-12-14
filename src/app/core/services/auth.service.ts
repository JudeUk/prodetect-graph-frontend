import { HttpClient, HttpContext, HttpContextToken } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  AuthIdentity,
  AuthResponse,
  UserResponse,
  UserRole
} from '../../models/auth.model';

interface StoredSession {
  token: string;
  identity: AuthIdentity;
}

export const PUBLIC_ACTIVATION_REQUEST = new HttpContextToken(() => false);

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private platformId = inject(PLATFORM_ID);
  private apiUrl = `${environment.apiBaseUrl}/api/auth`;
  private storageKey = 'prodetect.auth';

  readonly identity = signal<AuthIdentity | null>(null);
  readonly accessToken = signal<string | null>(null);
  readonly isAuthenticated = signal(false);

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.restoreSession();
    }
  }

  get role(): UserRole | null {
    return this.identity()?.role ?? null;
  }

  get institutionId(): string | null {
    return this.identity()?.institutionId ?? null;
  }

  get isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, {
      email,
      password
    }).pipe(tap(response => this.storeSession(response)));
  }

  logout(): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/logout`, {}).pipe(
      tap(() => this.clearSession())
    );
  }

  acceptInvitation(token: string, password: string): Observable<UserResponse> {
    return this.http.post<UserResponse>(
      `${this.apiUrl}/activate-account`,
      { token, password },
      { context: new HttpContext().set(PUBLIC_ACTIVATION_REQUEST, true) }
    );
  }

  requestPasswordReset(email: string): Observable<void> {
    return this.http.post<void>(
      `${this.apiUrl}/password-reset/request`,
      { email }
    );
  }

  confirmPasswordReset(token: string, password: string): Observable<void> {
    return this.http.post<void>(
      `${this.apiUrl}/password-reset/confirm`,
      { token, password }
    );
  }

  handleUnauthorized(): void {
    this.clearSession();
    void this.router.navigate(['/login'], {
      queryParams: { returnUrl: this.router.url }
    });
  }

  clearSession(): void {
    this.identity.set(null);
    this.accessToken.set(null);
    this.isAuthenticated.set(false);

    if (isPlatformBrowser(this.platformId)) {
      sessionStorage.removeItem(this.storageKey);
    }
  }

  private storeSession(response: AuthResponse): void {
    const identity: AuthIdentity = {
      userId: response.userId,
      role: response.role,
      institutionId: response.institutionId
    };

    this.identity.set(identity);
    this.accessToken.set(response.accessToken);
    this.isAuthenticated.set(true);

    if (isPlatformBrowser(this.platformId)) {
      sessionStorage.setItem(
        this.storageKey,
        JSON.stringify({ token: response.accessToken, identity })
      );
    }
  }

  private restoreSession(): void {
    const stored = sessionStorage.getItem(this.storageKey);
    if (!stored) {
      return;
    }

    try {
      const session = JSON.parse(stored) as StoredSession;
      if (!session.token || !session.identity?.role) {
        this.clearSession();
        return;
      }
      this.accessToken.set(session.token);
      this.identity.set(session.identity);
      this.isAuthenticated.set(true);
    } catch (error) {
      console.warn('Could not restore the ProDetect session.', error);
      this.clearSession();
    }
  }
}
