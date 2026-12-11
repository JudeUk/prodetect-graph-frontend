import { RuleTestEvidence } from './rule.model';

export type AlertStatus = 'NEW' | 'UNDER_REVIEW' | 'RESOLVED' | 'ESCALATED';
export type AlertSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface TransactionAlert {
  id: string;
  institutionId: string;
  ruleId: string;
  ruleName: string;
  transactionId: string;
  flowName: string;
  severity: AlertSeverity;
  matchReason: string;
  evidence: RuleTestEvidence[];
  status: AlertStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AlertInvestigationContext {
  alert: TransactionAlert;
  transaction: Record<string, unknown>;
  sourceEntity: Record<string, unknown> | null;
  targetEntity: Record<string, unknown> | null;
  relatedEntities: Record<string, unknown>[];
  entityGraphUrl: string;
  transactionFlowUrl: string;
}
