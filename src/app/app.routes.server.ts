import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  {
    path: 'rules/:ruleId/test',
    renderMode: RenderMode.Server
  },
  {
    path: 'rules/:ruleId',
    renderMode: RenderMode.Server
  },
  {
    path: 'alerts/:alertId',
    renderMode: RenderMode.Server
  },
  {
    path: '**',
    renderMode: RenderMode.Prerender
  }
];
