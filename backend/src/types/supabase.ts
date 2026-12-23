export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      agregados: {
        Row: {
          agregado: string | null
          id: number
          individual: boolean | null
          precio: number | null
        }
        ComputedFields: never
        Insert: {
          agregado?: string | null
          id?: number
          individual?: boolean | null
          precio?: number | null
        }
        Update: {
          agregado?: string | null
          id?: number
          individual?: boolean | null
          precio?: number | null
        }
        Relationships: []
      }
      agregados_globales_pedido: {
        Row: {
          id: number
          id_agregado: number | null
          id_pedido: number | null
          precio: number
        }
        ComputedFields: never
        Insert: {
          id?: number
          id_agregado?: number | null
          id_pedido?: number | null
          precio: number
        }
        Update: {
          id?: number
          id_agregado?: number | null
          id_pedido?: number | null
          precio?: number
        }
        Relationships: [
          {
            foreignKeyName: "agregados_globales_pedido_id_agregado_fkey"
            columns: ["id_agregado"]
            isOneToOne: false
            referencedRelation: "agregados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agregados_globales_pedido_id_pedido_fkey"
            columns: ["id_pedido"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      agregados_historial: {
        Row: {
          id: number
          id_agregado: number
          precio: number | null
          vigente_desde: string
        }
        ComputedFields: never
        Insert: {
          id?: never
          id_agregado: number
          precio?: number | null
          vigente_desde?: string
        }
        Update: {
          id?: never
          id_agregado?: number
          precio?: number | null
          vigente_desde?: string
        }
        Relationships: []
      }
      alumnos_responsables: {
        Row: {
          apellido: string | null
          id: number
          id_grupo: number
          nombre: string | null
          principal: boolean
          telefono: string | null
        }
        ComputedFields: never
        Insert: {
          apellido?: string | null
          id?: number
          id_grupo: number
          nombre?: string | null
          principal?: boolean
          telefono?: string | null
        }
        Update: {
          apellido?: string | null
          id?: number
          id_grupo?: number
          nombre?: string | null
          principal?: boolean
          telefono?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "alumnos_responsables_id_grupo_fkey"
            columns: ["id_grupo"]
            isOneToOne: false
            referencedRelation: "grupos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alumnos_responsables_id_grupo_fkey"
            columns: ["id_grupo"]
            isOneToOne: false
            referencedRelation: "pagos_banco"
            referencedColumns: ["id_grupo"]
          },
        ]
      }
      auditoria: {
        Row: {
          accion: string
          created_at: string
          dato_anterior: string | null
          dato_nuevo: string | null
          despues_produccion: boolean
          id: number
          id_cliente: number | null
          id_pedido: number | null
          registro_id_modificado: number | null
          tabla: string
          usuario: number | null
        }
        ComputedFields: never
        Insert: {
          accion: string
          created_at?: string
          dato_anterior?: string | null
          dato_nuevo?: string | null
          despues_produccion?: boolean
          id?: number
          id_cliente?: number | null
          id_pedido?: number | null
          registro_id_modificado?: number | null
          tabla: string
          usuario?: number | null
        }
        Update: {
          accion?: string
          created_at?: string
          dato_anterior?: string | null
          dato_nuevo?: string | null
          despues_produccion?: boolean
          id?: number
          id_cliente?: number | null
          id_pedido?: number | null
          registro_id_modificado?: number | null
          tabla?: string
          usuario?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "auditoria_id_cliente_fkey"
            columns: ["id_cliente"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_id_pedido_fkey"
            columns: ["id_pedido"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_usuario_fkey"
            columns: ["usuario"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      banderas_pedido: {
        Row: {
          created_at: string
          enviado_produccion: boolean
          estado_boceto: string
          id: number
          id_disenadora: number | null
          id_pedido: number
          motivo_perdida_beneficio: string | null
          origen: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enviado_produccion?: boolean
          estado_boceto?: string
          id?: never
          id_disenadora?: number | null
          id_pedido: number
          motivo_perdida_beneficio?: string | null
          origen: string
        }
        Update: {
          created_at?: string
          enviado_produccion?: boolean
          estado_boceto?: string
          id?: never
          id_disenadora?: number | null
          id_pedido?: number
          motivo_perdida_beneficio?: string | null
          origen?: string
        }
        Relationships: [
          {
            foreignKeyName: "banderas_pedido_id_disenadora_fkey"
            columns: ["id_disenadora"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "banderas_pedido_id_pedido_fkey"
            columns: ["id_pedido"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      beneficios: {
        Row: {
          beneficio: string | null
          id: number
          id_producto: number | null
        }
        ComputedFields: never
        Insert: {
          beneficio?: string | null
          id?: number
          id_producto?: number | null
        }
        Update: {
          beneficio?: string | null
          id?: number
          id_producto?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "beneficios_id_producto_fkey"
            columns: ["id_producto"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
        ]
      }
      beneficios_pedido: {
        Row: {
          cantidad: number
          id: number
          id_beneficio: number
          id_pedido: number
        }
        ComputedFields: never
        Insert: {
          cantidad?: number
          id?: number
          id_beneficio: number
          id_pedido: number
        }
        Update: {
          cantidad?: number
          id?: number
          id_beneficio?: number
          id_pedido?: number
        }
        Relationships: [
          {
            foreignKeyName: "beneficios_pedido_id_beneficio_fkey"
            columns: ["id_beneficio"]
            isOneToOne: false
            referencedRelation: "beneficios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "beneficios_pedido_id_pedido_fkey"
            columns: ["id_pedido"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      clientes: {
        Row: {
          contrasena_hash: string | null
          created_at: string
          id: number
          id_grupo: number
          token_activacion_expira: string | null
          token_activacion_hash: string | null
          usuario: string
        }
        ComputedFields: never
        Insert: {
          contrasena_hash?: string | null
          created_at?: string
          id?: number
          id_grupo: number
          token_activacion_expira?: string | null
          token_activacion_hash?: string | null
          usuario: string
        }
        Update: {
          contrasena_hash?: string | null
          created_at?: string
          id?: number
          id_grupo?: number
          token_activacion_expira?: string | null
          token_activacion_hash?: string | null
          usuario?: string
        }
        Relationships: [
          {
            foreignKeyName: "clientes_id_grupo_fkey"
            columns: ["id_grupo"]
            isOneToOne: true
            referencedRelation: "grupos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clientes_id_grupo_fkey"
            columns: ["id_grupo"]
            isOneToOne: true
            referencedRelation: "pagos_banco"
            referencedColumns: ["id_grupo"]
          },
        ]
      }
      colegios: {
        Row: {
          id: number
          localidad: string
          nombre: string
          provincia: string
          zona_sur: boolean
        }
        ComputedFields: never
        Insert: {
          id?: number
          localidad: string
          nombre: string
          provincia: string
          zona_sur?: boolean
        }
        Update: {
          id?: number
          localidad?: string
          nombre?: string
          provincia?: string
          zona_sur?: boolean
        }
        Relationships: []
      }
      consultas: {
        Row: {
          asignado_automatico: boolean
          cantidad_egresados: number | null
          colegio: string
          created_at: string
          dia_laboral: string
          id: number
          id_vendedora: number | null
          localidad: string
          modalidad: string | null
          nivel: string
          nombre: string
          nro_wpp: string
          nro_wpp_digitos: string | null
          origen: string | null
          promo: number | null
          provincia: string
          zona_sur: boolean
        }
        ComputedFields: never
        Insert: {
          asignado_automatico?: boolean
          cantidad_egresados?: number | null
          colegio: string
          created_at?: string
          dia_laboral?: string
          id?: never
          id_vendedora?: number | null
          localidad: string
          modalidad?: string | null
          nivel: string
          nombre: string
          nro_wpp: string
          nro_wpp_digitos?: never
          origen?: string | null
          promo?: number | null
          provincia: string
          zona_sur?: boolean
        }
        Update: {
          asignado_automatico?: boolean
          cantidad_egresados?: number | null
          colegio?: string
          created_at?: string
          dia_laboral?: string
          id?: never
          id_vendedora?: number | null
          localidad?: string
          modalidad?: string | null
          nivel?: string
          nombre?: string
          nro_wpp?: string
          nro_wpp_digitos?: never
          origen?: string | null
          promo?: number | null
          provincia?: string
          zona_sur?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "consultas_id_vendedora_fkey"
            columns: ["id_vendedora"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      contratos: {
        Row: {
          fecha_firma: string | null
          fecha_generacion: string | null
          firmado: boolean | null
          grupo: number | null
          id: number
        }
        ComputedFields: never
        Insert: {
          fecha_firma?: string | null
          fecha_generacion?: string | null
          firmado?: boolean | null
          grupo?: number | null
          id?: number
        }
        Update: {
          fecha_firma?: string | null
          fecha_generacion?: string | null
          firmado?: boolean | null
          grupo?: number | null
          id?: number
        }
        Relationships: [
          {
            foreignKeyName: "contratos_grupo_fkey"
            columns: ["grupo"]
            isOneToOne: false
            referencedRelation: "grupos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_grupo_fkey"
            columns: ["grupo"]
            isOneToOne: false
            referencedRelation: "pagos_banco"
            referencedColumns: ["id_grupo"]
          },
        ]
      }
      criterios_vendedoras: {
        Row: {
          disponible: boolean
          id_vendedora: number
          maximo_consultas: number
          nro_wpp: string | null
          puede_consultas_esta_promo: boolean
          puede_consultas_int_prim: boolean
          puede_consultas_int_sec: boolean
          puede_consultas_otros_prim: boolean
          puede_consultas_otros_sec: boolean
          puede_consultas_promo_siguiente: boolean
          puede_consultas_zs_prim: boolean
          puede_consultas_zs_sec: boolean
          puede_jardin: boolean
          puede_mas_60: boolean
          satelite: boolean
        }
        ComputedFields: never
        Insert: {
          disponible?: boolean
          id_vendedora: number
          maximo_consultas?: number
          nro_wpp?: string | null
          puede_consultas_esta_promo?: boolean
          puede_consultas_int_prim?: boolean
          puede_consultas_int_sec?: boolean
          puede_consultas_otros_prim?: boolean
          puede_consultas_otros_sec?: boolean
          puede_consultas_promo_siguiente?: boolean
          puede_consultas_zs_prim?: boolean
          puede_consultas_zs_sec?: boolean
          puede_jardin?: boolean
          puede_mas_60?: boolean
          satelite?: boolean
        }
        Update: {
          disponible?: boolean
          id_vendedora?: number
          maximo_consultas?: number
          nro_wpp?: string | null
          puede_consultas_esta_promo?: boolean
          puede_consultas_int_prim?: boolean
          puede_consultas_int_sec?: boolean
          puede_consultas_otros_prim?: boolean
          puede_consultas_otros_sec?: boolean
          puede_consultas_promo_siguiente?: boolean
          puede_consultas_zs_prim?: boolean
          puede_consultas_zs_sec?: boolean
          puede_jardin?: boolean
          puede_mas_60?: boolean
          satelite?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "criterios_vendedoras_id_vendedora_fkey"
            columns: ["id_vendedora"]
            isOneToOne: true
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      cuotas: {
        Row: {
          estado: string | null
          fecha_vencimiento: string | null
          id: number
          id_pedido: number
          importe: number | null
          monto_cubierto: number
          numero: number | null
        }
        ComputedFields: never
        Insert: {
          estado?: string | null
          fecha_vencimiento?: string | null
          id?: number
          id_pedido: number
          importe?: number | null
          monto_cubierto?: number
          numero?: number | null
        }
        Update: {
          estado?: string | null
          fecha_vencimiento?: string | null
          id?: number
          id_pedido?: number
          importe?: number | null
          monto_cubierto?: number
          numero?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "cuotas_pedido_fkey"
            columns: ["id_pedido"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      documentos: {
        Row: {
          archivo_url: string | null
          created_at: string | null
          id: number
          id_grupo: number
          tipo: string | null
        }
        ComputedFields: never
        Insert: {
          archivo_url?: string | null
          created_at?: string | null
          id?: number
          id_grupo: number
          tipo?: string | null
        }
        Update: {
          archivo_url?: string | null
          created_at?: string | null
          id?: number
          id_grupo?: number
          tipo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documentos_grupo_fkey"
            columns: ["id_grupo"]
            isOneToOne: false
            referencedRelation: "grupos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_grupo_fkey"
            columns: ["id_grupo"]
            isOneToOne: false
            referencedRelation: "pagos_banco"
            referencedColumns: ["id_grupo"]
          },
        ]
      }
      feriados: {
        Row: {
          fecha: string
        }
        Insert: {
          fecha: string
        }
        Update: {
          fecha?: string
        }
        Relationships: []
      }
      grupos: {
        Row: {
          cantidad_egresados: number | null
          created_at: string | null
          fecha_venta: string
          id: number
          id_colegio: number
          nivel: string | null
          orientacion: string | null
          promo: number | null
          turno: string | null
        }
        ComputedFields: never
        Insert: {
          cantidad_egresados?: number | null
          created_at?: string | null
          fecha_venta?: string
          id?: number
          id_colegio: number
          nivel?: string | null
          orientacion?: string | null
          promo?: number | null
          turno?: string | null
        }
        Update: {
          cantidad_egresados?: number | null
          created_at?: string | null
          fecha_venta?: string
          id?: number
          id_colegio?: number
          nivel?: string | null
          orientacion?: string | null
          promo?: number | null
          turno?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grupos_colegio_fkey"
            columns: ["id_colegio"]
            isOneToOne: false
            referencedRelation: "colegios"
            referencedColumns: ["id"]
          },
        ]
      }
      movimientos_caja: {
        Row: {
          categoria: string | null
          descripcion: string | null
          fecha: string
          id: number
          monto: number | null
          tipo: string | null
          usuario: number | null
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          descripcion?: string | null
          fecha: string
          id?: number
          monto?: number | null
          tipo?: string | null
          usuario?: number | null
        }
        Update: {
          categoria?: string | null
          descripcion?: string | null
          fecha?: string
          id?: number
          monto?: number | null
          tipo?: string | null
          usuario?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "movimientos_caja_usuario_fkey"
            columns: ["usuario"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      muestras_fisicas: {
        Row: {
          envio: boolean | null
          estado: string | null
          fecha_devolucion: string | null
          fecha_entrega: string | null
          id: number
          id_pedido: number
          muestras: string | null
        }
        ComputedFields: never
        Insert: {
          envio?: boolean | null
          estado?: string | null
          fecha_devolucion?: string | null
          fecha_entrega?: string | null
          id?: number
          id_pedido: number
          muestras?: string | null
        }
        Update: {
          envio?: boolean | null
          estado?: string | null
          fecha_devolucion?: string | null
          fecha_entrega?: string | null
          id?: number
          id_pedido?: number
          muestras?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "muestras_fisicas_id_pedido_fkey"
            columns: ["id_pedido"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      notificaciones_whatsapp: {
        Row: {
          estado: string
          fecha_programada: string | null
          id: number
          id_cuota: number | null
          id_pedido: number
          plantilla: string
          sector: string
        }
        ComputedFields: never
        Insert: {
          estado?: string
          fecha_programada?: string | null
          id?: number
          id_cuota?: number | null
          id_pedido: number
          plantilla: string
          sector: string
        }
        Update: {
          estado?: string
          fecha_programada?: string | null
          id?: number
          id_cuota?: number | null
          id_pedido?: number
          plantilla?: string
          sector?: string
        }
        Relationships: [
          {
            foreignKeyName: "notificaciones_whatsapp_id_cuota_fkey"
            columns: ["id_cuota"]
            isOneToOne: false
            referencedRelation: "cuotas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notificaciones_whatsapp_id_pedido_fkey"
            columns: ["id_pedido"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      padres_responsables: {
        Row: {
          apellido: string | null
          dni: string | null
          firma: number | null
          id: number
          id_grupo: number
          mail: string | null
          nombre: string | null
          principal: boolean
          telefono: string | null
        }
        ComputedFields: never
        Insert: {
          apellido?: string | null
          dni?: string | null
          firma?: number | null
          id?: number
          id_grupo: number
          mail?: string | null
          nombre?: string | null
          principal?: boolean
          telefono?: string | null
        }
        Update: {
          apellido?: string | null
          dni?: string | null
          firma?: number | null
          id?: number
          id_grupo?: number
          mail?: string | null
          nombre?: string | null
          principal?: boolean
          telefono?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_firma"
            columns: ["firma"]
            isOneToOne: false
            referencedRelation: "documentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "padres_responsables_id_grupo_fkey"
            columns: ["id_grupo"]
            isOneToOne: false
            referencedRelation: "grupos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "padres_responsables_id_grupo_fkey"
            columns: ["id_grupo"]
            isOneToOne: false
            referencedRelation: "pagos_banco"
            referencedColumns: ["id_grupo"]
          },
        ]
      }
      pagos: {
        Row: {
          aprobado: boolean | null
          banco: string | null
          created_at: string
          detalle_cuotas: Json | null
          entidad_pago: string | null
          enviado_banco: boolean | null
          fecha: string | null
          id: number
          id_documento: number | null
          id_pedido: number | null
          monto: number | null
          motivo: string | null
          nro_transferencia: string | null
        }
        ComputedFields: never
        Insert: {
          aprobado?: boolean | null
          banco?: string | null
          created_at?: string
          detalle_cuotas?: Json | null
          entidad_pago?: string | null
          enviado_banco?: boolean | null
          fecha?: string | null
          id?: number
          id_documento?: number | null
          id_pedido?: number | null
          monto?: number | null
          motivo?: string | null
          nro_transferencia?: string | null
        }
        Update: {
          aprobado?: boolean | null
          banco?: string | null
          created_at?: string
          detalle_cuotas?: Json | null
          entidad_pago?: string | null
          enviado_banco?: boolean | null
          fecha?: string | null
          id?: number
          id_documento?: number | null
          id_pedido?: number | null
          monto?: number | null
          motivo?: string | null
          nro_transferencia?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pagos_id_documento_fkey"
            columns: ["id_documento"]
            isOneToOne: false
            referencedRelation: "documentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagos_pedido_fkey"
            columns: ["id_pedido"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos: {
        Row: {
          cantidad_hermanos: number | null
          colores: string | null
          con_senia: boolean
          envio_gratis: boolean | null
          estado_bandera: string
          estado_boceto: string | null
          estado_buzos: string
          estado_camperas: string
          estado_chombas: string
          estado_general: string | null
          estado_pantalon: string
          estado_remeras: string
          estado_talles: string | null
          fecha_aprobacion_boceto: string | null
          fecha_aprobacion_talles: string | null
          fecha_entrega_aproximada: string | null
          id: number
          id_disenadora: number | null
          id_grupo: number
          id_vendedora: number | null
          molderias: string | null
          motivo_cancelacion: string | null
          nro_fabrica: number | null
          observaciones: string | null
          porcentaje_descuento_hermanos: number | null
          senia_total: number | null
          talles: string | null
          talles_edicion_habilitada: boolean
        }
        ComputedFields: never
        Insert: {
          cantidad_hermanos?: number | null
          colores?: string | null
          con_senia: boolean
          envio_gratis?: boolean | null
          estado_bandera?: string
          estado_boceto?: string | null
          estado_buzos?: string
          estado_camperas?: string
          estado_chombas?: string
          estado_general?: string | null
          estado_pantalon?: string
          estado_remeras?: string
          estado_talles?: string | null
          fecha_aprobacion_boceto?: string | null
          fecha_aprobacion_talles?: string | null
          fecha_entrega_aproximada?: string | null
          id?: number
          id_disenadora?: number | null
          id_grupo: number
          id_vendedora?: number | null
          molderias?: string | null
          motivo_cancelacion?: string | null
          nro_fabrica?: number | null
          observaciones?: string | null
          porcentaje_descuento_hermanos?: number | null
          senia_total?: number | null
          talles?: string | null
          talles_edicion_habilitada?: boolean
        }
        Update: {
          cantidad_hermanos?: number | null
          colores?: string | null
          con_senia?: boolean
          envio_gratis?: boolean | null
          estado_bandera?: string
          estado_boceto?: string | null
          estado_buzos?: string
          estado_camperas?: string
          estado_chombas?: string
          estado_general?: string | null
          estado_pantalon?: string
          estado_remeras?: string
          estado_talles?: string | null
          fecha_aprobacion_boceto?: string | null
          fecha_aprobacion_talles?: string | null
          fecha_entrega_aproximada?: string | null
          id?: number
          id_disenadora?: number | null
          id_grupo?: number
          id_vendedora?: number | null
          molderias?: string | null
          motivo_cancelacion?: string | null
          nro_fabrica?: number | null
          observaciones?: string | null
          porcentaje_descuento_hermanos?: number | null
          senia_total?: number | null
          talles?: string | null
          talles_edicion_habilitada?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "pedidos_grupo_fkey"
            columns: ["id_grupo"]
            isOneToOne: false
            referencedRelation: "grupos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_grupo_fkey"
            columns: ["id_grupo"]
            isOneToOne: false
            referencedRelation: "pagos_banco"
            referencedColumns: ["id_grupo"]
          },
          {
            foreignKeyName: "pedidos_id_vendedora_fkey"
            columns: ["id_vendedora"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos_envio: {
        Row: {
          calendario: string
          cant_bultos: number | null
          cotizacion: number | null
          created_at: string
          datos_envio: boolean
          empresa_envio: string | null
          entregado: boolean
          estado: string
          fecha_entrega: string | null
          forma_entrega: string
          id: number
          id_comprobante: number | null
          id_movimiento_caja: number | null
          id_pedido: number
          pago_realizado: string
        }
        ComputedFields: never
        Insert: {
          calendario?: string
          cant_bultos?: number | null
          cotizacion?: number | null
          created_at?: string
          datos_envio?: boolean
          empresa_envio?: string | null
          entregado?: boolean
          estado?: string
          fecha_entrega?: string | null
          forma_entrega: string
          id?: never
          id_comprobante?: number | null
          id_movimiento_caja?: number | null
          id_pedido: number
          pago_realizado?: string
        }
        Update: {
          calendario?: string
          cant_bultos?: number | null
          cotizacion?: number | null
          created_at?: string
          datos_envio?: boolean
          empresa_envio?: string | null
          entregado?: boolean
          estado?: string
          fecha_entrega?: string | null
          forma_entrega?: string
          id?: never
          id_comprobante?: number | null
          id_movimiento_caja?: number | null
          id_pedido?: number
          pago_realizado?: string
        }
        Relationships: [
          {
            foreignKeyName: "pedidos_envio_id_comprobante_fkey"
            columns: ["id_comprobante"]
            isOneToOne: false
            referencedRelation: "documentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_envio_id_movimiento_caja_fkey"
            columns: ["id_movimiento_caja"]
            isOneToOne: false
            referencedRelation: "movimientos_caja"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_envio_id_pedido_fkey"
            columns: ["id_pedido"]
            isOneToOne: true
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      permisos: {
        Row: {
          descripcion: string | null
          id: number
          nombre: string | null
        }
        ComputedFields: never
        Insert: {
          descripcion?: string | null
          id?: number
          nombre?: string | null
        }
        Update: {
          descripcion?: string | null
          id?: number
          nombre?: string | null
        }
        Relationships: []
      }
      precios_productos: {
        Row: {
          activo: boolean
          beneficios: NonNullable<Json>
          cantidad_desde: number
          cantidad_hasta: number
          con_senia: boolean
          cuotas: number
          id: number
          id_producto: number
          valor_cuota: number
          valor_senia: number
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          beneficios?: NonNullable<Json>
          cantidad_desde: number
          cantidad_hasta: number
          con_senia: boolean
          cuotas: number
          id?: number
          id_producto: number
          valor_cuota: number
          valor_senia: number
        }
        Update: {
          activo?: boolean
          beneficios?: NonNullable<Json>
          cantidad_desde?: number
          cantidad_hasta?: number
          con_senia?: boolean
          cuotas?: number
          id?: number
          id_producto?: number
          valor_cuota?: number
          valor_senia?: number
        }
        Relationships: [
          {
            foreignKeyName: "precios_productos_id_producto_fkey"
            columns: ["id_producto"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
        ]
      }
      precios_productos_historial: {
        Row: {
          beneficios: NonNullable<Json>
          cantidad_desde: number
          cantidad_hasta: number
          con_senia: boolean
          cuotas: number
          id: number
          id_precio_producto: number
          id_producto: number
          valor_cuota: number
          valor_senia: number
          vigente_desde: string
        }
        ComputedFields: never
        Insert: {
          beneficios?: NonNullable<Json>
          cantidad_desde: number
          cantidad_hasta: number
          con_senia: boolean
          cuotas: number
          id?: never
          id_precio_producto: number
          id_producto: number
          valor_cuota: number
          valor_senia: number
          vigente_desde?: string
        }
        Update: {
          beneficios?: NonNullable<Json>
          cantidad_desde?: number
          cantidad_hasta?: number
          con_senia?: boolean
          cuotas?: number
          id?: never
          id_precio_producto?: number
          id_producto?: number
          valor_cuota?: number
          valor_senia?: number
          vigente_desde?: string
        }
        Relationships: []
      }
      prendas_pedido: {
        Row: {
          id: number
          id_pedido: number
          id_producto: number | null
          id_producto_pedido: number | null
          inscripcion: string | null
          talle: string | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          id_pedido: number
          id_producto?: number | null
          id_producto_pedido?: number | null
          inscripcion?: string | null
          talle?: string | null
        }
        Update: {
          id?: number
          id_pedido?: number
          id_producto?: number | null
          id_producto_pedido?: number | null
          inscripcion?: string | null
          talle?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prendas_pedido_pedido_fkey"
            columns: ["id_pedido"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prendas_pedido_producto_fkey"
            columns: ["id_producto"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prendas_pedido_producto_pedido_fkey"
            columns: ["id_producto_pedido"]
            isOneToOne: false
            referencedRelation: "productos_pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      producto_componentes: {
        Row: {
          cantidad: number
          id: number
          id_producto_combo: number
          id_producto_componente: number
        }
        ComputedFields: never
        Insert: {
          cantidad?: number
          id?: number
          id_producto_combo: number
          id_producto_componente: number
        }
        Update: {
          cantidad?: number
          id?: number
          id_producto_combo?: number
          id_producto_componente?: number
        }
        Relationships: [
          {
            foreignKeyName: "producto_componentes_combo_fkey"
            columns: ["id_producto_combo"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producto_componentes_componente_fkey"
            columns: ["id_producto_componente"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
        ]
      }
      productos: {
        Row: {
          descripcion: string
          id: number
          nombre: string
        }
        ComputedFields: never
        Insert: {
          descripcion: string
          id?: number
          nombre: string
        }
        Update: {
          descripcion?: string
          id?: number
          nombre?: string
        }
        Relationships: []
      }
      productos_pedidos: {
        Row: {
          agregados: NonNullable<Json>
          cantidad: number
          descripcion: string | null
          id: number
          id_pedido: number
          id_producto_original: number
          precio_manual: number | null
          valor_cuota: number
          valor_senia: number
        }
        ComputedFields: never
        Insert: {
          agregados?: NonNullable<Json>
          cantidad: number
          descripcion?: string | null
          id?: number
          id_pedido: number
          id_producto_original: number
          precio_manual?: number | null
          valor_cuota: number
          valor_senia: number
        }
        Update: {
          agregados?: NonNullable<Json>
          cantidad?: number
          descripcion?: string | null
          id?: number
          id_pedido?: number
          id_producto_original?: number
          precio_manual?: number | null
          valor_cuota?: number
          valor_senia?: number
        }
        Relationships: [
          {
            foreignKeyName: "productos_pedidos_id_pedido_fkey"
            columns: ["id_pedido"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "productos_pedidos_id_producto_original_fkey"
            columns: ["id_producto_original"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          id: number
          nombre_rol: string
          rol: number
        }
        ComputedFields: never
        Insert: {
          id?: number
          nombre_rol: string
          rol: number
        }
        Update: {
          id?: number
          nombre_rol?: string
          rol?: number
        }
        Relationships: []
      }
      roles_permisos: {
        Row: {
          id: number
          permiso_id: number | null
          rol_nro: number | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          permiso_id?: number | null
          rol_nro?: number | null
        }
        Update: {
          id?: number
          permiso_id?: number | null
          rol_nro?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "roles_permisos_permiso_id_fkey"
            columns: ["permiso_id"]
            isOneToOne: false
            referencedRelation: "permisos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roles_permisos_rol_nro_fkey"
            columns: ["rol_nro"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["rol"]
          },
        ]
      }
      sesiones_clientes: {
        Row: {
          creado_en: string
          expira_en: string
          id: string
          id_cliente: number
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          creado_en?: string
          expira_en: string
          id?: string
          id_cliente: number
          token_hash: string
        }
        Update: {
          creado_en?: string
          expira_en?: string
          id?: string
          id_cliente?: number
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "sesiones_clientes_id_cliente_fkey"
            columns: ["id_cliente"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      usuarios: {
        Row: {
          apellido: string | null
          aprobado: boolean
          id: number
          id_auth: string
          nombre: string | null
          rol: number | null
        }
        ComputedFields: never
        Insert: {
          apellido?: string | null
          aprobado?: boolean
          id?: number
          id_auth: string
          nombre?: string | null
          rol?: number | null
        }
        Update: {
          apellido?: string | null
          aprobado?: boolean
          id?: number
          id_auth?: string
          nombre?: string | null
          rol?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "usuarios_rol_fkey"
            columns: ["rol"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["rol"]
          },
        ]
      }
      web_disenios: {
        Row: {
          created_at: string
          id: number
          nombre: string
          orden: number
        }
        Insert: {
          created_at?: string
          id?: number
          nombre: string
          orden?: number
        }
        Update: {
          created_at?: string
          id?: number
          nombre?: string
          orden?: number
        }
        Relationships: []
      }
      web_imagenes: {
        Row: {
          archivo_url: string
          created_at: string
          id: number
          id_disenio: number | null
          orden: number
          tipo: string
        }
        Insert: {
          archivo_url: string
          created_at?: string
          id?: number
          id_disenio?: number | null
          orden?: number
          tipo: string
        }
        Update: {
          archivo_url?: string
          created_at?: string
          id?: number
          id_disenio?: number | null
          orden?: number
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "web_imagenes_id_disenio_fkey"
            columns: ["id_disenio"]
            isOneToOne: false
            referencedRelation: "web_disenios"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      pagos_banco: {
        Row: {
          aprobado: boolean | null
          banco: string | null
          created_at: string | null
          entidad_pago: string | null
          enviado_banco: boolean | null
          estado_general: string | null
          fecha: string | null
          id: number | null
          id_documento: number | null
          id_grupo: number | null
          id_pedido: number | null
          ids_pagos: number[] | null
          localidad: string | null
          monto: number | null
          motivo: string | null
          nivel: string | null
          nombre_colegio: string | null
          nro_transferencia: string | null
          orientacion: string | null
          turno: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "pagos_id_documento_fkey"
            columns: ["id_documento"]
            isOneToOne: false
            referencedRelation: "documentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagos_pedido_fkey"
            columns: ["id_pedido"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      vista_caja: {
        Row: {
          categoria: string | null
          descripcion: string | null
          fecha: string | null
          id: string | null
          id_pedido: number | null
          monto: number | null
          orden: number | null
          origen: string | null
          tipo: string | null
          usuario: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      dia_laboral: {
        Args: { p_momento: string }
        Returns: string
      }
      dias_laborales_recientes: {
        Args: { p_cantidad: number }
        Returns: string[]
      }
      es_dia_habil: {
        Args: { p_dia: string }
        Returns: boolean
      }
      estadisticas_consultas: {
        Args: { p_anio: number }
        Returns: Json
      }
      agregados_en_fecha: {
        Args: { p_fecha: string }
        Returns: {
          agregado: string
          id: number
          individual: boolean
          precio: number
        }[]
      }
      asignar_consulta: {
        Args: {
          p_cantidad_egresados: number
          p_colegio: string
          p_localidad: string
          p_modalidad: string
          p_nivel: string
          p_nombre: string
          p_nro_wpp: string
          p_origen: string
          p_promo: number
          p_provincia: string
          p_zona_sur: boolean
        }
        Returns: {
          id_consulta: number
          id_vendedora: number
        }[]
      }
      asignar_consulta_manual: {
        Args: { p_id_consulta: number; p_id_vendedora: number }
        Returns: undefined
      }
      beneficios_tramo_en_fecha: {
        Args: { p_cantidad: number; p_fecha: string; p_id_producto: number }
        Returns: {
          beneficios: Json
          cantidad_desde: number
          cantidad_hasta: number
        }[]
      }
      crear_pedido_completo: { Args: { payload: Json }; Returns: Json }
      eliminar_pago_completo: { Args: { p_id_pago: number }; Returns: number }
      enviar_pedido_a_fabrica: {
        Args: { p_anio: number; p_id_pedido: number; p_mes: number }
        Returns: number
      }
      generar_banderas_pedido: {
        Args: { p_id_pedido: number }
        Returns: undefined
      }
      modificar_beneficios_pedido: {
        Args: { p_beneficios: Json; p_id_pedido: number }
        Returns: undefined
      }
      modificar_beneficios_producto: {
        Args: { p_id_producto: number; p_tramos: Json }
        Returns: number
      }
      modificar_plan_pedido: { Args: { payload: Json }; Returns: Json }
      modificar_plan_y_beneficios_pedido: {
        Args: { payload: Json }
        Returns: Json
      }
      modificar_precios_producto: {
        Args: { p_id_producto: number; p_precios: Json }
        Returns: number
      }
      precio_agregado_en_fecha: {
        Args: { p_fecha: string; p_id_agregado: number }
        Returns: number
      }
      precio_producto_en_fecha: {
        Args: {
          p_cantidad: number
          p_con_senia?: boolean
          p_cuotas: number
          p_fecha: string
          p_id_producto: number
        }
        Returns: {
          valor_cuota: number
          valor_senia: number
        }[]
      }
      registrar_pago_completo: { Args: { p_pago: Json }; Returns: number }
      saldo_caja: { Args: { p_hasta?: string }; Returns: number }
      sumar_movimientos_caja: { Args: { p_tipo: string }; Returns: number }
      sumar_pagos: {
        Args: {
          p_bancos?: string[]
          p_desde?: string
          p_excluir_bancos?: string[]
          p_excluir_devolucion?: boolean
          p_hasta?: string
        }
        Returns: number
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
