
import {
  Component,
  ElementRef,
  ViewChild,
  inject,
  signal,
  PLATFORM_ID,
  AfterViewInit,
  OnInit,
  OnDestroy
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { GraphService } from '../../core/services/graph.service';
import { AuthService } from '../../core/services/auth.service';
import {
  GraphResponse,
  GraphNode,
  GraphEdge
} from '../../models/graph.model';

@Component({
  selector: 'app-graph',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './graph.html',
  styleUrl: './graph.scss'
})
export class Graph implements OnInit, AfterViewInit, OnDestroy {

  private graphService = inject(GraphService);
  private platformId = inject(PLATFORM_ID);
  private route = inject(ActivatedRoute);
  private auth = inject(AuthService);

  private cy: any;
  private cytoscapeModule: any;

  @ViewChild('graphContainer')
  graphContainer?: ElementRef<HTMLDivElement>;

  institutionId = '';
  entityType = '';
  entityId = '';
  depth = 2;

  graphData = signal<GraphResponse | null>(null);
  selectedNode = signal<GraphNode | null>(null);

  loading = signal(false);
  expanding = signal(false);

  error = signal('');
  expandError = signal('');

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const institutionId = params.get('institutionId');
    const entityType = params.get('entityType');
    const entityId = params.get('entityId');

    this.institutionId =
      institutionId || this.auth.institutionId || '';

    if (entityType && entityId) {
      this.entityType = entityType;
      this.entityId = entityId;
      this.investigate();
    }
  }

  ngAfterViewInit(): void {
    // Cytoscape is loaded when an investigation is requested.
  }

  ngOnDestroy(): void {
    this.cy?.destroy();
  }

  investigate(): void {
    if (!this.entityType.trim() || !this.entityId.trim()) {
      this.error.set('Enter an entity type and entity ID.');
      return;
    }

    this.loading.set(true);
    this.error.set('');
    this.expandError.set('');
    this.graphData.set(null);
    this.selectedNode.set(null);

    this.cy?.destroy();
    this.cy = undefined;

    this.graphService.investigateEntity(
      this.institutionId,
      this.entityType.trim(),
      this.entityId.trim(),
      this.depth
    ).subscribe({
      next: async (response) => {
        this.graphData.set(response);
        this.selectedNode.set(response.root);
        this.loading.set(false);

        await this.renderGraph(response);
      },
      error: (err) => {
        console.error('Graph investigation failed:', err);

        this.error.set(
          err.error?.message ||
          'Unable to load this entity. Check the details and try again.'
        );

        this.loading.set(false);
      }
    });
  }

  private async renderGraph(data: GraphResponse): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    await new Promise<void>(resolve => setTimeout(resolve, 0));

    const container = this.graphContainer?.nativeElement;

    if (!container) {
      return;
    }

    if (!this.cytoscapeModule) {
      const module = await import('cytoscape');
      this.cytoscapeModule = module.default;
    }

    const cytoscape = this.cytoscapeModule;

    this.cy?.destroy();

    const elements = [
      ...[data.root, ...data.connectedNodes].map(node =>
        this.createNodeElement(node, data.root)
      ),
      ...data.edges.map(edge => this.createEdgeElement(edge))
    ];

    this.cy = cytoscape({
      container,
      elements,
      layout: {
        name: 'cose',
        animate: true,
        animationDuration: 500,
        nodeRepulsion: 8000,
        idealEdgeLength: 150,
        padding: 40
      },
      style: this.getGraphStyles()
    });

    this.cy.on('tap', 'node', (event: any) => {
      const node = event.target.data('entity') as GraphNode;
      this.selectNode(node);
    });

    this.cy.fit(undefined, 40);
  }

  private createNodeElement(
    node: GraphNode,
    investigationRoot?: GraphNode
  ): any {
    const isRoot =
      investigationRoot &&
      node.entityId === investigationRoot.entityId &&
      node.entityType === investigationRoot.entityType;

    return {
      data: {
        id: this.nodeKey(node),
        label: this.getNodeLabel(node),
        entityId: node.entityId,
        entityType: node.entityType,
        entity: node
      },
      classes: isRoot ? 'root-node' : 'connected-node'
    };
  }

  private createEdgeElement(edge: GraphEdge): any {
    return {
      data: {
        id: this.edgeKey(edge),
        source: this.nodeKey({
          entityId: edge.source,
          entityType: edge.sourceType,
          institutionId: this.institutionId
        }),
        target: this.nodeKey({
          entityId: edge.target,
          entityType: edge.targetType,
          institutionId: this.institutionId
        }),
        label: edge.relationshipType
      }
    };
  }

  private getGraphStyles(): any[] {
    return [
      {
        selector: 'node',
        style: {
          'background-color': '#334155',
          'label': 'data(label)',
          'color': '#f8fafc',
          'font-size': 11,
          'text-wrap': 'wrap',
          'text-max-width': 120,
          'text-valign': 'bottom',
          'text-margin-y': 10,
          'width': 48,
          'height': 48,
          'border-width': 2,
          'border-color': '#64748b'
        }
      },
      {
        selector: 'node.root-node',
        style: {
          'background-color': '#0284c7',
          'border-color': '#38bdf8',
          'width': 62,
          'height': 62
        }
      },
      {
        selector: 'node.connected-node',
        style: {
          'background-color': '#475569',
          'border-color': '#94a3b8'
        }
      },
      {
        selector: 'edge',
        style: {
          'width': 2,
          'line-color': '#64748b',
          'target-arrow-color': '#64748b',
          'target-arrow-shape': 'triangle',
          'curve-style': 'bezier',
          'label': 'data(label)',
          'font-size': 9,
          'color': '#cbd5e1',
          'text-background-color': '#111c30',
          'text-background-opacity': 1,
          'text-background-padding': 3
        }
      },
      {
        selector: 'node:selected',
        style: {
          'border-width': 4,
          'border-color': '#facc15'
        }
      }
    ];
  }

  expandSelectedNode(): void {
    const node = this.selectedNode();

    if (!node || !this.cy || this.expanding()) {
      return;
    }

    this.expanding.set(true);
    this.expandError.set('');

    this.graphService.expandEntity(
      this.institutionId,
      node.entityType,
      node.entityId,
      1
    ).subscribe({
      next: (response) => {
        this.mergeExpansion(response);
        this.expanding.set(false);
      },
      error: (err) => {
        console.error('Graph expansion failed:', err);

        this.expandError.set(
          err.error?.message ||
          'Unable to expand this entity. Please try again.'
        );

        this.expanding.set(false);
      }
    });
  }

  private mergeExpansion(response: GraphResponse): void {
    if (!this.cy) {
      return;
    }

    const nodes = [
      response.root,
      ...response.connectedNodes
    ];

    const newElements: any[] = [];

    for (const node of nodes) {
      const nodeId = this.nodeKey(node);

      if (this.cy.getElementById(nodeId).empty()) {
        newElements.push(this.createNodeElement(node));
      }
    }

    for (const edge of response.edges) {
      const edgeId = this.edgeKey(edge);

      if (this.cy.getElementById(edgeId).empty()) {
        newElements.push(this.createEdgeElement(edge));
      }
    }

    if (newElements.length > 0) {
      this.cy.add(newElements);

      this.cy.layout({
        name: 'cose',
        animate: true,
        animationDuration: 500,
        nodeRepulsion: 8000,
        idealEdgeLength: 150,
        padding: 40
      }).run();
    }

    const selected = this.selectedNode();

    if (selected) {
      this.selectNode(selected);
    }

    const current = this.graphData();

    if (current) {
      const allNodes = new Map<string, GraphNode>();

      for (const node of [
        current.root,
        ...current.connectedNodes,
        ...nodes
      ]) {
        allNodes.set(this.nodeKey(node), node);
      }

      const allEdges = new Map<string, GraphEdge>();

      for (const edge of [
        ...current.edges,
        ...response.edges
      ]) {
        allEdges.set(this.edgeKey(edge), edge);
      }

      this.graphData.set({
        root: current.root,
        connectedNodes: [...allNodes.values()].filter(
          node => this.nodeKey(node) !== this.nodeKey(current.root)
        ),
        edges: [...allEdges.values()]
      });
    }
  }

  private nodeKey(node: GraphNode): string {
    return `${node.entityType}:${node.entityId}`;
  }

  private edgeKey(edge: GraphEdge): string {
    return [
      edge.sourceType,
      edge.source,
      edge.relationshipType,
      edge.targetType,
      edge.target
    ].join(':');
  }

  private getNodeLabel(node: GraphNode): string {
    const excludedFields = [
      'institutionId',
      'entityType',
      'entityId',
      'createdAt',
      'updatedAt'
    ];

    const candidates = Object.entries(node)
      .filter(([key, value]) =>
        !excludedFields.includes(key) &&
        value !== null &&
        value !== undefined &&
        String(value).trim().length > 0 &&
        ['string', 'number'].includes(typeof value)
      );

    const getScore = (fieldName: string): number => {
      const key = fieldName
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/[_-]/g, ' ')
        .toLowerCase()
        .trim();

      const words = key.split(/\s+/);

      if (key === 'display name') return 100;
      if (key === 'full name') return 95;
      if (key === 'name') return 90;
      if (key === 'title') return 85;
      if (key === 'label') return 80;
      if (key.includes('reference')) return 75;
      if (key.includes('number')) return 70;
      if (key.includes('code')) return 65;
      if (key.includes('email')) return 40;
      if (key.includes('phone')) return 30;

      if (words.includes('name')) return 90;
      if (words.includes('reference')) return 75;
      if (words.includes('number')) return 70;
      if (words.includes('code')) return 65;

      return 10;
    };

    const bestField = candidates
      .sort((a, b) => getScore(b[0]) - getScore(a[0]))[0];

    return bestField
      ? String(bestField[1])
      : node.entityId;
  }

  selectNode(node: GraphNode): void {
    this.selectedNode.set(node);
    this.expandError.set('');

    if (this.cy) {
      const id = this.nodeKey(node);

      this.cy.nodes().unselect();
      this.cy.getElementById(id).select();
    }
  }

  getDisplayValue(value: any): string {
    if (value === null || value === undefined) {
      return '—';
    }

    if (typeof value === 'object') {
      return JSON.stringify(value);
    }

    return String(value);
  }

  get displayFields(): [string, any][] {
    const node = this.selectedNode();

    if (!node) {
      return [];
    }

    return Object.entries(node);
  }

  get entityCount(): number {
    return this.cy?.nodes().length ?? 0;
  }

  get relationshipCount(): number {
    return this.cy?.edges().length ?? 0;
  }
}
