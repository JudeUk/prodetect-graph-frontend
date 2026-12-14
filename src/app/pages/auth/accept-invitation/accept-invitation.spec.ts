import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { routes } from '../../../app.routes';
import { authInterceptor } from '../../../core/interceptors/auth.interceptor';
import { AuthService } from '../../../core/services/auth.service';
import { environment } from '../../../../environments/environment';
import { AcceptInvitation } from './accept-invitation';

describe('account activation', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting()
      ]
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => http.verify());

  async function open(url = '/activate-account?token=test-token') {
    return harness.navigateByUrl(url, AcceptInvitation);
  }

  function setPasswords(component: AcceptInvitation, password: string, confirmation = password) {
    component.form.setValue({ password, confirmPassword: confirmation });
  }

  it('opens the public activation page directly and handles a missing token', async () => {
    const component = await open('/activate-account');
    harness.detectChanges();

    expect(harness.routeNativeElement?.textContent).toContain('Activate Your ProDetect Account');
    expect(harness.routeNativeElement?.textContent).toContain('missing its secure token');
    expect(harness.routeNativeElement?.querySelector('button[type="submit"]')?.hasAttribute('disabled')).toBe(true);
    component.submit();
    http.expectNone(`${environment.apiBaseUrl}/api/auth/activate-account`);
  });

  it('validates required fields, password policy and matching passwords', async () => {
    const component = await open();
    component.submit();
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Confirm your password');
    expect(harness.routeNativeElement?.textContent).toContain('at least 12 characters');

    setPasswords(component, 'short', 'different');
    component.submit();
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Passwords do not match');

    setPasswords(component, 'é'.repeat(37));
    component.submit();
    expect(component.form.controls.password.hasError('passwordPolicy')).toBe(true);
    setPasswords(component, ' '.repeat(12));
    component.submit();
    expect(component.form.controls.password.hasError('passwordPolicy')).toBe(true);
    http.expectNone(`${environment.apiBaseUrl}/api/auth/activate-account`);
  });

  it('toggles visibility of each password independently', async () => {
    await open();
    const buttons = harness.routeNativeElement?.querySelectorAll<HTMLButtonElement>('.password-toggle');
    const inputs = harness.routeNativeElement?.querySelectorAll<HTMLInputElement>('input');
    buttons?.[0].click();
    harness.detectChanges();
    expect(inputs?.[0].type).toBe('text');
    expect(inputs?.[1].type).toBe('password');
    buttons?.[1].click();
    harness.detectChanges();
    expect(inputs?.[1].type).toBe('text');
  });

  it('submits the token and password once, then offers sign in', async () => {
    const component = await open();
    setPasswords(component, 'A-secure-password!');
    component.submit();
    component.submit();
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Activating...');

    const request = http.expectOne(`${environment.apiBaseUrl}/api/auth/activate-account`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ token: 'test-token', password: 'A-secure-password!' });
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({ email: 'invited@example.test' });
    harness.detectChanges();
    expect(component.form.getRawValue()).toEqual({ password: '', confirmPassword: '' });
    expect(harness.routeNativeElement?.textContent).toContain('activated successfully');
    const login = harness.routeNativeElement?.querySelector<HTMLAnchorElement>('a[href="/login"]');
    expect(login).toBeTruthy();
    login?.click();
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/login');
  });

  it.each([
    'Invitation token is invalid.',
    'Invitation token is expired, revoked, or already used.',
    'User is no longer awaiting invitation acceptance.'
  ])('shows a safe invitation error for %s', async message => {
    const component = await open();
    setPasswords(component, 'A-secure-password!');
    component.submit();
    http.expectOne(`${environment.apiBaseUrl}/api/auth/activate-account`)
      .flush({ error: message }, { status: 400, statusText: 'Bad Request' });
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('invalid, expired, revoked or already used');
    expect(harness.routeNativeElement?.textContent).not.toContain(message);
    expect(component.submitting).toBe(false);
  });

  it('does not redirect a public activation request on unauthorized responses', async () => {
    const auth = TestBed.inject(AuthService);
    auth.accessToken.set('existing-session');
    auth.isAuthenticated.set(true);
    const component = await open();
    setPasswords(component, 'A-secure-password!');
    component.submit();
    const request = http.expectOne(`${environment.apiBaseUrl}/api/auth/activate-account`);
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(TestBed.inject(Router).url).toBe('/activate-account?token=test-token');
    expect(component.errorMessage).toContain('invitation');
    expect(auth.isAuthenticated()).toBe(true);
  });

  it('reports server failure without exposing backend details', async () => {
    const component = await open();
    setPasswords(component, 'A-secure-password!');
    component.submit();
    http.expectOne(`${environment.apiBaseUrl}/api/auth/activate-account`)
      .error(new ProgressEvent('error'));
    expect(component.errorMessage).toContain('try again later');
  });

  it('preserves the legacy invitation route', async () => {
    const component = await open('/accept-invitation?token=legacy-token');
    expect(component.token).toBe('legacy-token');
  });
});
