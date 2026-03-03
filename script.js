// js/script.js - Improved simulation: neural prediction integrated, wind effect, trajectory polyline, reset
// ────────────────────────────────────────────────
// Shared logic for all pages
// ────────────────────────────────────────────────

async function predictExample() {
    try {
        const model = await getModel(); // Use shared model function
        const input = tf.tensor2d([[12.5, 90, 120]], [1, 3]);
        const output = model.predict(input);

        const values = await output.array();
        document.getElementById('prediction-result').innerHTML =
            `Болжам → Δx: ${values[0][0].toFixed(3)}, Δy: ${values[0][1].toFixed(3)}`;

        input.dispose();
        output.dispose();
    } catch (e) {
        console.error(e);
    }
}

// Shared model creation
async function getModel() {
    const model = tf.sequential();
    model.add(tf.layers.dense({units: 32, activation: 'relu', inputShape: [3]}));
    model.add(tf.layers.dense({units: 16, activation: 'relu'}));
    model.add(tf.layers.dense({units: 2, activation: 'linear'}));
    // In real case, load pre-trained: await tf.loadLayersModel('path/to/model.json');
    return model;
}

// ── Improved simulation: neural-guided, wind, polyline ───────────────────────────────────────
let simInterval = null;
let marker = null;
let polyline = null;
let pathCoords = [];

async function startSimulation() {
    if (simInterval) return;

    const map = window.uavMap || L.map('map').setView([43.2389, 76.8897], 13);
    window.uavMap = map;

    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles © Esri'
    }).addTo(map);

    if (!marker) {
        marker = L.marker([43.2389, 76.8897], {
            icon: L.divIcon({className: 'uav-icon', html: '✈️', iconSize: [30, 30]})
        }).addTo(map);
    }

    if (!polyline) {
        polyline = L.polyline([], {color: '#60a5fa', weight: 4, dashArray: '5, 5'}).addTo(map);
    }

    let lat = 43.2389, lon = 76.8897;
    let heading = 45; // degrees
    let speed = 10; // m/s (simplified)
    let altitude = 100; // m
    let wind = {dx: (Math.random() - 0.5) * 0.00002, dy: (Math.random() - 0.5) * 0.00002}; // random wind drift

    const model = await getModel();

    simInterval = setInterval(async () => {
        // Neural prediction for adjustments (e.g., compensate wind)
        const input = tf.tensor2d([[speed, heading, altitude]], [1, 3]);
        const output = model.predict(input);
        const [deltaX, deltaY] = (await output.array())[0];

        // Update position with neural delta + wind
        lat += 0.0001 * Math.cos(heading * Math.PI / 180) + deltaY / 10000 + wind.dy;
        lon += 0.0001 * Math.sin(heading * Math.PI / 180) + deltaX / 10000 + wind.dx;

        marker.setLatLng([lat, lon]);

        // Update path
        pathCoords.push([lat, lon]);
        polyline.setLatLngs(pathCoords);

        // Randomize heading slightly + neural influence
        heading += (Math.random() - 0.5) * 5 + deltaX;

        // Log
        document.getElementById('sim-log').textContent =
            `Ендік: ${lat.toFixed(5)}   Бойлық: ${lon.toFixed(5)}   Бағыт: ${heading.toFixed(0)}°\n` +
            `Жылдамдық: ${speed} м/с   Биіктік: ${altitude} м   Жел әсері: dx=${wind.dx.toFixed(6)}, dy=${wind.dy.toFixed(6)}`;

        input.dispose();
        output.dispose();

        // Simulate altitude change
        altitude += (Math.random() - 0.5) * 2;
    }, 500); // Slower for visibility
}

function stopSimulation() {
    if (simInterval) {
        clearInterval(simInterval);
        simInterval = null;
    }
}

function resetSimulation() {
    stopSimulation();
    if (marker) marker.setLatLng([43.2389, 76.8897]);
    pathCoords = [];
    if (polyline) polyline.setLatLngs([]);
    document.getElementById('sim-log').textContent = 'Қайта орнатылды...';
}

// ── Mock telemetry ───────────────────────────────────────────────────────────
function updateTelemetryMock() {
    document.getElementById('lat').textContent     = (43.23 + Math.random()*0.1).toFixed(4) + "°";
    document.getElementById('lon').textContent     = (76.88 + Math.random()*0.1).toFixed(4) + "°";
    document.getElementById('alt').textContent     = Math.floor(80 + Math.random()*80) + " м";
    document.getElementById('speed').textContent   = Math.floor(8 + Math.random()*12) + " м/с";
    document.getElementById('heading').textContent = Math.floor(Math.random()*360) + "°";
    document.getElementById('battery').textContent = Math.floor(35 + Math.random()*65) + "%";
}

// Auto-refresh mock telemetry every 3 seconds on telemetry page
if (document.getElementById('lat')) {
    updateTelemetryMock();
    setInterval(updateTelemetryMock, 3000);
}