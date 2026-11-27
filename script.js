
// ==========================================
// CONTROL DE MAL PARQUEO
// Sistema de registro, criticidad y filtros
// ==========================================

// Recuperar reportes guardados
let reportes = JSON.parse(
    localStorage.getItem("reportesMalParqueo")
) || [];

let mapa = null;
let capaCalor = null;
let marcadores = null;


// ==========================================
// NOMBRES PARA MOSTRAR EN PANTALLA
// ==========================================

const nombresCategoria = {
    doble_fila: "Estacionamiento prohibido o doble fila",
    bloqueo: "Bloqueo de rampa, cebra o paradero",
    anden: "Invasión del andén"
};

const nombresFranja = {
    pico: "Hora pico",
    valle: "Hora valle"
};

const nombresVia = {
    arterial: "Vía arterial",
    secundaria: "Vía secundaria"
};


// ==========================================
// NAVEGACIÓN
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

    if (nombre === "reportes") {
        mostrarReportes();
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
// GUARDAR EN EL NAVEGADOR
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

    document.getElementById("totalCuadras").textContent = 6;
}


// ==========================================
// CREAR FILTROS
// ==========================================

function crearFiltros() {

    const contenedor = document.getElementById("listaReportes");

    // Evitar crear los filtros varias veces
    if (document.getElementById("filtroCuadra")) return;

    const panel = document.createElement("div");

    panel.id = "panelFiltros";
    panel.style.display = "grid";
    panel.style.gridTemplateColumns =
        "repeat(auto-fit, minmax(180px, 1fr))";
    panel.style.gap = "12px";
    panel.style.marginBottom = "20px";

    const filtros = [
        {
            id: "filtroCuadra",
            etiqueta: "Filtrar por cuadra",
            opciones: [
                ["", "Todas las cuadras"],
                ["C1", "C1"],
                ["C2", "C2"],
                ["C3", "C3"],
                ["C4", "C4"],
                ["C5", "C5"],
                ["C6", "C6"]
            ]
        },
        {
            id: "filtroCategoria",
            etiqueta: "Filtrar por categoría",
            opciones: [
                ["", "Todas las categorías"],
                ["doble_fila", "Estacionamiento prohibido o doble fila"],
                ["bloqueo", "Bloqueo de rampa, cebra o paradero"],
                ["anden", "Invasión del andén"]
            ]
        },
        {
            id: "filtroActor",
            etiqueta: "Filtrar por actor",
            opciones: [
                ["", "Todos los actores"],
                ["Vehículo particular", "Vehículo particular"],
                ["Motocicleta", "Motocicleta"],
                ["Vehículo de carga descargando", "Vehículo de carga descargando"],
                ["Mobiliario comercial", "Mobiliario comercial"]
            ]
        },
        {
            id: "filtroFranja",
            etiqueta: "Filtrar por horario",
            opciones: [
                ["", "Todas las franjas"],
                ["pico", "Hora pico"],
                ["valle", "Hora valle"]
            ]
        }
    ];

    filtros.forEach(filtro => {

        const grupo = document.createElement("div");

        const etiqueta = document.createElement("label");
        etiqueta.textContent = filtro.etiqueta;
        etiqueta.htmlFor = filtro.id;
        etiqueta.style.display = "block";
        etiqueta.style.marginBottom = "5px";

        const select = document.createElement("select");
        select.id = filtro.id;
        select.style.width = "100%";
        select.style.padding = "10px";
        select.style.borderRadius = "6px";

        filtro.opciones.forEach(opcion => {

            const elemento = document.createElement("option");

            elemento.value = opcion[0];
            elemento.textContent = opcion[1];

            select.appendChild(elemento);
        });

        select.addEventListener("change", aplicarFiltros);

        grupo.append(etiqueta, select);
        panel.appendChild(grupo);
    });

    const botonLimpiar = document.createElement("button");

    botonLimpiar.textContent = "Limpiar filtros";
    botonLimpiar.type = "button";

    botonLimpiar.addEventListener("click", () => {

        filtros.forEach(filtro => {
            document.getElementById(filtro.id).value = "";
        });

        aplicarFiltros();
    });

    panel.appendChild(botonLimpiar);

    contenedor.parentNode.insertBefore(panel, contenedor);
}


// ==========================================
// APLICAR FILTROS
// ==========================================

function aplicarFiltros() {

    const cuadra = document.getElementById("filtroCuadra").value;
    const categoria = document.getElementById("filtroCategoria").value;
    const actor = document.getElementById("filtroActor").value;
    const franja = document.getElementById("filtroFranja").value;

    const filtrados = reportes.filter(reporte => {

        return (
            (!cuadra || reporte.cuadra === cuadra) &&
            (!categoria || reporte.categoria === categoria) &&
            (!actor || reporte.actor === actor) &&
            (!franja || reporte.franja === franja)
        );
    });

    dibujarReportes(filtrados);
}


 // ==========================================
 // RANKING DE LAS CINCO CUADRAS
 // ==========================================

function crearRankingCuadras() {

    if (document.getElementById("rankingCuadras")) return;

    const ranking = document.createElement("div");

    ranking.id = "rankingCuadras";
    ranking.style.marginBottom = "25px";

    const panelFiltros = document.getElementById("panelFiltros");

    panelFiltros.parentNode.insertBefore(
        ranking,
        panelFiltros
    );
}


function actualizarRankingCuadras() {

    const contenedor = document.getElementById("rankingCuadras");

    if (!contenedor) return;

    contenedor.innerHTML = "";

    const titulo = document.createElement("h3");
    titulo.textContent = "Top 5 cuadras con mayor criticidad";

    const descripcion = document.createElement("p");
    descripcion.textContent =
        "Ranking calculado con la suma de los puntajes de todos los incidentes registrados.";

    contenedor.append(titulo, descripcion);

    if (reportes.length === 0) {

        const mensaje = document.createElement("p");
        mensaje.textContent =
            "Todavía no hay incidentes para calcular el ranking.";

        contenedor.appendChild(mensaje);
        return;
    }

    const resumenCuadras = {};

    reportes.forEach(reporte => {

        const cuadra = reporte.cuadra;

        if (!resumenCuadras[cuadra]) {

            resumenCuadras[cuadra] = {
                cantidad: 0,
                puntajeTotal: 0,
                niveles: {
                    Bajo: 0,
                    Medio: 0,
                    Alto: 0
                }
            };
        }

        resumenCuadras[cuadra].cantidad++;

        resumenCuadras[cuadra].puntajeTotal +=
            Number(reporte.puntaje) || 0;

        if (resumenCuadras[cuadra].niveles[reporte.nivel] !== undefined) {
            resumenCuadras[cuadra].niveles[reporte.nivel]++;
        }
    });

    const rankingOrdenado = Object.entries(resumenCuadras)
        .map(([cuadra, datos]) => {

            const nivelPredominante = Object.entries(datos.niveles)
                .sort((a, b) => b[1] - a[1])[0][0];

            return {
                cuadra: cuadra,
                cantidad: datos.cantidad,
                puntajeTotal: datos.puntajeTotal,
                nivel: nivelPredominante
            };
        })
        .sort((a, b) =>
            b.puntajeTotal - a.puntajeTotal ||
            b.cantidad - a.cantidad ||
            a.cuadra.localeCompare(b.cuadra)
        )
        .slice(0, 5);

    rankingOrdenado.forEach((dato, indice) => {

        const tarjeta = document.createElement("article");

        tarjeta.style.padding = "14px";
        tarjeta.style.marginBottom = "10px";
        tarjeta.style.border = "1px solid #ccd5df";
        tarjeta.style.borderRadius = "8px";

        const nombre = document.createElement("h4");
        nombre.textContent =
            (indice + 1) + ". Cuadra " + dato.cuadra;

        const cantidad = document.createElement("p");
        cantidad.textContent =
            "Incidentes registrados: " + dato.cantidad;

        const puntaje = document.createElement("p");
        puntaje.textContent =
            "Puntaje acumulado: " + dato.puntajeTotal;

        const nivel = document.createElement("p");
        nivel.textContent =
            "Nivel predominante: " + dato.nivel;

        tarjeta.append(nombre, cantidad, puntaje, nivel);

        contenedor.appendChild(tarjeta);
    });
}

// ==========================================
// MOSTRAR REPORTES
// ==========================================

function mostrarReportes() {

    crearFiltros();

    crearRankingCuadras();

    actualizarRankingCuadras();

    aplicarFiltros();
}


// ==========================================
// DIBUJAR REPORTES EN PANTALLA
// ==========================================

function dibujarReportes(datos) {

    const contenedor = document.getElementById("listaReportes");

    contenedor.innerHTML = "";

    const resumen = document.createElement("p");

    resumen.textContent =
        "Mostrando " + datos.length +
        " de " + reportes.length + " incidentes.";

    contenedor.appendChild(resumen);

    if (datos.length === 0) {

        const mensaje = document.createElement("p");

        mensaje.textContent =
            "No hay incidentes que coincidan con los filtros seleccionados.";

        contenedor.appendChild(mensaje);
        return;
    }

    datos.forEach(reporte => {

        const tarjeta = document.createElement("article");

        tarjeta.style.padding = "15px";
        tarjeta.style.marginBottom = "12px";
        tarjeta.style.border = "1px solid #ccd5df";
        tarjeta.style.borderRadius = "8px";

        const titulo = document.createElement("h3");
        titulo.textContent = reporte.id;

        const detalle = document.createElement("p");

        detalle.textContent =
            "Cuadra: " + reporte.cuadra +
            " | Categoría: " +
            (nombresCategoria[reporte.categoria] || reporte.categoria) +
            " | Actor: " + reporte.actor;

        const via = document.createElement("p");

        via.textContent =
            "Tipo de vía: " +
            (nombresVia[reporte.tipoVia] || "No especificado");

        const horario = document.createElement("p");

        horario.textContent =
            "Franja: " +
            (nombresFranja[reporte.franja] || reporte.franja);

        const resultado = document.createElement("p");

        resultado.textContent =
            "Criticidad: " + reporte.puntaje +
            "/9 - " + reporte.nivel;

        const observaciones = document.createElement("p");

        observaciones.textContent =
            "Observaciones: " +
            (reporte.observaciones || "Sin observaciones");

        tarjeta.append(
            titulo,
            detalle,
            via,
            horario,
            resultado,
            observaciones
        );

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

    // Esperamos las coordenadas reales
    // para representar los incidentes.

    capaCalor.setLatLngs([]);
    marcadores.clearLayers();
}


// ==========================================
// REGISTRAR INCIDENTES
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
                document.getElementById("observaciones").value.trim(),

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
