export interface GraphNode {
  entityId: string;
  entityType: string;
  institutionId: string;
  [key: string]: any;
}

export interface GraphEdge {
  source: string;
  sourceType: string;
  target: string;
  targetType: string;
  relationshipType: string;
}

export interface GraphResponse {
  root: GraphNode;
  connectedNodes: GraphNode[];
  edges: GraphEdge[];
}