import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'schemas',
    pathMatch: 'full'
  },
  {
    path: 'schemas',
    loadComponent: () =>
      import('./pages/schema-builder/schema-builder')
        .then(m => m.SchemaBuilder)
  },
  {
    path: 'entities',
    loadComponent: () =>
      import('./pages/entities/entities')
        .then(m => m.Entities)
  },
  {
  path: 'graph',
  loadComponent: () =>
    import('./pages/graph/graph').then(m => m.Graph)
},

{
  path: 'transaction-flow',
  loadComponent: () =>
    import('./pages/transaction-flow/transaction-flow')
      .then(m => m.TransactionFlow)
},
{
  path: 'relationships',
  loadComponent: () =>
    import('./pages/relationships/relationships')
      .then(m => m.Relationships)
},
{
  path: 'rules',
  loadComponent: () =>
    import('./pages/rules/rules').then(m => m.Rules)
},
{
  path: 'rules/new',
  loadComponent: () =>
    import('./pages/rules/rule-editor').then(m => m.RuleEditor)
},
{
  path: 'rules/:ruleId/test',
  loadComponent: () =>
    import('./pages/rules/rule-test').then(m => m.RuleTest)
},
{
  path: 'rules/:ruleId',
  loadComponent: () =>
    import('./pages/rules/rule-editor').then(m => m.RuleEditor)
},
{
  path: 'alerts',
  loadComponent: () =>
    import('./pages/alerts/alerts').then(m => m.Alerts)
},
{
  path: 'alerts/:alertId',
  loadComponent: () =>
    import('./pages/alerts/alert-investigation')
      .then(m => m.AlertInvestigation)
}

];