import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { EntityRelationshipService } from '../../core/services/entity-relationship.service';
import { RuleService } from '../../core/services/rule.service';
import { SchemaService } from '../../core/services/schema.services';
import { TransactionFlowConfigService } from '../../core/services/transaction-flow-config.service';
import { AuthService } from '../../core/services/auth.service';
import {
  EntitySchema,
  FieldDefinition,
  RelationshipDefinition
} from '../../models/schema.model';
import {
  RuleCondition,
  RuleDataSource,
  RuleEntityRole,
  RuleOperator,
  RuleSeverity,
  TransactionRule,
  TransactionRuleRequest
} from '../../models/rule.model';
import {
  TransactionFlowConfiguration,
  TransactionFlowField,
  TransactionFlowParticipant
} from '../../models/transaction-flow-config.model';

type ConditionForm = FormGroup<{
  dataSource: FormControl<RuleDataSource>;
  field: FormControl<string>;
  operator: FormControl<RuleOperator>;
  valueInput: FormControl<string>;
  entityRole: FormControl<RuleEntityRole>;
  entityType: FormControl<string>;
  relationshipType: FormControl<string>;
}>;

interface FieldOption {
  name: string;
  label: string;
  type: string;
}

interface RelatedEntityOption {
  entityType: string;
  relationshipType: string;
}

const OPERATORS: RuleOperator[] = [
  'EQUALS',
  'NOT_EQUALS',
  'GREATER_THAN',
  'GREATER_THAN_OR_EQUAL',
  'LESS_THAN',
  'LESS_THAN_OR_EQUAL',
  'CONTAINS',
  'IN',
  'EXISTS',
  'NOT_EXISTS'
];

@Component({
  selector: 'app-rule-editor',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './rule-editor.html',
  styleUrl: './rule-editor.scss'
})
export class RuleEditor implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private ruleService = inject(RuleService);
  private schemaService = inject(SchemaService);
  private flowService = inject(TransactionFlowConfigService);
  private relationshipService = inject(EntityRelationshipService);
  private changeDetector = inject(ChangeDetectorRef);
  private auth = inject(AuthService);

  readonly severities: RuleSeverity[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
  readonly dataSources: RuleDataSource[] = ['TRANSACTION', 'ENTITY'];
  readonly operators = OPERATORS;

  form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    flowName: new FormControl('', { nonNullable: true }),
    severity: new FormControl<RuleSeverity>('MEDIUM', { nonNullable: true }),
    matchMode: new FormControl<'AND' | 'OR'>('AND', { nonNullable: true }),
    enabled: new FormControl(false, { nonNullable: true }),
    conditions: new FormArray<ConditionForm>([this.createConditionForm()])
  });

  institutionId = '';
  ruleId: string | null = null;
  flows: TransactionFlowConfiguration[] = [];
  schemas: EntitySchema[] = [];
  fieldsByEntity = new Map<string, FieldDefinition[]>();
  fieldsByFlow = new Map<string, TransactionFlowField[]>();
  participantsByFlow = new Map<string, TransactionFlowParticipant[]>();
  relationships: RelationshipDefinition[] = [];

  loading = true;
  saving = false;
  errorMessage = '';
  successMessage = '';

  get conditions(): ConditionForm[] {
    return this.form.controls.conditions.controls;
  }

  ngOnInit(): void {
    this.institutionId = this.auth.institutionId ?? '';
    this.ruleId = this.route.snapshot.paramMap.get('ruleId');
    this.loadReferences();
  }

  get transactionFields(): FieldOption[] {
    const activeFlows = this.form.controls.flowName.value
      ? this.flows.filter(flow => flow.name === this.form.controls.flowName.value)
      : this.flows;
    const standard: FieldOption[] = [
      { name: 'transactionId', label: 'Transaction ID', type: 'STRING' },
      { name: 'sourceEntityType', label: 'Source entity type', type: 'STRING' },
      { name: 'sourceEntityId', label: 'Source entity ID', type: 'STRING' },
      { name: 'targetEntityType', label: 'Target entity type', type: 'STRING' },
      { name: 'targetEntityId', label: 'Target entity ID', type: 'STRING' },
      { name: 'amount', label: 'Amount', type: 'NUMBER' },
      { name: 'currency', label: 'Currency', type: 'STRING' },
      { name: 'transactionDate', label: 'Transaction date', type: 'DATE' },
      { name: 'status', label: 'Status', type: 'STRING' },
      { name: 'channel', label: 'Channel', type: 'STRING' },
      { name: 'reference', label: 'Reference', type: 'STRING' },
      { name: 'flowName', label: 'Flow name', type: 'STRING' }
    ];
    const fields = new Map<string, FieldOption>(
      standard.map(field => [field.name, field])
    );
    const typesByName = new Map<string, Set<string>>();

    for (const flow of activeFlows) {
      for (const field of this.fieldsByFlow.get(flow.name) ?? []) {
        if (fields.has(field.name)) continue;
        const types = typesByName.get(field.name) ?? new Set<string>();
        types.add(field.type.toUpperCase());
        typesByName.set(field.name, types);
      }

    }

    for (const [fieldName, types] of typesByName) {
      if (types.size === 1) {
        const flowField = activeFlows
          .flatMap(flow => this.fieldsByFlow.get(flow.name) ?? [])
          .find(field => field.name === fieldName);
        if (flowField) {
          fields.set(fieldName, {
            name: flowField.name,
            label: flowField.label,
            type: flowField.type.toUpperCase()
          });
        }
      }
    }

    return [...fields.values()];
  }

  get entityRoles(): RuleEntityRole[] {
    const roles = new Set<RuleEntityRole>(['SOURCE', 'TARGET', 'RELATED']);

    for (const flow of this.activeFlows()) {
      for (const participant of this.participantsByFlow.get(flow.name) ?? []) {
        const role = participant.role.toUpperCase();
        roles.add(role === 'DESTINATION' ? 'TARGET' : role);
      }
    }

    return [...roles];
  }

  addCondition(): void {
    this.form.controls.conditions.push(this.createConditionForm());
  }

  removeCondition(index: number): void {
    if (this.conditions.length > 1) {
      this.form.controls.conditions.removeAt(index);
    }
  }

  onFlowChanged(): void {
    for (const condition of this.conditions) {
      const controls = condition.controls;
      if (controls.dataSource.value === 'TRANSACTION') {
        controls.field.setValue('');
        controls.valueInput.setValue('');
      } else {
        controls.entityType.setValue('');
        controls.field.setValue('');
        controls.relationshipType.setValue('');
        controls.valueInput.setValue('');
      }
    }
  }

  onDataSourceChanged(condition: ConditionForm): void {
    const controls = condition.controls;
    controls.field.setValue('');
    controls.valueInput.setValue('');
    controls.entityType.setValue('');
    controls.entityRole.setValue('SOURCE');
    controls.relationshipType.setValue('');
  }

  onEntityRoleChanged(condition: ConditionForm): void {
    const controls = condition.controls;
    controls.entityType.setValue('');
    controls.field.setValue('');
    controls.relationshipType.setValue('');
    controls.valueInput.setValue('');
  }

  onEntityChanged(condition: ConditionForm): void {
    const controls = condition.controls;
    controls.field.setValue('');
    controls.valueInput.setValue('');
    if (controls.entityRole.value === 'RELATED') {
      controls.relationshipType.setValue(
        this.relatedOptions(condition)
          .find(option => option.entityType === controls.entityType.value)
          ?.relationshipType ?? ''
      );
    }
  }

  onFieldChanged(condition: ConditionForm): void {
    condition.controls.valueInput.setValue('');
    if (!this.operatorsFor(condition).includes(condition.controls.operator.value)) {
      condition.controls.operator.setValue('EQUALS');
    }
  }

  getEntityTypes(condition: ConditionForm): string[] {
    const activeFlows = this.activeFlows();
    const role = condition.controls.entityRole.value;
    if (role === 'SOURCE') {
      return [...new Set(activeFlows.map(flow => flow.sourceEntityType))];
    }
    if (role === 'TARGET') {
      return [...new Set(activeFlows.map(flow => flow.targetEntityType))];
    }
    if (role === 'RELATED') {
      return [...new Set(this.relatedOptions(condition).map(option => option.entityType))];
    }
    return [...new Set(activeFlows.flatMap(flow =>
      (this.participantsByFlow.get(flow.name) ?? [])
        .filter(participant =>
          participant.role.toUpperCase() === role
        )
        .map(participant => participant.entityType)
    ))];
  }

  relatedOptions(condition: ConditionForm): RelatedEntityOption[] {
    const endpointEntities = new Set(
      this.activeFlows().flatMap(flow => [
        flow.sourceEntityType,
        flow.targetEntityType
      ])
    );
    const options: RelatedEntityOption[] = [];

    for (const definition of this.relationships) {
      if (endpointEntities.has(definition.sourceEntity)) {
        options.push({
          entityType: definition.targetEntity,
          relationshipType: definition.name
        });
      }
      if (endpointEntities.has(definition.targetEntity)) {
        options.push({
          entityType: definition.sourceEntity,
          relationshipType: definition.name
        });
      }
    }

    const entityType = condition.controls.entityType.value;
    return options.filter(option => !entityType || option.entityType === entityType);
  }

  relationshipTypes(condition: ConditionForm): string[] {
    const entityType = condition.controls.entityType.value;
    return [...new Set(this.relatedOptions(condition)
      .filter(option => option.entityType === entityType)
      .map(option => option.relationshipType))];
  }

  fieldsFor(condition: ConditionForm): FieldOption[] {
    const controls = condition.controls;
    if (controls.dataSource.value === 'TRANSACTION') {
      return this.transactionFields;
    }
    return (this.fieldsByEntity.get(controls.entityType.value) ?? []).map(field => ({
      name: field.name,
      label: field.label,
      type: field.type.toUpperCase()
    }));
  }

  operatorsFor(condition: ConditionForm): RuleOperator[] {
    const selectedField = condition.controls.field.value;
    const field = this.fieldsFor(condition)
      .find(option => option.name === selectedField);
    if (!field) return this.operators;

    return this.operators.filter(operator => {
      if (operator === 'CONTAINS') return field.type === 'STRING';
      if (
        ['GREATER_THAN', 'GREATER_THAN_OR_EQUAL', 'LESS_THAN', 'LESS_THAN_OR_EQUAL']
          .includes(operator)
      ) {
        return ['NUMBER', 'STRING', 'DATE'].includes(field.type);
      }
      return true;
    });
  }

  valueType(condition: ConditionForm): string {
    const selectedField = condition.controls.field.value;
    return this.fieldsFor(condition)
      .find(option => option.name === selectedField)?.type ?? 'STRING';
  }

  save(): void {
    this.errorMessage = '';
    this.successMessage = '';

    if (this.form.invalid) {
      this.errorMessage = 'Enter a rule name.';
      return;
    }
    if (this.flows.length === 0) {
      this.errorMessage = 'Configure a transaction flow before creating rules.';
      return;
    }
    if (this.conditions.length === 0) {
      this.errorMessage = 'Add at least one condition.';
      return;
    }

    let ruleConditions: RuleCondition[];
    try {
      ruleConditions = this.conditions.map(condition =>
        this.toRuleCondition(condition)
      );
    } catch (error) {
      this.errorMessage = error instanceof Error
        ? error.message
        : 'Check the rule conditions.';
      return;
    }

    const request: TransactionRuleRequest = {
      name: this.form.controls.name.value.trim(),
      flowName: this.form.controls.flowName.value || null,
      severity: this.form.controls.severity.value,
      matchMode: this.form.controls.matchMode.value,
      enabled: this.form.controls.enabled.value,
      conditions: ruleConditions
    };

    this.saving = true;
    const saveRequest = this.ruleId
      ? this.ruleService.update(this.institutionId, this.ruleId, request)
      : this.ruleService.create(this.institutionId, request);

    saveRequest.subscribe({
      next: (rule) => {
        this.saving = false;
        if (!this.ruleId) {
          this.router.navigate(['/rules', rule.id]);
        } else {
          this.successMessage = 'Rule saved.';
          this.changeDetector.markForCheck();
        }
      },
      error: (error) => {
        this.errorMessage = this.getErrorMessage(
          error,
          'Could not save the rule.'
        );
        this.saving = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  private loadReferences(): void {
    this.loading = true;
    forkJoin({
      flows: this.flowService.list(this.institutionId),
      schemas: this.schemaService.getSchemas(this.institutionId)
    }).subscribe({
      next: ({ flows, schemas }) => {
        this.flows = flows;
        this.schemas = schemas;

        try {
          for (const flow of flows) {
            const parsedFields: unknown = JSON.parse(flow.fieldsJson);
            if (!Array.isArray(parsedFields)) {
              throw new Error(`Could not read transaction fields for "${flow.name}".`);
            }
            this.fieldsByFlow.set(
              flow.name,
              parsedFields as TransactionFlowField[]
            );
            const parsedParticipants: unknown = flow.participantsJson
              ? JSON.parse(flow.participantsJson)
              : [];
            if (!Array.isArray(parsedParticipants)) {
              throw new Error(
                `Could not read participating entities for "${flow.name}".`
              );
            }
            this.participantsByFlow.set(
              flow.name,
              parsedParticipants as TransactionFlowParticipant[]
            );
          }
          for (const schema of schemas) {
            this.fieldsByEntity.set(
              schema.name,
              JSON.parse(schema.fieldsJson) as FieldDefinition[]
            );
          }
        } catch (error) {
          this.errorMessage = error instanceof Error
            ? error.message
            : 'Could not read the configured entity fields.';
          this.loading = false;
          this.changeDetector.markForCheck();
          return;
        }

        const relationshipRequests = schemas.map(schema =>
          this.relationshipService.list(this.institutionId, schema.name)
        );
        const definitions$ = relationshipRequests.length
          ? forkJoin(relationshipRequests)
          : null;

        if (definitions$) {
          definitions$.subscribe({
            next: (groups) => {
              this.relationships = groups.flat();
              this.loadRule();
            },
            error: (error) => this.finishLoadError(
              error,
              'Could not load entity relationship definitions.'
            )
          });
        } else {
          this.loadRule();
        }
      },
      error: (error) => this.finishLoadError(
        error,
        'Could not load transaction flows and entity schemas.'
      )
    });
  }

  private loadRule(): void {
    if (!this.ruleId) {
      this.loading = false;
      this.changeDetector.markForCheck();
      return;
    }

    this.ruleService.get(this.institutionId, this.ruleId).subscribe({
      next: (rule) => {
        try {
          const conditions = JSON.parse(rule.conditionsJson) as RuleCondition[];
          this.form.patchValue({
            name: rule.name,
            flowName: rule.flowName ?? '',
            severity: rule.severity,
            matchMode: rule.matchMode,
            enabled: rule.enabled
          });
          this.form.controls.conditions.clear();
          for (const condition of conditions) {
            this.form.controls.conditions.push(this.createConditionForm({
            dataSource: condition.dataSource,
            field: condition.field,
            operator: condition.operator,
            valueInput: Array.isArray(condition.value)
              ? condition.value.join(', ')
              : condition.value === null || condition.value === undefined
                ? ''
                : String(condition.value),
            entityRole: condition.entityRole ?? 'SOURCE',
            entityType: condition.entityType ?? '',
            relationshipType: condition.relationshipType ?? ''
            }));
          }
          if (this.conditions.length === 0) {
            this.form.controls.conditions.push(this.createConditionForm());
          }
        } catch {
          this.errorMessage = 'Could not read the saved rule conditions.';
        }
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: (error) => this.finishLoadError(error, 'Could not load this rule.')
    });
  }

  private toRuleCondition(condition: ConditionForm): RuleCondition {
    const controls = condition.controls;
    if (!controls.field.value) {
      throw new Error('Select a field for every condition.');
    }
    if (!this.operatorsFor(condition).includes(controls.operator.value)) {
      throw new Error(
        `${controls.operator.value} is not supported for the selected field.`
      );
    }

    const result: RuleCondition = {
      dataSource: controls.dataSource.value,
      field: controls.field.value,
      operator: controls.operator.value,
      value: this.parseValue(condition)
    };

    if (controls.dataSource.value === 'ENTITY') {
      if (!controls.entityType.value) {
        throw new Error('Select an entity type for every entity condition.');
      }
      result.entityType = controls.entityType.value;
      result.entityRole = controls.entityRole.value;
      if (controls.entityRole.value === 'RELATED') {
        if (!controls.relationshipType.value) {
          throw new Error('Select a relationship for every related-entity condition.');
        }
        result.relationshipType = controls.relationshipType.value;
      }
    }

    return result;
  }

  private parseValue(condition: ConditionForm): unknown {
    const controls = condition.controls;
    const operator = controls.operator.value;
    if (operator === 'EXISTS' || operator === 'NOT_EXISTS') {
      return null;
    }
    const raw = controls.valueInput.value.trim();
    if (!raw) {
      throw new Error('Enter a comparison value for every condition.');
    }

    const values = operator === 'IN'
      ? raw.split(',').map(value => value.trim()).filter(Boolean)
      : [raw];
    if (values.length === 0) {
      throw new Error('Enter at least one value for an IN condition.');
    }

    const parsed = values.map(value => {
      if (this.valueType(condition) === 'NUMBER') {
        const number = Number(value);
        if (!Number.isFinite(number)) {
          throw new Error(`"${value}" is not a valid number.`);
        }
        return number;
      }
      if (this.valueType(condition) === 'BOOLEAN') {
        if (!['true', 'false'].includes(value.toLowerCase())) {
          throw new Error('Enter true or false for a boolean condition.');
        }
        return value.toLowerCase() === 'true';
      }
      return value;
    });
    return operator === 'IN' ? parsed : parsed[0];
  }

  private activeFlows(): TransactionFlowConfiguration[] {
    return this.form.controls.flowName.value
      ? this.flows.filter(flow => flow.name === this.form.controls.flowName.value)
      : this.flows;
  }

  private createConditionForm(
    values?: Partial<RuleCondition> & { valueInput?: string }
  ): ConditionForm {
    const value = values?.value;
    return new FormGroup({
      dataSource: new FormControl(values?.dataSource ?? 'TRANSACTION', {
        nonNullable: true
      }),
      field: new FormControl(values?.field ?? '', { nonNullable: true }),
      operator: new FormControl(values?.operator ?? 'EQUALS', {
        nonNullable: true
      }),
      valueInput: new FormControl(
        values?.valueInput ??
          (Array.isArray(value) ? value.join(', ') : value == null ? '' : String(value)),
        { nonNullable: true }
      ),
      entityRole: new FormControl(values?.entityRole ?? 'SOURCE', {
        nonNullable: true
      }),
      entityType: new FormControl(values?.entityType ?? '', {
        nonNullable: true
      }),
      relationshipType: new FormControl(values?.relationshipType ?? '', {
        nonNullable: true
      })
    });
  }

  private finishLoadError(error: unknown, fallback: string): void {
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
