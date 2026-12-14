
import {
  Component,
  ElementRef,
  ViewChild,
  inject,
  signal,
  OnInit,
  OnDestroy
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PLATFORM_ID } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { TransactionFlowService } from '../../core/services/transaction-flow.service';
import { TransactionFlowConfigService } from '../../core/services/transaction-flow-config.service';
import { SchemaService } from '../../core/services/schema.services';
import { AuthService } from '../../core/services/auth.service';
import {
  TransactionFlowResponse,
  TransactionFlowEntity,
  FlowTransaction
} from '../../models/transaction-flow.model';
import {
  TransactionFlowConfiguration,
  TransactionFlowField,
  TransactionFlowMappings,
  TransactionFlowParticipant,
  TransactionFlowParticipantProperty,
  TransactionFlowRequest
} from '../../models/transaction-flow-config.model';
import {
  EntitySchema,
  FieldDefinition,
  RelationshipDefinition
} from '../../models/schema.model';

interface FieldOption {
  name: string;
  label: string;
  type: string;
  source: 'PREBUILT' | 'SOURCE' | 'TARGET';
}

interface MappingDefinition {
  key: keyof TransactionFlowMappings;
  label: string;
  required: boolean;
}

@Component({
  selector: 'app-transaction-flow',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './transaction-flow.html',
  styleUrl: './transaction-flow.scss'
})
export class TransactionFlow implements OnInit, OnDestroy {
  @ViewChild('graphContainer')
  graphContainer?: ElementRef<HTMLDivElement>;

  private platformId = inject(PLATFORM_ID);
  private transactionFlowService = inject(TransactionFlowService);
  private transactionFlowConfigService = inject(TransactionFlowConfigService);
  private schemaService = inject(SchemaService);
  private route = inject(ActivatedRoute);
  private auth = inject(AuthService);

  private cy: any;
  private cytoscapeModule: any;

  institutionId = '';
  entityType = '';
  entityId = '';

  direction = 'BOTH';
  depth = 3;
  limit = 100;

  loading = signal(false);
  error = signal('');
  response = signal<TransactionFlowResponse | null>(null);

  selectedNode = signal<any | null>(null);
  selectedNodeType = signal<'ENTITY' | 'TRANSACTION' | null>(null);

  createPanelOpen = signal(false);
  schemas = signal<EntitySchema[]>([]);
  configuredFlows = signal<TransactionFlowConfiguration[]>([]);
  schemaLoading = signal(false);
  flowLoading = signal(false);
  createSaving = signal(false);
  createError = signal('');
  createSuccess = signal('');
  contractPreview = signal('');
  previewFlowName = '';

  createForm: TransactionFlowRequest = this.createEmptyCreateForm();

  private fieldsByEntity = new Map<string, FieldDefinition[]>();
  private relationshipsByEntity = new Map<string, RelationshipDefinition[]>();

  readonly mappingDefinitions: MappingDefinition[] = [
    { key: 'transactionId', label: 'Transaction ID', required: true },
    { key: 'sourceEntityId', label: 'Source entity ID', required: true },
    { key: 'targetEntityId', label: 'Destination entity ID', required: true },
    { key: 'amount', label: 'Amount', required: true },
    { key: 'currency', label: 'Currency', required: true },
    { key: 'transactionDate', label: 'Transaction date', required: true },
    { key: 'status', label: 'Status', required: false },
    { key: 'channel', label: 'Channel', required: false },
    { key: 'reference', label: 'Reference', required: false }
  ];

  private readonly prebuiltTransactionFields: FieldOption[] = [
    { name: 'transactionId', label: 'Transaction ID', type: 'STRING', source: 'PREBUILT' },
    { name: 'sourceEntityId', label: 'Source entity ID', type: 'STRING', source: 'PREBUILT' },
    { name: 'targetEntityId', label: 'Destination entity ID', type: 'STRING', source: 'PREBUILT' },
    { name: 'amount', label: 'Amount', type: 'NUMBER', source: 'PREBUILT' },
    { name: 'currency', label: 'Currency', type: 'STRING', source: 'PREBUILT' },
    { name: 'transactionDate', label: 'Transaction date', type: 'DATE', source: 'PREBUILT' },
    { name: 'status', label: 'Status', type: 'STRING', source: 'PREBUILT' },
    { name: 'channel', label: 'Channel', type: 'STRING', source: 'PREBUILT' },
    { name: 'reference', label: 'Reference', type: 'STRING', source: 'PREBUILT' }
  ];

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const institutionId = params.get('institutionId');
    const entityType = params.get('entityType');
    const entityId = params.get('entityId');

    if (institutionId && entityType && entityId) {
      this.institutionId = institutionId;
      this.entityType = entityType;
      this.entityId = entityId;
      void this.investigate();
    }

    this.institutionId =
      institutionId || this.auth.institutionId || '';
    this.createForm.institutionId =
      institutionId || this.auth.institutionId || '';
    this.loadCreateData();
  }

  toggleCreatePanel(): void {
    this.createPanelOpen.update(open => !open);
    this.createError.set('');
    this.createSuccess.set('');
  }

  loadCreateData(): void {
    const institutionId = this.createForm.institutionId.trim();

    if (!institutionId) {
      this.createError.set('Enter an institution ID to load schemas.');
      return;
    }

    this.loadSchemas(institutionId);
    this.loadConfiguredFlows(institutionId);
  }

  loadSchemas(institutionId: string): void {
    this.schemaLoading.set(true);
    this.createError.set('');

    this.schemaService.getSchemas(institutionId).subscribe({
      next: (schemas) => {
        this.schemas.set(schemas);
        this.fieldsByEntity.clear();
        this.relationshipsByEntity.clear();

        try {
          for (const schema of schemas) {
            this.fieldsByEntity.set(schema.name, this.parseFields(schema));
            this.relationshipsByEntity.set(
              schema.name,
              this.parseRelationships(schema)
            );
          }
          this.schemaLoading.set(false);
        } catch (error) {
          this.schemaLoading.set(false);
          this.createError.set(
            error instanceof Error
              ? error.message
              : 'Could not read entity schema fields.'
          );
        }
      },
      error: (error) => {
        this.schemaLoading.set(false);
        this.createError.set(this.getErrorMessage(
          error,
          'Could not load entity schemas.'
        ));
      }
    });
  }

  loadConfiguredFlows(institutionId: string): void {
    this.flowLoading.set(true);

    this.transactionFlowConfigService.list(institutionId).subscribe({
      next: (flows) => {
        this.configuredFlows.set(flows);
        this.flowLoading.set(false);
      },
      error: (error) => {
        this.flowLoading.set(false);
        this.createError.set(this.getErrorMessage(
          error,
          'Could not load configured transaction flows.'
        ));
      }
    });
  }

  get sourceFields(): FieldDefinition[] {
    return this.fieldsByEntity.get(this.createForm.sourceEntityType) ?? [];
  }

  get targetFields(): FieldDefinition[] {
    return this.fieldsByEntity.get(this.createForm.targetEntityType) ?? [];
  }

  participantFields(participant: TransactionFlowParticipant): FieldDefinition[] {
    return this.fieldsByEntity.get(participant.entityType) ?? [];
  }

  participantRelationships(
    participant: TransactionFlowParticipant
  ): RelationshipDefinition[] {
    return this.relationshipsByEntity.get(participant.entityType) ?? [];
  }

  get fieldOptions(): FieldOption[] {
    const options = new Map<string, FieldOption>();

    for (const option of this.prebuiltTransactionFields) {
      options.set(option.name, option);
    }

    for (const field of this.sourceFields) {
      options.set(field.name, {
        name: field.name,
        label: `Source entity · ${field.label}`,
        type: field.type,
        source: 'SOURCE'
      });
    }

    for (const field of this.targetFields) {
      options.set(field.name, {
        name: field.name,
        label: `Destination entity · ${field.label}`,
        type: field.type,
        source: 'TARGET'
      });
    }

    return [...options.values()];
  }

  mappingOptions(_key: keyof TransactionFlowMappings): FieldOption[] {
    return this.fieldOptions;
  }

  get mappingFieldOptions(): FieldOption[] {
    return this.prebuiltTransactionFields;
  }

  onSourceEntityChanged(): void {
    const source = this.createForm.participants.find(
      participant => participant.role === 'source'
    );
    if (source) {
      source.entityType = this.createForm.sourceEntityType;
      source.identifierMapping = this.createForm.mappings.sourceEntityId;
      source.properties = [];
      source.relationships = [];
    }
  }

  onTargetEntityChanged(): void {
    const destination = this.createForm.participants.find(
      participant => participant.role === 'destination'
    );
    if (destination) {
      destination.entityType = this.createForm.targetEntityType;
      destination.identifierMapping = this.createForm.mappings.targetEntityId;
      destination.properties = [];
      destination.relationships = [];
    }
  }

  onParticipantEntityChanged(
    participant: TransactionFlowParticipant
  ): void {
    participant.properties = [];
    participant.relationships = [];
  }

  addParticipant(): void {
    this.createForm.participants.push({
      role: '',
      entityType: '',
      required: false,
      identifierMapping: '',
      properties: [],
      relationships: []
    });
  }

  removeParticipant(index: number): void {
    const participant = this.createForm.participants[index];
    if (participant?.role !== 'source' && participant?.role !== 'destination') {
      this.createForm.participants.splice(index, 1);
    }
  }

  addParticipantProperty(
    participant: TransactionFlowParticipant
  ): void {
    participant.properties.push({ name: '', required: false });
  }

  removeParticipantProperty(
    participant: TransactionFlowParticipant,
    index: number
  ): void {
    participant.properties.splice(index, 1);
  }

  toggleParticipantRelationship(
    participant: TransactionFlowParticipant,
    relationshipName: string
  ): void {
    const index = participant.relationships.indexOf(relationshipName);
    if (index >= 0) {
      participant.relationships.splice(index, 1);
    } else {
      participant.relationships.push(relationshipName);
    }
  }

  previewSelectedFlow(): void {
    const flow = this.configuredFlows().find(
      item => item.name === this.previewFlowName
    );
    if (flow) {
      this.previewSavedConfiguration(flow);
    }
  }

  onCustomFieldNameChanged(field: TransactionFlowField): void {
    const option = this.fieldOptions.find(item => item.name === field.name);

    if (!option) {
      return;
    }

    field.label = option.label;
    field.type = option.type.toUpperCase();
  }

  addCustomField(): void {
    this.createForm.fields.push({
      name: '',
      label: '',
      type: 'STRING',
      required: false
    });
  }

  removeCustomField(index: number): void {
    if (this.createForm.fields.length > 1) {
      this.createForm.fields.splice(index, 1);
    }
  }

  createFlow(): void {
    this.createError.set('');
    this.createSuccess.set('');

    const validationError = this.validateCreateForm();

    if (validationError) {
      this.createError.set(validationError);
      return;
    }

    const request = this.buildCreateRequest();
    this.createSaving.set(true);

    this.transactionFlowConfigService.create(request).subscribe({
      next: (flow) => {
        this.createSaving.set(false);
        this.createSuccess.set(
          `Transaction flow "${flow.label}" was created.`
        );
        this.previewFlowName = flow.name;
        this.previewSavedConfiguration(flow);
        this.createForm = this.createEmptyCreateForm(request.institutionId);
        this.loadConfiguredFlows(request.institutionId);
      },
      error: (error) => {
        this.createSaving.set(false);
        this.createError.set(this.getErrorMessage(
          error,
          'Could not create the transaction flow.'
        ));
      }
    });
  }

  private validateCreateForm(): string {
    const form = this.createForm;

    if (
      !form.institutionId.trim() ||
      !form.name.trim() ||
      !form.label.trim() ||
      !form.sourceEntityType ||
      !form.targetEntityType
    ) {
      return 'Complete the institution, flow name, label, source entity, and destination entity.';
    }

    if (!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(form.name.trim())) {
      return 'Flow name must start with a letter and contain only letters, numbers, or underscores (up to 64 characters).';
    }

    for (const mapping of this.mappingDefinitions) {
      if (mapping.required && !form.mappings[mapping.key]?.trim()) {
        return `Select a field for ${mapping.label}.`;
      }
    }

    const mappedNames = new Set(
      this.mappingDefinitions
        .map(mapping => form.mappings[mapping.key])
        .filter((name): name is string => !!name?.trim())
    );
    const fieldNames = new Set<string>();

    for (const field of form.fields) {
      if (!field.name.trim() || !field.label.trim()) {
        return 'Complete each custom transaction field name and label.';
      }

      if (!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(field.name.trim())) {
        return 'Custom field names must start with a letter and contain only letters, numbers, or underscores (up to 64 characters).';
      }

      if (!['STRING', 'NUMBER', 'BOOLEAN', 'DATE'].includes(field.type)) {
        return `Unsupported field type for ${field.name}.`;
      }

      if (fieldNames.has(field.name.trim())) {
        return `Duplicate custom transaction field: ${field.name}.`;
      }

      if (mappedNames.has(field.name.trim())) {
        return `Custom field cannot reuse a mapped field: ${field.name}.`;
      }

      fieldNames.add(field.name.trim());
    }

    const roles = new Set<string>();
    for (const participant of form.participants) {
      if (
        !participant.role.trim() ||
        !participant.entityType ||
        !participant.identifierMapping.trim()
      ) {
        return 'Complete every participant role, entity type, and identifier mapping.';
      }
      if (!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(participant.role.trim())) {
        return 'Participant roles must start with a letter and contain only letters, numbers, or underscores.';
      }
      if (roles.has(participant.role.trim())) {
        return `Duplicate participant role: ${participant.role}.`;
      }
      roles.add(participant.role.trim());

      const propertyNames = new Set<string>();
      for (const property of participant.properties) {
        if (!property.name) {
          return `Select a property for participant "${participant.role}".`;
        }
        if (propertyNames.has(property.name)) {
          return `Duplicate property for participant "${participant.role}": ${property.name}.`;
        }
        propertyNames.add(property.name);
      }
    }

    if (!roles.has('source') || !roles.has('destination')) {
      return 'The flow must include source and destination participants.';
    }

    return '';
  }

  private buildCreateRequest(): TransactionFlowRequest {
    const form = this.createForm;
    const mappings = form.mappings;

    return {
      institutionId: form.institutionId.trim(),
      name: form.name.trim(),
      label: form.label.trim(),
      sourceEntityType: form.sourceEntityType,
      targetEntityType: form.targetEntityType,
      mappings: {
        transactionId: mappings.transactionId.trim(),
        sourceEntityId: mappings.sourceEntityId.trim(),
        targetEntityId: mappings.targetEntityId.trim(),
        amount: mappings.amount.trim(),
        currency: mappings.currency.trim(),
        transactionDate: mappings.transactionDate.trim(),
        ...(mappings.status?.trim() ? { status: mappings.status.trim() } : {}),
        ...(mappings.channel?.trim() ? { channel: mappings.channel.trim() } : {}),
        ...(mappings.reference?.trim() ? { reference: mappings.reference.trim() } : {})
      },
      fields: form.fields.map(field => ({
        name: field.name.trim(),
        label: field.label.trim(),
        type: field.type,
        required: field.required
      })),
      participants: form.participants.map(participant => ({
        role: participant.role.trim(),
        entityType: participant.entityType,
        required: participant.required,
        identifierMapping: participant.identifierMapping.trim(),
        properties: participant.properties.map(property => ({
          name: property.name,
          required: property.required
        })),
        relationships: [...participant.relationships]
      }))
    };
  }

  private createEmptyCreateForm(
    institutionId = ''
  ): TransactionFlowRequest {
    return {
      institutionId,
      name: '',
      label: '',
      sourceEntityType: '',
      targetEntityType: '',
      mappings: {
        transactionId: 'transactionId',
        sourceEntityId: 'sourceEntityId',
        targetEntityId: 'targetEntityId',
        amount: 'amount',
        currency: 'currency',
        transactionDate: 'transactionDate',
        status: '',
        channel: '',
        reference: ''
      },
      fields: [],
      participants: [
        {
          role: 'source',
          entityType: '',
          required: true,
          identifierMapping: 'sourceEntityId',
          properties: [],
          relationships: []
        },
        {
          role: 'destination',
          entityType: '',
          required: true,
          identifierMapping: 'targetEntityId',
          properties: [],
          relationships: []
        }
      ]
    };
  }

  private parseFields(schema: EntitySchema): FieldDefinition[] {
    const parsed: unknown = JSON.parse(schema.fieldsJson);

    if (!Array.isArray(parsed)) {
      throw new Error(`Fields for ${schema.label} are not a valid list.`);
    }

    return parsed as FieldDefinition[];
  }

  private parseRelationships(
    schema: EntitySchema
  ): RelationshipDefinition[] {
    if (!schema.relationshipsJson) {
      return [];
    }

    const parsed: unknown = JSON.parse(schema.relationshipsJson);
    if (!Array.isArray(parsed)) {
      throw new Error(
        `Relationships for ${schema.label} are not a valid list.`
      );
    }

    return parsed as RelationshipDefinition[];
  }

  previewSavedConfiguration(
    flow: TransactionFlowConfiguration
  ): void {
    try {
      const mappings = JSON.parse(flow.mappingsJson) as TransactionFlowMappings;
      const fields = JSON.parse(flow.fieldsJson) as TransactionFlowField[];
      const participants = flow.participantsJson
        ? JSON.parse(flow.participantsJson) as TransactionFlowParticipant[]
        : [];
      const transaction: Record<string, string> = {};
      const standardMappings = [
        { key: 'transactionId', type: 'STRING', required: true },
        { key: 'sourceEntityId', type: 'STRING', required: true },
        { key: 'targetEntityId', type: 'STRING', required: true },
        { key: 'amount', type: 'NUMBER', required: true },
        { key: 'currency', type: 'STRING', required: true },
        { key: 'transactionDate', type: 'DATE', required: true },
        { key: 'status', type: 'STRING', required: false },
        { key: 'channel', type: 'STRING', required: false },
        { key: 'reference', type: 'STRING', required: false }
      ] as const;

      for (const mapping of standardMappings) {
        const name = mappings[mapping.key];
        if (name) {
          transaction[name] =
            `${mapping.type}${mapping.required ? ' (required)' : ' (optional)'}`;
        }
      }
      for (const field of fields) {
        transaction[field.name] =
          `${field.type.toUpperCase()}${field.required ? ' (required)' : ' (optional)'}`;
      }

      const entities: Record<string, unknown> = {};
      for (const participant of participants) {
        const properties: Record<string, string> = {};
        const schemaFields = this.fieldsByEntity.get(participant.entityType) ?? [];
        for (const property of participant.properties) {
          const field = schemaFields.find(item => item.name === property.name);
          properties[property.name] =
            `${field?.type.toUpperCase() ?? 'UNKNOWN'}${property.required ? ' (required)' : ' (optional)'}`;
        }
        entities[participant.role] = {
          entityType: participant.entityType,
          entityId: `<${participant.identifierMapping}>`,
          required: participant.required,
          properties
        };
      }

      this.contractPreview.set(JSON.stringify({
        transaction,
        entities
      }, null, 2));
    } catch {
      this.contractPreview.set('');
      this.createError.set(
        'Could not generate the request preview from the saved flow.'
      );
    }
  }

  private getErrorMessage(error: any, fallback: string): string {
    return error?.error?.message ||
      error?.error?.error ||
      error?.message ||
      fallback;
  }

  async investigate(): Promise<void> {
    this.error.set('');
    this.selectedNode.set(null);
    this.selectedNodeType.set(null);

    if (
      !this.institutionId.trim() ||
      !this.entityType.trim() ||
      !this.entityId.trim()
    ) {
      this.error.set('Institution, entity type and entity ID are required.');
      return;
    }

    this.loading.set(true);

    this.transactionFlowService.investigate(
      this.institutionId.trim(),
      this.entityType.trim(),
      this.entityId.trim(),
      this.direction,
      this.depth,
      this.limit
    ).subscribe({
      next: async (result) => {
        this.response.set(result);
        this.loading.set(false);

        if (isPlatformBrowser(this.platformId)) {
          await this.renderGraph(result);
        }
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(
          err?.error?.message ||
          err?.error?.error ||
          'Unable to investigate this entity. Check the details and try again.'
        );
      }
    });
  }

  private async renderGraph(
    result: TransactionFlowResponse
  ): Promise<void> {
    await new Promise<void>(resolve => setTimeout(resolve, 0));

    const container = this.graphContainer?.nativeElement;

    if (!container) {
      return;
    }

    if (!this.cytoscapeModule) {
      const module = await import('cytoscape');
      this.cytoscapeModule = module.default;
    }

    if (this.cy) {
      this.cy.destroy();
      this.cy = null;
    }

    const elements: any[] = [];
    const addedNodeIds = new Set<string>();
    const addedEdgeIds = new Set<string>();

    const addEntityNode = (entity: TransactionFlowEntity) => {
      const id = this.entityNodeId(entity.entityType, entity.entityId);

      if (addedNodeIds.has(id)) {
        return;
      }

      addedNodeIds.add(id);

      elements.push({
        data: {
          id,
          nodeType: 'ENTITY',
          label: this.getEntityLabel(entity),
          entityType: entity.entityType,
          entityId: entity.entityId,
          properties: entity
        }
      });
    };

    for (const entity of result.entities ?? []) {
      addEntityNode(entity);
    }

    addEntityNode(result.root);

    for (const transaction of result.transactions ?? []) {
      const id = this.transactionNodeId(transaction.transactionId);

      if (addedNodeIds.has(id)) {
        continue;
      }

      addedNodeIds.add(id);

      elements.push({
        data: {
          id,
          nodeType: 'TRANSACTION',
          label: this.getTransactionLabel(transaction),
          transactionId: transaction.transactionId,
          properties: transaction
        }
      });
    }

    for (const flow of result.flows ?? []) {
      const sourceId = this.entityNodeId(
        flow.sourceEntityType,
        flow.sourceEntityId
      );

      const transactionId = this.transactionNodeId(flow.transactionId);

      const targetId = this.entityNodeId(
        flow.targetEntityType,
        flow.targetEntityId
      );

      const sourceEdgeId = `edge:${sourceId}:${transactionId}`;
      const targetEdgeId = `edge:${transactionId}:${targetId}`;

      if (!addedEdgeIds.has(sourceEdgeId)) {
        addedEdgeIds.add(sourceEdgeId);

        elements.push({
          data: {
            id: sourceEdgeId,
            source: sourceId,
            target: transactionId,
            label: 'SOURCE'
          }
        });
      }

      if (!addedEdgeIds.has(targetEdgeId)) {
        addedEdgeIds.add(targetEdgeId);

        elements.push({
          data: {
            id: targetEdgeId,
            source: transactionId,
            target: targetId,
            label: 'DESTINATION'
          }
        });
      }
    }

    this.cy = this.cytoscapeModule({
      container,
      elements,
      layout: {
        name: 'breadthfirst',
        directed: true,
        padding: 50,
        spacingFactor: 1.2,
        avoidOverlap: true,
        roots: [
          this.entityNodeId(
            result.root.entityType,
            result.root.entityId
          )
        ]
      },
      style: [
        {
          selector: 'node',
          style: {
            'background-color': '#64748b',
            'label': 'data(label)',
            'color': '#f8fafc',
            'font-size': 11,
            'text-wrap': 'wrap',
            'text-max-width': 130,
            'text-valign': 'center',
            'text-halign': 'center',
            'width': 48,
            'height': 48,
            'border-width': 2,
            'border-color': '#94a3b8'
          }
        },
        {
          selector: 'node[nodeType = "ENTITY"]',
          style: {
            'shape': 'round-rectangle',
            'background-color': '#2563eb',
            'width': 150,
            'height': 64,
            'padding': 8
          }
        },
        {
          selector: 'node[nodeType = "TRANSACTION"]',
          style: {
            'shape': 'diamond',
            'background-color': '#d97706',
            'width': 100,
            'height': 100,
            'font-size': 10,
            'color': '#ffffff',
            'border-color': '#fbbf24'
          }
        },
        {
          selector: 'edge',
          style: {
            'width': 2,
            'line-color': '#94a3b8',
            'target-arrow-color': '#94a3b8',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            'label': 'data(label)',
            'font-size': 9,
            'color': '#64748b',
            'text-background-color': '#ffffff',
            'text-background-opacity': 1,
            'text-background-padding': 3
          }
        },
        {
          selector: 'node:selected',
          style: {
            'border-width': 5,
            'border-color': '#0f172a'
          }
        }
      ]
    });

    this.cy.on('tap', 'node', (event: any) => {
      const data = event.target.data();

      this.selectedNode.set(data.properties);
      this.selectedNodeType.set(data.nodeType);
    });

    this.cy.fit(undefined, 50);
  }

  private entityNodeId(entityType: string, entityId: string): string {
    return `entity:${entityType}:${entityId}`;
  }

  private transactionNodeId(transactionId: string): string {
    return `transaction:${transactionId}`;
  }

  private getEntityLabel(entity: TransactionFlowEntity): string {
    const preferredFields = [
      'displayName',
      'fullName',
      'name',
      'title',
      'label',
      'reference',
      'number',
      'code',
      'email',
      'phone'
    ];

    for (const field of preferredFields) {
      const value = entity[field];

      if (
        value !== undefined &&
        value !== null &&
        String(value).trim() !== ''
      ) {
        return `${entity.entityType}\n${String(value)}`;
      }
    }

    return `${entity.entityType}\n${entity.entityId}`;
  }

  private getTransactionLabel(transaction: FlowTransaction): string {
    const amount = transaction.amount ?? '';
    const currency = transaction.currency ?? '';

    return `${amount} ${currency}\n${transaction.transactionId}`;
  }

  get selectedProperties(): { key: string; value: string }[] {
    const selected = this.selectedNode();

    if (!selected) {
      return [];
    }

    return Object.entries(selected).map(([key, value]) => ({
      key,
      value: this.formatValue(value)
    }));
  }

  formatValue(value: any): string {
    if (value === null || value === undefined) {
      return '—';
    }

    if (typeof value === 'object') {
      return JSON.stringify(value);
    }

    return String(value);
  }

  fitGraph(): void {
    this.cy?.fit(undefined, 50);
  }

  clearInvestigation(): void {
    this.response.set(null);
    this.error.set('');
    this.selectedNode.set(null);
    this.selectedNodeType.set(null);

    if (this.cy) {
      this.cy.destroy();
      this.cy = null;
    }
  }

  ngOnDestroy(): void {
    if (this.cy) {
      this.cy.destroy();
      this.cy = null;
    }
  }
}
