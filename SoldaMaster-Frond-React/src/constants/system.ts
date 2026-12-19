/**
 * IDs fijos que el backend asume. La API nueva mantiene los IDs de los flujos
 * de compra/venta, pero añadió estados para producto/entidad y renombró varios
 * estados de venta y cuota.
 */
export const ESTADO = {
  /** Estado ACTIVO de tipo GENERAL (semilla nueva). */
  ACTIVO: 1,
  /** Estado ACTIVO que usa la tabla de usuarios/entidades en la BD actual. */
  ACTIVO_USUARIO: 2,
  PRODUCTO_ACTIVO: 18,
  ORDEN_PENDIENTE: 3,
  ORDEN_RECHAZADO: 5,
  ORDEN_APROBADO: 23,
  COMPRA_RECIBIDA: 12,
  VENTA_PARCIAL: 4,
  VENTA_CREDITO: 6,
  VENTA_ANULADO: 7,
  /** El backend usa 8 tanto para contado como para crédito totalmente pagado. */
  VENTA_PAGADO: 8,
  CUOTA_POR_COBRAR: 9,
  CUOTA_CANCELADO: 10,
  CUOTA_PENDIENTE: 11,
  CUOTA_PAGADA: 17,
} as const;

export const TIPO_MOVIMIENTO = {
  ENTRADA: 1,
  SALIDA: 2,
} as const;

/** `tipoCodigo` documentados para GET /estado/{codigo}. */
export const CODIGOS_ESTADO = ['GENERAL', 'ORDEN', 'VENTA', 'CUOTA'] as const;

/** Nombres de tipos de entidad que usa el backend. */
export const TIPO_ENTIDAD = {
  CLIENTE: 'CLIENTE',
  PROVEEDOR: 'PROVEEDOR',
  EMPLEADO: 'EMPLEADO',
  TRABAJADOR: 'TRABAJADOR',
} as const;

/** Comodín literal documentado en filtros. */
export const TODOS = 'Todos';

/** Prefijos de comprobante generados por el servidor. */
export const COMPROBANTE = {
  FACTURA: 'Factura',
  BOLETA: 'Boleta',
} as const;

export const IGV = 0.18;
