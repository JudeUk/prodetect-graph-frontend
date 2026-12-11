import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import {
  EntitySchema,
  SchemaRequest
} from '../../models/schema.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class SchemaService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiBaseUrl}/api/schemas`;

  createSchema(schema: SchemaRequest): Observable<EntitySchema> {
    return this.http.post<EntitySchema>(this.apiUrl, schema);
  }

  getSchemas(institutionId: string): Observable<EntitySchema[]> {
    const params = new HttpParams()
      .set('institutionId', institutionId);

    return this.http.get<EntitySchema[]>(this.apiUrl, { params });
  }

  deleteSchema(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}