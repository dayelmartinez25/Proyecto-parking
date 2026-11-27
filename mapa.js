/**
 * Control de Mal Parqueo e Invasión del Espacio Público - Santa Marta
 * Archivo: mapa.js (Mapa principal, capa de calor y marcadores)
 */

(function () {
  'use strict';

  try {
    const origGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, attribs) {
      if (type === '2d') {
        attribs = Object.assign({ willReadFrequently: true }, attribs);
      }
      return origGetContext.call(this, type, attribs);
    };
  } catch (e) {}

  const CORREDOR_CENTRO = [11.2246, -74.1931];
  const PORTAL_COORDS = [11.22645, -74.18975];
  const DEFAULT_ZOOM = 16;
  const STORAGE_KEY = 'reportes_mal_parqueo';

  const NOMBRES_CUADRAS = {
    'AV-UNIMAG-01': 'Tramo 1: Cruce Av. del Ferrocarril - Cra 21A',
    'AV-UNIMAG-02': 'Tramo 2: Sector Cra 21A - Cra 21B',
    'AV-UNIMAG-03': 'Tramo 3: Sector Cra 21B - Cra 21C',
    'AV-UNIMAG-04': 'Tramo 4: Tramo Medio Comercial (Cl. 29H / Cl. 29I)',
    'AV-UNIMAG-05': 'Tramo 5: Sector Cra 21E',
    'AV-UNIMAG-06': 'Tramo 6: Acercamiento Carrera 22 / Portal',
    'AV-UNIMAG-07': 'Tramo 7: Frente a Portal Universitario'
  };

  const NOMBRES_CATEGORIAS = {
    'bloqueo_carril': 'Bloqueo de carril',
    'doble_fila': 'Estacionamiento en doble fila',
    'invasion_anden': 'Invasión de andén peatonal',
    'obstaculizacion_paradero': 'Obstaculización de paradero',
    'parqueo_zona_prohibida': 'Parqueo en zona prohibida'
  };

  let map = null;
  let heatLayer = null;
  let markersLayer = null;
  let unimagMarker = null;
  let listaReportes = [];
  let listaReportesMaster = [];
  let heatLayerEstabaActivo = true;

  function initMapa() {
    const mapaContainer = document.getElementById('mapa');
    if (!mapaContainer) return;

    map = L.map('mapa', {
      center: CORREDOR_CENTRO,
      zoom: DEFAULT_ZOOM,
      minZoom: 14,
      maxZoom: 19,
      zoomControl: true
    });
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap · Santa Marta'
}).addTo(map);

    markersLayer = L.layerGroup().addTo(map);

    const iconoUnimag = L.divIcon({
      className: 'custom-pin-wrapper',
      html: '<div class="custom-pin pin-unimag" style="width: 32px; height: 32px; font-size: 16px;">🏛️</div>',
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });

    unimagMarker = L.marker(PORTAL_COORDS, { icon: iconoUnimag })
      .bindPopup(`
        <div class="popup-reporte">
          <div class="popup-header" style="background: #1d4ed8;">
            <h4>Portal Universitario Unimagdalena</h4>
          </div>
          <div class="popup-body">
            <p><strong>Extremo Oriental del Corredor:</strong> Cl. 29H / Cl. 29I con Carrera 22 · Santa Marta.</p>
          </div>
        </div>
      `)
      .addTo(map);

    configurarControlesMapa();
    cargarDatos();
  }

  async function cargarDatos() {
    let reportesCenso = [];
    try {
      const res = await fetch('datos/reportes.json');
      if (res.ok) {
        reportesCenso = await res.json();
      } else {
        const resAlt = await fetch('/datos/reportes.json');
        if (resAlt.ok) reportesCenso = await resAlt.json();
      }
    } catch (err) {
      console.warn('Cargando reportes desde respaldo local:', err);
    }

    let reportesLocales = [];
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) reportesLocales = JSON.parse(stored);
    } catch (e) {}

    const mapaId = new Map();
    reportesCenso.forEach(r => mapaId.set(r.id, r));
    reportesLocales.forEach(r => mapaId.set(r.id, r));

    listaReportes = Array.from(mapaId.values());
    listaReportesMaster = [...listaReportes];

    renderizarCapas(listaReportes);
    actualizarKPIs(listaReportes);

    if (window.AppResumen && typeof window.AppResumen.actualizarResumen === 'function') {
      window.AppResumen.actualizarResumen(listaReportes);
    }
  }

  function agregarReporte(nuevoReporte) {
    if (!nuevoReporte) return;
    const mapaId = new Map();
    listaReportesMaster.forEach(r => mapaId.set(r.id, r));
    mapaId.set(nuevoReporte.id, nuevoReporte);
    listaReportesMaster = Array.from(mapaId.values());
    listaReportes = [...listaReportesMaster];

    if (window.AppFiltros && typeof window.AppFiltros.aplicarFiltros === 'function') {
      window.AppFiltros.aplicarFiltros();
    } else {
      renderizarCapas(listaReportes);
      actualizarKPIs(listaReportes);
      if (window.AppResumen) window.AppResumen.actualizarResumen(listaReportes);
    }
  }

  function renderizarCapas(reportes) {
    if (!map) return;

    if (heatLayer) {
      map.removeLayer(heatLayer);
      heatLayer = null;
    }

    if (window.L && L.heatLayer && Array.isArray(reportes) && reportes.length > 0) {
      const heatPoints = reportes
        .filter(r => typeof r.lat === 'number' && typeof r.lng === 'number')
        .map(r => {
          const puntaje = (r.criticidad && typeof r.criticidad.puntaje === 'number') ? r.criticidad.puntaje : 5;
          const intensidad = Math.min(1.0, Math.max(0.35, puntaje / 9));
          return [r.lat, r.lng, intensidad];
        });

      heatLayer = L.heatLayer(heatPoints, {
        radius: 26,
        blur: 16,
        maxZoom: 18,
        gradient: {
          0.2: '#16a34a',
          0.5: '#f59e0b',
          0.75: '#ea580c',
          1.0: '#dc2626'
        }
      });

      const origRedraw = heatLayer._redraw;
      if (origRedraw) {
        heatLayer._redraw = function () {
          if (!map) return;
          const mapEl = document.getElementById('mapa');
          if (!mapEl || mapEl.offsetWidth <= 0 || mapEl.offsetHeight <= 0) return;
          try {
            origRedraw.call(this);
          } catch (err) {}
        };
      }

      const toggleHeat = document.getElementById('toggle-heatmap');
      if (!toggleHeat || toggleHeat.checked) {
        heatLayer.addTo(map);
      }
    }

    if (markersLayer) markersLayer.clearLayers();

    reportes.forEach(reporte => {
      if (typeof reporte.lat !== 'number' || typeof reporte.lng !== 'number') return;

      const nivel = (reporte.criticidad && reporte.criticidad.nivel) ? reporte.criticidad.nivel.toLowerCase() : 'medio';
      const puntaje = (reporte.criticidad && reporte.criticidad.puntaje) ? reporte.criticidad.puntaje : '--';

      const pinClass = (nivel === 'alto') ? 'pin-alto' : (nivel === 'bajo' ? 'pin-bajo' : 'pin-medio');
      const pinIcon = L.divIcon({
        className: 'custom-pin-wrapper',
        html: `<div class="custom-pin ${pinClass}">${puntaje}</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
        popupAnchor: [0, -10]
      });

      const nombreCuadra = NOMBRES_CUADRAS[reporte.cuadra] || reporte.cuadra || 'Corredor Cl. 29H / Cl. 29I';
      const nombreCat = NOMBRES_CATEGORIAS[reporte.categoria] || reporte.categoria || 'Infracción';
      const fechaFmt = formatearFecha(reporte.fecha_hora);

      const marker = L.marker([reporte.lat, reporte.lng], { icon: pinIcon });

      const fotoHtml = reporte.foto
        ? `<div style="margin-top:0.5rem;"><img src="${reporte.foto}" alt="Evidencia" style="width:100%; border-radius:4px; max-height:140px; object-fit:cover;" /></div>`
        : '';

      const popupHtml = `
        <div class="popup-reporte">
          <div class="popup-header ${nivel}">
            <h4>${nombreCat}</h4>
            <span style="font-size:0.75rem; font-weight:700;">${puntaje} pts</span>
          </div>
          <div class="popup-body">
            <div class="popup-fila">
              <span class="popup-label">Tramo:</span>
              <span class="popup-val">${nombreCuadra}</span>
            </div>
            <div class="popup-fila">
              <span class="popup-label">Actor:</span>
              <span class="popup-val">${reporte.actor || 'No especificado'}</span>
            </div>
            <div class="popup-fila">
              <span class="popup-label">Nivel:</span>
              <span class="popup-val" style="text-transform:capitalize;">${reporte.criticidad?.nivel || 'Medio'}</span>
            </div>
            <div class="popup-fila">
              <span class="popup-label">Hora:</span>
              <span class="popup-val">${fechaFmt}</span>
            </div>
            ${fotoHtml}
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml, { maxWidth: 300 });
      markersLayer.addLayer(marker);
    });

    const toggleMarc = document.getElementById('toggle-marcadores');
    if (toggleMarc && !toggleMarc.checked && map.hasLayer(markersLayer)) {
      map.removeLayer(markersLayer);
    }
  }

  function configurarControlesMapa() {
    const toggleHeat = document.getElementById('toggle-heatmap');
    if (toggleHeat) {
      toggleHeat.addEventListener('change', function () {
        if (!map || !heatLayer) return;
        if (this.checked) {
          map.addLayer(heatLayer);
          heatLayerEstabaActivo = true;
        } else {
          map.removeLayer(heatLayer);
          heatLayerEstabaActivo = false;
        }
      });
    }

    const toggleMarc = document.getElementById('toggle-marcadores');
    if (toggleMarc) {
      toggleMarc.addEventListener('change', function () {
        if (!map || !markersLayer) return;
        if (this.checked) map.addLayer(markersLayer);
        else map.removeLayer(markersLayer);
      });
    }

    const btnCentrar = document.getElementById('btn-centrar-unimag');
    if (btnCentrar) {
      btnCentrar.addEventListener('click', centrarUnimagdalena);
    }

    const btnTablero = document.getElementById('btn-vista-tablero');
    const btnCaptura = document.getElementById('btn-vista-captura');
    if (btnTablero) btnTablero.addEventListener('click', () => cambiarVista('tablero'));
    if (btnCaptura) btnCaptura.addEventListener('click', () => cambiarVista('captura'));
  }

  function cambiarVista(nombreVista) {
    const vistaTablero = document.getElementById('vista-tablero');
    const vistaCaptura = document.getElementById('vista-captura');
    const btnTablero = document.getElementById('btn-vista-tablero');
    const btnCaptura = document.getElementById('btn-vista-captura');

    if (nombreVista === 'tablero') {
      if (vistaTablero) vistaTablero.classList.add('activa');
      if (vistaCaptura) vistaCaptura.classList.remove('activa');
      if (btnTablero) {
        btnTablero.classList.add('activo');
        btnTablero.setAttribute('aria-selected', 'true');
      }
      if (btnCaptura) {
        btnCaptura.classList.remove('activo');
        btnCaptura.setAttribute('aria-selected', 'false');
      }

      if (map) {
        setTimeout(() => {
          map.invalidateSize();
          const toggleHeat = document.getElementById('toggle-heatmap');
          if (heatLayerEstabaActivo && (!toggleHeat || toggleHeat.checked) && heatLayer && !map.hasLayer(heatLayer)) {
            map.addLayer(heatLayer);
          }
        }, 120);
      }
    } else if (nombreVista === 'captura') {
      if (map && heatLayer && map.hasLayer(heatLayer)) {
        map.removeLayer(heatLayer);
      }

      if (vistaCaptura) vistaCaptura.classList.add('activa');
      if (vistaTablero) vistaTablero.classList.remove('activa');
      if (btnCaptura) {
        btnCaptura.classList.add('activo');
        btnCaptura.setAttribute('aria-selected', 'true');
      }
      if (btnTablero) {
        btnTablero.classList.remove('activo');
        btnTablero.setAttribute('aria-selected', 'false');
      }

      // Inicializar o refrescar el mini-mapa del formulario de captura
      if (window.AppCaptura && typeof window.AppCaptura.refrescarMiniMapa === 'function') {
        window.AppCaptura.refrescarMiniMapa();
      }
    }
  }

  function centrarUnimagdalena() {
    if (!map) return;
    map.flyTo(CORREDOR_CENTRO, DEFAULT_ZOOM, { duration: 1.0 });
  }

  function actualizarKPIs(reportes) {
    const totalEl = document.getElementById('kpi-total-reportes');
    const promEl = document.getElementById('kpi-promedio-criticidad');
    const cuadraEl = document.getElementById('kpi-cuadra-critica');
    const actorEl = document.getElementById('kpi-actor-frecuente');

    if (!Array.isArray(reportes) || reportes.length === 0) {
      if (totalEl) totalEl.textContent = '0';
      if (promEl) promEl.textContent = '0.0';
      if (cuadraEl) cuadraEl.textContent = 'Sin datos';
      if (actorEl) actorEl.textContent = 'Sin datos';
      return;
    }

    if (totalEl) totalEl.textContent = reportes.length.toString();

    const sumaPuntajes = reportes.reduce((acc, r) => acc + (r.criticidad?.puntaje || 0), 0);
    const prom = (sumaPuntajes / reportes.length).toFixed(1);
    if (promEl) promEl.textContent = `${prom} / 9`;

    const cuadraCounts = {};
    const actorCounts = {};

    reportes.forEach(r => {
      const c = r.cuadra || 'Desconocida';
      cuadraCounts[c] = (cuadraCounts[c] || 0) + 1;
      const a = r.actor || 'Otro';
      actorCounts[a] = (actorCounts[a] || 0) + 1;
    });

    let topCuadra = 'Tramo 7: Portal Universitario';
    let maxCuadra = 0;
    for (const [k, v] of Object.entries(cuadraCounts)) {
      if (v > maxCuadra) {
        maxCuadra = v;
        topCuadra = NOMBRES_CUADRAS[k] || k;
      }
    }
    if (cuadraEl) {
      cuadraEl.textContent = topCuadra.split('(')[0].trim();
      cuadraEl.title = topCuadra;
    }

    let topActor = 'Mototaxi';
    let maxActor = 0;
    for (const [k, v] of Object.entries(actorCounts)) {
      if (v > maxActor) {
        maxActor = v;
        topActor = k;
      }
    }
    if (actorEl) {
      actorEl.textContent = topActor;
      actorEl.title = `${topActor} (${maxActor} incidentes)`;
    }
  }

  function formatearFecha(isoString) {
    if (!isoString) return 'Fecha no reg.';
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return isoString;
      return d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }) + ' (' + d.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit' }) + ')';
    } catch {
      return isoString;
    }
  }

  function mostrarToast(mensaje, duracion = 3200) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = mensaje;
    toast.classList.add('visible');
    setTimeout(() => {
      toast.classList.remove('visible');
    }, duracion);
  }

  document.addEventListener('DOMContentLoaded', initMapa);

  window.AppMapa = {
    init: initMapa,
    cargarDatos: cargarDatos,
    renderizarCapas: renderizarCapas,
    actualizarKPIs: actualizarKPIs,
    centrarUnimagdalena: centrarUnimagdalena,
    cambiarVista: cambiarVista,
    mostrarToast: mostrarToast,
    getMapa: () => map,
    getReportes: () => listaReportes,
    getReportesMaster: () => (listaReportesMaster.length > 0 ? listaReportesMaster : listaReportes),
    agregarReporte: agregarReporte,
    setReportes: (nuevos) => {
      listaReportes = nuevos;
      renderizarCapas(nuevos);
      actualizarKPIs(nuevos);
      if (window.AppResumen) window.AppResumen.actualizarResumen(nuevos);
    }
  };
})();