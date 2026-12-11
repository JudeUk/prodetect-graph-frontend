
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import {
  TransactionFlowResponse
} from '../../models/transaction-flow.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class TransactionFlowService {

  private http = inject(HttpClient);

  private apiUrl = `${environment.apiBaseUrl}/api/transactions/flow`;

  investigate(
    institutionId: string,
    entityType: string,
    entityId: string,
    direction: string = 'BOTH',
    depth: number = 3,
    limit: number = 100
  ): Observable<TransactionFlowResponse> {

    const params = new HttpParams()
      .set('direction', direction)
      .set('depth', depth)
      .set('limit', limit);

    return this.http.get<TransactionFlowResponse>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}/${encodeURIComponent(entityType)}/${encodeURIComponent(entityId)}`,
      { params }
    );
  }
}
