import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';

import { EntityRelationshipService } from '../../core/services/entity-relationship.service';
import { SchemaService } from '../../core/services/schema.services';
import { AuthService } from '../../core/services/auth.service';
import {
  EntitySchema,
  FieldDefinition,
  RelationshipDefinition
} from '../../models/schema.model';

@Component({
  selector: 'app-relationships',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './relationships.html',
  styleUrl: './relationships.scss'
})
export class Relationships implements OnInit {
  private relationshipService = inject(EntityRelationshipService);
  private schemaService = inject(SchemaService);
  private changeDetector = inject(ChangeDetectorRef);
  private auth = inject(AuthService);

  institutionId = '';
  schemas: EntitySchema[] = [];
  relationships: RelationshipDefinition[] = [];
  fieldsByEntity = new Map<string, FieldDefinition[]>();

  form: RelationshipDefinition = this.createEmptyDefinition();
  editingName: string | null = null;
  loading = false;
  saving = false;
  errorMessage = '';
  successMessage = '';

  ngOnInit(): void {
    this.institutionId = this.auth.institutionId ?? '';
    this.loadSchemas();
  }

  get sourceFields(): FieldDefinition[] {
    return this.fieldsByEntity.get(this.form.sourceEntity) ?? [];
  }

  get targetFields(): FieldDefinition[] {
    const sourceField = this.sourceFields.find(
      field => field.name === this.form.sourceField
    );

    return (this.fieldsByEntity.get(this.form.targetEntity) ?? [])
      .filter(field =>
        field.unique &&
        sourceField &&
        field.type.toLowerCase() === sourceField.type.toLowerCase()
      );
  }

  loadSchemas(): void {
    this.loading = true;
    this.errorMessage = '';

    this.schemaService.getSchemas(this.institutionId).subscribe({
      next: (schemas) => {
        this.schemas = schemas;
        this.fieldsByEntity.clear();

        try {
          for (const schema of schemas) {
            this.fieldsByEntity.set(schema.name, this.parseFields(schema));
          }
        } catch (error) {
          this.errorMessage = error instanceof Error
            ? error.message
            : 'Could not read entity schema fields.';
          this.loading = false;
          this.changeDetector.markForCheck();
          return;
        }

        this.loadRelationships();
      },
      error: (error) => {
        this.errorMessage = this.getErrorMessage(
          error,
          'Could not load entity schemas.'
        );
        this.loading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  private loadRelationships(): void {
    this.loading = true;

    if (this.schemas.length === 0) {
      this.relationships = [];
      this.loading = false;
      this.changeDetector.markForCheck();
      return;
    }

    forkJoin(this.schemas.map(schema =>
      this.relationshipService.list(this.institutionId, schema.name)
    )).subscribe({
      next: (groups) => {
        this.relationships = groups.flat();
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        this.errorMessage = this.getErrorMessage(
          error,
          'Could not load relationship definitions.'
        );
        this.loading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  onSourceChanged(): void {
    this.form.sourceField = '';
    this.form.targetField = '';
  }

  onTargetChanged(): void {
    this.form.targetField = '';
  }

  onSourceFieldChanged(): void {
    this.form.targetField = '';
  }

  editRelationship(definition: RelationshipDefinition): void {
    this.form = { ...definition };
    this.editingName = definition.name;
    this.errorMessage = '';
    this.successMessage = '';
  }

  cancelEdit(): void {
    this.resetForm();
  }

  saveRelationship(): void {
    this.errorMessage = '';
    this.successMessage = '';

    if (
      !this.form.sourceEntity ||
      !this.form.name.trim() ||
      !this.form.targetEntity ||
      !this.form.sourceField ||
      !this.form.targetField
    ) {
      this.errorMessage = 'Complete all relationship fields.';
      return;
    }

    if (!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(this.form.name.trim())) {
      this.errorMessage =
        'Use a relationship name starting with a letter and containing only letters, numbers, or underscores (up to 64 characters).';
      return;
    }

    const definition: RelationshipDefinition = {
      ...this.form,
      sourceEntity: this.form.sourceEntity,
      name: this.form.name.trim()
    };

    this.saving = true;
    const request = this.editingName
      ? this.relationshipService.update(
          this.institutionId,
          definition.sourceEntity,
          definition
        )
      : this.relationshipService.create(
          this.institutionId,
          definition.sourceEntity,
          definition
        );

    request.subscribe({
      next: () => {
        this.successMessage = this.editingName
          ? 'Relationship updated.'
          : 'Relationship created.';
        this.saving = false;
        this.resetForm();
        this.loadRelationships();
      },
      error: (error) => {
        this.errorMessage = this.getErrorMessage(
          error,
          'Could not save the relationship.'
        );
        this.saving = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  deleteRelationship(definition: RelationshipDefinition): void {
    const confirmed = confirm(
      `Delete "${definition.name}"? This also removes graph edges created from this relationship definition.`
    );

    if (!confirmed) {
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';
    this.relationshipService.delete(
      this.institutionId,
      definition.sourceEntity,
      definition.name
    ).subscribe({
      next: () => {
        this.relationships = this.relationships.filter(
          existing =>
            existing.sourceEntity !== definition.sourceEntity ||
            existing.name !== definition.name
        );
        this.successMessage = 'Relationship deleted.';
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        this.errorMessage = this.getErrorMessage(
          error,
          'Could not delete the relationship.'
        );
        this.changeDetector.markForCheck();
      }
    });
  }

  fieldLabel(entityName: string, fieldName: string): string {
    const field = this.fieldsByEntity.get(entityName)
      ?.find(candidate => candidate.name === fieldName);
    return field ? `${field.label} (${field.name})` : fieldName;
  }

  private parseFields(schema: EntitySchema): FieldDefinition[] {
    const parsed: unknown = JSON.parse(schema.fieldsJson);
    if (
      !Array.isArray(parsed) ||
      parsed.some(field =>
        typeof field !== 'object' ||
        field === null ||
        typeof field.name !== 'string' ||
        typeof field.label !== 'string' ||
        typeof field.type !== 'string' ||
        typeof field.unique !== 'boolean'
      )
    ) {
      throw new Error(`Could not read fields for entity "${schema.name}".`);
    }

    return parsed as FieldDefinition[];
  }

  private createEmptyDefinition(): RelationshipDefinition {
    return {
      sourceEntity: '',
      name: '',
      targetEntity: '',
      sourceField: '',
      targetField: ''
    };
  }

  private resetForm(): void {
    this.form = this.createEmptyDefinition();
    this.editingName = null;
    this.changeDetector.markForCheck();
  }

  private getErrorMessage(error: unknown, fallback: string): string {
    if (typeof error !== 'object' || error === null || !('error' in error)) {
      return fallback;
    }

    const detail = error.error;
    if (typeof detail !== 'object' || detail === null) {
      return fallback;
    }

    if ('message' in detail && typeof detail.message === 'string') {
      return detail.message;
    }
    if ('error' in detail && typeof detail.error === 'string') {
      return detail.error;
    }

    return fallback;
  }
}
