/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface TenantData {
  nombre: string;
  correo: string;
  rut?: string;
  telefono?: string;
  tipo?: "empresa" | "condominio" | "persona_natural" | "municipio";
  plan: "demo" | "basico" | "completo" | "premium" | "Portal" | "Superadmin";
  modulos: string[];
  fecha_vencimiento?: string;
  estado?: "activo" | "suspendido" | "cancelado";
  creado?: any;
}

export interface UserProfile {
  uid: string;
  correo: string;
  nombre: string;
  rol: "superadmin" | "admin" | "cliente" | "trabajador" | "residente" | "pendiente";
  empleado_id?: string;
  entityId?: string; // Active entity (empresa/condominio)
  plan?: string;
  modulos?: string[];
  activo?: boolean;
}

export interface EntityConfig {
  id?: string;
  nombre: string;
  rut: string;
  giro?: string;
  direccion?: string;
  ciudad?: string;
  region?: string;
  telefono?: string;
  correo?: string;
  tipo: "empresa" | "condominio";
  uid_owner: string;
  activa: boolean;
  logo_url?: string;
  firma_url?: string;
  // Costos y Remuneraciones Chile
  config_rem?: {
    tipo_gratificacion: "art47_mensual" | "art50_anual" | "no_paga";
    paga_gratificacion: boolean;
    tope_imponible: "78uf" | "sin_tope";
    descuento_ausencia: "base_mixta" | "dias_habiles" | "dias_calendario";
    caja_compensacion: string;
    mutual: "achs" | "museg" | "ist" | "";
    paga_colacion: boolean;
    paga_movilizacion: boolean;
  };
  ultimo_respaldo?: string;
}

// MÓDULO RRHH
export interface Empleado {
  id?: string;
  entityId: string;
  rut: string;
  nombre: string;
  fecha_nacimiento?: string;
  nacionalidad?: string;
  estado_civil?: string;
  profesion?: string;
  telefono?: string;
  correo?: string;
  ciudad?: string;
  direccion?: string;
  cargo: string;
  departamento?: string;
  centro_costo?: string;
  fecha_ingreso: string;
  fecha_termino?: string;
  tipo_contrato: "indefinido" | "plazo_fijo" | "obra_faena" | "honorarios" | "practica" | "part_time";
  sueldo_base: number;
  sueldo_pactado: number;
  sueldo_liquido_pactado?: number;
  horas_semanales?: number;
  cargas_familiares?: number;
  tipo_turno?: "fijo" | "mañana" | "tarde" | "noche" | "rotativo";
  hora_entrada?: string; // e.g. "09:00"
  hora_salida?: string;  // e.g. "18:00"
  tolerancia_atraso_min?: number;
  notif_atraso_email?: string;
  afp: "capital" | "cuprum" | "habitat" | "modelo" | "planvital" | "provida" | "uno";
  tipo_salud: "fonasa" | "isapre";
  salud: string; // En Fonasa: A, B, C, D; En Isapre: Banmédica, Colmena, etc.
  monto_salud?: number; // En UF o Pesos
  banco?: string;
  tipo_cuenta?: string;
  num_cuenta?: string;
  talla_polera?: string;
  talla_pantalon?: string;
  talla_calzado?: string;
  talla_chaleco?: string;
  correo_portal?: string;
  portal_activo?: boolean;
  ultimo_acceso_portal?: string;
  estado: "activo" | "inactivo" | "licencia" | "vacaciones";
}

export interface Remuneracion {
  id?: string;
  entityId: string;
  periodo: string; // AAAA-MM
  empleado_id: string;
  rut: string;
  nombre: string;
  cargo: string;
  tipo_contrato: string;
  afp: string;
  salud: string;
  sueldo_base: number;
  sueldo_base_proporcional: number;
  dias_trabajados: number;
  dias_ausencia: number;
  gratificacion: number;
  asig_colacion: number;
  asig_movilizacion: number;
  asig_colacion_contrato?: number;
  asig_movilizacion_contrato?: number;
  bono_asistencia: number;
  bono_variable: number;
  horas_extra_50: number;
  horas_extra_50_hrs?: number;
  horas_extra_100: number;
  horas_extra_100_hrs?: number;
  viaticos: number;
  anticipo_sueldo?: number;
  prestamo_empresa?: number;
  otros_descuentos: number;
  total_imponible: number;
  total_no_imponible: number;
  total_haberes: number;
  desc_afp: number;
  desc_salud: number;
  desc_cesantia: number;
  renta_liquida_imponible: number;
  impuesto_unico: number;
  total_descuentos: number;
  liquido_pagar: number;
  estado: "procesado" | "pagado";
  visible_portal?: boolean;
  requiere_firma_liq?: boolean;
  firmado_liq?: boolean;
  firma_liq_csv?: string;
  firma_liq_txid?: string;
  firma_liq_utc?: string;
  firma_liq_nombre?: string;
  firma_liq_rut?: string;
  firma_liq_email?: string;
  creado?: any;
}

export interface Asistencia {
  id?: string;
  entityId: string;
  empleado_id: string;
  rut: string;
  nombre: string;
  tipo: "entrada" | "salida";
  fecha: string; // AAAA-MM-DD
  hora: string;  // HH:MM:SS
  hora_utc?: string;
  hora_cl?: string;
  dia_semana?: string;
  lat?: number | null;
  lng?: number | null;
  precision?: number | null;
  sin_gps?: boolean;
  es_atraso?: boolean;
  minutos_atraso?: number;
  periodo?: string;
  creado?: any;
}

export interface ContratoDocumento {
  id?: string;
  entityId: string;
  empleado_id: string;
  rut: string;
  nombre: string;
  cargo: string;
  tipo: string;
  tipo_label?: string;
  fecha_inicio: string;
  fecha_fin?: string | null;
  sueldo_pactado: number;
  observaciones?: string;
  estado: "vigente" | "vencido" | "terminado";
  requiere_firma_trab?: boolean;
  firmado_trab?: boolean;
  firma_trab_csv?: string;
  firma_trab_txid?: string;
  firma_trab_utc?: string;
  firma_trab_email?: string;
  firma_trab_rut?: string;
  firma_trab_nombre?: string;
  firma_trab_ua?: string;
  cuerpo_documento?: string;
  creado?: any;
}

export interface VacacionesPermiso {
  id?: string;
  entityId: string;
  empleado_id: string;
  rut: string;
  nombre: string;
  tipo: string; // vacaciones, permiso_con_goce, permiso_sin_goce, etc.
  desde: string;
  hasta: string;
  dias_solicitados: number;
  observacion?: string;
  estado: "pendiente" | "aprobada" | "rechazada" | "eliminada";
  creado?: any;
}

export interface AnticipoSolicitud {
  id?: string;
  entityId: string;
  empleado_id: string;
  nombre: string;
  monto: number;
  motivo?: string;
  estado: "pendiente" | "aprobada" | "rechazada" | "eliminada";
  creado?: any;
}

export interface Finiquito {
  id?: string;
  entityId: string;
  empleado_id: string;
  rut: string;
  nombre: string;
  cargo: string;
  fecha_ingreso: string;
  fecha_termino: string;
  fecha_pago: string;
  causal: string;
  causal_descripcion?: string;
  articulo: string;
  indemn_anios: number;
  indemn_sustitutiva: number;
  feriado_proporcional: number;
  remuneracion_dias: number;
  gratificacion_proporcional: number;
  otros_montos: number;
  desc_previsionales: number;
  desc_otros: number;
  total_bruto: number;
  total_descuentos: number;
  liquido_pagar: number;
  observaciones?: string;
  creado?: any;
}

// CONDOMINIOS
export interface Unidad {
  id?: string;
  torre?: string;
  numero_unidad: string;
  display_unidad?: string;
  nombre_propietario: string;
  rut?: string;
  correo?: string;
  telefono?: string;
  m2?: number;
  alicuota_pct?: number;
  rol?: "propietario" | "arrendatario" | "otro";
  estado?: "activo" | "inactivo";
  creado?: any;
}

export interface GastoComun {
  id?: string;
  entityId: string;
  periodo: string; // AAAA-MM
  unidad_id: string;
  torre?: string;
  numero_unidad: string;
  display_unidad?: string;
  nombre_propietario: string;
  rut?: string;
  correo?: string;
  monto_base: number;
  monto_fondo_reserva: number;
  deuda_anterior: number;
  monto_total: number;
  fecha_vencimiento?: string;
  modalidad?: "prorrateo" | "cuota_fija";
  alicuota_pct?: number;
  estado: "emitido" | "pagado";
  fecha_pago?: string;
  folio?: string;
  fecha?: any;
}

export interface Egreso {
  id?: string;
  entityId: string;
  categoria: string; // Administración, Remuneraciones, Servicios Básicos, Mantenciones, Gastos Generales, Seguros, etc.
  concepto: string;
  proveedor?: string;
  n_doc?: string;
  fecha?: string;
  monto: number;
  periodo: string; // AAAA-MM
  creado?: any;
}

export interface Morosidad {
  id?: string;
  entityId: string;
  unidad_id?: string;
  numero_unidad: string;
  nombre_residente: string;
  meses_atraso: number;
  monto_adeudado: number;
  estado: "activa" | "en_cobro" | "resuelta" | "pagada";
  fecha?: string;
  creado?: any;
}

export interface FondoReserva {
  id?: string;
  entityId: string;
  periodo?: string;
  concepto: string;
  monto: number;
  tipo: "ingreso" | "egreso";
  saldo_acumulado: number;
  fecha?: string;
  creado?: any;
}

// FACTURACIÓN & LOGÍSITCA
export interface Dte {
  id?: string;
  entityId: string;
  tipo_dte: "33" | "34" | "39" | "61" | "56"; // 33 Factura, 34 Exenta, 39 Boleta, 61 NC, 56 ND
  folio: number;
  fecha: string;
  receptor: string;
  rut_receptor?: string;
  giro_receptor?: string;
  glosa: string;
  monto_neto: number;
  iva: number;
  total: number;
  estado_sii: "pendiente" | "enviado" | "aceptado" | "rechazado";
  track_id_sii?: string;
  creado?: any;
}

export interface Cotizacion {
  id?: string;
  entityId: string;
  numero: number;
  tipo_cotizacion: "software" | "servicios" | "productos" | "presupuesto";
  cliente: string;
  rut_cliente?: string;
  descripcion: string;
  fecha_emision: string;
  vigencia: string;
  items: {
    sku?: string;
    desc: string;
    unidad?: string;
    cant: number;
    precio: number;
    total: number;
  }[];
  monto_neto: number;
  descuento_pct?: number;
  iva: number;
  total: number;
  observaciones?: string;
  extra_usuarios?: string;
  extra_capacitacion?: string;
  extra_soporte?: string;
  extra_hitos?: string;
  extra_entrega?: string;
  extra_subtipo?: string;
  estado: "enviada" | "aceptada" | "rechazada";
  creado?: any;
}

export interface ProductoInventario {
  id?: string;
  entityId: string;
  sku: string;
  nombre: string;
  bodega: string;
  categoria?: string;
  stock_actual: number;
  stock_minimo: number;
  precio_unitario: number;
  valorizacion: number;
  unidad?: string;
  alerta_stock?: boolean;
  actualizado?: any;
}
