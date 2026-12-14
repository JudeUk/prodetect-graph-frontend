import {
  HttpErrorResponse,
  HttpInterceptorFn
} from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

import { AuthService, PUBLIC_ACTIVATION_REQUEST } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const isPublicActivation = request.context.get(PUBLIC_ACTIVATION_REQUEST);
  const token = isPublicActivation ? null : auth.accessToken();
  const authenticatedRequest = token
    ? request.clone({
        setHeaders: { Authorization: `Bearer ${token}` }
      })
    : request;

  return next(authenticatedRequest).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && auth.isBrowser && !isPublicActivation) {
        auth.handleUnauthorized();
      }
      return throwError(() => error);
    })
  );
};
