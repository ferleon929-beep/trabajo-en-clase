// ==========================================
// 1. CONFIGURACIÓN DEL CANVAS ACUÁTICO
// ==========================================
const canvas = document.getElementById("canvasAcuatico");
const ctx = canvas ? canvas.getContext("2d") : null;

function ajustarPantalla() {
    if (!canvas) return;
    canvas.width = Math.max(300, window.innerWidth);
    canvas.height = Math.max(200, window.innerHeight);
}

ajustarPantalla();

// ==========================================
// 2. AMBIENTE, PECES, BURBUJAS Y CAPTURAS
// ==========================================
let tonoAgua = 198; // Azul océano inicial
const radioCapturaBase = 110;
const radioCapturaMaximo = 240;

let totalCapturados = 0;
let ultimaMetaCelebrada = 0;

const peces = [];
const burbujas = [];
const ondas = [];
const pecesGigantes = [];
let trampaActiva = null;
let avisoEstado = null;

// Estado para cargar/agrandar la trampa manteniendo presionado
let cargandoTrampa = null; // { x, y, radioActual }

const coloresPeces = [32, 335, 165, 275, 12, 50, 190];

function crearPeces(cantidad = 12) {
    peces.length = 0;
    for (let i = 0; i < cantidad; i++) {
        const tamano = 18 + Math.random() * 14;
        const dir = Math.random() < 0.5 ? -1 : 1;
        // Movimiento más tranquilo y pausado
        const velocidadBase = (0.85 + Math.random() * 0.6) * dir;
        peces.push({
            x: Math.random() * canvas.width,
            y: 95 + Math.random() * Math.max(120, canvas.height - 175),
            vx: velocidadBase,
            vy: (Math.random() - 0.5) * 0.55,
            tamano: tamano,
            tono: coloresPeces[i % coloresPeces.length],
            tonoSecundario: (coloresPeces[i % coloresPeces.length] + 38) % 360,
            colaFase: Math.random() * Math.PI * 2,
            atrapado: false,
            tiempoAtrapado: 0,
            centroX: 0,
            centroY: 0,
            anguloOrbita: 0
        });
    }
}

function crearBurbuja(x, y, radioMin = 3, radioMax = 8.5, velYMin = 1.4, velYMax = 3.4, tono = tonoAgua) {
    if (burbujas.length > 90) return;
    burbujas.push({
        x: x,
        y: y,
        radio: radioMin + Math.random() * (radioMax - radioMin),
        vy: -(velYMin + Math.random() * (velYMax - velYMin)),
        oscilacion: Math.random() * Math.PI * 2,
        alfa: 0.45 + Math.random() * 0.45,
        tono: tono
    });
}

function inicializarBurbujas(cantidad = 32) {
    burbujas.length = 0;
    for (let i = 0; i < cantidad; i++) {
        crearBurbuja(
            Math.random() * canvas.width,
            Math.random() * canvas.height,
            3,
            8,
            1.2,
            2.8,
            tonoAgua
        );
    }
}

function crearOnda(x, y, tono, radioInicial = 14) {
    ondas.push({
        x: x,
        y: y,
        radio: radioInicial,
        alfa: 0.92,
        tono: tono
    });
}

function obtenerNombreAmbiente(tono) {
    const t = ((tono % 360) + 360) % 360;
    if (t >= 175 && t <= 225) return "OCÉANO PROFUNDO";
    if (t >= 135 && t < 175) return "ARRECIFE ESMERALDA";
    if (t >= 260 && t <= 335) return "NEÓN CORAL";
    if (t >= 20 && t <= 65) return "SOLAR TROPICAL";
    return "MAREA BIOLUMINISCENTE";
}

function mostrarAviso(x, y, texto, tono) {
    avisoEstado = {
        texto: texto,
        x: Math.max(150, Math.min(canvas.width - 150, x)),
        y: Math.max(110, Math.min(canvas.height - 80, y - 40)),
        alfa: 1,
        tono: tono
    };
}

function cambiarColorPantalla(nuevoTono) {
    if (!canvas) return;
    tonoAgua = ((nuevoTono % 360) + 360) % 360;
    canvas.style.background = `radial-gradient(circle at 50% 25%, hsl(${tonoAgua}, 72%, 22%) 0%, hsl(${tonoAgua}, 78%, 9%) 65%, #020812 100%)`;
}

// ==========================================
// 3. TRES PECES GIGANTES ATRACTIVOS EN EL FONDO
// ==========================================
function configurarPezGigante(g, indice, desdeIzquierda = true) {
    const tamanos = [115, 92, 102];
    const tonosOffset = [0, 32, -28];
    const t = tamanos[indice % tamanos.length];
    const margenX = t * 2.3;
    const franjaAltura = canvas.height / 3.2;

    g.activo = true;
    g.tamano = t;
    g.tonoOffset = tonosOffset[indice % tonosOffset.length];
    g.x = desdeIzquierda
        ? -margenX - indice * 150
        : canvas.width + margenX + indice * 150;
    g.y = Math.max(
        t * 0.95,
        Math.min(
            canvas.height - t * 0.95,
            franjaAltura * (0.65 + indice * 0.95)
        )
    );
    g.vx = (desdeIzquierda ? 1 : -1) * (0.68 + indice * 0.14);
    g.vy = (Math.random() - 0.5) * 0.2;
    g.colaFase = indice * 1.4;
    g.aletaFase = indice * 0.9;
    g.enfriamiento = 0;
}

function inicializarPecesGigantes() {
    pecesGigantes.length = 0;
    for (let i = 0; i < 3; i++) {
        const g = {
            activo: false,
            x: 0,
            y: 0,
            vx: 0.75,
            vy: 0,
            tamano: 100,
            tonoOffset: 0,
            colaFase: 0,
            aletaFase: 0,
            enfriamiento: 0
        };
        configurarPezGigante(g, i, i % 2 === 0);
        pecesGigantes.push(g);
    }
}

function actualizarPecesGigantes() {
    for (let i = 0; i < pecesGigantes.length; i++) {
        const g = pecesGigantes[i];
        if (!g.activo) {
            g.enfriamiento--;
            if (g.enfriamiento <= 0) {
                configurarPezGigante(g, i, Math.random() < 0.5);
            }
            continue;
        }

        g.x += g.vx;
        g.y += g.vy;
        g.colaFase += 0.075;
        g.aletaFase += 0.095;

        if (g.y < g.tamano * 0.85 || g.y > canvas.height - g.tamano * 0.85) {
            g.vy *= -1;
        }

        const limiteSalida = g.tamano * 2.6;
        if (
            (g.vx > 0 && g.x > canvas.width + limiteSalida) ||
            (g.vx < 0 && g.x < -limiteSalida)
        ) {
            g.activo = false;
            g.enfriamiento = 280 + i * 110 + Math.floor(Math.random() * 140);
        }
    }
}

function dibujarPecesGigantes() {
    for (const g of pecesGigantes) {
        if (!g.activo) continue;

        const t = g.tamano;
        const tono = (tonoAgua + g.tonoOffset + 360) % 360;
        const mirandoDerecha = g.vx >= 0;
        const colaMov = Math.sin(g.colaFase) * (t * 0.28);
        const aletaMov = Math.sin(g.aletaFase) * (t * 0.14);

        ctx.save();
        ctx.translate(g.x, g.y);
        if (!mirandoDerecha) {
            ctx.scale(-1, 1);
        }

        // Halo suave de profundidad
        ctx.beginPath();
        ctx.ellipse(0, 0, t * 1.25, t * 0.72, 0, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${tono}, 95%, 45%, 0.09)`;
        ctx.fill();

        // Cola con degradado atractivo
        const gradCola = ctx.createLinearGradient(-t * 1.85, 0, -t * 0.75, 0);
        gradCola.addColorStop(0, `hsla(${(tono + 45) % 360}, 95%, 52%, 0.28)`);
        gradCola.addColorStop(1, `hsla(${tono}, 85%, 30%, 0.56)`);

        ctx.beginPath();
        ctx.moveTo(-t * 0.85, 0);
        ctx.quadraticCurveTo(-t * 1.45, -t * 0.72 + colaMov, -t * 1.88, -t * 0.28 + colaMov);
        ctx.lineTo(-t * 1.5, colaMov * 0.28);
        ctx.lineTo(-t * 1.88, t * 0.28 + colaMov);
        ctx.quadraticCurveTo(-t * 1.45, t * 0.72 + colaMov, -t * 0.85, 0);
        ctx.closePath();
        ctx.fillStyle = gradCola;
        ctx.fill();

        // Aleta dorsal elegante
        ctx.beginPath();
        ctx.moveTo(-t * 0.35, -t * 0.48);
        ctx.quadraticCurveTo(t * 0.05, -t * 1.15 + aletaMov * 0.4, t * 0.45, -t * 0.42);
        ctx.closePath();
        ctx.fillStyle = `hsla(${(tono + 35) % 360}, 90%, 42%, 0.38)`;
        ctx.fill();

        // Cuerpo con degradado luminoso en lomo y vientre
        const gradCuerpo = ctx.createLinearGradient(0, -t * 0.6, 0, t * 0.6);
        gradCuerpo.addColorStop(0, `hsla(${tono}, 95%, 44%, 0.52)`);
        gradCuerpo.addColorStop(0.55, `hsla(${tono}, 82%, 22%, 0.62)`);
        gradCuerpo.addColorStop(1, `hsla(${(tono + 25) % 360}, 88%, 34%, 0.48)`);

        ctx.beginPath();
        ctx.ellipse(0, 0, t * 1.12, t * 0.58, 0, 0, Math.PI * 2);
        ctx.fillStyle = gradCuerpo;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = `hsla(${tono}, 100%, 72%, 0.36)`;
        ctx.stroke();

        // Franjas decorativas sutiles en el cuerpo
        ctx.beginPath();
        ctx.moveTo(-t * 0.52, -t * 0.22);
        ctx.lineTo(t * 0.14, 0);
        ctx.lineTo(-t * 0.52, t * 0.22);
        ctx.strokeStyle = `hsla(${(tono + 40) % 360}, 100%, 76%, 0.26)`;
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.stroke();

        // Aleta pectoral
        ctx.beginPath();
        ctx.ellipse(t * 0.1, t * 0.16, t * 0.34, t * 0.14, 0.3 + aletaMov * 0.004, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${tono}, 100%, 72%, 0.24)`;
        ctx.fill();

        // Línea de branquia
        ctx.beginPath();
        ctx.arc(t * 0.32, 0, t * 0.28, -0.7, 0.7);
        ctx.strokeStyle = "rgba(3, 14, 26, 0.42)";
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Ojo con brillo tenue
        ctx.beginPath();
        ctx.arc(t * 0.62, -t * 0.12, t * 0.11, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${tono}, 100%, 88%, 0.55)`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(t * 0.65, -t * 0.12, t * 0.05, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(3, 12, 22, 0.7)";
        ctx.fill();

        ctx.restore();
    }
}

// ==========================================
// 4. LÓGICA DE ATRAPAR PECES AL APLASTAR / SOLTAR
// ==========================================
function activarTrampaPeces(x, y, radioFinal = radioCapturaBase) {
    const radioUsado = Math.max(radioCapturaBase, Math.min(radioCapturaMaximo, radioFinal));
    const clicX = Math.max(radioUsado * 0.5, Math.min(canvas.width - radioUsado * 0.5, x));
    const clicY = Math.max(radioUsado * 0.5, Math.min(canvas.height - radioUsado * 0.5, y));

    const siguienteTono = (tonoAgua + 58 + Math.floor(Math.random() * 95)) % 360;
    cambiarColorPantalla(siguienteTono);

    let atrapadosAhora = 0;

    for (const p of peces) {
        const dist = Math.hypot(p.x - clicX, p.y - clicY);
        if (dist <= radioUsado + p.tamano) {
            p.atrapado = true;
            p.tiempoAtrapado = 210;
            p.centroX = clicX;
            p.centroY = clicY;
            p.anguloOrbita = Math.atan2(p.y - clicY, p.x - clicX);
            atrapadosAhora++;
        }
    }

    totalCapturados += atrapadosAhora;

    trampaActiva = {
        x: clicX,
        y: clicY,
        radio: radioUsado,
        tiempo: 210,
        tono: tonoAgua,
        atrapados: atrapadosAhora
    };

    crearOnda(clicX, clicY, tonoAgua, 14);

    const esTrampaGrande = radioUsado >= radioCapturaBase + 55;
    if (esTrampaGrande) {
        crearOnda(clicX, clicY, (tonoAgua + 40) % 360, radioUsado * 0.45);
        const burbujasAnillo = 18;
        for (let i = 0; i < burbujasAnillo; i++) {
            const ang = (Math.PI * 2 * i) / burbujasAnillo;
            crearBurbuja(
                clicX + Math.cos(ang) * radioUsado,
                clicY + Math.sin(ang) * radioUsado,
                4,
                9,
                2.0,
                4.4,
                tonoAgua
            );
        }
    }

    const cantidadBurbujas = atrapadosAhora > 0 ? 16 : 10;
    for (let i = 0; i < cantidadBurbujas; i++) {
        const ang = Math.random() * Math.PI * 2;
        const r = Math.random() * (radioUsado * 0.75);
        crearBurbuja(
            clicX + Math.cos(ang) * r,
            clicY + Math.sin(ang) * r,
            3,
            8,
            1.8,
            4.0,
            tonoAgua
        );
    }

    const metaActual = Math.floor(totalCapturados / 15) * 15;
    let texto = "";

    if (metaActual > 0 && metaActual > ultimaMetaCelebrada) {
        ultimaMetaCelebrada = metaActual;
        texto = `¡META DE ${metaActual} PECES ATRAPADOS! · ${obtenerNombreAmbiente(tonoAgua)}`;
    } else if (atrapadosAhora > 0) {
        texto = `¡${atrapadosAhora} ${atrapadosAhora === 1 ? "PEZ ATRAPADO" : "PECES ATRAPADOS"}! · ${obtenerNombreAmbiente(tonoAgua)}`;
    } else {
        texto = `${obtenerNombreAmbiente(tonoAgua)} · CAMPO ACTIVO`;
    }

    mostrarAviso(clicX, clicY, texto, tonoAgua);
}

// ==========================================
// 5. ACTUALIZACIÓN DE ELEMENTOS
// ==========================================
function actualizarCargaTrampa() {
    if (!cargandoTrampa) return;

    if (cargandoTrampa.radioActual < radioCapturaMaximo) {
        cargandoTrampa.radioActual = Math.min(radioCapturaMaximo, cargandoTrampa.radioActual + 3.0);
    }

    if (Math.random() < 0.25) {
        const ang = Math.random() * Math.PI * 2;
        crearBurbuja(
            cargandoTrampa.x + Math.cos(ang) * cargandoTrampa.radioActual,
            cargandoTrampa.y + Math.sin(ang) * cargandoTrampa.radioActual,
            2.5,
            6.5,
            1.5,
            3.2,
            tonoAgua
        );
    }
}

function actualizarPeces() {
    for (const p of peces) {
        p.colaFase += p.atrapado ? 0.34 : 0.14;

        if (p.atrapado) {
            p.tiempoAtrapado--;
            p.anguloOrbita += 0.036;
            const radioOrbita = Math.min(55, (trampaActiva ? trampaActiva.radio : radioCapturaBase) * 0.36);
            p.x = p.centroX + Math.cos(p.anguloOrbita) * radioOrbita;
            p.y = p.centroY + Math.sin(p.anguloOrbita) * radioOrbita;

            if (Math.random() < 0.08) {
                crearBurbuja(p.x, p.y, 2, 5.5, 1.5, 3.0, tonoAgua);
            }

            if (p.tiempoAtrapado <= 0) {
                p.atrapado = false;
                const dir = Math.random() < 0.5 ? -1 : 1;
                p.vx = dir * (0.9 + Math.random() * 0.65);
                p.vy = (Math.random() - 0.5) * 0.6;
            }
        } else {
            p.x += p.vx;
            p.y += p.vy;

            if (p.x - p.tamano * 1.65 < 0) {
                p.x = p.tamano * 1.65;
                p.vx = Math.abs(p.vx);
            } else if (p.x + p.tamano * 1.65 > canvas.width) {
                p.x = canvas.width - p.tamano * 1.65;
                p.vx = -Math.abs(p.vx);
            }

            if (p.y - p.tamano < 55) {
                p.y = 55 + p.tamano;
                p.vy = Math.abs(p.vy);
            } else if (p.y + p.tamano > canvas.height - 45) {
                p.y = canvas.height - 45 - p.tamano;
                p.vy = -Math.abs(p.vy);
            }
        }
    }
}

function actualizarBurbujas() {
    if (Math.random() < 0.32) {
        crearBurbuja(
            Math.random() * canvas.width,
            canvas.height + 10,
            2.5,
            8,
            1.4,
            3.4,
            tonoAgua
        );
    }

    for (let i = burbujas.length - 1; i >= 0; i--) {
        const b = burbujas[i];
        b.y += b.vy;
        b.oscilacion += 0.06;
        b.x += Math.sin(b.oscilacion) * 0.7;

        if (b.y + b.radio < -15) {
            burbujas.splice(i, 1);
        }
    }
}

function actualizarEfectos() {
    for (let i = ondas.length - 1; i >= 0; i--) {
        const o = ondas[i];
        o.radio += 6.2;
        o.alfa -= 0.028;
        if (o.alfa <= 0) {
            ondas.splice(i, 1);
        }
    }

    if (trampaActiva) {
        trampaActiva.tiempo--;
        if (trampaActiva.tiempo <= 0) {
            trampaActiva = null;
        }
    }

    if (avisoEstado) {
        avisoEstado.y -= 0.6;
        avisoEstado.alfa -= 0.015;
        if (avisoEstado.alfa <= 0) {
            avisoEstado = null;
        }
    }
}

// ==========================================
// 6. DIBUJADO EN CANVAS
// ==========================================
function dibujarBurbujas() {
    for (const b of burbujas) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, b.alfa);

        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radio, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${b.tono}, 100%, 75%, 0.14)`;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = `hsla(${b.tono}, 100%, 85%, 0.75)`;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(-b.radio * 0.32 + b.x, -b.radio * 0.32 + b.y, b.radio * 0.25, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
        ctx.fill();

        ctx.restore();
    }
}

function dibujarCargaYTrampa() {
    for (const o of ondas) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.radio, 0, Math.PI * 2);
        ctx.strokeStyle = `hsla(${o.tono}, 100%, 70%, ${Math.max(0, o.alfa)})`;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
    }

    if (cargandoTrampa) {
        ctx.save();

        ctx.beginPath();
        ctx.arc(cargandoTrampa.x, cargandoTrampa.y, cargandoTrampa.radioActual, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${tonoAgua}, 100%, 72%, 0.12)`;
        ctx.fill();

        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 12px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("SUELTA PARA ATRAPAR", cargandoTrampa.x, cargandoTrampa.y - cargandoTrampa.radioActual - 10);

        ctx.restore();
    }

    if (trampaActiva) {
        const alfa = Math.min(1, trampaActiva.tiempo / 55);
        ctx.save();
        ctx.globalAlpha = Math.max(0, alfa);

        ctx.beginPath();
        ctx.arc(trampaActiva.x, trampaActiva.y, trampaActiva.radio, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${trampaActiva.tono}, 100%, 65%, 0.1)`;
        ctx.fill();

        ctx.setLineDash([10, 8]);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = `hsl(${trampaActiva.tono}, 100%, 78%)`;
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.restore();
    }
}

function dibujarPeces() {
    for (const p of peces) {
        const mirandoDerecha = p.atrapado ? Math.cos(p.anguloOrbita + Math.PI / 2) >= 0 : p.vx >= 0;
        const movimientoCola = Math.sin(p.colaFase) * (p.tamano * 0.34);
        const aletaMov = Math.sin(p.colaFase * 1.2) * (p.tamano * 0.22);

        ctx.save();
        ctx.translate(p.x, p.y);
        if (!mirandoDerecha) {
            ctx.scale(-1, 1);
        }

        ctx.beginPath();
        ctx.ellipse(0, 0, p.tamano * 1.15, p.tamano * 0.72, 0, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.tono}, 100%, 62%, ${p.atrapado ? 0.22 : 0.12})`;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(-p.tamano * 0.8, 0);
        ctx.quadraticCurveTo(-p.tamano * 1.38, -p.tamano * 0.66 + movimientoCola, -p.tamano * 1.72, -p.tamano * 0.24 + movimientoCola);
        ctx.lineTo(-p.tamano * 1.42, movimientoCola * 0.35);
        ctx.lineTo(-p.tamano * 1.72, p.tamano * 0.24 + movimientoCola);
        ctx.quadraticCurveTo(-p.tamano * 1.38, p.tamano * 0.66 + movimientoCola, -p.tamano * 0.8, 0);
        ctx.closePath();
        ctx.fillStyle = `hsla(${p.tonoSecundario}, 100%, 66%, 0.85)`;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(-p.tamano * 0.28, -p.tamano * 0.46);
        ctx.quadraticCurveTo(p.tamano * 0.05, -p.tamano * 1.1 + aletaMov * 0.45, p.tamano * 0.38, -p.tamano * 0.42);
        ctx.closePath();
        ctx.fillStyle = `hsla(${p.tonoSecundario}, 100%, 68%, 0.82)`;
        ctx.fill();

        const gradCuerpo = ctx.createLinearGradient(0, -p.tamano * 0.6, 0, p.tamano * 0.6);
        gradCuerpo.addColorStop(0, `hsl(${p.tono}, 100%, 70%)`);
        gradCuerpo.addColorStop(0.55, `hsl(${p.tono}, 94%, 52%)`);
        gradCuerpo.addColorStop(1, `hsl(${p.tonoSecundario}, 90%, 38%)`);

        ctx.beginPath();
        ctx.ellipse(0, 0, p.tamano, p.tamano * 0.56, 0, 0, Math.PI * 2);
        ctx.fillStyle = gradCuerpo;
        ctx.fill();
        ctx.lineWidth = 1.7;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.86)";
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-p.tamano * 0.48, -p.tamano * 0.22);
        ctx.lineTo(p.tamano * 0.16, 0);
        ctx.lineTo(-p.tamano * 0.48, p.tamano * 0.22);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
        ctx.lineWidth = 2.1;
        ctx.lineCap = "round";
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(
            p.tamano * 0.08,
            p.tamano * 0.16,
            p.tamano * 0.28,
            p.tamano * 0.13,
            0.35 + aletaMov * 0.035,
            0,
            Math.PI * 2
        );
        ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(p.tamano * 0.28, 0, p.tamano * 0.28, -0.75, 0.75);
        ctx.strokeStyle = "rgba(4, 18, 32, 0.48)";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(p.tamano * 0.52, -p.tamano * 0.12, p.tamano * 0.16, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(p.tamano * 0.56, -p.tamano * 0.12, p.tamano * 0.08, 0, Math.PI * 2);
        ctx.fillStyle = "#04101c";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(p.tamano * 0.59, -p.tamano * 0.16, p.tamano * 0.035, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();

        if (p.atrapado) {
            ctx.scale(mirandoDerecha ? 1 : -1, 1);
            ctx.beginPath();
            ctx.arc(0, 0, p.tamano * 1.62, 0, Math.PI * 2);
            ctx.fillStyle = `hsla(${tonoAgua}, 100%, 80%, 0.16)`;
            ctx.fill();
            ctx.lineWidth = 2.2;
            ctx.strokeStyle = `hsla(${tonoAgua}, 100%, 90%, 0.92)`;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(-p.tamano * 0.54, -p.tamano * 0.54, p.tamano * 0.25, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
            ctx.fill();
        }

        ctx.restore();
    }
}

function dibujarContador() {
    ctx.save();
    const texto = `PECES ATRAPADOS: ${totalCapturados}`;
    ctx.font = "bold 12px 'Segoe UI', sans-serif";
    const anchoTexto = ctx.measureText(texto).width;
    const anchoCaja = anchoTexto + 24;
    const altoCaja = 30;
    const x = 18;
    const y = 18;

    ctx.fillStyle = "rgba(3, 15, 28, 0.75)";
    ctx.strokeStyle = `hsla(${tonoAgua}, 100%, 72%, 0.85)`;
    ctx.lineWidth = 1.8;

    ctx.beginPath();
    ctx.roundRect(x, y, anchoCaja, altoCaja, 15);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f0f9ff";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(texto, x + 12, y + altoCaja / 2 + 0.5);
    ctx.restore();
}

function dibujarAviso() {
    if (!avisoEstado) return;

    const alfa = Math.max(0, avisoEstado.alfa);
    ctx.save();
    ctx.globalAlpha = alfa;

    ctx.font = "bold 13px 'Segoe UI', sans-serif";
    const anchoTexto = ctx.measureText(avisoEstado.texto).width;
    const anchoCaja = anchoTexto + 28;
    const altoCaja = 30;

    ctx.fillStyle = "rgba(3, 15, 28, 0.85)";
    ctx.strokeStyle = `hsl(${avisoEstado.tono}, 100%, 72%)`;
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.roundRect(
        avisoEstado.x - anchoCaja / 2,
        avisoEstado.y - altoCaja / 2,
        anchoCaja,
        altoCaja,
        15
    );
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(avisoEstado.texto, avisoEstado.x, avisoEstado.y + 1);

    ctx.restore();
}

// ==========================================
// 7. INTERACCIONES
// ==========================================
window.addEventListener("resize", function () {
    ajustarPantalla();
    for (const p of peces) {
        p.x = Math.max(p.tamano * 1.65, Math.min(canvas.width - p.tamano * 1.65, p.x));
        p.y = Math.max(65, Math.min(canvas.height - 55, p.y));
    }
});

if (canvas) {
    canvas.addEventListener("mousedown", function (event) {
        if (event.button !== 0) return;
        cargandoTrampa = {
            x: event.clientX,
            y: event.clientY,
            radioActual: radioCapturaBase
        };
    });

    canvas.addEventListener("mousemove", function (event) {
        if (cargandoTrampa) {
            cargandoTrampa.x = event.clientX;
            cargandoTrampa.y = event.clientY;
        }

        if (Math.random() < 0.14) {
            crearBurbuja(event.clientX, event.clientY, 2.5, 6.5, 1.4, 3.0, tonoAgua);
        }
    });

    window.addEventListener("mouseup", function () {
        if (!cargandoTrampa) return;
        const { x, y, radioActual } = cargandoTrampa;
        cargandoTrampa = null;
        activarTrampaPeces(x, y, radioActual);
    });
}

window.addEventListener("keydown", function (event) {
    if (event.code === "Space") {
        event.preventDefault();
        activarTrampaPeces(canvas.width * 0.5, canvas.height * 0.5, radioCapturaMaximo * 0.75);
    } else if (event.key === "1") {
        cambiarColorPantalla(198);
        crearOnda(canvas.width * 0.5, canvas.height * 0.5, tonoAgua);
        mostrarAviso(canvas.width * 0.5, canvas.height * 0.5, obtenerNombreAmbiente(tonoAgua), tonoAgua);
    } else if (event.key === "2") {
        cambiarColorPantalla(315);
        crearOnda(canvas.width * 0.5, canvas.height * 0.5, tonoAgua);
        mostrarAviso(canvas.width * 0.5, canvas.height * 0.5, obtenerNombreAmbiente(tonoAgua), tonoAgua);
    } else if (event.key === "3") {
        cambiarColorPantalla(150);
        crearOnda(canvas.width * 0.5, canvas.height * 0.5, tonoAgua);
        mostrarAviso(canvas.width * 0.5, canvas.height * 0.5, obtenerNombreAmbiente(tonoAgua), tonoAgua);
    }
});

// ==========================================
// 8. BUCLE PRINCIPAL CON requestAnimationFrame
// ==========================================
crearPeces(12);
inicializarBurbujas(32);
inicializarPecesGigantes();

function animar() {
    if (!ctx || !canvas) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    actualizarPecesGigantes();
    actualizarCargaTrampa();
    actualizarBurbujas();
    actualizarPeces();
    actualizarEfectos();

    // Dibujado en orden de profundidad: primero los 3 peces gigantes al fondo
    dibujarPecesGigantes();
    dibujarBurbujas();
    dibujarCargaYTrampa();
    dibujarPeces();
    dibujarContador();
    dibujarAviso();

    requestAnimationFrame(animar);
}

animar();