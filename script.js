
// ==========================================
// CONTROL DE MAL PARQUEO
// Sistema de registro y cálculo de criticidad
// ==========================================

// Recuperar reportes guardados en el navegador
let reportes = JSON.parse(
    localStorage.getItem("reportesMalParqueo")
) || [];

let mapa = null;
let capaCalor = null;
let marcadores = null;


// ==========================================
// NAVEGACIÓN ENTRE SECCIONES
// ==========================================

function mostrarSeccion(nombre) {
    document.querySelectorAll(".seccion").forEach(seccion => {
        seccion.classList.remove("activa");
    });

    document.getElementById(nombre).classList.add("activa");

    if (nombre === "mapa") {
        inicializarMapa();

        setTimeout(() => {
            if (mapa) {
                mapa.invalidateSize();
                actualizarMapa();
            }
        }, 100);
    }
}


// ==========================================
// CÁLCULO DE CRITICIDAD
// ==========================================

function calcularCriticidad(categoria, tipoVia, franja) {

    const valoresCategoria = {
        doble_fila: 3,
        bloqueo: 3,
        anden: 2
    };

    const valoresVia = {
        arterial: 3,
        secundaria: 1
    };

    const valoresFranja = {
        pico: 3,
        valle: 1
    };

    const puntaje =
        valoresCategoria[categoria] +
        valoresVia[tipoVia] +
        valoresFranja[franja];

    let nivel;

    if (puntaje <= 4) {
        nivel = "Bajo";
    } else if (puntaje <= 6) {
        nivel = "Medio";
    } else {
        nivel = "Alto";
    }

    return {
        puntaje: puntaje,
        nivel: nivel
    };
}


// ==========================================
// GUARDAR REPORTES
// ==========================================

function guardarEnNavegador() {
    localStorage.setItem(
        "reportesMalParqueo",
        JSON.stringify(reportes)
    );
}


// ==========================================
// ACTUALIZAR ESTADÍSTICAS
// ==========================================

function actualizarEstadisticas() {

    document.getElementById("totalReportes").textContent =
        reportes.length;

    const altos = reportes.filter(
        reporte => reporte.nivel === "Alto"
    ).length;

    document.getElementById("criticidadAlta").textContent =
        altos;

    const cuadras = new Set(
        reportes.map(reporte => reporte.cuadra)
    );

    // Se muestran las 6 cuadras del estudio
    document.getElementById("totalCuadras").textContent = 6;
}


// ==========================================
// MOSTRAR REPORTES
// ==========================================

function mostrarReportes() {

    const contenedor = document.getElementById("listaReportes");

    if (reportes.length === 0) {
        contenedor.innerHTML = "<p>No hay incidentes registrados.</p>";
        return;
    }

    contenedor.innerHTML = "";

    reportes.forEach(reporte => {

        const tarjeta = document.createElement("article");

        tarjeta.style.padding = "12px";
        tarjeta.style.marginBottom = "12px";
        tarjeta.style.border = "1px solid #ccd5df";
        tarjeta.style.borderRadius = "8px";

        const titulo = document.createElement("h3");
        titulo.textContent = reporte.id;

        const detalle = document.createElement("p");
        detalle.textContent =
            `Cuadra: ${reporte.cuadra} | ` +
            `Categoría: ${reporte.categoria} | ` +
            `Actor: ${reporte.actor}`;

        const resultado = document.createElement("p");
        resultado.textContent =
            `Criticidad: ${reporte.puntaje}/9 - ${reporte.nivel}`;

        const observaciones = document.createElement("p");
        observaciones.textContent =
            `Observaciones: ${reporte.observaciones || "Sin observaciones"}`;

        tarjeta.append(titulo, detalle, resultado, observaciones);
        contenedor.appendChild(tarjeta);
    });
}


// ==========================================
// MAPA DE OPENSTREETMAP
// ==========================================

function inicializarMapa() {

    if (mapa) return;

    mapa = L.map("mapaIncidentes").setView(
        [11.2325, -74.1855],
        16
    );

    L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
            attribution: "&copy; OpenStreetMap"
        }
    ).addTo(mapa);

    capaCalor = L.heatLayer([], {
        radius: 25,
        blur: 20,
        maxZoom: 17
    }).addTo(mapa);

    marcadores = L.layerGroup().addTo(mapa);

    actualizarMapa();
}


// ==========================================
// ACTUALIZAR MAPA
// ==========================================

function actualizarMapa() {

    if (!mapa || !capaCalor || !marcadores) return;

    // Todavía no se dibujan puntos:
    // faltan las coordenadas reales de los registros.
    capaCalor.setLatLngs([]);
    marcadores.clearLayers();
}


// ==========================================
// REGISTRAR NUEVO INCIDENTE
// ==========================================

document.getElementById("formularioIncidente")
    .addEventListener("submit", function(event) {

        event.preventDefault();

        const categoria =
            document.getElementById("categoria").value;

        const tipoVia =
            document.getElementById("tipoVia").value;

        const franja =
            document.getElementById("franja").value;

        const resultado = calcularCriticidad(
            categoria,
            tipoVia,
            franja
        );

        const reporte = {

            id: "INC-" + Date.now(),

            cuadra: document.getElementById("cuadra").value,

            categoria: categoria,

            actor: document.getElementById("actor").value,

            tipoVia: tipoVia,

            franja: franja,

            observaciones:
                document.getElementById("observaciones").value,

            puntaje: resultado.puntaje,

            nivel: resultado.nivel,

            fechaRegistro: new Date().toISOString()
        };

        reportes.push(reporte);

        guardarEnNavegador();

        actualizarEstadisticas();

        mostrarReportes();

        alert(
            "Incidente registrado correctamente.\n" +
            "Puntaje: " + reporte.puntaje + "/9\n" +
            "Criticidad: " + reporte.nivel
        );

        this.reset();
    });


// ==========================================
// INICIALIZACIÓN
// ==========================================

actualizarEstadisticas();
mostrarReportes();
