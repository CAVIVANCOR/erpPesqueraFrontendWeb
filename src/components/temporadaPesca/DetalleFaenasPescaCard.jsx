/**
 * DetalleFaenasPescaCard.jsx
 *
 * Card para mostrar y gestionar las faenas de pesca relacionadas con una temporada.
 * Incluye funcionalidad CRUD completa para FaenaPesca.
 *
 * @author ERP Megui
 * @version 1.0.0
 */

import React, { useState, useEffect, useRef, forwardRef, useMemo } from "react";
import { Card } from "primereact/card";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { Toast } from "primereact/toast";
import { Toolbar } from "primereact/toolbar";
import { Dropdown } from "primereact/dropdown";
import { Calendar } from "primereact/calendar";
import { Tag } from "primereact/tag";
import { ConfirmDialog } from "primereact/confirmdialog";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import FaenaPescaForm from "../faenaPesca/FaenaPescaForm";
import ResumenCreacionFaenaDialog from "../faenaPesca/ResumenCreacionFaenaDialog";

// APIs
import {
  getFaenasPesca,
  getFaenaPescaPorId,
  crearFaenaPesca,
  actualizarFaenaPesca,
  eliminarFaenaPesca,
  crearFaenaCompleta,
} from "../../api/faenaPesca";
import { getCalasPorFaena } from "../../api/cala";
import { getDetalleCalaEspeciePorCala } from "../../api/detalleCalaEspecie";
import { getPuertosPesca } from "../../api/puertoPesca";
import { getDescargasPorFaena } from "../../api/descargaFaenaPesca";
import {
  getResponsiveFontSize,
  createPorcentajeTemplate,
} from "../../utils/utils";

// Esquema de validación
const schema = yup.object().shape({
  descripcion: yup.string().required("La descripción es obligatoria"),
  fechaSalida: yup.date().required("La fecha de salida es obligatoria"),
  fechaHoraFondeo: yup.date().nullable(),
  embarcacionId: yup.number().required("La embarcación es obligatoria"),
  bolicheId: yup.number().required("El boliche es obligatorio"),
  urlReporteFaenaCalas: yup.string().url("Debe ser una URL válida").nullable(),
  urlDeclaracionDesembarqueArmador: yup
    .string()
    .url("Debe ser una URL válida")
    .nullable(),
  estadoFaenaId: yup.number().nullable(),
});

/**
 * Componente DetalleFaenasPescaCard
 * @param {Object} props - Props del componente
 * @param {number} props.temporadaPescaId - ID de la temporada de pesca
 * @param {Array} props.embarcaciones - Lista de embarcaciones disponibles
 * @param {Array} props.boliches - Lista de boliches disponibles
 * @param {Array} props.puertos - Lista de puertos disponibles
 * @param {Array} props.bahiasComerciales - Lista de bahías comerciales disponibles
 * @param {Array} props.motoristas - Lista de motoristas disponibles
 * @param {Array} props.patron - Lista de patrones disponibles
 * @param {Object} props.temporadaData - Datos de la temporada
 * @param {Function} props.onTemporadaDataChange - Callback para notificar cambios en datos de temporada
 * @param {Function} props.onFaenasChange - Callback para notificar cambios en faenas
 * @param {number} props.faenasUpdateTrigger - Trigger para actualizar faenas
 * @param {Function} props.setFaenasUpdateTrigger - Función para actualizar trigger
 */
const DetalleFaenasPescaCard = forwardRef(
  (
    {
      temporadaPescaId,
      embarcaciones = [],
      boliches = [],
      puertos = [],
      bahiasComerciales = [],
      motoristas = [],
      patrones = [],
      pangueros = [], // ⭐ AGREGAR ESTA LÍNEA
      temporadaData = null,
      onTemporadaDataChange, // Callback para notificar cambios en datos de temporada
      onFaenasChange, // Callback para notificar cambios en faenas
      faenasUpdateTrigger,
      setFaenasUpdateTrigger,
    },
    ref,
  ) => {
    // Estados principales
    const [faenas, setFaenas] = useState([]);
    const [loading, setLoading] = useState(false);
    const [dialogVisible, setDialogVisible] = useState(false);
    const [editingFaena, setEditingFaena] = useState(null);
    const [faenaCreatedSuccessfully, setFaenaCreatedSuccessfully] =
      useState(false);
    const [confirmVisible, setConfirmVisible] = useState(false);
    const [faenaToDelete, setFaenaToDelete] = useState(null);
    const [puertosData, setPuertosData] = useState([]);
    const [expandedRows, setExpandedRows] = useState({});
    const [calasData, setCalasData] = useState({}); // Nuevo estado para calas por faena
    const [expandedCalasRows, setExpandedCalasRows] = useState({}); // Estado para expansión de calas
    const [detallesEspecieData, setDetallesEspecieData] = useState({}); // Estado para detalles de especie por cala
    const [descargasData, setDescargasData] = useState({}); // Estado para descargas por faena
    const [showResumenCreacion, setShowResumenCreacion] = useState(false); // Estado para modal de resumen
    const [resumenCreacionData, setResumenCreacionData] = useState(null); // Datos del resumen
    const [creandoFaenaCompleta, setCreandoFaenaCompleta] = useState(false); // Loading para creación completa
    // Filtros de las faenas de la temporada (se combinan entre sí); null = sin filtrar por ese campo
    const FILTROS_VACIOS = {
      embarcacionId: null,
      bolicheRedId: null,
      bahiaId: null,
      patronId: null,
      motoristaId: null,
      puertoSalidaId: null,
      descarga: null,
      rangoFechas: null,
    };
    const [filtros, setFiltros] = useState(FILTROS_VACIOS);

    // Refs
    const toast = useRef(null);

    // Form
    const {
      control,
      handleSubmit,
      reset,
      formState: { errors },
    } = useForm({
      resolver: yupResolver(schema),
      defaultValues: {
        descripcion: "",
        fechaSalida: null,
        fechaHoraFondeo: null,
        embarcacionId: null,
        bolicheId: null,
        urlReporteFaenaCalas: "",
        urlDeclaracionDesembarqueArmador: "",
        estadoFaenaId: null,
      },
    });

    /**
     * Cargar faenas de la temporada
     */
    const cargarFaenas = async () => {
      if (!temporadaPescaId) return;

      try {
        setLoading(true);
        const data = await getFaenasPesca();
        // Filtrar por temporada
        const faenasFiltradas = data.filter(
          (f) => f.temporadaId === temporadaPescaId,
        );
        setFaenas(faenasFiltradas);

        // Cargar calas de todas las faenas para mostrar toneladas
        const calasPromises = faenasFiltradas.map(async (faena) => {
          try {
            const calas = await getCalasPorFaena(faena.id);
            return { faenaId: faena.id, calas };
          } catch (error) {
            console.error(
              `❌ Error cargando calas de faena ${faena.id}:`,
              error,
            );
            return { faenaId: faena.id, calas: [] };
          }
        });

        // Cargar descargas de todas las faenas para mostrar combustible total
        const descargasPromises = faenasFiltradas.map(async (faena) => {
          try {
            const descargas = await getDescargasPorFaena(faena.id);
            return { faenaId: faena.id, descargas };
          } catch (error) {
            console.error(
              `❌ Error cargando descargas de faena ${faena.id}:`,
              error,
            );
            return { faenaId: faena.id, descargas: [] };
          }
        });

        const [calasResults, descargasResults] = await Promise.all([
          Promise.all(calasPromises),
          Promise.all(descargasPromises),
        ]);

        // Actualizar estado de calas
        const newCalasData = {};
        calasResults.forEach(({ faenaId, calas }) => {
          newCalasData[faenaId] = calas;
        });
        setCalasData(newCalasData);

        // Actualizar estado de descargas
        const newDescargasData = {};
        descargasResults.forEach(({ faenaId, descargas }) => {
          newDescargasData[faenaId] = descargas;
        });
        setDescargasData(newDescargasData);
      } catch (error) {
        console.error("Error cargando faenas:", error);
        toast.current?.show({
          severity: "error",
          summary: "Error",
          detail: "Error al cargar las faenas de pesca",
          life: 3000,
        });
      } finally {
        setLoading(false);
      }
    };

    // Cargar faenas al montar o cambiar temporada
    useEffect(() => {
      cargarFaenas();
    }, [temporadaPescaId]);

    // Escuchar evento para refrescar faenas
    useEffect(() => {
      const handleRefreshFaenas = (event) => {
        if (event.detail?.temporadaId === temporadaPescaId) {
          cargarFaenas();
        }
      };

      window.addEventListener("refreshFaenas", handleRefreshFaenas);

      return () => {
        window.removeEventListener("refreshFaenas", handleRefreshFaenas);
      };
    }, [temporadaPescaId]);

    // Cargar puertos al montar el componente
    useEffect(() => {
      const cargarPuertos = async () => {
        try {
          const data = await getPuertosPesca();
          setPuertosData(data);
        } catch (error) {
          console.error("Error cargando puertos:", error);
        }
      };
      cargarPuertos();
    }, []);

    /**
     * Abrir diálogo para nueva faena
     * Ahora crea una faena completa con todos sus registros asociados
     */
    const handleNuevaFaena = async () => {
      try {
        setCreandoFaenaCompleta(true);

        toast.current?.show({
          severity: "info",
          summary: "Procesando",
          detail: "Creando faena con todos sus registros asociados...",
          life: 3000,
        });

        const resultado = await crearFaenaCompleta(temporadaPescaId);

        // Mostrar modal con resumen de creación
        if (resultado?.resumen) {
          setResumenCreacionData(resultado.resumen);
          setShowResumenCreacion(true);
        } else {
          // Fallback si no hay resumen
          toast.current?.show({
            severity: "success",
            summary: "Éxito",
            detail: "Faena creada correctamente",
            life: 3000,
          });
        }

        // Recargar lista de faenas
        await cargarFaenas();

        // Notificar cambios
        if (onFaenasChange) {
          onFaenasChange();
        }

        // Disparar evento para actualizar otros componentes
        window.dispatchEvent(
          new CustomEvent("refreshFaenas", {
            detail: { temporadaId: temporadaPescaId },
          }),
        );
      } catch (error) {
        console.error("Error creando faena completa:", error);
        toast.current?.show({
          severity: "error",
          summary: "Error",
          detail:
            error?.response?.data?.mensaje ||
            error?.response?.data?.error ||
            "Error al crear la faena",
          life: 5000,
        });
      } finally {
        setCreandoFaenaCompleta(false);
      }
    };

    /**
     * Abrir diálogo para editar faena
     */
    const handleEditarFaena = (faena, e) => {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      setEditingFaena(faena);
      reset({
        descripcion: faena.descripcion || "",
        fechaSalida: faena.fechaSalida ? new Date(faena.fechaSalida) : null,
        fechaHoraFondeo: faena.fechaHoraFondeo
          ? new Date(faena.fechaHoraFondeo)
          : null,
        embarcacionId: faena.embarcacionId || null,
        bolicheRedId: faena.bolicheRedId || null,
        urlReporteFaenaCalas: faena.urlReporteFaenaCalas || "",
        urlDeclaracionDesembarqueArmador:
          faena.urlDeclaracionDesembarqueArmador || "",
        estadoFaenaId: faena.estadoFaenaId || null,
      });
      setDialogVisible(true);
    };

    /**
     * Guardar faena
     */
    const onSubmit = async (data) => {
      try {
        // Limpiar datos eliminando campos undefined y agregando campos requeridos
        const faenaData = {
          temporadaId: temporadaPescaId, // Campo obligatorio
          descripcion: data.descripcion || "",
          fechaSalida: data.fechaSalida ? data.fechaSalida.toISOString() : null,
          fechaHoraFondeo: data.fechaHoraFondeo
            ? data.fechaHoraFondeo.toISOString()
            : null,
          fechaDescarga: data.fechaDescarga
            ? data.fechaDescarga.toISOString()
            : null,
          embarcacionId: data.embarcacionId || null,
          bolicheRedId: data.bolicheRedId || null,
          patronId: data.patronId || null,
          motoristaId: data.motoristaId || null,
          pangueroId: data.pangueroId || null, // ⭐ AGREGAR ESTA LÍNEA
          puertoSalidaId: data.puertoSalidaId || null,
          puertoFondeoId: data.puertoFondeoId || null,
          puertoDescargaId: data.puertoDescargaId || null,
          bahiaId: data.bahiaId || null,
          estadoFaenaId: data.estadoFaenaId || null,
          toneladasCapturadasFaena: data.toneladasCapturadasFaena || null,
          combustibleAbastecidoGalones:
            data.combustibleAbastecidoGalones || null,
          combustibleConsumido: data.combustibleConsumido || null,
          recorridoMillasNauticas: data.recorridoMillasNauticas || null,
          PrecioGalonPetroleoSoles: data.PrecioGalonPetroleoSoles || null,
          urlReporteFaenaCalas: data.urlReporteFaenaCalas || "",
          urlDeclaracionDesembarqueArmador:
            data.urlDeclaracionDesembarqueArmador || "",
          urlInformeFaena: data.urlInformeFaena || null,
          // Campo de auditoría requerido por Prisma
          updatedAt: new Date().toISOString(),
        };
        // NO enviar createdAt ni observaciones - no existen en el esquema de Prisma
        let resultado;
        if (editingFaena) {
          resultado = await actualizarFaenaPesca(editingFaena.id, faenaData);

          // ⭐ ACTUALIZAR editingFaena con los valores calculados del backend
          setEditingFaena(resultado);

          // ⭐ ACTUALIZAR la faena en la lista (tabla) inmediatamente
          setFaenas((prevFaenas) =>
            prevFaenas.map((f) => (f.id === resultado.id ? resultado : f)),
          );

          // ⭐ RECARGAR descargas de esta faena para actualizar "Petroleo Comprado"
          try {
            const descargasActualizadas = await getDescargasPorFaena(
              resultado.id,
            );
            setDescargasData((prev) => ({
              ...prev,
              [resultado.id]: descargasActualizadas,
            }));
          } catch (error) {
            console.error("Error recargando descargas:", error);
          }

          // ⭐ RECARGAR calas de esta faena para actualizar "Calas Tons."
          try {
            const calasActualizadas = await getCalasPorFaena(resultado.id);
            setCalasData((prev) => ({
              ...prev,
              [resultado.id]: calasActualizadas,
            }));
          } catch (error) {
            console.error("Error recargando calas:", error);
          }

          toast.current?.show({
            severity: "success",
            summary: "Éxito",
            detail: "Faena actualizada correctamente",
            life: 3000,
          });
        } else {
          resultado = await crearFaenaPesca(faenaData);
          toast.current?.show({
            severity: "success",
            summary: "Éxito",
            detail: "Faena creada correctamente",
            life: 3000,
          });
          setFaenaCreatedSuccessfully(true);
        }

        // NO cerrar la ventana automáticamente - comentar setDialogVisible(false)
        // setDialogVisible(false);

        cargarFaenas();
        onFaenasChange?.(); // Notificar cambios en faenas
        handleFaenasChange(); // Actualizar trigger

        // Retornar el resultado para que FaenaPescaForm pueda obtener el ID
        return resultado;
      } catch (error) {
        console.error("Error guardando faena:", error);
        toast.current?.show({
          severity: "error",
          summary: "Error",
          detail: "Error al guardar la faena",
          life: 3000,
        });
        throw error; // Re-lanzar el error para que FaenaPescaForm lo maneje
      }
    };

    /**
     * Confirmar eliminación
     */
    const handleEliminarFaena = (faena) => {
      setFaenaToDelete(faena);
      setConfirmVisible(true);
    };

    /**
     * Eliminar faena
     */
    const confirmarEliminacion = async () => {
      try {
        await eliminarFaenaPesca(faenaToDelete.id);
        toast.current?.show({
          severity: "success",
          summary: "Éxito",
          detail: "Faena eliminada correctamente",
          life: 3000,
        });
        cargarFaenas();
        onFaenasChange?.(); // Notificar cambios en faenas
        handleFaenasChange(); // Actualizar trigger
      } catch (error) {
        console.error("Error eliminando faena:", error);
        toast.current?.show({
          severity: "error",
          summary: "Error",
          detail: "Error al eliminar la faena",
          life: 3000,
        });
      } finally {
        setConfirmVisible(false);
        setFaenaToDelete(null);
      }
    };

    /**
     * Obtener nombre del puerto por ID
     */
    const obtenerNombrePuerto = (puertoId) => {
      const puerto = puertosData.find((p) => p.id === puertoId);
      return puerto ? puerto.nombre : "N/A";
    };

    // Configuración de columnas - Memoizada con dependencias reactivas
    const columns = useMemo(
      () => [
        {
          field: "id",
          header: "ID Faena",
          sortable: true,
        },
        {
          field: "embarcacionId",
          header: "Embarcación",
          sortable: true,
          body: (rowData) => {
            const embarcacion = embarcaciones.find(
              (e) => Number(e.id) === Number(rowData.embarcacionId),
            );
            return embarcacion
              ? embarcacion.activo?.nombre || embarcacion.nombre || "Sin nombre"
              : "N/A";
          },
        },
        {
          field: "bolicheRedId",
          header: "Boliche",
          sortable: true,
          body: (rowData) => {
            const boliche = boliches.find(
              (b) => Number(b.id) === Number(rowData.bolicheRedId),
            );
            return boliche ? boliche.descripcion : "N/A";
          },
        },
        {
          field: "bahiaId",
          header: "Bahía",
          sortable: true,
          body: (rowData) => {
            const bahia = bahiasComerciales.find(
              (b) => Number(b.id) === Number(rowData.bahiaId),
            );
            return bahia ? `${bahia.nombres} ${bahia.apellidos}` : "N/A";
          },
        },
        {
          field: "patronId",
          header: "Patrón",
          sortable: true,
          body: (rowData) => {
            const patron = patrones.find(
              (p) => Number(p.id) === Number(rowData.patronId),
            );
            return patron ? `${patron.nombres} ${patron.apellidos}` : "N/A";
          },
        },
        {
          field: "motoristaId",
          header: "Motorista",
          sortable: true,
          body: (rowData) => {
            const motorista = motoristas.find(
              (m) => Number(m.id) === Number(rowData.motoristaId),
            );
            return motorista
              ? `${motorista.nombres} ${motorista.apellidos}`
              : "N/A";
          },
        },
        {
          field: "fechaSalida",
          header: "Fecha Zarpe",
          sortable: true,
          body: (rowData) =>
            rowData.fechaSalida
              ? new Date(rowData.fechaSalida).toLocaleDateString("es-PE")
              : "-",
        },
        {
          field: "puertoSalidaId",
          header: "Puerto Zarpe",
          sortable: true,
          body: (rowData) => obtenerNombrePuerto(rowData.puertoSalidaId),
          sortFunction: (event) => {
            const data = [...event.data];
            return data.sort((a, b) => {
              const nombreA = obtenerNombrePuerto(a.puertoSalidaId) || "";
              const nombreB = obtenerNombrePuerto(b.puertoSalidaId) || "";

              return event.order === 1
                ? nombreA.localeCompare(nombreB)
                : nombreB.localeCompare(nombreA);
            });
          },
        },
        {
          field: "puertoFondeoId",
          header: "Puerto Fondeo",
          sortable: true,
          body: (rowData) => obtenerNombrePuerto(rowData.puertoFondeoId),
          sortFunction: (event) => {
            const data = [...event.data];
            return data.sort((a, b) => {
              const nombreA = obtenerNombrePuerto(a.puertoFondeoId) || "";
              const nombreB = obtenerNombrePuerto(b.puertoFondeoId) || "";

              return event.order === 1
                ? nombreA.localeCompare(nombreB)
                : nombreB.localeCompare(nombreA);
            });
          },
        },
        {
          field: "ultimaCala",
          header: "Última Cala",
          sortable: true,
          body: (rowData) => {
            const calas = calasData[rowData.id] || [];
            if (calas.length === 0) return "-";

            // Ordenar calas por fechaHoraInicio descendente y tomar la primera
            const calasOrdenadas = [...calas].sort((a, b) => {
              const fechaA = a.fechaHoraInicio
                ? new Date(a.fechaHoraInicio)
                : new Date(0);
              const fechaB = b.fechaHoraInicio
                ? new Date(b.fechaHoraInicio)
                : new Date(0);
              return fechaB - fechaA;
            });

            const ultimaCala = calasOrdenadas[0];
            if (!ultimaCala?.fechaHoraInicio) return "-";

            const fecha = new Date(ultimaCala.fechaHoraInicio);
            return fecha.toLocaleString("es-PE", {
              day: "2-digit",
              month: "2-digit",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
            });
          },
          sortFunction: (event) => {
            const data = [...event.data];
            return data.sort((a, b) => {
              const calasA = calasData[a.id] || [];
              const calasB = calasData[b.id] || [];

              // Obtener fecha de última cala de A
              let fechaA = null;
              if (calasA.length > 0) {
                const calasOrdenadasA = [...calasA].sort((x, y) => {
                  const fX = x.fechaHoraInicio
                    ? new Date(x.fechaHoraInicio)
                    : new Date(0);
                  const fY = y.fechaHoraInicio
                    ? new Date(y.fechaHoraInicio)
                    : new Date(0);
                  return fY - fX;
                });
                fechaA = calasOrdenadasA[0]?.fechaHoraInicio
                  ? new Date(calasOrdenadasA[0].fechaHoraInicio)
                  : null;
              }

              // Obtener fecha de última cala de B
              let fechaB = null;
              if (calasB.length > 0) {
                const calasOrdenadasB = [...calasB].sort((x, y) => {
                  const fX = x.fechaHoraInicio
                    ? new Date(x.fechaHoraInicio)
                    : new Date(0);
                  const fY = y.fechaHoraInicio
                    ? new Date(y.fechaHoraInicio)
                    : new Date(0);
                  return fY - fX;
                });
                fechaB = calasOrdenadasB[0]?.fechaHoraInicio
                  ? new Date(calasOrdenadasB[0].fechaHoraInicio)
                  : null;
              }

              // Comparar fechas
              if (!fechaA && !fechaB) return 0;
              if (!fechaA) return event.order === 1 ? 1 : -1;
              if (!fechaB) return event.order === 1 ? -1 : 1;

              return event.order === 1 ? fechaA - fechaB : fechaB - fechaA;
            });
          },
        },
        {
          field: "calastoneladas",
          header: "Calas Tons.",
          sortable: true,
          body: (rowData) => {
            const calas = calasData[rowData.id] || [];
            const tonsCalas = calas.reduce((sum, cala) => {
              return sum + (Number(cala.toneladasCapturadas) || 0);
            }, 0);
            return tonsCalas > 0 ? tonsCalas.toFixed(3) : "-";
          },
          sortFunction: (event) => {
            const data = [...event.data];
            return data.sort((a, b) => {
              const calasA = calasData[a.id] || [];
              const calasB = calasData[b.id] || [];

              const tonsA = calasA.reduce(
                (sum, cala) => sum + (Number(cala.toneladasCapturadas) || 0),
                0,
              );
              const tonsB = calasB.reduce(
                (sum, cala) => sum + (Number(cala.toneladasCapturadas) || 0),
                0,
              );

              return event.order === 1 ? tonsA - tonsB : tonsB - tonsA;
            });
          },
        },
        {
          field: "inicioDescarga",
          header: "Última Descarga",
          sortable: true,
          body: (rowData) => {
            const descargas = descargasData[rowData.id] || [];
            if (descargas.length === 0) return "-";

            const descarga = descargas[0]; // Solo hay una descarga por faena (relación 1:1)
            if (!descarga?.fechaHoraInicioDescarga) return "-";

            const fecha = new Date(descarga.fechaHoraInicioDescarga);
            return fecha.toLocaleString("es-PE", {
              day: "2-digit",
              month: "2-digit",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
            });
          },
          sortFunction: (event) => {
            const data = [...event.data];
            return data.sort((a, b) => {
              const descargasA = descargasData[a.id] || [];
              const descargasB = descargasData[b.id] || [];

              const fechaA = descargasA[0]?.fechaHoraInicioDescarga
                ? new Date(descargasA[0].fechaHoraInicioDescarga)
                : null;
              const fechaB = descargasB[0]?.fechaHoraInicioDescarga
                ? new Date(descargasB[0].fechaHoraInicioDescarga)
                : null;

              if (!fechaA && !fechaB) return 0;
              if (!fechaA) return event.order === 1 ? 1 : -1;
              if (!fechaB) return event.order === 1 ? -1 : 1;

              return event.order === 1 ? fechaA - fechaB : fechaB - fechaA;
            });
          },
        },

        {
          field: "descargastoneladas",
          header: "Descargas Tons.",
          sortable: true,
          body: (rowData) => {
            const descargas = descargasData[rowData.id] || [];
            const tonsDescargas = descargas.reduce((sum, descarga) => {
              return sum + (Number(descarga.toneladas) || 0);
            }, 0);
            return tonsDescargas > 0 ? tonsDescargas.toFixed(3) : "-";
          },
          sortFunction: (event) => {
            const data = [...event.data];
            return data.sort((a, b) => {
              const descargasA = descargasData[a.id] || [];
              const descargasB = descargasData[b.id] || [];

              const tonsA = descargasA.reduce(
                (sum, descarga) => sum + (Number(descarga.toneladas) || 0),
                0,
              );
              const tonsB = descargasB.reduce(
                (sum, descarga) => sum + (Number(descarga.toneladas) || 0),
                0,
              );

              return event.order === 1 ? tonsA - tonsB : tonsB - tonsA;
            });
          },
        },
        {
          field: "combustibleTotal",
          header: "Petroleo",
          sortable: true,
          body: (rowData) => {
            const descargas = descargasData[rowData.id] || [];
            const combustibleDescargas = descargas.reduce((sum, descarga) => {
              return sum + (Number(descarga.combustibleAbastecidoGalones) || 0);
            }, 0);
            const combustibleInicial =
              Number(rowData.combustibleAbastecidoGalones) || 0;
            const combustibleTotal = combustibleInicial + combustibleDescargas;

            if (combustibleTotal === 0) return "-";

            // Si tiene combustible inicial, mostrar en verde oscuro y negrita
            if (combustibleInicial > 0) {
              return (
                <span style={{ color: "#0d5e0d", fontWeight: "bold" }}>
                  {combustibleTotal.toFixed(2)} gal.
                </span>
              );
            }

            // Si solo tiene combustible de descargas, mostrar normal
            return `${combustibleTotal.toFixed(2)} gal.`;
          },
          sortFunction: (event) => {
            const data = [...event.data];
            return data.sort((a, b) => {
              const descargasA = descargasData[a.id] || [];
              const descargasB = descargasData[b.id] || [];

              const combustibleDescargasA = descargasA.reduce(
                (sum, descarga) =>
                  sum + (Number(descarga.combustibleAbastecidoGalones) || 0),
                0,
              );
              const combustibleDescargasB = descargasB.reduce(
                (sum, descarga) =>
                  sum + (Number(descarga.combustibleAbastecidoGalones) || 0),
                0,
              );

              const combustibleInicialA =
                Number(a.combustibleAbastecidoGalones) || 0;
              const combustibleInicialB =
                Number(b.combustibleAbastecidoGalones) || 0;

              const totalA = combustibleInicialA + combustibleDescargasA;
              const totalB = combustibleInicialB + combustibleDescargasB;

              return event.order === 1 ? totalA - totalB : totalB - totalA;
            });
          },
        },
        {
          header: "Acciones",
          body: (rowData) => (
            <div className="flex gap-2">
              <Button
                icon="pi pi-pencil"
                className="p-button-rounded p-button-success p-button-text"
                onClick={(e) => handleEditarFaena(rowData, e)}
                tooltip="Editar faena"
              />
              <Button
                icon="pi pi-trash"
                className="p-button-rounded p-button-danger p-button-text"
                onClick={() => handleEliminarFaena(rowData)}
                tooltip="Eliminar faena"
              />
            </div>
          ),
        },
      ],
      [
        embarcaciones,
        boliches,
        bahiasComerciales,
        patrones,
        motoristas,
        puertosData,
        descargasData,
        calasData,
      ],
    );

    // Template para mostrar descargas de una faena
    const descargasTemplate = (faenaData) => {
      const descargas = descargasData[faenaData.id] || [];
      const formatearFecha = (fecha) => {
        if (!fecha) return "-";
        return new Date(fecha).toLocaleString("es-ES", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });
      };

      return (
        <div className="p-3" style={{ marginBottom: "2rem" }}>
          <div style={{ textAlign: "center", marginBottom: "1rem" }}>
            <Tag
              value={`Descargas de Faena ${faenaData.id}`}
              severity="success"
              style={{
                width: "100%",
                color: "white",
                fontSize: "1rem",
                padding: "0.5rem",
              }}
            />
          </div>
          {descargas.length === 0 ? (
            <p>No hay descargas registradas para esta faena</p>
          ) : (
            <DataTable
              value={descargas}
              dataKey="id"
              className="datatable-responsive"
              showGridlines
              stripedRows
              sortField="id"
              sortOrder={-1}
              style={{ cursor: "no-drop", fontSize: getResponsiveFontSize() }}
            >
              <Column
                field="id"
                header="ID"
                sortable
                style={{ minWidth: "4rem" }}
              />
              <Column
                field="puertoDescarga.nombre"
                header="Puerto Descarga"
                sortable
                style={{ minWidth: "10rem" }}
                body={(rowData) => {
                  const puerto = puertosData.find(
                    (p) => p.id === rowData.puertoDescargaId,
                  );
                  return puerto ? puerto.nombre : "N/A";
                }}
              />
              <Column
                field="fechaHoraInicioDescarga"
                header="Inicio Descarga"
                sortable
                style={{ minWidth: "10rem" }}
                body={(rowData) =>
                  formatearFecha(rowData.fechaHoraInicioDescarga)
                }
              />
              <Column
                field="fechaHoraFinDescarga"
                header="Fin Descarga"
                sortable
                style={{ minWidth: "10rem" }}
                body={(rowData) => formatearFecha(rowData.fechaHoraFinDescarga)}
              />
              <Column
                field="toneladas"
                header="Toneladas"
                sortable
                style={{ minWidth: "8rem" }}
                body={(rowData) => {
                  const tons = rowData.toneladas
                    ? parseFloat(rowData.toneladas).toFixed(3)
                    : "0.000";
                  return `${tons} t`;
                }}
              />
              <Column
                field="cliente.razonSocial"
                header="Cliente"
                sortable
                style={{ minWidth: "10rem" }}
                body={(rowData) => rowData.cliente?.razonSocial || "N/A"}
              />
            </DataTable>
          )}
        </div>
      );
    };

    // Template de expansión para calas (tercer nivel)
    const calaExpansionTemplate = (calaData) => {
      const detallesEspecie = detallesEspecieData[calaData.id] || [];
      return (
        <div className="p-3">
          <div style={{ textAlign: "center", marginBottom: "1rem" }}>
            <Tag
              value={`Especies de la Cala ${calaData.id}`}
              severity="info"
              style={{
                width: "100%",
                color: "black",
                backgroundColor: "#fcd4ab", // Naranja personalizado
              }}
            />
          </div>
          {detallesEspecie.length === 0 ? (
            <p>No hay especies registradas para esta cala</p>
          ) : (
            <DataTable
              value={detallesEspecie}
              dataKey="id"
              className="datatable-responsive"
              showGridlines
              stripedRows
              sortField="id"
              sortOrder={-1}
              style={{ cursor: "no-drop", fontSize: getResponsiveFontSize() }}
            >
              <Column
                field="id"
                header="ID"
                sortable
                style={{ minWidth: "4rem" }}
              />
              <Column
                field="especie.nombre"
                header="Especie"
                sortable
                style={{ minWidth: "10rem" }}
              />
              <Column
                field="porcentajeJuveniles"
                header="% Juveniles"
                sortable
                style={{ minWidth: "8rem" }}
                body={porcentajeJuvenilesTemplate}
              />
              <Column
                field="toneladas"
                header="Toneladas"
                sortable
                style={{ minWidth: "8rem" }}
                body={(rowData) => {
                  // Mostrar directamente en toneladas
                  const tons = rowData.toneladas
                    ? parseFloat(rowData.toneladas).toFixed(3)
                    : "0.000";
                  return `${tons} t`;
                }}
              />
            </DataTable>
          )}
        </div>
      );
    };

    // Template de expansión para faenas (segundo nivel)
    const rowExpansionTemplate = (data) => {
      const calas = calasData[data.id] || [];
      const formatearFecha = (fecha) => {
        if (!fecha) return "";
        return new Date(fecha).toLocaleString("es-ES", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });
      };

      // Función para expandir calas y cargar especies
      const onCalaRowExpand = async (event) => {
        const calaId = event.data.id;

        // SIEMPRE recargar especies para obtener datos actualizados
        try {
          const especies = await getDetalleCalaEspeciePorCala(calaId);
          setDetallesEspecieData((prevData) => ({
            ...prevData,
            [calaId]: especies,
          }));
          toast.current?.show({
            severity: "success",
            summary: "Especies Actualizadas",
            detail: `Datos actualizados para Cala ${calaId}`,
            life: 2000,
          });
        } catch (error) {
          console.error("❌ Error cargando especies:", error);
          toast.current?.show({
            severity: "error",
            summary: "Error",
            detail: "Error al cargar las especies de la cala",
            life: 3000,
          });
        }
      };

      const onCalaRowCollapse = (event) => {
        toast.current?.show({
          severity: "success",
          summary: "Cala Contraída",
          detail: `Cala ${event.data.id}`,
          life: 3000,
        });
      };

      return (
        <div className="p-3">
          {/* Sección de Calas */}
          <div style={{ textAlign: "center", marginBottom: "1rem" }}>
            <Tag
              value={`Calas de Faena ${data.id}`}
              severity="warning"
              style={{
                width: "100%",
                color: "black",
                fontSize: "1rem",
                padding: "0.5rem",
              }}
            />
          </div>
          {calas.length === 0 ? (
            <p>No hay calas registradas para esta faena</p>
          ) : (
            calas.map((cala, index) => (
              <div key={cala.id} style={{ marginBottom: "2rem" }}>
                {/* Título individual para cada cala */}
                <div style={{ textAlign: "center", marginBottom: "1rem" }}>
                  <Tag
                    value={`Cala ${cala.id} de Faena ${data.id}`}
                    severity="warning"
                    style={{
                      width: "100%",
                      color: "black",
                      fontSize: "1rem",
                      padding: "0.5rem",
                      backgroundColor: "#ff9800", // Naranja personalizado
                    }}
                  />
                </div>

                {/* DataTable individual para cada cala */}
                <DataTable
                  value={[cala]}
                  dataKey="id"
                  className="datatable-responsive"
                  showGridlines
                  stripedRows
                  sortField="id"
                  sortOrder={-1}
                  style={{
                    cursor: "no-drop",
                    fontSize: getResponsiveFontSize(),
                  }}
                  rowExpansionTemplate={calaExpansionTemplate}
                  expandedRows={expandedCalasRows}
                  onRowToggle={(e) => setExpandedCalasRows(e.data)}
                  onRowExpand={onCalaRowExpand}
                  onRowCollapse={onCalaRowCollapse}
                >
                  <Column expander style={{ width: "5rem" }} />
                  <Column
                    field="id"
                    header="ID"
                    sortable
                    style={{ minWidth: "4rem" }}
                  />
                  <Column
                    field="fechaHoraInicio"
                    header="Fecha Inicio"
                    body={(rowData) => formatearFecha(rowData.fechaHoraInicio)}
                    sortable
                    style={{ minWidth: "10rem" }}
                  />
                  <Column
                    field="fechaHoraFin"
                    header="Fecha Fin"
                    body={(rowData) => formatearFecha(rowData.fechaHoraFin)}
                    sortable
                    style={{ minWidth: "10rem" }}
                  />
                  <Column
                    field="latitud"
                    header="Latitud"
                    sortable
                    style={{ minWidth: "8rem" }}
                  />
                  <Column
                    field="longitud"
                    header="Longitud"
                    sortable
                    style={{ minWidth: "8rem" }}
                  />
                  <Column
                    field="toneladasCapturadas"
                    header="Toneladas"
                    sortable
                    style={{ minWidth: "8rem" }}
                    body={(rowData) => {
                      // Mostrar directamente en toneladas
                      const tons = rowData.toneladasCapturadas
                        ? parseFloat(rowData.toneladasCapturadas).toFixed(3)
                        : "0.000";
                      return `${tons} t`;
                    }}
                  />
                </DataTable>
              </div>
            ))
          )}

          {/* Sección de Descargas */}
          {descargasTemplate(data)}
        </div>
      );
    };

    // Funciones para expandir y contraer filas
    const onRowExpand = async (event) => {
      const faenaId = event.data.id;

      // Cargar calas si no existen
      if (!calasData[faenaId]) {
        try {
          const calas = await getCalasPorFaena(faenaId);
          setCalasData((prevCalasData) => ({
            ...prevCalasData,
            [faenaId]: calas,
          }));
          toast.current?.show({
            severity: "success",
            summary: "Calas Cargadas",
            detail: `Calas para faena ${faenaId}`,
            life: 3000,
          });
        } catch (error) {
          console.error("❌ Error cargando calas:", error);
          toast.current?.show({
            severity: "error",
            summary: "Error",
            detail: "Error al cargar las calas de la faena",
            life: 3000,
          });
        }
      }

      // Cargar descargas si no existen
      if (!descargasData[faenaId]) {
        try {
          const descargas = await getDescargasPorFaena(faenaId);
          setDescargasData((prevDescargasData) => ({
            ...prevDescargasData,
            [faenaId]: descargas,
          }));
          toast.current?.show({
            severity: "success",
            summary: "Descargas Cargadas",
            detail: `Descargas para faena ${faenaId}`,
            life: 3000,
          });
        } catch (error) {
          console.error("❌ Error cargando descargas:", error);
          toast.current?.show({
            severity: "error",
            summary: "Error",
            detail: "Error al cargar las descargas de la faena",
            life: 3000,
          });
        }
      }

      toast.current?.show({
        severity: "info",
        summary: "Faena Expandida",
        detail: `Faena ${event.data.id}`,
        life: 3000,
      });
    };

    const onRowCollapse = (event) => {
      toast.current?.show({
        severity: "success",
        summary: "Faena Contraída",
        detail: `Faena ${event.data.id}`,
        life: 3000,
      });
    };

    // Botones para expandir y contraer todas las filas
    const expandAll = async (e) => {
      e.preventDefault();
      e.stopPropagation();

      try {
        // Expandir todas las faenas
        let _expandedRows = {};
        faenas.forEach((faena) => (_expandedRows[`${faena.id}`] = true));
        setExpandedRows(_expandedRows);

        // Cargar calas para todas las faenas
        const calasPromises = faenas.map(async (faena) => {
          if (!calasData[faena.id]) {
            try {
              const calas = await getCalasPorFaena(faena.id);
              return { faenaId: faena.id, calas };
            } catch (error) {
              console.error(
                `Error cargando calas para faena ${faena.id}:`,
                error,
              );
              return { faenaId: faena.id, calas: [] };
            }
          }
          return { faenaId: faena.id, calas: calasData[faena.id] };
        });

        // Cargar descargas para todas las faenas
        const descargasPromises = faenas.map(async (faena) => {
          if (!descargasData[faena.id]) {
            try {
              const descargas = await getDescargasPorFaena(faena.id);
              return { faenaId: faena.id, descargas };
            } catch (error) {
              console.error(
                `Error cargando descargas para faena ${faena.id}:`,
                error,
              );
              return { faenaId: faena.id, descargas: [] };
            }
          }
          return { faenaId: faena.id, descargas: descargasData[faena.id] };
        });

        const calasResults = await Promise.all(calasPromises);
        const descargasResults = await Promise.all(descargasPromises);

        // Actualizar estado de calas
        const newCalasData = { ...calasData };
        calasResults.forEach(({ faenaId, calas }) => {
          newCalasData[faenaId] = calas;
        });
        setCalasData(newCalasData);

        // Actualizar estado de descargas
        const newDescargasData = { ...descargasData };
        descargasResults.forEach(({ faenaId, descargas }) => {
          newDescargasData[faenaId] = descargas;
        });
        setDescargasData(newDescargasData);

        // Expandir todas las calas y cargar especies
        let _expandedCalasRows = {};
        const especiesPromises = [];

        calasResults.forEach(({ faenaId, calas }) => {
          calas.forEach((cala) => {
            _expandedCalasRows[`${cala.id}`] = true;

            // Solo cargar especies si no existen ya
            if (!detallesEspecieData[cala.id]) {
              especiesPromises.push(
                getDetalleCalaEspeciePorCala(cala.id)
                  .then((especies) => ({ calaId: cala.id, especies }))
                  .catch((error) => {
                    console.error(
                      `Error cargando especies para cala ${cala.id}:`,
                      error,
                    );
                    return { calaId: cala.id, especies: [] };
                  }),
              );
            }
          });
        });

        setExpandedCalasRows(_expandedCalasRows);

        // Cargar todas las especies
        if (especiesPromises.length > 0) {
          const especiesResults = await Promise.all(especiesPromises);
          const newDetallesEspecieData = { ...detallesEspecieData };

          especiesResults.forEach(({ calaId, especies }) => {
            newDetallesEspecieData[calaId] = especies;
          });

          setDetallesEspecieData(newDetallesEspecieData);
        }

        toast.current?.show({
          severity: "success",
          summary: "Éxito",
          detail: "Todos los niveles expandidos correctamente",
          life: 3000,
        });
      } catch (error) {
        console.error("Error expandiendo todos los niveles:", error);
        toast.current?.show({
          severity: "error",
          summary: "Error",
          detail: "Error al expandir todos los niveles",
          life: 3000,
        });
      }
    };

    const collapseAll = (e) => {
      e.preventDefault();
      e.stopPropagation();
      setExpandedRows({});
      toast.current?.show({
        severity: "success",
        summary: "Éxito",
        detail: "Todos los niveles contraídos correctamente",
        life: 3000,
      });
    };

    // Header con botones de expansión
    const header = (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          flexDirection: window.innerWidth < 768 ? "column" : "row",
        }}
      >
        <div style={{ flex: 3 }}>
          <h2>Detalle Faenas de Pesca</h2>
        </div>
        <div style={{ flex: 1 }}>
          <Button
            label={creandoFaenaCompleta ? "Creando..." : "Nueva Faena"}
            icon={creandoFaenaCompleta ? "pi pi-spin pi-spinner" : "pi pi-plus"}
            onClick={handleNuevaFaena}
            disabled={
              !temporadaPescaId ||
              !temporadaData?.temporadaPescaIniciada ||
              creandoFaenaCompleta
            }
            loading={creandoFaenaCompleta}
            raised
            outlined
            size="small"
            tooltip={
              !temporadaPescaId
                ? "Guarde la temporada para crear faenas"
                : !temporadaData?.temporadaPescaIniciada
                  ? "Debe iniciar la temporada antes de crear faenas"
                  : creandoFaenaCompleta
                    ? "Creando faena con todos sus registros..."
                    : "Crear nueva faena con todos sus registros asociados"
            }
            tooltipOptions={{ position: "bottom" }}
            className="p-button-success"
            severity="success"
          />
        </div>
        <div style={{ flex: 1 }}>
          <Button
            label="Expandir Todo"
            icon="pi pi-plus"
            onClick={expandAll}
            raised
            outlined
            size="small"
            tooltip="Expandir Todas"
            tooltipOptions={{ position: "bottom" }}
            className="p-button-warning"
            severity="warning"
          />
        </div>
        <div style={{ flex: 1 }}>
          <Button
            label="Contraer Todo"
            icon="pi pi-minus"
            onClick={collapseAll}
            text
            size="small"
            tooltip="Contraer Todas"
            tooltipOptions={{ position: "bottom" }}
            className="p-button-success"
            severity="success"
          />
        </div>
      </div>
    );

    // Header del card
    const cardHeader = (
      <Toolbar
        start={
          <div className="flex align-items-center gap-2">
            <i className="pi pi-anchor text-2xl"></i>
            <span className="text-xl font-bold">Faenas de Pesca</span>
          </div>
        }
        end={
          <div className="flex gap-2">
            <Button
              label={creandoFaenaCompleta ? "Creando..." : "Nueva Faena"}
              icon={
                creandoFaenaCompleta ? "pi pi-spin pi-spinner" : "pi pi-plus"
              }
              onClick={handleNuevaFaena}
              disabled={
                !temporadaPescaId ||
                !temporadaData?.temporadaPescaIniciada ||
                creandoFaenaCompleta
              }
              loading={creandoFaenaCompleta}
              tooltip={
                !temporadaPescaId
                  ? "Guarde la temporada para crear faenas"
                  : !temporadaData?.temporadaPescaIniciada
                    ? "Debe iniciar la temporada antes de crear faenas"
                    : creandoFaenaCompleta
                      ? "Creando faena con todos sus registros..."
                      : "Crear nueva faena con todos sus registros asociados"
              }
              tooltipOptions={{ position: "bottom" }}
            />
          </div>
        }
      />
    );

    // Función para actualizar trigger de faenas
    const handleFaenasChange = () => {
      setFaenasUpdateTrigger((prevTrigger) => prevTrigger + 1);
    };

    // Función para mostrar porcentaje de juveniles con colores
    const porcentajeJuvenilesTemplate = (rowData) => {
      const templateData = createPorcentajeTemplate(
        rowData.porcentajeJuveniles,
        null,
        { decimales: 2 },
      );

      if (!templateData) return "-";

      return (
        <span style={templateData.estilos}>
          {templateData.valor}
          {templateData.sufijo}
        </span>
      );
    };

    // Opciones de cada filtro: solo los valores que las faenas de la temporada realmente tienen (nombres tomados de las listas del formulario)
    const opcionesFiltro = useMemo(() => {
      const persona = (p) => `${p.nombres || ""} ${p.apellidos || ""}`.trim();
      const desde = (campo, lista, etiquetaDe, respaldo) => {
        const ids = [...new Set(faenas.map((f) => f[campo]).filter((v) => v !== null && v !== undefined))];
        return ids
          .map((id) => {
            const registro = lista.find((o) => Number(o.id) === Number(id));
            return { value: Number(id), label: registro ? etiquetaDe(registro) : respaldo(id) };
          })
          .sort((a, b) => String(a.label).localeCompare(String(b.label)));
      };
      return {
        embarcacionId: desde("embarcacionId", embarcaciones, (e) => e.activo?.nombre || e.nombre || "Sin nombre", (id) => `Embarcación ${id}`),
        bolicheRedId: desde("bolicheRedId", boliches, (b) => b.descripcion, (id) => `Boliche ${id}`),
        bahiaId: desde("bahiaId", bahiasComerciales, persona, (id) => `Bahía ${id}`),
        patronId: desde("patronId", patrones, persona, (id) => `Patrón ${id}`),
        motoristaId: desde("motoristaId", motoristas, persona, (id) => `Motorista ${id}`),
        puertoSalidaId: desde("puertoSalidaId", puertosData, (pt) => pt.nombre, (id) => `Puerto ${id}`),
      };
    }, [faenas, embarcaciones, boliches, bahiasComerciales, patrones, motoristas, puertosData]);

    const faenasFiltradas = useMemo(() => {
      const dia = (fecha) => {
        const d = new Date(fecha);
        return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      };
      const [desde, hasta] = filtros.rangoFechas || [];
      return faenas.filter((f) => {
        for (const campo of ["embarcacionId", "bolicheRedId", "bahiaId", "patronId", "motoristaId", "puertoSalidaId"]) {
          if (filtros[campo] !== null && Number(f[campo]) !== Number(filtros[campo])) return false;
        }
        if (filtros.descarga) {
          const tieneDescarga = (descargasData[f.id] || []).length > 0;
          if (filtros.descarga === "CON" && !tieneDescarga) return false;
          if (filtros.descarga === "SIN" && tieneDescarga) return false;
        }
        // Fecha de zarpe dentro del rango elegido (con solo la fecha inicial, desde ese día en adelante)
        if (desde) {
          if (!f.fechaSalida) return false;
          const d = dia(f.fechaSalida);
          if (d < dia(desde)) return false;
          if (hasta && d > dia(hasta)) return false;
        }
        return true;
      });
    }, [faenas, filtros, descargasData]);
    const hayFiltros = Object.values(filtros).some((v) => v !== null);

    return (
      <div className="card">
        <Toast ref={toast} />
        <ConfirmDialog
          visible={confirmVisible}
          onHide={() => setConfirmVisible(false)}
          message="¿Está seguro de que desea eliminar esta faena?"
          header="Confirmar Eliminación"
          icon="pi pi-exclamation-triangle"
          accept={confirmarEliminacion}
          reject={() => setConfirmVisible(false)}
          acceptClassName="p-button-danger"
        />

        <Card>
          {!temporadaPescaId ? (
            <div className="text-center p-4">
              <i className="pi pi-info-circle text-4xl text-blue-500 mb-3"></i>
              <p className="text-lg">
                Guarde la temporada para gestionar las faenas de pesca
              </p>
            </div>
          ) : (
            <>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "flex-end", marginBottom: 10 }}>
              {[
                ["embarcacionId", "Embarcación"],
                ["bolicheRedId", "Boliche"],
                ["bahiaId", "Bahía"],
                ["patronId", "Patrón"],
                ["motoristaId", "Motorista"],
                ["puertoSalidaId", "Puerto zarpe"],
              ].map(([campo, etiqueta]) => (
                <div key={campo} style={{ flex: "1 1 170px", minWidth: 150 }}>
                  <label style={{ display: "block", fontWeight: "bold", fontSize: "0.8rem", marginBottom: 2 }}>{etiqueta}</label>
                  <Dropdown
                    value={filtros[campo]}
                    options={opcionesFiltro[campo]}
                    onChange={(e) => setFiltros((previo) => ({ ...previo, [campo]: e.value ?? null }))}
                    placeholder="Todos"
                    showClear
                    filter
                    emptyMessage="Sin opciones"
                    style={{ width: "100%" }}
                  />
                </div>
              ))}
              <div style={{ flex: "1 1 190px", minWidth: 170 }}>
                <label style={{ display: "block", fontWeight: "bold", fontSize: "0.8rem", marginBottom: 2 }}>Fecha de zarpe</label>
                <Calendar
                  value={filtros.rangoFechas}
                  onChange={(e) => setFiltros((previo) => ({ ...previo, rangoFechas: e.value && e.value[0] ? e.value : null }))}
                  selectionMode="range"
                  readOnlyInput
                  dateFormat="dd/mm/yy"
                  placeholder="Todas"
                  showIcon
                  showButtonBar
                  style={{ width: "100%" }}
                />
              </div>
              <div style={{ flex: "1 1 150px", minWidth: 140 }}>
                <label style={{ display: "block", fontWeight: "bold", fontSize: "0.8rem", marginBottom: 2 }}>Descarga</label>
                <Dropdown
                  value={filtros.descarga}
                  options={[
                    { label: "Con descarga", value: "CON" },
                    { label: "Sin descarga", value: "SIN" },
                  ]}
                  onChange={(e) => setFiltros((previo) => ({ ...previo, descarga: e.value ?? null }))}
                  placeholder="Todas"
                  showClear
                  style={{ width: "100%" }}
                />
              </div>
              <Button label="Limpiar filtros" icon="pi pi-filter-slash" size="small" outlined severity="secondary" disabled={!hayFiltros} onClick={() => setFiltros(FILTROS_VACIOS)} />
            </div>
            <div style={{ fontSize: "0.85rem", color: "#555", marginBottom: 6 }}>
              Mostrando <strong>{faenasFiltradas.length}</strong> de <strong>{faenas.length}</strong> faenas
              {hayFiltros ? " (con filtros aplicados)" : ""}
            </div>
            <DataTable
              value={faenasFiltradas}
              loading={loading}
              paginator
              rows={50}
              rowsPerPageOptions={[50, 100, 250, 500]}
              className="datatable-responsive"
              paginatorTemplate="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink CurrentPageReport RowsPerPageDropdown"
              currentPageReportTemplate="Mostrando {first} a {last} de {totalRecords} registros"
              showGridlines
              stripedRows
              sortField="id"
              sortOrder={-1}
              emptyMessage={hayFiltros ? "Ninguna faena coincide con los filtros aplicados" : "No hay faenas registradas para esta temporada"}
              onRowClick={(e) => handleEditarFaena(e.data, e.originalEvent)}
              style={{ cursor: "pointer", fontSize: getResponsiveFontSize() }}
              rowExpansionTemplate={rowExpansionTemplate}
              expandedRows={expandedRows}
              onRowToggle={(e) => setExpandedRows(e.data)}
              onRowExpand={onRowExpand}
              onRowCollapse={onRowCollapse}
              dataKey="id"
              header={header}
              key={`faenas-table-${Object.keys(descargasData).length}`}
            >
              <Column expander style={{ width: "5rem" }} />
              {columns.map((column) => (
                <Column key={column.field} {...column} />
              ))}
            </DataTable>
            </>
          )}
        </Card>

        {/* Diálogo para crear/editar faena */}

        <FaenaPescaForm
          visible={dialogVisible}
          onHide={() => setDialogVisible(false)}
          isEdit={!!editingFaena}
          defaultValues={editingFaena || {}}
          onSubmit={onSubmit}
          loading={loading}
          onDataChange={cargarFaenas} // Callback para recargar faenas cuando cambien las toneladas
          temporadaData={temporadaData}
          onTemporadaDataChange={onTemporadaDataChange} // Callback para notificar cambios en datos de temporada
          onFaenasChange={onFaenasChange} // Callback para notificar cambios en faenas
          embarcacionesOptions={embarcaciones.map((e) => ({
            label: e.activo?.nombre || e.nombre || "Sin nombre",
            value: e.id,
          }))}
          bolichesOptions={boliches.map((b) => ({
            label: b.descripcion,
            value: b.id,
          }))}
          bahiasComercialesOptions={bahiasComerciales.map((b) => ({
            label: `${b.nombres} ${b.apellidos}`,
            value: b.id,
          }))}
          motoristasOptions={motoristas.map((m) => ({
            label: `${m.nombres} ${m.apellidos}`,
            value: m.id,
          }))}
          patronesOptions={patrones.map((p) => ({
            label: `${p.nombres} ${p.apellidos}`,
            value: p.id,
          }))}
          panguerosOptions={pangueros.map((p) => ({
            // ⭐ AGREGAR ESTAS 4 LÍNEAS
            label: `${p.nombres} ${p.apellidos}`,
            value: p.id,
          }))}
          puertosOptions={puertosData.map((p) => ({
            label: p.nombre,
            value: p.id,
          }))}
          faenaCreatedSuccessfully={faenaCreatedSuccessfully}
          setFaenaCreatedSuccessfully={setFaenaCreatedSuccessfully}
        />

        {/* Modal de resumen de creación de faena */}
        <ResumenCreacionFaenaDialog
          visible={showResumenCreacion}
          onHide={() => setShowResumenCreacion(false)}
          resumen={resumenCreacionData}
        />
      </div>
    );
  },
);

DetalleFaenasPescaCard.displayName = "DetalleFaenasPescaCard";

export default DetalleFaenasPescaCard;
