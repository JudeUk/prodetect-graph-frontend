import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';

import { TransactionFlow } from './transaction-flow';
import { TransactionFlowService } from '../../core/services/transaction-flow.service';
import { TransactionFlowConfigService } from '../../core/services/transaction-flow-config.service';
import { SchemaService } from '../../core/services/schema.services';
import { AuthService } from '../../core/services/auth.service';

describe('TransactionFlow', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TransactionFlow],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: {
                get: () => null
              }
            }
          }
        },
        { provide: TransactionFlowService, useValue: {} },
        { provide: TransactionFlowConfigService, useValue: {} },
        { provide: SchemaService, useValue: {} },
        {
          provide: AuthService,
          useValue: {
            institutionId: 'demo-bank'
          }
        }
      ]
    }).compileComponents();
  });

  it('builds a request preview from saved flow configuration', () => {
    const fixture = TestBed.createComponent(TransactionFlow);
    const component = fixture.componentInstance;

    component.previewSavedConfiguration({
      id: 'flow-1',
      institutionId: 'demo-bank',
      name: 'wallet_transfer',
      label: 'Wallet transfer',
      sourceEntityType: 'Account',
      targetEntityType: 'Wallet',
      mappingsJson: JSON.stringify({
        transactionId: 'transactionId',
        sourceEntityId: 'sourceEntityId',
        targetEntityId: 'targetEntityId',
        amount: 'amount',
        currency: 'currency',
        transactionDate: 'transactionDate',
        channel: 'channel'
      }),
      fieldsJson: JSON.stringify([
        {
          name: 'deviceScore',
          label: 'Device score',
          type: 'NUMBER',
          required: true
        }
      ]),
      participantsJson: JSON.stringify([
        {
          role: 'source',
          entityType: 'Account',
          required: true,
          identifierMapping: 'sourceEntityId',
          properties: [],
          relationships: []
        },
        {
          role: 'destination',
          entityType: 'Wallet',
          required: true,
          identifierMapping: 'targetEntityId',
          properties: [],
          relationships: []
        }
      ])
    });

    const preview = JSON.parse(component.contractPreview()) as {
      transaction: Record<string, string>;
      entities: Record<string, { required: boolean }>;
    };

    expect(preview.transaction['amount']).toBe('NUMBER (required)');
    expect(preview.transaction['channel']).toBe('STRING (optional)');
    expect(preview.transaction['deviceScore']).toBe('NUMBER (required)');
    expect(preview.entities['source'].required).toBe(true);
    expect(preview.entities['destination'].required).toBe(true);
  });
});
