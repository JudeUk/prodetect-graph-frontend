
export interface TransactionFlowEntity {
  institutionId: string;
  entityId: string;
  entityType: string;
  [key: string]: any;
}

export interface FlowTransaction {
  institutionId: string;
  transactionId: string;
  flowName: string;
  amount: number | string;
  currency: string;
  transactionDate: string;
  status?: string;
  channel?: string;
  reference?: string;
  [key: string]: any;
}

export interface TransactionFlow {
  transactionId: string;
  sourceEntityType: string;
  sourceEntityId: string;
  targetEntityType: string;
  targetEntityId: string;
  amount: number | string;
  currency: string;
  transactionDate: string;
}

export interface TransactionFlowSummary {
  entityCount: number;
  transactionCount: number;
  flowCount: number;
}

export interface TransactionFlowResponse {
  root: TransactionFlowEntity;
  direction: string;
  maxDepth: number;
  entities: TransactionFlowEntity[];
  transactions: FlowTransaction[];
  flows: TransactionFlow[];
  summary: TransactionFlowSummary;
}
