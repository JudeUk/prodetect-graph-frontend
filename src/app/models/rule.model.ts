export type RuleDataSource = 'TRANSACTION' | 'ENTITY';
export type RuleOperator =
  | 'EQUALS'
  | 'NOT_EQUALS'
  | 'GREATER_THAN'
  | 'GREATER_THAN_OR_EQUAL'
  | 'LESS_THAN'
  | 'LESS_THAN_OR_EQUAL'
  | 'CONTAINS'
  | 'IN'
  | 'EXISTS'
  | 'NOT_EXISTS';
export type RuleEntityRole = 'SOURCE' | 'TARGET' | 'RELATED';
export type RuleSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface RuleCondition {
  dataSource: RuleDataSource;
  field: string;
  operator: RuleOperator;
  value: unknown;
  entityType?: string;
  entityRole?: RuleEntityRole;
  relationshipType?: string;
}

export interface TransactionRuleRequest {
  name: string;
  flowName: string | null;
  severity: RuleSeverity;
  matchMode: 'AND' | 'OR';
  enabled: boolean;
  conditions: RuleCondition[];
}

export interface TransactionRule extends TransactionRuleRequest {
  id: string;
  institutionId: string;
  conditionsJson: string;
  createdAt: string;
  updatedAt: string;
}

export interface RuleTestEvidence {
  dataSource: RuleDataSource;
  field: string;
  operator: RuleOperator;
  actual: unknown;
  expected: unknown;
  entityType?: string;
  entityId?: string;
}

export interface RuleTestResult {
  ruleId: string;
  ruleName: string;
  matched: boolean;
  matchReason: string;
  evidence: RuleTestEvidence[];
}
