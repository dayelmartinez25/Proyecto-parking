
function mostrarSeccion(nombre) {
    document.querySelectorAll(".seccion").forEach(seccion => {
        seccion.classList.remove("activa");
    });

    document.getElementById(nombre).classList.add("activa");

    if (nombre === "mapa") {
        setTimeout(() => {
            if (mapa) mapa.invalidateSize();
        }, 100);
    }
}

let reportes = [];
let mapa = null;

function inicializarMapa() {
    if (mapa || !document.getElementById("mapaIncidentes")) return;

    // Centro aproximado del campus. Ajustaremos los puntos
    // con las coordenadas reales de los registros.
    mapa = L.map("mapaIncidentes").setView([11.2325, -74.1855], 16);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap"
    }).addTo(mapa);
}

document.getElementById("formularioIncidente").addEventListener("submit", function(event) {
    event.preventDefault();

    const reporte = {
        id: "INC-" + Date.now(),
        cuadra: document.getElementById("cuadra").value,
        categoria: document.getElementById("categoria").value,
        actor: document.getElementById("actor").value,
        franja: document.getElementById("franja").value,
        observaciones: document.getElementById("observaciones").value
    };

    reportes.push(reporte);

    document.getElementById("totalReportes").textContent = reportes.length;

    document.getElementById("listaReportes").textContent =
        reportes.map(r =>
            `${r.id} | ${r.cuadra} | ${r.categoria} | ${r.actor}`
        ).join("\n");

    alert("Incidente registrado correctamente.");

    this.reset();
});

document.querySelector('button[onclick="mostrarSeccion(\'mapa\')"]')
    .addEventListener("click", inicializarMapa);
