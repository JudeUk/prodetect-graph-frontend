import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { SchemaBuilder } from './schema-builder';
import { SchemaService } from '../../core/services/schema.services';
import { AuthService } from '../../core/services/auth.service';
import { EntitySchema } from '../../models/schema.model';

describe('SchemaBuilder', () => {
  const schemas: EntitySchema[] = [
    {
      id: 'customer-schema',
      institutionId: 'demo-bank',
      name: 'Customer',
      label: 'Customer',
      fieldsJson: JSON.stringify([
        {
          name: 'customerId',
          label: 'Customer ID',
          type: 'STRING',
          required: true,
          unique: true
        },
        {
          name: 'customerName',
          label: 'Customer name',
          type: 'STRING',
          required: false,
          unique: false
        }
      ]),
      relationshipsJson: '[]',
      createdAt: '2026-01-01T00:00:00Z'
    }
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SchemaBuilder],
      providers: [
        provideRouter([]),
        {
          provide: SchemaService,
          useValue: {
            getSchemas: () => of(schemas),
            createSchema: () => of(schemas[0])
          }
        },
        {
          provide: AuthService,
          useValue: {
            institutionId: 'demo-bank'
          }
        }
      ]
    }).compileComponents();
  });

  it('offers existing target entities and matching unique target fields', () => {
    const fixture = TestBed.createComponent(SchemaBuilder);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    component.fields = [
      {
        name: 'customerId',
        label: 'Customer ID',
        type: 'STRING',
        required: true,
        unique: true
      }
    ];
    component.addRelationship();
    const relationship = component.relationships[0];
    relationship.sourceField = 'customerId';
    relationship.targetEntity = 'Customer';

    expect(component.schemas.map(schema => schema.name)).toContain('Customer');
    expect(component.getTargetFields(relationship).map(field => field.name))
      .toEqual(['customerId']);
  });
});
