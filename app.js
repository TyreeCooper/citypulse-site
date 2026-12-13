const PRESETS = {
  metro: { center: [-84.39, 33.78], zoom: 11.2, pitch: 55, bearing: -16 },
  downtown: { center: [-84.392, 33.756], zoom: 14.4, pitch: 58, bearing: -20 },
  midtown: { center: [-84.384, 33.782], zoom: 14.2, pitch: 56, bearing: -12 },
  airport: { center: [-84.428, 33.641], zoom: 13.6, pitch: 50, bearing: 16 },
};

const TOGGLES = [
  ["population", "Where people live", true],
  ["jobs", "Jobs, typical weekday (estimate)", true],
  ["residents", "Resident workers (estimate)", false],
  ["flows", "Commuter flows (estimate)", false],
  ["vehicles", "Transit vehicles", true],
  ["routes", "Rail lines", true],
  ["traffic", "Typical road volume", true],
  ["incidents", "Road events (511)", true],
  ["crowd", "Crowd estimate", true],
  ["events", "Events and venues", true],
  ["stops", "Rail stations", false],
  ["cameras", "Camera locations", false],
  ["waze", "Waze via GEMA", false],
  ["airspace", "Airspace counts", false],
  ["radar", "Weather radar", false],
  ["gauges", "Stream gauges", false],
  ["road_weather", "Road weather", false],
  ["bikes", "Shared devices", false],
  ["crime", "Crime by NPU", false],
];

const DISABLED = [
  ["Observed foot traffic", "Unknown. The crowd layer is a schedule estimate, not a count."],
  ["Stop boardings", "Unknown. No stop-level ridership feed."],
  ["Airport passengers", "Unknown. Aircraft in the air are not arrivals."],
  ["Live speeds", "Unknown. No free live speed feed. Gray means unknown, not free-flowing."],
  ["Popular times", "Unknown. Not using restricted sources."],
];

const MODES = {
  all: ["population", "jobs", "vehicles", "routes", "traffic", "incidents", "crowd", "events"],
  traffic: ["incidents"],
  transit: ["vehicles", "routes"],
  events: ["events", "crowd"],
  weather: ["radar", "gauges", "road_weather"],
  airport: ["airspace"],
  movement: ["vehicles", "routes", "population", "crowd"],
  sources: [],
};

const map = new maplibregl.Map({
  container: "map",
  style: "https://tiles.openfreemap.org/styles/dark",
  center: PRESETS.metro.center,
  zoom: PRESETS.metro.zoom,
  pitch: PRESETS.metro.pitch,
  bearing: PRESETS.metro.bearing,
  maxPitch: 70,
  dragPan: true,
  scrollZoom: true,
  dragRotate: true,
  touchPitch: true,
  pitchWithRotate: true,
  touchZoomRotate: true,
  cooperativeGestures: false,
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true, showCompass: true }), "bottom-right");
map.addControl(new maplibregl.ScaleControl({ unit: "imperial" }), "bottom-right");

const STYLES = {
  dark: { title: "Dark street", url: "https://tiles.openfreemap.org/styles/dark", satellite: false, pitch: 0, terrain: false },
  light: { title: "Light street", url: "https://tiles.openfreemap.org/styles/liberty", satellite: false, pitch: 0, terrain: false },
  satellite: { title: "Satellite", url: "https://tiles.openfreemap.org/styles/dark", satellite: "full", pitch: 0, terrain: false },
  hybrid: { title: "Hybrid", url: "https://tiles.openfreemap.org/styles/dark", satellite: "hybrid", pitch: 0, terrain: false },
  city3d: { title: "3D city", url: "https://tiles.openfreemap.org/styles/dark", satellite: false, pitch: 55, terrain: false },
  terrain: { title: "Terrain", url: "https://tiles.openfreemap.org/styles/liberty", satellite: false, pitch: 50, terrain: true },
  analytical: { title: "Analytical", url: "https://tiles.openfreemap.org/styles/fiord", satellite: false, pitch: 0, terrain: false },
  minimal: { title: "Minimal", url: "https://tiles.openfreemap.org/styles/positron", satellite: false, pitch: 0, terrain: false },
};

const state = {
  mode: "all",
  styleId: "city3d",
  threeD: true,
  snapshot: null,
  motion: new Map(),
  samples: [],
  landmarks: null,
  loadedUrl: STYLES.city3d.url,
  viewOffsetHours: 0,
  tracts: [],
  boundMapClick: false,
};

const POINT_LAYERS = ["vehicles", "events", "incidents", "waze", "cameras", "gauges", "road_weather", "airspace", "stops", "venues"];

function empty() { return { type: "FeatureCollection", features: [] }; }
function point(lon, lat, properties) {
  return { type: "Feature", properties, geometry: { type: "Point", coordinates: [lon, lat] } };
}
function onFeatureClick(event) {
  const feature = event.features && event.features[0];
  if (feature) openCard(feature.properties);
}
function onPointer(event) {
  map.getCanvas().style.cursor = event.type === "mouseenter" ? "pointer" : "";
}

function addOverlays() {
  const before = (map.getStyle().layers || []).find((layer) => layer.type === "symbol");
  const beforeId = before && before.id;
  if (!map.getSource("usgs")) {
    map.addSource("usgs", {
      type: "raster",
      tiles: ["https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}"],
      tileSize: 256,
      maxzoom: 16,
      attribution: "USGS The National Map. Tile cache refreshed June 2024.",
    });
  }
  if (!map.getLayer("satellite")) {
    map.addLayer({ id: "satellite", type: "raster", source: "usgs", paint: { "raster-opacity": 0.78 } }, beforeId);
  }
  if (map.getLayer("building")) map.setLayoutProperty("building", "visibility", "none");
  const buildingSource = map.getSource("openmaptiles");
  if (buildingSource && !map.getLayer("buildings-3d")) {
    map.addLayer({
      id: "buildings-3d",
      type: "fill-extrusion",
      source: "openmaptiles",
      "source-layer": "building",
      minzoom: 13,
      paint: {
        "fill-extrusion-color": ["interpolate", ["linear"], ["coalesce", ["get", "render_height"], 0], 0, "#243044", 40, "#c5b49a", 120, "#f4efe4"],
        "fill-extrusion-height": ["coalesce", ["get", "render_height"], 8],
        "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
        "fill-extrusion-opacity": 0.82,
      },
    }, beforeId);
  }
  if (!map.getSource("radar")) {
    map.addSource("radar", { type: "raster", tiles: [], tileSize: 256, attribution: "RainViewer" });
    map.addLayer({ id: "radar", type: "raster", source: "radar", paint: { "raster-opacity": 0.42 } });
  }
  if (!map.getSource("population")) {
    map.addSource("population", { type: "geojson", data: empty(), attribution: "US Census ACS 2023 and TIGER 2023" });
    map.addLayer({
      id: "population",
      type: "fill",
      source: "population",
      paint: {
        "fill-color": ["case",
          ["==", ["typeof", ["get", "density"]], "number"],
          ["interpolate", ["linear"], ["get", "density"], 0, "#16324f", 1500, "#1aa6c7", 6000, "#f2e27a", 18000, "#ffb020"],
          "#6b7280",
        ],
        "fill-opacity": 0.42,
        "fill-antialias": false,
        "fill-outline-color": "rgba(8, 16, 28, 0.35)",
      },
    });
    map.on("click", "population", (event) => openTract(event.features[0].properties));
  }
  if (!map.getSource("crowd")) {
    map.addSource("crowd", { type: "geojson", data: empty() });
    map.addLayer({
      id: "crowd",
      type: "heatmap",
      source: "crowd",
      paint: {
        "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 10, 16, 14, 36],
        "heatmap-opacity": 0.65,
        "heatmap-weight": ["interpolate", ["linear"], ["coalesce", ["get", "pressure"], 0], 0, 0, 3, 1],
        "heatmap-color": ["interpolate", ["linear"], ["heatmap-density"], 0, "rgba(0,0,0,0)", 0.45, "#7a2cff", 0.8, "#ff4fd8", 1, "#ffd1f0"],
      },
    });
  }
  if (!map.getSource("jobs")) {
    map.addSource("jobs", { type: "geojson", data: empty(), attribution: "Census LODES 2024" });
    map.addLayer({
      id: "jobs",
      type: "heatmap",
      source: "jobs",
      paint: {
        "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 9, 10, 12, 18, 14, 28],
        "heatmap-opacity": 0.55,
        "heatmap-weight": ["interpolate", ["linear"], ["coalesce", ["get", "jobs"], 0], 0, 0, 20000, 1],
        "heatmap-color": ["interpolate", ["linear"], ["heatmap-density"], 0, "rgba(0,0,0,0)", 0.3, "#1b4f72", 0.7, "#f0c14a", 1, "#ffb020"],
      },
    });
  }
  if (!map.getSource("residents")) {
    map.addSource("residents", { type: "geojson", data: empty(), attribution: "Census LODES 2024" });
    map.addLayer({
      id: "residents",
      type: "heatmap",
      source: "residents",
      paint: {
        "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 9, 10, 12, 18, 14, 28],
        "heatmap-opacity": 0.45,
        "heatmap-weight": ["interpolate", ["linear"], ["coalesce", ["get", "resident_workers"], 0], 0, 0, 8000, 1],
        "heatmap-color": ["interpolate", ["linear"], ["heatmap-density"], 0, "rgba(0,0,0,0)", 0.35, "#145a32", 1, "#7CFFB2"],
      },
    });
  }
  if (!map.getSource("flows")) {
    map.addSource("flows", { type: "geojson", data: empty(), attribution: "Census LODES 2024" });
    map.addLayer({
      id: "flows",
      type: "line",
      source: "flows",
      minzoom: 11,
      paint: {
        "line-color": "#f2e27a",
        "line-width": ["interpolate", ["linear"], ["coalesce", ["get", "commuters"], 0], 0, 0.4, 2000, 3],
        "line-opacity": 0.35,
      },
    });
  }
  if (!map.getSource("traffic")) {
    map.addSource("traffic", { type: "geojson", data: empty(), attribution: "GA traffic counts" });
    map.addLayer({
      id: "traffic",
      type: "circle",
      source: "traffic",
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 1.2, 13, 2.5, 16, 4],
        "circle-color": ["interpolate", ["linear"], ["coalesce", ["get", "aadt"], 0], 0, "#8d97a6", 10000, "#f0c14a", 40000, "#ff5a5a"],
        "circle-opacity": 0.75,
      },
    });
  }
  if (!map.getSource("incident-lines")) {
    map.addSource("incident-lines", { type: "geojson", data: empty(), attribution: "GDOT 511" });
    map.addLayer({
      id: "incident-lines",
      type: "line",
      source: "incident-lines",
      paint: {
        "line-color": ["match", ["get", "severity"], "minor", "#f0c14a", "moderate", "#f08a2a", "major", "#ff3b30", "severe", "#ff3b30", "#ff8a80"],
        "line-width": ["interpolate", ["linear"], ["zoom"], 9, 1.2, 13, 3, 16, 5],
      },
    });
  }
  if (!map.getSource("routes")) {
    map.addSource("routes", { type: "geojson", data: empty(), attribution: "MARTA" });
    map.addLayer({ id: "routes-glow", type: "line", source: "routes", paint: { "line-color": "#7CFFB2", "line-width": 5, "line-opacity": 0.28, "line-blur": 1 } });
    map.addLayer({ id: "routes", type: "line", source: "routes", paint: { "line-color": ["coalesce", ["get", "color"], "#8fd"], "line-width": 2 } });
  }
  const colors = { vehicles: "#7CFFB2", events: "#E6D3A1", incidents: "#FF5A5A", waze: "#F0A202", cameras: "#D7DDE6", gauges: "#7EB6D9", road_weather: "#C9D6B8", airspace: "#F4F7FB", stops: "#9FB0C3", venues: "#FFFFFF" };
  for (const id of POINT_LAYERS) {
    if (!map.getSource(id)) {
      map.addSource(id, { type: "geojson", data: empty(), attribution: id === "waze" ? "Waze via GEMA" : "" });
      map.addLayer({
        id,
        type: "circle",
        source: id,
        paint: {
          "circle-radius": id === "vehicles"
            ? ["interpolate", ["linear"], ["zoom"], 9, 1.6, 12, 3.2, 15, 6]
            : ["interpolate", ["linear"], ["zoom"], 9, 2, 13, 4.5, 16, 7],
          "circle-color": colors[id],
          "circle-stroke-width": 1,
          "circle-stroke-color": "#061018",
          "circle-opacity": 0.92,
        },
      });
    }
    map.off("click", id, onFeatureClick);
    map.on("click", id, onFeatureClick);
    map.off("mouseenter", id, onPointer);
    map.off("mouseleave", id, onPointer);
    map.on("mouseenter", id, onPointer);
    map.on("mouseleave", id, onPointer);
  }
  map.off("click", "incident-lines", onFeatureClick);
  map.on("click", "incident-lines", onFeatureClick);
  if (map.getLayer("vehicles")) {
    map.setPaintProperty("vehicles", "circle-color", [
      "match", ["get", "occupancy"],
      "many_seats", "#7CFFB2",
      "few_seats", "#e6c15a",
      "standing", "#f08a2a",
      "full", "#ff5a5a",
      "empty", "#d7dde6",
      "#8d97a6",
    ]);
  }
  map.off("click", "flows", onFeatureClick);
  map.on("click", "flows", onFeatureClick);
  map.off("click", "traffic", onFeatureClick);
  map.on("click", "traffic", onFeatureClick);
  if (!map.getLayer("venue-names")) {
    map.addLayer({
      id: "venue-names",
      type: "symbol",
      source: "venues",
      minzoom: 13,
      layout: {
        "text-field": ["get", "title"],
        "text-size": 12,
        "text-offset": [0, 1.1],
        "text-font": ["Noto Sans Regular"],
        "text-anchor": "top",
        "text-allow-overlap": false,
        "text-optional": true,
        "text-padding": 2,
      },
      paint: { "text-color": "#ffffff", "text-halo-color": "#061018", "text-halo-width": 1.2 },
    });
  }
}

function applyStyleLook() {
  const spec = STYLES[state.styleId];
  const note = document.getElementById("imagery-note");
  if (note) note.hidden = !spec.satellite;
  if (map.getLayer("satellite")) {
    map.setLayoutProperty("satellite", "visibility", spec.satellite ? "visible" : "none");
    map.setPaintProperty("satellite", "raster-opacity", spec.satellite === "full" ? 1 : 0.78);
  }
  if (spec.terrain) {
    if (!map.getSource("terrain-dem")) {
      map.addSource("terrain-dem", {
        type: "raster-dem",
        tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
        encoding: "terrarium",
        tileSize: 256,
        maxzoom: 15,
        attribution: "AWS terrain tiles",
      });
    }
    map.setTerrain({ source: "terrain-dem", exaggeration: 1.15 });
  } else if (map.getTerrain()) {
    map.setTerrain(null);
  }
  syncDimension();
}

function syncDimension() {
  const spec = STYLES[state.styleId];
  if (map.getLayer("buildings-3d")) {
    map.setLayoutProperty("buildings-3d", "visibility", state.threeD ? "visible" : "none");
  }
  const dim = document.getElementById("dim");
  if (dim) {
    dim.setAttribute("aria-pressed", String(state.threeD));
    dim.textContent = state.threeD ? "3D" : "2D";
  }
  if (map.isStyleLoaded()) map.easeTo({ pitch: state.threeD ? (spec.pitch || 55) : 0, duration: 450 });
}

function useStyle(id) {
  const spec = STYLES[id];
  if (!spec) return;
  state.styleId = id;
  state.threeD = Boolean(spec.pitch || spec.terrain);
  document.querySelectorAll("#style-menu button").forEach((button) => button.classList.toggle("on", button.dataset.style === id));
  document.getElementById("style-menu").hidden = true;
  document.getElementById("style-btn").setAttribute("aria-expanded", "false");
  if (state.loadedUrl === spec.url && map.isStyleLoaded()) {
    applyStyleLook();
    return;
  }
  state.loadedUrl = spec.url;
  map.setStyle(spec.url);
}

let ticking = false;
map.on("style.load", () => {
  addOverlays();
  applyStyleLook();
  loadLandmarks();
  applyVisibility();
  if (state.snapshot) poll();
  if (!state.boundMapClick) {
    state.boundMapClick = true;
    map.on("click", (event) => {
      const layers = ["population", "incident-lines", "flows", "traffic", ...POINT_LAYERS].filter((id) => map.getLayer(id));
      if (layers.length && map.queryRenderedFeatures(event.point, { layers }).length) return;
      const tract = nearestTract(event.lngLat.lat, event.lngLat.lng);
      if (tract) openTract(tract);
    });
  }
  window.__citypulseReady = true;
  if (!ticking) {
    ticking = true;
    requestAnimationFrame(tick);
  }
});

function setLayer(id, on) {
  const input = document.querySelector(`input[data-layer="${id}"]`);
  if (input) input.checked = on;
  const extra = { routes: ["routes", "routes-glow"], incidents: ["incidents", "incident-lines"] };
  for (const layerId of extra[id] || [id]) {
    if (map.getLayer(layerId)) map.setLayoutProperty(layerId, "visibility", on ? "visible" : "none");
  }
  if (id === "crime") renderCrime(on);
  if (on && state.snapshot) {
    const layers = state.snapshot.layers || {};
    if (id === "flows") loadStatic("flows", "/data/flows.geojson");
    if (id === "traffic") loadStatic("traffic", "/data/traffic.geojson");
    if (id === "population") loadStatic("population", "/data/tracts.geojson");
    if (id === "jobs") loadStatic("jobs", "/data/jobs.geojson");
    if (id === "residents") loadStatic("residents", "/data/residents.geojson");
  }
}

function applyVisibility() {
  for (const [id] of TOGGLES) {
    const input = document.querySelector(`input[data-layer="${id}"]`);
    if (input) setLayer(id, input.checked);
  }
}

function applyMode(mode, shouldFly = true) {
  state.mode = mode;
  document.querySelectorAll("#modes button").forEach((button) => button.classList.toggle("on", button.dataset.mode === mode));
  const allow = new Set(MODES[mode]);
  for (const [id] of TOGGLES) setLayer(id, mode === "sources" ? false : allow.has(id));
  const preset = { airport: "airport", transit: "midtown", movement: "metro", all: "metro" }[mode] || "downtown";
  if (shouldFly && mode !== "sources") fly(preset);
}

function fly(name) {
  if (!map.isStyleLoaded()) return;
  const preset = PRESETS[name] || PRESETS.metro;
  map.flyTo({ center: preset.center, zoom: preset.zoom, pitch: state.threeD ? preset.pitch : 0, bearing: preset.bearing, duration: 1200 });
}

document.getElementById("modes").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (button) applyMode(button.dataset.mode);
});
document.getElementById("dim").addEventListener("click", () => {
  state.threeD = !state.threeD;
  syncDimension();
});
document.getElementById("reset").addEventListener("click", () => {
  state.threeD = true;
  state.styleId = "city3d";
  useStyle("city3d");
  fly("metro");
});
document.getElementById("layers-close").addEventListener("click", () => {
  document.getElementById("layers").hidden = true;
});
document.getElementById("layers-btn").addEventListener("click", () => {
  const panel = document.getElementById("layers");
  panel.hidden = !panel.hidden;
});
document.getElementById("details-btn").addEventListener("click", (event) => {
  const panel = document.getElementById("intel");
  panel.hidden = !panel.hidden;
  event.currentTarget.setAttribute("aria-pressed", String(!panel.hidden));
});
document.getElementById("dash-btn").addEventListener("click", (event) => {
  const dash = document.getElementById("dashboard");
  dash.hidden = !dash.hidden;
  document.body.classList.toggle("dashboard", !dash.hidden);
  event.currentTarget.setAttribute("aria-pressed", String(!dash.hidden));
});
const styleMenu = document.getElementById("style-menu");
for (const [id, spec] of Object.entries(STYLES)) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = spec.title;
  button.dataset.style = id;
  if (id === state.styleId) button.classList.add("on");
  button.addEventListener("click", () => useStyle(id));
  styleMenu.append(button);
}
document.getElementById("style-btn").addEventListener("click", (event) => {
  styleMenu.hidden = !styleMenu.hidden;
  event.currentTarget.setAttribute("aria-expanded", String(!styleMenu.hidden));
});
document.getElementById("opacity").addEventListener("input", (event) => {
  const value = Number(event.target.value) / 100;
  if (map.getLayer("satellite")) map.setPaintProperty("satellite", "raster-opacity", value * 0.7);
  for (const id of ["population", "crowd", "radar", "waze", "incidents", "vehicles", "events", "airspace"]) {
    if (!map.getLayer(id)) continue;
    const heat = id === "crowd" || id === "jobs" || id === "residents";
    const prop = id === "population" ? "fill-opacity" : heat ? "heatmap-opacity" : id === "radar" ? "raster-opacity" : "circle-opacity";
    map.setPaintProperty(id, prop, id === "radar" ? value * 0.55 : value);
  }
});

const search = document.getElementById("q");
const results = document.getElementById("results");
search.addEventListener("input", () => {
  clearTimeout(search._t);
  search._t = setTimeout(runSearch, 140);
});
search.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    const first = results.querySelector("button");
    if (first) first.click();
  }
});
async function allPlaces() {
  if (!state.places) {
    const payload = await (await fetch(asset("data/places.json"))).json();
    state.places = payload.places || [];
  }
  return state.places;
}
async function runSearch() {
  const q = search.value.trim();
  results.innerHTML = "";
  if (q.length < 2) { results.hidden = true; return; }
  const needle = q.toLowerCase();
  const payload = { places: (await allPlaces()).filter((place) => place.name.toLowerCase().includes(needle)).slice(0, 8) };
  if (!payload.places.length) { results.hidden = true; return; }
  for (const place of payload.places) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = place.name;
    const kind = document.createElement("small");
    kind.textContent = place.kind;
    button.append(kind);
    button.addEventListener("click", () => {
      results.hidden = true;
      search.value = place.name;
      map.flyTo({ center: [place.lon, place.lat], zoom: place.zoom || 15, pitch: state.threeD ? 58 : 0, duration: 1000 });
    });
    item.append(button);
    results.append(item);
  }
  results.hidden = false;
}

async function loadLandmarks() {
  if (!state.landmarks) {
    const wantedNames = new Set(["Mercedes-Benz Stadium", "State Farm Arena", "Truist Park", "Hartsfield-Jackson Atlanta International Airport"]);
    state.landmarks = (await allPlaces()).filter((place) => place.kind === "neighborhood" || wantedNames.has(place.name));
  }
  const wanted = ["Mercedes-Benz Stadium", "State Farm Arena", "Truist Park", "Hartsfield-Jackson Atlanta International Airport"];
  const venues = state.landmarks.filter((place) => wanted.includes(place.name));
  const names = state.landmarks.filter((place) => place.kind === "neighborhood");
  if (map.getSource("venues")) {
    map.getSource("venues").setData({
      type: "FeatureCollection",
      features: venues.map((place) => point(place.lon, place.lat, { title: place.name, detail: "Venue registry", meta: "Coordinate from OpenStreetMap" })),
    });
  }
  const labelData = { type: "FeatureCollection", features: names.map((place) => point(place.lon, place.lat, { name: place.name })) };
  if (map.getSource("labels")) {
    map.getSource("labels").setData(labelData);
    return;
  }
  map.addSource("labels", { type: "geojson", data: labelData });
  map.addLayer({
    id: "labels",
    type: "symbol",
    source: "labels",
    minzoom: 11,
    layout: {
      "text-field": ["get", "name"],
      "text-size": ["interpolate", ["linear"], ["zoom"], 11, 11, 14, 13],
      "text-font": ["Noto Sans Regular"],
      "text-allow-overlap": false,
      "text-optional": true,
      "text-padding": 6,
    },
    paint: { "text-color": "#f4f7fb", "text-halo-color": "#061018", "text-halo-width": 1.3 },
  });
}

let lastVehicleDraw = 0;
function tick(now) {
  requestAnimationFrame(tick);
  if (now - lastVehicleDraw < 80) return;
  lastVehicleDraw = now;
  const features = [];
  for (const [track, motion] of state.motion) {
    const t = Math.min(1, Math.max(0, (now - motion.t0) / Math.max(1, motion.t1 - motion.t0)));
    const lat = motion.from.lat + (motion.to.lat - motion.from.lat) * t;
    const lon = motion.from.lon + (motion.to.lon - motion.from.lon) * t;
    const mode = motion.to.mode || "unknown";
    const modeLabel = mode === "rail" ? "Train" : mode === "bus" ? "Bus" : "Vehicle";
    features.push(point(lon, lat, {
      title: `${motion.to.agency} ${modeLabel}`,
      detail: motion.to.route ? `Route ${motion.to.route}` : "Route unknown",
      meta: "GTFS-RT position. Not a passenger count.",
      mode,
      occupancy: motion.to.occupancy || "unknown",
      track,
    }));
  }
  if (map.getSource("vehicles") && map.getLayoutProperty("vehicles", "visibility") !== "none") {
    map.getSource("vehicles").setData({ type: "FeatureCollection", features });
  }
}

function ingestVehicles(items) {
  const now = performance.now();
  const seen = new Set();
  for (const item of items || []) {
    seen.add(item.track);
    const current = sample(item.track, now) || item;
    state.motion.set(item.track, { from: current, to: item, t0: now, t1: now + 14000 });
  }
  for (const track of [...state.motion.keys()]) if (!seen.has(track)) state.motion.delete(track);
}
function sample(track, now) {
  const motion = state.motion.get(track);
  if (!motion) return null;
  const t = Math.min(1, (now - motion.t0) / Math.max(1, motion.t1 - motion.t0));
  return { lat: motion.from.lat + (motion.to.lat - motion.from.lat) * t, lon: motion.from.lon + (motion.to.lon - motion.from.lon) * t };
}

function draw(id, items, props) {
  const source = map.getSource(id);
  if (!source) return;
  source.setData({ type: "FeatureCollection", features: (items || []).filter((item) => item.lon != null && item.lat != null).map((item) => point(item.lon, item.lat, props(item))) });
}

function countOf(layer) {
  if (!layer || layer.status === "unknown" || layer.status === "unavailable") return null;
  return layer.count;
}

function asset(path) {
  return new URL(String(path).replace(/^\//, ""), new URL(".", window.location.href)).href;
}

function layerOn(id) {
  const input = document.querySelector(`input[data-layer="${id}"]`);
  return input ? input.checked : false;
}

function badgeFor(layer) {
  if (!layer) return "unknown";
  if (layer.record_kind === "estimate" || layer.status === "estimated") return "estimate";
  if (layer.status === "published") return "published";
  if (layer.stale || layer.status === "stale") return "stale";
  if (layer.status === "ok") return "measured";
  return layer.status || "unknown";
}

function paintLayerBadges(layers) {
  for (const [id] of TOGGLES) {
    const badge = document.querySelector(`.badge[data-for="${id}"]`);
    if (badge) badge.textContent = badgeFor(layers[id]);
  }
}

function setFreshness(layer) {
  const pill = document.getElementById("livepill");
  const offline = document.getElementById("offline");
  if (offline) offline.hidden = !state.liveOffline;
  if (!pill) return;
  let label = "unknown";
  let live = false;
  if (state.liveOffline) {
    label = "OFFLINE";
  } else
  if (layer && layer.status === "ok" && layer.fetched_at) {
    const age = Date.now() - Date.parse(layer.fetched_at);
    if (Number.isFinite(age) && age >= 0 && age < 180000) {
      live = true;
      label = "LIVE";
    } else label = "stale";
  } else if (layer && layer.status) label = layer.status;
  pill.classList.toggle("off", !live);
  pill.replaceChildren();
  const dot = document.createElement("i");
  pill.append(dot, document.createTextNode(" " + label));
}

const loadedDocs = {};
async function loadStatic(id, url) {
  if (loadedDocs[id] === url || !map.getSource(id)) return;
  const payload = await (await fetch(asset(url))).json();
  if (map.getSource(id)) map.getSource(id).setData(payload);
  if (id === "population") state.tracts = (payload.features || []).map((feature) => feature.properties);
  loadedDocs[id] = url;
}
async function loadDocument(id, layer, url) {
  if (!layer || (layer.status !== "ok" && layer.status !== "estimated")) return;
  const stamp = layer.fetched_at || "";
  if (loadedDocs[id] === stamp || !map.getSource(id)) return;
  const payload = await (await fetch(asset(url))).json();
  if (map.getSource(id)) map.getSource(id).setData(payload);
  if (id === "population") state.tracts = (payload.features || []).map((feature) => feature.properties);
  loadedDocs[id] = stamp;
}

function bakedLayer(status, note, extra) {
  return Object.assign({ status, fetched_at: "baked", note, count: null, items: null }, extra || {});
}

async function offlineSnapshot() {
  let kpis = {};
  try {
    kpis = await (await fetch(asset("data/kpis.json"))).json();
  } catch (err) {
    kpis = {};
  }
  return {
    ready: true,
    generated_at: null,
    live_feed: "offline",
    layers: {
      vehicles: bakedLayer("unknown", "Live feed offline. Vehicle positions are unknown."),
      incidents: bakedLayer("unknown", "Live feed offline. Road events are unknown."),
      rail: bakedLayer("unknown", "Live feed offline. Rail arrival waits are unknown."),
      crowd: bakedLayer("unknown", "Live feed offline. Schedule windows from the network are unknown. Weekday stop times baked in the tracts still respond to the hour slider."),
      events: bakedLayer("unknown", "Live feed offline. Event listings are unknown."),
      population: bakedLayer("ok", "Baked ACS 2023 population on TIGER 2023 tracts.", { year: "2023", count: 1330, dropped: 0, unknown_population: 0, record_kind: "census_tract" }),
      jobs: bakedLayer("estimated", "Baked LODES 2024 jobs. Annual typical weekday, estimate.", { record_kind: "estimate", count: 1329 }),
      residents: bakedLayer("estimated", "Baked LODES 2024 resident workers. Annual typical weekday, estimate.", { record_kind: "estimate", count: 1330 }),
      flows: bakedLayer("estimated", "Baked largest LODES 2024 flows. Annual typical weekday, estimate.", { record_kind: "estimate", count: 2500 }),
      traffic: bakedLayer("ok", "Baked typical annual road volume. Not a live speed.", { record_kind: "typical", count: 4032 }),
      routes: bakedLayer("ok", "Baked MARTA rail shapes.", { count: 4 }),
      ntd: kpis.ntd || bakedLayer("unknown", "NTD ridership file is missing."),
      airport_passengers: kpis.airport_passengers || bakedLayer("unknown", "ATL passenger file is missing."),
      tsa: kpis.tsa || bakedLayer("unknown", "TSA file is missing."),
      pressure: kpis.pressure || bakedLayer("unknown", "People pressure components are missing."),
      live_speed: bakedLayer("unknown", "No free live speed feed."),
    },
    movement_by_sector: { status: "unknown", note: "Live feed offline.", items: null },
  };
}

async function poll() {
  let snapshot;
  try {
    const response = await fetch(asset("api/snapshot"));
    if (!response.ok) throw new Error(String(response.status));
    snapshot = await response.json();
    state.liveOffline = false;
  } catch (err) {
    snapshot = await offlineSnapshot();
    state.liveOffline = true;
  }
  state.snapshot = snapshot;
  const layers = snapshot.layers || {};
  setFreshness(layers.vehicles);
  if (layers.vehicles && layers.vehicles.status === "ok") {
    ingestVehicles(layers.vehicles.items);
    state.samples.push({ t: Date.now(), n: layers.vehicles.count });
    if (state.samples.length > 24) state.samples.shift();
    drawMove();
  } else state.motion.clear();
  renderPanels(layers);
  paintLayerBadges(layers);
  try {
    if (layerOn("population")) await loadStatic("population", "/data/tracts.geojson");
    if (layerOn("jobs")) await loadStatic("jobs", "/data/jobs.geojson");
    if (layerOn("residents")) await loadStatic("residents", "/data/residents.geojson");
    if (layerOn("traffic")) await loadStatic("traffic", "/data/traffic.geojson");
    if (layerOn("flows")) await loadStatic("flows", "/data/flows.geojson");
    if (!state.railLoaded && map.getSource("routes")) {
      state.railLoaded = true;
      const rail = await (await fetch(asset("data/rail.geojson"))).json();
      if (map.getSource("routes")) map.getSource("routes").setData(rail);
    }
  } catch (err) {
    /* A heavy layer can fail without hiding the counts already on the panel. */
  }
  if (layers.crowd && (layers.crowd.status === "estimated" || layers.crowd.status === "ok")) {
    draw("crowd", layers.crowd.items, (item) => ({
      title: item.title || "Schedule window",
      detail: `Estimate. ${item.phase || "window"} · tier ${item.tier || "unknown"}`,
      meta: "Not a headcount. Boarding counts and airport passenger arrivals are unknown.",
      pressure: item.pressure || 0,
    }));
  }
  if (layers.waze && (layers.waze.status === "ok" || layers.waze.status === "stale")) {
    const when = layers.waze.updated_at || "unknown";
    draw("waze", layers.waze.items, (item) => ({
      title: item.subtype ? `${item.type} · ${item.subtype}` : item.type,
      detail: "Waze via GEMA",
      meta: `${layers.waze.stale ? "Stale. " : ""}Updated ${when}`,
    }));
  }
  if (layers.incidents && layers.incidents.status === "ok") {
    draw("incidents", layers.incidents.items, (item) => ({
      title: item.roadway || "Road event",
      detail: [item.kind, item.severity, item.lanes].filter(Boolean).join(" · "),
      meta: item.closure ? "Full closure reported." : "GDOT 511. Not a live speed.",
    }));
    const lines = (layers.incidents.items || []).filter((item) => item.line && item.line.length > 1).map((item) => ({
      type: "Feature",
      properties: {
        title: item.roadway || "Road event",
        detail: [item.kind, item.lanes].filter(Boolean).join(" · "),
        meta: item.severity || "Severity not published",
        severity: (item.severity || "").toLowerCase(),
        closure: item.closure ? "true" : "false",
      },
      geometry: { type: "LineString", coordinates: item.line },
    }));
    if (map.getSource("incident-lines")) map.getSource("incident-lines").setData({ type: "FeatureCollection", features: lines });
  }
  if (layers.events && layers.events.status === "ok") redrawScheduled();
  if (layers.cameras && layers.cameras.status === "ok") {
    draw("cameras", layers.cameras.items, (item) => ({ title: item.roadway || "Camera location", detail: item.direction ? `Facing ${item.direction}` : "Direction unknown", meta: "Location only. No image." }));
  }
  if (layers.gauges && layers.gauges.status === "ok") {
    draw("gauges", layers.gauges.items, (item) => ({ title: item.name || "Gauge", detail: item.value == null ? "Reading unknown" : String(item.value), meta: item.unit || "" }));
  }
  if (layers.road_weather && layers.road_weather.status === "ok") {
    draw("road_weather", layers.road_weather.items, (item) => ({ title: item.name || "Road weather", detail: item.temp_f == null ? "Temperature unknown" : `${item.temp_f} F`, meta: item.road_state || "Road state unknown" }));
  }
  if (layers.airspace && layers.airspace.status === "ok") {
    draw("airspace", layers.airspace.items, (item) => ({ title: "Airspace count", detail: `${item.count} aircraft in this cell`, meta: "Count only" }));
  }
  if (layers.stops && layers.stops.status === "ok") {
    draw("stops", layers.stops.items, (item) => ({ title: item.name, detail: "Rail station", meta: "Published stop list" }));
  }
  if (layers.routes && layers.routes.geojson && map.getSource("routes")) map.getSource("routes").setData(layers.routes.geojson);
  if (layers.radar && layers.radar.tiles && map.getSource("radar")) map.getSource("radar").setTiles([layers.radar.tiles]);
  renderPanels(layers);
}

function renderPanels(layers) {
  const vehicles = layers.vehicles || {};
  const incidents = countOf(layers.incidents);
  const crowd = layers.crowd || {};
  const population = layers.population || {};
  const bits = [];
  if (vehicles.status === "ok") {
    bits.push(`${vehicles.count} transit vehicles (${vehicles.rail ?? "?"} rail, ${vehicles.bus ?? "?"} bus).`);
  } else bits.push("Transit positions unknown.");
  bits.push(incidents == null ? "Road events unknown. Live speeds are unknown." : `${incidents} GDOT 511 road events. Live speeds are unknown.`);
  if (crowd.status === "estimated") {
    const windows = crowd.count || 0;
    bits.push(windows ? `${windows} schedule window${windows === 1 ? "" : "s"} active. Estimate, not a crowd count.` : "No schedule window overlaps now.");
  }
  else bits.push("Crowd estimate unknown.");
  if (population.status === "ok") bits.push(`Where people live: census ${population.year}, ${population.count} tracts.`);
  if (state.liveOffline) bits.unshift("Live feed offline.");
  document.getElementById("summary").textContent = bits.join(" ");
  const demand = document.getElementById("demand");
  const pressure = layers.pressure || {};
  if (demand) {
    const parts = pressure.components || {};
    const line = Object.entries(parts).map(([key, value]) => `${key.replaceAll("_", " ")}: ${value == null ? "unknown" : value}`).join(". ");
    demand.textContent = pressure.note ? `${pressure.note} ${line}` : (crowd.note || "People pressure has not been read yet.");
  }

  const hotspot = document.getElementById("hotspots");
  hotspot.replaceChildren();
  const ranked = sectorRows();
  if (!ranked) {
    const li = document.createElement("li");
    li.textContent = "Unknown";
    hotspot.append(li);
  } else if (!ranked.length) {
    const li = document.createElement("li");
    li.textContent = "No transit vehicles inside the sector disks.";
    hotspot.append(li);
  } else {
    for (const row of ranked.slice(0, 5)) {
      const li = document.createElement("li");
      li.textContent = `${row.name} · ${row.count} vehicles`;
      hotspot.append(li);
    }
  }

  const events = document.getElementById("now-events");
  events.replaceChildren();
  const current = ((layers.events && layers.events.items) || []).filter((item) => overlapsNow(item));
  if (!layers.events || layers.events.status !== "ok") {
    const li = document.createElement("li");
    li.textContent = "Unknown";
    events.append(li);
  } else if (!current.length) {
    const li = document.createElement("li");
    li.textContent = "No listing overlaps this hour.";
    events.append(li);
  } else {
    for (const item of current.slice(0, 4)) {
      const li = document.createElement("li");
      li.textContent = item.title;
      events.append(li);
    }
  }

  const airport = layers.airport || {};
  document.getElementById("airport-line").textContent = airport.status !== "ok"
    ? "Unknown"
    : airport.atl_listed ? (airport.summary || "ATL is named in the FAA bulletin.") : "ATL was not named in this FAA bulletin.";

  const keys = Object.keys(layers);
  const responded = keys.filter((key) => layers[key] && (layers[key].status === "ok" || layers[key].status === "stale")).length;
  document.getElementById("responding").textContent = `${responded} of ${keys.length} sources responded. Not a calibrated confidence score.`;

  const body = document.querySelector("#sources tbody");
  body.replaceChildren();
  for (const key of Object.keys(layers)) {
    const layer = layers[key];
    const row = document.createElement("tr");
    const name = document.createElement("td");
    name.textContent = key.replaceAll("_", " ");
    const status = document.createElement("td");
    const when = layer.updated_at || layer.fetched_at;
    status.textContent = `${layer.stale ? "stale" : layer.status}${when ? " · " + when.slice(0, 16).replace("T", " ") + "Z" : ""}`;
    row.append(name, status);
    body.append(row);
  }
  renderBars(ranked, layers);
  const previous = state.samples.length > 1 ? state.samples[state.samples.length - 2].n : null;
  const latest = state.samples.length ? state.samples[state.samples.length - 1].n : null;
  document.getElementById("delta").textContent = previous == null || latest == null
    ? "Unknown until a second transit-position poll."
    : `Transit positions ${latest - previous >= 0 ? "+" : ""}${latest - previous} since the previous poll (${latest} now).`;
  const crimeOn = document.querySelector('input[data-layer="crime"]');
  renderCrime(Boolean(crimeOn && crimeOn.checked));
}

function viewTime() {
  const hour = hourIndex();
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return Date.parse(`${day}T${String(hour).padStart(2, "0")}:30:00-05:00`);
}

function overlapsNow(item) {
  if (!item.start) return false;
  const now = viewTime();
  const start = Date.parse(item.start);
  const end = item.end ? Date.parse(item.end) : start + 3 * 3600 * 1000;
  return now >= start - 2 * 3600 * 1000 && now <= end + 90 * 60 * 1000;
}

function sectorRows() {
  const block = state.snapshot && state.snapshot.movement_by_sector;
  if (!block || block.status !== "ok" || !Array.isArray(block.items)) return null;
  return block.items;
}

function renderCrime(on) {
  const head = document.getElementById("crime-head");
  const list = document.getElementById("crime");
  if (!head || !list) return;
  head.hidden = !on;
  list.hidden = !on;
  list.replaceChildren();
  if (!on) return;
  const layer = state.snapshot && state.snapshot.layers && state.snapshot.layers.crime;
  if (!layer || layer.status !== "ok" || !layer.items) {
    const li = document.createElement("li");
    li.textContent = layer && layer.status === "unknown" ? "Unknown" : "Not loaded";
    list.append(li);
    return;
  }
  for (const row of layer.items.slice(0, 8)) {
    const li = document.createElement("li");
    li.textContent = `NPU ${row.npu} · ${row.count} reports`;
    list.append(li);
  }
}

function renderBars(ranked, layers) {
  const box = document.getElementById("bars");
  box.replaceChildren();
  if (!ranked) {
    box.textContent = "Unknown";
    return;
  }
  const max = Math.max(1, ...ranked.map((row) => row.count));
  for (const row of ranked.slice(0, 6)) {
    const line = document.createElement("div");
    line.className = "bar";
    const name = document.createElement("em");
    name.textContent = row.name;
    const track = document.createElement("span");
    const fill = document.createElement("i");
    fill.style.width = `${Math.round(100 * row.count / max)}%`;
    track.append(fill);
    const num = document.createElement("b");
    num.textContent = String(row.count);
    line.append(name, track, num);
    box.append(line);
  }
}

function drawMove() {
  const canvas = document.getElementById("movechart");
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (state.samples.length < 2) {
    document.getElementById("movenote").textContent = "Unknown until two transit-position polls.";
    return;
  }
  document.getElementById("movenote").textContent = "Observed transit-vehicle count this session. Not boardings and not a forecast.";
  const values = state.samples.map((sample) => sample.n);
  const min = Math.min(...values);
  const max = Math.max(...values);
  ctx.strokeStyle = "#3ecbff";
  ctx.beginPath();
  values.forEach((value, index) => {
    const x = (index / (values.length - 1)) * (canvas.width - 8) + 4;
    const y = canvas.height - 8 - ((value - min) / Math.max(1, max - min)) * (canvas.height - 16);
    if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

function redrawScheduled() {
  const items = (((state.snapshot || {}).layers || {}).events || {}).items || [];
  const active = items.filter((item) => item.lat != null && overlapsNow(item));
  draw("events", active, (item) => ({
    title: item.title,
    detail: item.source,
    meta: item.tier ? `Crowd tier ${item.tier} (estimate)` : "Crowd tier unknown",
  }));
}

function nearestTract(lat, lon) {
  let best = null;
  let bestD = 0.04;
  for (const tract of state.tracts || []) {
    const d = Math.hypot(tract.lat - lat, (tract.lon - lon) * Math.cos(lat * Math.PI / 180));
    if (d < bestD) { bestD = d; best = tract; }
  }
  return best;
}

function lineFor(label, value, suffix) {
  const row = document.createElement("p");
  row.textContent = `${label}: ${value == null ? "unknown" : value}${value == null ? "" : (suffix || "")}`;
  return row;
}

function hourIndex() {
  const value = Number(state.scheduleHour);
  return Number.isFinite(value) ? value : 12;
}

function transitAt(tract) {
  const layer = ((state.snapshot || {}).layers || {}).transit_activity || {};
  const departures = tract.departures;
  const scheduled = Array.isArray(departures) ? departures[hourIndex()] : null;
  const weight = (layer.weights || {})[tract.geoid];
  if (scheduled == null || !layer.departure_total || layer.ntd_daily == null || weight == null) {
    return { scheduled, scaled: null };
  }
  return { scheduled, scaled: Math.round(layer.ntd_daily * (scheduled / layer.departure_total) * (weight / 0.4)) };
}

function openTract(tract) {
  state.selectedTract = tract;
  const transit = transitAt(tract);
  const airport = tract.airport_passengers_hour == null ? null : tract.airport_passengers_hour;
  const parts = [transit.scaled, airport].filter((value) => value != null);
  const card = document.getElementById("card");
  card.replaceChildren();
  const handle = document.createElement("span");
  handle.className = "handle";
  const title = document.createElement("h3");
  title.textContent = tract.name ? `Tract ${tract.name}` : `Tract ${tract.geoid || tract.tract}`;
  const note = document.createElement("p");
  note.textContent = "Hypothesis. Each component is separate. Unknown stays blank here as unknown, not zero.";
  card.append(
    handle,
    title,
    note,
    lineFor("ACS 2023 population", tract.population, tract.density == null ? "" : ` · ${tract.density} per sq mi`),
    lineFor("LODES jobs", tract.jobs),
    lineFor("LODES resident workers", tract.resident_workers),
    lineFor(`Scheduled departures, hour ${hourIndex()}`, transit.scheduled),
    lineFor("Transit activity, hypothesis", transit.scaled),
    lineFor("Airport hour, hypothesis", airport),
    lineFor("Event attendance", null),
    lineFor("Enrollment", null),
    lineFor("Live road speed", null),
    lineFor("Hourly score", parts.length ? parts.reduce((sum, value) => sum + value, 0) : null),
  );
  const meta = document.createElement("p");
  meta.textContent = "The score adds only the non-null hourly hypotheses. Census and LODES are not hourly. Ridership is the October 2026 monthly total spread by the weekday schedule.";
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "Close";
  close.addEventListener("click", () => { card.hidden = true; });
  card.append(meta, close);
  card.hidden = false;
}

function openCard(properties) {
  const card = document.getElementById("card");
  card.replaceChildren();
  const handle = document.createElement("span");
  handle.className = "handle";
  const title = document.createElement("h3");
  title.textContent = properties.title || properties.name || "Detail";
  const detail = document.createElement("p");
  detail.textContent = properties.detail || "";
  const meta = document.createElement("p");
  meta.textContent = properties.meta || "";
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "Close";
  close.addEventListener("click", () => { card.hidden = true; });
  card.append(handle, title, detail, meta, close);
  card.hidden = false;
}

function clock() {
  const formatted = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date());
  document.getElementById("clock").textContent = formatted;
}
function buildToggles() {
  const box = document.getElementById("toggles");
  for (const [id, label, on] of TOGGLES) {
    const row = document.createElement("label");
    const name = document.createElement("span");
    name.textContent = label;
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = on;
    input.dataset.layer = id;
    input.addEventListener("change", () => setLayer(id, input.checked));
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.dataset.for = id;
    badge.textContent = "…";
    row.append(name, badge, input);
    box.append(row);
  }
  for (const [label, note] of DISABLED) {
    const row = document.createElement("label");
    row.className = "off";
    const name = document.createElement("span");
    name.textContent = label;
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = "unknown";
    badge.title = note;
    const input = document.createElement("input");
    input.type = "checkbox";
    input.disabled = true;
    row.append(name, badge, input);
    box.append(row);
  }
}

const whenRange = document.getElementById("when-range");
if (whenRange) {
  const nowHour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(new Date()));
  state.scheduleHour = nowHour;
  whenRange.value = String(nowHour);
  const paintHour = () => {
    state.scheduleHour = Number(whenRange.value);
    const label = document.getElementById("when-label");
    if (label) label.textContent = `${state.scheduleHour}:00 ET weekday. Schedule and transit hypothesis only.`;
    redrawScheduled();
    if (state.selectedTract) openTract(state.selectedTract);
  };
  whenRange.addEventListener("input", paintHour);
  paintHour();
}

buildToggles();
poll();
setInterval(poll, 12000);
clock();
setInterval(clock, 30000);
document.addEventListener("keydown", (event) => {
  if (event.key === "/" && document.activeElement !== search) { event.preventDefault(); search.focus(); }
});
