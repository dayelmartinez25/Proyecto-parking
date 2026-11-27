/**
 * Control de Mal Parqueo e Invasión del Espacio Público - Santa Marta
 * Archivo: criticidad.js (Cálculo ponderado de criticidad de 0 a 9)
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    const exports = factory();
    root.calcularCriticidad = exports.calcularCriticidad;
    root.esHoraPico = exports.esHoraPico;
    root.AppCriticidad = exports;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CRITERIOS_DEFAULT = {
    pesos: {
      categoria: {
        bloqueo_carril: 3,
        doble_fila: 3,
        invasion_anden: 2,
        obstaculizacion_paradero: 2,
        parqueo_zona_prohibida: 1
      },
      via: {
        arterial: 3,
        secundaria: 1
      },
      franja: {
        pico: 3,
        valle: 1
      }
    },
    horas_pico: ['06:30-08:30', '11:30-14:00', '17:30-19:30'],
    niveles: {
      Bajo: [0, 4],
      Medio: [5, 6],
      Alto: [7, 9]
    }
  };

  const VIAS_DEFAULT = {
    'AV-UNIMAG-01': { nombre: 'Tramo 1: Cruce Av. del Ferrocarril - Cra 21A (Cl. 29H / Cl. 29I)', tipo: 'arterial' },
    'AV-UNIMAG-02': { nombre: 'Tramo 2: Sector Cra 21A - Cra 21B (Cl. 29H / Cl. 29I)', tipo: 'arterial' },
    'AV-UNIMAG-03': { nombre: 'Tramo 3: Sector Cra 21B - Cra 21C (Cl. 29H / Cl. 29I)', tipo: 'arterial' },
    'AV-UNIMAG-04': { nombre: 'Tramo 4: Tramo Medio Comercial (Cl. 29H / Cl. 29I)', tipo: 'arterial' },
    'AV-UNIMAG-05': { nombre: 'Tramo 5: Sector Cra 21E (Cl. 29H / Cl. 29I)', tipo: 'arterial' },
    'AV-UNIMAG-06': { nombre: 'Tramo 6: Acercamiento Carrera 22 / Portal', tipo: 'arterial' },
    'AV-UNIMAG-07': { nombre: 'Tramo 7: Frente a Portal Universitario / Portería Principal', tipo: 'arterial' }
  };

  let viasCache = VIAS_DEFAULT;
  let criteriosCache = CRITERIOS_DEFAULT;

  function horaAMinutos(horaStr) {
    if (!horaStr || typeof horaStr !== 'string') return 0;
    const partes = horaStr.trim().split(':');
    const h = parseInt(partes[0], 10) || 0;
    const m = parseInt(partes[1], 10) || 0;
    return h * 60 + m;
  }

  function esHoraPico(fechaHora, rangosPico) {
    const rangos = rangosPico || criteriosCache.horas_pico || CRITERIOS_DEFAULT.horas_pico;
    if (!rangos || !Array.isArray(rangos) || rangos.length === 0) return false;

    let minutosReporte = 0;

    if (fechaHora instanceof Date) {
      minutosReporte = fechaHora.getHours() * 60 + fechaHora.getMinutes();
    } else if (typeof fechaHora === 'string') {
      if (fechaHora.includes('T')) {
        minutosReporte = horaAMinutos(fechaHora.split('T')[1]);
      } else if (fechaHora.includes(' ')) {
        minutosReporte = horaAMinutos(fechaHora.split(' ')[1]);
      } else if (fechaHora.includes(':')) {
        minutosReporte = horaAMinutos(fechaHora);
      } else {
        const d = new Date(fechaHora);
        if (!isNaN(d.getTime())) minutosReporte = d.getHours() * 60 + d.getMinutes();
      }
    }

    return rangos.some(rango => {
      const [inicio, fin] = rango.split('-');
      if (!inicio || !fin) return false;
      return minutosReporte >= horaAMinutos(inicio) && minutosReporte <= horaAMinutos(fin);
    });
  }

  function obtenerNivelPorPuntaje(puntaje, niveles) {
    const rangos = niveles || criteriosCache.niveles || CRITERIOS_DEFAULT.niveles;
    for (const [nivel, [min, max]] of Object.entries(rangos)) {
      if (puntaje >= min && puntaje <= max) return nivel;
    }
    if (puntaje >= 7) return 'Alto';
    if (puntaje >= 5) return 'Medio';
    return 'Bajo';
  }

  function calcularCriticidad(reporte, vias, criterios) {
    if (!reporte || typeof reporte !== 'object') {
      return { puntaje: 0, nivel: 'Bajo', franja: 'valle', tipoVia: 'arterial' };
    }

    const dictVias = vias || viasCache || VIAS_DEFAULT;
    const dictCriterios = criterios || criteriosCache || CRITERIOS_DEFAULT;
    const pesos = dictCriterios.pesos || CRITERIOS_DEFAULT.pesos;

    const cuadraKey = reporte.cuadra || '';
    const infoVia = dictVias[cuadraKey];
    const tipoVia = (infoVia && infoVia.tipo) ? infoVia.tipo : (reporte.tipo_via || 'arterial');

    const esPico = esHoraPico(reporte.fecha_hora, dictCriterios.horas_pico);
    const franja = esPico ? 'pico' : 'valle';

    const categoriaKey = (reporte.categoria || '').trim().toLowerCase();
    const pesoCategoria = (pesos.categoria && typeof pesos.categoria[categoriaKey] === 'number')
      ? pesos.categoria[categoriaKey]
      : 1;

    const pesoVia = (pesos.via && typeof pesos.via[tipoVia] === 'number')
      ? pesos.via[tipoVia]
      : (tipoVia === 'arterial' ? 3 : 1);

    const pesoFranja = (pesos.franja && typeof pesos.franja[franja] === 'number')
      ? pesos.franja[franja]
      : (esPico ? 3 : 1);

    const puntaje = pesoCategoria + pesoVia + pesoFranja;
    const nivel = obtenerNivelPorPuntaje(puntaje, dictCriterios.niveles);

    return { puntaje, nivel, franja, tipoVia };
  }

  async function cargarConfiguracion() {
    try {
      const [resVias, resCriterios] = await Promise.all([
        fetch('datos/vias.json').catch(() => fetch('/datos/vias.json')),
        fetch('datos/criterios.json').catch(() => fetch('/datos/criterios.json'))
      ]);
      if (resVias && resVias.ok) viasCache = await resVias.json();
      if (resCriterios && resCriterios.ok) criteriosCache = await resCriterios.json();
    } catch (err) {}
  }

  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    cargarConfiguracion();
  }

  return {
    calcularCriticidad,
    esHoraPico,
    horaAMinutos,
    obtenerNivelPorPuntaje,
    cargarConfiguracion
  };
});