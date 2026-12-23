/**
 * pdfConfigV2.js - Configuración centralizada del sistema PDF V2
 * C:\Proyectos\megui\erp\erp-pesquera-frontend-web\src\utils\pdf\pdfConfigV2.js
 * AGREGAR NUEVO MÓDULO: Copiar un elemento existente y ajustar valores
 * Tiempo: 30 segundos
 */

export const PDF_MODULES_CONFIG = {
  "temporada-pesca": {
    uploadPath: "uploads/pdf-system/temporada-pesca",
    oldPaths: [],
    apiEndpoint: "/pdf/temporada-pesca",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "TemporadaPesca",
      field: "urlResolucionPdf",
    },
  },

  "novedad-pesca-consumo": {
    uploadPath: "uploads/pdf-system/novedad-pesca-consumo",
    oldPaths: [],
    apiEndpoint: "/pdf/novedad-pesca-consumo",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "NovedadPescaConsumo",
      field: "urlResolucionPdf",
    },
  },

  "tesoreria-prestamos-principal": {
    uploadPath: "uploads/pdf-system/tesoreria-prestamos-principal",
    oldPaths: [],
    apiEndpoint: "/pdf/tesoreria-prestamos-principal",
    maxFileSize: 20 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "PrestamoBancario",
      field: "urlDocumentoPDF",
    },
  },

  "tesoreria-prestamos-adicional": {
    uploadPath: "uploads/pdf-system/tesoreria-prestamos-adicional",
    oldPaths: [],
    apiEndpoint: "/pdf/tesoreria-prestamos-adicional",
    maxFileSize: 20 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "PrestamoBancario",
      field: "urlDocAdicionalPDF",
    },
  },

  "requerimiento-compra": {
    uploadPath: "uploads/pdf-system/requerimientos",
    oldPaths: [],
    apiEndpoint: "/pdf/requerimiento-compra",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "RequerimientoCompra",
      field: "urlReqCompraPdf",
    },
  },

  "orden-compra": {
    uploadPath: "uploads/pdf-system/ordenes-compra",
    oldPaths: [],
    apiEndpoint: "/pdf/orden-compra",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "OrdenCompra",
      field: "urlOrdenCompraPdf",
    },
  },

  "orden-compra-comprobante-proveedor": {
    uploadPath: "uploads/pdf-system/orden-compra-comprobante-proveedor",
    oldPaths: [],
    apiEndpoint: "/pdf/orden-compra-comprobante-proveedor",
    maxFileSize: 20 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "OrdenCompra",
      field: "urlDocumentoRef",
    },
  },

  "cotizacion-ventas": {
    uploadPath: "uploads/pdf-system/cotizaciones-ventas",
    oldPaths: [],
    apiEndpoint: "/pdf/cotizacion-ventas",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "CotizacionVentas",
      field: "urlCotizacionPdf",
    },
  },
  "detalle-cala-especie": {
    uploadPath: "uploads/pdf-system/detalle-cala-especie",
    oldPaths: [],
    apiEndpoint: "/pdf/detalle-cala-especie",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetalleCalaEspecie",
      field: "urlDatosCala",
    },
  },
  "detalle-cala-pesca-consumo": {
    uploadPath: "uploads/pdf-system/detalle-cala-pesca-consumo",
    oldPaths: [],
    apiEndpoint: "/api/pdf/detalle-cala-pesca-consumo",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetCalaPescaConsumo",
      field: "urlDatosCala",
    },
  },

  "pre-factura": {
    uploadPath: "uploads/pdf-system/pre-facturas",
    oldPaths: [],
    apiEndpoint: "/pdf/pre-factura",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "PreFactura",
      field: "urlPreFacturaPdf",
    },
  },

  "movimiento-almacen": {
    uploadPath: "uploads/pdf-system/movimientos-almacen",
    oldPaths: [],
    apiEndpoint: "/pdf/movimiento-almacen",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "MovimientoAlmacen",
      field: "urlMovimientoAlmacenPdf",
    },
  },

  "documentacion-personal": {
    uploadPath: "uploads/pdf-system/documentacion-personal",
    oldPaths: [],
    apiEndpoint: "/pdf/documentacion-personal",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DocumentacionPersonal",
      field: "urlDocPdf",
    },
  },

  "documentacion-embarcacion": {
    uploadPath: "uploads/pdf-system/documentacion-embarcacion",
    oldPaths: [],
    apiEndpoint: "/pdf/documentacion-embarcacion",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DocumentacionEmbarcacion",
      field: "urlDocPdf",
    },
  },

  "detalle-doc-embarcacion": {
    uploadPath: "uploads/pdf-system/detalle-doc-embarcacion",
    oldPaths: [],
    apiEndpoint: "/pdf/detalle-doc-embarcacion",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetalleDocEmbarcacion",
      field: "urlDocPdf",
    },
  },

  "detalle-doc-tripulantes": {
    uploadPath: "uploads/pdf-system/detalle-doc-tripulantes",
    oldPaths: [],
    apiEndpoint: "/pdf/detalle-doc-tripulantes",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetalleDocTripulantes",
      field: "urlDocPdf",
    },
  },

  "detalle-doc-tripulantes-consumo": {
    uploadPath: "uploads/pdf-system/detalle-doc-tripulantes-consumo",
    oldPaths: [],
    apiEndpoint: "/pdf/detalle-doc-tripulantes-consumo",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetDocTripulantesFaenaConsumo",
      field: "urlDocPdf",
    },
  },

  "detalle-doc-embarcacion-consumo": {
    uploadPath: "uploads/pdf-system/detalle-doc-embarcacion-consumo",
    oldPaths: [],
    apiEndpoint: "/pdf/detalle-doc-embarcacion-consumo",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetalleDocEmbarcacionConsumo",
      field: "urlDocPdf",
    },
  },

  "confirmacion-accion-previa": {
    uploadPath: "uploads/pdf-system/confirmacion-accion-previa",
    oldPaths: [],
    apiEndpoint: "/pdf/confirmacion-accion-previa",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetAccionesPreviasFaena",
      field: "urlConfirmaAccionPdf",
    },
  },

  "confirmacion-accion-previa-consumo": {
    uploadPath: "uploads/pdf-system/confirmacion-accion-previa-consumo",
    oldPaths: [],
    apiEndpoint: "/pdf/confirmacion-accion-previa-consumo",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetAccionesPreviasFaenaConsumo",
      field: "urlConfirmaAccionPdf",
    },
  },

  "datos-adicionales": {
    uploadPath: "uploads/pdf-system/datos-adicionales",
    oldPaths: [],
    apiEndpoint: "/pdf/datos-adicionales",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DatosAdicionales",
      field: "urlDocPdf",
    },
  },

  "documento-requerido": {
    uploadPath: "uploads/pdf-system/documento-requerido",
    oldPaths: [],
    apiEndpoint: "/pdf/documento-requerido",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DocumentoRequerido",
      field: "urlDocPdf",
    },
  },

  "contrato-servicio": {
    uploadPath: "uploads/pdf-system/contrato-servicio",
    oldPaths: [],
    apiEndpoint: "/pdf/contrato-servicio",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "ContratoServicio",
      field: "urlContratoPdf",
    },
  },

  "det-mov-entregar-rendir": {
    uploadPath: "uploads/pdf-system/det-mov-entregar-rendir",
    oldPaths: [],
    apiEndpoint: "/pdf/det-mov-entregar-rendir",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetMovsEntregaRendir",
      field: "urlComprobantePdf",
    },
  },

  "comprobante-operacion-contrato": {
    uploadPath: "uploads/pdf-system/comprobante-operacion-contrato",
    oldPaths: [],
    apiEndpoint: "/pdf/comprobante-operacion-contrato",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetMovsEntregaRendir",
      field: "urlComprobanteOperacionPdf",
    },
  },

  "comprobante-operacion-compras": {
    uploadPath: "uploads/pdf-system/comprobante-operacion-compras",
    oldPaths: [],
    apiEndpoint: "/pdf/comprobante-operacion-compras",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetMovsCompras",
      field: "urlComprobanteOperacionPdf",
    },
  },

  "ot-mantenimiento-comprobante": {
    uploadPath: "uploads/pdf-system/ot-mantenimiento-comprobante",
    oldPaths: [],
    apiEndpoint: "/pdf/ot-mantenimiento-comprobante",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetMovsEntregaRendirOTMantenimiento",
      field: "urlComprobanteMovimiento",
    },
  },

  "ot-mantenimiento-operacion": {
    uploadPath: "uploads/pdf-system/ot-mantenimiento-operacion",
    oldPaths: [],
    apiEndpoint: "/pdf/ot-mantenimiento-operacion",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetMovsEntregaRendirOTMantenimiento",
      field: "urlComprobanteOperacionMovCaja",
    },
  },

  "ot-mantenimiento-fotos-antes": {
    uploadPath: "uploads/pdf-system/ot-mantenimiento-fotos-antes",
    oldPaths: [],
    apiEndpoint: "/pdf/ot-mantenimiento-fotos-antes",
    maxFileSize: 20 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "OTMantenimiento",
      field: "urlFotosAntesPdf",
    },
  },

  "ot-mantenimiento-fotos-despues": {
    uploadPath: "uploads/pdf-system/ot-mantenimiento-fotos-despues",
    oldPaths: [],
    apiEndpoint: "/pdf/ot-mantenimiento-fotos-despues",
    maxFileSize: 20 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "OTMantenimiento",
      field: "urlFotosDespuesPdf",
    },
  },

  "ot-mantenimiento-documento": {
    uploadPath: "uploads/pdf-system/ot-mantenimiento-documento",
    oldPaths: [],
    apiEndpoint: "/pdf/ot-mantenimiento-documento",
    maxFileSize: 20 * 1024 * 1024,
    allowedTypes: ["application/pdf"],
    maxFiles: 1,
    database: {
      table: "OTMantenimiento",
      field: "urlOrdenTrabajoPdf",
    },
  },

  "ot-mantenimiento-presupuesto-contratista": {
    uploadPath: "uploads/pdf-system/ot-mantenimiento-presupuesto-contratista",
    oldPaths: [],
    apiEndpoint: "/pdf/ot-mantenimiento-presupuesto-contratista",
    maxFileSize: 20 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetContratistasOT",
      field: "urlDocumentoContratista",
    },
  },

  "cotizacion-ventas-movimiento": {
    uploadPath: "uploads/pdf-system/cotizacion-ventas-movimiento",
    oldPaths: [],
    apiEndpoint: "/pdf/cotizacion-ventas-movimiento",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetMovsEntregaRendirVentas",
      field: "urlComprobanteMovimiento",
    },
  },

  "contrato-servicio-movimiento": {
    uploadPath: "uploads/pdf-system/contrato-servicio-movimiento",
    oldPaths: [],
    apiEndpoint: "/pdf/contrato-servicio-movimiento",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetMovsEntregaRendirContrato",
      field: "urlComprobanteMovimiento",
    },
  },

  "datos-adicionales-oc": {
    uploadPath: "uploads/pdf-system/datos-adicionales-oc",
    oldPaths: [],
    apiEndpoint: "/pdf/datos-adicionales-oc",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetDatosAdicionalesOrdenCompra",
      field: "urlDocumento",
    },
  },

  "boliche-red": {
    uploadPath: "uploads/pdf-system/boliche-red",
    oldPaths: [],
    apiEndpoint: "/pdf/boliche-red",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "BolicheRed",
      field: "urlBolicheRedPdf",
    },
  },

  producto: {
    uploadPath: "uploads/pdf-system/productos",
    oldPaths: [],
    apiEndpoint: "/pdf/producto",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "Producto",
      field: "urlFichaTecnica",
    },
  },

  "acceso-instalacion": {
    uploadPath: "uploads/pdf-system/acceso-instalacion",
    oldPaths: [],
    apiEndpoint: "/pdf/acceso-instalacion",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "AccesoInstalacion",
      field: "urlDocumentoVisitante",
    },
  },

  "novedad-pesca-consumo": {
    uploadPath: "uploads/pdf-system/novedad-pesca-consumo",
    oldPaths: [],
    apiEndpoint: "/pdf/novedad-pesca-consumo",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetMovsEntregaRendirNovedad",
      field: "urlComprobanteMovimiento",
    },
  },

  "confirmaciones-acciones-previas": {
    uploadPath: "uploads/pdf-system/confirmaciones-acciones-previas",
    oldPaths: [],
    apiEndpoint: "/pdf/confirmaciones-acciones-previas",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetAccionesPreviasFaena",
      field: "urlConfirmaAccionPdf",
    },
  },

  "confirmaciones-acciones-previas-consumo": {
    uploadPath: "uploads/pdf-system/confirmaciones-acciones-previas-consumo",
    oldPaths: [],
    apiEndpoint: "/pdf/confirmaciones-acciones-previas-consumo",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetAccionesPreviasFaenaConsumo",
      field: "urlConfirmaAccionPdf",
    },
  },
  "det-movs-entrega-rendir-pesca-industrial-comprobante": {
    uploadPath: "uploads/pdf-system/det-movs-entrega-rendir-pesca-industrial-comprobante",
    oldPaths: [],
    apiEndpoint: "/pdf/det-movs-entrega-rendir-pesca-industrial-comprobante",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetMovsEntregaRendir",
      field: "urlComprobanteMovimiento",
    },
  },

  "det-movs-entrega-rendir-pesca-industrial-operacion": {
    uploadPath: "uploads/pdf-system/det-movs-entrega-rendir-pesca-industrial-operacion",
    oldPaths: [],
    apiEndpoint: "/pdf/det-movs-entrega-rendir-pesca-industrial-operacion",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetMovsEntregaRendir",
      field: "urlComprobanteOperacionMovCaja",
    },
  },

  "liquidacion-entrega-rendir-pesca-industrial": {
    uploadPath: "uploads/pdf-system/liquidacion-entrega-rendir-pesca-industrial",
    oldPaths: [],
    apiEndpoint: "/pdf/liquidacion-entrega-rendir-pesca-industrial",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetMovsEntregaRendir",
      field: "urlLiquidacionEntregaARendir",
    },
  },


  "det-movs-entrega-rendir-reqcompras-comprobante": {
    uploadPath: "uploads/pdf-system/det-movs-entrega-rendir-reqcompras-comprobante",
    oldPaths: [],
    apiEndpoint: "/pdf/det-movs-entrega-rendir-reqcompras-comprobante",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetMovsEntregaRendirCompras",
      field: "urlComprobanteMovimiento",
    },
  },

  "det-movs-entrega-rendir-reqcompras-operacion": {
    uploadPath: "uploads/pdf-system/det-movs-entrega-rendir-reqcompras-operacion",
    oldPaths: [],
    apiEndpoint: "/pdf/det-movs-entrega-rendir-reqcompras-operacion",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetMovsEntregaRendirCompras",
      field: "urlComprobanteOperacionMovCaja",
    },
  },

  "cotizacion-ventas-movimiento-comprobante": {
    uploadPath: "uploads/pdf-system/cotizacion-ventas-movimiento-comprobante",
    oldPaths: [],
    apiEndpoint: "/pdf/cotizacion-ventas-movimiento-comprobante",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetMovsEntregaRendirVentas",
      field: "urlComprobanteMovimiento",
    },
  },

  "cotizacion-ventas-movimiento-operacion": {
    uploadPath: "uploads/pdf-system/cotizacion-ventas-movimiento-operacion",
    oldPaths: [],
    apiEndpoint: "/pdf/cotizacion-ventas-movimiento-operacion",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetMovsEntregaRendirVentas",
      field: "urlComprobanteOperacionMovCaja",
    },
  },

  "det-movs-entrega-rendir-pesca-consumo-comprobante": {
    uploadPath: "uploads/pdf-system/det-movs-entrega-rendir-pesca-consumo-comprobante",
    oldPaths: [],
    apiEndpoint: "/pdf/det-movs-entrega-rendir-pesca-consumo-comprobante",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetMovsEntRendirPescaConsumo",
      field: "urlComprobanteMovimiento",
    },
  },

  "det-movs-entrega-rendir-pesca-consumo-operacion": {
    uploadPath: "uploads/pdf-system/det-movs-entrega-rendir-pesca-consumo-operacion",
    oldPaths: [],
    apiEndpoint: "/pdf/det-movs-entrega-rendir-pesca-consumo-operacion",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetMovsEntRendirPescaConsumo",
      field: "urlComprobanteOperacionMovCaja",
    },
  },

  "faena-pesca-reporte-calas": {
    uploadPath: "uploads/pdf-system/faena-pesca-reporte-calas",
    oldPaths: [],
    apiEndpoint: "/pdf/faena-pesca-reporte-calas",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "FaenaPesca",
      field: "urlReporteFaenaCalas",
    },
  },

  "faena-pesca-declaracion-desembarque": {
    uploadPath: "uploads/pdf-system/faena-pesca-declaracion-desembarque",
    oldPaths: [],
    apiEndpoint: "/pdf/faena-pesca-declaracion-desembarque",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "FaenaPesca",
      field: "urlDeclaracionDesembarqueArmador",
    },
  },










  "faena-pesca-consumo": {
    uploadPath: "uploads/pdf-system/faena-pesca-consumo",
    oldPaths: [],
    apiEndpoint: "/pdf/faena-pesca-consumo",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "FaenaPescaConsumo",
      field: "urlInformeFaena",
    },
  },
















  "det-movs-entrega-rendir-mov-almacen-comprobante": {
    uploadPath: "uploads/pdf-system/det-movs-entrega-rendir-mov-almacen-comprobante",
    oldPaths: [],
    apiEndpoint: "/pdf/det-movs-entrega-rendir-mov-almacen-comprobante",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetMovsEntregaRendirMovAlmacen",
      field: "urlComprobanteMovimiento",
    },
  },

  "det-movs-entrega-rendir-mov-almacen-operacion": {
    uploadPath: "uploads/pdf-system/det-movs-entrega-rendir-mov-almacen-operacion",
    oldPaths: [],
    apiEndpoint: "/pdf/det-movs-entrega-rendir-mov-almacen-operacion",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetMovsEntregaRendirMovAlmacen",
      field: "urlComprobanteOperacionMovCaja",
    },
  },

  "movimiento-caja-comprobante": {
    uploadPath: "uploads/pdf-system/movimiento-caja-comprobante",
    oldPaths: [],
    apiEndpoint: "/pdf/movimiento-caja-comprobante",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "MovimientoCaja",
      field: "urlComprobanteOperacionMovCaja",  // ✅ COMPROBANTE DEL DOCUMENTO (Factura, etc.)
    },
  },

  // ❌ OBSOLETO - Usar "movimiento-caja-voucher-contable" en su lugar
  // "movimiento-caja-operacion": {
  //   uploadPath: "uploads/pdf-system/movimiento-caja-operacion",
  //   oldPaths: [],
  //   apiEndpoint: "/pdf/movimiento-caja-operacion",
  //   maxFileSize: 10 * 1024 * 1024,
  //   allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
  //   maxFiles: 20,
  //   database: {
  //     table: "MovimientoCaja",
  //     field: "urlDocumentoMovCaja",
  //   },
  // },

  "movimiento-caja-voucher-individual": {
    uploadPath: "uploads/pdf-system/movimiento-caja-voucher-individual",
    oldPaths: [],
    apiEndpoint: "/pdf/movimiento-caja-voucher-individual",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf"],
    maxFiles: 20,
    database: {
      table: "MovimientoCaja",
      field: "urlOperacionIndividualOperacionCaja",  // ✅ VOUCHER INDIVIDUAL
    },
  },

  "movimiento-caja-voucher-contable": {
    uploadPath: "uploads/pdf-system/movimiento-caja-voucher-contable",
    oldPaths: ["uploads/pdf-system/voucher-contable"],  // ✅ Ruta antigua para compatibilidad
    apiEndpoint: "/pdf/movimiento-caja-voucher-contable",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf"],
    maxFiles: 1,
    database: {
      table: "MovimientoCaja",
      field: "urlDocumentoMovCaja",  // ✅ VOUCHER CONTABLE (con asientos)
    },
  },

  // ✅ Comprobante de operación de la asignación (DetMovsEntregaRendir).
  // Ruta ÚNICA compartida por el voucher que genera la Entrega de Fondos (Tesorería) y por
  // PdfComprobanteOperacionDetMovCard (Rendición de Gastos), para que ambos vean el mismo archivo.
  "det-movs-entrega-rendir-operacion": {
    uploadPath: "uploads/pdf-system/det-movs-entrega-rendir-operacion",
    oldPaths: [],
    apiEndpoint: "/pdf/det-movs-entrega-rendir-operacion",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DetMovsEntregaRendir",
      field: "urlComprobanteOperacionMovCaja",  // ✅ COMPROBANTE DE LA OPERACIÓN EN LA ASIGNACIÓN
    },
  },

  "descarga-faena-pesca-comprobante-wincha": {
    uploadPath: "uploads/pdf-system/descarga-faena-pesca-comprobante-wincha",
    oldPaths: [],
    apiEndpoint: "/pdf/descarga-faena-pesca-comprobante-wincha",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DescargaFaenaPesca",
      field: "urlComprobanteWincha",
    },
  },

  "descarga-faena-consumo-comprobante-wincha": {
    uploadPath: "uploads/pdf-system/descarga-faena-consumo-comprobante-wincha",
    oldPaths: [],
    apiEndpoint: "/pdf/descarga-faena-consumo-comprobante-wincha",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "DescargaFaenaConsumo",
      field: "urlComprobanteWincha",
    },
  },

  // ❌ OBSOLETO - Usar "pago-cxc-voucher-consolidado" en su lugar
  // "pago-cuenta-por-cobrar": {
  //   uploadPath: "uploads/pdf-system/pago-cuenta-por-cobrar",
  //   oldPaths: [],
  //   apiEndpoint: "/api/pdf/pago-cuenta-por-cobrar",
  //   maxFileSize: 10 * 1024 * 1024,
  //   allowedTypes: ["application/pdf"],
  //   maxFiles: 20,
  //   database: {
  //     table: "PagoCuentaPorCobrar",
  //     field: "urlVoucherConsolidado",  // ❌ Campo no existe en schema
  //   },
  // },

  "pago-cxc-voucher-consolidado": {
    uploadPath: "uploads/pdf-system/pago-cxc-voucher-consolidado",
    oldPaths: [],
    apiEndpoint: "/pdf/pago-cxc-voucher-consolidado",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf"],
    maxFiles: 20,
    database: {
      table: "PagoCuentaPorCobrar",
      field: "urlVoucherOperacionConsolidado",
    },
  },

  "pago-cxc-comprobante-impuesto": {
    uploadPath: "uploads/pdf-system/pago-cxc-comprobante-impuesto",
    oldPaths: [],
    apiEndpoint: "/pdf/pago-cxc-comprobante-impuesto",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "PagoCuentaPorCobrar",
      field: "urlPagoImpuesto",
    },
  },

  // ════════════════════════════════════════════════════════════
  // PAGO CUENTA POR PAGAR (CxP)
  // ════════════════════════════════════════════════════════════

  "pago-cxp-voucher-consolidado": {
    uploadPath: "uploads/pdf-system/pago-cxp-voucher-consolidado",
    oldPaths: [],
    apiEndpoint: "/pdf/pago-cxp-voucher-consolidado",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf"],
    maxFiles: 20,
    database: {
      table: "PagoCuentaPorPagar",
      field: "urlVoucherOperacionConsolidado",
    },
  },

  "pago-cxp-comprobante-impuesto": {
    uploadPath: "uploads/pdf-system/pago-cxp-comprobante-impuesto",
    oldPaths: [],
    apiEndpoint: "/pdf/pago-cxp-comprobante-impuesto",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "PagoCuentaPorPagar",
      field: "urlPagoImpuesto",
    },
  },

  // ════════════════════════════════════════════════════════════
  // PAGO DE DEUDAS CON PERSONAL (pago múltiple especializado)
  // Deben coincidir con pdfModules.config.js del backend.
  // ════════════════════════════════════════════════════════════

  "pago-deuda-personal-consolidado": {
    uploadPath: "uploads/pdf-system/pago-deuda-personal-consolidado",
    oldPaths: [],
    apiEndpoint: "/pdf/pago-deuda-personal-consolidado",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf"],
    maxFiles: 20,
    database: {
      table: "PagoDeudaPersonal",
      field: "urlVoucherOperacionConsolidado",
    },
  },

  // Comprobante emitido por la entidad recaudadora (p. ej. AFP) con el detalle a pagar
  "pago-deuda-personal-comprobante": {
    uploadPath: "uploads/pdf-system/pago-deuda-personal-comprobante",
    oldPaths: [],
    apiEndpoint: "/pdf/pago-deuda-personal-comprobante",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "PagoDeudaPersonal",
      field: "urlComprobanteOperacion",
    },
  },

  // ════════════════════════════════════════════════════════════
  // PAGO DE DEUDAS TRIBUTARIAS (pago múltiple especializado)
  // Deben coincidir con pdfModules.config.js del backend.
  // ════════════════════════════════════════════════════════════

  "pago-deuda-tributaria-consolidado": {
    uploadPath: "uploads/pdf-system/pago-deuda-tributaria-consolidado",
    oldPaths: [],
    apiEndpoint: "/pdf/pago-deuda-tributaria-consolidado",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf"],
    maxFiles: 20,
    database: {
      table: "PagoDeudaTributaria",
      field: "urlVoucherOperacionConsolidado",
    },
  },

  // Comprobante de retención que genera la empresa en SUNAT (E001-...): el PDF se guarda en una retención y se copia a las demás del mismo comprobante
  "retencion-comprobante": {
    uploadPath: "uploads/pdf-system/retencion-comprobante",
    oldPaths: [],
    apiEndpoint: "/pdf/retencion-comprobante",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "Retencion",
      field: "urlComprobantePdf",
    },
  },

  // Comprobante emitido por la entidad recaudadora (p. ej. SUNAT, ESSALUD) con el detalle a pagar
  "pago-deuda-tributaria-comprobante": {
    uploadPath: "uploads/pdf-system/pago-deuda-tributaria-comprobante",
    oldPaths: [],
    apiEndpoint: "/pdf/pago-deuda-tributaria-comprobante",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "PagoDeudaTributaria",
      field: "urlComprobanteOperacion",
    },
  },

  // ════════════════════════════════════════════════════════════
  // PAGO DE CUOTAS DE PRÉSTAMO (operación especializada de Caja)
  // Deben coincidir con pdfModules.config.js del backend.
  // ════════════════════════════════════════════════════════════

  "pago-cuota-prestamo-consolidado": {
    uploadPath: "uploads/pdf-system/pago-cuota-prestamo-consolidado",
    oldPaths: [],
    apiEndpoint: "/pdf/pago-cuota-prestamo-consolidado",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf"],
    maxFiles: 20,
    database: {
      table: "PagoCuotaPrestamo",
      field: "urlVoucherOperacionConsolidado",
    },
  },

  // Comprobante emitido por el banco o la entidad financiera con el detalle de lo pagado
  "pago-cuota-prestamo-comprobante": {
    uploadPath: "uploads/pdf-system/pago-cuota-prestamo-comprobante",
    oldPaths: [],
    apiEndpoint: "/pdf/pago-cuota-prestamo-comprobante",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 20,
    database: {
      table: "PagoCuotaPrestamo",
      field: "urlComprobanteOperacion",
    },
  },

  "movimiento-caja": {
    uploadPath: "uploads/pdf-system/movimiento-caja",
    oldPaths: [],
    apiEndpoint: "/pdf/movimiento-caja",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf"],
    maxFiles: 20,
    database: {
      table: "MovimientoCaja",
      field: "urlOperacionIndividualOperacionCaja",
    },
  },

  // XML firmado y CDR del comprobante electrónico: se guardan al emitir y se descargan a través del servidor
  "comprobante-electronico": {
    uploadPath: "uploads/comprobantes-electronicos",
    oldPaths: [],
    apiEndpoint: "/pre-facturas/comprobante-archivo",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf"],
    maxFiles: 1,
  },

  // Liquidación de pesca consumo de una embarcación (PDF generado y guardado con la liquidación)
  "liquidacion-pesca-consumo": {
    uploadPath: "uploads/pdf-system/liquidacion-pesca-consumo",
    oldPaths: [],
    apiEndpoint: "/pdf/liquidacion-pesca-consumo",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf"],
    maxFiles: 1,
    database: {
      table: "LiquidacionPescaConsumo",
      field: "urlLiquidacionPdf",
    },
  },

  // Solicitud de préstamo al personal firmada por el trabajador (con huella): se adjunta el escaneo
  "prestamo-personal-solicitud": {
    uploadPath: "uploads/pdf-system/prestamo-personal-solicitud",
    oldPaths: [],
    apiEndpoint: "/pdf/prestamo-personal-solicitud",
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFiles: 5,
    database: {
      table: "PrestamoPersonal",
      field: "urlSolicitudFirmadaPdf",
    },
  },
};

export function getModuleConfig(moduleName) {
  const config = PDF_MODULES_CONFIG[moduleName];

  if (!config) {
    throw new Error(`Configuración no encontrada para módulo: ${moduleName}`);
  }

  return config;
}

export function getAllModuleNames() {
  return Object.keys(PDF_MODULES_CONFIG);
}

export function validateModuleName(moduleName) {
  return moduleName && PDF_MODULES_CONFIG.hasOwnProperty(moduleName);
}
