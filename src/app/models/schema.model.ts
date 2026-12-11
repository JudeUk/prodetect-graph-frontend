export interface FieldDefinition {
  name: string;
  label: string;
  type: string;
  required: boolean;
  unique: boolean;
}

export interface RelationshipDefinition {
  sourceEntity: string;
  name: string;
  targetEntity: string;
  sourceField: string;
  targetField: string;
}

export interface SchemaRequest {
  institutionId: string;
  name: string;
  label: string;
  fields: FieldDefinition[];
  relationships: RelationshipDefinition[];
}

export interface EntitySchema {
  id: string;
  institutionId: string;
  name: string;
  label: string;
  fieldsJson: string;
  relationshipsJson: string;
  createdAt: string;
}