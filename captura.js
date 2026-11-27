/**
 * Control de Mal Parqueo e Invasión del Espacio Público - Santa Marta
 * Archivo: captura.js (Mini-mapa interactivo, validación geográfica y filtro de fotos)
 */

(function () {
  'use strict';

  const STORAGE_KEY = 'reportes_mal_parqueo';
  const MAX_ANCHO_FOTO = 800;

  // Límites geográficos permitidos (Corredor Av. Ferrocarril - Cl. 29H / Cl. 29I - Portal Unimagdalena)
  const LIMITES_ZONA = {
    latMin: 11.2195,
    latMax: 11.2305,
    lngMin: -74.2005,
    lngMax: -74.1855
  };

  // Coordenadas centrales de cada tramo sobre la Cl. 29H / Cl. 29I
  const COORDENADAS_CUADRAS = {
    'AV-UNIMAG-01': [11.222650, -74.196550],
    'AV-UNIMAG-02': [11.223320, -74.195320],
    'AV-UNIMAG-03': [11.223980, -74.194220],
    'AV-UNIMAG-04': [11.224600, -74.193100],
    'AV-UNIMAG-05': [11.225250, -74.191950],
    'AV-UNIMAG-06': [11.225850, -74.190850],
    'AV-UNIMAG-07': [11.226450, -74.189750]
  };

  let fotoComprimidaBase64 = null;
  let miniMap = null;
  let pinMarcador = null;
  let ubicacionValida = true;

  function estaEnZonaPermitida(lat, lng) {
    return (
      lat >= LIMITES_ZONA.latMin &&
      lat <= LIMITES_ZONA.latMax &&
      lng >= LIMITES_ZONA.lngMin &&
      lng <= LIMITES_ZONA.lngMax
    );
  }

  function actualizarEstadoPin(lat, lng, origenTexto) {
    const inputLat = document.getElementById('campo-lat');
    const inputLng = document.getElementById('campo-lng');
    const badgeEstado = document.getElementById('estado-ubicacion-pin');

    if (inputLat) inputLat.value = lat.toFixed(6);
    if (inputLng) inputLng.value = lng.toFixed(6);

    if (estaEnZonaPermitida(lat, lng)) {
      ubicacionValida = true;
      if (badgeEstado) {
        badgeEstado.classList.remove('error');
        badgeEstado.textContent = `✅ ${origenTexto || 'Pin fijado en el mapa'} (Dentro de zona permitida)`;
      }
    } else {
      ubicacionValida = false;
      if (badgeEstado) {
        badgeEstado.classList.add('error');
        badgeEstado.textContent = '⛔ Ubicación fuera del corredor permitido en Santa Marta. Mueve el pin dentro de la zona.';
      }
    }
  }

  function initMiniMapa() {
    const contenedor = document.getElementById('mini-mapa-captura');
    if (!contenedor || !window.L) return;

    if (miniMap) {
      setTimeout(() => miniMap.invalidateSize(), 120);
      return;
    }

    const centroInicial = [11.224600, -74.193100];

    miniMap = L.map('mini-mapa-captura', {
      center: centroInicial,
      zoom: 16,
      minZoom: 14,
      maxZoom: 19
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(miniMap);

    // Dibujar rectángulo sutil de zona permitida
    L.rectangle(
      [[LIMITES_ZONA.latMin, LIMITES_ZONA.lngMin], [LIMITES_ZONA.latMax, LIMITES_ZONA.lngMax]],
      { color: '#3b82f6', weight: 1, fillOpacity: 0.04, dashArray: '5, 5' }
    ).addTo(miniMap);

    pinMarcador = L.marker(centroInicial, { draggable: true }).addTo(miniMap);

    // Al arrastrar el pin
    pinMarcador.on('dragend', function () {
      const pos = pinMarcador.getLatLng();
      actualizarEstadoPin(pos.lat, pos.lng, 'Pin ajustado manualmente');
    });

    // Al tocar cualquier punto del mini-mapa
    miniMap.on('click', function (e) {
      pinMarcador.setLatLng(e.latlng);
      actualizarEstadoPin(e.latlng.lat, e.latlng.lng, 'Pin fijado en el mapa');
    });

    setTimeout(() => miniMap.invalidateSize(), 150);
  }

  function moverPinMiniMapa(lat, lng, texto) {
    if (!miniMap) initMiniMapa();
    if (miniMap && pinMarcador) {
      pinMarcador.setLatLng([lat, lng]);
      miniMap.flyTo([lat, lng], 17, { duration: 0.8 });
    }
    actualizarEstadoPin(lat, lng, texto);
  }

  function initCaptura() {
    const formCaptura = document.getElementById('form-captura');
    const selectCuadra = document.getElementById('campo-cuadra');
    const inputFoto = document.getElementById('campo-foto');
    const previewFoto = document.getElementById('preview-foto');
    const cajaConfirmarFoto = document.getElementById('caja-confirmar-foto');
    const checkConfirmarFoto = document.getElementById('check-confirmar-foto');

    const btnGpsPhone = document.getElementById('btn-obtener-gps');
    const btnGpsUnimag = document.getElementById('btn-gps-unimag');

    const btnExportar = document.getElementById('btn-exportar-json');
    const btnImportar = document.getElementById('btn-importar-json');
    const inputArchivoJson = document.getElementById('input-archivo-json');
    const btnRestablecer = document.getElementById('btn-restablecer-datos');

    // 1. Al elegir un tramo, centrar automáticamente el mini-mapa y el pin ahí
    if (selectCuadra) {
      selectCuadra.addEventListener('change', function () {
        const coords = COORDENADAS_CUADRAS[this.value];
        if (coords) {
          moverPinMiniMapa(coords[0], coords[1], 'Centrado en el tramo seleccionado');
        }
      });
    }

    // 2. Botón GPS del celular con validación de zona
    if (btnGpsPhone) {
      btnGpsPhone.addEventListener('click', function () {
        if (!('geolocation' in navigator)) {
          if (window.AppMapa) window.AppMapa.mostrarToast('⚠️ GPS no soportado en este dispositivo');
          return;
        }
        if (window.AppMapa) window.AppMapa.mostrarToast('📡 Buscando ubicación GPS...');
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const lat = pos.coords.latitude;
            const lng = pos.coords.longitude;
            moverPinMiniMapa(lat, lng, 'Ubicación GPS detectada');
            if (!estaEnZonaPermitida(lat, lng) && window.AppMapa) {
              window.AppMapa.mostrarToast('⛔ Tu GPS está fuera del corredor permitido en Santa Marta');
            }
          },
          () => {
            if (window.AppMapa) window.AppMapa.mostrarToast('⚠️ No se pudo obtener GPS. Fija el punto tocando el mapa.');
          },
          { enableHighAccuracy: true, timeout: 8000 }
        );
      });
    }

    // 3. Botón Fijar Portal Unimagdalena
    if (btnGpsUnimag) {
      btnGpsUnimag.addEventListener('click', function () {
        moverPinMiniMapa(11.226450, -74.189750, 'Fijado en Portal Universitario Unimagdalena');
      });
    }

    // 4. Filtro de seguridad y compresión de foto
    if (inputFoto) {
      inputFoto.addEventListener('change', function (e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;

        // Validar tipo de archivo (bloquea GIFs/stickers)
        const tiposPermitidos = ['image/jpeg', 'image/png', 'image/webp'];
        if (!tiposPermitidos.includes(file.type)) {
          alert('Formato no permitido. Sube una fotografía real en JPG, PNG o WEBP (no GIFs ni stickers).');
          e.target.value = '';
          return;
        }

        validarYComprimirImagen(file, MAX_ANCHO_FOTO, (resultado) => {
          if (!resultado.valido) {
            alert(resultado.motivo);
            e.target.value = '';
            fotoComprimidaBase64 = null;
            if (previewFoto) previewFoto.style.display = 'none';
            if (cajaConfirmarFoto) cajaConfirmarFoto.style.display = 'none';
            return;
          }

          fotoComprimidaBase64 = resultado.dataUrl;
          if (previewFoto) {
            previewFoto.src = resultado.dataUrl;
            previewFoto.style.display = 'block';
          }
          if (cajaConfirmarFoto && checkConfirmarFoto) {
            checkConfirmarFoto.checked = false;
            cajaConfirmarFoto.style.display = 'flex';
          }
          if (window.AppMapa) {
            window.AppMapa.mostrarToast('📷 Foto verificada y comprimida');
          }
        });
      });
    }

    // 5. Envío del formulario
    if (formCaptura) {
      formCaptura.addEventListener('submit', function (e) {
        e.preventDefault();
        guardarReporteEnLocal();
      });
    }

    if (btnExportar) btnExportar.addEventListener('click', exportarReportesJSON);
    if (btnImportar && inputArchivoJson) {
      btnImportar.addEventListener('click', () => inputArchivoJson.click());
      inputArchivoJson.addEventListener('change', importarReportesJSON);
    }
    if (btnRestablecer) btnRestablecer.addEventListener('click', restablecerCensoInicial);
  }

  /**
   * Valida dimensiones mínimas (400x400), filtro local anti-NSFW y comprime a 800px
   */
  function validarYComprimirImagen(file, maxAncho, callback) {
    const reader = new FileReader();
    reader.onload = function (event) {
      const img = new Image();
      img.onload = function () {
        // Exigir tamaño mínimo de foto real (bloquea miniaturas/memes pequeños sin exigir 4K)
        if (img.width < 400 || img.height < 400) {
          callback({
            valido: false,
            motivo: 'La imagen es demasiado pequeña (mínimo 400x400 px). Sube una fotografía real de la vía.'
          });
          return;
        }

        // Chequeo local de proporción de tonos piel en muestra reducida 64x64
        const testCanvas = document.createElement('canvas');
        testCanvas.width = 64;
        testCanvas.height = 64;
        const testCtx = testCanvas.getContext('2d', { willReadFrequently: true });
        testCtx.drawImage(img, 0, 0, 64, 64);
        const pixels = testCtx.getImageData(0, 0, 64, 64).data;

        let pielCount = 0;
        const totalPixeles = 64 * 64;
        for (let i = 0; i < pixels.length; i += 4) {
          const r = pixels[i];
          const g = pixels[i + 1];
          const b = pixels[i + 2];
          if (
            r > 95 && g > 40 && b > 20 &&
            (Math.max(r, g, b) - Math.min(r, g, b) > 15) &&
            Math.abs(r - g) > 15 && r > g && r > b
          ) {
            pielCount++;
          }
        }

        if (pielCount / totalPixeles > 0.45) {
          callback({
            valido: false,
            motivo: 'Imagen rechazada por el filtro de seguridad: parece contener un primer plano de piel/rostro y no una vía pública.'
          });
          return;
        }

        // Compresión a máximo 800px de ancho
        let ancho = img.width;
        let alto = img.height;
        if (ancho > maxAncho) {
          alto = Math.round((alto * maxAncho) / ancho);
          ancho = maxAncho;
        }

        const canvas = document.createElement('canvas');
        canvas.width = ancho;
        canvas.height = alto;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, ancho, alto);

        callback({
          valido: true,
          dataUrl: canvas.toDataURL('image/jpeg', 0.75)
        });
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  }

  function guardarReporteEnLocal() {
    const selectCuadra = document.getElementById('campo-cuadra');
    const inputLat = document.getElementById('campo-lat');
    const inputLng = document.getElementById('campo-lng');
    const selectCategoria = document.getElementById('campo-categoria');
    const selectActor = document.getElementById('campo-actor');
    const previewFoto = document.getElementById('preview-foto');
    const cajaConfirmarFoto = document.getElementById('caja-confirmar-foto');
    const checkConfirmarFoto = document.getElementById('check-confirmar-foto');

    if (!selectCuadra || !inputLat || !inputLng || !selectCategoria || !selectActor) return;

    const cuadra = selectCuadra.value.trim();
    const lat = parseFloat(inputLat.value);
    const lng = parseFloat(inputLng.value);
    const categoria = selectCategoria.value.trim();
    const actor = selectActor.value.trim();

    if (!cuadra || isNaN(lat) || isNaN(lng) || !categoria || !actor) {
      alert('Por favor complete todos los campos obligatorios del reporte.');
      return;
    }

    if (!ubicacionValida || !estaEnZonaPermitida(lat, lng)) {
      alert('No se puede guardar: la ubicación marcada está fuera de la zona permitida en Santa Marta.');
      return;
    }

    if (fotoComprimidaBase64 && checkConfirmarFoto && !checkConfirmarFoto.checked) {
      alert('Por favor marca la casilla confirmando que la foto muestra una obstrucción real en la vía.');
      return;
    }

    const fechaHora = new Date().toISOString();
    const id = `REP-${Date.now().toString(36).toUpperCase()}`;

    const nuevoReporte = {
      id,
      origen: 'reporte_ciudadano',
      fecha_hora: fechaHora,
      lat,
      lng,
      cuadra,
      categoria,
      actor,
      foto: fotoComprimidaBase64 || null
    };

    let criticidad = { puntaje: 5, nivel: 'Medio', franja: 'valle' };
    if (typeof window.calcularCriticidad === 'function') {
      const calculo = window.calcularCriticidad(nuevoReporte);
      criticidad = { puntaje: calculo.puntaje, nivel: calculo.nivel };
      nuevoReporte.franja = calculo.franja;
    }
    nuevoReporte.criticidad = criticidad;

    let reportesLocales = [];
    try {
      const guardados = localStorage.getItem(STORAGE_KEY);
      if (guardados) reportesLocales = JSON.parse(guardados);
    } catch (err) {
      console.warn('Error leyendo localStorage:', err);
    }

    reportesLocales.push(nuevoReporte);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reportesLocales));
    } catch (e) {
      if (nuevoReporte.foto) {
        nuevoReporte.foto = null;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(reportesLocales));
      }
    }

    if (window.AppMapa && typeof window.AppMapa.agregarReporte === 'function') {
      window.AppMapa.agregarReporte(nuevoReporte);
    }
    if (window.AppFiltros && typeof window.AppFiltros.aplicarFiltros === 'function') {
      window.AppFiltros.aplicarFiltros();
    }

    if (window.AppMapa && window.AppMapa.mostrarToast) {
      window.AppMapa.mostrarToast(`✅ Infracción registrada: ${criticidad.puntaje} pts (${criticidad.nivel})`);
    }

    selectCategoria.selectedIndex = 0;
    selectActor.selectedIndex = 0;
    fotoComprimidaBase64 = null;
    if (previewFoto) {
      previewFoto.src = '';
      previewFoto.style.display = 'none';
    }
    if (cajaConfirmarFoto) cajaConfirmarFoto.style.display = 'none';

    setTimeout(() => {
      if (window.AppMapa && window.AppMapa.cambiarVista) {
        window.AppMapa.cambiarVista('tablero');
      }
    }, 400);
  }

  function exportarReportesJSON() {
    let reportesParaExportar = [];
    if (window.AppMapa && typeof window.AppMapa.getReportesMaster === 'function') {
      reportesParaExportar = window.AppMapa.getReportesMaster();
    } else {
      const guardados = localStorage.getItem(STORAGE_KEY);
      if (guardados) reportesParaExportar = JSON.parse(guardados);
    }

    if (reportesParaExportar.length === 0) {
      if (window.AppMapa) window.AppMapa.mostrarToast('⚠️ No hay reportes para exportar.');
      return;
    }

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(reportesParaExportar, null, 2));
    const downloadAnchor = document.createElement('a');
    const fechaHoy = new Date().toISOString().slice(0, 10);
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `reportes_santamarta_29g_${fechaHoy}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    if (window.AppMapa) {
      window.AppMapa.mostrarToast(`📥 ${reportesParaExportar.length} reportes exportados en JSON`);
    }
  }

  function importarReportesJSON(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function (event) {
      try {
        const reportesImportados = JSON.parse(event.target.result);
        if (!Array.isArray(reportesImportados)) {
          alert('El archivo no contiene un arreglo JSON válido.');
          return;
        }

        let locales = [];
        try {
          const guardados = localStorage.getItem(STORAGE_KEY);
          if (guardados) locales = JSON.parse(guardados);
        } catch {
          locales = [];
        }

        const mapa = new Map();
        locales.forEach(r => mapa.set(r.id, r));

        let nuevosContador = 0;
        reportesImportados.forEach(r => {
          if (r.id && !mapa.has(r.id)) {
            mapa.set(r.id, r);
            nuevosContador++;
          }
        });

        localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(mapa.values())));

        if (window.AppMapa) window.AppMapa.cargarDatos();
        if (window.AppFiltros) window.AppFiltros.aplicarFiltros();
        if (window.AppMapa) window.AppMapa.mostrarToast(`📤 ${nuevosContador} reportes nuevos importados`);
      } catch (err) {
        alert('Error al leer el archivo JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  function restablecerCensoInicial() {
    if (confirm('¿Desea restablecer los datos al censo inicial? Se eliminarán los reportes creados en este navegador.')) {
      localStorage.removeItem(STORAGE_KEY);
      if (window.AppMapa) window.AppMapa.cargarDatos();
      if (window.AppFiltros) window.AppFiltros.limpiarFiltros();
      if (window.AppMapa) window.AppMapa.mostrarToast('🔄 Censo inicial restaurado');
    }
  }

  document.addEventListener('DOMContentLoaded', initCaptura);

  window.AppCaptura = {
    init: initCaptura,
    refrescarMiniMapa: initMiniMapa,
    guardarReporte: guardarReporteEnLocal,
    exportarJSON: exportarReportesJSON
  };
})();