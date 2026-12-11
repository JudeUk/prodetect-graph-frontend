import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { RelationshipDefinition } from '../../models/schema.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class EntityRelationshipService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiBaseUrl}/api/relationships`;

  list(
    institutionId: string,
    sourceEntity: string
  ): Observable<RelationshipDefinition[]> {
    return this.http.get<RelationshipDefinition[]>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}/${encodeURIComponent(sourceEntity)}`
    );
  }

  create(
    institutionId: string,
    sourceEntity: string,
    definition: RelationshipDefinition
  ): Observable<RelationshipDefinition> {
    return this.http.post<RelationshipDefinition>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}/${encodeURIComponent(sourceEntity)}`,
      definition
    );
  }

  update(
    institutionId: string,
    sourceEntity: string,
    definition: RelationshipDefinition
  ): Observable<RelationshipDefinition> {
    return this.http.put<RelationshipDefinition>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}/${encodeURIComponent(sourceEntity)}/${encodeURIComponent(definition.name)}`,
      definition
    );
  }

  delete(
    institutionId: string,
    sourceEntity: string,
    relationshipName: string
  ): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}/${encodeURIComponent(sourceEntity)}/${encodeURIComponent(relationshipName)}`
    );
  }
}
