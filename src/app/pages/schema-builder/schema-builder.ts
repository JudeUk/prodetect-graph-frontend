import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { RouterLink } from '@angular/router';

import { SchemaService } from '../../core/services/schema.services';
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

  institutionId = 'demo-bank';

  entityName = '';
  entityLabel = '';

  fields: FieldDefinition[] = [
    {
      name: 'customerId',
      label: 'Customer ID',
      type: 'STRING',
      required: true,
      unique: true
    }
  ];

  relationships: RelationshipDefinition[] = [];

  schemas: EntitySchema[] = [];

  saving = false;
  loading = false;
  successMessage = '';
  errorMessage = '';

  ngOnInit(): void {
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
}