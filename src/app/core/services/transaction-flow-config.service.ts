import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { TransactionFlowConfiguration } from '../../models/transaction-flow-config.model';

@Injectable({
  providedIn: 'root'
})
export class TransactionFlowConfigService {
  private http = inject(HttpClient);
  private apiUrl = 'http://localhost:8080/api/transaction-flows';

  list(institutionId: string): Observable<TransactionFlowConfiguration[]> {
    return this.http.get<TransactionFlowConfiguration[]>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}`
    );
  }
}
