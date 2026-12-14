import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree
} from '@angular/router';

import { AuthService } from '../services/auth.service';
import { roleGuard } from './auth.guard';

describe('roleGuard', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            isBrowser: true,
            role: 'INSTITUTION_ADMIN'
          }
        }
      ]
    });
  });

  it('allows an Institution Admin to access an institution-admin route', () => {
    const route = {
      data: { roles: ['INSTITUTION_ADMIN'] }
    } as unknown as ActivatedRouteSnapshot;
    const state = {} as RouterStateSnapshot;

    const result = TestBed.runInInjectionContext(
      () => roleGuard(route, state)
    );

    expect(result).toBe(true);
  });

  it('redirects an Institution Admin away from a Super Admin route', () => {
    const route = {
      data: { roles: ['PRODETECT_SUPER_ADMIN'] }
    } as unknown as ActivatedRouteSnapshot;
    const state = {} as RouterStateSnapshot;

    const result = TestBed.runInInjectionContext(
      () => roleGuard(route, state)
    );

    expect(result instanceof UrlTree).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree))
      .toBe('/schemas');
  });
});
