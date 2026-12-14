import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of } from 'rxjs';

import { App } from './app';
import { AuthService } from './core/services/auth.service';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            isAuthenticated: signal(true),
            role: 'INSTITUTION_ADMIN',
            identity: signal({
              userId: 'user-1',
              role: 'INSTITUTION_ADMIN',
              institutionId: 'demo-bank'
            }),
            logout: () => of(void 0)
          }
        }
      ]
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the monitoring and configuration navigation', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const navigation = compiled.querySelector('nav')?.textContent ?? '';

    expect(navigation).toContain('Rules');
    expect(navigation).toContain('Alerts');
    expect(navigation).toContain('Entity Relationships');
  });
});
