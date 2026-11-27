/**
 * Control de Mal Parqueo e Invasión del Espacio Público - Santa Marta
 * Sector Carrera 32 / Universidad del Magdalena
 * Archivo: filtros.js (Módulo de Filtrado en Tiempo Real sin Recarga)
 */

(function () {
  'use strict';

  let selectCuadra = null;
  let selectFranja = null;
  let selectCategoria = null;
  let selectActor = null;
  let btnLimpiar = null;

  /**
   * Obtiene la lista completa de reportes (censo inicial + localStorage)
   * @returns {Array<object>}
   */
  function obtenerTodosLosReportes() {
    if (window.AppMapa && typeof window.AppMapa.getReportesMaster === 'function') {
      return window.AppMapa.getReportesMaster();
    }
    if (window.AppMapa && typeof window.AppMapa.getReportes === 'function') {
      return window.AppMapa.getReportes();
    }
    return [];
  }

  /**
   * Aplica los filtros activos sobre la lista total y actualiza mapa, KPIs y resumen
   */
  function aplicarFiltros() {
    const valCuadra = selectCuadra ? selectCuadra.value.trim() : '';
    const valFranja = selectFranja ? selectFranja.value.trim() : '';
    const valCategoria = selectCategoria ? selectCategoria.value.trim() : '';
    const valActor = selectActor ? selectActor.value.trim() : '';

    const todos = obtenerTodosLosReportes();

    const checkPico = (window.AppCriticidad && window.AppCriticidad.esHoraPico)
      ? window.AppCriticidad.esHoraPico
      : ((window.esHoraPico) ? window.esHoraPico : () => false);

    const filtrados = todos.filter(reporte => {
      // 1. Filtro por Cuadra
      if (valCuadra && reporte.cuadra !== valCuadra) {
        return false;
      }

      // 2. Filtro por Franja Horaria
      if (valFranja) {
        const esPico = (reporte.franja === 'pico') || checkPico(reporte.fecha_hora);
        if (valFranja === 'pico' && !esPico) return false;
        if (valFranja === 'valle' && esPico) return false;
      }

      // 3. Filtro por Categoría de Infracción
      if (valCategoria && reporte.categoria !== valCategoria) {
        return false;
      }

      // 4. Filtro por Actor Infractor
      if (valActor && reporte.actor !== valActor) {
        return false;
      }

      return true;
    });

    // Actualizar Capas del Mapa
    if (window.AppMapa && typeof window.AppMapa.renderizarCapas === 'function') {
      window.AppMapa.renderizarCapas(filtrados);
    }

    // Actualizar Tarjetas KPI
    if (window.AppMapa && typeof window.AppMapa.actualizarKPIs === 'function') {
      window.AppMapa.actualizarKPIs(filtrados);
    }

    // Actualizar Resumen Operativo y Top 5
    if (window.AppResumen && typeof window.AppResumen.actualizarResumen === 'function') {
      window.AppResumen.actualizarResumen(filtrados);
    }

    // Si se filtró una cuadra específica con incidentes, centrar la vista en esos puntos
    if (valCuadra && filtrados.length > 0 && window.AppMapa && window.AppMapa.getMapa) {
      const map = window.AppMapa.getMapa();
      if (map && window.L) {
        const coords = filtrados
          .filter(r => typeof r.lat === 'number' && typeof r.lng === 'number')
          .map(r => [r.lat, r.lng]);
        if (coords.length > 0) {
          const bounds = L.latLngBounds(coords);
          map.fitBounds(bounds, { maxZoom: 18, padding: [40, 40] });
        }
      }
    }
  }

  /**
   * Restablece los selectores a sus valores por defecto ("Todos")
   */
  function limpiarFiltros() {
    if (selectCuadra) selectCuadra.value = '';
    if (selectFranja) selectFranja.value = '';
    if (selectCategoria) selectCategoria.value = '';
    if (selectActor) selectActor.value = '';

    aplicarFiltros();

    if (window.AppMapa && typeof window.AppMapa.centrarUnimagdalena === 'function') {
      window.AppMapa.centrarUnimagdalena();
    }

    if (window.AppMapa && typeof window.AppMapa.mostrarToast === 'function') {
      window.AppMapa.mostrarToast('Filtros restablecidos');
    }
  }

  /**
   * Atajo para filtrar rápidamente por una cuadra específica desde el Top 5
   * @param {string} cuadraId
   */
  function filtrarPorCuadra(cuadraId) {
    if (selectCuadra) {
      selectCuadra.value = cuadraId;
      aplicarFiltros();
      if (window.AppMapa && typeof window.AppMapa.mostrarToast === 'function') {
        window.AppMapa.mostrarToast(`Filtrado por: ${cuadraId}`);
      }
    }
  }

  /**
   * Inicializa los listeners de los elementos del panel de filtros
   */
  function initFiltros() {
    selectCuadra = document.getElementById('filtro-cuadra');
    selectFranja = document.getElementById('filtro-franja');
    selectCategoria = document.getElementById('filtro-categoria');
    selectActor = document.getElementById('filtro-actor');
    btnLimpiar = document.getElementById('btn-limpiar-filtros');

    if (selectCuadra) selectCuadra.addEventListener('change', aplicarFiltros);
    if (selectFranja) selectFranja.addEventListener('change', aplicarFiltros);
    if (selectCategoria) selectCategoria.addEventListener('change', aplicarFiltros);
    if (selectActor) selectActor.addEventListener('change', aplicarFiltros);
    if (btnLimpiar) btnLimpiar.addEventListener('click', limpiarFiltros);
  }

  document.addEventListener('DOMContentLoaded', initFiltros);

  window.AppFiltros = {
    init: initFiltros,
    aplicarFiltros: aplicarFiltros,
    limpiarFiltros: limpiarFiltros,
    filtrarPorCuadra: filtrarPorCuadra
  };

})();
