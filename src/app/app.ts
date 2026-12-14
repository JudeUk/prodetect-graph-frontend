import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

import { AuthService } from './core/services/auth.service';

@Component({
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  readonly auth = inject(AuthService);
  private router = inject(Router);
  readonly authPage = signal(this.isAuthPage(this.router.url));
  readonly logoutError = signal('');

  constructor() {
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe(event => {
      this.authPage.set(this.isAuthPage(event.urlAfterRedirects));
    });
  }

  logout(): void {
    this.logoutError.set('');
    this.auth.logout().subscribe({
      next: () => {
        void this.router.navigate(['/login']);
      },
      error: (error) => {
        this.logoutError.set(
          error?.error?.error ||
          error?.error?.message ||
          'Logout failed. Please try again.'
        );
      }
    });
  }

  private isAuthPage(url: string): boolean {
    return [
      '/login',
      '/activate-account',
      '/accept-invitation',
      '/forgot-password',
      '/reset-password'
    ].some(path => url.startsWith(path));
  }
}
