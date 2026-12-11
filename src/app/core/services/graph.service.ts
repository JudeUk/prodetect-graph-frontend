
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { GraphResponse } from '../../models/graph.model';

@Injectable({
  providedIn: 'root'
})
export class GraphService {

  private http = inject(HttpClient);
  private apiUrl = 'http://localhost:8080/api/graph';

  investigateEntity(
    institutionId: string,
    entityType: string,
    entityId: string,
    depth: number = 2
  ): Observable<GraphResponse> {

    const params = new HttpParams().set('depth', depth);

    const url =
      `${this.apiUrl}/${encodeURIComponent(institutionId)}` +
      `/${encodeURIComponent(entityType)}` +
      `/${encodeURIComponent(entityId)}`;

    return this.http.get<GraphResponse>(url, { params });
  }

  expandEntity(
    institutionId: string,
    entityType: string,
    entityId: string,
    depth: number = 1
  ): Observable<GraphResponse> {

    const params = new HttpParams().set('depth', depth);

    const url =
      `${this.apiUrl}/expand/${encodeURIComponent(institutionId)}` +
      `/${encodeURIComponent(entityType)}` +
      `/${encodeURIComponent(entityId)}`;

    return this.http.get<GraphResponse>(url, { params });
  }
}
