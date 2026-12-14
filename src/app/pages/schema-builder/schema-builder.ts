import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { RouterLink } from '@angular/router';

import { SchemaService } from '../../core/services/schema.services';
import { AuthService } from '../../core/services/auth.service';
import {
  EntitySchema,
  FieldDefinition,
  RelationshipDefinition,
  SchemaRequest
} from '../../models/schema.model';

@Component({
  selector: 'app-schema-builder',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './schema-builder.html',
  styleUrl: './schema-builder.scss'
})
export class SchemaBuilder implements OnInit {

  private schemaService = inject(SchemaService);
  private changeDetector = inject(ChangeDetectorRef);
  private auth = inject(AuthService);

  institutionId = '';

  entityName = '';
  entityLabel = '';

  fields: FieldDefinition[] = [
    {
      name: '',
      label: '',
      type: 'STRING',
      required: true,
      unique: true
    }
  ];

  relationships: RelationshipDefinition[] = [];

  schemas: EntitySchema[] = [];
  private fieldsByEntity = new Map<string, FieldDefinition[]>();

  saving = false;
  loading = false;
  successMessage = '';
  errorMessage = '';

  ngOnInit(): void {
    this.institutionId = this.auth.institutionId ?? '';
    this.loadSchemas();
  }

  addField(): void {
    this.fields.push({
      name: '',
      label: '',
      type: 'STRING',
      required: false,
      unique: false
    });
  }

  removeField(index: number): void {
    this.fields.splice(index, 1);
  }

  addRelationship(): void {
    this.relationships.push({
      sourceEntity: this.entityName.trim(),
      name: '',
      targetEntity: '',
      sourceField: '',
      targetField: ''
    });
  }

  removeRelationship(index: number): void {
    this.relationships.splice(index, 1);
  }

  onTargetEntityChanged(relationship: RelationshipDefinition): void {
    relationship.targetField = '';
  }

  onSourceFieldChanged(relationship: RelationshipDefinition): void {
    relationship.targetField = '';
  }

  getTargetFields(
    relationship: RelationshipDefinition
  ): FieldDefinition[] {
    const sourceField = this.fields.find(
      field => field.name === relationship.sourceField
    );

    if (!sourceField) {
      return [];
    }

    return (this.fieldsByEntity.get(relationship.targetEntity) ?? [])
      .filter(field =>
        field.unique &&
        field.type.toLowerCase() === sourceField.type.toLowerCase()
      );
  }

  saveSchema(): void {
    this.successMessage = '';
    this.errorMessage = '';

    if (!this.entityName.trim() || !this.entityLabel.trim()) {
      this.errorMessage = 'Enter an entity name and label.';
      return;
    }

    if (!this.fields.length ||
        this.fields.some(field =>
          !field.name.trim() ||
          !field.label.trim() ||
          !field.type.trim()
        )) {
      this.errorMessage = 'Complete all field definitions.';
      return;
    }

    const fieldNames = this.fields.map(field =>
      field.name.trim().toLowerCase()
    );

    if (new Set(fieldNames).size !== fieldNames.length) {
      this.errorMessage = 'Field names must be unique.';
      return;
    }

    if (this.relationships.some(rel =>
      !rel.name.trim() ||
      !rel.targetEntity.trim() ||
      !rel.sourceField.trim() ||
      !rel.targetField.trim()
    )) {
      this.errorMessage = 'Complete all relationship definitions.';
      return;
    }

    const request: SchemaRequest = {
      institutionId: this.institutionId,
      name: this.entityName.trim(),
      label: this.entityLabel.trim(),
      fields: this.fields,
      relationships: this.relationships.map(relationship => ({
        ...relationship,
        sourceEntity: this.entityName.trim()
      }))
    };

    this.saving = true;

    this.schemaService.createSchema(request).subscribe({
      next: () => {
        this.successMessage = 'Entity schema created successfully!';
        this.entityName = '';
        this.entityLabel = '';
        this.fields = [];
        this.relationships = [];
        this.saving = false;
        this.changeDetector.markForCheck();
        this.loadSchemas();
      },
      error: (error) => {
        this.errorMessage =
          error.error?.error || 'Could not save entity schema.';
        this.saving = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  loadSchemas(): void {
    this.loading = true;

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

        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: () => {
        this.errorMessage = 'Could not load entity schemas.';
        this.loading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  getFieldCount(schema: EntitySchema): number {
    try {
      return JSON.parse(schema.fieldsJson).length;
    } catch {
      return 0;
    }
  }

  private parseFields(schema: EntitySchema): FieldDefinition[] {
    const parsed: unknown = JSON.parse(schema.fieldsJson);

    if (!Array.isArray(parsed)) {
      throw new Error(`Fields for ${schema.label} are not a valid list.`);
    }

    return parsed as FieldDefinition[];
  }
}