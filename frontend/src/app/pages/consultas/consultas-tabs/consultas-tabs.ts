import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { PermisosService } from '../../../services/permisos/permisos';

// Pestañas de Consultas. "Por asignar" y "Feriados" solo las ve quien puede asignar (supervisión);
// sin ese permiso no se muestran pestañas.
@Component({
  selector: 'app-consultas-tabs',
  imports: [RouterLink, RouterLinkActive],
  template: `
    @if (puedeAsignar) {
      <nav class="consultas-tabs" aria-label="Secciones de consultas">
        <a routerLink="/consultas" routerLinkActive="is-active" [routerLinkActiveOptions]="{ exact: true }">Consultas</a>
        <a routerLink="/consultas/por-asignar" routerLinkActive="is-active">Por asignar</a>
        <a routerLink="/consultas/feriados" routerLinkActive="is-active">Feriados</a>
      </nav>
    }
  `,
  styles: `
    .consultas-tabs { border-bottom: 1px solid var(--color-border); display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .consultas-tabs a {
      border-bottom: 2px solid transparent; color: var(--color-text-muted); font-weight: var(--font-weight-bold);
      padding: var(--space-3) var(--space-2); text-decoration: none;
      transition: color var(--transition-fast), border-color var(--transition-fast);
    }
    .consultas-tabs a:hover { color: var(--color-primary-700); }
    .consultas-tabs a.is-active { border-color: var(--color-primary-700); color: var(--color-primary-700); }
    .consultas-tabs a:focus-visible { box-shadow: var(--focus-ring); outline: 0; }
  `,
})
export class ConsultasTabs
{
  readonly puedeAsignar = inject(PermisosService).tienePermiso('asignar_consultas');
}
