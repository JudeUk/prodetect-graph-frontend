export interface TransactionFlowField {
  name: string;
  label: string;
  type: string;
  required: boolean;
}

export interface TransactionFlowParticipantProperty {
  name: string;
  required: boolean;
}

export interface TransactionFlowParticipant {
  role: string;
  entityType: string;
  required: boolean;
  identifierMapping: string;
  properties: TransactionFlowParticipantProperty[];
  relationships: string[];
}

export interface TransactionFlowMappings {
  transactionId: string;
  sourceEntityId: string;
  targetEntityId: string;
  amount: string;
  currency: string;
  transactionDate: string;
  status?: string;
  channel?: string;
  reference?: string;
}

export interface TransactionFlowConfiguration {
  id: string;
  institutionId: string;
  name: string;
  label: string;
  sourceEntityType: string;
  targetEntityType: string;
  mappingsJson: string;
  fieldsJson: string;
  participantsJson?: string;
}

export interface TransactionFlowRequest {
  institutionId: string;
  name: string;
  label: string;
  sourceEntityType: string;
  targetEntityType: string;
  mappings: TransactionFlowMappings;
  fields: TransactionFlowField[];
  participants: TransactionFlowParticipant[];
}
