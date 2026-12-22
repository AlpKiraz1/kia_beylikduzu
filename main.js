<<<<<<< HEAD

import L from "leaflet";
import "leaflet/dist/leaflet.css";

/* =====================================================
   1. NASA GIBS AYARLARI
===================================================== */

const GIBS_WMS_URL =
    "https://gibs.earthdata.nasa.gov/wms/epsg3857/best/wms.cgi";

const LST_LAYERS = {
    Day: "MODIS_Terra_Land_Surface_Temp_Day",
    Night: "MODIS_Terra_Land_Surface_Temp_Night"
};

const NDVI_LAYER = "MODIS_Terra_NDVI_8Day";

/* =====================================================
   2. HTML ELEMANLARI
===================================================== */

const dateInput = document.getElementById("lst-date");
const periodInput = document.getElementById("lst-period");
const opacityInput = document.getElementById("lst-opacity");
const opacityValue = document.getElementById("lst-opacity-value");
const lstEnabledInput = document.getElementById("lst-enabled");
const lstStatus = document.getElementById("lst-status");

/* =====================================================
   3. HARİTA VE BEYLİKDÜZÜ SINIRI
===================================================== */

// Haritayı oluştur
const map = L.map("map", {
    center: [41.0015, 28.6417],
    zoom: 13,
    minZoom: 11,
    maxZoom: 18,
    zoomControl: true
});

// OpenStreetMap altlığı
const osmLayer = L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19
    }
).addTo(map);

// Ölçek göstergesi
L.control.scale({
    imperial: false
}).addTo(map);

// Beylikdüzü sınır katmanı
let beylikduzuBoundary = null;

async function loadBeylikduzuBoundary() {
    try {
        const response = await fetch("./data/ilce_geojson.json");

        if (!response.ok) {
            throw new Error(
                `GeoJSON yüklenemedi. HTTP: ${response.status}`
            );
        }

        const geojson = await response.json();

        if (!Array.isArray(geojson.features)) {
            throw new Error(
                "Dosya geçerli bir GeoJSON FeatureCollection değil."
            );
        }

        // Türkçe karakterleri dikkate alarak ilçe adını bul
        const normalize = value =>
            String(value)
                .trim()
                .toLocaleLowerCase("tr-TR");

const feature = geojson.features.find(item => {
    const properties = item.properties || {};
    const address = properties.address || {};

    return (
        normalize(address.town || "") === "beylikdüzü" ||
        normalize(properties.display_name || "").startsWith("beylikdüzü")
    );
});

        if (!feature) {
            console.error(
                "GeoJSON özellikleri:",
                geojson.features.slice(0, 3).map(f => f.properties)
            );

            throw new Error(
                "Beylikdüzü ilçesi GeoJSON içerisinde bulunamadı."
            );
        }

        // Yalnızca Beylikdüzü geometrisini ekle
        beylikduzuBoundary = L.geoJSON(feature, {
            style: {
    color: "#34495e",
    weight: 1.2,
    opacity: 0.85,
    fillColor: "#647f9b",
    fillOpacity: 0.025
},
            interactive: false
        }).addTo(map);

        // Gerçek ilçe geometrisinin sınırlarını al
        const bounds = beylikduzuBoundary.getBounds();

        if (!bounds.isValid()) {
            throw new Error(
                "Beylikdüzü geometrisinin koordinatları geçersiz."
            );
        }

        // Kamerayı ilçe sınırlarına odakla
        map.fitBounds(bounds, {
            padding: [25, 25],
            maxZoom: 14,
            animate: false
        });

        // Haritanın hareket alanını sınırlandır
        map.setMaxBounds(bounds.pad(0.08));
        map.options.maxBoundsViscosity = 1.0;

        console.log("Beylikdüzü sınırı başarıyla yüklendi.");
        console.log("İlçe sınırları:", bounds);

    } catch (error) {
        console.error(
            "Beylikdüzü sınırı yüklenirken hata:",
            error
        );
    }
}

// Harita oluşturulduktan sonra sınırı yükle
loadBeylikduzuBoundary();



/* =====================================================
   4. KATMAN DEĞİŞKENLERİ
===================================================== */

let lstLayer = null;
let ndviLayer = null;

let ndviEnabled = false;
let fieldMarkersVisible = true;

let ndviRequestId = 0;
let lstRequestId = 0;

/* =====================================================
   5. YARDIMCI FONKSİYONLAR
===================================================== */

function getSelectedDate() {
    return dateInput?.value || "";
}

function getOpacity() {
    return Number(opacityInput?.value ?? 80) / 100;
}

function mean(values) {
    if (!values.length) return null;

    return values.reduce((a, b) => a + b, 0) / values.length;
}

function standardDeviation(values) {
    if (values.length < 2) return 0;

    const average = mean(values);

    const variance = values.reduce(
        (sum, value) => sum + Math.pow(value - average, 2),
        0
    ) / (values.length - 1);

    return Math.sqrt(variance);
}

function formatNumber(value, digits = 2) {
    return Number.isFinite(value)
        ? value.toFixed(digits).replace(".", ",")
        : "—";
}

function createGibsWmsLayer(layerName, date, opacity) {
    return L.tileLayer.wms(GIBS_WMS_URL, {
        layers: layerName,
        styles: "",
        format: "image/png",
        transparent: true,
        version: "1.1.1",
        time: date,
        opacity,
        attribution: "NASA EOSDIS GIBS",
        tiled: true
    });
}

/* =====================================================
   6. LST KATMANI
===================================================== */

function updateLstLayer() {
    const requestId = ++lstRequestId;

    if (lstLayer) {
        map.removeLayer(lstLayer);
        lstLayer = null;
    }

    if (!lstEnabledInput?.checked) {
        if (lstStatus) lstStatus.textContent = "Katman kapalı";
        return;
    }

    const date = getSelectedDate();

    if (!date) {
        if (lstStatus) lstStatus.textContent = "Lütfen tarih seç.";
        return;
    }

    const period = periodInput?.value || "Day";
    const layerName = LST_LAYERS[period];

    if (!layerName) {
        lstStatus.textContent = "Geçersiz ölçüm zamanı.";
        return;
    }

    lstLayer = createGibsWmsLayer(
        layerName,
        date,
        getOpacity()
    );

    const currentLayer = lstLayer;

    lstStatus.textContent = "LST görüntüsü yükleniyor...";

    currentLayer.once("load", () => {
        if (requestId !== lstRequestId) return;
        lstStatus.textContent = "LST katmanı yüklendi.";
    });

    currentLayer.on("tileerror", () => {
        if (requestId !== lstRequestId) return;

        lstStatus.textContent =
            "Görüntü yüklenemedi. Tarihi veya bağlantıyı kontrol et.";
    });

    currentLayer.addTo(map);
}

/* =====================================================
   7. ANALİZ PANELİ
===================================================== */

const ndviPanel = document.createElement("div");

ndviPanel.id = "analysis-dashboard";

ndviPanel.innerHTML = `
    <div class="dashboard-header">
        <div>
            <span class="dashboard-eyebrow">BEYLİKDÜZÜ / VERİ ANALİZİ</span>
            <h2>Analiz Paneli</h2>
            <p>Saha ölçümleri ve istatistiksel değerlendirme</p>
        </div>

        <button id="dashboard-close" aria-label="Paneli kapat">
            &times;
        </button>
    </div>

    <div class="dashboard-controls">

        <div class="dashboard-control">
            <label for="analysis-date">Analiz tarihi</label>
            <select id="analysis-date">
                <option value="all">Tüm tarihler</option>
                <option value="2026-11-27">27 Kasım 2026</option>
                <option value="2026-11-28">28 Kasım 2026</option>
                <option value="2026-11-29">29 Kasım 2026</option>
            </select>
        </div>

        <div class="dashboard-control">
            <label for="surface-filter">Arazi örtüsü</label>
            <select id="surface-filter">
                <option value="all">Tüm sınıflar</option>
                <option value="Yeşil Alan">Yeşil Alan</option>
                <option value="Beton">Beton</option>
                <option value="Asfalt">Asfalt</option>
            </select>
        </div>

    </div>

    <div class="dashboard-toggles">
        <label>
            <input type="checkbox" id="ndvi-enabled">
            NDVI katmanını göster
        </label>

        <label>
            <input type="checkbox" id="field-enabled" checked>
            Saha noktalarını göster
        </label>
    </div>

    <div id="analysis-status" class="analysis-status">
        Analiz hazırlanıyor...
    </div>

    <section class="dashboard-section">
        <div class="section-heading">
            <div>
                <span class="section-index">01</span>
                <h3>Genel Bakış</h3>
            </div>
        </div>

        <div class="kpi-grid">
            <div class="kpi-card">
                <span>Ölçüm sayısı</span>
                <strong id="kpi-count">—</strong>
                <small>Seçili kayıtlar</small>
            </div>

            <div class="kpi-card">
                <span>Ort. yüzey sıcaklığı</span>
                <strong id="kpi-surface">—</strong>
                <small>°C</small>
            </div>

            <div class="kpi-card">
                <span>Ort. hava sıcaklığı</span>
                <strong id="kpi-air">—</strong>
                <small>°C</small>
            </div>

            <div class="kpi-card">
                <span>Ort. bağıl nem</span>
                <strong id="kpi-humidity">—</strong>
                <small>%</small>
            </div>
        </div>
    </section>

    <section class="dashboard-section">
        <div class="section-heading">
            <div>
                <span class="section-index">02</span>
                <h3>Yüzey Sıcaklığı</h3>
            </div>
        </div>

        <p class="section-description">
            Arazi örtüsü sınıflarına göre ortalama yüzey sıcaklığı
        </p>

        <canvas id="surface-chart"></canvas>
    </section>

    <section class="dashboard-section">
        <div class="section-heading">
            <div>
                <span class="section-index">03</span>
                <h3>Zamansal Değişim</h3>
            </div>
        </div>

        <p class="section-description">
            Günlere göre ortalama yüzey sıcaklığı
        </p>

        <canvas id="daily-chart"></canvas>
    </section>

    <section class="dashboard-section">
        <div class="section-heading">
            <div>
                <span class="section-index">04</span>
                <h3>Tanımlayıcı İstatistikler</h3>
            </div>
        </div>

        <div class="table-scroll">
            <table class="analysis-table">
                <thead>
                    <tr>
                        <th>Sınıf</th>
                        <th>n</th>
                        <th>Ort.</th>
                        <th>SS</th>
                        <th>Min.</th>
                        <th>Maks.</th>
                    </tr>
                </thead>
                <tbody id="descriptive-table"></tbody>
            </table>
        </div>
    </section>

    <section class="dashboard-section">
        <div class="section-heading">
            <div>
                <span class="section-index">05</span>
                <h3>Korelasyon Analizi</h3>
            </div>
        </div>

        <div id="correlation-output"></div>
    </section>

    <section class="dashboard-section">
        <div class="section-heading">
            <div>
                <span class="section-index">06</span>
                <h3>İstatistiksel Testler</h3>
            </div>
        </div>

        <div id="test-output"></div>
    </section>

    <section class="dashboard-section">
        <div class="section-heading">
            <div>
                <span class="section-index">07</span>
                <h3>Saha Ölçümleri</h3>
            </div>
        </div>

        <div class="table-scroll">
            <table class="analysis-table measurement-table">
                <thead>
                    <tr>
                        <th>Nokta</th>
                        <th>Sınıf</th>
                        <th>Yüzey °C</th>
                        <th>Hava °C</th>
                        <th>Nem %</th>
                        <th>Tarih</th>
                    </tr>
                </thead>
                <tbody id="measurement-table"></tbody>
            </table>
        </div>
    </section>

    <div class="dashboard-footer">
        Veriler saha ölçümlerine dayalıdır. İstatistiksel sonuçlar
        örneklem büyüklüğü ve ölçüm koşulları dikkate alınarak
        değerlendirilmelidir.
    </div>
`;

document.getElementById("map").appendChild(ndviPanel);

const ndviEnabledInput =
    document.getElementById("ndvi-enabled");

const fieldEnabledInput =
    document.getElementById("field-enabled");

const analysisStatus =
    document.getElementById("analysis-status");

const analysisDateInput =
    document.getElementById("analysis-date");

const surfaceFilterInput =
    document.getElementById("surface-filter");

const dashboardClose =
    document.getElementById("dashboard-close");

/* Paneli yeniden açma düğmesi */

const dashboardOpen = document.createElement("button");

dashboardOpen.id = "dashboard-open";
dashboardOpen.textContent = "Analiz Paneli";
dashboardOpen.type = "button";

document.getElementById("map").appendChild(dashboardOpen);

dashboardClose.addEventListener("click", () => {
    ndviPanel.classList.add("dashboard-hidden");
    dashboardOpen.classList.add("dashboard-open-visible");
});

dashboardOpen.addEventListener("click", () => {
    ndviPanel.classList.remove("dashboard-hidden");
    dashboardOpen.classList.remove("dashboard-open-visible");

    setTimeout(() => {
        renderAllCharts();
    }, 100);
});

/* =====================================================
   8. NDVI KATMANI
===================================================== */

function updateNdviLayer() {
    const requestId = ++ndviRequestId;

    if (ndviLayer) {
        map.removeLayer(ndviLayer);
        ndviLayer = null;
    }

    if (!ndviEnabled) {
        analysisStatus.textContent = "NDVI katmanı kapalı";
        return;
    }

    const date = getSelectedDate();

    if (!date) {
        analysisStatus.textContent = "Önce bir tarih seç.";
        return;
    }

    analysisStatus.textContent = `NDVI yükleniyor: ${date}`;

    ndviLayer = createGibsWmsLayer(
        NDVI_LAYER,
        date,
        getOpacity()
    );

    const currentLayer = ndviLayer;

    currentLayer.once("load", () => {
        if (requestId !== ndviRequestId) return;

        analysisStatus.textContent = `NDVI katmanı yüklendi: ${date}`;
    });

    currentLayer.on("tileerror", () => {
        if (requestId !== ndviRequestId) return;

        analysisStatus.textContent =
            "NDVI görüntüsü yüklenemedi. Tarihi veya bağlantıyı kontrol et.";
    });

    currentLayer.addTo(map);
}

/* =====================================================
   9. SAHA VERİLERİ
===================================================== */

const fieldSamples = [

    // 27 KASIM

    {
        id: "A1",
        surfaceType: "Yeşil Alan",
        date: "2026-11-27",
        humidity: 76,
        airTemp: 14.2,
        surfaceTemp: 10.1,
        coords: [41.0067935, 28.6367269]
    },
    {
        id: "A2",
        surfaceType: "Yeşil Alan",
        date: "2026-11-27",
        humidity: 79,
        airTemp: 14.5,
        surfaceTemp: 10.8,
        coords: [41.0027363, 28.6495851]
    },
    {
        id: "A3",
        surfaceType: "Yeşil Alan",
        date: "2026-11-27",
        humidity: 81,
        airTemp: 13.9,
        surfaceTemp: 9.7,
        coords: [40.9768437, 28.5968649]
    },
    {
        id: "B1",
        surfaceType: "Beton",
        date: "2026-11-27",
        humidity: 77,
        airTemp: 14.4,
        surfaceTemp: 12.4,
        coords: [40.9899350, 28.6285727]
    },
    {
        id: "B2",
        surfaceType: "Beton",
        date: "2026-11-27",
        humidity: 78,
        airTemp: 14.7,
        surfaceTemp: 13.1,
        coords: [41.0119154, 28.6511810]
    },
    {
        id: "B3",
        surfaceType: "Beton",
        date: "2026-11-27",
        humidity: 80,
        airTemp: 14.1,
        surfaceTemp: 12.8,
        coords: [40.9997280, 28.6437325]
    },
    {
        id: "C1",
        surfaceType: "Asfalt",
        date: "2026-11-27",
        humidity: 75,
        airTemp: 14.6,
        surfaceTemp: 13.5,
        coords: [41.0030430, 28.6260340]
    },
    {
        id: "C2",
        surfaceType: "Asfalt",
        date: "2026-11-27",
        humidity: 73,
        airTemp: 15.0,
        surfaceTemp: 14.2,
        coords: [41.0114479, 28.6421202]
    },
    {
        id: "C3",
        surfaceType: "Asfalt",
        date: "2026-11-27",
        humidity: 78,
        airTemp: 14.3,
        surfaceTemp: 13.8,
        coords: [40.9858895, 28.6488632]
    },

    // 28 KASIM

    {
        id: "A1",
        surfaceType: "Yeşil Alan",
        date: "2026-11-28",
        humidity: 78,
        airTemp: 16.8,
        surfaceTemp: 11.6,
        coords: [41.0067935, 28.6367269]
    },
    {
        id: "A2",
        surfaceType: "Yeşil Alan",
        date: "2026-11-28",
        humidity: 66,
        airTemp: 17.8,
        surfaceTemp: 11.6,
        coords: [41.0027363, 28.6495851]
    },
    {
        id: "A3",
        surfaceType: "Yeşil Alan",
        date: "2026-11-28",
        humidity: 69,
        airTemp: 17.9,
        surfaceTemp: 13.3,
        coords: [40.9768437, 28.5968649]
    },
    {
        id: "B1",
        surfaceType: "Beton",
        date: "2026-11-28",
        humidity: 71,
        airTemp: 18.9,
        surfaceTemp: 17.7,
        coords: [40.9899350, 28.6285727]
    },
    {
        id: "B2",
        surfaceType: "Beton",
        date: "2026-11-28",
        humidity: 73,
        airTemp: 18.1,
        surfaceTemp: 16.9,
        coords: [41.0119154, 28.6511810]
    },
    {
        id: "B3",
        surfaceType: "Beton",
        date: "2026-11-28",
        humidity: 78,
        airTemp: 16.5,
        surfaceTemp: 15.3,
        coords: [40.9997280, 28.6437325]
    },
    {
        id: "C1",
        surfaceType: "Asfalt",
        date: "2026-11-28",
        humidity: 78,
        airTemp: 17.2,
        surfaceTemp: 15.4,
        coords: [41.0030430, 28.6260340]
    },
    {
        id: "C2",
        surfaceType: "Asfalt",
        date: "2026-11-28",
        humidity: 60,
        airTemp: 20.8,
        surfaceTemp: 16.4,
        coords: [41.0114479, 28.6421202]
    },
    {
        id: "C3",
        surfaceType: "Asfalt",
        date: "2026-11-28",
        humidity: 82,
        airTemp: 16.1,
        surfaceTemp: 16.2,
        coords: [40.9858895, 28.6488632]
    },

    // 29 KASIM

    {
        id: "A1",
        surfaceType: "Yeşil Alan",
        date: "2026-11-29",
        humidity: 75,
        airTemp: 11.9,
        surfaceTemp: 4.8,
        coords: [41.0067935, 28.6367269]
    },
    {
        id: "A2",
        surfaceType: "Yeşil Alan",
        date: "2026-11-29",
        humidity: 86,
        airTemp: 12.6,
        surfaceTemp: 7.2,
        coords: [41.0027363, 28.6495851]
    },
    {
        id: "A3",
        surfaceType: "Yeşil Alan",
        date: "2026-11-29",
        humidity: 85,
        airTemp: 10.8,
        surfaceTemp: 6.9,
        coords: [40.9768437, 28.5968649]
    },
    {
        id: "B1",
        surfaceType: "Beton",
        date: "2026-11-29",
        humidity: 86,
        airTemp: 12.2,
        surfaceTemp: 3.3,
        coords: [40.9899350, 28.6285727]
    },
    {
        id: "B2",
        surfaceType: "Beton",
        date: "2026-11-29",
        humidity: 89,
        airTemp: 12.3,
        surfaceTemp: 9.3,
        coords: [41.0119154, 28.6511810]
    },
    {
        id: "B3",
        surfaceType: "Beton",
        date: "2026-11-29",
        humidity: 85,
        airTemp: 11.5,
        surfaceTemp: 9.0,
        coords: [40.9997280, 28.6437325]
    },
    {
        id: "C1",
        surfaceType: "Asfalt",
        date: "2026-11-29",
        humidity: 77,
        airTemp: 11.3,
        surfaceTemp: 6.4,
        coords: [41.0030430, 28.6260340]
    },
    {
        id: "C2",
        surfaceType: "Asfalt",
        date: "2026-11-29",
        humidity: 86,
        airTemp: 11.9,
        surfaceTemp: 11.2,
        coords: [41.0114479, 28.6421202]
    },
    {
        id: "C3",
        surfaceType: "Asfalt",
        date: "2026-11-29",
        humidity: 86,
        airTemp: 11.9,
        surfaceTemp: 7.0,
        coords: [40.9858895, 28.6488632]
    }
];

/* =====================================================
   10. VERİ FİLTRELEME
===================================================== */

function getFilteredSamples() {
    const date = analysisDateInput.value;
    const surface = surfaceFilterInput.value;

    return fieldSamples.filter(sample => {
        const dateMatch =
            date === "all" || sample.date === date;

        const surfaceMatch =
            surface === "all" ||
            sample.surfaceType === surface;

        return dateMatch && surfaceMatch;
    });
}

/* =====================================================
   11. TANIMLAYICI İSTATİSTİKLER
===================================================== */

function calculateDescriptiveStats(values) {
    if (!values.length) return null;

    return {
        n: values.length,
        mean: mean(values),
        sd: standardDeviation(values),
        min: Math.min(...values),
        max: Math.max(...values)
    };
}

function renderDescriptiveTable(samples) {
    const tbody = document.getElementById("descriptive-table");

    const classes = [
        "Yeşil Alan",
        "Beton",
        "Asfalt"
    ];

    tbody.innerHTML = classes.map(type => {
        const group = samples.filter(
            sample => sample.surfaceType === type
        );

        const stats = calculateDescriptiveStats(
            group.map(sample => sample.surfaceTemp)
        );

        if (!stats) {
            return `
                <tr>
                    <td>${type}</td>
                    <td colspan="5">Veri yok</td>
                </tr>
            `;
        }

        return `
            <tr>
                <td>${type}</td>
                <td>${stats.n}</td>
                <td>${formatNumber(stats.mean)}</td>
                <td>${formatNumber(stats.sd)}</td>
                <td>${formatNumber(stats.min)}</td>
                <td>${formatNumber(stats.max)}</td>
            </tr>
        `;
    }).join("");
}

/* =====================================================
   12. PEARSON KORELASYONU
===================================================== */

function pearsonCorrelation(data, xKey, yKey) {
    if (data.length < 2) return null;

    const xs = data.map(d => Number(d[xKey]));
    const ys = data.map(d => Number(d[yKey]));

    const meanX = mean(xs);
    const meanY = mean(ys);

    let numerator = 0;
    let denominatorX = 0;
    let denominatorY = 0;

    for (let i = 0; i < data.length; i++) {
        const dx = xs[i] - meanX;
        const dy = ys[i] - meanY;

        numerator += dx * dy;
        denominatorX += dx * dx;
        denominatorY += dy * dy;
    }

    const denominator =
        Math.sqrt(denominatorX * denominatorY);

    if (denominator === 0) return null;

    return numerator / denominator;
}

/* =====================================================
   13. SPEARMAN KORELASYONU
===================================================== */

function calculateRanks(values) {
    const sorted = values
        .map((value, index) => ({ value, index }))
        .sort((a, b) => a.value - b.value);

    const ranks = new Array(values.length);

    let i = 0;

    while (i < sorted.length) {
        let j = i;

        while (
            j + 1 < sorted.length &&
            sorted[j + 1].value === sorted[i].value
        ) {
            j++;
        }

        const averageRank = ((i + 1) + (j + 1)) / 2;

        for (let k = i; k <= j; k++) {
            ranks[sorted[k].index] = averageRank;
        }

        i = j + 1;
    }

    return ranks;
}

function spearmanCorrelation(data, xKey, yKey) {
    if (data.length < 2) return null;

    const xRanks = calculateRanks(
        data.map(d => Number(d[xKey]))
    );

    const yRanks = calculateRanks(
        data.map(d => Number(d[yKey]))
    );

    const rankedData = data.map((_, i) => ({
        x: xRanks[i],
        y: yRanks[i]
    }));

    return pearsonCorrelation(rankedData, "x", "y");
}

function renderCorrelation(samples) {
    const output = document.getElementById("correlation-output");

    const pairs = [
        {
            title: "Hava sıcaklığı – Yüzey sıcaklığı",
            x: "airTemp",
            y: "surfaceTemp"
        },
        {
            title: "Bağıl nem – Yüzey sıcaklığı",
            x: "humidity",
            y: "surfaceTemp"
        },
        {
            title: "Hava sıcaklığı – Bağıl nem",
            x: "airTemp",
            y: "humidity"
        }
    ];

    output.innerHTML = pairs.map(pair => {
        const pearson = pearsonCorrelation(
            samples,
            pair.x,
            pair.y
        );

        const spearman = spearmanCorrelation(
            samples,
            pair.x,
            pair.y
        );

        return `
            <div class="correlation-card">
                <strong>${pair.title}</strong>
                <div class="correlation-values">
                    <span>
                        Pearson
                        <b>${formatNumber(pearson, 3)}</b>
                    </span>
                    <span>
                        Spearman
                        <b>${formatNumber(spearman, 3)}</b>
                    </span>
                </div>
            </div>
        `;
    }).join("") || "Korelasyon için yeterli veri yok.";

    if (samples.length < 3) {
        output.innerHTML += `
            <p class="analysis-warning">
                Korelasyon sonuçları için örnek sayısı oldukça sınırlıdır.
            </p>
        `;
    }
}

/* =====================================================
   14. İSTATİSTİKSEL TESTLER
===================================================== */

function oneWayAnova(groups) {
    const validGroups = groups.filter(group => group.length > 0);

    if (validGroups.length < 2) return null;

    const allValues = validGroups.flat();
    const totalN = allValues.length;

    const grandMean = mean(allValues);

    let between = 0;
    let within = 0;

    for (const group of validGroups) {
        const groupMean = mean(group);

        between += group.length *
            Math.pow(groupMean - grandMean, 2);

        within += group.reduce(
            (sum, value) =>
                sum + Math.pow(value - groupMean, 2),
            0
        );
    }

    const dfBetween = validGroups.length - 1;
    const dfWithin = totalN - validGroups.length;

    if (dfWithin <= 0 || within === 0) return null;

    return {
        F: (between / dfBetween) / (within / dfWithin),
        dfBetween,
        dfWithin
    };
}

function kruskalWallis(groups) {
    const validGroups = groups.filter(group => group.length > 0);

    if (validGroups.length < 2) return null;

    const combined = [];

    validGroups.forEach((group, groupIndex) => {
        group.forEach(value => {
            combined.push({ value, groupIndex });
        });
    });

    combined.sort((a, b) => a.value - b.value);

    const ranks = new Array(combined.length);

    let i = 0;
    let tieCorrection = 0;

    while (i < combined.length) {
        let j = i;

        while (
            j + 1 < combined.length &&
            combined[j + 1].value === combined[i].value
        ) {
            j++;
        }

        const rank = ((i + 1) + (j + 1)) / 2;

        for (let k = i; k <= j; k++) {
            ranks[k] = rank;
        }

        const tieSize = j - i + 1;

        if (tieSize > 1) {
            tieCorrection += Math.pow(tieSize, 3) - tieSize;
        }

        i = j + 1;
    }

    const N = combined.length;
    const rankSums = validGroups.map(() => 0);

    combined.forEach((item, index) => {
        rankSums[item.groupIndex] += ranks[index];
    });

    let H = 0;

    validGroups.forEach((group, index) => {
        H += Math.pow(rankSums[index], 2) / group.length;
    });

    H = (12 / (N * (N + 1))) * H - 3 * (N + 1);

    const correction =
        1 - tieCorrection / (Math.pow(N, 3) - N);

    if (correction > 0) H /= correction;

    return {
        H,
        df: validGroups.length - 1
    };
}

/* =====================================================
   15. P DEĞERİ HESAPLAMALARI
===================================================== */

function logGamma(z) {
    const coefficients = [
        676.5203681218851,
        -1259.1392167224028,
        771.3234287776531,
        -176.6150291621406,
        12.507343278686905,
        -0.13857109526572012,
        9.9843695780195716e-6,
        1.5056327351493116e-7
    ];

    if (z < 0.5) {
        return Math.log(Math.PI) -
            Math.log(Math.sin(Math.PI * z)) -
            logGamma(1 - z);
    }

    z -= 1;

    let x = 0.99999999999980993;

    coefficients.forEach((c, i) => {
        x += c / (z + i + 1);
    });

    const t = z + coefficients.length - 0.5;

    return 0.5 * Math.log(2 * Math.PI) +
        (z + 0.5) * Math.log(t) -
        t + Math.log(x);
}

function regularizedGammaP(a, x) {
    if (x <= 0) return 0;

    const maxIterations = 200;
    const epsilon = 1e-14;

    if (x < a + 1) {
        let sum = 1 / a;
        let term = sum;
        let ap = a;

        for (let n = 1; n <= maxIterations; n++) {
            ap++;
            term *= x / ap;
            sum += term;

            if (Math.abs(term) < Math.abs(sum) * epsilon) break;
        }

        return sum *
            Math.exp(-x + a * Math.log(x) - logGamma(a));
    }

    let b = x + 1 - a;
    let c = 1e300;
    let d = 1 / b;
    let h = d;

    for (let i = 1; i <= maxIterations; i++) {
        const an = -i * (i - a);

        b += 2;
        d = an * d + b;

        if (Math.abs(d) < 1e-300) d = 1e-300;

        c = b + an / c;

        if (Math.abs(c) < 1e-300) c = 1e-300;

        d = 1 / d;

        const delta = d * c;
        h *= delta;

        if (Math.abs(delta - 1) < epsilon) break;
    }

    const q =
        Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;

    return 1 - q;
}

function chiSquarePValue(value, df) {
    if (value < 0 || df <= 0) return null;

    return 1 - regularizedGammaP(df / 2, value / 2);
}

/* =====================================================
   16. ANOVA P DEĞERİ
===================================================== */

function betaContinuedFraction(a, b, x) {
    const maxIterations = 200;
    const epsilon = 3e-14;
    const fpmin = 1e-300;

    const qab = a + b;
    const qap = a + 1;
    const qam = a - 1;

    let c = 1;
    let d = 1 - qab * x / qap;

    if (Math.abs(d) < fpmin) d = fpmin;

    d = 1 / d;

    let h = d;

    for (let m = 1; m <= maxIterations; m++) {
        const m2 = 2 * m;

        let aa =
            m * (b - m) * x /
            ((qam + m2) * (a + m2));

        d = 1 + aa * d;
        if (Math.abs(d) < fpmin) d = fpmin;

        c = 1 + aa / c;
        if (Math.abs(c) < fpmin) c = fpmin;

        d = 1 / d;
        h *= d * c;

        aa =
            -(a + m) * (qab + m) * x /
            ((a + m2) * (qap + m2));

        d = 1 + aa * d;
        if (Math.abs(d) < fpmin) d = fpmin;

        c = 1 + aa / c;
        if (Math.abs(c) < fpmin) c = fpmin;

        d = 1 / d;

        const delta = d * c;
        h *= delta;

        if (Math.abs(delta - 1) < epsilon) break;
    }

    return h;
}

function regularizedBeta(x, a, b) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;

    const bt = Math.exp(
        logGamma(a + b) -
        logGamma(a) -
        logGamma(b) +
        a * Math.log(x) +
        b * Math.log(1 - x)
    );

    if (x < (a + 1) / (a + b + 2)) {
        return bt * betaContinuedFraction(a, b, x) / a;
    }

    return 1 -
        bt * betaContinuedFraction(b, a, 1 - x) / b;
}

function fDistributionPValue(F, df1, df2) {
    if (!Number.isFinite(F) || F < 0) return null;

    const x = (df1 * F) / (df1 * F + df2);

    return 1 - regularizedBeta(
        x,
        df1 / 2,
        df2 / 2
    );
}

/* =====================================================
   17. TEST SONUÇLARININ GÖSTERİLMESİ
===================================================== */

function renderStatisticalTests(samples) {
    const output = document.getElementById("test-output");

    const classes = [
        "Yeşil Alan",
        "Beton",
        "Asfalt"
    ];

    const groups = classes.map(type =>
        samples
            .filter(sample => sample.surfaceType === type)
            .map(sample => sample.surfaceTemp)
    );

    const anova = oneWayAnova(groups);
    const kw = kruskalWallis(groups);

    let html = "";

    if (anova) {
        const p = fDistributionPValue(
            anova.F,
            anova.dfBetween,
            anova.dfWithin
        );

        html += `
            <div class="test-card">
                <strong>Tek Yönlü ANOVA</strong>
                <div class="test-result">
                    <span>F değeri</span>
                    <b>${formatNumber(anova.F, 4)}</b>
                </div>
                <div class="test-result">
                    <span>Serbestlik dereceleri</span>
                    <b>${anova.dfBetween}, ${anova.dfWithin}</b>
                </div>
                <div class="test-result">
                    <span>p değeri</span>
                    <b>${formatNumber(p, 5)}</b>
                </div>
                <p>
                    ANOVA, sınıfların ortalama yüzey sıcaklıklarını
                    karşılaştırır. Normal dağılım ve varyans
                    homojenliği varsayımları ayrıca değerlendirilmelidir.
                </p>
            </div>
        `;
    }

    if (kw) {
        const p = chiSquarePValue(kw.H, kw.df);

        html += `
            <div class="test-card">
                <strong>Kruskal–Wallis</strong>
                <div class="test-result">
                    <span>H değeri</span>
                    <b>${formatNumber(kw.H, 4)}</b>
                </div>
                <div class="test-result">
                    <span>Serbestlik derecesi</span>
                    <b>${kw.df}</b>
                </div>
                <div class="test-result">
                    <span>p değeri</span>
                    <b>${formatNumber(p, 5)}</b>
                </div>
                <p>
                    Bu test grupların dağılımlarını karşılaştıran
                    parametrik olmayan bir yöntemdir.
                </p>
            </div>
        `;
    }

    if (!html) {
        html = "İstatistiksel testler için yeterli veri bulunmuyor.";
    }

    html += `
        <p class="analysis-warning">
            Her sınıfta az sayıda ölçüm bulunduğundan test sonuçları
            keşifsel olarak değerlendirilmelidir. p değeri tek başına
            bilimsel sonucun gücünü veya pratik önemini göstermez.
        </p>
    `;

    output.innerHTML = html;
}

/* =====================================================
   18. KPI GÖSTERGESİ
===================================================== */

function renderKpis(samples) {
    const surfaceValues = samples.map(x => x.surfaceTemp);
    const airValues = samples.map(x => x.airTemp);
    const humidityValues = samples.map(x => x.humidity);

    document.getElementById("kpi-count").textContent =
        samples.length;

    document.getElementById("kpi-surface").textContent =
        samples.length ? formatNumber(mean(surfaceValues)) : "—";

    document.getElementById("kpi-air").textContent =
        samples.length ? formatNumber(mean(airValues)) : "—";

    document.getElementById("kpi-humidity").textContent =
        samples.length ? formatNumber(mean(humidityValues)) : "—";
}

/* =====================================================
   19. YÜZEY SINIFI GRAFİĞİ
===================================================== */

function drawSurfaceChart(samples) {
    const canvas = document.getElementById("surface-chart");
    const ctx = canvas.getContext("2d");

    const width = canvas.clientWidth;
    const height = 250;
    const dpr = window.devicePixelRatio || 1;

    canvas.width = width * dpr;
    canvas.height = height * dpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, width, height);

    const classes = [
        { name: "Yeşil Alan", color: "#16a34a" },
        { name: "Beton", color: "#64748b" },
        { name: "Asfalt", color: "#e76f51" }
    ];

    const averages = classes.map(item => {
        const values = samples
            .filter(x => x.surfaceType === item.name)
            .map(x => x.surfaceTemp);

        return {
            ...item,
            value: mean(values)
        };
    });

    if (!samples.length) {
        ctx.fillStyle = "#64748b";
        ctx.font = "14px Arial";
        ctx.fillText("Veri bulunmuyor", 15, 35);
        return;
    }

    const left = 35;
    const right = 20;
    const top = 20;
    const bottom = 45;

    const chartWidth = width - left - right;
    const chartHeight = height - top - bottom;

    const maxValue = Math.max(
        5,
        ...averages.map(x => x.value ?? 0)
    ) * 1.2;

    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;

    for (let i = 0; i <= 4; i++) {
        const y = top + chartHeight * i / 4;

        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(width - right, y);
        ctx.stroke();

        ctx.fillStyle = "#64748b";
        ctx.font = "11px Arial";

        ctx.fillText(
            formatNumber(maxValue * (1 - i / 4), 0),
            3,
            y + 4
        );
    }

    const barWidth = Math.min(55, chartWidth / 7);
    const slotWidth = chartWidth / 3;

    averages.forEach((item, index) => {
        if (item.value === null) return;

        const barHeight = item.value / maxValue * chartHeight;

        const x =
            left + slotWidth * index +
            (slotWidth - barWidth) / 2;

        const y = top + chartHeight - barHeight;

        ctx.fillStyle = item.color;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 5);
        ctx.fill();

        ctx.fillStyle = "#1e293b";
        ctx.font = "bold 12px Arial";
        ctx.textAlign = "center";

        ctx.fillText(
            formatNumber(item.value),
            x + barWidth / 2,
            y - 8
        );

        ctx.font = "11px Arial";
        ctx.fillStyle = "#475569";

        ctx.fillText(
            item.name,
            x + barWidth / 2,
            height - 15
        );
    });

    ctx.textAlign = "left";
}

/* =====================================================
   20. GÜNLÜK GRAFİK
===================================================== */

function drawDailyChart() {
    const canvas = document.getElementById("daily-chart");
    const ctx = canvas.getContext("2d");

    const width = canvas.clientWidth;
    const height = 250;
    const dpr = window.devicePixelRatio || 1;

    canvas.width = width * dpr;
    canvas.height = height * dpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, width, height);

    const dates = [
        "2026-11-27",
        "2026-11-28",
        "2026-11-29"
    ];

    const surface = surfaceFilterInput.value;

    const values = dates.map(date => {
        const samples = fieldSamples.filter(x =>
            x.date === date &&
            (surface === "all" || x.surfaceType === surface)
        );

        return mean(samples.map(x => x.surfaceTemp));
    });

    if (values.every(value => value === null)) {
        ctx.fillStyle = "#64748b";
        ctx.font = "14px Arial";
        ctx.fillText("Veri bulunmuyor", 15, 35);
        return;
    }

    const valid = values.filter(x => x !== null);
    const min = Math.min(0, ...valid);
    const max = Math.max(1, ...valid) * 1.2;

    const left = 40;
    const right = 20;
    const top = 20;
    const bottom = 40;

    const chartWidth = width - left - right;
    const chartHeight = height - top - bottom;

    ctx.strokeStyle = "#e2e8f0";

    for (let i = 0; i <= 4; i++) {
        const y = top + chartHeight * i / 4;

        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(width - right, y);
        ctx.stroke();
    }

    const points = values.map((value, index) => ({
        x: left + chartWidth * index / 2,
        y: value === null
            ? null
            : top + chartHeight -
                ((value - min) / (max - min)) * chartHeight,
        value
    }));

    ctx.strokeStyle = "#e76f51";
    ctx.lineWidth = 3;
    ctx.beginPath();

    let started = false;

    points.forEach(point => {
        if (point.y === null) {
            started = false;
            return;
        }

        if (!started) {
            ctx.moveTo(point.x, point.y);
            started = true;
        } else {
            ctx.lineTo(point.x, point.y);
        }
    });

    ctx.stroke();

    points.forEach((point, index) => {
        if (point.y === null) return;

        ctx.fillStyle = "#e76f51";
        ctx.beginPath();
        ctx.arc(point.x, point.y, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#1e293b";
        ctx.font = "bold 11px Arial";
        ctx.textAlign = "center";

        ctx.fillText(
            formatNumber(point.value),
            point.x,
            point.y - 12
        );

        ctx.fillStyle = "#64748b";
        ctx.font = "11px Arial";

        ctx.fillText(
            `${27 + index} Kasım`,
            point.x,
            height - 13
        );
    });

    ctx.textAlign = "left";
}

/* =====================================================
   21. ÖLÇÜM TABLOSU
===================================================== */

function renderMeasurementTable(samples) {
    const tbody = document.getElementById("measurement-table");

    tbody.innerHTML = samples.map(sample => `
        <tr>
            <td><strong>${sample.id}</strong></td>
            <td>${sample.surfaceType}</td>
            <td>${formatNumber(sample.surfaceTemp)}</td>
            <td>${formatNumber(sample.airTemp)}</td>
            <td>${formatNumber(sample.humidity, 0)}</td>
            <td>${sample.date.slice(5).replace("-", "/")}</td>
        </tr>
    `).join("");

    if (!samples.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6">Seçilen filtrelere uygun kayıt yok.</td>
            </tr>
        `;
    }
}

/* =====================================================
   22. TÜM ANALİZLERİ GÜNCELLE
===================================================== */

function updateStatistics() {
    const samples = getFilteredSamples();

    renderKpis(samples);
    renderDescriptiveTable(samples);
    renderCorrelation(samples);
    renderStatisticalTests(samples);
    renderMeasurementTable(samples);

    drawSurfaceChart(samples);
    drawDailyChart();

    analysisStatus.textContent =
        `${samples.length} kayıt analiz edildi.`;
}

function renderAllCharts() {
    const samples = getFilteredSamples();

    drawSurfaceChart(samples);
    drawDailyChart();
}

/* =====================================================
   23. SAHA NOKTALARI
===================================================== */

const fieldLayer = L.layerGroup();

function createFieldMarkers() {
    fieldLayer.clearLayers();

    const samples = getFilteredSamples();

    samples.forEach(sample => {
        const color =
            sample.surfaceType === "Yeşil Alan"
                ? "#16a34a"
                : sample.surfaceType === "Beton"
                    ? "#64748b"
                    : "#dc2626";

        const marker = L.circleMarker(sample.coords, {
            radius: 9,
            color: "#ffffff",
            weight: 2,
            fillColor: color,
            fillOpacity: 0.95
        });

        marker.bindPopup(`
            <div class="field-popup">
                <h3>${sample.id}</h3>
                <strong>Yüzey:</strong> ${sample.surfaceType}<br>
                <strong>Hava sıcaklığı:</strong> ${sample.airTemp} °C<br>
                <strong>Yüzey sıcaklığı:</strong> ${sample.surfaceTemp} °C<br>
                <strong>Bağıl nem:</strong> %${sample.humidity}<br>
                <strong>Tarih:</strong> ${sample.date}<br>
                <hr>
                <small>
                    ${sample.coords[0]}, ${sample.coords[1]}
                </small>
            </div>
        `);

        fieldLayer.addLayer(marker);
    });

    if (fieldMarkersVisible) {
        fieldLayer.addTo(map);
    } else {
        map.removeLayer(fieldLayer);
    }
}

/* =====================================================
   24. FİLTRELER
===================================================== */

function refreshFieldAnalysis() {
    createFieldMarkers();
    updateStatistics();
}

analysisDateInput.addEventListener(
    "change",
    refreshFieldAnalysis
);

surfaceFilterInput.addEventListener(
    "change",
    refreshFieldAnalysis
);

/* =====================================================
   25. TARİH DEĞİŞİKLİĞİ
===================================================== */

dateInput?.addEventListener("change", () => {
    updateLstLayer();

    if (ndviEnabled) {
        updateNdviLayer();
    }
});

/* =====================================================
   26. LST KONTROLLERİ
===================================================== */

lstEnabledInput?.addEventListener(
    "change",
    updateLstLayer
);

periodInput?.addEventListener(
    "change",
    updateLstLayer
);

/* =====================================================
   27. NDVI KONTROLLERİ
===================================================== */

ndviEnabledInput.addEventListener("change", () => {
    ndviEnabled = ndviEnabledInput.checked;
    updateNdviLayer();
});

/* =====================================================
   28. OPACITY
===================================================== */

opacityInput?.addEventListener("input", () => {
    const opacity = getOpacity();

    if (opacityValue) {
        opacityValue.textContent = `%${opacityInput.value}`;
    }

    if (lstLayer) {
        lstLayer.setOpacity(opacity);
    }

    if (ndviLayer) {
        ndviLayer.setOpacity(opacity);
    }
});

/* =====================================================
   29. SAHA NOKTALARI KONTROLÜ
===================================================== */

fieldEnabledInput.addEventListener("change", () => {
    fieldMarkersVisible = fieldEnabledInput.checked;

    if (fieldMarkersVisible) {
        fieldLayer.addTo(map);
    } else {
        map.removeLayer(fieldLayer);
    }
});

/* =====================================================
   30. HARİTA KONTROL BUTONLARI
===================================================== */

const settingsButtons =
    document.querySelectorAll(".settings-btn");

settingsButtons.forEach((button, index) => {
    button.addEventListener("click", () => {
        if (index === 0) {
            if (map.hasLayer(osmLayer)) {
                map.removeLayer(osmLayer);
            } else {
                osmLayer.addTo(map);
            }
        }

        if (index === 1) {
            const legend =
                document.querySelector(".mini-legend");

            if (legend) {
                legend.style.display =
                    legend.style.display === "none"
                        ? ""
                        : "none";
            }
        }

        if (index === 2) {
            dateInput?.focus();
        }
    });
});

/* =====================================================
   31. EKRAN BOYUTU
===================================================== */

let resizeTimeout;

window.addEventListener("resize", () => {
    clearTimeout(resizeTimeout);

    resizeTimeout = setTimeout(() => {
        map.invalidateSize();
        renderAllCharts();
    }, 150);
});

/* =====================================================
   32. BAŞLANGIÇ
===================================================== */

if (opacityValue && opacityInput) {
    opacityValue.textContent = `%${opacityInput.value}`;
}

createFieldMarkers();
updateStatistics();

console.log("KIA başlatıldı.");
console.log("Toplam saha kaydı:", fieldSamples.length);
console.log("27 Kasım:", fieldSamples.filter(x => x.date === "2026-11-27").length);
console.log("28 Kasım:", fieldSamples.filter(x => x.date === "2026-11-28").length);
console.log("29 Kasım:", fieldSamples.filter(x => x.date === "2026-11-29").length);
=======

import L from "leaflet";
import "leaflet/dist/leaflet.css";

/* =====================================================
   1. NASA GIBS AYARLARI
===================================================== */

const GIBS_WMS_URL =
    "https://gibs.earthdata.nasa.gov/wms/epsg3857/best/wms.cgi";

const LST_LAYERS = {
    Day: "MODIS_Terra_Land_Surface_Temp_Day",
    Night: "MODIS_Terra_Land_Surface_Temp_Night"
};

const NDVI_LAYER = "MODIS_Terra_NDVI_8Day";

/* =====================================================
   2. HTML ELEMANLARI
===================================================== */

const dateInput = document.getElementById("lst-date");
const periodInput = document.getElementById("lst-period");
const opacityInput = document.getElementById("lst-opacity");
const opacityValue = document.getElementById("lst-opacity-value");
const lstEnabledInput = document.getElementById("lst-enabled");
const lstStatus = document.getElementById("lst-status");

/* =====================================================
   3. HARİTA VE BEYLİKDÜZÜ SINIRI
===================================================== */

// Haritayı oluştur
const map = L.map("map", {
    center: [41.0015, 28.6417],
    zoom: 13,
    minZoom: 11,
    maxZoom: 18,
    zoomControl: true
});

// OpenStreetMap altlığı
const osmLayer = L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19
    }
).addTo(map);

// Ölçek göstergesi
L.control.scale({
    imperial: false
}).addTo(map);

// Beylikdüzü sınır katmanı
let beylikduzuBoundary = null;

async function loadBeylikduzuBoundary() {
    try {
        const response = await fetch("./data/ilce_geojson.json");

        if (!response.ok) {
            throw new Error(
                `GeoJSON yüklenemedi. HTTP: ${response.status}`
            );
        }

        const geojson = await response.json();

        if (!Array.isArray(geojson.features)) {
            throw new Error(
                "Dosya geçerli bir GeoJSON FeatureCollection değil."
            );
        }

        // Türkçe karakterleri dikkate alarak ilçe adını bul
        const normalize = value =>
            String(value)
                .trim()
                .toLocaleLowerCase("tr-TR");

const feature = geojson.features.find(item => {
    const properties = item.properties || {};
    const address = properties.address || {};

    return (
        normalize(address.town || "") === "beylikdüzü" ||
        normalize(properties.display_name || "").startsWith("beylikdüzü")
    );
});

        if (!feature) {
            console.error(
                "GeoJSON özellikleri:",
                geojson.features.slice(0, 3).map(f => f.properties)
            );

            throw new Error(
                "Beylikdüzü ilçesi GeoJSON içerisinde bulunamadı."
            );
        }

        // Yalnızca Beylikdüzü geometrisini ekle
        beylikduzuBoundary = L.geoJSON(feature, {
            style: {
    color: "#34495e",
    weight: 1.2,
    opacity: 0.85,
    fillColor: "#647f9b",
    fillOpacity: 0.025
},
            interactive: false
        }).addTo(map);

        // Gerçek ilçe geometrisinin sınırlarını al
        const bounds = beylikduzuBoundary.getBounds();

        if (!bounds.isValid()) {
            throw new Error(
                "Beylikdüzü geometrisinin koordinatları geçersiz."
            );
        }

        // Kamerayı ilçe sınırlarına odakla
        map.fitBounds(bounds, {
            padding: [25, 25],
            maxZoom: 14,
            animate: false
        });

        // Haritanın hareket alanını sınırlandır
        map.setMaxBounds(bounds.pad(0.08));
        map.options.maxBoundsViscosity = 1.0;

        console.log("Beylikdüzü sınırı başarıyla yüklendi.");
        console.log("İlçe sınırları:", bounds);

    } catch (error) {
        console.error(
            "Beylikdüzü sınırı yüklenirken hata:",
            error
        );
    }
}

// Harita oluşturulduktan sonra sınırı yükle
loadBeylikduzuBoundary();



/* =====================================================
   4. KATMAN DEĞİŞKENLERİ
===================================================== */

let lstLayer = null;
let ndviLayer = null;

let ndviEnabled = false;
let fieldMarkersVisible = true;

let ndviRequestId = 0;
let lstRequestId = 0;

/* =====================================================
   5. YARDIMCI FONKSİYONLAR
===================================================== */

function getSelectedDate() {
    return dateInput?.value || "";
}

function getOpacity() {
    return Number(opacityInput?.value ?? 80) / 100;
}

function mean(values) {
    if (!values.length) return null;

    return values.reduce((a, b) => a + b, 0) / values.length;
}

function standardDeviation(values) {
    if (values.length < 2) return 0;

    const average = mean(values);

    const variance = values.reduce(
        (sum, value) => sum + Math.pow(value - average, 2),
        0
    ) / (values.length - 1);

    return Math.sqrt(variance);
}

function formatNumber(value, digits = 2) {
    return Number.isFinite(value)
        ? value.toFixed(digits).replace(".", ",")
        : "—";
}

function createGibsWmsLayer(layerName, date, opacity) {
    return L.tileLayer.wms(GIBS_WMS_URL, {
        layers: layerName,
        styles: "",
        format: "image/png",
        transparent: true,
        version: "1.1.1",
        time: date,
        opacity,
        attribution: "NASA EOSDIS GIBS",
        tiled: true
    });
}

/* =====================================================
   6. LST KATMANI
===================================================== */

function updateLstLayer() {
    const requestId = ++lstRequestId;

    if (lstLayer) {
        map.removeLayer(lstLayer);
        lstLayer = null;
    }

    if (!lstEnabledInput?.checked) {
        if (lstStatus) lstStatus.textContent = "Katman kapalı";
        return;
    }

    const date = getSelectedDate();

    if (!date) {
        if (lstStatus) lstStatus.textContent = "Lütfen tarih seç.";
        return;
    }

    const period = periodInput?.value || "Day";
    const layerName = LST_LAYERS[period];

    if (!layerName) {
        lstStatus.textContent = "Geçersiz ölçüm zamanı.";
        return;
    }

    lstLayer = createGibsWmsLayer(
        layerName,
        date,
        getOpacity()
    );

    const currentLayer = lstLayer;

    lstStatus.textContent = "LST görüntüsü yükleniyor...";

    currentLayer.once("load", () => {
        if (requestId !== lstRequestId) return;
        lstStatus.textContent = "LST katmanı yüklendi.";
    });

    currentLayer.on("tileerror", () => {
        if (requestId !== lstRequestId) return;

        lstStatus.textContent =
            "Görüntü yüklenemedi. Tarihi veya bağlantıyı kontrol et.";
    });

    currentLayer.addTo(map);
}

/* =====================================================
   7. ANALİZ PANELİ
===================================================== */

const ndviPanel = document.createElement("div");

ndviPanel.id = "analysis-dashboard";

ndviPanel.innerHTML = `
    <div class="dashboard-header">
        <div>
            <span class="dashboard-eyebrow">BEYLİKDÜZÜ / VERİ ANALİZİ</span>
            <h2>Analiz Paneli</h2>
            <p>Saha ölçümleri ve istatistiksel değerlendirme</p>
        </div>

        <button id="dashboard-close" aria-label="Paneli kapat">
            &times;
        </button>
    </div>

    <div class="dashboard-controls">

        <div class="dashboard-control">
            <label for="analysis-date">Analiz tarihi</label>
            <select id="analysis-date">
                <option value="all">Tüm tarihler</option>
                <option value="2026-11-27">27 Kasım 2026</option>
                <option value="2026-11-28">28 Kasım 2026</option>
                <option value="2026-11-29">29 Kasım 2026</option>
            </select>
        </div>

        <div class="dashboard-control">
            <label for="surface-filter">Arazi örtüsü</label>
            <select id="surface-filter">
                <option value="all">Tüm sınıflar</option>
                <option value="Yeşil Alan">Yeşil Alan</option>
                <option value="Beton">Beton</option>
                <option value="Asfalt">Asfalt</option>
            </select>
        </div>

    </div>

    <div class="dashboard-toggles">
        <label>
            <input type="checkbox" id="ndvi-enabled">
            NDVI katmanını göster
        </label>

        <label>
            <input type="checkbox" id="field-enabled" checked>
            Saha noktalarını göster
        </label>
    </div>

    <div id="analysis-status" class="analysis-status">
        Analiz hazırlanıyor...
    </div>

    <section class="dashboard-section">
        <div class="section-heading">
            <div>
                <span class="section-index">01</span>
                <h3>Genel Bakış</h3>
            </div>
        </div>

        <div class="kpi-grid">
            <div class="kpi-card">
                <span>Ölçüm sayısı</span>
                <strong id="kpi-count">—</strong>
                <small>Seçili kayıtlar</small>
            </div>

            <div class="kpi-card">
                <span>Ort. yüzey sıcaklığı</span>
                <strong id="kpi-surface">—</strong>
                <small>°C</small>
            </div>

            <div class="kpi-card">
                <span>Ort. hava sıcaklığı</span>
                <strong id="kpi-air">—</strong>
                <small>°C</small>
            </div>

            <div class="kpi-card">
                <span>Ort. bağıl nem</span>
                <strong id="kpi-humidity">—</strong>
                <small>%</small>
            </div>
        </div>
    </section>

    <section class="dashboard-section">
        <div class="section-heading">
            <div>
                <span class="section-index">02</span>
                <h3>Yüzey Sıcaklığı</h3>
            </div>
        </div>

        <p class="section-description">
            Arazi örtüsü sınıflarına göre ortalama yüzey sıcaklığı
        </p>

        <canvas id="surface-chart"></canvas>
    </section>

    <section class="dashboard-section">
        <div class="section-heading">
            <div>
                <span class="section-index">03</span>
                <h3>Zamansal Değişim</h3>
            </div>
        </div>

        <p class="section-description">
            Günlere göre ortalama yüzey sıcaklığı
        </p>

        <canvas id="daily-chart"></canvas>
    </section>

    <section class="dashboard-section">
        <div class="section-heading">
            <div>
                <span class="section-index">04</span>
                <h3>Tanımlayıcı İstatistikler</h3>
            </div>
        </div>

        <div class="table-scroll">
            <table class="analysis-table">
                <thead>
                    <tr>
                        <th>Sınıf</th>
                        <th>n</th>
                        <th>Ort.</th>
                        <th>SS</th>
                        <th>Min.</th>
                        <th>Maks.</th>
                    </tr>
                </thead>
                <tbody id="descriptive-table"></tbody>
            </table>
        </div>
    </section>

    <section class="dashboard-section">
        <div class="section-heading">
            <div>
                <span class="section-index">05</span>
                <h3>Korelasyon Analizi</h3>
            </div>
        </div>

        <div id="correlation-output"></div>
    </section>

    <section class="dashboard-section">
        <div class="section-heading">
            <div>
                <span class="section-index">06</span>
                <h3>İstatistiksel Testler</h3>
            </div>
        </div>

        <div id="test-output"></div>
    </section>

    <section class="dashboard-section">
        <div class="section-heading">
            <div>
                <span class="section-index">07</span>
                <h3>Saha Ölçümleri</h3>
            </div>
        </div>

        <div class="table-scroll">
            <table class="analysis-table measurement-table">
                <thead>
                    <tr>
                        <th>Nokta</th>
                        <th>Sınıf</th>
                        <th>Yüzey °C</th>
                        <th>Hava °C</th>
                        <th>Nem %</th>
                        <th>Tarih</th>
                    </tr>
                </thead>
                <tbody id="measurement-table"></tbody>
            </table>
        </div>
    </section>

    <div class="dashboard-footer">
        Veriler saha ölçümlerine dayalıdır. İstatistiksel sonuçlar
        örneklem büyüklüğü ve ölçüm koşulları dikkate alınarak
        değerlendirilmelidir.
    </div>
`;

document.getElementById("map").appendChild(ndviPanel);

const ndviEnabledInput =
    document.getElementById("ndvi-enabled");

const fieldEnabledInput =
    document.getElementById("field-enabled");

const analysisStatus =
    document.getElementById("analysis-status");

const analysisDateInput =
    document.getElementById("analysis-date");

const surfaceFilterInput =
    document.getElementById("surface-filter");

const dashboardClose =
    document.getElementById("dashboard-close");

/* Paneli yeniden açma düğmesi */

const dashboardOpen = document.createElement("button");

dashboardOpen.id = "dashboard-open";
dashboardOpen.textContent = "Analiz Paneli";
dashboardOpen.type = "button";

document.getElementById("map").appendChild(dashboardOpen);

dashboardClose.addEventListener("click", () => {
    ndviPanel.classList.add("dashboard-hidden");
    dashboardOpen.classList.add("dashboard-open-visible");
});

dashboardOpen.addEventListener("click", () => {
    ndviPanel.classList.remove("dashboard-hidden");
    dashboardOpen.classList.remove("dashboard-open-visible");

    setTimeout(() => {
        renderAllCharts();
    }, 100);
});

/* =====================================================
   8. NDVI KATMANI
===================================================== */

function updateNdviLayer() {
    const requestId = ++ndviRequestId;

    if (ndviLayer) {
        map.removeLayer(ndviLayer);
        ndviLayer = null;
    }

    if (!ndviEnabled) {
        analysisStatus.textContent = "NDVI katmanı kapalı";
        return;
    }

    const date = getSelectedDate();

    if (!date) {
        analysisStatus.textContent = "Önce bir tarih seç.";
        return;
    }

    analysisStatus.textContent = `NDVI yükleniyor: ${date}`;

    ndviLayer = createGibsWmsLayer(
        NDVI_LAYER,
        date,
        getOpacity()
    );

    const currentLayer = ndviLayer;

    currentLayer.once("load", () => {
        if (requestId !== ndviRequestId) return;

        analysisStatus.textContent = `NDVI katmanı yüklendi: ${date}`;
    });

    currentLayer.on("tileerror", () => {
        if (requestId !== ndviRequestId) return;

        analysisStatus.textContent =
            "NDVI görüntüsü yüklenemedi. Tarihi veya bağlantıyı kontrol et.";
    });

    currentLayer.addTo(map);
}

/* =====================================================
   9. SAHA VERİLERİ
===================================================== */

const fieldSamples = [

    // 27 KASIM

    {
        id: "A1",
        surfaceType: "Yeşil Alan",
        date: "2026-11-27",
        humidity: 76,
        airTemp: 14.2,
        surfaceTemp: 10.1,
        coords: [41.0067935, 28.6367269]
    },
    {
        id: "A2",
        surfaceType: "Yeşil Alan",
        date: "2026-11-27",
        humidity: 79,
        airTemp: 14.5,
        surfaceTemp: 10.8,
        coords: [41.0027363, 28.6495851]
    },
    {
        id: "A3",
        surfaceType: "Yeşil Alan",
        date: "2026-11-27",
        humidity: 81,
        airTemp: 13.9,
        surfaceTemp: 9.7,
        coords: [40.9768437, 28.5968649]
    },
    {
        id: "B1",
        surfaceType: "Beton",
        date: "2026-11-27",
        humidity: 77,
        airTemp: 14.4,
        surfaceTemp: 12.4,
        coords: [40.9899350, 28.6285727]
    },
    {
        id: "B2",
        surfaceType: "Beton",
        date: "2026-11-27",
        humidity: 78,
        airTemp: 14.7,
        surfaceTemp: 13.1,
        coords: [41.0119154, 28.6511810]
    },
    {
        id: "B3",
        surfaceType: "Beton",
        date: "2026-11-27",
        humidity: 80,
        airTemp: 14.1,
        surfaceTemp: 12.8,
        coords: [40.9997280, 28.6437325]
    },
    {
        id: "C1",
        surfaceType: "Asfalt",
        date: "2026-11-27",
        humidity: 75,
        airTemp: 14.6,
        surfaceTemp: 13.5,
        coords: [41.0030430, 28.6260340]
    },
    {
        id: "C2",
        surfaceType: "Asfalt",
        date: "2026-11-27",
        humidity: 73,
        airTemp: 15.0,
        surfaceTemp: 14.2,
        coords: [41.0114479, 28.6421202]
    },
    {
        id: "C3",
        surfaceType: "Asfalt",
        date: "2026-11-27",
        humidity: 78,
        airTemp: 14.3,
        surfaceTemp: 13.8,
        coords: [40.9858895, 28.6488632]
    },

    // 28 KASIM

    {
        id: "A1",
        surfaceType: "Yeşil Alan",
        date: "2026-11-28",
        humidity: 78,
        airTemp: 16.8,
        surfaceTemp: 11.6,
        coords: [41.0067935, 28.6367269]
    },
    {
        id: "A2",
        surfaceType: "Yeşil Alan",
        date: "2026-11-28",
        humidity: 66,
        airTemp: 17.8,
        surfaceTemp: 11.6,
        coords: [41.0027363, 28.6495851]
    },
    {
        id: "A3",
        surfaceType: "Yeşil Alan",
        date: "2026-11-28",
        humidity: 69,
        airTemp: 17.9,
        surfaceTemp: 13.3,
        coords: [40.9768437, 28.5968649]
    },
    {
        id: "B1",
        surfaceType: "Beton",
        date: "2026-11-28",
        humidity: 71,
        airTemp: 18.9,
        surfaceTemp: 17.7,
        coords: [40.9899350, 28.6285727]
    },
    {
        id: "B2",
        surfaceType: "Beton",
        date: "2026-11-28",
        humidity: 73,
        airTemp: 18.1,
        surfaceTemp: 16.9,
        coords: [41.0119154, 28.6511810]
    },
    {
        id: "B3",
        surfaceType: "Beton",
        date: "2026-11-28",
        humidity: 78,
        airTemp: 16.5,
        surfaceTemp: 15.3,
        coords: [40.9997280, 28.6437325]
    },
    {
        id: "C1",
        surfaceType: "Asfalt",
        date: "2026-11-28",
        humidity: 78,
        airTemp: 17.2,
        surfaceTemp: 15.4,
        coords: [41.0030430, 28.6260340]
    },
    {
        id: "C2",
        surfaceType: "Asfalt",
        date: "2026-11-28",
        humidity: 60,
        airTemp: 20.8,
        surfaceTemp: 16.4,
        coords: [41.0114479, 28.6421202]
    },
    {
        id: "C3",
        surfaceType: "Asfalt",
        date: "2026-11-28",
        humidity: 82,
        airTemp: 16.1,
        surfaceTemp: 16.2,
        coords: [40.9858895, 28.6488632]
    },

    // 29 KASIM

    {
        id: "A1",
        surfaceType: "Yeşil Alan",
        date: "2026-11-29",
        humidity: 75,
        airTemp: 11.9,
        surfaceTemp: 4.8,
        coords: [41.0067935, 28.6367269]
    },
    {
        id: "A2",
        surfaceType: "Yeşil Alan",
        date: "2026-11-29",
        humidity: 86,
        airTemp: 12.6,
        surfaceTemp: 7.2,
        coords: [41.0027363, 28.6495851]
    },
    {
        id: "A3",
        surfaceType: "Yeşil Alan",
        date: "2026-11-29",
        humidity: 85,
        airTemp: 10.8,
        surfaceTemp: 6.9,
        coords: [40.9768437, 28.5968649]
    },
    {
        id: "B1",
        surfaceType: "Beton",
        date: "2026-11-29",
        humidity: 86,
        airTemp: 12.2,
        surfaceTemp: 3.3,
        coords: [40.9899350, 28.6285727]
    },
    {
        id: "B2",
        surfaceType: "Beton",
        date: "2026-11-29",
        humidity: 89,
        airTemp: 12.3,
        surfaceTemp: 9.3,
        coords: [41.0119154, 28.6511810]
    },
    {
        id: "B3",
        surfaceType: "Beton",
        date: "2026-11-29",
        humidity: 85,
        airTemp: 11.5,
        surfaceTemp: 9.0,
        coords: [40.9997280, 28.6437325]
    },
    {
        id: "C1",
        surfaceType: "Asfalt",
        date: "2026-11-29",
        humidity: 77,
        airTemp: 11.3,
        surfaceTemp: 6.4,
        coords: [41.0030430, 28.6260340]
    },
    {
        id: "C2",
        surfaceType: "Asfalt",
        date: "2026-11-29",
        humidity: 86,
        airTemp: 11.9,
        surfaceTemp: 11.2,
        coords: [41.0114479, 28.6421202]
    },
    {
        id: "C3",
        surfaceType: "Asfalt",
        date: "2026-11-29",
        humidity: 86,
        airTemp: 11.9,
        surfaceTemp: 7.0,
        coords: [40.9858895, 28.6488632]
    }
];

/* =====================================================
   10. VERİ FİLTRELEME
===================================================== */

function getFilteredSamples() {
    const date = analysisDateInput.value;
    const surface = surfaceFilterInput.value;

    return fieldSamples.filter(sample => {
        const dateMatch =
            date === "all" || sample.date === date;

        const surfaceMatch =
            surface === "all" ||
            sample.surfaceType === surface;

        return dateMatch && surfaceMatch;
    });
}

/* =====================================================
   11. TANIMLAYICI İSTATİSTİKLER
===================================================== */

function calculateDescriptiveStats(values) {
    if (!values.length) return null;

    return {
        n: values.length,
        mean: mean(values),
        sd: standardDeviation(values),
        min: Math.min(...values),
        max: Math.max(...values)
    };
}

function renderDescriptiveTable(samples) {
    const tbody = document.getElementById("descriptive-table");

    const classes = [
        "Yeşil Alan",
        "Beton",
        "Asfalt"
    ];

    tbody.innerHTML = classes.map(type => {
        const group = samples.filter(
            sample => sample.surfaceType === type
        );

        const stats = calculateDescriptiveStats(
            group.map(sample => sample.surfaceTemp)
        );

        if (!stats) {
            return `
                <tr>
                    <td>${type}</td>
                    <td colspan="5">Veri yok</td>
                </tr>
            `;
        }

        return `
            <tr>
                <td>${type}</td>
                <td>${stats.n}</td>
                <td>${formatNumber(stats.mean)}</td>
                <td>${formatNumber(stats.sd)}</td>
                <td>${formatNumber(stats.min)}</td>
                <td>${formatNumber(stats.max)}</td>
            </tr>
        `;
    }).join("");
}

/* =====================================================
   12. PEARSON KORELASYONU
===================================================== */

function pearsonCorrelation(data, xKey, yKey) {
    if (data.length < 2) return null;

    const xs = data.map(d => Number(d[xKey]));
    const ys = data.map(d => Number(d[yKey]));

    const meanX = mean(xs);
    const meanY = mean(ys);

    let numerator = 0;
    let denominatorX = 0;
    let denominatorY = 0;

    for (let i = 0; i < data.length; i++) {
        const dx = xs[i] - meanX;
        const dy = ys[i] - meanY;

        numerator += dx * dy;
        denominatorX += dx * dx;
        denominatorY += dy * dy;
    }

    const denominator =
        Math.sqrt(denominatorX * denominatorY);

    if (denominator === 0) return null;

    return numerator / denominator;
}

/* =====================================================
   13. SPEARMAN KORELASYONU
===================================================== */

function calculateRanks(values) {
    const sorted = values
        .map((value, index) => ({ value, index }))
        .sort((a, b) => a.value - b.value);

    const ranks = new Array(values.length);

    let i = 0;

    while (i < sorted.length) {
        let j = i;

        while (
            j + 1 < sorted.length &&
            sorted[j + 1].value === sorted[i].value
        ) {
            j++;
        }

        const averageRank = ((i + 1) + (j + 1)) / 2;

        for (let k = i; k <= j; k++) {
            ranks[sorted[k].index] = averageRank;
        }

        i = j + 1;
    }

    return ranks;
}

function spearmanCorrelation(data, xKey, yKey) {
    if (data.length < 2) return null;

    const xRanks = calculateRanks(
        data.map(d => Number(d[xKey]))
    );

    const yRanks = calculateRanks(
        data.map(d => Number(d[yKey]))
    );

    const rankedData = data.map((_, i) => ({
        x: xRanks[i],
        y: yRanks[i]
    }));

    return pearsonCorrelation(rankedData, "x", "y");
}

function renderCorrelation(samples) {
    const output = document.getElementById("correlation-output");

    const pairs = [
        {
            title: "Hava sıcaklığı – Yüzey sıcaklığı",
            x: "airTemp",
            y: "surfaceTemp"
        },
        {
            title: "Bağıl nem – Yüzey sıcaklığı",
            x: "humidity",
            y: "surfaceTemp"
        },
        {
            title: "Hava sıcaklığı – Bağıl nem",
            x: "airTemp",
            y: "humidity"
        }
    ];

    output.innerHTML = pairs.map(pair => {
        const pearson = pearsonCorrelation(
            samples,
            pair.x,
            pair.y
        );

        const spearman = spearmanCorrelation(
            samples,
            pair.x,
            pair.y
        );

        return `
            <div class="correlation-card">
                <strong>${pair.title}</strong>
                <div class="correlation-values">
                    <span>
                        Pearson
                        <b>${formatNumber(pearson, 3)}</b>
                    </span>
                    <span>
                        Spearman
                        <b>${formatNumber(spearman, 3)}</b>
                    </span>
                </div>
            </div>
        `;
    }).join("") || "Korelasyon için yeterli veri yok.";

    if (samples.length < 3) {
        output.innerHTML += `
            <p class="analysis-warning">
                Korelasyon sonuçları için örnek sayısı oldukça sınırlıdır.
            </p>
        `;
    }
}

/* =====================================================
   14. İSTATİSTİKSEL TESTLER
===================================================== */

function oneWayAnova(groups) {
    const validGroups = groups.filter(group => group.length > 0);

    if (validGroups.length < 2) return null;

    const allValues = validGroups.flat();
    const totalN = allValues.length;

    const grandMean = mean(allValues);

    let between = 0;
    let within = 0;

    for (const group of validGroups) {
        const groupMean = mean(group);

        between += group.length *
            Math.pow(groupMean - grandMean, 2);

        within += group.reduce(
            (sum, value) =>
                sum + Math.pow(value - groupMean, 2),
            0
        );
    }

    const dfBetween = validGroups.length - 1;
    const dfWithin = totalN - validGroups.length;

    if (dfWithin <= 0 || within === 0) return null;

    return {
        F: (between / dfBetween) / (within / dfWithin),
        dfBetween,
        dfWithin
    };
}

function kruskalWallis(groups) {
    const validGroups = groups.filter(group => group.length > 0);

    if (validGroups.length < 2) return null;

    const combined = [];

    validGroups.forEach((group, groupIndex) => {
        group.forEach(value => {
            combined.push({ value, groupIndex });
        });
    });

    combined.sort((a, b) => a.value - b.value);

    const ranks = new Array(combined.length);

    let i = 0;
    let tieCorrection = 0;

    while (i < combined.length) {
        let j = i;

        while (
            j + 1 < combined.length &&
            combined[j + 1].value === combined[i].value
        ) {
            j++;
        }

        const rank = ((i + 1) + (j + 1)) / 2;

        for (let k = i; k <= j; k++) {
            ranks[k] = rank;
        }

        const tieSize = j - i + 1;

        if (tieSize > 1) {
            tieCorrection += Math.pow(tieSize, 3) - tieSize;
        }

        i = j + 1;
    }

    const N = combined.length;
    const rankSums = validGroups.map(() => 0);

    combined.forEach((item, index) => {
        rankSums[item.groupIndex] += ranks[index];
    });

    let H = 0;

    validGroups.forEach((group, index) => {
        H += Math.pow(rankSums[index], 2) / group.length;
    });

    H = (12 / (N * (N + 1))) * H - 3 * (N + 1);

    const correction =
        1 - tieCorrection / (Math.pow(N, 3) - N);

    if (correction > 0) H /= correction;

    return {
        H,
        df: validGroups.length - 1
    };
}

/* =====================================================
   15. P DEĞERİ HESAPLAMALARI
===================================================== */

function logGamma(z) {
    const coefficients = [
        676.5203681218851,
        -1259.1392167224028,
        771.3234287776531,
        -176.6150291621406,
        12.507343278686905,
        -0.13857109526572012,
        9.9843695780195716e-6,
        1.5056327351493116e-7
    ];

    if (z < 0.5) {
        return Math.log(Math.PI) -
            Math.log(Math.sin(Math.PI * z)) -
            logGamma(1 - z);
    }

    z -= 1;

    let x = 0.99999999999980993;

    coefficients.forEach((c, i) => {
        x += c / (z + i + 1);
    });

    const t = z + coefficients.length - 0.5;

    return 0.5 * Math.log(2 * Math.PI) +
        (z + 0.5) * Math.log(t) -
        t + Math.log(x);
}

function regularizedGammaP(a, x) {
    if (x <= 0) return 0;

    const maxIterations = 200;
    const epsilon = 1e-14;

    if (x < a + 1) {
        let sum = 1 / a;
        let term = sum;
        let ap = a;

        for (let n = 1; n <= maxIterations; n++) {
            ap++;
            term *= x / ap;
            sum += term;

            if (Math.abs(term) < Math.abs(sum) * epsilon) break;
        }

        return sum *
            Math.exp(-x + a * Math.log(x) - logGamma(a));
    }

    let b = x + 1 - a;
    let c = 1e300;
    let d = 1 / b;
    let h = d;

    for (let i = 1; i <= maxIterations; i++) {
        const an = -i * (i - a);

        b += 2;
        d = an * d + b;

        if (Math.abs(d) < 1e-300) d = 1e-300;

        c = b + an / c;

        if (Math.abs(c) < 1e-300) c = 1e-300;

        d = 1 / d;

        const delta = d * c;
        h *= delta;

        if (Math.abs(delta - 1) < epsilon) break;
    }

    const q =
        Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;

    return 1 - q;
}

function chiSquarePValue(value, df) {
    if (value < 0 || df <= 0) return null;

    return 1 - regularizedGammaP(df / 2, value / 2);
}

/* =====================================================
   16. ANOVA P DEĞERİ
===================================================== */

function betaContinuedFraction(a, b, x) {
    const maxIterations = 200;
    const epsilon = 3e-14;
    const fpmin = 1e-300;

    const qab = a + b;
    const qap = a + 1;
    const qam = a - 1;

    let c = 1;
    let d = 1 - qab * x / qap;

    if (Math.abs(d) < fpmin) d = fpmin;

    d = 1 / d;

    let h = d;

    for (let m = 1; m <= maxIterations; m++) {
        const m2 = 2 * m;

        let aa =
            m * (b - m) * x /
            ((qam + m2) * (a + m2));

        d = 1 + aa * d;
        if (Math.abs(d) < fpmin) d = fpmin;

        c = 1 + aa / c;
        if (Math.abs(c) < fpmin) c = fpmin;

        d = 1 / d;
        h *= d * c;

        aa =
            -(a + m) * (qab + m) * x /
            ((a + m2) * (qap + m2));

        d = 1 + aa * d;
        if (Math.abs(d) < fpmin) d = fpmin;

        c = 1 + aa / c;
        if (Math.abs(c) < fpmin) c = fpmin;

        d = 1 / d;

        const delta = d * c;
        h *= delta;

        if (Math.abs(delta - 1) < epsilon) break;
    }

    return h;
}

function regularizedBeta(x, a, b) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;

    const bt = Math.exp(
        logGamma(a + b) -
        logGamma(a) -
        logGamma(b) +
        a * Math.log(x) +
        b * Math.log(1 - x)
    );

    if (x < (a + 1) / (a + b + 2)) {
        return bt * betaContinuedFraction(a, b, x) / a;
    }

    return 1 -
        bt * betaContinuedFraction(b, a, 1 - x) / b;
}

function fDistributionPValue(F, df1, df2) {
    if (!Number.isFinite(F) || F < 0) return null;

    const x = (df1 * F) / (df1 * F + df2);

    return 1 - regularizedBeta(
        x,
        df1 / 2,
        df2 / 2
    );
}

/* =====================================================
   17. TEST SONUÇLARININ GÖSTERİLMESİ
===================================================== */

function renderStatisticalTests(samples) {
    const output = document.getElementById("test-output");

    const classes = [
        "Yeşil Alan",
        "Beton",
        "Asfalt"
    ];

    const groups = classes.map(type =>
        samples
            .filter(sample => sample.surfaceType === type)
            .map(sample => sample.surfaceTemp)
    );

    const anova = oneWayAnova(groups);
    const kw = kruskalWallis(groups);

    let html = "";

    if (anova) {
        const p = fDistributionPValue(
            anova.F,
            anova.dfBetween,
            anova.dfWithin
        );

        html += `
            <div class="test-card">
                <strong>Tek Yönlü ANOVA</strong>
                <div class="test-result">
                    <span>F değeri</span>
                    <b>${formatNumber(anova.F, 4)}</b>
                </div>
                <div class="test-result">
                    <span>Serbestlik dereceleri</span>
                    <b>${anova.dfBetween}, ${anova.dfWithin}</b>
                </div>
                <div class="test-result">
                    <span>p değeri</span>
                    <b>${formatNumber(p, 5)}</b>
                </div>
                <p>
                    ANOVA, sınıfların ortalama yüzey sıcaklıklarını
                    karşılaştırır. Normal dağılım ve varyans
                    homojenliği varsayımları ayrıca değerlendirilmelidir.
                </p>
            </div>
        `;
    }

    if (kw) {
        const p = chiSquarePValue(kw.H, kw.df);

        html += `
            <div class="test-card">
                <strong>Kruskal–Wallis</strong>
                <div class="test-result">
                    <span>H değeri</span>
                    <b>${formatNumber(kw.H, 4)}</b>
                </div>
                <div class="test-result">
                    <span>Serbestlik derecesi</span>
                    <b>${kw.df}</b>
                </div>
                <div class="test-result">
                    <span>p değeri</span>
                    <b>${formatNumber(p, 5)}</b>
                </div>
                <p>
                    Bu test grupların dağılımlarını karşılaştıran
                    parametrik olmayan bir yöntemdir.
                </p>
            </div>
        `;
    }

    if (!html) {
        html = "İstatistiksel testler için yeterli veri bulunmuyor.";
    }

    html += `
        <p class="analysis-warning">
            Her sınıfta az sayıda ölçüm bulunduğundan test sonuçları
            keşifsel olarak değerlendirilmelidir. p değeri tek başına
            bilimsel sonucun gücünü veya pratik önemini göstermez.
        </p>
    `;

    output.innerHTML = html;
}

/* =====================================================
   18. KPI GÖSTERGESİ
===================================================== */

function renderKpis(samples) {
    const surfaceValues = samples.map(x => x.surfaceTemp);
    const airValues = samples.map(x => x.airTemp);
    const humidityValues = samples.map(x => x.humidity);

    document.getElementById("kpi-count").textContent =
        samples.length;

    document.getElementById("kpi-surface").textContent =
        samples.length ? formatNumber(mean(surfaceValues)) : "—";

    document.getElementById("kpi-air").textContent =
        samples.length ? formatNumber(mean(airValues)) : "—";

    document.getElementById("kpi-humidity").textContent =
        samples.length ? formatNumber(mean(humidityValues)) : "—";
}

/* =====================================================
   19. YÜZEY SINIFI GRAFİĞİ
===================================================== */

function drawSurfaceChart(samples) {
    const canvas = document.getElementById("surface-chart");
    const ctx = canvas.getContext("2d");

    const width = canvas.clientWidth;
    const height = 250;
    const dpr = window.devicePixelRatio || 1;

    canvas.width = width * dpr;
    canvas.height = height * dpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, width, height);

    const classes = [
        { name: "Yeşil Alan", color: "#16a34a" },
        { name: "Beton", color: "#64748b" },
        { name: "Asfalt", color: "#e76f51" }
    ];

    const averages = classes.map(item => {
        const values = samples
            .filter(x => x.surfaceType === item.name)
            .map(x => x.surfaceTemp);

        return {
            ...item,
            value: mean(values)
        };
    });

    if (!samples.length) {
        ctx.fillStyle = "#64748b";
        ctx.font = "14px Arial";
        ctx.fillText("Veri bulunmuyor", 15, 35);
        return;
    }

    const left = 35;
    const right = 20;
    const top = 20;
    const bottom = 45;

    const chartWidth = width - left - right;
    const chartHeight = height - top - bottom;

    const maxValue = Math.max(
        5,
        ...averages.map(x => x.value ?? 0)
    ) * 1.2;

    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;

    for (let i = 0; i <= 4; i++) {
        const y = top + chartHeight * i / 4;

        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(width - right, y);
        ctx.stroke();

        ctx.fillStyle = "#64748b";
        ctx.font = "11px Arial";

        ctx.fillText(
            formatNumber(maxValue * (1 - i / 4), 0),
            3,
            y + 4
        );
    }

    const barWidth = Math.min(55, chartWidth / 7);
    const slotWidth = chartWidth / 3;

    averages.forEach((item, index) => {
        if (item.value === null) return;

        const barHeight = item.value / maxValue * chartHeight;

        const x =
            left + slotWidth * index +
            (slotWidth - barWidth) / 2;

        const y = top + chartHeight - barHeight;

        ctx.fillStyle = item.color;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 5);
        ctx.fill();

        ctx.fillStyle = "#1e293b";
        ctx.font = "bold 12px Arial";
        ctx.textAlign = "center";

        ctx.fillText(
            formatNumber(item.value),
            x + barWidth / 2,
            y - 8
        );

        ctx.font = "11px Arial";
        ctx.fillStyle = "#475569";

        ctx.fillText(
            item.name,
            x + barWidth / 2,
            height - 15
        );
    });

    ctx.textAlign = "left";
}

/* =====================================================
   20. GÜNLÜK GRAFİK
===================================================== */

function drawDailyChart() {
    const canvas = document.getElementById("daily-chart");
    const ctx = canvas.getContext("2d");

    const width = canvas.clientWidth;
    const height = 250;
    const dpr = window.devicePixelRatio || 1;

    canvas.width = width * dpr;
    canvas.height = height * dpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, width, height);

    const dates = [
        "2026-11-27",
        "2026-11-28",
        "2026-11-29"
    ];

    const surface = surfaceFilterInput.value;

    const values = dates.map(date => {
        const samples = fieldSamples.filter(x =>
            x.date === date &&
            (surface === "all" || x.surfaceType === surface)
        );

        return mean(samples.map(x => x.surfaceTemp));
    });

    if (values.every(value => value === null)) {
        ctx.fillStyle = "#64748b";
        ctx.font = "14px Arial";
        ctx.fillText("Veri bulunmuyor", 15, 35);
        return;
    }

    const valid = values.filter(x => x !== null);
    const min = Math.min(0, ...valid);
    const max = Math.max(1, ...valid) * 1.2;

    const left = 40;
    const right = 20;
    const top = 20;
    const bottom = 40;

    const chartWidth = width - left - right;
    const chartHeight = height - top - bottom;

    ctx.strokeStyle = "#e2e8f0";

    for (let i = 0; i <= 4; i++) {
        const y = top + chartHeight * i / 4;

        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(width - right, y);
        ctx.stroke();
    }

    const points = values.map((value, index) => ({
        x: left + chartWidth * index / 2,
        y: value === null
            ? null
            : top + chartHeight -
                ((value - min) / (max - min)) * chartHeight,
        value
    }));

    ctx.strokeStyle = "#e76f51";
    ctx.lineWidth = 3;
    ctx.beginPath();

    let started = false;

    points.forEach(point => {
        if (point.y === null) {
            started = false;
            return;
        }

        if (!started) {
            ctx.moveTo(point.x, point.y);
            started = true;
        } else {
            ctx.lineTo(point.x, point.y);
        }
    });

    ctx.stroke();

    points.forEach((point, index) => {
        if (point.y === null) return;

        ctx.fillStyle = "#e76f51";
        ctx.beginPath();
        ctx.arc(point.x, point.y, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#1e293b";
        ctx.font = "bold 11px Arial";
        ctx.textAlign = "center";

        ctx.fillText(
            formatNumber(point.value),
            point.x,
            point.y - 12
        );

        ctx.fillStyle = "#64748b";
        ctx.font = "11px Arial";

        ctx.fillText(
            `${27 + index} Kasım`,
            point.x,
            height - 13
        );
    });

    ctx.textAlign = "left";
}

/* =====================================================
   21. ÖLÇÜM TABLOSU
===================================================== */

function renderMeasurementTable(samples) {
    const tbody = document.getElementById("measurement-table");

    tbody.innerHTML = samples.map(sample => `
        <tr>
            <td><strong>${sample.id}</strong></td>
            <td>${sample.surfaceType}</td>
            <td>${formatNumber(sample.surfaceTemp)}</td>
            <td>${formatNumber(sample.airTemp)}</td>
            <td>${formatNumber(sample.humidity, 0)}</td>
            <td>${sample.date.slice(5).replace("-", "/")}</td>
        </tr>
    `).join("");

    if (!samples.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6">Seçilen filtrelere uygun kayıt yok.</td>
            </tr>
        `;
    }
}

/* =====================================================
   22. TÜM ANALİZLERİ GÜNCELLE
===================================================== */

function updateStatistics() {
    const samples = getFilteredSamples();

    renderKpis(samples);
    renderDescriptiveTable(samples);
    renderCorrelation(samples);
    renderStatisticalTests(samples);
    renderMeasurementTable(samples);

    drawSurfaceChart(samples);
    drawDailyChart();

    analysisStatus.textContent =
        `${samples.length} kayıt analiz edildi.`;
}

function renderAllCharts() {
    const samples = getFilteredSamples();

    drawSurfaceChart(samples);
    drawDailyChart();
}

/* =====================================================
   23. SAHA NOKTALARI
===================================================== */

const fieldLayer = L.layerGroup();

function createFieldMarkers() {
    fieldLayer.clearLayers();

    const samples = getFilteredSamples();

    samples.forEach(sample => {
        const color =
            sample.surfaceType === "Yeşil Alan"
                ? "#16a34a"
                : sample.surfaceType === "Beton"
                    ? "#64748b"
                    : "#dc2626";

        const marker = L.circleMarker(sample.coords, {
            radius: 9,
            color: "#ffffff",
            weight: 2,
            fillColor: color,
            fillOpacity: 0.95
        });

        marker.bindPopup(`
            <div class="field-popup">
                <h3>${sample.id}</h3>
                <strong>Yüzey:</strong> ${sample.surfaceType}<br>
                <strong>Hava sıcaklığı:</strong> ${sample.airTemp} °C<br>
                <strong>Yüzey sıcaklığı:</strong> ${sample.surfaceTemp} °C<br>
                <strong>Bağıl nem:</strong> %${sample.humidity}<br>
                <strong>Tarih:</strong> ${sample.date}<br>
                <hr>
                <small>
                    ${sample.coords[0]}, ${sample.coords[1]}
                </small>
            </div>
        `);

        fieldLayer.addLayer(marker);
    });

    if (fieldMarkersVisible) {
        fieldLayer.addTo(map);
    } else {
        map.removeLayer(fieldLayer);
    }
}

/* =====================================================
   24. FİLTRELER
===================================================== */

function refreshFieldAnalysis() {
    createFieldMarkers();
    updateStatistics();
}

analysisDateInput.addEventListener(
    "change",
    refreshFieldAnalysis
);

surfaceFilterInput.addEventListener(
    "change",
    refreshFieldAnalysis
);

/* =====================================================
   25. TARİH DEĞİŞİKLİĞİ
===================================================== */

dateInput?.addEventListener("change", () => {
    updateLstLayer();

    if (ndviEnabled) {
        updateNdviLayer();
    }
});

/* =====================================================
   26. LST KONTROLLERİ
===================================================== */

lstEnabledInput?.addEventListener(
    "change",
    updateLstLayer
);

periodInput?.addEventListener(
    "change",
    updateLstLayer
);

/* =====================================================
   27. NDVI KONTROLLERİ
===================================================== */

ndviEnabledInput.addEventListener("change", () => {
    ndviEnabled = ndviEnabledInput.checked;
    updateNdviLayer();
});

/* =====================================================
   28. OPACITY
===================================================== */

opacityInput?.addEventListener("input", () => {
    const opacity = getOpacity();

    if (opacityValue) {
        opacityValue.textContent = `%${opacityInput.value}`;
    }

    if (lstLayer) {
        lstLayer.setOpacity(opacity);
    }

    if (ndviLayer) {
        ndviLayer.setOpacity(opacity);
    }
});

/* =====================================================
   29. SAHA NOKTALARI KONTROLÜ
===================================================== */

fieldEnabledInput.addEventListener("change", () => {
    fieldMarkersVisible = fieldEnabledInput.checked;

    if (fieldMarkersVisible) {
        fieldLayer.addTo(map);
    } else {
        map.removeLayer(fieldLayer);
    }
});

/* =====================================================
   30. HARİTA KONTROL BUTONLARI
===================================================== */

const settingsButtons =
    document.querySelectorAll(".settings-btn");

settingsButtons.forEach((button, index) => {
    button.addEventListener("click", () => {
        if (index === 0) {
            if (map.hasLayer(osmLayer)) {
                map.removeLayer(osmLayer);
            } else {
                osmLayer.addTo(map);
            }
        }

        if (index === 1) {
            const legend =
                document.querySelector(".mini-legend");

            if (legend) {
                legend.style.display =
                    legend.style.display === "none"
                        ? ""
                        : "none";
            }
        }

        if (index === 2) {
            dateInput?.focus();
        }
    });
});

/* =====================================================
   31. EKRAN BOYUTU
===================================================== */

let resizeTimeout;

window.addEventListener("resize", () => {
    clearTimeout(resizeTimeout);

    resizeTimeout = setTimeout(() => {
        map.invalidateSize();
        renderAllCharts();
    }, 150);
});

/* =====================================================
   32. BAŞLANGIÇ
===================================================== */

if (opacityValue && opacityInput) {
    opacityValue.textContent = `%${opacityInput.value}`;
}

createFieldMarkers();
updateStatistics();

console.log("KIA başlatıldı.");
console.log("Toplam saha kaydı:", fieldSamples.length);
console.log("27 Kasım:", fieldSamples.filter(x => x.date === "2026-11-27").length);
console.log("28 Kasım:", fieldSamples.filter(x => x.date === "2026-11-28").length);
console.log("29 Kasım:", fieldSamples.filter(x => x.date === "2026-11-29").length);
>>>>>>> b90898d86a5f9deb8e47fc8865ad43679f11f73e
