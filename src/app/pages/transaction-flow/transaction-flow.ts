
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
import {
  TransactionFlowResponse,
  TransactionFlowEntity,
  FlowTransaction
} from '../../models/transaction-flow.model';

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
  private route = inject(ActivatedRoute);

  private cy: any;
  private cytoscapeModule: any;

  institutionId = 'demo-bank';
  entityType = 'Account';
  entityId = 'ACC001';

  direction = 'BOTH';
  depth = 3;
  limit = 100;

  loading = signal(false);
  error = signal('');
  response = signal<TransactionFlowResponse | null>(null);

  selectedNode = signal<any | null>(null);
  selectedNodeType = signal<'ENTITY' | 'TRANSACTION' | null>(null);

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
