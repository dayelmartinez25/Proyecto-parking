/**
 * Control de Mal Parqueo e Invasión del Espacio Público - Santa Marta
 * Archivo: resumen.js (Top 5 Tramos Críticos y Recomendaciones Automáticas)
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AppResumen = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const NOMBRES_CUADRAS = {
    'AV-UNIMAG-01': 'Tramo 1: Cruce Av. del Ferrocarril - Cra 21A',
    'AV-UNIMAG-02': 'Tramo 2: Sector Cra 21A - Cra 21B',
    'AV-UNIMAG-03': 'Tramo 3: Sector Cra 21B - Cra 21C',
    'AV-UNIMAG-04': 'Tramo 4: Tramo Medio Comercial (Cl. 29H / Cl. 29I)',
    'AV-UNIMAG-05': 'Tramo 5: Sector Cra 21E',
    'AV-UNIMAG-06': 'Tramo 6: Acercamiento Carrera 22 / Portal',
    'AV-UNIMAG-07': 'Tramo 7: Frente a Portal Universitario'
  };

  function generarRecomendacionCuadra(reportesCuadra, fnEsHoraPico) {
    if (!Array.isArray(reportesCuadra) || reportesCuadra.length === 0) {
      return {
        accion: 'Sin incidentes reportados en este sector',
        regla: 'Regla: sector sin registros'
      };
    }

    const checkPico = fnEsHoraPico || (typeof window !== 'undefined' && window.esHoraPico) || (() => false);

    let altosEnPico = 0;
    const conteoCategorias = {};
    const conteoActores = {};

    reportesCuadra.forEach(r => {
      const nivel = (r.criticidad && r.criticidad.nivel) ? r.criticidad.nivel.toLowerCase() : '';
      const esPico = (r.franja === 'pico') || checkPico(r.fecha_hora);

      if (nivel === 'alto' && esPico) altosEnPico++;

      const cat = (r.categoria || '').trim().toLowerCase();
      if (cat) conteoCategorias[cat] = (conteoCategorias[cat] || 0) + 1;

      const act = (r.actor || '').trim().toLowerCase();
      if (act) conteoActores[act] = (conteoActores[act] || 0) + 1;
    });

    if (altosEnPico >= 3) {
      return {
        accion: 'Patrullaje prioritario en hora pico',
        regla: 'Regla: >=3 reportes Altos en franja pico'
      };
    }

    let maxCat = '';
    let maxCatCount = 0;
    for (const [cat, count] of Object.entries(conteoCategorias)) {
      if (count > maxCatCount) {
        maxCatCount = count;
        maxCat = cat;
      }
    }

    if (maxCat === 'invasion_anden' && maxCatCount > 0) {
      return {
        accion: 'Operativo de recuperación de espacio público',
        regla: 'Regla: mayoría de reportes por invasión de andén'
      };
    }

    let maxAct = '';
    let maxActCount = 0;
    for (const [act, count] of Object.entries(conteoActores)) {
      if (count > maxActCount) {
        maxActCount = count;
        maxAct = act;
      }
    }

    const esCarga = maxAct === 'vehiculo_carga' || maxAct.includes('carga') || maxAct.includes('camión') || maxAct.includes('camion');
    if (esCarga && maxActCount > 0) {
      return {
        accion: 'Revisar horarios de cargue y descargue',
        regla: 'Regla: predominio de vehículos de carga'
      };
    }

    return {
      accion: 'Seguimiento preventivo y control rutinario',
      regla: 'Regla: reincidencia moderada en el sector'
    };
  }

  function calcularTopCuadras(reportes, fnEsHoraPico) {
    if (!Array.isArray(reportes) || reportes.length === 0) return [];

    const grupos = {};

    reportes.forEach(r => {
      const cuadra = r.cuadra || 'Sector General';
      if (!grupos[cuadra]) {
        grupos[cuadra] = {
          cuadra,
          nombre: NOMBRES_CUADRAS[cuadra] || cuadra,
          reportes: [],
          totalPuntaje: 0
        };
      }
      grupos[cuadra].reportes.push(r);
      grupos[cuadra].totalPuntaje += (r.criticidad && typeof r.criticidad.puntaje === 'number')
        ? r.criticidad.puntaje
        : 5;
    });

    const lista = Object.values(grupos).map(item => {
      const cantidad = item.reportes.length;
      const promedio = cantidad > 0 ? (item.totalPuntaje / cantidad) : 0;
      const recomendacion = generarRecomendacionCuadra(item.reportes, fnEsHoraPico);

      return {
        cuadra: item.cuadra,
        nombre: item.nombre,
        totalPuntaje: item.totalPuntaje,
        cantidad,
        promedio: parseFloat(promedio.toFixed(1)),
        recomendacion
      };
    });

    lista.sort((a, b) => b.totalPuntaje - a.totalPuntaje || b.promedio - a.promedio);
    return lista.slice(0, 5);
  }

  function actualizarResumen(reportes) {
    const contenedorLista = document.getElementById('top-cuadras-lista');
    const textoRecomendacion = document.getElementById('recomendacion-operativa');
    const textoRegla = document.getElementById('regla-recomendacion');

    if (!contenedorLista) return;

    const fnPico = (typeof window !== 'undefined' && window.esHoraPico) ? window.esHoraPico : null;
    const top5 = calcularTopCuadras(reportes, fnPico);

    if (top5.length === 0) {
      contenedorLista.innerHTML = `
        <div style="padding: 1rem; text-align: center; color: var(--text-muted); font-size: 0.82rem;">
          No hay incidentes registrados para los filtros seleccionados.
        </div>
      `;
      if (textoRecomendacion) textoRecomendacion.textContent = 'Sin recomendaciones requeridas en este momento.';
      if (textoRegla) textoRegla.textContent = 'Regla: sin incidentes activos';
      return;
    }

    let html = '';
    top5.forEach((item, idx) => {
      const badgeClase = item.promedio >= 7 ? 'badge-alto' : (item.promedio >= 5 ? 'badge-medio' : 'badge-bajo');
      html += `
        <div class="top-cuadra-item" style="cursor: pointer;" title="Clic para filtrar por este tramo" onclick="if(window.AppFiltros) window.AppFiltros.filtrarPorCuadra('${item.cuadra}')">
          <div class="cuadra-info">
            <span class="cuadra-nombre">${idx + 1}. ${item.nombre}</span>
            <span class="cuadra-incidentes">${item.cantidad} incidente(s) · ${item.totalPuntaje} pts acum.</span>
            <span style="font-size: 0.72rem; color: #4ade80; margin-top: 2px;">
              💡 ${item.recomendacion.accion}
            </span>
          </div>
          <span class="badge-criticidad ${badgeClase}">
            ${item.promedio} pts
          </span>
        </div>
      `;
    });

    contenedorLista.innerHTML = html;

    const topItem = top5[0];
    if (topItem && textoRecomendacion && textoRegla) {
      textoRecomendacion.textContent = `${topItem.nombre}: ${topItem.recomendacion.accion}.`;
      textoRegla.textContent = topItem.recomendacion.regla;
    }
  }

  function imprimirResumen() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
      const btnImprimir = document.getElementById('btn-imprimir-resumen');
      if (btnImprimir) btnImprimir.addEventListener('click', imprimirResumen);
    });
  }

  return {
    generarRecomendacionCuadra,
    calcularTopCuadras,
    actualizarResumen,
    imprimirResumen
  };
});