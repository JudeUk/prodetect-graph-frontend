import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { RuleService } from '../../core/services/rule.service';
import { RuleTestService } from '../../core/services/rule-test.service';
import { SchemaService } from '../../core/services/schema.services';
import { TransactionFlowConfigService } from '../../core/services/transaction-flow-config.service';
import { AuthService } from '../../core/services/auth.service';
import { RuleTestResult, TransactionRule } from '../../models/rule.model';
import {
  TransactionFlowConfiguration,
  TransactionFlowField,
  TransactionFlowMappings,
  TransactionFlowParticipant
} from '../../models/transaction-flow-config.model';
import { EntitySchema, FieldDefinition } from '../../models/schema.model';

interface SampleField {
  name: string;
  label: string;
  type: string;
  required: boolean;
}

interface EntitySample {
  role: string;
  entityType: string;
  required: boolean;
  entityId: string;
  properties: SampleField[];
  values: Record<string, string>;
}

@Component({
  selector: 'app-rule-test',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './rule-test.html',
  styleUrl: './rule-test.scss'
})
export class RuleTest implements OnInit {
  private route = inject(ActivatedRoute);
  private ruleService = inject(RuleService);
  private ruleTestService = inject(RuleTestService);
  private flowService = inject(TransactionFlowConfigService);
  private schemaService = inject(SchemaService);
  private changeDetector = inject(ChangeDetectorRef);
  private auth = inject(AuthService);

  institutionId = '';
  ruleId = '';
  rule: TransactionRule | null = null;
  flows: TransactionFlowConfiguration[] = [];
  selectedFlowName = '';
  sampleFields: SampleField[] = [];
  sample: Record<string, string> = {};
  entitySamples: EntitySample[] = [];
  result: RuleTestResult | null = null;
  loading = true;
  testing = false;
  errorMessage = '';

  private fieldsByEntity = new Map<string, FieldDefinition[]>();

  ngOnInit(): void {
    this.institutionId = this.auth.institutionId ?? '';
    this.ruleId = this.route.snapshot.paramMap.get('ruleId') ?? '';
    this.ruleService.get(this.institutionId, this.ruleId).subscribe({
      next: (rule) => {
        this.rule = rule;
        forkJoin({
          flows: this.flowService.list(this.institutionId),
          schemas: this.schemaService.getSchemas(this.institutionId)
        }).subscribe({
          next: ({ flows, schemas }) => {
            this.flows = rule.flowName
              ? flows.filter(flow => flow.name === rule.flowName)
              : flows;
            try {
              this.parseSchemas(schemas);
            } catch (error) {
              this.failLoad(error, 'Could not read entity schema fields.');
              return;
            }
            if (this.flows.length > 0) {
              this.selectedFlowName = rule.flowName ?? this.flows[0].name;
              this.onFlowChanged();
            }
            this.loading = false;
            this.changeDetector.markForCheck();
          },
          error: (error) => this.failLoad(
            error,
            'Could not load transaction flow configurations.'
          )
        });
      },
      error: (error) => this.failLoad(error, 'Could not load this rule.')
    });
  }

  onFlowChanged(): void {
    const flow = this.flows.find(item => item.name === this.selectedFlowName);
    if (!flow) {
      this.sampleFields = [];
      this.sample = {};
      return;
    }

    try {
      const mappings = JSON.parse(flow.mappingsJson) as TransactionFlowMappings;
      const customFields = JSON.parse(flow.fieldsJson) as TransactionFlowField[];
      const participants = flow.participantsJson
        ? JSON.parse(flow.participantsJson) as TransactionFlowParticipant[]
        : [];
      const mappedFields: SampleField[] = [
        { name: mappings.transactionId, label: 'Transaction ID', type: 'STRING', required: false },
        { name: mappings.sourceEntityId, label: `${flow.sourceEntityType} entity ID`, type: 'STRING', required: true },
        { name: mappings.targetEntityId, label: `${flow.targetEntityType} entity ID`, type: 'STRING', required: true },
        { name: mappings.amount, label: 'Amount', type: 'NUMBER', required: false },
        { name: mappings.currency, label: 'Currency', type: 'STRING', required: false },
        { name: mappings.transactionDate, label: 'Transaction date', type: 'DATE', required: false },
        ...[
          { key: 'status', label: 'Status', type: 'STRING' },
          { key: 'channel', label: 'Channel', type: 'STRING' },
          { key: 'reference', label: 'Reference', type: 'STRING' }
        ].filter(item => mappings[item.key as keyof TransactionFlowMappings])
          .map(item => ({
            name: mappings[item.key as keyof TransactionFlowMappings] as string,
            label: item.label,
            type: item.type,
            required: false
          })),
        ...customFields.map(field => ({
          name: field.name,
          label: field.label,
          type: field.type.toUpperCase(),
          required: field.required
        }))
      ];

      const uniqueFields = new Map<string, SampleField>();
      for (const field of mappedFields) {
        if (field.name) {
          const current = uniqueFields.get(field.name);
          uniqueFields.set(field.name, current
            ? { ...current, required: current.required || field.required }
            : field);
        }
      }
      this.sampleFields = [...uniqueFields.values()];
      this.sample = Object.fromEntries(
        this.sampleFields.map(field => [field.name, this.sample[field.name] ?? ''])
      );
      this.entitySamples = participants
        .filter(participant =>
          !['source', 'destination'].includes(participant.role.toLowerCase())
        )
        .map(participant => {
          const schemaFields = this.fieldsByEntity.get(participant.entityType) ?? [];
          const properties = participant.properties
            .map(property => {
              const field = schemaFields.find(item => item.name === property.name);
              return field
                ? {
                    name: field.name,
                    label: field.label,
                    type: field.type.toUpperCase(),
                    required: property.required
                  }
                : null;
            })
            .filter((field): field is SampleField => field !== null);
          return {
            role: participant.role,
            entityType: participant.entityType,
            required: participant.required,
            entityId: '',
            properties,
            values: Object.fromEntries(
              properties.map(field => [field.name, ''])
            )
          };
        });
      this.result = null;
      this.errorMessage = '';
    } catch {
      this.errorMessage = 'Could not read the selected transaction flow mappings or fields.';
      this.sampleFields = [];
    }
  }

  runTest(): void {
    this.errorMessage = '';
    this.result = null;
    const flow = this.flows.find(item => item.name === this.selectedFlowName);
    if (!flow) {
      this.errorMessage = 'Select a transaction flow.';
      return;
    }

    const requiredFields = this.sampleFields.filter(field =>
      field.required && !this.sample[field.name]?.trim()
    );
    if (requiredFields.length) {
      this.errorMessage = `Enter ${requiredFields.map(field => field.label).join(' and ')}.`;
      return;
    }

    const transaction: Record<string, unknown> = {};
    try {
      for (const field of this.sampleFields) {
        const raw = this.sample[field.name];
        if (!raw) continue;
        if (field.type === 'NUMBER') {
          const number = Number(raw);
          if (!Number.isFinite(number)) {
            throw new Error(`${field.label} must be a valid number.`);
          }
          transaction[field.name] = number;
        } else if (field.type === 'BOOLEAN') {
          transaction[field.name] = raw.toLowerCase() === 'true';
        } else {
          transaction[field.name] = raw;
        }
      }
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'Check the sample data.';
      return;
    }

    const entities: Record<string, unknown> = {};
    for (const sample of this.entitySamples) {
      if (!sample.entityId.trim()) {
        if (sample.required) {
          this.errorMessage =
            `Enter an entity ID for required participant "${sample.role}".`;
          return;
        }
        continue;
      }

      const properties: Record<string, unknown> = {};
      try {
        for (const field of sample.properties) {
          const raw = sample.values[field.name];
          if (!raw) {
            if (field.required) {
              throw new Error(
                `Enter ${field.label} for participant "${sample.role}".`
              );
            }
            continue;
          }
          properties[field.name] = this.parseValue(raw, field);
        }
      } catch (error) {
        this.errorMessage =
          error instanceof Error ? error.message : 'Check participant values.';
        return;
      }

      entities[sample.role] = {
        entityType: sample.entityType,
        entityId: sample.entityId.trim(),
        properties
      };
    }

    this.testing = true;
    this.ruleTestService.test(
      this.institutionId,
      this.ruleId,
      flow.name,
      transaction,
      Object.keys(entities).length ? entities : undefined
    ).subscribe({
      next: (result) => {
        this.result = result;
        this.testing = false;
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        this.errorMessage = this.getErrorMessage(
          error,
          'Rule test failed. Check the sample and confirm its source and target entity IDs exist.'
        );
        this.testing = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  private parseSchemas(schemas: EntitySchema[]): void {
    this.fieldsByEntity.clear();
    for (const schema of schemas) {
      const parsed: unknown = JSON.parse(schema.fieldsJson);
      if (!Array.isArray(parsed)) {
        throw new Error(`Could not read fields for "${schema.label}".`);
      }
      this.fieldsByEntity.set(schema.name, parsed as FieldDefinition[]);
    }
  }

  private parseValue(raw: string, field: SampleField): unknown {
    if (field.type === 'NUMBER') {
      const number = Number(raw);
      if (!Number.isFinite(number)) {
        throw new Error(`${field.label} must be a valid number.`);
      }
      return number;
    }
    if (field.type === 'BOOLEAN') {
      return raw.toLowerCase() === 'true';
    }
    return raw;
  }

  private failLoad(error: unknown, fallback: string): void {
    this.errorMessage = this.getErrorMessage(error, fallback);
    this.loading = false;
    this.changeDetector.markForCheck();
  }

  private getErrorMessage(error: unknown, fallback: string): string {
    if (typeof error !== 'object' || error === null || !('error' in error)) {
      return fallback;
    }
    const detail = error.error;
    if (typeof detail !== 'object' || detail === null) return fallback;
    if ('message' in detail && typeof detail.message === 'string') {
      return detail.message;
    }
    if ('error' in detail && typeof detail.error === 'string') {
      return detail.error;
    }
    return fallback;
  }
}
