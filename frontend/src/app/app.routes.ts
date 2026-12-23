import { Router, Routes } from '@angular/router';
import { inject } from '@angular/core';
import { PermisosService } from './services/permisos/permisos';
import { LogueadoGuard } from '../guards/logueado';
import { PermisosGuard } from '../guards/permisos';
import { ClienteLogueadoGuard } from '../guards/clienteLogueado';

export const routes: Routes = [
  // ---- Rutas públicas (sin navbar/sidebar) ----
  { path: "login", loadComponent: () => import('./pages/login/login').then((archivo) => archivo.Login) },
  { path: "login-clientes", loadComponent: () => import('./pages/pages-clientes/login-clientes/login-clientes').then((archivo) => archivo.LoginClientes) },
  { path: "crear-contrasena/:token", loadComponent: () => import('./pages/pages-clientes/crear-contrasena/crear-contrasena').then((archivo) => archivo.CrearContrasena) },
  { path: "registro", loadComponent: () => import('./pages/registro/registro').then((archivo) => archivo.Registro) },
  { path: "olvido-clave", loadComponent: () => import('./pages/olvido-clave/olvido-clave').then((archivo) => archivo.OlvidoClave) },
  { path: "resetear-clave", loadComponent: () => import('./pages/resetear-clave/resetear-clave').then((archivo) => archivo.ResetearClave) },
  // Formulario público de consultas (llegan desde Instagram, WhatsApp, TikTok y Facebook con ?origen=...)
  { path: "consulta", loadComponent: () => import('./pages/consulta/consulta').then((archivo) => archivo.Consulta) },

  //  Portal de clientes
  {
    path: "",
    loadComponent: () => import('./shell-clientes/shell-clientes').then((archivo) => archivo.ShellClientes),
    canActivate: [ClienteLogueadoGuard],
    children: 
    [
      {path: "portal-cliente", loadComponent: () => import('./pages/pages-clientes/portal-cliente/portal-cliente')
        .then((archivo) => archivo.PortalCliente), canActivate: [ClienteLogueadoGuard]
      },
      {path: "cuenta-corriente", loadComponent: () => import('./pages/pages-clientes/cuenta-corriente/cuenta-corriente')
        .then((archivo) => archivo.CuentaCorriente), canActivate: [ClienteLogueadoGuard]
      },
      {path: "presupuesto", loadComponent: () => import('./pages/pages-clientes/presupuesto/presupuesto')
        .then((archivo) => archivo.Presupuesto), canActivate: [ClienteLogueadoGuard]
      },
      {path: "disenio", loadComponent: () => import('./pages/pages-clientes/disenio/disenio')
        .then((archivo) => archivo.Disenio), canActivate: [ClienteLogueadoGuard]
      },
      {path: "talles", loadComponent: () => import('./pages/pages-clientes/talles/talles')
        .then((archivo) => archivo.Talles), canActivate: [ClienteLogueadoGuard],
        children:
        [
          { path: '', redirectTo: 'tutorial', pathMatch: 'full' },
          {
            path: "tutorial",
            loadComponent: () => import('./pages/pages-clientes/talles/tutorial/tutorial').then((archivo) => archivo.Tutorial),
          },
          {
            path: "carga",
            loadComponent: () => import('./pages/pages-clientes/talles/carga/carga').then((archivo) => archivo.Carga),
          },
        ]
      },
      {path: "contrato", loadComponent: () => import('./pages/pages-clientes/contrato/contrato')
        .then((archivo) => archivo.Contrato), canActivate: [ClienteLogueadoGuard]
      },
  ]
  },

  {
    path: "",
    loadComponent: () => import('./shell/shell').then((archivo) => archivo.Shell),
    canActivate: [LogueadoGuard],
    children: [
      { path: "home", loadComponent: () => import('./pages/home/home').then((archivo) => archivo.Home) },
      {
        path: "novedades",
        loadComponent: () => import('./pages/novedades/novedades').then((archivo) => archivo.Novedades),
        canActivate: [() => {
          const permisos = inject(PermisosService);
          return permisos.tienePermiso('ver_novedades_ventas') || permisos.tienePermiso('ver_novedades_produccion')
            || inject(Router).createUrlTree(['/home']);
        }],
      },
       { path: "pruebas", loadComponent: () => import('./pages/pruebas-pagos/pruebas-pagos').then((archivo) => archivo.PruebasPagos) },
      {
        path: "usuarios",
        loadComponent: () => import('./pages/usuarios/usuarios').then((archivo) => archivo.Usuarios),
        canActivate: [PermisosGuard],
        data: { permiso: 'ver_usuarios' }
      },
      {
        path: "bancos",
        loadComponent: () => import('./pages/bancos/bancos').then((archivo) => archivo.Bancos),
        canActivate: [PermisosGuard],
        data: { permiso: 'ver_bancos' }
      },
      {
        path: "movimientos-caja",
        loadComponent: () => import('./pages/movimientos-caja/movimientos-caja').then((archivo) => archivo.MovimientosCaja),
        canActivate: [PermisosGuard],
        data: { permiso: 'ver_caja' }
      },
      {
        path: "productos",
        loadComponent: () => import('./pages/productos/productos').then((archivo) => archivo.Productos),
        canActivate: [PermisosGuard],
        data: { permiso: 'ver_pagina_productos' }
      },
      {
        path: "ventas",
        loadComponent: () => import('./pages/ventas/ventas').then((archivo) => archivo.Ventas),
        canActivate: [PermisosGuard],
        data: { permiso: 'crear_pedido' }
      },
      {
        path: "clientes",
        loadComponent: () => import('./pages/clientes/clientes').then((archivo) => archivo.Clientes),
        canActivate: [PermisosGuard],
        data: { permiso: 'ver_clientes' },
      },
      {
        path: "talles-diseño",
        loadComponent: () => import('./pages/talles-disenio/talles-disenio').then((archivo) => archivo.TallesDisenio),
        canActivate: [PermisosGuard],
        data: { permiso: 'ver_talles_disenio' },
      },
      {
        path: "control-fabrica",
        loadComponent: () => import('./pages/control-fabrica/control-fabrica').then((archivo) => archivo.ControlFabrica),
        canActivate: [PermisosGuard],
        data: { permiso: 'ver_control_produccion' },
      },
      {
        path: "muestras-fisicas",
        loadComponent: () => import('./pages/muestras-fisicas/muestras-fisicas').then((archivo) => archivo.MuestrasFisicas),
        canActivate: [PermisosGuard],
        data: { permiso: 'ver_tabla_muestras_fisicas' },
      },
      {
        path: "banderas",
        loadComponent: () => import('./pages/banderas/banderas').then((archivo) => archivo.Banderas),
        canActivate: [PermisosGuard],
        data: { permiso: 'ver_banderas' },
      },
      {
        path: "deudores",
        loadComponent: () => import('./pages/deudores/deudores').then((archivo) => archivo.Deudores),
        canActivate: [PermisosGuard],
        data: { permiso: 'ver_deudores' },
      },
      {
        path: "consultas",
        loadComponent: () => import('./pages/consultas/consultas').then((archivo) => archivo.Consultas),
        canActivate: [PermisosGuard],
        data: { permiso: 'ver_consultas' },
      },
      {
        path: "consultas/por-asignar",
        loadComponent: () => import('./pages/consultas/por-asignar/por-asignar').then((archivo) => archivo.PorAsignar),
        canActivate: [PermisosGuard],
        data: { permiso: 'asignar_consultas' },
      },
      {
        path: "consultas/feriados",
        loadComponent: () => import('./pages/consultas/feriados/feriados').then((archivo) => archivo.Feriados),
        canActivate: [PermisosGuard],
        data: { permiso: 'asignar_consultas' },
      },
      {
        path: "pagina-web",
        loadComponent: () => import('./pages/pagina-web/pagina-web').then((archivo) => archivo.PaginaWeb),
        canActivate: [PermisosGuard],
        data: { permiso: 'editar_web' },
      },
      {
        path: "estadisticas",
        loadComponent: () => import('./pages/estadisticas/estadisticas').then((archivo) => archivo.Estadisticas),
        canActivate: [PermisosGuard],
        data: { permiso: 'ver_estadisticas' },
        children: [
          { path: '', redirectTo: 'ventas', pathMatch: 'full' },
          {
            path: "ventas",
            loadComponent: () => import('./pages/estadisticas/ventas/ventas').then((archivo) => archivo.Ventas),
          },
          {
            path: "produccion",
            loadComponent: () => import('./pages/estadisticas/produccion/produccion').then((archivo) => archivo.Produccion),
          },
          {
            path: "bancos",
            loadComponent: () => import('./pages/estadisticas/bancos/bancos').then((archivo) => archivo.Bancos),
          },
          {
            path: "cobranzas",
            loadComponent: () => import('./pages/estadisticas/cobranzas/cobranzas').then((archivo) => archivo.Cobranzas),
          },
          {
            path: "consultas",
            loadComponent: () => import('./pages/estadisticas/consultas/consultas').then((archivo) => archivo.Consultas),
          },
        ]
      },
      {
        path: "auditoria",
        loadComponent: () => import('./pages/auditoria/auditoria').then((archivo) => archivo.Auditoria),
        canActivate: [PermisosGuard],
        data: { permiso: 'ver_auditoria' },
      },
      {
        path: "clientes/:id",
        loadComponent: () => import('./pages/clientes/colegio-detalle/colegio-detalle').then((archivo) => archivo.ColegioDetalle),
        canActivate: [PermisosGuard],
        data: { permiso: 'ver_clientes' },
        children: [
          { path: '', redirectTo: 'datos', pathMatch: 'full' },
          {
            path: "datos",
            loadComponent: () => import('./pages/clientes/colegio-detalle/datos/datos').then((archivo) => archivo.Datos),
            canActivate: [PermisosGuard],
            data: { permiso: 'ver_clientes_datos' },
          },
          {
            path: "presupuesto",
            loadComponent: () => import('./pages/clientes/colegio-detalle/presupuesto/presupuesto').then((archivo) => archivo.Presupuesto),
            canActivate: [PermisosGuard],
            data: { permiso: 'ver_clientes_presupuesto' },
          },
          {
            path: "administrativo",
            loadComponent: () => import('./pages/clientes/colegio-detalle/administrativo/administrativo').then((archivo) => archivo.Administrativo),
            canActivate: [PermisosGuard],
            data: { permiso: 'ver_clientes_administrativo' },
            children: [
              { path: '', redirectTo: 'cuenta-corriente', pathMatch: 'full' },
              {
                path: "cuenta-corriente",
                loadComponent: () => import('./pages/clientes/colegio-detalle/administrativo/cuenta-corriente/cuenta-corriente').then((archivo) => archivo.CuentaCorriente),
              },
              {
                path: "contrato",
                loadComponent: () => import('./pages/clientes/colegio-detalle/administrativo/contrato/contrato').then((archivo) => archivo.Contrato),
              },
            ],
          },
          {
            path: "clientes-talles-diseño",
            loadComponent: () => import('./pages/clientes/colegio-detalle/talles-disenio/talles-disenio').then((archivo) => archivo.TallesDisenio),
            canActivate: [PermisosGuard],
            data: { permiso: 'ver_clientes_talles_disenio' },
          },
        ]
      },
      { path: "", redirectTo: "home", pathMatch: 'full' },
    ]
  },
];