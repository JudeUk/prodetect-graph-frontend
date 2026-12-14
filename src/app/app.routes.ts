import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards/auth.guard';

const operationalRoles = ['INSTITUTION_ADMIN', 'ANALYST'];
const superAdminRoles = ['PRODETECT_SUPER_ADMIN'];
const institutionAdminRoles = ['INSTITUTION_ADMIN'];

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'schemas',
    pathMatch: 'full'
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/auth/login/login').then(m => m.Login)
  },
  {
    path: 'activate-account',
    loadComponent: () =>
      import('./pages/auth/accept-invitation/accept-invitation')
        .then(m => m.AcceptInvitation)
  },
  {
    path: 'accept-invitation',
    loadComponent: () =>
      import('./pages/auth/accept-invitation/accept-invitation')
        .then(m => m.AcceptInvitation)
  },
  {
    path: 'forgot-password',
    loadComponent: () =>
      import('./pages/auth/forgot-password/forgot-password')
        .then(m => m.ForgotPassword)
  },
  {
    path: 'reset-password',
    loadComponent: () =>
      import('./pages/auth/reset-password/reset-password')
        .then(m => m.ResetPassword)
  },
  {
    path: 'institutions',
    canActivate: [authGuard, roleGuard],
    data: { roles: superAdminRoles },
    loadComponent: () =>
      import('./pages/institutions/institutions')
        .then(m => m.Institutions)
  },
  {
    path: 'users',
    canActivate: [authGuard, roleGuard],
    data: { roles: institutionAdminRoles },
    loadComponent: () =>
      import('./pages/users/users').then(m => m.Users)
  },
  {
    path: 'api-access',
    canActivate: [authGuard, roleGuard],
    data: { roles: institutionAdminRoles },
    loadComponent: () =>
      import('./pages/api-access/api-access').then(m => m.ApiAccess)
  },
  {
    path: 'schemas',
    canActivate: [authGuard, roleGuard],
    data: { roles: operationalRoles },
    loadComponent: () =>
      import('./pages/schema-builder/schema-builder')
        .then(m => m.SchemaBuilder)
  },
  {
    path: 'entities',
    canActivate: [authGuard, roleGuard],
    data: { roles: operationalRoles },
    loadComponent: () =>
      import('./pages/entities/entities')
        .then(m => m.Entities)
  },
  {
  path: 'graph',
  canActivate: [authGuard, roleGuard],
  data: { roles: operationalRoles },
  loadComponent: () =>
    import('./pages/graph/graph').then(m => m.Graph)
},

{
  path: 'transaction-flow',
  canActivate: [authGuard, roleGuard],
  data: { roles: operationalRoles },
  loadComponent: () =>
    import('./pages/transaction-flow/transaction-flow')
      .then(m => m.TransactionFlow)
},
{
  path: 'relationships',
  canActivate: [authGuard, roleGuard],
  data: { roles: operationalRoles },
  loadComponent: () =>
    import('./pages/relationships/relationships')
      .then(m => m.Relationships)
},
{
  path: 'rules',
  canActivate: [authGuard, roleGuard],
  data: { roles: operationalRoles },
  loadComponent: () =>
    import('./pages/rules/rules').then(m => m.Rules)
},
{
  path: 'rules/new',
  canActivate: [authGuard, roleGuard],
  data: { roles: operationalRoles },
  loadComponent: () =>
    import('./pages/rules/rule-editor').then(m => m.RuleEditor)
},
{
  path: 'rules/:ruleId/test',
  canActivate: [authGuard, roleGuard],
  data: { roles: operationalRoles },
  loadComponent: () =>
    import('./pages/rules/rule-test').then(m => m.RuleTest)
},
{
  path: 'rules/:ruleId',
  canActivate: [authGuard, roleGuard],
  data: { roles: operationalRoles },
  loadComponent: () =>
    import('./pages/rules/rule-editor').then(m => m.RuleEditor)
},
{
  path: 'alerts',
  canActivate: [authGuard, roleGuard],
  data: { roles: operationalRoles },
  loadComponent: () =>
    import('./pages/alerts/alerts').then(m => m.Alerts)
},
{
  path: 'alerts/:alertId',
  canActivate: [authGuard, roleGuard],
  data: { roles: operationalRoles },
  loadComponent: () =>
    import('./pages/alerts/alert-investigation')
      .then(m => m.AlertInvestigation)
}

];