import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import {
  TransactionFlowConfiguration,
  TransactionFlowRequest
} from '../../models/transaction-flow-config.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class TransactionFlowConfigService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiBaseUrl}/api/transaction-flows`;

  list(institutionId: string): Observable<TransactionFlowConfiguration[]> {
    return this.http.get<TransactionFlowConfiguration[]>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}`
    );
  }

  create(
    request: TransactionFlowRequest
  ): Observable<TransactionFlowConfiguration> {
    return this.http.post<TransactionFlowConfiguration>(
      this.apiUrl,
      request
    );
  }
}
