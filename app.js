const PRESETS = {
  metro: { center: [-84.42, 33.80], zoom: 8.55, pitch: 0, bearing: 0 },
  downtown: { center: [-84.392, 33.756], zoom: 13.2, pitch: 0, bearing: 0 },
  midtown: { center: [-84.384, 33.782], zoom: 13.2, pitch: 0, bearing: 0 },
  airport: { center: [-84.428, 33.641], zoom: 12.4, pitch: 0, bearing: 0 },
};

const TOGGLES = [
  ["draw", "Activity confluence by hour (estimate)", true],
  ["res_home", "Include residents & hotel guests (optional)", false],
  ["rel_hour", "Color relative to this hour's peak", false],
  ["districts", "Districts with area intel", true],
  ["nightlife", "Nightlife (open now)", true],
  ["d_s", "K-12 schools, by enrollment", true],
  ["d_u", "Colleges, by enrollment", true],
  ["d_h", "Hospitals, visitors by hours", true],
  ["d_v", "Stadiums and arenas", true],
  ["d_m", "Malls", true],
  ["d_a", "Attractions, museums, venues", true],
  ["d_p", "Major parks", true],
  ["d_t", "MARTA rail stations", true],
  ["aoi_1", "01 Transportation (registry)", true],
  ["aoi_2", "02 Events (registry)", true],
  ["aoi_3", "03 Workforce (registry)", true],
  ["aoi_4", "04 Consumer (registry)", true],
  ["aoi_5", "05 Social (registry)", true],
  ["aoi_b", "Site boundaries (campuses, malls, venues)", true],
  ["activity", "Work: public-facing jobs per acre", false],
  ["office", "Office jobs per acre", false],
  ["industrial", "Industrial jobs per acre", false],
  ["transport", "Transport jobs per acre", false],
  ["landuse", "Commercial land use", false],
  ["parks", "Parks", false],
  ["venues", "Venues", false],
  ["population", "Where people live", false],
  ["roads", "Traffic volume (optional)", false],
  ["stations", "Count stations without a road line", false],
  ["flows", "Commuter flows (estimate)", false],
  ["schedule", "Weekday scheduled stops", false],
  ["vehicles", "Transit vehicles", true],
  ["routes", "Rail lines", true],
  ["jobs", "All-jobs heat (estimate)", false],
  ["residents", "Resident workers (estimate)", false],
  ["incidents", "Road events (511)", false],
  ["crowd", "Crowd estimate", false],
  ["events", "Scheduled events (team schedules)", true],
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
  ["Station boardings", "Unknown. No free station-level ridership feed yet. Integration point ready."],
  ["Event listings (SeatGeek)", "Unknown. Not connected yet. Integration point ready."],
  ["Airport passengers", "Unknown. Aircraft in the air are not arrivals."],
  ["Live speeds", "Unknown. No free live speed feed. Gray means unknown, not free-flowing."],
  ["Popular times", "Unknown. Not using restricted sources."],
];

/* One story per tab. "full" layers carry the tab at full strength; "context" layers stay visible at 20%. */
const DEST_IDS = ["d_s", "d_u", "d_h", "d_v", "d_m", "d_a", "d_p", "d_t"];
const AOI_IDS = ["aoi_1", "aoi_2", "aoi_3", "aoi_4", "aoi_5"];
const MODE_SPEC = {
  all: { full: ["draw", "districts", "nightlife", "d_s", "d_p", "d_a"].concat(AOI_IDS, ["aoi_b", "routes", "vehicles", "events"]), context: [], primary: "draw" },
  aoi: { full: AOI_IDS.concat(["aoi_b", "districts"]), context: ["draw", "routes"], primary: "aoi" },
  places: { full: DEST_IDS.concat(["districts", "nightlife"]), context: ["draw", "routes"], primary: "dest" },
  work: { full: ["activity", "aoi_3"], context: ["routes"], primary: "activity" },
  traffic: { full: ["roads", "stations", "incidents"], context: ["draw"], primary: "roads" },
  transit: { full: ["vehicles", "routes", "schedule", "stops", "aoi_1"], context: ["draw"], primary: "schedule" },
  events: { full: ["events", "aoi_2", "aoi_b", "d_a"], context: ["draw", "routes"], primary: "events" },
  weather: { full: ["radar", "gauges", "road_weather"], context: ["draw"], primary: "radar" },
  airport: { full: ["transport", "routes"], context: ["draw"], primary: "transport" },
  movement: { full: ["routes"], context: ["draw"], primary: "flows" },
};
const MODES = Object.fromEntries(Object.entries(MODE_SPEC).map(([k, v]) => [k, v.full.concat(v.context)]));
const TIME_MODES = new Set(["transit", "movement", "all", "aoi", "places", "work", "events"]);

const map = new maplibregl.Map({
  container: "map",
  style: "https://tiles.openfreemap.org/styles/dark",
  center: PRESETS.metro.center,
  zoom: PRESETS.metro.zoom,
  pitch: 0,
  bearing: 0,
  maxPitch: 45,
  attributionControl: false,
  dragPan: true,
  scrollZoom: true,
  dragRotate: true,
  touchPitch: false,
  pitchWithRotate: false,
  touchZoomRotate: true,
  cooperativeGestures: false,
});
map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
map.addControl(new maplibregl.ScaleControl({ unit: "imperial" }), "bottom-left");

const STYLES = {
  dark: { title: "Dark street", url: "https://tiles.openfreemap.org/styles/dark", satellite: false, pitch: 0, terrain: false },
  light: { title: "Light street", url: "https://tiles.openfreemap.org/styles/liberty", satellite: false, pitch: 0, terrain: false },
  satellite: { title: "Satellite", url: "https://tiles.openfreemap.org/styles/dark", satellite: "full", pitch: 0, terrain: false },
  hybrid: { title: "Hybrid", url: "https://tiles.openfreemap.org/styles/dark", satellite: "hybrid", pitch: 0, terrain: false },
  city3d: { title: "3D city", url: "https://tiles.openfreemap.org/styles/dark", satellite: false, pitch: 45, terrain: false },
  terrain: { title: "Terrain", url: "https://tiles.openfreemap.org/styles/liberty", satellite: false, pitch: 50, terrain: true },
  analytical: { title: "Analytical", url: "https://tiles.openfreemap.org/styles/fiord", satellite: false, pitch: 0, terrain: false },
  minimal: { title: "Minimal", url: "https://tiles.openfreemap.org/styles/positron", satellite: false, pitch: 0, terrain: false },
};

const state = {
  mode: "all",
  styleId: "dark",
  threeD: false,
  vintages: null,
  snapshot: null,
  motion: new Map(),
  samples: [],
  landmarks: null,
  loadedUrl: STYLES.dark.url,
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

function ensureHatch() {
  if (map.hasImage("nodata-hatch")) return;
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#1a1d22";
  ctx.fillRect(0, 0, 16, 16);
  ctx.strokeStyle = "#4a4f57";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-2, 10);
  ctx.lineTo(10, -2);
  ctx.moveTo(4, 18);
  ctx.lineTo(18, 4);
  ctx.stroke();
  map.addImage("nodata-hatch", ctx.getImageData(0, 0, 16, 16), { pixelRatio: 2 });
}


/* City-first base. Restyles the OpenFreeMap dark vector tiles so Atlanta reads on its own,
   with every data layer off. Palette from the design review; all data is OpenStreetMap via OpenFreeMap. */
const CITY = {
  bg: "#111820", residential: "#1B242E", commercial: "#28313B", industrial: "#252B35",
  building: "#414C59", local: "#36424F", collector: "#56636F", arterial: "#697685", interstate: "#8995A3",
  park: "#1B342D", wood: "#16241F", water: "#122F42",
};
const CITY_HIDE = ["water", "landuse_residential", "landcover_wood", "landuse_park", "waterway", "building",
  "highway_path", "highway_minor", "highway_major_casing", "highway_major_inner", "highway_major_subtle",
  "highway_motorway_casing", "highway_motorway_inner", "highway_motorway_subtle", "road_area_pier", "road_pier"];
const CITY_ROADS = ["city-road-local", "city-road-collector", "city-road-arterial", "city-road-interstate", "city-buildings"];
function isCityStyle() { return /\/styles\/dark$/.test(state.loadedUrl || ""); }
function lineOnly() { return ["match", ["geometry-type"], ["LineString", "MultiLineString"], true, false]; }
function cityBase() {
  if (!isCityStyle() || map.getLayer("city-landuse")) return;
  const layers = map.getStyle().layers || [];
  state.baseSymbols = layers.filter((l) => l.type === "symbol" && l.source === "openmaptiles").map((l) => l.id);
  for (const id of CITY_HIDE) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", "none");
  if (map.getLayer("background")) map.setPaintProperty("background", "background-color", CITY.bg);
  const firstAfterBg = (layers.find((l) => l.type !== "background") || {}).id;
  const add = (spec) => { try { map.addLayer(spec, firstAfterBg); } catch (err) { /* style without this source layer */ } };
  add({ id: "city-landuse", type: "fill", source: "openmaptiles", "source-layer": "landuse",
    filter: ["match", ["get", "class"], ["residential", "neighbourhood", "suburb", "commercial", "retail", "industrial", "railway", "garages"], true, false],
    paint: { "fill-antialias": false, "fill-color": ["match", ["get", "class"],
      ["commercial", "retail"], CITY.commercial, ["industrial", "railway", "garages"], CITY.industrial, CITY.residential] } });
  add({ id: "city-wood", type: "fill", source: "openmaptiles", "source-layer": "landcover", minzoom: 9,
    filter: ["match", ["get", "class"], ["wood", "grass"], true, false],
    paint: { "fill-color": CITY.wood, "fill-opacity": 0.55, "fill-antialias": false } });
  add({ id: "city-park", type: "fill", source: "openmaptiles", "source-layer": "park",
    paint: { "fill-color": CITY.park, "fill-opacity": 0.9, "fill-antialias": false } });
  add({ id: "city-park-landuse", type: "fill", source: "openmaptiles", "source-layer": "landuse",
    filter: ["match", ["get", "class"], ["park", "cemetery", "pitch", "playground", "golf_course"], true, false],
    paint: { "fill-color": CITY.park, "fill-opacity": 0.85, "fill-antialias": false } });
  add({ id: "city-water", type: "fill", source: "openmaptiles", "source-layer": "water",
    filter: ["!=", ["get", "brunnel"], "tunnel"], paint: { "fill-color": CITY.water, "fill-antialias": true } });
  add({ id: "city-waterway", type: "line", source: "openmaptiles", "source-layer": "waterway", minzoom: 10,
    paint: { "line-color": CITY.water, "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.6, 15, 2.2] } });
  const road = (id, classes, color, minzoom, widths, opacity) => add({
    id, type: "line", source: "openmaptiles", "source-layer": "transportation", minzoom,
    filter: ["all", lineOnly(), ["match", ["get", "class"], classes, true, false]],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": color, "line-opacity": opacity, "line-width": ["interpolate", ["exponential", 1.4], ["zoom"]].concat(widths) } });
  road("city-road-local", ["minor", "service"], "#3E4A58", 11.5, [12, 0.35, 13, 0.6, 14, 1, 17, 4], ["interpolate", ["linear"], ["zoom"], 11.5, 0.3, 13, 0.75, 14, 0.9]);
  road("city-road-collector", ["secondary", "tertiary"], CITY.collector, 9.5, [10, 0.4, 13, 1.1, 17, 6], 0.95);
  road("city-road-arterial", ["primary", "trunk"], CITY.arterial, 7, [8, 0.5, 11, 1.1, 14, 2.4, 17, 9], 0.95);
  road("city-road-interstate", ["motorway"], CITY.interstate, 5, [6, 0.6, 9, 1.3, 12, 2.4, 14, 3.6, 17, 12], 1);
  add({ id: "city-buildings", type: "fill", source: "openmaptiles", "source-layer": "building", minzoom: 13.5,
    paint: { "fill-color": CITY.building, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13.5, 0, 15, 0.85], "fill-antialias": true } });
  if (map.getLayer("aeroway-area")) { try { map.setPaintProperty("aeroway-area", "fill-color", "#252B35"); } catch (err) { /* data-driven */ } }
  for (const id of ["aeroway-runway", "aeroway-taxiway"]) if (map.getLayer(id)) { try { map.setPaintProperty(id, "line-color", "#4B5765"); } catch (err) { /* data-driven */ } }
  styleCityLabels();
}
function setText(id, paint, layout) {
  if (!map.getLayer(id)) return;
  for (const [k, v] of Object.entries(paint || {})) { try { map.setPaintProperty(id, k, v); } catch (err) { /* keep basemap value */ } }
  for (const [k, v] of Object.entries(layout || {})) { try { map.setLayoutProperty(id, k, v); } catch (err) { /* keep basemap value */ } }
}
function styleCityLabels() {
  const halo = { "text-halo-color": CITY.bg, "text-halo-width": 1.4, "text-halo-blur": 0.4 };
  setText("highway_name_other", Object.assign({ "text-color": "#9AA6B2" }, halo), { "text-size": ["interpolate", ["linear"], ["zoom"], 13, 10, 17, 13] });
  setText("highway_name_motorway", Object.assign({ "text-color": "#B8C2CC" }, halo));
  setText("water_name", Object.assign({ "text-color": "#5F87A3" }, halo));
  setText("place_suburb", Object.assign({ "text-color": "#DCE3EA" }, { "text-halo-color": CITY.bg, "text-halo-width": 1.8 }),
    { "text-size": ["interpolate", ["linear"], ["zoom"], 11, 11, 13, 14, 15, 16] });
  setText("place_other", Object.assign({ "text-color": "#7D8894" }, halo), {});
  setText("place_village", Object.assign({ "text-color": "#7D8894" }, halo), { "text-size": ["interpolate", ["linear"], ["zoom"], 10, 10, 14, 12] });
  setText("place_town", Object.assign({ "text-color": "#93A0AD" }, halo), { "text-size": ["interpolate", ["linear"], ["zoom"], 8, 10, 12, 13] });
  setText("place_city", Object.assign({ "text-color": "#E6EDF3" }, halo));
  setText("place_city_large", Object.assign({ "text-color": "#F1F5F9" }, halo));
  if (map.getLayer("place_other")) map.setLayerZoomRange("place_other", 13, 24);
  if (map.getLayer("place_village")) map.setLayerZoomRange("place_village", 11, 24);
  if (map.getLayer("place_suburb")) map.setLayerZoomRange("place_suburb", 11, 24);
}
/* After overlays exist: streets and buildings sit above the activity fills so the grid reads through them,
   basemap labels sit above all area and line data, and our own markers stay on top. */
function orderCityLayers() {
  if (!isCityStyle() || !map.getLayer("city-landuse")) return;
  const before = map.getLayer("flows") ? "flows" : undefined;
  for (const id of CITY_ROADS) if (map.getLayer(id)) map.moveLayer(id, before);
  for (const id of ["mask", "mask-line"]) if (map.getLayer(id)) map.moveLayer(id, before);
  const top = map.getLayer("schedule") ? "schedule" : undefined;
  for (const id of state.baseSymbols || []) if (map.getLayer(id)) map.moveLayer(id, top);
  if (map.getLayer("centers-label")) map.moveLayer("centers-label");
  orderPeopleLayers();
  orderAoiLayers();
}

function tuneBasemap() {
  if (isCityStyle()) { cityBase(); return; }
  const skip = new Set(["satellite", "mask", "mask-line", "population", "population-nodata", "activity", "activity-3d", "office", "industrial", "transport", "landuse", "landuse-line", "parks", "roads", "flows", "routes", "routes-glow"]);
  for (const layer of map.getStyle().layers || []) {
    if (skip.has(layer.id)) continue;
    const id = layer.id.toLowerCase();
    try {
      if (layer.type === "background") map.setPaintProperty(layer.id, "background-color", "#0d1117");
      if (layer.type === "fill" && id.includes("water")) map.setPaintProperty(layer.id, "fill-color", "#0a1a26");
      if (layer.type === "line" && /road|street|highway|bridge/.test(id) && !id.includes("rail")) {
        map.setPaintProperty(layer.id, "line-color", "#1f2630");
      }
      if (layer.type === "symbol") {
        map.setPaintProperty(layer.id, "text-color", "#8b949e");
        map.setPaintProperty(layer.id, "text-halo-color", "#0d1117");
        map.setPaintProperty(layer.id, "text-halo-width", 1);
        if (typeof layer.layout["text-size"] === "number") {
          map.setLayoutProperty(layer.id, "text-size", Math.min(layer.layout["text-size"], 12));
        }
      }
    } catch (err) {
      /* Some basemap paints are data-driven and reject a flat replacement. */
    }
  }
}

/* Annual traffic volume: muted steel blue, distinct from cyan transit and amber activity.
   Width follows vehicles per day and zoom. Annual counts, never congestion or speed. */
const TRAFFIC_COLOR = ["step", ["coalesce", ["get", "aadt"], 0], "#4F6D8A", 25000, "#6F92B5", 75000, "#86A9CC", 150000, "#9DBEDF"];
function trafficWidth(k) {
  const a = ["coalesce", ["get", "aadt"], 0];
  const w = (lo, hi) => ["step", a, lo * k, 25000, (lo + (hi - lo) * 0.3) * k, 75000, (lo + (hi - lo) * 0.62) * k, 150000, hi * k];
  return ["interpolate", ["linear"], ["zoom"], 8, w(0.5, 2.8), 11, w(0.9, 4.5), 14, w(1.6, 8)];
}
const TRAFFIC_LEGEND = [["#4F6D8A", "5,000 – 25,000", 1.5], ["#6F92B5", "25,000 – 75,000", 3], ["#86A9CC", "75,000 – 150,000", 4.5], ["#9DBEDF", "150,000+", 6]];
const POP_RAMP = ["#1E2A38", "#26405A", "#2F5A80", "#3D76A3", "#5B95C2"];
const WARM = ["step", ["coalesce", ["get", "public_per_acre"], 0], "#3d1f00", 1, "#7c3a00", 3, "#c2570c", 10, "#f08c1a", 30, "#fbbf24", 100, "#fff3c4"];
const OFFICE_COLOR = ["step", ["coalesce", ["get", "office_per_acre"], 0], "#2e1065", 1, "#4c1d95", 5, "#7c3aed", 15, "#c4b5fd"];
const INDUSTRIAL_COLOR = ["step", ["coalesce", ["get", "industrial_per_acre"], 0], "#3f3f46", 1, "#52525b", 5, "#a1a1aa", 15, "#e4e4e7"];
const TRANSPORT_COLOR = ["step", ["coalesce", ["get", "transport_per_acre"], 0], "#155e75", 1, "#0e7490", 5, "#22d3ee", 20, "#ecfeff"];

/* Scale-dependent activity. Metro zoom: only cells at 10+ jobs per acre (the activity centers carry the story).
   Mid zoom: cells at 1+ per acre, softer as streets and buildings appear. k scales it all when a tab fades the layer. */
function activityOpacity(prop, k) {
  const v = ["coalesce", ["get", prop], 0];
  const f = (x) => Math.round(x * (k == null ? 1 : k) * 100) / 100;
  return ["interpolate", ["linear"], ["zoom"],
    9, ["case", [">=", v, 10], f(0.62), 0],
    11, ["case", [">=", v, 10], f(0.66), [">=", v, 3], f(0.3), 0],
    12.5, ["case", [">=", v, 3], f(0.6), f(0.34)],
    14, ["case", [">=", v, 3], f(0.48), f(0.26)],
    16, f(0.24),
  ];
}
function addFill(id, source, color, extra) {
  if (map.getLayer(id)) return;
  map.addLayer(Object.assign({
    id,
    type: "fill",
    source,
    paint: { "fill-color": color, "fill-opacity": 0.85, "fill-antialias": false },
  }, extra || {}));
}


/* ---------- Where people go: daytime draw, destinations, district intel ---------- */
const DEST_CATS = {
  s: { id: "d_s", color: "#60a5fa", text: "#bfdbfe", label: "K-12 school", size: "size = enrollment" },
  u: { id: "d_u", color: "#a78bfa", text: "#ddd6fe", label: "College or university", size: "size = enrollment" },
  h: { id: "d_h", color: "#f87171", text: "#fecaca", label: "Hospital", size: "size = beds · people = visitors by hours" },
  v: { id: "d_v", color: "#fbbf24", text: "#fde68a", label: "Stadium or arena", size: "size = published seats" },
  m: { id: "d_m", color: "#f472b6", text: "#fbcfe8", label: "Mall", size: "size = mapped footprint" },
  a: { id: "d_a", color: "#fb923c", text: "#fed7aa", label: "Attraction, museum, venue", size: "fixed size" },
  p: { id: "d_p", color: "#4ade80", text: "#bbf7d0", label: "Major park", size: "size = area" },
  t: { id: "d_t", color: "#67e8f9", text: "#cffafe", label: "MARTA rail station", size: "size = scheduled trains" },
};
const DEST_SIZE = { s: [100, 3500, 1.2, 3.6, 3, 10], u: [300, 48000, 2.2, 10, 5, 24], h: [40, 950, 2, 6, 5, 14], v: [4000, 71000, 3.5, 11, 8, 26], m: [3, 80, 2, 5, 5, 12], p: [20, 1500, 1.5, 6, 4, 12], t: [100, 730, 2.2, 5, 5, 11] };
const DEST_KNOWN = ["==", ["typeof", ["get", "d"]], "number"];
function destRadius(c) {
  if (c === "a") return ["interpolate", ["linear"], ["zoom"], 9, 2, 14, 5];
  const s = DEST_SIZE[c];
  const v = ["sqrt", ["coalesce", ["get", "d"], 0]];
  const lo = Math.sqrt(s[0]), hi = Math.sqrt(s[1]);
  return ["interpolate", ["linear"], ["zoom"],
    9, ["case", DEST_KNOWN, ["interpolate", ["linear"], v, lo, s[2], hi, s[3]], 2],
    14, ["case", DEST_KNOWN, ["interpolate", ["linear"], v, lo, s[4], hi, s[5]], 4.5]];
}
function destOpacity(c, k) {
  const f = (x) => Math.round(x * (k == null ? 1 : k) * 100) / 100;
  const d = ["coalesce", ["get", "d"], 0];
  if (c === "s") return ["interpolate", ["linear"], ["zoom"], 9, ["case", [">=", d, 2500], f(0.9), 0], 10.5, ["case", [">=", d, 1200], f(0.9), 0], 11.5, f(0.9)];
  if (c === "a") return ["interpolate", ["linear"], ["zoom"], 10.5, 0, 11.5, f(0.9)];
  if (c === "p") return ["interpolate", ["linear"], ["zoom"], 9, ["case", [">=", d, 150], f(0.85), 0], 11, f(0.85)];
  if (c === "m") return ["interpolate", ["linear"], ["zoom"], 9.5, 0, 10.5, f(0.9)];
  return f(0.92);
}
const DRAW_RAMP = ["#2a1340", "#4b1d63", "#7b2a7a", "#b23a7a", "#e0607a", "#ffb38a"];
const DRAW_COLOR = ["step", ["coalesce", ["get", "pa"], 0], DRAW_RAMP[0], 2, DRAW_RAMP[1], 5, DRAW_RAMP[2], 15, DRAW_RAMP[3], 40, DRAW_RAMP[4], 100, DRAW_RAMP[5]];
function drawOpacity(k) {
  const v = ["coalesce", ["get", "pa"], 0];
  const f = (x) => Math.round(x * (k == null ? 1 : k) * 100) / 100;
  return ["interpolate", ["linear"], ["zoom"],
    9, ["case", [">=", v, 15], f(0.62), [">=", v, 5], f(0.36), 0],
    11, ["case", [">=", v, 5], f(0.6), [">=", v, 2], f(0.3), 0],
    12.5, ["case", [">=", v, 2], f(0.5), f(0.22)],
    14, ["case", [">=", v, 2], f(0.36), f(0.18)],
    16, f(0.16),
  ];
}
const DISTRICT_FADE = (a) => ["interpolate", ["linear"], ["zoom"], 11.6, a, 12.5, 0];
/* v26 level-of-detail: major centers fade in 9.2-9.8, minor districts 9.8-10.4, hexes take over above 12.6 (unchanged) */
const DIST_FADE_MAJ = (a) => ["interpolate", ["linear"], ["zoom"], 9.2, 0, 9.8, a, 11.6, a, 12.5, 0];
const DIST_FADE_MIN = (a) => ["interpolate", ["linear"], ["zoom"], 9.8, 0, 10.4, a, 11.6, a, 12.5, 0];
const METRO_FADE = ["interpolate", ["linear"], ["zoom"], 9.4, 1, 10.2, 0];
const STATIC_BADGES = { aoi_1: "registry", aoi_2: "registry", aoi_3: "registry", aoi_4: "registry", aoi_5: "registry", aoi_b: "mapped", draw: "estimate", districts: "derived", d_s: "measured", d_u: "measured", d_h: "measured", d_v: "published", d_m: "mapped", d_a: "mapped", d_p: "mapped", d_t: "schedule", events: "schedule", res_home: "estimate", rel_hour: "estimate" };
const STATIC_SOURCES = [
  ["people by hour", "estimate · ATUS 2021–24 curves (night tail: ATUS 2003–24 pooled) × Census 2020 block pop, LODES 2024 jobs by industry, NCES, IPEDS, OSM places; H3 res 8"],
  ["k-12 schools", "NCES Common Core of Data 2023–24 (Urban Institute Education Data Portal), public schools"],
  ["colleges", "IPEDS fall enrollment 2023, headcount incl. part-time and online"],
  ["hospitals", "CMS Provider of Services file, Q1 2025 (beds)"],
  ["malls, attractions, parks", "OpenStreetMap, Geofabrik Georgia extract 13 Dec 2026"],
  ["rail stations", "MARTA weekday GTFS schedule"],
  ["site registry", "2,2xx records · OSHA ITA 2024 (250+ employees), CMS POS Q1 2025, IPEDS 2023, MARTA GTFS, published venue listings, OSM 13 Dec 2026"],
  ["station boardings", "not connected (no free per-station feed)"],
  ["event listings", "schedules: Wikipedia + ESPN public times; ticketing feeds not connected"],
];
function fmtN(n) { return Number(n).toLocaleString("en-US"); }
function asArr(v) { if (Array.isArray(v)) return v; if (typeof v === "string" && v.charAt(0) === "[") { try { return JSON.parse(v); } catch (err) { return []; } } return []; }
function kmBetween(lon1, lat1, lon2, lat2) { const k = Math.cos(33.8 * Math.PI / 180); return Math.hypot((lon1 - lon2) * 111.32 * k, (lat1 - lat2) * 111.32); }
function districtAt(lng, lat) {
  let best = null;
  for (const f of state.districts || []) {
    const c = f.geometry.coordinates; const d = kmBetween(lng, lat, c[0], c[1]);
    if (d <= f.properties.r && (!best || d < best.d)) best = { d, f };
  }
  return best ? best.f : null;
}
function updateDestLabels() {
  if (!map.getLayer("dest-label")) return;
  const on = Object.keys(DEST_CATS).filter((c) => layerOn(DEST_CATS[c].id));
  map.setFilter("dest-label", ["in", ["get", "c"], ["literal", on]]);
  map.setLayoutProperty("dest-label", "visibility", on.length ? "visible" : "none");
}
function addPeopleLayers() {
  if (!map.getSource("draw")) {
    map.addSource("draw", { type: "geojson", data: empty(), attribution: "Census LODES 2024, NCES CCD 2023-24, IPEDS 2023, OpenStreetMap" });
    const before = map.getLayer("industrial") ? "industrial" : undefined;
    map.addLayer({ id: "draw", type: "fill", source: "draw", layout: { visibility: "none" }, paint: { "fill-color": DRAW_COLOR, "fill-opacity": drawOpacity(1), "fill-antialias": false } }, before);
  }
  if (!map.getSource("dest")) {
    map.addSource("dest", { type: "geojson", data: empty(), attribution: "NCES, IPEDS, CMS, OpenStreetMap, MARTA GTFS" });
    for (const c of ["p", "m", "a", "s", "h", "u", "v", "t"]) {
      const cat = DEST_CATS[c];
      map.addLayer({ id: cat.id, type: "circle", source: "dest", filter: ["==", ["get", "c"], c], layout: { visibility: "none" },
        paint: {
          "circle-radius": destRadius(c),
          "circle-color": ["case", DEST_KNOWN, cat.color, c === "a" ? cat.color : "#5b6270"],
          "circle-opacity": destOpacity(c, 1),
          "circle-stroke-color": ["case", DEST_KNOWN, "#0b0f14", c === "a" ? "#0b0f14" : cat.color],
          "circle-stroke-width": ["case", DEST_KNOWN, 0.7, c === "a" ? 0.7 : 1.4],
          "circle-stroke-opacity": destOpacity(c, 1),
        } });
      map.on("mouseenter", cat.id, onPointer);
      map.on("mouseleave", cat.id, onPointer);
    }
    const textColor = ["match", ["get", "c"]];
    for (const c of Object.keys(DEST_CATS)) textColor.push(c, DEST_CATS[c].text);
    textColor.push("#e5e7eb");
    map.addLayer({ id: "dest-label", type: "symbol", source: "dest", minzoom: 12.5,
      layout: { "text-field": ["get", "n"], "text-size": 11, "text-font": ["Noto Sans Regular"], "text-offset": [0, 0.9], "text-anchor": "top",
        "text-optional": true, "text-padding": 3, "text-max-width": 9, "symbol-sort-key": ["-", 0, ["coalesce", ["get", "d"], 0]] },
      paint: { "text-color": textColor, "text-halo-color": "#0d1117", "text-halo-width": 1.3 } });
  }
  if (!map.getSource("districts")) {
    map.addSource("districts", { type: "geojson", data: empty(), attribution: "CityPulse derived profile" });
    map.addLayer({ id: "districts", type: "circle", source: "districts", maxzoom: 12.6, layout: { visibility: "none" },
      paint: {
        "circle-radius": ["interpolate", ["exponential", 2], ["zoom"], 0, ["*", ["coalesce", ["get", "r"], 1.5], 1000 / 65044], 22, ["*", ["coalesce", ["get", "r"], 1.5], 1000 * 4194304 / 65044]],
        "circle-color": "rgba(253, 242, 248, 0.05)",
        "circle-stroke-color": "#f5d0fe",
        "circle-stroke-width": 1.3,
        "circle-opacity": DIST_FADE_MAJ(1),
        "circle-stroke-opacity": DIST_FADE_MAJ(0.85),
      } });
    map.addLayer({ id: "districts-label", type: "symbol", source: "districts", maxzoom: 12.6, filter: [">=", ["get", "draw"], 60000], layout: { visibility: "none",
        "text-field": ["format", ["get", "name"], { "font-scale": 1 }, "\n", {},
          ["concat", ["case", ["has", "lab"], ["get", "lab"], ""], ""], { "font-scale": 0.76 }],
        "text-size": ["interpolate", ["linear"], ["zoom"], 8, 11.5, 11, 14.5],
        "text-font": ["Noto Sans Regular"],
        "text-variable-anchor": ["center", "bottom", "top", "left", "right"],
        "text-radial-offset": 0.6, "text-allow-overlap": false, "text-padding": 2,
        "symbol-sort-key": ["-", 0, ["coalesce", ["get", "draw"], 0]] },
      paint: { "text-color": "#fdf2f8", "text-halo-color": "#111820", "text-halo-width": 1.6, "text-opacity": DIST_FADE_MAJ(1) } });
    map.addLayer({ id: "districts-label-minor", type: "symbol", source: "districts", minzoom: 9.7, maxzoom: 12.6, filter: ["<", ["get", "draw"], 60000], layout: { visibility: "none",
        "text-field": ["format", ["get", "name"], { "font-scale": 1 }, "\n", {},
          ["concat", ["case", ["has", "lab"], ["get", "lab"], ""], ""], { "font-scale": 0.76 }],
        "text-size": ["interpolate", ["linear"], ["zoom"], 8, 11.5, 11, 14.5],
        "text-font": ["Noto Sans Regular"],
        "text-variable-anchor": ["center", "bottom", "top", "left", "right"],
        "text-radial-offset": 0.6, "text-allow-overlap": false, "text-padding": 3,
        "symbol-sort-key": ["-", 0, ["coalesce", ["get", "draw"], 0]] },
      paint: { "text-color": "#fdf2f8", "text-halo-color": "#111820", "text-halo-width": 1.6, "text-opacity": DIST_FADE_MIN(1) } });
    map.on("mouseenter", "districts", onPointer);
    map.on("mouseleave", "districts", onPointer);
  }
  if (!map.getSource("metro")) {
    map.addSource("metro", { type: "geojson", data: state.metroFC || empty(), attribution: "CityPulse derived roll-up" });
    /* style copied from the basemap place_city_large layer (Noto Sans Regular, no letter-spacing, title case) and the district labels (same colour, halo, 0.76 count line);
       size curve = 1.25x the district label curve (11.5 at z8 -> 14.5 at z11), so Atlanta is one step above the neighbourhoods */
    map.addLayer({ id: "metro-label", type: "symbol", source: "metro", maxzoom: 10.3, layout: { visibility: "none",
        "text-field": ["format", ["get", "name"], { "font-scale": 1 }, "\n", {}, ["coalesce", ["get", "lab"], ""], { "font-scale": 0.76 }],
        "text-size": ["interpolate", ["linear"], ["zoom"], 5, 12, 8, 14.4, 11, 18.1],
        "text-font": ["Noto Sans Regular"], "text-line-height": 1.2,
        "text-anchor": "bottom", "text-offset": [0, 0.3], "text-justify": "center", "text-allow-overlap": true, "text-ignore-placement": true },
      paint: { "text-color": "#fdf2f8", "text-halo-color": "#111820", "text-halo-width": 1.6, "text-opacity": METRO_FADE } });
  }
  if (!map.getSource("nightlife")) {
    map.addSource("nightlife", { type: "geojson", data: state.nightFeats ? { type: "FeatureCollection", features: state.nightFeats } : empty(), attribution: "OpenStreetMap; Georgia DOR alcohol licenses" });
    map.addLayer({ id: "nightlife", type: "circle", source: "nightlife", minzoom: 10.4, filter: ["==", ["get", "o"], 1], layout: { visibility: "none" },
      paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 10.4, 1.6, 13, 2.8, 15, 4, 17, 6], "circle-color": "#c084fc", "circle-opacity": 0.3, "circle-stroke-color": "#e9d5ff", "circle-stroke-width": 0.6, "circle-stroke-opacity": 0.35 } });
  }
  /* hide the basemap's own "Atlanta" place label (and its dot) while ours shows, so there is no duplicate; re-applied on every style load */
  for (const id of ["place_city_large", "place_city", "label_city_capital", "label_city", "label_town"]) {
    if (!map.getLayer(id)) continue;
    const hide = ["interpolate", ["linear"], ["zoom"], 9.4, ["case", ["==", ["coalesce", ["get", "name_en"], ["get", "name"]], "Atlanta"], 0, 1], 10.2, 1];
    try { map.setPaintProperty(id, "text-opacity", hide); map.setPaintProperty(id, "icon-opacity", id.startsWith("place_") ? ["interpolate", ["linear"], ["zoom"], 9.4, ["case", ["==", ["coalesce", ["get", "name_en"], ["get", "name"]], "Atlanta"], 0, 0.7], 10.2, 0.7] : hide); } catch (err) { /* style not ready */ }
  }
  if (!state.peopleClick) {
    state.peopleClick = true;
    map.on("click", (event) => {
      if (window.__pmClick && window.__pmClick(event)) return;
      const tp = window.matchMedia && matchMedia("(pointer: coarse)").matches ? 12 : 7;
      const box = [[event.point.x - tp, event.point.y - tp], [event.point.x + tp, event.point.y + tp]];
      const z = map.getZoom();
      const maxRk = z < 10.5 ? 1 : z < 12.8 ? 2 : 3;
      const evh = map.getLayer("ev-dot") && layerOn("events") ? map.queryRenderedFeatures(box, { layers: ["ev-dot"] }) : [];
      if (evh.length) { openEventVenue(evh[0].properties.vk); return; }
      const aoiIds = AOI_IDS.filter((id) => map.getLayer(id));
      const ap = (aoiIds.length ? map.queryRenderedFeatures(box, { layers: aoiIds }) : []).filter((f) => (Number(f.properties.rk) || 3) <= maxRk);
      if (ap.length) { openAoi(ap[0].properties); return; }
      const destIds = DEST_IDS.filter((id) => map.getLayer(id));
      const pts = destIds.length ? map.queryRenderedFeatures(box, { layers: destIds }) : [];
      if (pts.length) { openDest(pts[0].properties, pts[0].geometry.coordinates); return; }
      const nl = map.getLayer("nightlife") && z >= 10.4 && layerOn("nightlife") ? map.queryRenderedFeatures(box, { layers: ["nightlife"] }) : [];
      if (nl.length) { openNight(nl[0].properties); return; }
      const bd = map.getLayer("aoi-bounds") && z >= 12 ? map.queryRenderedFeatures(event.point, { layers: ["aoi-bounds"] }) : [];
      if (bd.length && state.aoiIndex && state.aoiIndex[bd[0].properties.id]) { openAoi(state.aoiIndex[bd[0].properties.id]); return; }
      if (z < 9.8 && map.getLayer("metro-label") && map.queryRenderedFeatures(box, { layers: ["metro-label"] }).length) { openMetro(); return; }
      const dl = z < 9.4 ? [] : map.queryRenderedFeatures(box, { layers: ["districts-label", "districts-label-minor"].filter((id) => map.getLayer(id)) });
      if (dl.length) { openIntel(dl[0].properties); return; }
      const hx = map.getLayer("draw") ? map.queryRenderedFeatures(event.point, { layers: ["draw"] }) : [];
      const rh = confRingHit(event.point, tp + 4); if (rh) { openIntel(rh.properties); return; }
      if (hx.length) { openConf(hx[0].properties, event.lngLat); return; }
      const ds = map.getLayer("districts") ? map.queryRenderedFeatures(event.point, { layers: ["districts"] }) : [];
      if (ds.length && z >= 9.4) openIntel(ds[0].properties);
    });
  }
}
function orderPeopleLayers() {
  for (const id of ["nightlife", "d_p", "d_m", "d_a", "d_s", "d_h", "d_u", "d_v", "d_t", "dest-label", "districts", "districts-label-minor", "districts-label", "metro-label"]) if (map.getLayer(id)) map.moveLayer(id);
}
function richCard(title, nodes) {
  const card = document.getElementById("card");
  card.replaceChildren();
  if (window.innerWidth <= 800 && !state._cardRefresh) document.body.classList.remove("m-time-open");
  const handle = document.createElement("span"); handle.className = "handle";
  const h = document.createElement("h3"); h.textContent = title;
  const close = document.createElement("button"); close.type = "button"; close.textContent = "Close";
  close.addEventListener("click", () => { card.hidden = true; });
  card.append(handle, h, ...nodes, close);
  card.hidden = false;
  card.scrollTop = 0;
}
function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
function tagEl(kind) { const names = { m: "measured", e: "estimate", u: "unknown", d: "derived", s: "schedule", p: "published", o: "mapped" }; return el("span", "tag " + kind, names[kind]); }
function irow(label, value, kind, source) {
  const row = el("div", "irow");
  const top = el("div", "itop");
  top.append(el("b", "", label), el("span", "ival", value), tagEl(kind));
  row.append(top);
  if (source) row.append(el("small", "", source));
  return row;
}
function districtLink(f) {
  if (!f) return [];
  const b = el("button", "intel-link", "Area intel: " + f.properties.name + " →");
  b.type = "button";
  b.addEventListener("click", () => openIntel(f.properties));
  return [b];
}
function ridershipFor(name) {
  const r = state.ridership;
  if (r && r.status === "ok" && r.stations && r.stations[name] != null) return irow("Station boardings", fmtN(r.stations[name]) + " per weekday", "m", (r.source || "MARTA") + ", " + (r.vintage || ""));
  return irow("Station boardings", "Unknown", "u", "No free station-level ridership feed yet. Integration point ready; MARTA data pending.");
}

/* ---------- Scheduled events (team/league schedules via Wikipedia, CC BY-SA 4.0) ---------- */
const EV_STATE = {
  arrivals: { label: "Arrivals window (estimate)", color: "#fb923c", w: 3, kind: "e" },
  progress: { label: "In progress (scheduled, not confirmed live)", color: "#facc15", w: 3, kind: "s" },
  departures: { label: "Departures window (estimate)", color: "#f472b6", w: 3, kind: "e" },
  today: { label: "Today", color: "#fde68a", w: 2.3, kind: "s" },
  weekend: { label: "This weekend", color: "#fdba74", w: 2, kind: "s" },
  upcoming: { label: "Next 7 days", color: "#c4b5fd", w: 1.3, kind: "s" },
  later: { label: "Later (next 10 weeks)", color: "#7c6fae", w: 0.8, kind: "s" },
  ended: { label: "Ended", color: "#4b5563", w: 0.5, kind: "s" },
  cancelled: { label: "Cancelled or postponed", color: "#6b7280", w: 0.7, kind: "u" },
};
const ET_TZ = "America/New_York";
function etDay(ms) { return new Intl.DateTimeFormat("en-CA", { timeZone: ET_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms)); }
function etWd(ms) { return new Intl.DateTimeFormat("en-US", { timeZone: ET_TZ, weekday: "short" }).format(new Date(ms)); }
function weekendDays(now) {
  const out = [];
  for (let i = 0; i < 7; i++) { const ms = now + i * 86400000; const wd = etWd(ms); if (wd === "Fri" || wd === "Sat" || wd === "Sun") out.push(etDay(ms)); if (wd === "Sun") break; }
  return out;
}
function eventState(e, now) {
  const F = state.eventsFeed || {};
  if (e.status === "cancelled" || e.status === "postponed") return "cancelled";
  if (e.status === "final") return "ended";
  const today = etDay(now);
  if (e.start_utc && !e.date_tbd) {
    const s = Date.parse(e.start_utc), H = 3600000;
    const end = s + ((F.durations_h || {})[e.kind] || 2.5) * H;
    if (now >= end + (F.depart_h || 1.5) * H) return "ended";
    if (now >= end) return "departures";
    if (now >= s) return "progress";
    if (now >= s - (F.arrive_h || 2) * H) return "arrivals";
  } else if (e.date_et < today) return "ended";
  if (e.date_et === today) return "today";
  if (weekendDays(now).includes(e.date_et)) return "weekend";
  if (Date.parse(e.date_et + "T12:00:00Z") - now < 7 * 86400000) return "upcoming";
  return "later";
}
function evWhen(e) {
  if (e.date_tbd) return "Date not final: " + e.date_tbd + ", time TBD";
  if (e.start_utc) return new Intl.DateTimeFormat("en-US", { timeZone: ET_TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(e.start_utc)) + " ET";
  const d = new Date(e.date_et + "T12:00:00Z");
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }).format(d) + " · time not listed";
}
function evFetched() { const f = (state.eventsFeed || {}).fetched_at; return f ? new Intl.DateTimeFormat("en-US", { timeZone: ET_TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(f)) + " ET" : "unknown"; }
function evList() { const F = state.eventsFeed; return F && F.status === "ok" && Array.isArray(F.events) ? F.events : []; }
function ensureEventLayers() {
  if (map.getSource("evsched")) return;
  map.addSource("evsched", { type: "geojson", data: empty(), attribution: "Schedules: Wikipedia (CC BY-SA 4.0)" });
  const vis = layerOn("events") ? "visible" : "none";
  map.addLayer({ id: "ev-glow", type: "circle", source: "evsched", filter: [">=", ["get", "w"], 2], layout: { visibility: vis },
    paint: { "circle-color": ["get", "color"], "circle-radius": ["*", ["get", "r"], 2.1], "circle-blur": 0.9, "circle-opacity": 0.45 } });
  map.addLayer({ id: "ev-dot", type: "circle", source: "evsched", layout: { visibility: vis, "circle-sort-key": ["get", "w"] },
    paint: { "circle-color": ["get", "color"], "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, ["*", ["get", "r"], 0.6], 12, ["get", "r"], 15, ["*", ["get", "r"], 1.3]],
      "circle-opacity": ["case", [">=", ["get", "w"], 2], 0.95, 0.7], "circle-stroke-color": ["case", ["==", ["get", "st"], "cancelled"], "#9ca3af", "#ffffff"],
      "circle-stroke-width": ["case", [">=", ["get", "w"], 2], 2, 1], "circle-stroke-opacity": 0.85 } });
  map.addLayer({ id: "ev-label", type: "symbol", source: "evsched", filter: ["any", [">=", ["get", "w"], 2], ["all", [">=", ["get", "w"], 1.3], [">=", ["zoom"], 9.5]], [">=", ["zoom"], 11.5]], layout: { visibility: vis,
      "text-field": ["format", ["get", "title"], { "font-scale": 0.9 }, "\n", {}, ["get", "when"], { "font-scale": 0.75 }], "text-font": ["Noto Sans Bold"], "text-size": 12,
      "text-offset": [0, 1.4], "text-anchor": "top", "text-max-width": 14, "symbol-sort-key": ["-", 10, ["get", "w"]] },
    paint: { "text-color": ["get", "color"], "text-halo-color": "#0b0f17", "text-halo-width": 1.6 } });
  map.on("mouseenter", "ev-dot", () => { map.getCanvas().style.cursor = "pointer"; });
  map.on("mouseleave", "ev-dot", () => { map.getCanvas().style.cursor = ""; });
}
function renderEvents() {
  if (!map.isStyleLoaded || !evList().length) return;
  ensureEventLayers();
  const now = Date.now(); const byV = {};
  for (const e of evList()) {
    const st = eventState(e, now); if (st === "ended") continue;
    const w = EV_STATE[st].w; const cur = byV[e.venue_key];
    if (!cur || w > cur.w || (w === cur.w && e.date_et < cur.e.date_et)) byV[e.venue_key] = { e, st, w, n: 0 };
  }
  for (const e of evList()) if (byV[e.venue_key] && eventState(e, now) !== "ended") byV[e.venue_key].n++;
  const feats = Object.values(byV).filter((x) => x.e.lon != null).map((x) => {
    const cap = x.e.cap || 4000; const r = Math.max(5, Math.min(16, Math.sqrt(cap) / 16)) * (0.7 + 0.35 * x.w);
    const lab = x.st === "progress" || x.st === "arrivals" || x.st === "departures" ? EV_STATE[x.st].label.replace(" (scheduled, not confirmed live)", " (sched.)") : evWhen(x.e);
    return point(x.e.lon, x.e.lat, { vk: x.e.venue_key, st: x.st, color: EV_STATE[x.st].color, w: x.w, r: Math.round(r * 10) / 10, title: x.e.title, when: lab + (x.n > 1 ? " · +" + (x.n - 1) + " more" : "") });
  });
  map.getSource("evsched").setData({ type: "FeatureCollection", features: feats });
  for (const id of ["ev-glow", "ev-dot", "ev-label"]) if (map.getLayer(id)) map.moveLayer(id);
  const evTab = state.mode === "events";
  map.setFilter("ev-label", evTab ? ["any", [">=", ["get", "w"], 2], ["all", [">=", ["get", "w"], 1.3], [">=", ["zoom"], 9.5]], [">=", ["zoom"], 11.5]] : ["any", [">=", ["get", "w"], 2], [">=", ["zoom"], 13.5]]);
}
function openEventVenue(vk) {
  const F = state.eventsFeed || {}; const v = (F.venues || {})[vk] || {}; const now = Date.now();
  const evs = evList().filter((e) => e.venue_key === vk).map((e) => ({ e, st: eventState(e, now) })).filter((x) => x.st !== "ended").slice(0, 8);
  const nodes = [el("p", "kind", "Scheduled events at this venue")];
  nodes.push(irow("Seats", v.cap ? fmtN(v.cap) : "Unknown", v.cap ? "p" : "u", (v.cap_src || "") + " Upper bound, not tickets sold or attendance."));
  for (const x of evs) nodes.push(irow(x.e.title, evWhen(x.e) + " · " + EV_STATE[x.st].label, EV_STATE[x.st].kind, x.e.source + (x.e.note ? ". " + x.e.note : "")));
  if (!evs.length) nodes.push(irow("Upcoming", "None listed", "u", "Nothing in the next 10 weeks in the connected schedules. Concerts and other bookings are not connected yet."));
  nodes.push(irow("Arrival / departure windows", "2 h before start · 1.5 h after scheduled end", "e", "Rule of thumb, not measured. Scheduled length: NFL 3¼ h, NBA 2½ h, college basketball 2 h, college football 3½ h. A game on the calendar is never shown as confirmed live; delays and overtime are not known."));
  nodes.push(irow("Crowd into rideshare", "Unknown", "u", "Event size is not rideshare demand. No transportation-demand signal is derived."));
  const a = el("small", "", "Schedule text from Wikipedia season pages (CC BY-SA 4.0), which cite team and league releases. Fetched " + evFetched() + "; times stored in UTC, shown in Eastern Time. Concert and convention calendars: not connected (no confirmed free reuse terms). SeatGeek: pending key.");
  nodes.push(a);
  richCard(v.name || "Venue", nodes);
}
function eventsNear(lon, lat, r) {
  const now = Date.now();
  const list = evList().filter((x) => x.lon != null && kmBetween(lon, lat, x.lon, x.lat) <= r).map((x) => ({ x, st: eventState(x, now) })).filter((y) => y.st !== "ended");
  if (!evList().length) return irow("Upcoming events", "Unknown", "u", "Event schedules not loaded.");
  return irow("Scheduled events nearby", list.length ? list.slice(0, 3).map((y) => y.x.title + " (" + evWhen(y.x) + ")").join("; ") + (list.length > 3 ? "; +" + (list.length - 3) + " more" : "") : "None in connected schedules", list.length ? "s" : "u",
    "Hawks, Falcons, Peach Bowl, Georgia Tech, Georgia State and Kennesaw State basketball, via Wikipedia (CC BY-SA). Concerts and conventions not connected.");
}
function eventsLegend() {
  const now = Date.now();
  const next = evList().map((e) => ({ e, st: eventState(e, now) })).filter((x) => x.st !== "ended" && x.st !== "later").slice(0, 5);
  const rows = ["arrivals", "progress", "departures", "today", "weekend", "upcoming", "later", "cancelled"].map((k) => [EV_STATE[k].color, EV_STATE[k].label]);
  for (const x of next) rows.push([EV_STATE[x.st].color, x.e.title + " · " + evWhen(x.e)]);
  return legendBlock("Scheduled events", "Pro and college sports at metro venues. Size = seats (upper bound). Arrivals and departures are estimated windows; in progress means scheduled, not confirmed live.", rows, "Wikipedia season pages (CC BY-SA 4.0) · fetched " + evFetched());
}
/* ---------- District people-by-hour (time engine) ---------- */
function districtHourly(c, rkm) {
  if (!state.drawPts || !state.timeCurves || !state.confReady || !c) return [irow("Activity by hour", "Loading", "u", "The time engine is still loading. Reopen this card in a moment.")];
  const dt = state.dayType || "weekday"; const H = confDistrict(c, rkm); const tot = H.map((x) => x.t);
  const hNow = state.scheduleHour == null ? 12 : state.scheduleHour;
  let pk = 0, lo = 0; tot.forEach((v, i) => { if (v > tot[pk]) pk = i; if (v < tot[lo]) lo = i; });
  const max = Math.max(1, ...tot); const r100 = (v) => fmtN(Math.round(v / 100) * 100);
  const wrap = el("div", "hrswrap"); const bars = el("div", "hrs");
  tot.forEach((v, i) => { const b = el("i", i === hNow ? "on" : ""); b.style.height = Math.max(4, Math.round(v / max * 100)) + "%"; b.title = formatHour(i).replace("Weekday ", "") + ": ≈" + r100(v);
    b.addEventListener("click", () => { const sl = document.querySelector("#when input[type=range]"); state.scheduleHour = i; if (sl) { sl.value = i; sl.dispatchEvent(new Event("input")); } applyTime(); openIntelByName(c.properties.name); }); bars.append(b); });
  const ax = el("div", "hrsx"); for (const t of ["12a", "6a", "12p", "6p", "11p"]) ax.append(el("span", "", t));
  wrap.append(bars, ax);
  // touch: the whole column is the target and you can scrub across the day; the hour is applied on release
  const pickH = (ev) => { const rc = bars.getBoundingClientRect(); return Math.max(0, Math.min(23, Math.floor((ev.clientX - rc.left) / rc.width * 24))); };
  let dragH = null; const mark = (i) => { [...bars.children].forEach((b, k) => b.classList.toggle("on", k === i)); };
  bars.addEventListener("pointerdown", (ev) => { dragH = pickH(ev); mark(dragH); try { bars.setPointerCapture(ev.pointerId); } catch (err) {} ev.preventDefault(); });
  bars.addEventListener("pointermove", (ev) => { if (dragH != null) { dragH = pickH(ev); mark(dragH); } });
  bars.addEventListener("pointercancel", () => { dragH = null; mark(hNow); });
  bars.addEventListener("pointerup", () => { if (dragH == null) return; const i = dragH; dragH = null; const sl = document.querySelector("#when input[type=range]"); state.scheduleHour = i; if (sl) { sl.value = i; sl.dispatchEvent(new Event("input")); } applyTime(); });
  const g = H[hNow].g; const T = Math.max(1, Object.values(g).reduce((a, b) => a + b, 0));
  const top = Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => (CONF_META[k] || [k])[0].replace(" (open)", "") + " " + Math.round(v / T * 100) + "%").join(", ");
  const mk = el("span"); mk.hidden = true; mk.dataset.intel = c.properties.name;
  return [mk, irow("Activity here, " + timeLabel(), "≈" + r100(tot[hNow]), "e", "Plain sum of estimated people within " + rkm + " km (no overlap boost). Top sources now: " + (top || "none") + ". Residents at home " + (state.includeRes ? "included." : "excluded.") + " Includes today\'s scheduled games when the day type is today. Not a live count."),
    el("p", "kind", "By hour (" + DAY_TYPES[dt] + "). Tap a bar to move the map to that hour."), wrap,
    irow("Busiest / quietest hour", formatHour(pk).replace("Weekday ", "") + " (≈" + r100(tot[pk]) + ") / " + formatHour(lo).replace("Weekday ", "") + " (≈" + r100(tot[lo]) + ")", "e", "Same estimate. Change the day type to compare weekends and holidays.")];
}


/* CityPulse confluence core: pure functions shared by the build (node) and the browser. */
var CONF_POI = ["retail", "dining", "night", "ent", "park", "fitness", "worship", "hotel", "mall"];
/* Places add customers/visitors only. Staff are counted once, in LODES jobs; this share of each place weight is treated as staff and removed (estimate). */
var CONF_PATRON = { retail: 0.8, dining: 0.8, night: 0.85, ent: 0.85, park: 0.97, fitness: 0.9, worship: 0.95, hotel: 0.85, mall: 0.85 };
/* ATL terminal presence by hour, shaped like departure/arrival banks (estimate): low 1-4 AM, first bank 6-8 AM, midday plateau, evening peak 4-7 PM. */
var AIR_CURVE = (function () { var a = [0.10, 0.05, 0.03, 0.03, 0.12, 0.40, 0.80, 0.95, 0.95, 0.85, 0.85, 0.90, 0.90, 0.85, 0.85, 0.90, 0.95, 1.00, 0.95, 0.90, 0.80, 0.65, 0.42, 0.22]; var s = 0; for (var i = 0; i < 24; i++) s += a[i]; return a.map(function (v) { return v / s; }); })();
/* Bars and pubs relative to the Saturday-night peak (estimate). After midnight belongs to the previous night: Saturday 12-2 AM is Friday night, Sunday 12-2 AM is Saturday night. */
var NIGHT_CURVE = {
  weekday: [0.45, 0.30, 0.12, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.08, 0.15, 0.2, 0.18, 0.15, 0.18, 0.25, 0.35, 0.42, 0.48, 0.52, 0.56, 0.58, 0.55],
  saturday: [0.90, 0.75, 0.45, 0.10, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.08, 0.15, 0.25, 0.28, 0.3, 0.32, 0.36, 0.45, 0.55, 0.65, 0.75, 0.90, 1.00, 1.00],
  sunday: [0.95, 0.80, 0.50, 0.10, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.1, 0.25, 0.35, 0.35, 0.32, 0.32, 0.35, 0.40, 0.42, 0.42, 0.40, 0.36, 0.32, 0.28],
};
NIGHT_CURVE.holiday = NIGHT_CURVE.saturday.map(function (v) { return Math.round(v * 85) / 100; });
function ccCoef(T, h, dt) {
  var c = T.curves[dt] || T.curves.weekday;
  var g = function (k) { return ((c[k] || [])[h] || 0); };
  var school = dt === "weekday" ? T.bell[h] : 0;
  var co = { r: Math.max(0, g("all:home") - T.kshare * school), s: school, u: g("college:school") };
  for (var k in T.groups) co[k] = g("emp_" + T.groups[k] + ":work");
  /* v27 night shift: hospital staff (hexes with CMS beds) and airport staff (terminal hexes) use their own industry curves; equal to the group curve outside the night tail */
  if (c["emp_hospital:work"]) co.jhh = g("emp_hospital:work");
  if (c["emp_airport:work"]) co.jta = g("emp_airport:work");
  return co;
}
function ccCtx(T, h, dt) {
  var c = T.curves[dt] || T.curves.weekday;
  var sh = function (key) { var a = c[key] || []; var mx = Math.max.apply(null, a.concat([0])) || 1; return Math.max(0.25, (a[h] || 0) / mx); };
  var car = c["all:car"] || []; var mean = car.length ? car.reduce(function (a, b) { return a + b; }, 0) / car.length : 0;
  return { h: h, dt: dt, slot: dt === "saturday" ? 1 : dt === "sunday" ? 2 : dt === "holiday" ? 3 : 0, co: ccCoef(T, h, dt),
    shape: { dining: sh("all:food"), retail: sh("all:store"), mall: sh("all:store"), park: sh("all:outdoors"), night: (NIGHT_CURVE[dt] || NIGHT_CURVE.weekday)[h] },
    car: mean ? (car[h] || 0) / mean : 1,
    hosp: 0.65 + 0.1 + (h >= 11 && h < 20 ? 0.6 : 0) + (dt === "weekday" && h >= 8 && h < 18 ? 0.5 : 0),
    air: AIR_CURVE[h] };
}
function ccHex(C, i, p, ctx, opt) {
  opt = opt || {}; var co = ctx.co; var g = {};
  var add = function (k, v) { if (v > 0) g[k] = (g[k] || 0) + v; };
  var w = 0; var hospHex = (Number(p.hb) || 0) > 0 && co.jhh != null, airHex = !!(C.air && C.air[String(i)]) && co.jta != null;
  ["jo", "jm", "jt", "jr", "jh", "jl", "jx"].forEach(function (k) { var cf = k === "jh" && hospHex ? co.jhh : k === "jt" && airHex ? co.jta : co[k]; w += (Number(p[k]) || 0) * (cf || 0); }); add("work", w);
  var wSvc = ["jr", "jh", "jl"].reduce(function (a, k) { return a + (Number(p[k]) || 0) * (co[k] || 0); }, 0);
  add("school", (Number(p.s) || 0) * co.s + (Number(p.u) || 0) * co.u);
  var open = 0, all = 0, src = [0, 0, 0], staff = 0;
  var E = C.E[i] || [];
  for (var x = 0; x < E.length; x++) {
    var e = E[x], gk = CONF_POI[e[0]];
    if (gk === "hotel" && !opt.res) continue;
    all += e[3]; src[e[4]] += e[3];
    if ((C.P[e[1]][ctx.slot] >> ctx.h) & 1) { open += e[3]; var raw = e[2] * (ctx.shape[gk] == null ? 1 : ctx.shape[gk]); var pf = CONF_PATRON[gk] || 0.85; add(gk, raw * pf); staff += raw * (1 - pf); }
  }
  add("health", (Number(p.hb) || 0) * ctx.hosp);
  var tr = C.tr[String(i)]; if (tr) add("transit", (tr[ctx.h] || 0) * 15);
  if (C.air && C.air[String(i)]) add("air", C.air[String(i)] * ctx.air);
  if (opt.ev) add("events", opt.ev);
  if (opt.res) add("home", (Number(p.r) || 0) * co.r);
  var tot = 0, k; for (k in g) tot += g[k];
  /* traffic: a color/overlap signal only, never counted as people */
  /* only adjusts hexes that already have people, at most 25% of them, and is not an overlap kind */
  var traffic = tot >= 5 ? Math.min(0.25 * tot, Math.min(300000, Number(p.ta) || 0) / 24 * ctx.car * 0.01) : 0;
  var kk = 0; for (k in g) if (k !== "home" && k !== "hotel" && g[k] >= Math.max(15, 0.05 * tot)) kk++;
  var factor = Math.min(3, 1 + 0.35 * Math.max(0, kk - 1));
  /* staff/customer split uncertainty: +/- half the staff share already moved to jobs, bounded by LODES service workers here */
  var unc = 0.5 * Math.min(wSvc, staff);
  return { g: g, tot: tot, traffic: traffic, kk: kk, factor: factor, index: (tot + traffic) * factor, open: open, all: all, src: src, staff: staff, unc: unc };
}
function ccPrep(drawGeo, conf) {
  var n = drawGeo.features.length; var E = []; for (var j = 0; j < n; j++) E.push([]);
  for (var k = 0; k < conf.e.length; k += 6) { var i = conf.e[k]; if (E[i]) E[i].push([conf.e[k + 1], conf.e[k + 2], conf.e[k + 3], conf.e[k + 4], conf.e[k + 5]]); }
  return { E: E, P: conf.profiles, tr: conf.tr || {}, air: conf.air || {} };
}
function ccDecode(q) { return q ? Math.round(Math.expm1(q / 24) * 10) / 10 : 0; }
function ccEncode(v) { return v > 0 ? Math.min(255, Math.max(1, Math.round(Math.log1p(v) * 24))) : 0; }

/* ---------- confluence UI (v21): precomputed hourly values, plain-sum people headline (no traffic), overlap index for color only ---------- */
const CONF_META = {
  work: ["Workplaces (incl. night-shift estimate)", "#e0607a"], school: ["Schools & colleges", "#60a5fa"], retail: ["Shops (open)", "#f0abfc"], mall: ["Malls (open)", "#e879f9"],
  dining: ["Restaurants (open)", "#fb923c"], night: ["Bars & nightlife (open)", "#c084fc"], ent: ["Attractions & venues (open)", "#facc15"], park: ["Parks (open)", "#4ade80"],
  fitness: ["Gyms (open)", "#2dd4bf"], worship: ["Worship (service hours)", "#fde68a"], hotel: ["Hotel guests (residents toggle)", "#94a3b8"], health: ["Hospital inpatients, visitors & outpatients", "#f87171"],
  transit: ["Rail stations (scheduled trains)", "#67e8f9"], traffic: ["Traffic corridors (color only, not people)", "#9DBEDF"], air: ["Airport travelers in terminals", "#a5b4fc"], events: ["Scheduled events", "#fbbf24"], home: ["Residents at home (optional)", "#5b95c2"],
};
const CONF_THR_DEFAULT = [0.5, 1.5, 4, 10, 25, 60];
function confThr() {
  if (state.relMode && state.hours && state.hours.rthr) return state.hours.rthr[state.scheduleHour == null ? 12 : state.scheduleHour];
  return (state.hours && state.hours.thr) || CONF_THR_DEFAULT;
}
/* Scaled (relative) view uses its own cool ramp so it can never be read as the absolute daytime scale. */
const REL_RAMP = ["#12304a", "#164e75", "#1d6fa3", "#2b93c9", "#5fc0e6", "#c4ecfb"];
const HEAT_RAMP_REL = ["interpolate", ["linear"], ["heatmap-density"], 0, "rgba(0,0,0,0)", 0.04, "rgba(56,140,200,0.45)", 0.2, "#2b7bb9", 0.45, "#3aa0d8", 0.7, "#6cc6ec", 0.9, "#a8e4f8", 1, "#e6f8ff"];
function confRelFactor() { const h = state.scheduleHour == null ? 12 : state.scheduleHour; const a = (state.hours && state.hours.thr) || CONF_THR_DEFAULT; const r = state.hours && state.hours.rthr ? state.hours.rthr[h] : a; return Math.max(1, a[4] / r[4]); }
function confRelBanner() {
  let b = document.getElementById("rel-banner");
  if (!b) { b = document.createElement("div"); b.id = "rel-banner"; b.setAttribute("role", "status"); (document.getElementById("map") || document.body).append(b); }
  const on = !!(state.relMode && state.confReady && layerOn("draw"));
  b.hidden = !on;
  if (on) { const n = confRelFactor(); b.textContent = "Scaled view: relative to this hour's peak (×" + (n >= 10 ? Math.round(n) : n.toFixed(1)) + "). Blue = where this hour's activity concentrates, not more people than daytime." + (state.relManual == null && state.relNight ? " Auto at night." : ""); }
  if (map.getLayer("draw-heat")) { try { map.setPaintProperty("draw-heat", "heatmap-color", state.relMode ? HEAT_RAMP_REL : HEAT_RAMP); } catch (err) {} }
}
async function ensureConf() {
  if (state.confReady) return true;
  if (state._confLoading) return state._confLoading;
  state._confLoading = (async () => {
    try {
      const [g, c] = await Promise.all([state.drawGeoRaw ? Promise.resolve(state.drawGeoRaw) : fetch(asset("data/draw.geojson")).then((r) => r.json()), fetch(asset("data/conf.json")).then((r) => r.json())]);
      const C = ccPrep(g, c); const byI = [];
      g.features.forEach((f, k) => { const p = f.properties; if (p.i == null) p.i = k; byI[p.i] = f;
        p.k = ((p.j || 0) > 0 || (p.s || 0) > 0 || (p.u || 0) > 0 || (C.E[p.i] || []).length || p.hb || p.ta || C.tr[String(p.i)] || C.air[String(p.i)]) ? 1 : 0; });
      state.conf = Object.assign(C, { byI, note: c.weights_note, stats: c.stats || {}, airNote: c.air_note || "" });
      state.drawGeo = g; state.hoursCache = {};
      await confLoadDay(state.dayType || "weekday");
      state.confReady = true; return true;
    } catch (err) { console.warn("conf", err); state._confLoading = null; return false; }
  })();
  return state._confLoading;
}
function etMsAt(h) {
  const now = Date.now(); const day = etDay(now);
  const guess = Date.parse(day + "T" + String(h).padStart(2, "0") + ":30:00Z");
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).formatToParts(new Date(guess));
  const etH = Number((parts.find((p) => p.type === "hour") || {}).value || h);
  return guess + ((h - etH + 24) % 24) * 3600000 - (((h - etH + 24) % 24) > 12 ? 86400000 : 0);
}
/* Expected attendance, not seats (estimate): typical fill for the league / team tier. */
function evExpected(e) {
  const t = (e.title || "") + " " + (e.venue || ""); const cap = e.cap || 0;
  let f = 0.5, why = "typical fill for this event type";
  if (e.kind === "nfl") { f = 0.95; why = "NFL games run near sellout"; }
  else if (e.kind === "cfb") { f = 0.85; why = "college football at a large stadium"; }
  else if (e.kind === "nba") { f = 0.9; why = "NBA average fill near 90%"; }
  else if (e.kind === "mls") { f = 0.65; why = "MLS in a football stadium"; }
  else if (e.kind === "mlb") { f = 0.7; why = "MLB average fill"; }
  else if (e.kind === "ncaab") {
    if (/WBB|women/i.test(t)) { f = 0.25; why = "women's college basketball typically draws about a quarter of seats"; }
    else if (/Georgia Tech|McCamish/i.test(t)) { f = 0.65; why = "Georgia Tech men's basketball average"; }
    else { f = 0.4; why = "mid-major men's college basketball average"; }
  }
  return { n: Math.round(cap * f), f, why };
}
function confEvents() {
  // today's scheduled games, people per venue hex for each hour (only applies when the selected day type is today's)
  const out = Array.from({ length: 24 }, () => ({}));
  if (typeof evList !== "function" || !state.drawGeo) return out;
  const K = 111.32 * Math.cos(33.8 * Math.PI / 180);
  const cen = state.drawGeo.features.map((f) => { const r = f.geometry.coordinates[0]; let x = 0, y = 0; for (let k = 0; k < r.length - 1; k++) { x += r[k][0]; y += r[k][1]; } return [x / (r.length - 1), y / (r.length - 1), f.properties.i]; });
  state.evHex = {};
  for (const e of evList()) {
    if (!e.cap || e.lon == null) continue;
    let best = -1, bd = 1e9; for (const c of cen) { const d = Math.hypot((c[0] - e.lon) * K, (c[1] - e.lat) * 111.32); if (d < bd) { bd = d; best = c[2]; } }
    if (best < 0 || bd > 0.6) continue;
    state.evHex[e.venue_key || e.venue] = best;
    for (let h = 0; h < 24; h++) { const st = eventState(e, etMsAt(h)); const f = st === "progress" ? 0.8 : st === "arrivals" || st === "departures" ? 0.35 : 0; if (f) out[h][best] = (out[h][best] || 0) + evExpected(e).n * (st === "progress" ? 1 : 0.4); }
  }
  return out;
}
async function confLoadDay(dt) {
  if (state.hoursDt === dt) return true;
  if (state._dayLoading && state._dayLoading.dt === dt) return state._dayLoading.p;
  const p = (async () => {
    const H = state.hoursCache[dt] || await (await fetch(asset("data/hours_" + dt + ".json"))).json();
    state.hoursCache[dt] = H;
    const acres = (state.timeCurves && state.timeCurves.acres) || 182;
    const ev = dt === todayType() ? confEvents() : Array.from({ length: 24 }, () => ({}));
    for (const f of state.drawGeo.features) { const p = f.properties; const q = H.q[p.i] || []; for (let h = 0; h < 24; h++) { let v = ccDecode(q[h] || 0); const e = ev[h][p.i]; if (e) v = Math.round((v + e / acres) * 10) / 10; p["h" + h] = v; } }
    state.evH = ev; state.hours = H; state.hoursDt = dt;
    if (map.getSource("draw")) map.getSource("draw").setData(state.drawGeo);
    if (map.getSource("draw-pts") && state.drawPtsGeo) map.getSource("draw-pts").setData(state.drawPtsGeo);
    return true;
  })();
  state._dayLoading = { dt, p };
  try { return await p; } finally { state._dayLoading = null; }
}
function confDistHex(name, lon, lat, rkm) {
  state.distHex = state.distHex || {}; const key = name + "|" + rkm;
  if (state.distHex[key]) return state.distHex[key];
  const K = 111.32 * Math.cos(33.8 * Math.PI / 180); const ids = [];
  for (const f of state.drawGeo.features) { const r = f.geometry.coordinates[0]; let x = 0, y = 0; for (let k = 0; k < r.length - 1; k++) { x += r[k][0]; y += r[k][1]; } x /= (r.length - 1); y /= (r.length - 1);
    if (Math.hypot((x - lon) * K, (y - lat) * 111.32) <= rkm) ids.push(f.properties.i); }
  return (state.distHex[key] = ids);
}
function confDistTotal(name, lon, lat, rkm, h) {
  // plain people in the district at hour h: precomputed hex sums + today's events; same number for ring labels and district cards
  const D = state.hours && (state.hours.dist || {})[name]; if (!D) return null;
  let t = D[h] || 0; const ev = (state.evH || [])[h] || {};
  for (const i of confDistHex(name, lon, lat, rkm)) t += ev[i] || 0;
  return t;
}
function etHourNow() { return Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(new Date())) % 24; }
function distNowTotal(p, lon, lat, h) {
  // the number a district card shows at hour h: file sums (+events), or per-hex rescoring when "include residents" is on
  const rkm = Number(p.r) || 1.5;
  if (!state.includeRes || !state.conf || !state.timeCurves || !state.conf.byI) return confDistTotal(p.name, lon, lat, rkm, h);
  const ctx = ccCtx(state.timeCurves, h, state.dayType || "weekday"); const ev = (state.evH || [])[h] || {}; let t = 0;
  for (const i of confDistHex(p.name, lon, lat, rkm)) { const f = state.conf.byI[i]; if (!f) continue; t += ccHex(state.conf, i, f.properties, ctx, { res: true, ev: ev[i] }).tot; }
  return t;
}
function confDistrictNow(h) {
  if (!state.hours || !state.districts || !map.getSource("districts")) return;
  const isNow = h === etHourNow() && (state.dayType || "weekday") === todayType();
  const when = isNow ? "now" : "at " + formatHour(h).replace("Weekday ", "");
  let sum = 0, known = 0; const rows = [];
  for (const f of state.districts) { const p = f.properties; const [lon, lat] = f.geometry.coordinates; const t = distNowTotal(p, lon, lat, h);
    if (t == null) { delete p.lab; delete p.now; continue; } const k = (v) => (v >= 9500 ? Math.round(v / 1000) + "k" : v >= 1000 ? (Math.round(v / 100) / 10) + "k" : Math.round(v / 10) * 10);
    p.now = Math.round(t); p.lab = "≈" + k(t) + " people " + when; sum += t; known++; rows.push([p.name, t]);
    if (Number(p.pax) > 0 && state.conf && state.conf.air) { let a = 0; for (const i of confDistHex(p.name, lon, lat, Number(p.r) || 1.5)) a += (state.conf.air[String(i)] || 0) * AIR_CURVE[h]; if (a > 0) p.lab += " (≈" + k(a) + " travelers in terminals)"; } }
  map.getSource("districts").setData({ type: "FeatureCollection", features: state.districts });
  // ATLANTA metro roll-up = plain sum of the district numbers above (no confluence boost); missing districts stay unknown, never zero
  const total = state.districts.length; rows.sort((a, b) => b[1] - a[1]);
  state.metro = { sum: known ? sum : null, known, total, h, when, top: rows.slice(0, 5) };
  const M = (v) => (v >= 1e6 ? (Math.round(v / 1e4) / 100) + "M" : v >= 1e4 ? Math.round(v / 1000) + "k" : Math.round(v / 100) * 100);
  const lab = known ? "≈" + M(sum) + " people " + when + (known < total ? " (" + known + " of " + total + " districts)" : "") : "people now: unknown";
  const c = (PRESETS.metro && PRESETS.metro.center) || [-84.39, 33.78];
  state.metroFC = { type: "FeatureCollection", features: [{ type: "Feature", properties: { name: "Atlanta", lab, sum: known ? Math.round(sum) : null }, geometry: { type: "Point", coordinates: [-84.39, 33.78] } }] };
  if (map.getSource("metro")) map.getSource("metro").setData(state.metroFC);
  try { updateNightlife(h); } catch (err) { /* nightlife not loaded yet */ }
}
/* ---------- v27: nightlife layer, airport card ---------- */
const NIGHT_SLOT = { weekday: 0, saturday: 1, sunday: 2, holiday: 3 };
function nightGlow(h) { return h >= 21 || h <= 3 ? 1 : h >= 19 || h === 4 ? 0.5 : 0; }
function updateNightlife(h) {
  state._nightH = h;
  if (!state.nightFeats || !map.getSource("nightlife")) return;
  const dt = state.dayType || "weekday"; const slot = NIGHT_SLOT[dt] == null ? 0 : NIGHT_SLOT[dt];
  const cv = (NIGHT_CURVE[dt] || NIGHT_CURVE.weekday)[h];
  let open = 0;
  for (const f of state.nightFeats) { const p = f.properties; p.o = (Number(p.m[slot]) >> h) & 1; if (p.o) open++; p.cn = Math.round(p.w * 0.85 * cv); }
  state.nightOpen = open;
  map.getSource("nightlife").setData({ type: "FeatureCollection", features: state.nightFeats });
  if (map.getLayer("nightlife")) { try { map.setPaintProperty("nightlife", "circle-opacity", 0.26 + 0.26 * nightGlow(h)); map.setPaintProperty("nightlife", "circle-stroke-opacity", 0.3 + 0.3 * nightGlow(h)); } catch (err) { /* style not ready */ } }
}
function openNight(p) {
  const h = state.scheduleHour == null ? 12 : state.scheduleHour; const dt = state.dayType || "weekday";
  const cv = (NIGHT_CURVE[dt] || NIGHT_CURVE.weekday)[h]; const real = Number(p.hs) === 0; const pk = Math.round(p.w * 0.85);
  const nodes = [el("p", "kind", p.k + " · " + p.co + " County")];
  const open = ((Number(asArr(p.m)[NIGHT_SLOT[dt] == null ? 0 : NIGHT_SLOT[dt]]) >> h) & 1) === 1;
  nodes.push(irow("Open at " + timeLabel(), open ? "Open" : "Closed", real ? "o" : "e", real ? "From the place's OpenStreetMap opening_hours tag." : "Estimated from category-typical hours, not this place's real hours."));
  nodes.push(irow("Hours", p.h || "Unknown", real ? "o" : "e", real ? "OpenStreetMap opening_hours (community-mapped, can be stale)." : "Category-typical hours (estimate). " + (Number(p.a) ? "Inside the City of Atlanta: alcohol service ends 2:30 AM Monday–Saturday, and bars (not restaurants) do not serve on Sunday, per Atlanta Code of Ordinances Sec. 10-209." : "Outside the City of Atlanta last-call rules differ by jurisdiction and are not verified here; a 2 AM close is assumed.")));
  nodes.push(irow("Customers at the busiest hour", "≈" + fmtN(pk), "e", "Category weight (bar/pub 50, nightclub 150, taproom/lounge 40, adult club 80, restaurant bar area 15) × 85% customers; staff are counted once in jobs. Saturday-night peak; estimate, not a count."));
  nodes.push(irow("Customers at this hour", open ? "≈" + fmtN(Math.round(p.w * 0.85 * cv)) : "0 (closed)", "e", "Peak × the " + (DAY_TYPES[dt] || dt) + " night curve (" + Math.round(cv * 100) + "% of the Saturday-night peak at this hour). Estimate."));
  nodes.push(irow("Where this venue came from", p.s === "lic" ? "Georgia alcohol license" : "OpenStreetMap", p.s === "lic" ? "e" : "o", p.s === "lic" ? "Georgia Dept. of Revenue active on-premise alcohol licenses (Nov 2026 file), address geocoded by the Census geocoder; the name is the licensee's legal name. Hours are category-typical." : "OpenStreetMap, Geofabrik Georgia extract (Dec 2026)."));
  richCard(p.n, nodes);
}
const AIR_FILE = { fc: null, ctx: null, err: null };
let AIR_HEX = null;
function airHour(h) { let a = 0; if (state.conf && state.conf.air) { const ids = AIR_HEX || Object.keys(state.conf.air); for (const k of ids) a += (state.conf.air[String(k)] || 0) * AIR_CURVE[h]; } return a; }
function etHourOf(iso) { return Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(new Date(iso))) % 24; }
function airportNodes(p) {
  const nodes = []; const h = state.scheduleHour == null ? 12 : state.scheduleHour;
  { const df = (state.districts || []).find((f) => f.properties.name === p.name); AIR_HEX = df ? confDistHex(p.name, df.geometry.coordinates[0], df.geometry.coordinates[1], Number(p.r) || 1.5) : null; }
  nodes.push(el("p", "kind", "Airport card · every number shows its source and whether it is published, historical or an estimate. Nothing here is live."));
  nodes.push(irow("Passengers per day (published)", "≈" + fmtN(304408), "p", "ATL monthly traffic report, October 2026 (latest in hand): 9,436,650 passengers ÷ 31 days. Arrivals + departures, including connecting passengers. Monthly average, not today's count."));
  const tt = airHour(h);
  nodes.push(irow("Travelers in terminals at " + timeLabel(), "≈" + fmtN(Math.round(tt / 10) * 10), "e", "Estimate: about 60% of movements are connections (assumed), layover 1.5 h, local departures 1.75 h, arrivals 0.5 h, spread by an hourly bank curve (low 1–4 AM, first bank 6–8 AM, evening peak 4–7 PM). The hourly shape is an assumption, not measured."));
  const bars = el("div", "ai-hr"); bars.style.cssText = "display:flex;align-items:flex-end;gap:2px;height:44px;margin:4px 0 2px";
  let mx = 0; for (let i = 0; i < 24; i++) mx = Math.max(mx, AIR_CURVE[i]);
  for (let i = 0; i < 24; i++) { const b = el("i"); b.title = formatHour(i).replace("Weekday ", "") + " ≈" + fmtN(Math.round(airHour(i) / 10) * 10); b.style.cssText = "flex:1;display:block;border-radius:1px;background:" + (i === h ? "#a5b4fc" : "rgba(165,180,252,0.35)") + ";height:" + Math.max(2, Math.round(AIR_CURVE[i] / mx * 44)) + "px"; bars.append(b); }
  nodes.push(bars);
  nodes.push(el("p", "kind", "Travelers in terminals by hour (estimate). Highlighted bar = the selected hour."));
  const box = el("div", "ai-intl"); box.append(irow("International arrivals", "loading…", "u", "Reading data/atl_intl/intl_forecast.json (CBP historical profile; display only)."));
  nodes.push(box);
  const btn = el("button", "", "Open the ✈ International Terminal panel"); btn.type = "button";
  btn.addEventListener("click", () => { const c = document.getElementById("card"); if (c) c.hidden = true; if (window.__atlintl && window.__atlintl.toggle) window.__atlintl.toggle(true); });
  nodes.push(btn);
  const fill = (fc, ctx) => {
    box.replaceChildren();
    const d = (fc.day_summary || [])[0] || {}; const cm = fc.confidence_by_metric || {};
    const ET = (iso) => new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso)) + " ET";
    box.append(el("p", "kind", "International arrivals · CBP historical profile · NOT live flights"));
    if (ctx && ctx.calibration && ctx.calibration.atl_intl_deplaned) { const c = ctx.calibration; box.append(irow("International passengers deplaned, " + c.latest_month, fmtN(c.atl_intl_deplaned) + " (≈" + fmtN(Math.round(c.atl_intl_deplaned / 31)) + "/day)", "p", "ATL traffic report, " + c.latest_month + ": all international arrivals, incl. precleared. CBP-covered share " + fmtN(c.cbp_covered) + ". Published monthly total.")); }
    if (d.daily_pax_p50) box.append(irow("Typical today (CBP-covered)", "≈" + fmtN(d.daily_pax_p50) + (d.daily_typical_error_pct ? " ±" + Math.round(d.daily_typical_error_pct * 100) + "%" : ""), "e", "Historical baseline from CBP hourly wait-time rows (comparable weekdays); confidence " + (cm.daily_volume || fc.confidence || "unknown") + ". Holiday multiplier " + ((fc.holiday && fc.holiday.active) ? "on (" + fc.holiday.window + ", very low confidence)" : "off") + "."));
    const now = Date.now(); const bins = (fc.bins_hourly || []).filter((b) => new Date(b.bin_end).getTime() > now).slice(0, 6);
    const tbl = el("div", "irow");
    bins.forEach((b) => { const a = b.onboard_arrivals || {}; const hr = etHourOf(b.bin_start); const row = el("div", "itop"); row.append(el("b", "", formatHour(hr).replace("Weekday ", "")), el("span", "ival", a.base == null ? "unknown" : "≈" + fmtN(a.base) + " (" + fmtN(a.low) + "–" + fmtN(a.high) + ")"), tagEl(a.base == null ? "u" : "e")); tbl.append(row); });
    if (bins.length) { box.append(el("p", "kind", "Next 6 hours · passengers arriving on international flights (low–high), confidence " + (cm.hourly_counts || "low") + ", historical pattern")); box.append(tbl); }
    else box.append(irow("Next 6 hours", "Unknown", "u", "The forecast file has no bins ahead of now."));
    const all = (fc.bins_hourly || []); if (all.length) {
      const sp = el("div", "ai-hr"); sp.style.cssText = "display:flex;align-items:flex-end;gap:2px;height:40px;margin:4px 0 2px"; let m2 = 0; all.forEach((b) => { m2 = Math.max(m2, (b.onboard_arrivals || {}).base || 0); });
      const byH = {}; all.forEach((b) => { byH[etHourOf(b.bin_start)] = (b.onboard_arrivals || {}).base || 0; });
      for (let i = 0; i < 24; i++) { const v = byH[i]; const b = el("i"); b.title = formatHour(i).replace("Weekday ", "") + (v == null ? " unknown" : " ≈" + fmtN(v)); b.style.cssText = "flex:1;display:block;border-radius:1px;background:" + (i === h ? "#fbbf24" : "rgba(251,191,36,0.35)") + ";height:" + (v == null ? 2 : Math.max(2, Math.round(v / (m2 || 1) * 40))) + "px"; sp.append(b); }
      box.append(sp); box.append(el("p", "kind", "International arrivals by hour of day (CBP profile; late-evening banks show on the right)" + (d.peak_window_pm2h ? " · busiest window about " + formatHour(d.peak_window_pm2h[0]).replace("Weekday ", "") + "–" + formatHour(d.peak_window_pm2h[1]).replace("Weekday ", "") : "") + "."));
    }
    box.append(el("p", "kind", "Source: CBP Airport Wait Times through " + (fc.cbp_latest_service_date || "unknown") + " (about " + (fc.cbp_lag_days == null ? "?" : fc.cbp_lag_days) + " days behind), forecast built " + ET(fc.generated_at_utc) + ". Domestic arrivals are not counted here."));
  };
  const load = AIR_FILE.fc ? Promise.resolve() : Promise.all([fetch(asset("data/atl_intl/intl_forecast.json")).then((r) => r.json()), fetch(asset("data/atl_intl/airport_context.json")).then((r) => r.json()).catch(() => null)]).then(([fc, ctx]) => { AIR_FILE.fc = fc; AIR_FILE.ctx = ctx; });
  load.then(() => fill(AIR_FILE.fc, AIR_FILE.ctx)).catch(() => { box.replaceChildren(irow("International arrivals", "Unknown", "u", "The ATL-INTL forecast file could not be read, so no value is shown (not zero).")); });
  return nodes;
}
function openMetro() {
  const m = state.metro; const nodes = [];
  if (!m || m.sum == null) { richCard("Atlanta metro", [irow("People now", "Unknown", "u", "No district data for this hour yet.")]); return; }
  nodes.push(el("p", "kind", "Metro roll-up of " + m.known + " districts"));
  nodes.push(irow("Combined, " + m.when, "≈" + fmtN(Math.round(m.sum / 100) * 100) + " people", "e", "Plain sum of the per-district people estimates at this hour (the same numbers as the district cards), with no confluence boost. It covers only the area inside the named districts (not every hex in the metro), and districts overlap slightly at their edges (about 2% of their hexes sit in two districts), so read it as the sum of the districts, not a count of unique people. Residents at home are " + (state.includeRes ? "included (optional toggle on)." : "not counted.") + (m.known < m.total ? " " + (m.total - m.known) + " districts have no data and are left out, not counted as zero." : "") + " Estimate, not a live count."));
  nodes.push(el("p", "kind", "Busiest districts " + m.when));
  for (const [n, t] of m.top) { const row = irow(n, "≈" + fmtN(Math.round(t / 10) * 10), "e", ""); row.style.cursor = "pointer"; row.addEventListener("click", () => openIntelByName(n)); nodes.push(row); }
  richCard("Atlanta · ≈" + fmtN(Math.round(m.sum / 100) * 100) + " people " + m.when, nodes);
}
function confApply(h, dt) {
  if (!state.confReady || !state.timeCurves) return false;
  if (state.hoursDt !== dt) { confLoadDay(dt).then(() => applyTime()); return false; }
  if (state.includeRes) {
    // optional residents toggle: the only path that rescores in the browser
    const ctx = ccCtx(state.timeCurves, h, dt); const acres = state.timeCurves.acres || 182; const ev = (state.evH || [])[h] || {};
    for (const f of state.drawGeo.features) { const p = f.properties; const r = ccHex(state.conf, p.i, p, ctx, { res: true, ev: ev[p.i] }); p.cv = Math.round(r.index / acres * 10) / 10; }
    if (map.getSource("draw")) map.getSource("draw").setData(state.drawGeo);
    if (map.getSource("draw-pts") && state.drawPtsGeo) map.getSource("draw-pts").setData(state.drawPtsGeo);
  }
  confDistrictNow(h);
  return true;
}

function relAutoInfo(h) {
  if (!state.hours) return { low: false, share: 1 };
  const D = state.hours.dist || {}; const s = new Array(24).fill(0);
  for (const k in D) for (let x = 0; x < 24; x++) s[x] += D[k][x] || 0;
  const mx = Math.max(1, ...s); return { low: s[h] / mx < 0.32, share: s[h] / mx };
}
function relAutoSync(h) {
  const a = relAutoInfo(h);
  state.relNight = a.low;
  state.relMode = state.relManual == null ? a.low : state.relManual;
  const inp = document.querySelector('input[data-layer="rel_hour"]'); if (inp) inp.checked = !!state.relMode;
  let hint = document.getElementById("rel-hint");
  if (!hint && inp) { hint = document.createElement("small"); hint.id = "rel-hint"; hint.style.cssText = "display:block;flex-basis:100%;font-size:11px;color:#c4b5fd;margin-top:2px"; inp.parentElement.append(hint); }
  if (hint) { hint.textContent = state.relManual != null ? "Your choice for this session" : state.relMode ? "Auto-on: night / low activity (" + Math.round(a.share * 100) + "% of the day's peak). Flip to override." : "Auto: turns on at night / low activity"; hint.hidden = false; }
}

function confRefreshCard() {
  const c = document.getElementById("card"); if (!c || c.hidden) return;
  const st = c.scrollTop; state._cardRefresh = true;
  try {
    const m = c.querySelector("[data-conf-hex]"); const d = c.querySelector("[data-intel]");
    if (m && state.lastConf) openConf(state.lastConf.p, state.lastConf.lngLat);
    else if (d) openIntelByName(d.dataset.intel);
  } catch (err) {} finally { state._cardRefresh = false; }
  c.scrollTop = st;
}

function confRingHit(pt, tol) {
  // a tap on (or within tol px of) a district ring's edge opens the district, even over hexes
  if (!state.districts || !layerOn("districts") || map.getZoom() >= 12.6) return null;
  const z = map.getZoom(); let best = null, bd = 1e9;
  for (const f of state.districts) {
    const c = map.project(f.geometry.coordinates); const R = (Number(f.properties.r) || 1.5) * 1000 * Math.pow(2, z) / 65044;
    const d = Math.abs(Math.hypot(c.x - pt.x, c.y - pt.y) - R); if (d <= Math.max(10, tol) && d < bd) { bd = d; best = f; }
  }
  return best;
}
function confValueExpr(h) {
  const base = state.includeRes ? ["coalesce", ["get", "cv"], 0] : ["coalesce", ["get", "h" + h], 0];
  return base;
}
function confFill(e) {
  const t = confThr();
  return ["case", ["<", e, t[0]], ["case", ["==", ["coalesce", ["get", "k"], 0], 1], "#6b7280", "rgba(0,0,0,0)"],
    (() => { const R = state.relMode ? REL_RAMP : PRES_RAMP; return ["step", e, R[0], t[1], R[1], t[2], R[2], t[3], R[3], t[4], R[4], t[5], R[5]]; })()];
}
function confLegendItems() {
  const t = confThr(); const f = (x) => String(x);
  if (state.relMode) { const R = REL_RAMP;
    return [["#6b7280", "Low for this hour (under " + f(t[0]) + ")"], [R[0], "Scaled " + f(t[0]) + " – " + f(t[1]) + " people-equivalent per acre"], [R[1], "Scaled " + f(t[1]) + " – " + f(t[2])], [R[2], "Scaled " + f(t[2]) + " – " + f(t[3])], [R[3], "Scaled " + f(t[3]) + " – " + f(t[4])], [R[4], "Scaled " + f(t[4]) + " – " + f(t[5]) + " (top of this hour, estimate)"], [R[5], "Scaled " + f(t[5]) + "+ (busiest this hour, estimate)"]]; }
  return [["#6b7280", "Closed / low (under " + f(t[0]) + ")"], [PRES_RAMP[0], f(t[0]) + " – " + f(t[1]) + " people-equivalent per acre"], [PRES_RAMP[1], f(t[1]) + " – " + f(t[2])], [PRES_RAMP[2], f(t[2]) + " – " + f(t[3])], [PRES_RAMP[3], f(t[3]) + " – " + f(t[4])], [PRES_RAMP[4], f(t[4]) + " – " + f(t[5]) + " (estimate)"], [PRES_RAMP[5], f(t[5]) + "+ (estimate)"]];
}
function openConf(p, lngLat) {
  const h = state.scheduleHour == null ? 12 : state.scheduleHour, dt = state.dayType || "weekday";
  if (!state.confReady) { richCard("Hex cell", [irow("Activity", "Loading", "u", "Confluence data still loading.")]); return; }
  state.lastConf = { p, lngLat };
  const ev = dt === state.hoursDt && dt === todayType() ? ((state.evH || [])[h] || {})[p.i] : 0;
  const r = ccHex(state.conf, p.i, p, ccCtx(state.timeCurves, h, dt), { res: !!state.includeRes, ev }); const acres = state.timeCurves.acres || 182;
  const r10 = (v) => fmtN(v >= 100 ? Math.round(v / 10) * 10 : Math.round(v));
  const nodes = [el("p", "kind", "Hex cell, about 182 acres · " + timeLabel())];
  const lo = Math.max(0, r.tot - r.unc), hi = r.tot + r.unc;
  nodes.push(irow("Estimated people here", "≈" + r10(r.tot), "e", "Plain sum of the people sources below at this hour, no boost, no traffic. Workers are counted once (LODES jobs; the night-shift tail is an ATUS-based estimate, LODES has no shift times); shops, restaurants, bars, hospitals and the airport add only customers, visitors and travelers." + (r.unc >= 5 ? " The staff/customer split is uncertain by about ±" + r10(r.unc) + " (half of the staff share already moved to jobs), so the range is ≈" + r10(lo) + "–" + r10(hi) + "." : "") + " Residents at home are " + (state.includeRes ? "included (optional toggle on)." : "not counted.") + " Estimate, not a live count."));
  nodes.push(irow("Overlap", r.kk > 1 ? "×" + r.factor.toFixed(2) + " (" + r.kk + " kinds)" : "×1 (one kind)", "e", "Confluence index = (people + traffic signal) × overlap, up to ×3 where several kinds of people activity meet (traffic is not a kind). It sets the map color and heat only, never the people count. Index here ≈" + r10(r.index) + " (" + (Math.round(r.index / acres * 10) / 10) + " per acre)."));
  const mix = el("div", "mix"); const ent = Object.entries(r.g).sort((a, b) => b[1] - a[1]);
  for (const [k, v] of ent) {
    if (v < 0.5) continue; const m = CONF_META[k] || [k, "#888"];
    const row = el("div", "mixrow"); const bar = el("span", "mixbar"); const fill = el("i");
    fill.style.width = Math.max(1, Math.round(v / Math.max(1, r.tot) * 100)) + "%"; fill.style.background = m[1]; bar.append(fill);
    row.append(el("b", "", m[0]), bar, el("em", "", "≈" + r10(v))); mix.append(row);
  }
  if (!ent.length) nodes.push(irow("Open or active now", "Nothing", "e", "No open places, scheduled trains or workers expected here at this hour. Shown gray if the hex has sources at other hours."));
  nodes.push(mix);
  if (r.traffic >= 0.5) nodes.push(irow("Traffic signal (not people)", "≈" + r10(r.traffic), "m", "GDOT annual average daily traffic 2023, inner counties only, hour share from ATUS 2021–24 time in cars. Only nudges the color of hexes that already have people, at most +25% of their people count, and never adds an overlap kind; vehicles are never counted as people. 0.01 per vehicle-hour, each named road once."));
  if (r.all) nodes.push(irow("Places open at this hour", r.open + " of " + r.all, r.src[1] >= r.src[0] ? "o" : "e", "Hours: " + r.src[1] + " from OpenStreetMap opening_hours tags, " + r.src[2] + " from chain-typical brand hours, " + r.src[0] + " category-typical (estimate). Closed places add nothing. Place weights are customers only: about 15–20% of each busy-hour weight is treated as staff and left to the jobs layer. Bars follow an hour/day curve that peaks late Friday and Saturday." + (state.includeRes ? "" : " Hotels are counted only with the residents toggle.")));
  if (p.hb) nodes.push(irow("Hospital beds", fmtN(p.hb), "e", "CMS Provider of Services Q1 2025. Inpatients ≈0.65 per bed around the clock (typical occupancy), plus visitors 0.6 per bed 11 AM–8 PM, outpatients 0.5 per bed weekdays 8 AM–6 PM and a 0.1 per bed overnight-visitor floor. Staff are in the LODES jobs, not here. Estimate."));
  if (state.conf.tr[String(p.i)]) nodes.push(irow("MARTA rail", "Scheduled trains", "s", "From the MARTA GTFS schedule only: there is no free station ridership feed, so this is trains × 15 people per train-hour (estimate)."));
  if (state.conf.air[String(p.i)]) nodes.push(irow("Airport terminal", "≈" + r10(r.g.air || 0) + " travelers", "e", "≈315k ATL passenger movements a day (July 2026 airport traffic report). About 60% are connections, so each connecting traveler is counted once with a ~1.5 h layover; local departures stay ~1.75 h and arrivals ~0.5 h. That is ≈284k traveler-hours a day, spread by an hourly bank curve (low 1–4 AM, first bank 6–8 AM, evening peak 4–7 PM). Travelers only; airport staff are in the jobs layer. Estimate."));
  if (ev) nodes.push(irow("Scheduled event", "≈" + r10(ev) + " attendees", "e", "Expected attendance, not seats: typical fill for the league or team tier (e.g. NFL ~95%, NBA ~90%, women's college basketball ~25%), all of it while the game is on and 40% in the arrival and departure windows. Estimate."));
  nodes.push(irow("Jobs / students", fmtN(p.j || 0) + " / " + fmtN((p.s || 0) + (p.u || 0)), "e", "LODES 2024 work sites and NCES/IPEDS enrollment. College headcount is scaled by the ATUS share of students in class (peaks near 14%), so a 50,000-student campus shows a few thousand at once."));
  nodes.push(irow("Residents", fmtN(p.r || 0), state.includeRes ? "m" : "u", state.includeRes ? "Census 2020 blocks, included because the optional toggle is on." : "Census 2020 blocks. Not part of the default (residents at home are not a destination)."));
  const mark = el("span"); mark.dataset.confHex = String(p.i); mark.hidden = true; nodes.push(mark);
  richCard("≈" + r10(r.tot) + " people here", nodes.concat(districtLink(districtAt(lngLat.lng, lngLat.lat))));
}
function confDistrict(c, rkm) {
  const dt = state.dayType || "weekday"; const h0 = state.scheduleHour == null ? 12 : state.scheduleHour;
  const [lon, lat] = c.geometry.coordinates; const name = c.properties.name;
  const ids = confDistHex(name, lon, lat, rkm); const ev = state.evH || []; const out = [];
  const fileOk = state.hours && state.hoursDt === dt && (state.hours.dist || {})[name] && !state.includeRes;
  for (let h = 0; h < 24; h++) {
    let t = 0; const g = {};
    if (fileOk) t = confDistTotal(name, lon, lat, rkm, h);
    if (h === h0 || !fileOk) { const ctx = ccCtx(state.timeCurves, h, dt); let tt = 0; for (const i of ids) { const f = state.conf.byI[i]; if (!f) continue; const r = ccHex(state.conf, i, f.properties, ctx, { res: !!state.includeRes, ev: (ev[h] || {})[i] }); tt += r.tot; for (const k in r.g) g[k] = (g[k] || 0) + r.g[k]; } if (!fileOk) t = tt; }
    out.push({ t, g });
  }
  return out;
}


/* ---------- v23: GPS "My location" (client-side only: nothing is stored, sent or logged) ---------- */
const LOC_BOUNDS = { w: -85.45, e: -83.40, s: 33.00, n: 34.70 };
function locToast(html, kind, sticky) {
  let t = document.getElementById("loc-toast");
  if (!t) {
    t = document.createElement("div"); t.id = "loc-toast"; t.setAttribute("role", "status"); t.setAttribute("aria-live", "polite");
    const x = document.createElement("button"); x.type = "button"; x.className = "x"; x.setAttribute("aria-label", "Dismiss"); x.textContent = "×"; x.addEventListener("click", () => { t.hidden = true; });
    const m = document.createElement("div"); m.className = "m"; t.append(m, x); document.body.append(t);
  }
  t.className = kind || ""; t.hidden = false; t.querySelector(".m").textContent = html;
  clearTimeout(state._locTimer); if (!sticky) state._locTimer = setTimeout(() => { t.hidden = true; }, 9000);
}
function locCircle(lng, lat, rM) {
  const pts = []; const K = 111320 * Math.cos(lat * Math.PI / 180);
  for (let i = 0; i <= 64; i++) { const a = i / 64 * 2 * Math.PI; pts.push([lng + Math.cos(a) * rM / K, lat + Math.sin(a) * rM / 110540]); }
  return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [pts] } };
}
function locShowMe(lng, lat, acc) {
  const dot = { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [lng, lat] } }] };
  const ring = { type: "FeatureCollection", features: acc ? [locCircle(lng, lat, Math.min(acc, 5000))] : [] };
  if (!map.getSource("me")) {
    map.addSource("me", { type: "geojson", data: dot }); map.addSource("me-acc", { type: "geojson", data: ring });
    map.addLayer({ id: "me-acc", type: "fill", source: "me-acc", paint: { "fill-color": "#38bdf8", "fill-opacity": 0.13 } });
    map.addLayer({ id: "me-acc-line", type: "line", source: "me-acc", paint: { "line-color": "#38bdf8", "line-width": 1.2, "line-opacity": 0.7 } });
    map.addLayer({ id: "me-halo", type: "circle", source: "me", paint: { "circle-radius": 15, "circle-color": "#38bdf8", "circle-opacity": 0.28, "circle-pitch-alignment": "map" } });
    map.addLayer({ id: "me-dot", type: "circle", source: "me", paint: { "circle-radius": 7, "circle-color": "#2563eb", "circle-stroke-color": "#ffffff", "circle-stroke-width": 2.5 } });
    map.addLayer({ id: "me-label", type: "symbol", source: "me", layout: { "text-field": "You are here", "text-font": ["Noto Sans Regular"], "text-size": 12, "text-offset": [0, 1.5], "text-anchor": "top", "text-allow-overlap": true }, paint: { "text-color": "#e0f2fe", "text-halo-color": "#0d1117", "text-halo-width": 1.6 } });
  } else { map.getSource("me").setData(dot); map.getSource("me-acc").setData(ring); }
}
function locNearestHex(lng, lat) {
  if (!state.drawGeo) return null;
  if (!state._hexCen) state._hexCen = state.drawGeo.features.map((f) => { const r = f.geometry.coordinates[0]; let x = 0, y = 0; for (let k = 0; k < r.length - 1; k++) { x += r[k][0]; y += r[k][1]; } return [x / (r.length - 1), y / (r.length - 1), f]; });
  let best = null, bd = 1e9; for (const c of state._hexCen) { const d = kmBetween(lng, lat, c[0], c[1]); if (d < bd) { bd = d; best = c[2]; } }
  return bd <= 0.6 ? best : null;
}
async function locOnFix(pos) {
  const lng = pos.coords.longitude, lat = pos.coords.latitude, acc = pos.coords.accuracy || 0;
  const inBox = lng >= LOC_BOUNDS.w && lng <= LOC_BOUNDS.e && lat >= LOC_BOUNDS.s && lat <= LOC_BOUNDS.n;
  if (!inBox) { locToast("You're outside the 21-county Atlanta metro this map covers, so there's nothing to show at your location. Your location was not saved or sent anywhere.", "warn", false); return; }
  locShowMe(lng, lat, acc);
  map.flyTo({ center: [lng, lat], zoom: acc > 2000 ? 11.5 : acc > 300 ? 13 : 14.6, pitch: 0, bearing: 0, duration: 1400 });
  const ok = await ensureConf().catch(() => false);
  // jump the clock to now (Eastern) so the readout means "here, right now"
  const h = etHourNow(); const dayTypeNow = todayType();
  const daySel = document.getElementById("when-day"); if (daySel && daySel.value !== dayTypeNow) { daySel.value = dayTypeNow; daySel.dispatchEvent(new Event("change")); }
  const sl = document.querySelector("#when input[type=range]"); state.scheduleHour = h; if (sl) { sl.value = h; sl.dispatchEvent(new Event("input")); }
  try { applyTime(); } catch (err) {}
  const d = districtAt(lng, lat); const dn = d ? d.properties.name : null;
  const hex = ok ? locNearestHex(lng, lat) : null;
  if (!hex) { locToast((dn ? "You're in " + dn + ". " : "") + "No mapped activity sources at your exact spot (blank, not zero)." + (acc > 150 ? " Accuracy ±" + Math.round(acc) + " m." : ""), "", false); return; }
  const dt = dayTypeNow; const ev = ((state.evH || [])[h] || {})[hex.properties.i];
  const r = ccHex(state.conf, hex.properties.i, hex.properties, ccCtx(state.timeCurves, h, dt), { res: !!state.includeRes, ev });
  const n = r.tot >= 100 ? Math.round(r.tot / 10) * 10 : Math.round(r.tot);
  locToast("You're in " + (dn || "this part of the metro") + " — ≈" + fmtN(n) + " people-equivalent here now (estimate)." + (acc > 150 ? " Location accuracy ±" + Math.round(acc) + " m, so the hex may be a neighbor." : "") + " Your location stays in this browser.", "ok", true);
  try { openConf(hex.properties, { lng, lat }); } catch (err) {}
}
function locError(err) {
  const c = err && err.code;
  if (c === 1) locToast("Location is blocked for this site. Allow it in your browser's site settings (the lock icon by the address), then tap Locate again.", "warn", false);
  else if (c === 3) locToast("Couldn't get a location fix in time. Try again, ideally outdoors or with Wi-Fi on.", "warn", false);
  else locToast("Your device couldn't determine a location right now. Check that location services are on and try again.", "warn", false);
}
function locateMe() {
  const b = document.getElementById("locate");
  if (!navigator.geolocation) { locToast("This browser can't share a location. Try a current Chrome, Safari or Firefox.", "warn", false); return; }
  if (window.isSecureContext === false) { locToast("Location only works on secure (https) pages.", "warn", false); return; }
  if (state._locating) return; state._locating = true; b.classList.add("locating"); b.setAttribute("aria-busy", "true");
  locToast("Finding your location… allow it if your browser asks.", "", true);
  navigator.geolocation.getCurrentPosition(
    (pos) => { state._locating = false; b.classList.remove("locating"); b.removeAttribute("aria-busy"); locOnFix(pos).catch(() => locToast("Something went wrong showing your location. Try again.", "warn", false)); },
    (err) => { state._locating = false; b.classList.remove("locating"); b.removeAttribute("aria-busy"); locError(err); },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
}

function openDest(p, coords) {
  const c = p.c; const cat = DEST_CATS[c] || { label: "Place" };
  const has = p.d != null && p.d !== "" && p.d !== "null";
  const nodes = [el("p", "kind", cat.label)];
  const osm = "OpenStreetMap, Geofabrik Georgia extract 13 Dec 2026.";
  if (c === "s") nodes.push(irow("Students enrolled", has ? fmtN(p.d) : "Unknown", has ? "m" : "u", "NCES Common Core of Data 2023–24 via the Urban Institute Education Data Portal. Enrollment, not daily attendance. Public schools only; private schools are not in this layer."));
  if (c === "u") nodes.push(irow("Students, fall headcount", has ? fmtN(p.d) : "Unknown", has ? "m" : "u", "IPEDS fall enrollment 2023. Counts part-time and online students and is reported at the main address, so multi-campus totals are not split. Not daily presence."));
  if (c === "h") nodes.push(irow("Beds", has ? fmtN(p.d) : "Unknown", has ? "m" : "u", "CMS Provider of Services file, Q1 2025. Beds are capacity, not patients or visitors. Located with the Census geocoder or matched to OpenStreetMap."));
  if (c === "v") nodes.push(irow("Seats", has ? fmtN(p.d) : "Unknown", has ? "p" : "u", p.m || (p.k === "osm" ? "OpenStreetMap capacity tag. " + osm : "No published capacity found.") + " Capacity, not attendance."));
  if (c === "m") nodes.push(irow("Mapped footprint", has ? fmtN(p.d) + " ha" : "Unknown", "o", osm), irow("Visitors", "Unknown", "u", "No free visitor count. Not using Google popular times."));
  if (c === "a") nodes.push(irow("Type", String(p.s || "venue").replaceAll("_", " "), "o", osm), irow("Visitors", "Unknown", "u", "No free visitor count."));
  if (c === "p") nodes.push(irow("Area", has ? fmtN(p.d) + " ha" : "Unknown", "o", osm), irow("Visitors", "Unknown", "u", "No free park visit count yet."));
  if (c === "t") {
    const hr = asArr(p.hr); let pk = 0; hr.forEach((v, i) => { if (v > hr[pk]) pk = i; });
    nodes.push(irow("Scheduled trains, weekday", has ? fmtN(p.d) + " departures" : "Unknown", "s", "MARTA weekday GTFS, both directions. Trains scheduled, not riders."));
    if (hr.length) nodes.push(irow("Busiest scheduled hour", formatHour(pk).replace("Weekday ", "") + " (" + hr[pk] + " trains)", "s", "From the same schedule."));
    nodes.push(ridershipFor(p.n));
  }
  const ll = coords || [0, 0];
  richCard(p.n || cat.label, nodes.concat(districtLink(districtAt(ll[0], ll[1]))));
}
function openDraw(p, lngLat) {
  const b = presenceBreakdown(p);
  const nodes = [el("p", "kind", "Hex cell, about 182 acres · " + (b ? timeLabel() : "typical weekday"))];
  if (b) {
    const tot = b.home + b.work + b.k12 + b.college + b.shop + b.food + b.worship;
    nodes.push(irow("Estimated people here", "≈" + fmtN(Math.round(tot)), "e", "Sum of the parts below at this hour. Built from ATUS 2021–24 time-use curves; not a live count, not a forecast."));
    const mix = el("div", "mix");
    for (const [label, v, color] of [["At home", b.home, "#5b95c2"], ["At work", b.work, "#e0607a"], ["K-12", b.k12, "#60a5fa"], ["College", b.college, "#a78bfa"], ["Shopping", b.shop, "#f0abfc"], ["Dining", b.food, "#fb923c"], ["Worship", b.worship, "#facc15"]]) {
      if (v < 0.5) continue;
      const row = el("div", "mixrow"); const bar = el("span", "mixbar"); const fill = el("i");
      fill.style.width = (tot ? Math.max(1, Math.round(v / tot * 100)) : 0) + "%"; fill.style.background = color; bar.append(fill);
      row.append(el("b", "", label), bar, el("em", "", "≈" + fmtN(Math.round(v)))); mix.append(row);
    }
    nodes.push(mix);
  }
  nodes.push(irow("Residents", fmtN(p.r || 0), "m", "Census 2020 block population (P1)."));
  nodes.push(irow("Jobs", fmtN(p.j || 0), "e", "Census LODES 2024 work-site blocks, by industry for the hourly curves."));
  nodes.push(irow("K-12 / college students", fmtN(p.s || 0) + " / " + fmtN(p.u || 0), "m", "NCES CCD 2023–24 / IPEDS fall 2023. K-12 uses an assumed bell window, not attendance."));
  nodes.push(irow("Mapped shops / food and fun / worship", fmtN(p.sh || 0) + " / " + fmtN(p.fd || 0) + " / " + fmtN(p.wo || 0), "o", "OpenStreetMap places. Metro shoppers, diners and worshippers by hour (ATUS) are spread across these by count. Places, not visits."));
  richCard(b ? "≈" + fmtN(Math.round((b.home + b.work + b.k12 + b.college + b.shop + b.food + b.worship) / 182 * 10) / 10) + " people per acre" : "Hex cell", nodes.concat(districtLink(districtAt(lngLat.lng, lngLat.lat))));
}
function openIntelByName(name) { const f = (state.districts || []).find((d) => d.properties.name === name); if (f) openIntel(f.properties); }
function openIntel(p) {
  const tags = asArr(p.tags), peaks = asArr(p.peaks);
  const draw = Number(p.draw) || 0;
  const nodes = [el("p", "kind", tags.join(" · ") + "  (derived from the mix)")];
  nodes.push(irow("Daytime draw (typical weekday total)", "≈" + fmtN(draw) + " people", "e", "Jobs + K-12 + college enrollment within " + p.r + " km on a typical weekday. Not a live count; excludes shoppers, visitors and event crowds."));
  const mix = el("div", "mix");
  for (const [label, v, color] of [["Work", Number(p.jobs) || 0, "#e0607a"], ["K-12", Number(p.k12) || 0, "#60a5fa"], ["College", Number(p.col) || 0, "#a78bfa"]]) {
    const row = el("div", "mixrow");
    const bar = el("span", "mixbar"); const fill = el("i"); fill.style.width = (draw ? Math.max(1, Math.round(v / draw * 100)) : 0) + "%"; fill.style.background = color; bar.append(fill);
    row.append(el("b", "", label), bar, el("em", "", draw ? Math.round(v / draw * 100) + "%" : "–"));
    mix.append(row);
  }
  nodes.push(mix);
  nodes.push(irow("Jobs", fmtN(p.jobs), "e", "Census LODES 2024. " + fmtN(p.pub) + " of them in retail, arts and food."));
  nodes.push(irow("K-12 students", fmtN(p.k12) + " in " + p.k12n + (Number(p.k12n) === 1 ? " school" : " schools"), "m", "NCES CCD 2023–24, public schools."));
  const cols = asArr(p.cols);
  nodes.push(irow("College students", fmtN(p.col) + (Number(p.coln) ? " at " + p.coln + (Number(p.coln) === 1 ? " school" : " schools") : ""), "m", "IPEDS fall 2023 headcount, incl. online." + (cols.length ? " " + cols.join("; ") + "." : "")));
  const hos = asArr(p.hos);
  nodes.push(irow("Hospital beds", Number(p.hosn) ? fmtN(p.beds) + " at " + p.hosn + " hospitals" : "None in area", "m", "CMS Provider of Services, Q1 2025." + (hos.length ? " " + hos.join("; ") + "." : "")));
  const ven = asArr(p.ven);
  nodes.push(irow("Venue seats", Number(p.venn) ? fmtN(p.seats) + " at " + p.venn + " venues" + (Number(p.unk_ven) ? " (+" + p.unk_ven + " unknown)" : "") : "None in area", "p", "Published capacity, not attendance." + (ven.length ? " " + ven.join("; ") + "." : "")));
  nodes.push(irow("Mapped places", fmtN(p.din) + " food · " + fmtN(p.ret) + " shops · " + fmtN(p.ent) + " entertainment · " + fmtN(p.fit) + " gyms · " + fmtN(p.wor) + " worship", "o", "OpenStreetMap, 13 Dec 2026. Places, not visits." + (asArr(p.malls).length ? " Malls: " + asArr(p.malls).join("; ") + "." : "") + (Number(p.parkn) ? " " + p.parkn + " major parks, " + fmtN(p.parks) + " ha." : "")));
  nodes.push(irow("Residents", fmtN(p.res), "e", "ACS 2019–2023 tracts whose center falls inside the area. Rough."));
  nodes.push(irow("Nearest rail", p.st + ", " + p.std + " km · " + fmtN(p.stdep) + " trains/weekday", "s", "MARTA GTFS. Busiest scheduled hour " + p.stpk + " (" + p.stpkn + " trains). Schedule, not riders."));
  nodes.push(ridershipFor(p.st));
  nodes.push(irow("When it peaks", peaks.length ? peaks.join(". ") + "." : "Unknown", peaks.length ? "d" : "u", "Inferred from the mix above, not measured visits. No free foot-traffic feed."));
  if (Number(p.pax)) nodes.push(...airportNodes(p));
  const c = (state.districts || []).find((f) => f.properties.name === p.name);
  if (c) nodes.push(eventsNear(c.geometry.coordinates[0], c.geometry.coordinates[1], Number(p.r) || 1.5));
  if (c) nodes.splice(1, 0, ...districtHourly(c, Number(p.r) || 1.5));
  richCard(p.name, nodes);
}

/* ---------- AOI registry (Directive REV 2.0): five activity layers ---------- */
const AOI_LAYERS = {
  1: { id: "aoi_1", color: "#22d3ee", label: "01 Transportation" },
  2: { id: "aoi_2", color: "#facc15", label: "02 Events" },
  3: { id: "aoi_3", color: "#fb7185", label: "03 Workforce" },
  4: { id: "aoi_4", color: "#f0abfc", label: "04 Consumer" },
  5: { id: "aoi_5", color: "#a78bfa", label: "05 Social" },
};
const AOI_CLUSTERS = ["Metro, outside the 16 clusters", "Airport / College Park", "Downtown", "Midtown", "Buckhead", "Cumberland", "Perimeter", "South Fulton / Union City", "Morrow / Forest Park / Ellenwood", "Duluth / Norcross", "Alpharetta", "McDonough / Locust Grove", "Lithia Springs / Douglasville", "Kennesaw / Marietta", "Buford / Lawrenceville", "Decatur / Emory", "Fayetteville / Peachtree City"];
const AOI_COLOR = ["match", ["get", "L"], 1, "#22d3ee", 2, "#facc15", 3, "#fb7185", 4, "#f0abfc", 5, "#a78bfa", "#9ca3af"];
function aoiOpacity(k, base) {
  const f = (x) => Math.round(x * (k == null ? 1 : k) * 100) / 100;
  const rk = ["coalesce", ["get", "rk"], 3];
  const m = ["==", ["get", "obs"], "mapped"];
  const b = base == null ? 1 : base;
  return ["interpolate", ["linear"], ["zoom"],
    9, ["case", ["==", rk, 1], f((b) * 0.95), 0],
    10.5, ["case", ["==", rk, 1], f(b * 0.95), 0],
    11.5, ["case", ["<=", rk, 2], ["case", m, f(b * 0.6), f(b * 0.95)], 0],
    12.8, ["case", ["<=", rk, 2], ["case", m, f(b * 0.6), f(b * 0.95)], 0],
    13.6, ["case", m, f(b * 0.6), f(b * 0.95)]];
}
function aoiRadius() {
  const rk = ["coalesce", ["get", "rk"], 3];
  return ["interpolate", ["linear"], ["zoom"], 9, ["match", rk, 1, 4.2, 2, 2.6, 2], 14, ["match", rk, 1, 9, 2, 6.5, 4.2]];
}
function updateAoiFilters() {
  const on = [1, 2, 3, 4, 5].filter((n) => layerOn(AOI_LAYERS[n].id));
  for (const id of ["aoi-label", "aoi-label-minor", "aoi-bounds", "aoi-bounds-line"]) {
    if (!map.getLayer(id)) continue;
    const base = id === "aoi-label" ? ["<=", ["get", "rk"], 2] : id === "aoi-label-minor" ? ["==", ["get", "rk"], 3] : true;
    map.setFilter(id, ["all", ["in", ["get", "L"], ["literal", on]], base]);
    const vis = on.length && (id.indexOf("bounds") < 0 || layerOn("aoi_b"));
    map.setLayoutProperty(id, "visibility", vis ? "visible" : "none");
  }
}
function addAoiLayers() {
  if (!map.getSource("aoi_bounds")) {
    map.addSource("aoi_bounds", { type: "geojson", data: empty(), attribution: "OpenStreetMap boundaries" });
    const before = map.getLayer("d_p") ? "d_p" : undefined;
    map.addLayer({ id: "aoi-bounds", type: "fill", source: "aoi_bounds", minzoom: 11.5, layout: { visibility: "none" }, paint: { "fill-color": AOI_COLOR, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 11.5, 0, 12.5, 0.1] } }, before);
    map.addLayer({ id: "aoi-bounds-line", type: "line", source: "aoi_bounds", minzoom: 11.5, layout: { visibility: "none" }, paint: { "line-color": AOI_COLOR, "line-width": 1.1, "line-opacity": ["interpolate", ["linear"], ["zoom"], 11.5, 0, 12.5, 0.75] } }, before);
  }
  if (!map.getSource("aoi")) {
    map.addSource("aoi", { type: "geojson", data: empty(), attribution: "OSHA ITA 2024, CMS, IPEDS, MARTA GTFS, OpenStreetMap" });
    for (const n of [4, 5, 3, 2, 1]) {
      const id = AOI_LAYERS[n].id;
      map.addLayer({ id, type: "circle", source: "aoi", filter: ["==", ["get", "L"], n], layout: { visibility: "none", "circle-sort-key": ["-", 4, ["coalesce", ["get", "rk"], 3]] },
        paint: { "circle-radius": aoiRadius(), "circle-color": AOI_LAYERS[n].color, "circle-opacity": aoiOpacity(1),
          "circle-stroke-color": ["case", ["==", ["get", "obs"], "mapped"], AOI_LAYERS[n].color, "#f8fafc"],
          "circle-stroke-width": ["case", ["==", ["get", "obs"], "mapped"], 0.8, 1.2], "circle-stroke-opacity": aoiOpacity(1, 0.9) } });
      map.on("mouseenter", id, onPointer);
      map.on("mouseleave", id, onPointer);
    }
    const lab = (id, minzoom, size) => map.addLayer({ id, type: "symbol", source: "aoi", minzoom, layout: { visibility: "none",
        "text-field": ["get", "n"], "text-size": size, "text-font": ["Noto Sans Regular"], "text-offset": [0, 0.95], "text-anchor": "top",
        "text-optional": true, "text-padding": 3, "text-max-width": 9, "symbol-sort-key": ["coalesce", ["get", "rk"], 3] },
      paint: { "text-color": AOI_COLOR, "text-halo-color": "#0d1117", "text-halo-width": 1.4 } });
    lab("aoi-label", 12.3, 11.5);
    lab("aoi-label-minor", 15, 10.5);
  }
}
function orderAoiLayers() {
  for (const id of ["aoi_4", "aoi_5", "aoi_3", "aoi_2", "aoi_1", "aoi-label", "aoi-label-minor"]) if (map.getLayer(id)) map.moveLayer(id);
  for (const id of ["districts", "districts-label-minor", "districts-label", "metro-label"]) if (map.getLayer(id)) map.moveLayer(id);
}
function openAoi(p) {
  const L = AOI_LAYERS[p.L] || { label: "Unassigned" };
  const nodes = [el("p", "kind", L.label + " · " + (p.st || "site") + (p.tg ? " · " + p.tg : ""))];
  const obsKind = { reported: "m", measured: "m", scheduled: "s", published: "p", mapped: "o", estimated: "e" }[p.obs] || "u";
  nodes.push(irow("Where", [p.city, p.county ? p.county + " County" : null].filter(Boolean).join(", ") || "City unknown", "o", "Cluster: " + (AOI_CLUSTERS[Number(p.k) || 0] || "unknown") + (p.parent ? ". Inside " + p.parentName + " (parent; not added to its totals)." : "") + (Number(p.ch) ? " Contains " + p.ch + " child records, not summed here." : "")));
  nodes.push(irow("Operational status", p.status || "Unknown", p.obs === "mapped" ? "u" : obsKind, p.obs === "mapped" ? "OpenStreetMap does not confirm a place is open." : ""));
  nodes.push(p.cap != null && p.cap !== "" ? irow("Capacity", fmtN(p.cap) + (p.capk ? " " + p.capk : ""), p.obs === "mapped" ? "o" : "p", "Capacity is an upper bound, not occupancy. " + (p.capsrc || "")) : irow("Capacity", "Unknown", "u", "No free published capacity found."));
  nodes.push(p.emp != null && p.emp !== "" ? irow("Reported employment", fmtN(p.emp) + " " + (p.empk || ""), "m", (p.empsrc || "") + ". Total employees, not people on site at once or per shift.") : irow("Reported employment", "Unknown", "u", "Not in OSHA ITA 2024 at 250+ employees, or not matched. Coverage is incomplete."));
  if (p.enr != null && p.enr !== "") nodes.push(irow("Enrollment", fmtN(p.enr), "m", p.enrk || ""));
  nodes.push(p.hrs ? irow("Hours", p.hrs, p.hrst && p.hrst.indexOf("inferred") >= 0 ? "d" : "o", p.hrst || "") : irow("Hours", "Unknown", "u", "No verified hours yet."));
  if (p.sched) nodes.push(irow("Schedule", p.sched, "s", "Published GTFS. Trains, not riders."));
  if (p.L === 3 && !p.sched) nodes.push(irow("Shift windows", "Unknown", "u", "Not inferred from total employees. Shown only when a confirmed shift schedule is found."));
  nodes.push(irow("Observation", p.obs + " · confidence " + p.conf + " (uncalibrated)", obsKind, "Freshness: " + p.stale + ". Source date: " + p.srcd + ". Retrieved " + p.ret + " UTC."));
  const src = el("small", "srcline", "");
  if (p.src) { const a = document.createElement("a"); a.href = p.src; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Source"; src.append(a, document.createTextNode(" · ID " + p.id)); }
  else src.textContent = "ID " + p.id + (p.srcnote ? " · " + p.srcnote : "");
  nodes.push(src);
  richCard(p.n, nodes);
}

/* ---------- Time-of-day presence engine (estimate) ---------- */
const DAY_TYPES = { weekday: "Weekday", saturday: "Saturday", sunday: "Sunday", holiday: "Holiday" };
const US_HOLIDAYS = ["2026-12-25", "2027-01-01", "2027-01-18", "2027-02-15", "2027-05-31", "2027-06-18", "2027-07-05", "2027-09-06", "2027-11-25", "2027-12-24"];
const PRES_RAMP = ["#33215f", "#5d2a8c", "#9b349e", "#d84f86", "#ff8a66", "#ffd27a"];
function todayType() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" }).formatToParts(new Date());
  const get = (t) => (parts.find((p) => p.type === t) || {}).value;
  const ymd = get("year") + "-" + get("month") + "-" + get("day");
  if (US_HOLIDAYS.includes(ymd)) return "holiday";
  const wd = get("weekday");
  return wd === "Sat" ? "saturday" : wd === "Sun" ? "sunday" : "weekday";
}
function presCoef(h, dt) {
  const T = state.timeCurves; if (!T) return null;
  const c = T.curves[dt] || T.curves.weekday;
  const g = (k) => ((c[k] || [])[h] || 0);
  const school = dt === "weekday" ? T.bell[h] : 0;
  const co = { r: Math.max(0, g("all:home") - T.kshare * school), s: school, u: g("college:school"),
    sh: T.pop * g("all:store") / T.tot.sh, fd: T.pop * g("all:food") / T.tot.fd, wo: T.pop * g("all:worship") / T.tot.wo };
  for (const k of Object.keys(T.groups)) co[k] = g("emp_" + T.groups[k] + ":work");
  return co;
}
function presExpr(h, dt) {
  if (state.confReady && state.hoursDt === dt) return confValueExpr(h);
  return presExprOld(h, dt);
}
function presExprOld(h, dt) {
  const co = presCoef(h, dt); if (!co) return ["coalesce", ["get", "pa"], 0];
  const terms = Object.keys(co).map((k) => ["*", ["coalesce", ["get", k], 0], Math.round(co[k] * 100000) / 100000]);
  return ["/", ["+"].concat(terms), state.timeCurves.acres];
}
function presOpacity(e, k) {
  const f = (x) => Math.round(x * (k == null ? 1 : k) * 100) / 100;
  const t = state.confReady ? confThr() : [2, 5, 12];
  const low = (a) => state.confReady ? ["case", ["==", ["coalesce", ["get", "k"], 0], 1], f(a), 0] : 0;
  return ["interpolate", ["linear"], ["zoom"],
    8, 0, 9.4, ["case", [">=", e, t[2]], f(0.3), [">=", e, t[1]], f(0.22), [">=", e, t[0]], f(0.15), 0],
    10.4, ["case", [">=", e, t[2]], f(0.8), [">=", e, t[1]], f(0.58), [">=", e, t[0]], f(0.36), low(0.16)],
    11.2, ["case", [">=", e, t[2]], f(0.78), [">=", e, t[1]], f(0.55), [">=", e, t[0]], f(0.32), low(0.16)],
    13, ["case", [">=", e, t[2]], f(0.6), [">=", e, t[1]], f(0.42), [">=", e, t[0]], f(0.22), low(0.12)],
    15, f(0.3), 17, f(0.18)];
}
function timeLabel() { return DAY_TYPES[state.dayType || "weekday"] + " " + formatHour(state.scheduleHour == null ? 12 : state.scheduleHour).replace("Weekday ", ""); }

const HEAT_RAMP = ["interpolate", ["linear"], ["heatmap-density"], 0, "rgba(0,0,0,0)", 0.04, "rgba(70,40,140,0.55)", 0.15, "#6b2fa0", 0.3, "#a23aa6", 0.5, "#e0548a", 0.72, "#ff9466", 0.9, "#ffd27a", 1, "#fff1c4"];
async function ensureDrawHeat() {
  if (map.getLayer("draw-heat") || state._heatLoading) return !!map.getLayer("draw-heat");
  state._heatLoading = true;
  try {
    await ensureConf(); const g = state.drawGeo;
    const feats = g.features.map((f) => {
      const ring = f.geometry.type === "Polygon" ? f.geometry.coordinates[0] : f.geometry.coordinates[0][0];
      let x = 0, y = 0; const n = ring.length - 1 || 1;
      for (let i = 0; i < n; i++) { x += ring[i][0]; y += ring[i][1]; }
      return { type: "Feature", properties: f.properties, geometry: { type: "Point", coordinates: [x / n, y / n] } };
    });
    state.drawPts = feats.map((f) => ({ lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], p: f.properties }));
    state.drawPtsGeo = { type: "FeatureCollection", features: feats };
    map.addSource("draw-pts", { type: "geojson", data: state.drawPtsGeo });
    const vis = map.getLayer("draw") ? map.getLayoutProperty("draw", "visibility") : "none";
    map.addLayer({ id: "draw-heat", type: "heatmap", source: "draw-pts", maxzoom: 11.2, layout: { visibility: vis || "none" },
      paint: { "heatmap-color": HEAT_RAMP, "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 7, 4, 8.5, 7, 10, 14, 11.2, 24],
        "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 7, 1.6, 8.5, 2.3, 10, 1.7, 11, 1.2],
        "heatmap-opacity": ["interpolate", ["linear"], ["zoom"], 7, 0.95, 9.6, 0.9, 10.6, 0.35, 11.2, 0] } }, "draw");
    state._heatLoading = false; return true;
  } catch (err) { state._heatLoading = false; return false; }
}
function heatWeight(e) { const t = state.confReady && typeof confThr === "function" ? (state.relMode ? confThr()[3] * 1.6 : confThr()[4] * 1.6) : 40; return ["min", 1, ["^", ["/", ["max", 0, e], t], 0.9]]; }
function applyTime() {
  if (state.confReady) relAutoSync(state.scheduleHour == null ? 12 : state.scheduleHour);
  if (!state.timeCurves || !map.getLayer("draw")) return;
  if (!state.confReady) { ensureConf().then((ok) => { if (ok) applyTime(); }); }
  else confApply(state.scheduleHour == null ? 12 : state.scheduleHour, state.dayType || "weekday");
  const e = presExpr(state.scheduleHour == null ? 12 : state.scheduleHour, state.dayType || "weekday");
  map.setPaintProperty("draw", "fill-color", state.confReady ? confFill(e) : ["step", e, "rgba(0,0,0,0)", 2, PRES_RAMP[0], 5, PRES_RAMP[1], 12, PRES_RAMP[2], 30, PRES_RAMP[3], 80, PRES_RAMP[4], 200, PRES_RAMP[5]]);
  const k = state.dim && state.dim.has("draw") ? 0.2 : 1;
  map.setPaintProperty("draw", "fill-opacity", presOpacity(e, k));
  ensureDrawHeat().then((ok) => { if (ok && map.getLayer("draw-heat")) { map.setPaintProperty("draw-heat", "heatmap-weight", heatWeight(presExpr(state.scheduleHour == null ? 12 : state.scheduleHour, state.dayType || "weekday"))); map.setPaintProperty("draw-heat", "heatmap-opacity", ["interpolate", ["linear"], ["zoom"], 7, 0.95 * k, 9.6, 0.9 * k, 10.6, 0.35 * k, 11.2, 0]); } });
  const lab = document.getElementById("when-label"); if (lab) lab.textContent = timeLabel();
  confRefreshCard();
  confRelBanner();
  renderLegend();
}
function presenceBreakdown(p) {
  const co = presCoef(state.scheduleHour == null ? 12 : state.scheduleHour, state.dayType || "weekday"); if (!co) return null;
  const v = (k) => (Number(p[k]) || 0) * co[k];
  const work = ["jo", "jm", "jt", "jr", "jh", "jl", "jx"].reduce((a, k) => a + v(k), 0);
  return { home: v("r"), work, k12: v("s"), college: v("u"), shop: v("sh"), food: v("fd"), worship: v("wo") };
}

function addOverlays() {
  tuneBasemap();
  ensureHatch();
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
    map.addLayer({ id: "satellite", type: "raster", source: "usgs", paint: { "raster-opacity": 0.78 } });
  }
  if (map.getLayer("building")) map.setLayoutProperty("building", "visibility", "none");
  const buildingSource = map.getSource("openmaptiles");
  if (buildingSource && !map.getLayer("buildings-3d")) {
    map.addLayer({
      id: "buildings-3d",
      type: "fill-extrusion",
      source: "openmaptiles",
      "source-layer": "building",
      minzoom: 14,
      layout: { visibility: "none" },
      paint: {
        "fill-extrusion-color": CITY.building,
        "fill-extrusion-height": ["coalesce", ["get", "render_height"], 8],
        "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
        "fill-extrusion-opacity": 0.85,
      },
    });
  }
  if (!map.getSource("mask")) {
    map.addSource("mask", { type: "geojson", data: empty() });
    map.addLayer({ id: "mask", type: "fill", source: "mask", paint: { "fill-color": "#05070a", "fill-opacity": 0.6 } });
    map.addLayer({ id: "mask-line", type: "line", source: "mask", paint: { "line-color": "#3A4450", "line-width": 0.8, "line-opacity": 0.7 } });
  }
  if (!map.getSource("parks")) {
    map.addSource("parks", { type: "geojson", data: empty(), attribution: "OpenStreetMap" });
    map.addLayer({ id: "parks", type: "fill", source: "parks", paint: { "fill-color": "#2f5d3a", "fill-opacity": 0.45 } });
  }
  if (!map.getSource("population")) {
    map.addSource("population", { type: "geojson", data: empty(), attribution: "US Census ACS 2019-2023 5-year and TIGER 2023" });
    map.addLayer({
      id: "population",
      type: "fill",
      source: "population",
      filter: ["!=", ["get", "population_status"], "unknown"],
      paint: {
        "fill-color": ["step", ["coalesce", ["get", "density"], 0], POP_RAMP[0], 800, POP_RAMP[1], 2000, POP_RAMP[2], 5000, POP_RAMP[3], 10000, POP_RAMP[4]],
        "fill-opacity": 0.34,
        "fill-antialias": false,
      },
    });
    map.addLayer({
      id: "population-nodata",
      type: "fill",
      source: "population",
      filter: ["==", ["get", "population_status"], "unknown"],
      paint: { "fill-pattern": "nodata-hatch", "fill-opacity": 0.9 },
    });
    map.on("click", "population", (event) => openTract(event.features[0].properties));
  }
  if (!map.getSource("landuse")) {
    map.addSource("landuse", { type: "geojson", data: empty(), attribution: "OpenStreetMap" });
    map.addLayer({ id: "landuse", type: "fill", source: "landuse", paint: { "fill-color": "#f59e0b", "fill-opacity": 0.12 } });
    map.addLayer({ id: "landuse-line", type: "line", source: "landuse", paint: { "line-color": "#f59e0b", "line-width": 1, "line-opacity": 0.8 } });
  }
  if (!map.getSource("activity")) {
    map.addSource("activity", { type: "geojson", data: empty(), attribution: "Census LODES WAC 2024" });
    addFill("industrial", "activity", INDUSTRIAL_COLOR, { filter: [">=", ["get", "industrial_per_acre"], 1], paint: { "fill-color": INDUSTRIAL_COLOR, "fill-opacity": activityOpacity("industrial_per_acre", 0.8), "fill-antialias": false } });
    addFill("office", "activity", OFFICE_COLOR, { filter: [">=", ["get", "office_per_acre"], 1], paint: { "fill-color": OFFICE_COLOR, "fill-opacity": activityOpacity("office_per_acre", 0.8), "fill-antialias": false } });
    addFill("transport", "activity", TRANSPORT_COLOR, { filter: [">=", ["get", "transport_per_acre"], 1], paint: { "fill-color": TRANSPORT_COLOR, "fill-opacity": activityOpacity("transport_per_acre", 1), "fill-antialias": false } });
    addFill("activity", "activity", WARM, { filter: [">=", ["get", "public_per_acre"], 1], paint: { "fill-color": WARM, "fill-opacity": activityOpacity("public_per_acre", 1), "fill-antialias": false } });
    map.addLayer({
      id: "activity-3d",
      type: "fill-extrusion",
      source: "activity",
      minzoom: 11,
      filter: [">=", ["get", "public_per_acre"], 1],
      layout: { visibility: "none" },
      paint: {
        "fill-extrusion-color": WARM,
        "fill-extrusion-height": ["interpolate", ["linear"], ["coalesce", ["get", "public_per_acre"], 0], 0, 0, 100, 480],
        "fill-extrusion-opacity": 0.92,
      },
    });
    const explain = (event) => {
      const props = event.features[0].properties;
      const rate = props.public_per_acre;
      openCard({
        title: rate == null || rate === "" ? "Public-facing jobs per acre unknown" : `${rate} public-facing jobs per acre`,
        detail: `Retail, arts, and food ${props.public_jobs}. Office ${props.office_jobs}. Industrial ${props.industrial_jobs}. Transport ${props.transport_jobs}.`,
        meta: "LODES WAC 2024, annual typical weekday, estimate. H3 resolution 9. Per acre uses the equal-area cell. Not a headcount. Bar height in 3D is the same rate, not a building.",
      });
    };
    map.on("click", "activity", explain);
    map.on("click", "activity-3d", explain);
  }
  if (!map.getSource("centers")) {
    map.addSource("centers", { type: "geojson", data: empty(), attribution: "Census LODES 2024" });
    const fade = (a) => ["interpolate", ["linear"], ["zoom"], 10.6, a, 11.8, 0];
    map.addLayer({
      id: "centers",
      type: "circle",
      source: "centers",
      maxzoom: 12,
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"],
          8, ["interpolate", ["linear"], ["sqrt", ["coalesce", ["get", "jobs"], 0]], 150, 9, 380, 22],
          11, ["interpolate", ["linear"], ["sqrt", ["coalesce", ["get", "jobs"], 0]], 150, 18, 380, 44]],
        "circle-color": "rgba(251, 191, 36, 0.13)",
        "circle-stroke-color": "#fbbf24",
        "circle-stroke-width": 1.4,
        "circle-opacity": fade(1),
        "circle-stroke-opacity": fade(0.9),
      },
    });
    map.addLayer({
      id: "centers-label",
      type: "symbol",
      source: "centers",
      maxzoom: 12,
      layout: {
        "text-field": ["format", ["get", "name"], { "font-scale": 1 }, "\n", {},
          ["concat", "~", ["to-string", ["round", ["/", ["coalesce", ["get", "jobs"], 0], 1000]]], "k jobs (est.)"], { "font-scale": 0.78 }],
        "text-size": ["interpolate", ["linear"], ["zoom"], 8, 12, 11, 15],
        "text-font": ["Noto Sans Regular"],
        "text-variable-anchor": ["center", "bottom", "top", "left", "right"],
        "text-radial-offset": 0.6,
        "text-allow-overlap": false,
        "text-padding": 4,
      },
      paint: { "text-color": "#fde7b0", "text-halo-color": "#111820", "text-halo-width": 1.6, "text-opacity": fade(1) },
    });
    map.on("click", "centers", onFeatureClick);
    map.on("mouseenter", "centers", onPointer);
    map.on("mouseleave", "centers", onPointer);
  }
  if (!map.getSource("crowd")) {
    map.addSource("crowd", { type: "geojson", data: empty() });
    map.addLayer({
      id: "crowd",
      type: "heatmap",
      source: "crowd",
      layout: { visibility: "none" },
      paint: {
        "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 10, 12, 14, 28],
        "heatmap-opacity": 0.45,
        "heatmap-weight": ["interpolate", ["linear"], ["coalesce", ["get", "pressure"], 0], 0, 0, 3, 1],
        "heatmap-color": ["interpolate", ["linear"], ["heatmap-density"], 0, "rgba(0,0,0,0)", 0.5, "#7c3a00", 1, "#fbbf24"],
      },
    });
  }
  if (!map.getSource("jobs")) {
    map.addSource("jobs", { type: "geojson", data: empty(), attribution: "Census LODES 2024" });
    map.addLayer({
      id: "jobs",
      type: "heatmap",
      source: "jobs",
      layout: { visibility: "none" },
      paint: {
        "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 9, 8, 13, 22],
        "heatmap-opacity": 0.4,
        "heatmap-weight": ["interpolate", ["linear"], ["coalesce", ["get", "jobs"], 0], 0, 0, 20000, 1],
        "heatmap-color": ["interpolate", ["linear"], ["heatmap-density"], 0, "rgba(0,0,0,0)", 0.6, "#7c3a00", 1, "#fbbf24"],
      },
    });
  }
  if (!map.getSource("residents")) {
    map.addSource("residents", { type: "geojson", data: empty(), attribution: "Census LODES 2024" });
    map.addLayer({
      id: "residents",
      type: "heatmap",
      source: "residents",
      layout: { visibility: "none" },
      paint: {
        "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 9, 8, 13, 22],
        "heatmap-opacity": 0.35,
        "heatmap-weight": ["interpolate", ["linear"], ["coalesce", ["get", "resident_workers"], 0], 0, 0, 8000, 1],
        "heatmap-color": ["interpolate", ["linear"], ["heatmap-density"], 0, "rgba(0,0,0,0)", 0.5, "#33475a", 1, "#94a3b8"],
      },
    });
  }
  if (!map.getSource("flows")) {
    map.addSource("flows", { type: "geojson", data: empty(), attribution: "Census LODES 2024" });
    map.addLayer({
      id: "flows",
      type: "line",
      source: "flows",
      minzoom: 7.5,
      paint: {
        "line-color": "#67e8f9",
        "line-width": ["interpolate", ["linear"], ["zoom"], 8, ["interpolate", ["linear"], ["coalesce", ["get", "commuters"], 0], 30, 0.3, 400, 1.8], 12, ["interpolate", ["linear"], ["coalesce", ["get", "commuters"], 0], 30, 0.8, 400, 4]],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 8, ["case", [">=", ["coalesce", ["get", "commuters"], 0], 150], 0.55, [">=", ["coalesce", ["get", "commuters"], 0], 80], 0.14, 0.04], 10.5, ["case", [">=", ["coalesce", ["get", "commuters"], 0], 80], 0.6, 0.25], 12.5, 0.65], // FLOWZ
      },
    });
  }
  if (!map.getSource("roads")) {
    map.addSource("roads", { type: "geojson", data: empty(), attribution: "GDOT AADT 2023 on TIGER 2024 roads" });
    map.addLayer({
      id: "roads",
      type: "line",
      source: "roads",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": TRAFFIC_COLOR,
        "line-opacity": 0.85,
        "line-width": trafficWidth(1),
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
        "line-color": ["match", ["get", "severity"], "minor", "#f0c14a", "moderate", "#f08a2a", "major", "#ef4444", "severe", "#ef4444", "#fca5a5"],
        "line-width": ["interpolate", ["linear"], ["zoom"], 9, 1.4, 13, 3.2, 16, 5],
      },
    });
  }
  if (!map.getSource("routes")) {
    map.addSource("routes", { type: "geojson", data: empty(), attribution: "MARTA" });
    map.addLayer({ id: "routes-glow", type: "line", source: "routes", paint: { "line-color": "#67e8f9", "line-width": 5, "line-opacity": 0.18, "line-blur": 1 } });
    map.addLayer({ id: "routes", type: "line", source: "routes", paint: { "line-color": ["coalesce", ["get", "color"], "#67e8f9"], "line-width": 2 } });
  }
  if (!map.getSource("schedule")) {
    map.addSource("schedule", { type: "geojson", data: empty(), attribution: "MARTA weekday GTFS" });
    map.addLayer({
      id: "schedule",
      type: "circle",
      source: "schedule",
      minzoom: 11,
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, ["interpolate", ["linear"], ["coalesce", ["get", "departures"], 0], 0, 1.2, 40, 5], 13, ["interpolate", ["linear"], ["coalesce", ["get", "departures"], 0], 0, 2, 40, 9]],
        "circle-color": "#67e8f9",
        "circle-opacity": 0.75,
        "circle-stroke-width": 0.5,
        "circle-stroke-color": "#0d1117",
      },
    });
  }
  if (!map.getSource("stations")) {
    map.addSource("stations", { type: "geojson", data: empty(), attribution: "GDOT AADT 2023" });
    map.addLayer({
      id: "stations",
      type: "circle",
      source: "stations",
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 1.5, 13, 3.2],
        "circle-color": "#9DBEDF",
        "circle-stroke-width": 1,
        "circle-stroke-color": "#0d1117",
        "circle-opacity": ["step", ["zoom"],
          ["case", [">=", ["get", "aadt"], 50000], 0.95, 0],
          10, ["case", [">=", ["get", "aadt"], 10000], 0.9, 0],
          12, 0.8,
        ],
      },
    });
  }
  if (!map.getSource("radar")) {
    map.addSource("radar", { type: "raster", tiles: [], tileSize: 256, attribution: "RainViewer" });
    map.addLayer({ id: "radar", type: "raster", source: "radar", paint: { "raster-opacity": 0.42 } });
  }
  const colors = { vehicles: "#67e8f9", events: "#fbbf24", incidents: "#ef4444", waze: "#f59e0b", cameras: "#d7dde6", gauges: "#7eb6d9", road_weather: "#c9d6b8", airspace: "#f4f7fb", stops: "#9fb0c3", venues: "#fbbf24" };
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
            : ["interpolate", ["linear"], ["zoom"], 9, 3, 13, 6, 16, 9],
          "circle-color": colors[id],
          "circle-stroke-width": 1,
          "circle-stroke-color": "#0d1117",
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
  if (map.getLayer("venues")) {
    map.setPaintProperty("venues", "circle-color", "rgba(251, 191, 36, 0.12)");
    map.setPaintProperty("venues", "circle-stroke-color", "#fbbf24");
    map.setPaintProperty("venues", "circle-stroke-width", 1.6);
    map.setPaintProperty("venues", "circle-opacity", 1);
    map.setPaintProperty("venues", "circle-radius", [
      "interpolate", ["linear"], ["zoom"],
      8, ["case", ["==", ["typeof", ["get", "capacity"]], "number"], ["interpolate", ["linear"], ["get", "capacity"], 4000, 4, 71000, 11], 3],
      13, ["case", ["==", ["typeof", ["get", "capacity"]], "number"], ["interpolate", ["linear"], ["get", "capacity"], 4000, 8, 71000, 26], 6],
    ]);
  }
  if (map.getLayer("vehicles")) {
    map.setPaintProperty("vehicles", "circle-color", [
      "match", ["get", "occupancy"],
      "many_seats", "#67e8f9",
      "few_seats", "#e6c15a",
      "standing", "#f08a2a",
      "full", "#ef4444",
      "empty", "#d7dde6",
      "#8d97a6",
    ]);
  }
  map.off("click", "incident-lines", onFeatureClick);
  map.on("click", "incident-lines", onFeatureClick);
  map.off("click", "flows", onFeatureClick);
  map.on("click", "flows", onFeatureClick);
  map.off("click", "roads", onFeatureClick);
  map.on("click", "roads", onFeatureClick);
  map.off("click", "stations", onFeatureClick);
  map.on("click", "stations", onFeatureClick);
  map.off("click", "schedule", onFeatureClick);
  map.on("click", "schedule", onFeatureClick);
  if (!map.getLayer("venue-names")) {
    map.addLayer({
      id: "venue-names",
      type: "symbol",
      source: "venues",
      minzoom: 12,
      layout: {
        "text-field": ["coalesce", ["get", "name"], ["get", "title"]],
        "text-size": 12,
        "text-offset": [0, 1.15],
        "text-font": ["Noto Sans Regular"],
        "text-anchor": "top",
        "text-allow-overlap": false,
        "text-optional": true,
        "text-padding": 4,
      },
      paint: { "text-color": "#f5f7fa", "text-halo-color": "#0d1117", "text-halo-width": 1.4 },
    });
  }
  if (!map.getSource("hubs")) {
    map.addSource("hubs", { type: "geojson", data: empty() });
    map.addLayer({
      id: "hubs-ring",
      type: "circle",
      source: "hubs",
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 10, 12, 22],
        "circle-opacity": ["interpolate", ["linear"], ["zoom"], 10.5, 0, 11.5, 1],
        "circle-stroke-opacity": ["interpolate", ["linear"], ["zoom"], 10.5, 0, 11.5, 1],
        "circle-color": "rgba(103, 232, 249, 0.16)",
        "circle-stroke-color": "#67e8f9",
        "circle-stroke-width": 2,
      },
    });
    map.on("click", "hubs-ring", onFeatureClick);
  }
  if (!map.getSource("labels")) {
    map.addSource("labels", { type: "geojson", data: empty() });
    const labelPaint = { "text-color": "#f5f7fa", "text-halo-color": "#0d1117", "text-halo-width": 1.5 };
    map.addLayer({
      id: "labels-major",
      type: "symbol",
      source: "labels",
      filter: ["==", ["get", "tier"], 1],
      minzoom: 11.2,
      layout: {
        "text-field": ["get", "name"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 8, 13, 12, 17, 14, 19],
        "text-letter-spacing": 0.04,
        "text-font": ["Noto Sans Regular"],
        "text-allow-overlap": false,
        "text-padding": 6,
      },
      paint: labelPaint,
    });
    map.addLayer({
      id: "labels-local",
      type: "symbol",
      source: "labels",
      filter: ["==", ["get", "tier"], 2],
      minzoom: 10.5,
      layout: {
        "text-field": ["get", "name"],
        "text-size": 12,
        "text-font": ["Noto Sans Regular"],
        "text-allow-overlap": false,
        "text-optional": true,
        "text-padding": 4,
      },
      paint: labelPaint,
    });
  }
  if (!map.getSource("shields")) {
    map.addSource("shields", { type: "geojson", data: empty() });
    map.addLayer({
      id: "shields",
      type: "symbol",
      source: "shields",
      minzoom: 8,
      layout: {
        "text-field": ["get", "ref"],
        "text-size": 11,
        "text-font": ["Noto Sans Regular"],
        "text-allow-overlap": false,
        "text-padding": 2,
      },
      paint: { "text-color": "#0d1117", "text-halo-color": "#e6edf3", "text-halo-width": 5 },
    });
  }
}

function applyStyleLookCity(spec) {
  const fullSat = spec.satellite === "full";
  for (const id of CITY_ROADS.concat(["city-landuse", "city-wood", "city-park", "city-park-landuse", "city-water", "city-waterway"])) {
    if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", fullSat ? "none" : "visible");
  }
}

function applyStyleLook() {
  const spec = STYLES[state.styleId];
  orderCityLayers();
  applyStyleLookCity(spec);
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
  const dim = document.getElementById("dim");
  if (dim) {
    dim.setAttribute("aria-pressed", String(state.threeD));
    dim.textContent = state.threeD ? "3D" : "2D";
  }
  if (!map.isStyleLoaded()) return;
  if (state.threeD) {
    map.touchPitch.enable();
    if (map.getZoom() < 11 || map.getPitch() < 20) {
      map.easeTo({ pitch: 45, zoom: Math.max(map.getZoom(), 11.15), duration: 650 });
    }
  } else {
    map.touchPitch.disable();
    if (map.getPitch() > 1) map.easeTo({ pitch: 0, duration: 400 });
  }
  const show3d = state.threeD && map.getZoom() >= 11 && layerOn("activity");
  if (map.getLayer("activity-3d")) map.setLayoutProperty("activity-3d", "visibility", show3d ? "visible" : "none");
  if (map.getLayer("activity") && layerOn("activity")) map.setLayoutProperty("activity", "visibility", show3d ? "none" : "visible");
  if (map.getLayer("buildings-3d")) map.setLayoutProperty("buildings-3d", "visibility", state.threeD && map.getZoom() >= 14 ? "visible" : "none");
  if (map.getLayer("city-buildings")) map.setLayoutProperty("city-buildings", "visibility", state.threeD && map.getZoom() >= 14 ? "none" : "visible");
}

function useStyle(id) {
  const spec = STYLES[id];
  if (!spec) return;
  state.styleId = id;
  state.threeD = Boolean(spec.pitch || spec.terrain);
  document.querySelectorAll("#style-menu button").forEach((button) => button.classList.toggle("on", button.dataset.style === id));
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
  addPeopleLayers();
  addAoiLayers();
  if (state.timeCurves) setTimeout(applyTime, 0);
  applyStyleLook();
  applyVisibility();
  applyEmphasis();
  renderLegend();
  poll();
  if (!state.boundMapClick) {
    state.boundMapClick = true;
    map.on("click", (event) => {
      const layers = ["draw", "districts", ...DEST_IDS, ...AOI_IDS, "aoi-bounds", "population", "activity", "activity-3d", "roads", "stations", "schedule", "hubs-ring", "incident-lines", "flows", ...POINT_LAYERS].filter((id) => map.getLayer(id));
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

/* Heavy layers load after the first paint (map idle), or when their toggle is opened. */
const HEAVY_LAYERS = new Set(["population", "roads", "stations", "flows", "jobs", "residents"]);
function setLayer(id, on) {
  const input = document.querySelector(`input[data-layer="${id}"]`);
  if (input) input.checked = on;
  const extra = {
    routes: ["routes", "routes-glow"],
    incidents: ["incidents", "incident-lines"],
    population: ["population", "population-nodata"],
    landuse: ["landuse", "landuse-line"],
    venues: ["venues", "venue-names"],
    activity: ["activity", "centers", "centers-label"],
    draw: ["draw", "draw-heat"],
    events: ["events", "ev-glow", "ev-dot", "ev-label"],
    districts: ["districts", "districts-label", "districts-label-minor", "metro-label"],
    aoi_b: ["aoi-bounds", "aoi-bounds-line"],
  };
  for (const layerId of extra[id] || [id]) {
    if (map.getLayer(layerId)) map.setLayoutProperty(layerId, "visibility", on ? "visible" : "none");
  }
  if (id === "activity") syncDimension();
  if (id === "draw" || id === "rel_hour") { try { confRelBanner(); } catch (err) {} }
  if (id === "res_home") { state.includeRes = on; try { applyTime(); } catch (err) {} }
  if (id === "rel_hour") { if (state._relUser) { state.relManual = on; state._relUser = false; } state.relMode = on; relAutoSync(state.scheduleHour == null ? 12 : state.scheduleHour); try { applyTime(); renderLegend && renderLegend(); } catch (err) {} }
  if (id.startsWith("d_")) updateDestLabels();
  if (id.startsWith("aoi")) { updateAoiFilters(); if (on) loadStatic("aoi_bounds", "data/aoi_bounds.geojson").catch(() => {}); }
  if (id === "crime") renderCrime(on);
  const files = {
    activity: "data/activity.geojson",
    office: "data/activity.geojson",
    industrial: "data/activity.geojson",
    transport: "data/activity.geojson",
    population: "data/tracts.geojson",
    roads: "data/roads.geojson",
    stations: "data/stations.geojson",
    flows: "data/flows.geojson",
    jobs: "data/jobs.geojson",
    residents: "data/residents.geojson",
    landuse: "data/landuse.geojson",
    parks: "data/parks.geojson",
    venues: "data/venues.geojson",
    draw: "data/draw.geojson",
    districts: "data/districts.geojson",
    nightlife: "data/nightlife.geojson",
  };
  for (const d of DEST_IDS) files[d] = "data/destinations.geojson";
  for (const d of AOI_IDS) files[d] = "data/aoi.geojson";
  files.aoi_b = "data/aoi_bounds.geojson";
  if (on && files[id] && (!HEAVY_LAYERS.has(id) || state.heavyReady)) {
    const sourceId = files[id].includes("activity") ? "activity" : (files[id].includes("destinations") ? "dest" : files[id].includes("aoi_bounds") ? "aoi_bounds" : files[id].includes("aoi.geojson") ? "aoi" : id);
    loadStatic(sourceId, files[id]).then(() => { if (id === "population") paintSchedule(); }).catch(() => {});
  }
  if (on && id === "schedule" && state.heavyReady) loadStatic("population", "data/tracts.geojson").then(() => paintSchedule()).catch(() => {});
  renderLegend();
}

function applyVisibility() {
  for (const [id] of TOGGLES) {
    const input = document.querySelector(`input[data-layer="${id}"]`);
    if (input) setLayer(id, input.checked);
  }
}

/* Fade context layers to 20% and narrow traffic to freeways on Overview. Also decides whether the time slider applies. */
function applyEmphasis() {
  if (!state.dim) state.dim = new Set();
  const k = (id) => (state.dim.has(id) ? 0.2 : 1);
  const paint = (id, prop, value) => { if (map.getLayer(id)) { try { map.setPaintProperty(id, prop, value); } catch (err) { /* layer not ready */ } } };
  if (state.timeCurves) paint("draw", "fill-opacity", presOpacity(presExpr(state.scheduleHour == null ? 12 : state.scheduleHour, state.dayType || "weekday"), k("draw")));
  if (map.getLayer("draw-heat")) paint("draw-heat", "heatmap-opacity", ["interpolate", ["linear"], ["zoom"], 7, 0.95 * k("draw"), 9.6, 0.9 * k("draw"), 10.6, 0.35 * k("draw"), 11.2, 0]); // HEATDIM
  else paint("draw", "fill-opacity", drawOpacity(k("draw")));
  for (const id of AOI_IDS) { paint(id, "circle-opacity", aoiOpacity(k(id))); paint(id, "circle-stroke-opacity", aoiOpacity(k(id), 0.9)); }
  for (const c of Object.keys(DEST_CATS)) { paint(DEST_CATS[c].id, "circle-opacity", destOpacity(c, k(DEST_CATS[c].id))); paint(DEST_CATS[c].id, "circle-stroke-opacity", destOpacity(c, k(DEST_CATS[c].id))); }
  paint("districts", "circle-stroke-opacity", DIST_FADE_MAJ(0.85 * k("districts")));
  paint("districts-label", "text-opacity", DIST_FADE_MAJ(k("districts")));
  paint("districts-label-minor", "text-opacity", DIST_FADE_MIN(k("districts")));
  paint("activity", "fill-opacity", activityOpacity("public_per_acre", k("activity")));
  paint("activity-3d", "fill-extrusion-opacity", 0.92 * k("activity"));
  const cf = (a) => ["interpolate", ["linear"], ["zoom"], 10.6, a, 11.8, 0];
  paint("centers", "circle-opacity", cf(k("activity")));
  paint("centers", "circle-stroke-opacity", cf(0.9 * k("activity")));
  paint("centers-label", "text-opacity", cf(k("activity")));
  paint("office", "fill-opacity", activityOpacity("office_per_acre", 0.8 * k("office")));
  paint("industrial", "fill-opacity", activityOpacity("industrial_per_acre", 0.8 * k("industrial")));
  paint("transport", "fill-opacity", activityOpacity("transport_per_acre", k("transport")));
  paint("roads", "line-opacity", 0.85 * k("roads"));
  paint("routes", "line-opacity", k("routes"));
  paint("routes-glow", "line-opacity", 0.18 * k("routes"));
  paint("schedule", "circle-opacity", 0.75 * k("schedule"));
  { const kf = k("flows"); const c = ["coalesce", ["get", "commuters"], 0]; paint("flows", "line-opacity", ["interpolate", ["linear"], ["zoom"], 8, ["case", [">=", c, 150], 0.55 * kf, [">=", c, 80], 0.14 * kf, 0.04 * kf], 10.5, ["case", [">=", c, 80], 0.6 * kf, 0.25 * kf], 12.5, 0.65 * kf]); } // FLOWK
  paint("venues", "circle-opacity", k("venues"));
  paint("venues", "circle-stroke-opacity", k("venues"));
  if (map.getLayer("roads")) map.setFilter("roads", state.mode === "all" ? ["==", ["get", "h"], "p"] : null);
  const timed = TIME_MODES.has(state.mode) || (layerOn("schedule") && !state.dim.has("schedule"));
  document.body.classList.toggle("has-time", timed);
  if (!timed) document.body.classList.remove("m-time-open");
  renderLegend();
}

function applyMode(mode, shouldFly = true) {
  state.mode = mode;
  try { if (map.getSource("evsched")) renderEvents(); } catch (err) {} // EVMODE
  document.querySelectorAll("#modes button").forEach((button) => button.classList.toggle("on", button.dataset.mode === mode));
  const allow = new Set(MODES[mode]);
  state.dim = new Set((MODE_SPEC[mode] || {}).context || []);
  for (const [id] of TOGGLES) setLayer(id, mode === "sources" ? false : allow.has(id));
  applyEmphasis();
  const preset = { airport: "airport", transit: "midtown", movement: "metro", all: "metro", traffic: "metro", places: "metro", work: "metro", aoi: "metro" }[mode] || "downtown";
  if (shouldFly && mode !== "sources") fly(preset);
  renderLegend();
}

function fly(name) {
  if (!map.isStyleLoaded()) return;
  const preset = PRESETS[name] || PRESETS.metro;
  const pitched = state.threeD && preset.zoom >= 11;
  if (!pitched) state.threeD = false;
  map.flyTo({ center: preset.center, zoom: preset.zoom, pitch: pitched ? 45 : 0, bearing: 0, duration: 900 });
}

document.getElementById("modes").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (button) applyMode(button.dataset.mode);
});
document.getElementById("dim").addEventListener("click", () => {
  state.threeD = !state.threeD;
  syncDimension();
});
document.getElementById("zoom-in").addEventListener("click", () => map.zoomIn());
document.getElementById("zoom-out").addEventListener("click", () => map.zoomOut());
document.getElementById("compass").addEventListener("click", () => map.easeTo({ bearing: 0, pitch: state.threeD ? 45 : 0, duration: 400 }));
document.getElementById("locate").addEventListener("click", locateMe);
document.getElementById("home").addEventListener("click", () => {
  state.threeD = false;
  fly("metro");
  syncDimension();
});
document.getElementById("sources-btn").addEventListener("click", () => {
  document.getElementById("source-drawer").hidden = !document.getElementById("source-drawer").hidden;
});
document.getElementById("sources-close").addEventListener("click", () => {
  document.getElementById("source-drawer").hidden = true;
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
    if (badge) { const v = STATIC_BADGES[id] || badgeFor(layers[id]); const t = v !== "unknown" ? v : (layers[id] ? "offline" : "\u2014"); badge.textContent = t; badge.title = t === "offline" ? "Live feed not connected" : t === "\u2014" ? "No status reported for this layer" : v; }
  }
}

function paintStatus() {
  const chip = document.getElementById("status-chip");
  if (!chip) return;
  const vintages = state.vintages || {};
  const live = state.liveOffline ? "coming soon" : "on";
  chip.textContent = "Live feeds: " + live + " · Data: " + (vintages.lodes || "LODES 2024") + " · ATUS 2021–24 · NCES · IPEDS · OSM Dec 2026";
  const note = document.getElementById("vintage-note");
  if (note && vintages.acs_note) note.textContent = `${vintages.acs_note} ${vintages.roads_note || ""}`.trim();
}

function setFreshness() {
  paintStatus();
}

const loadedDocs = {};
const inflightDocs = {};
function loadStatic(id, url) {
  if (loadedDocs[id] === url || !map.getSource(id)) return Promise.resolve();
  const key = id + "|" + url;
  if (inflightDocs[key]) return inflightDocs[key];
  inflightDocs[key] = (async () => {
    const payload = await (await fetch(asset(url))).json();
    if (id === "draw") { state.drawGeoRaw = payload; if (state.confReady) { loadedDocs[id] = url; return; } }
    if (map.getSource(id)) map.getSource(id).setData(payload);
    if (id === "population") state.tracts = (payload.features || []).map((feature) => feature.properties);
    if (id === "districts") { state.districts = payload.features || []; if (state.hours) { const hh = state.scheduleHour == null ? 12 : state.scheduleHour; const D = state.hours.dist || {}; for (const f of state.districts) { const a = D[f.properties.name]; if (a) f.properties.now = a[hh]; } } }
    if (id === "nightlife") { state.nightFeats = payload.features || []; try { updateNightlife(state._nightH == null ? (state.scheduleHour == null ? 12 : state.scheduleHour) : state._nightH); } catch (err) { /* later */ } }
    if (id === "aoi") { state.aoiIndex = {}; for (const f of payload.features || []) state.aoiIndex[f.properties.id] = f.properties; }
    loadedDocs[id] = url;
  })().finally(() => { delete inflightDocs[key]; });
  return inflightDocs[key];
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
      population: bakedLayer("ok", "Baked ACS 2019–2023 5-year population on TIGER 2023 tracts.", { year: "2019–2023 5-yr", count: 1330, dropped: 0, unknown_population: 0, record_kind: "census_tract" }),
      jobs: bakedLayer("estimated", "Baked LODES 2024 jobs. Annual typical weekday, estimate.", { record_kind: "estimate", count: 1329 }),
      residents: bakedLayer("estimated", "Baked LODES 2024 resident workers. Annual typical weekday, estimate.", { record_kind: "estimate", count: 1330 }),
      flows: bakedLayer("estimated", "Largest LODES 2024 tract-to-tract commutes across all 21 metro counties, plus the top flows from each outer county. Annual typical weekday, estimate.", { record_kind: "estimate", count: 2159 }),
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

async function loadHeavy() {
  if (layerOn("population") || layerOn("schedule")) await loadStatic("population", "data/tracts.geojson");
  if (layerOn("roads")) await loadStatic("roads", "data/roads.geojson");
  if (layerOn("stations")) await loadStatic("stations", "data/stations.geojson");
  if (layerOn("jobs")) await loadStatic("jobs", "data/jobs.geojson");
  if (layerOn("residents")) await loadStatic("residents", "data/residents.geojson");
  if (layerOn("flows")) await loadStatic("flows", "data/flows.geojson");
}
function startHeavy() {
  if (state.heavyReady) return;
  state.heavyReady = true;
  loadHeavy().then(() => { paintSchedule(); renderLegend(); }).catch(() => {});
}
/* First paint: basemap plus the amber activity layer. Heavier layers fill in once the map is idle. */
function scheduleHeavy() {
  if (state.heavyScheduled) return;
  state.heavyScheduled = true;
  map.once("idle", () => setTimeout(startHeavy, 300));
  setTimeout(startHeavy, 6000);
}

async function poll() {
  let snapshot;
  try {
    if (state.noSnap === undefined) state.noSnap = /github\.io$|^localhost$|^127\./.test(location.hostname);
    if (state.noSnap) throw new Error("static");
    const response = await fetch(asset("api/snapshot"));
    if (!response.ok) { if (response.status === 404) state.noSnap = true; throw new Error(String(response.status)); }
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
    await loadStatic("mask", "data/mask.geojson");
    await loadStatic("draw", "data/draw.geojson");
    await Promise.all([loadStatic("dest", "data/destinations.geojson"), loadStatic("districts", "data/districts.geojson")]);
    if (["activity", "office", "industrial", "transport"].some((id) => layerOn(id))) await loadStatic("activity", "data/activity.geojson");
    if (AOI_IDS.some((id) => layerOn(id))) await Promise.all([loadStatic("aoi", "data/aoi.geojson"), loadStatic("aoi_bounds", "data/aoi_bounds.geojson")]);
    if (!state.stubsLoaded) {
      state.stubsLoaded = true;
      try { state.ridership = await (await fetch(asset("data/ridership.json"))).json(); } catch (err) { state.ridership = null; }
      try { state.eventsFeed = await (await fetch(asset("data/events_feed.json"))).json(); } catch (err) { state.eventsFeed = null; }
      try { renderEvents(); renderLegend(); } catch (err) {}
      if (!state.evTimer) state.evTimer = setInterval(() => { try { renderEvents(); } catch (err) {} }, 60000);
      try { state.timeCurves = await (await fetch(asset("data/time_curves.json"))).json(); } catch (err) { state.timeCurves = null; }
      applyTime();
    }
    await Promise.all([
      loadStatic("landuse", "data/landuse.geojson"),
      loadStatic("parks", "data/parks.geojson"),
      loadStatic("venues", "data/venues.geojson"),
      loadStatic("labels", "data/labels.geojson"),
      loadStatic("shields", "data/shields.geojson"),
      loadStatic("hubs", "data/hubs.geojson"),
      loadStatic("centers", "data/centers.geojson"),
    ]);
    scheduleHeavy();
    if (state.heavyReady) await loadHeavy();
    paintSchedule();
    if (!state.vintages) {
      try { state.vintages = await (await fetch(asset("data/vintages.json"))).json(); } catch (err) { state.vintages = {}; }
    }
    paintStatus();
    renderLegend();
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

  const passengers = layers.airport_passengers || {};
  const airport = layers.airport || {};
  document.getElementById("airport-line").textContent = passengers.status === "published"
    ? passengers.note
    : airport.status !== "ok"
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
    { const st = layer.stale ? "stale" : layer.status === "unknown" ? "offline" : layer.status; const dt = when && !isNaN(Date.parse(when)) ? new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(when)) + " ET" : (when === "baked" ? "built in" : ""); status.textContent = st + (dt ? " · " + dt : ""); }
    row.append(name, status);
    body.append(row);
  }
  for (const [k, v] of STATIC_SOURCES) {
    const row = document.createElement("tr");
    const a = document.createElement("td"); a.textContent = k;
    const b = document.createElement("td"); b.textContent = v;
    row.append(a, b); body.append(row);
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
  note.textContent = "Hypothesis. Each component is separate. Missing values stay blank here, never zero.";
  card.append(
    handle,
    title,
    note,
    lineFor("ACS 2019–2023 5-year population", tract.population, tract.density == null ? "" : ` · ${tract.density} per sq mi`),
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

const ROADS_META = "GDOT annual average daily traffic, 2023. Copied from the nearest count station within 350 m onto this Census TIGER 2024 primary or secondary road. Interpolated, not a count taken on this segment, and not a live speed. OpenStreetMap was not reachable.";
/* Heavy layers ship compact numbers only. The card text is rebuilt here from those numbers with the same wording. */
function hydrateProps(p) {
  if (!p || p.title) return p;
  if (p.g != null && p.aadt != null) {
    return { title: Number(p.aadt).toLocaleString("en-US") + " vehicles per day, interpolated", detail: p.name + ". No count station on this stretch. Volume carried along the same route from a matched segment up to " + p.g + " m away.", meta: "GDOT annual average daily traffic, 2023, on Census TIGER 2024 primary and secondary roads. Gap fill is an estimate. Not a count taken here, and not congestion or a live speed." };
  }
  if (p.snap_m != null && p.aadt != null) {
    return { title: Number(p.aadt).toLocaleString("en-US") + " vehicles per day, interpolated", detail: p.name + ". Nearest count station within " + p.snap_m + " m.", meta: ROADS_META };
  }
  if (p.commuters != null) return { title: "Commuter flow", detail: p.commuters + " workers. Annual typical weekday, estimate.", meta: "Census LODES 2024. Not a live trip." };
  if (p.aadt != null && p.year != null) {
    return { title: p.aadt + " vehicles per day", detail: "Count station. No motorway, trunk, or primary segment within 350 m.", meta: "GDOT annual average daily traffic, " + p.year + ". A point count, not a live speed." };
  }
  if (p.geoid == null && p.jobs != null) return { title: "Jobs", detail: p.jobs + " jobs. Annual typical weekday, estimate.", meta: "Census LODES 2024. Not a live count." };
  if (p.geoid == null && p.resident_workers != null) return { title: "Resident workers", detail: p.resident_workers + " resident workers. Annual typical weekday, estimate.", meta: "Census LODES 2024." };
  return p;
}
function openCard(properties) {
  properties = hydrateProps(properties);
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

function formatHour(hour) {
  const suffix = hour < 12 ? "AM" : "PM";
  const clockHour = hour % 12 || 12;
  return `Weekday ${clockHour}:00 ${suffix}`;
}

function paintSchedule() {
  const source = map.getSource("schedule");
  if (!source) return;
  const hour = hourIndex();
  const features = [];
  for (const tract of state.tracts || []) {
    const departures = tract.departures;
    if (!Array.isArray(departures) || tract.lat == null || tract.lon == null) continue;
    const count = departures[hour];
    if (count == null || count <= 0) continue;
    features.push(point(tract.lon, tract.lat, {
      title: `${count} scheduled stop-events`,
      detail: `${formatHour(hour)}. Published weekday GTFS.`,
      meta: "Stop-events, not boardings. Hours with no scheduled stop are omitted. A missing schedule is not drawn as zero.",
      departures: count,
    }));
  }
  source.setData({ type: "FeatureCollection", features });
}

function legendBlock(title, unit, rows, source) {
  const block = document.createElement("div");
  block.className = "legend-block";
  const heading = document.createElement("strong");
  heading.textContent = title;
  const note = document.createElement("em");
  note.textContent = unit;
  block.append(heading, note);
  for (const entry of rows) {
    const [color, label] = entry;
    const row = document.createElement("div");
    row.className = "legend-row";
    const swatch = document.createElement("i");
    swatch.className = "swatch";
    if (entry.length > 2 && entry[2]) {
      swatch.classList.add("line");
      swatch.style.borderTopColor = color;
      swatch.style.borderTopWidth = entry[2] + "px";
    } else if (color) swatch.style.background = color;
    else swatch.classList.add("hatch");
    const text = document.createElement("span");
    text.textContent = label;
    row.append(swatch, text);
    block.append(row);
  }
  const cite = document.createElement("small");
  cite.textContent = source;
  block.append(cite);
  return block;
}

function renderLegend() {
  const root = document.getElementById("legend");
  if (!root) return;
  const vintages = state.vintages || {};
  const dim = state.dim || new Set();
  root.replaceChildren();
  const lodes = vintages.lodes || "LODES WAC 2024";
  const destOn = DEST_IDS.filter((id) => layerOn(id) && !dim.has(id));
  const aoiOn = AOI_IDS.filter((id) => layerOn(id) && !dim.has(id));
  const blocks = {
    draw: () => state.timeCurves ? legendBlock((state.relMode ? "Confluence relative to this hour's peak" + (state.relManual == null && state.relNight ? " (auto at night)" : "") + ", " : "Activity confluence index, ") + timeLabel(), "Where people go at this hour: workers (LODES 2024 × ATUS curves, incl. an estimated night shift), K-12 in bell hours, college classes, shops, restaurants, nightlife, venues, parks and gyms only while open (OSM hours, else chain hours, else category-typical), hospital visitors by visiting hours, scheduled MARTA trains (schedule only, no ridership), airport travelers, bars on a late-Friday/Saturday curve and today's scheduled games at expected attendance. Places count customers only (staff are counted once, in jobs). Traffic corridors (inner counties) tint the color but are never counted as people. Color = (people + traffic signal) × overlap (up to ×3 where kinds meet), on one fixed scale for all hours; tap a hex for the plain people estimate. Gray = sources here but closed or low now. No hex = no mapped sources (blank, not zero). Residents and hotel guests excluded unless toggled. Estimate, not a live count.",
      confLegendItems(), "Estimate · hours: OSM opening_hours, else chain brand hours, else category-typical · ATUS 2021–24 · LODES 2024 · NCES · IPEDS · CMS · MARTA GTFS · ATL 2024 passengers · GDOT AADT 2023")
      : legendBlock("Daytime draw, people per acre", "Jobs + K-12 + college enrollment. Estimate.", [[DRAW_RAMP[2], "5 – 15"], [DRAW_RAMP[4], "40 – 100"]], "LODES 2024 · NCES · IPEDS"),
    dest: () => legendBlock("Where people go", "Size is the measured draw. Gray fill means size not measured (not zero). Station boardings and ticket listings are not connected yet.",
      destOn.map((id) => { const c = Object.keys(DEST_CATS).find((x) => DEST_CATS[x].id === id); return [DEST_CATS[c].color, DEST_CATS[c].label + ", " + DEST_CATS[c].size]; }), "NCES · IPEDS · CMS POS Q1 2025 · OSM 13 Dec 2026 · MARTA GTFS"),
    aoi: () => legendBlock("Activity layers (site registry)", "Size = map priority, not crowd size. Biggest sites show zoomed out; all sites by zoom 14. White ring = official or reported source. Faded, no ring = mapped in OpenStreetMap, unverified. Tap for capacity, employment, hours, source.",
      aoiOn.map((id) => { const n = Number(id.slice(4)); return [AOI_LAYERS[n].color, AOI_LAYERS[n].label]; }), "OSHA ITA 2024 · CMS · IPEDS · MARTA GTFS · venue listings · OSM 13 Dec 2026"),
    events: () => eventsLegend(),
    nightlife: () => legendBlock("Nightlife (open now)", "Small purple dots: bars, pubs, clubs, taprooms and restaurant bars that are open at the selected hour. Faint by day, a little brighter 9 PM–3 AM; they never out-draw the day layers. Tap a dot for hours and a customers-at-peak estimate. Customers already count in the confluence total; this layer only shows where.", [["#c084fc", "Open nightlife venue (hours: OSM, else category-typical estimate)"]], "OpenStreetMap + Georgia DOR alcohol licenses (Nov 2026); Atlanta Code Sec. 10-209 last call"),
    districts: () => legendBlock("Districts", "Tap a ring for its profile: daytime draw, mix, transit, peak times. Rings show up to zoom 12.", [["rgba(245,208,254,0.45)", "District ring, size = daytime draw"]], "Derived from the layers above"),
    activity: () => legendBlock("Public-facing jobs per acre",
      "Retail, arts, and food work sites. Zoomed out: only 10+ per acre, with rings for activity centers (all jobs within about 2 km). Annual typical weekday, estimate. Not current presence.",
      [["#7c3a00", "1 – 3"], ["#c2570c", "3 – 10"], ["#f08c1a", "10 – 30"], ["#fbbf24", "30 – 100"], ["#fff3c4", "100+"], ["rgba(251,191,36,0.25)", "Activity center ring (metro zoom)"]], lodes),
    office: () => legendBlock("Office jobs per acre", "Annual typical weekday, estimate.", [["#4c1d95", "1 – 5"], ["#7c3aed", "5 – 15"], ["#c4b5fd", "15+"]], lodes),
    industrial: () => legendBlock("Industrial jobs per acre", "Annual typical weekday, estimate.", [["#52525b", "1 – 5"], ["#a1a1aa", "5 – 15"], ["#e4e4e7", "15+"]], lodes),
    transport: () => legendBlock("Transport jobs per acre", "Warehousing and transport work sites. Estimate. Not a passenger count.", [["#0e7490", "1 – 5"], ["#22d3ee", "5 – 20"], ["#ecfeff", "20+"], ["rgba(103,232,249,0.4)", "Airport hub ring: published monthly passengers"]], lodes),
    population: () => legendBlock("Residents per square mile", "Five-year census, not a crowd.",
      [[POP_RAMP[0], "< 800"], [POP_RAMP[1], "800 – 2,000"], [POP_RAMP[2], "2,000 – 5,000"], [POP_RAMP[3], "5,000 – 10,000"], [POP_RAMP[4], "10,000+"]], vintages.acs || "ACS 2019–2023 5-yr"),
    roads: () => legendBlock(state.mode === "all" ? "Freeway vehicles per day" : "Vehicles per day",
      "Annual average, interpolated from count stations. Width is volume. Under 5,000 not drawn. Not congestion or speed." + (state.mode === "all" ? " Overview shows freeways only; Traffic shows arterials too." : ""),
      TRAFFIC_LEGEND, (vintages.aadt || "GDOT AADT 2023") + " on TIGER 2024 roads"),
    stations: () => legendBlock("Count stations", "Light blue dots: GDOT count stations with no matched road line. Annual count, not live.", [["#9DBEDF", "Count station"]], vintages.aadt || "GDOT AADT 2023"),
    routes: () => legendBlock("MARTA rail", "Published line shapes.", [["#CE242B", "Red"], ["#D4A723", "Gold"], ["#0075B2", "Blue"], ["#009D4B", "Green"]], "MARTA GTFS"),
    flows: () => legendBlock("Commuter flows", "Home-to-work tract pairs across 21 counties, annual typical weekday, estimate. Width is commuters. Each outer county keeps at least its top 35 flows.", [["#67e8f9", "Flow", 2]], vintages.lodes || "LODES 2024"),
    schedule: () => legendBlock("Weekday scheduled stops", "Cyan dots sized by scheduled stop-events in the hour on the slider. Published GTFS, not boardings.", [["#67e8f9", "Larger dot, more stop-events"]], vintages.gtfs || "MARTA weekday GTFS"),
    venues: () => legendBlock("Venues", "Yellow rings sized by published seating. Unknown capacity stays a small ring. Not attendance.", [["#fbbf24", "Published capacity"]], "Cited on each place"),
    radar: () => legendBlock("Weather", "Radar: RainViewer composite, latest frame (about 10 min behind). Stream gauges and road weather are not connected.", [["#38bdf8", "Precipitation (radar)"]], "RainViewer"),
  };
  const mode = MODE_SPEC[state.mode] || MODE_SPEC.all;
  const shown = Object.keys(blocks).filter((id) => (id === "dest" ? destOn.length > 0 : id === "aoi" ? aoiOn.length > 0 : layerOn(id) && !dim.has(id)) && !(id === "radar" && state.mode !== "weather"));
  if (state.mode === "weather" && !shown.includes("radar")) shown.push("radar");
  shown.sort((x, y) => (y === mode.primary) - (x === mode.primary));
  shown.forEach((id, i) => {
    const block = blocks[id]();
    if (i > 0) block.classList.add("compact");
    root.append(block);
  });
  const faded = mode.context.filter((id) => layerOn(id));
  if (faded.length) root.append(legendBlock("Faded for context", faded.map((id) => ((TOGGLES.find((t) => t[0] === id) || [])[1] || id)).join("; ") + ". Shown at 20% so this tab's layer leads.", [], ""));
  if (state.mode === "all") root.append(legendBlock("Airport", "Cyan ring at Hartsfield-Jackson from zoom 11: published monthly passengers. No individual flights.", [["rgba(103,232,249,0.4)", "Airport hub"]], "ATL monthly traffic report"));
  root.append(legendBlock("Missing", "Null is not zero. The dark mask is outside coverage.", [[null, "No data"]], "Hatch"));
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
    input.addEventListener("change", () => {
      if (state.dim) state.dim.delete(id);
      if (id === "rel_hour") state._relUser = true;
      setLayer(id, input.checked);
      applyEmphasis();
    });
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
    badge.textContent = "not connected";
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
  state.dayType = todayType();
  const daySel = document.getElementById("when-day");
  if (daySel) { daySel.value = state.dayType; daySel.addEventListener("change", () => { state.dayType = daySel.value; applyTime(); }); }
  whenRange.value = String(nowHour);
  const paintHour = () => {
    state.scheduleHour = Number(whenRange.value);
    const label = document.getElementById("when-label");
    if (label) label.textContent = formatHour(state.scheduleHour);
    redrawScheduled();
    paintSchedule();
    applyTime();
    if (state.selectedTract) openTract(state.selectedTract);
  };
  whenRange.addEventListener("input", paintHour);
  paintHour();
}

buildToggles();
renderLegend();
poll();
setInterval(poll, 12000);
document.addEventListener("keydown", (event) => {
  if (event.key === "/" && document.activeElement !== search) { event.preventDefault(); search.focus(); }
});


/* ===== ATL-INTL (isolated subsystem, v25). Reads only data/atl_intl/*.json. Demand-only, historical baseline. ===== */
(function () {
  "use strict";
  var AI = { on: false, tab: "now", range: "6h", data: null, lastOk: null, err: null, timer: null, exp: true };
  var BASE = "data/atl_intl/";
  var TERM = {"type":"FeatureCollection","attribution":"\u00a9 OpenStreetMap contributors (ODbL)","features":[{"type":"Feature","properties":{"k":"concourse_e","name":"Concourse E","osm":"way/24445175"},"geometry":{"type":"Polygon","coordinates":[[[-84.42593,33.63725],[-84.42593,33.63746],[-84.42593,33.63816],[-84.42593,33.63852],[-84.42593,33.63903],[-84.42593,33.6396],[-84.42593,33.6402],[-84.42593,33.64023],[-84.4261,33.64023],[-84.42619,33.64028],[-84.42635,33.64037],[-84.42635,33.64038],[-84.42635,33.64042],[-84.42679,33.64042],[-84.42679,33.64088],[-84.42635,33.64088],[-84.42635,33.64092],[-84.42628,33.64096],[-84.4261,33.64104],[-84.42602,33.64104],[-84.42602,33.64113],[-84.42593,33.64113],[-84.42593,33.64144],[-84.42593,33.64203],[-84.42593,33.64267],[-84.42593,33.64334],[-84.42593,33.64366],[-84.42593,33.64378],[-84.42576,33.64378],[-84.42573,33.64378],[-84.42566,33.64378],[-84.42566,33.64378],[-84.42557,33.64378],[-84.42557,33.64377],[-84.42555,33.64312],[-84.42555,33.64272],[-84.42554,33.6422],[-84.42553,33.64175],[-84.42517,33.64174],[-84.42517,33.64107],[-84.425,33.64107],[-84.425,33.64098],[-84.42484,33.64098],[-84.42484,33.64104],[-84.42479,33.64104],[-84.42475,33.64104],[-84.42475,33.64098],[-84.42433,33.64098],[-84.42433,33.6408],[-84.42431,33.6408],[-84.42363,33.6408],[-84.42363,33.64082],[-84.42359,33.64082],[-84.42354,33.64082],[-84.42354,33.6408],[-84.42322,33.64079],[-84.42322,33.64082],[-84.42319,33.64082],[-84.42309,33.64082],[-84.42309,33.64101],[-84.423,33.64101],[-84.423,33.64098],[-84.42295,33.64098],[-84.42296,33.64048],[-84.42299,33.64048],[-84.42346,33.64048],[-84.42346,33.64046],[-84.42351,33.64046],[-84.42357,33.64046],[-84.42357,33.64048],[-84.4241,33.64049],[-84.4241,33.64046],[-84.42414,33.64046],[-84.4242,33.64046],[-84.4242,33.64049],[-84.42431,33.64049],[-84.42433,33.64049],[-84.42433,33.6403],[-84.425,33.6403],[-84.425,33.6402],[-84.42517,33.6402],[-84.42517,33.63996],[-84.42517,33.6398],[-84.42517,33.63964],[-84.42531,33.63964],[-84.42554,33.63964],[-84.42555,33.63964],[-84.42556,33.6391],[-84.42556,33.63868],[-84.42556,33.63813],[-84.42556,33.63768],[-84.42557,33.63746],[-84.42557,33.63726],[-84.42557,33.63725],[-84.42575,33.63725],[-84.42593,33.63725]]]}},{"type":"Feature","properties":{"k":"concourse_f","name":"Concourse F","osm":"way/169784353"},"geometry":{"type":"Polygon","coordinates":[[[-84.42006,33.63756],[-84.42006,33.63775],[-84.42006,33.63825],[-84.42006,33.63888],[-84.42006,33.6395],[-84.42006,33.63997],[-84.42006,33.64008],[-84.42012,33.6401],[-84.42023,33.64015],[-84.42023,33.6405],[-84.42006,33.64052],[-84.42006,33.64066],[-84.42007,33.64103],[-84.42007,33.64113],[-84.42006,33.64121],[-84.41989,33.64107],[-84.4198,33.641],[-84.41976,33.64094],[-84.41973,33.64086],[-84.41971,33.64077],[-84.4197,33.6407],[-84.41965,33.64062],[-84.41957,33.64057],[-84.41945,33.64053],[-84.41945,33.64031],[-84.41945,33.64028],[-84.41945,33.64016],[-84.41874,33.64016],[-84.41874,33.64011],[-84.41874,33.64003],[-84.41898,33.64003],[-84.41898,33.63996],[-84.41899,33.63993],[-84.41902,33.63993],[-84.41902,33.63987],[-84.4191,33.63967],[-84.41915,33.63967],[-84.41914,33.63962],[-84.4192,33.63962],[-84.4192,33.63956],[-84.41927,33.63955],[-84.41927,33.63943],[-84.41927,33.63927],[-84.41939,33.63927],[-84.41939,33.63924],[-84.41939,33.63921],[-84.41952,33.63921],[-84.41952,33.63908],[-84.41951,33.63908],[-84.41952,33.63894],[-84.41955,33.63894],[-84.41955,33.63865],[-84.41967,33.63866],[-84.41967,33.63852],[-84.41965,33.63852],[-84.41965,33.63851],[-84.41965,33.63795],[-84.41965,33.63793],[-84.41967,33.63793],[-84.41967,33.63775],[-84.41967,33.63773],[-84.41967,33.63756],[-84.41975,33.63756],[-84.41975,33.63747],[-84.4198,33.63747],[-84.41983,33.63747],[-84.41992,33.63747],[-84.41992,33.63751],[-84.41992,33.63753],[-84.41995,33.63753],[-84.41995,33.63756],[-84.42006,33.63756]]]}},{"type":"Feature","properties":{"k":"intl_terminal","name":"Maynard H. Jackson Jr. International Terminal","osm":"way/328278997"},"geometry":{"type":"Polygon","coordinates":[[[-84.41729,33.64052],[-84.41734,33.64047],[-84.41734,33.64044],[-84.4173,33.6404],[-84.41754,33.6402],[-84.41754,33.64016],[-84.41754,33.64015],[-84.41757,33.64015],[-84.41757,33.64011],[-84.41779,33.64011],[-84.41801,33.64011],[-84.41801,33.64017],[-84.41874,33.64016],[-84.41945,33.64016],[-84.41945,33.64028],[-84.41945,33.64031],[-84.41945,33.64053],[-84.4193,33.64053],[-84.41904,33.64053],[-84.41899,33.64053],[-84.41892,33.64053],[-84.41872,33.64053],[-84.4187,33.64053],[-84.41819,33.64052],[-84.41817,33.64052],[-84.41816,33.64052],[-84.41768,33.64052],[-84.41765,33.64052],[-84.41729,33.64052]]]}}]};
  var PMF = { 30: .10, 45: .25, 60: .27, 75: .18, 90: .10, 105: .06, 120: .04 }, SHARE = 0.35;
  var LSK = "atlintl_manual_v1";
  var fmtT = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });
  var fmtDT = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function T(s) { return s ? fmtT.format(new Date(s)) + " ET" : "unknown"; }
  function DT(s) { return s ? fmtDT.format(new Date(s)) + " ET" : "unknown"; }
  function ageMin(s) { return s ? (Date.now() - new Date(s).getTime()) / 60000 : null; }
  function ageTxt(s) { var a = ageMin(s); if (a == null) return "age unknown"; if (a < 1) return "<1 min old"; if (a < 90) return Math.round(a) + " min old"; if (a < 2880) return (a / 60).toFixed(1) + " h old"; return (a / 1440).toFixed(1) + " days old"; }
  function rng(lo, b, hi) { return (b == null) ? "unknown" : (lo != null && hi != null ? lo + "–" + hi + " (base " + b + ")" : String(b)); }
  function hr12(h) { return (h % 12 || 12) + (h < 12 ? " AM" : " PM"); }
  function hrWin(a, b) { return hr12(a) + "–" + hr12((b + 1) % 24) + " ET"; }
  function chip(l) { l = l || "unknown"; return '<span class="ai-conf c-' + l + '">' + l.replace("_", " ").toUpperCase() + '</span>'; }
  function dayName(ds) { var p = ds.split("-"); return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]))); }
  function pickDay(fc) {
    var ds = fc.day_summary; if (!ds || !ds.length) return null;
    var nowH = parseInt(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(new Date()), 10);
    var d0 = ds[0]; if (d0.known && d0.wave_end_hour + 1 > nowH) return { d: d0, which: "today", other: ds[1] };
    return { d: ds[1] || d0, which: ds[1] ? "tomorrow" : "today", other: ds[1] ? d0 : null };
  }
  function dayCard(pk, fc) {
    var d = pk.d; if (!d.known) return '<div class="ai-day"><b>Daily volume: unknown</b> — ' + esc(d.reason || "") + '</div>';
    var c = d.confidence, h = '<div class="ai-day"><div class="ai-dayhead"><b>' + (pk.which === "today" ? "Today" : "Tomorrow") + ' · ' + esc(dayName(d.date_local)) + '</b>' + (d.holiday_window ? ' <span class="ai-tag2">holiday window</span>' : "") + '</div>';
    h += '<div class="ai-big">≈' + N(d.daily_pax_p50) + '<span> intl passengers through CBP</span> ' + chip(c.daily_volume) + '</div>';
    h += '<div class="ai-small">Typical miss ±' + Math.round(d.daily_typical_error_pct * 100) + '% (≈±' + N(d.daily_typical_error_pax) + ') · backtest-measured, ' + (d.holiday_window ? "one holiday season, thin evidence" : "103 days") + (pk.which === "today" && d.remaining_pax_p50 != null ? ' · still to arrive today ≈' + N(d.remaining_pax_p50) : "") + '</div>';
    h += '<div class="ai-win"><span>Peak window</span><b>' + hrWin(d.peak_window_pm1h[0], d.peak_window_pm1h[1]) + '</b> ' + chip(c.peak_hour) + '</div>';
    h += '<div class="ai-small">Most likely hour ' + hr12(d.peak_hour_p50) + ' (≈' + N(d.peak_pax_p50) + ' pax). Widen to ' + hrWin(d.peak_window_pm2h[0], d.peak_window_pm2h[1]) + ' to be safe: ±1 h held on ' + Math.round(d.peak_window_hit_rate.within_1h * 100) + '% of backtest days.</div>';
    h += '<div class="ai-win"><span>Busy wave</span><b>' + hrWin(d.wave_start_hour, d.wave_end_hour) + '</b> ' + chip(c.wave_timing) + '</div>';
    h += '<div class="ai-small">Wave = hours at ≥60% of the peak hour. Arrivals through passport control, not curb pickups.</div>';
    h += '<div class="ai-win"><span>Concourse split</span><b>E ' + Math.round(d.E_share * 100) + '% · F ' + Math.round((1 - d.E_share) * 100) + '%</b> ' + chip(c.concourse_split) + '</div>';
    h += '<div class="ai-small">Low confidence: flights move between E and F (backtest error 36% E, 54% F). The airport total is more reliable.</div>';
    if (pk.other && pk.other.known) h += '<div class="ai-small ai-other">' + (pk.which === "today" ? "Tomorrow" : "Today") + ' ' + esc(dayName(pk.other.date_local)) + ': ≈' + N(pk.other.daily_pax_p50) + ' · peak ' + hrWin(pk.other.peak_window_pm1h[0], pk.other.peak_window_pm1h[1]) + ' ' + chip(pk.other.confidence.daily_volume) + '</div>';
    return h + '</div>';
  }
  function holBanner(fc) {
    var hl = fc.holiday; if (!hl || !hl.active) return "";
    return '<div class="b-stale"><b>Holiday window Dec 15–Jan 10' + (hl.today_in_window ? "" : " (starts tomorrow)") + ' · confidence VERY LOW.</b> ' + (hl.multiplier ? 'Scaled ×' + hl.multiplier + ' from last season (' + esc(hl.prior_season) + '): estimate, thin evidence, re-check yearly. ' : "No multiplier available (unknown). ") + 'Details: Data tab.</div>';
  }
  function N(v) { return v == null ? "unknown" : Math.round(v).toLocaleString("en-US"); }
  function srcStatus(s) {
    if (!s) return "unknown";
    if (s.kind === "manual") return "manual";
    var a = ageMin(s.source_as_of);
    if (a == null) return s.error ? "error" : "unknown";
    if (s.kind === "historical") return a <= s.stale_after_min ? "historical" : "historical (lagging)";
    return a <= s.stale_after_min ? "live" : (a <= s.offline_after_min ? "stale" : "offline");
  }
  // ---------- manual operator-observed entries (browser-local only) ----------
  function manual() { try { var l = JSON.parse(localStorage.getItem(LSK) || "[]"); var cut = Date.now() - 6 * 3600e3; return l.filter(function (e) { return new Date(e.landing_utc).getTime() >= cut; }); } catch (e) { return []; } }
  function saveManual(l) { try { localStorage.setItem(LSK, JSON.stringify(l)); } catch (e) {} }
  function nudgeFor(binStart, minutes) {
    var s = new Date(binStart).getTime(), e = s + minutes * 60000, v = 0, any = false;
    manual().forEach(function (m) { if (!m.pax_est) return; var t = new Date(m.landing_utc).getTime(); for (var off in PMF) { var r = t + off * 60000; if (r >= s && r < e) { v += m.pax_est * PMF[off] * SHARE; any = true; } } });
    return any ? Math.round(v) : 0;
  }
  // ---------- DOM ----------
  var btn = el("button", null, "✈"); btn.type = "button"; btn.id = "atlintl-btn"; btn.title = "ATL-INTL: international terminal demand (historical baseline)"; btn.setAttribute("aria-label", "ATL international terminal panel"); btn.setAttribute("aria-pressed", "false");
  var fl = document.getElementById("float"); var lb = document.getElementById("layers-btn");
  if (fl) fl.insertBefore(btn, lb || null);
  var P = el("aside", "glass"); P.id = "atlintl"; P.hidden = true; P.setAttribute("aria-label", "ATL international terminal demand");
  P.innerHTML = '<div class="ai-head"><button type="button" class="ai-grab" aria-label="Expand or collapse"></button><div class="ai-title"><strong>ATL-INTL</strong> <span class="ai-sub">Intl Terminal pickup demand</span></div><span class="ai-pill" id="ai-pill">…</span><button type="button" class="ai-x" id="ai-min" aria-label="Collapse">–</button><button type="button" class="ai-x" id="ai-close" aria-label="Close ATL-INTL">×</button></div>' +
    '<div id="ai-banner" class="ai-banner"></div>' +
    '<nav class="ai-tabs" role="tablist"><button data-t="now" class="on">Now</button><button data-t="day">Day</button><button data-t="flights">Flights</button><button data-t="ctx">Context</button><button data-t="data">Data</button></nav>' +
    '<div id="ai-body" class="ai-body"></div>';
  document.body.appendChild(P);
  var body = P.querySelector("#ai-body"), pill = P.querySelector("#ai-pill"), banner = P.querySelector("#ai-banner");
  P.querySelector(".ai-tabs").addEventListener("click", function (ev) { var b = ev.target.closest("button"); if (!b) return; AI.tab = b.dataset.t; P.querySelectorAll(".ai-tabs button").forEach(function (x) { x.classList.toggle("on", x === b); }); setExp(true); render(); });
  P.querySelector("#ai-close").addEventListener("click", function () { toggle(false); });
  P.querySelector("#ai-min").addEventListener("click", function () { setExp(!AI.exp); });
  P.querySelector(".ai-grab").addEventListener("click", function () { setExp(!AI.exp); });
  function setExp(v) { AI.exp = v; P.classList.toggle("ai-collapsed", !v); document.body.classList.toggle("atlintl-exp", v && AI.on); P.querySelector("#ai-min").textContent = v ? "–" : "+"; }
  btn.addEventListener("click", function () { toggle(!AI.on); });
  // collapse the sheet when a map card opens on small screens, so taps/cards stay usable
  var card = document.getElementById("card");
  if (card && window.MutationObserver) new MutationObserver(function () { if (AI.on && !card.hidden && window.innerWidth <= 800) setExp(false); }).observe(card, { attributes: true, attributeFilter: ["hidden"] });
  // ---------- map overlay (own source/layers only) ----------
  function addLayers() {
    try {
      if (map.getSource("atlintl-term")) return;
      map.addSource("atlintl-term", { type: "geojson", data: TERM });
      map.addLayer({ id: "atlintl-fill", type: "fill", source: "atlintl-term", paint: { "fill-color": ["match", ["get", "k"], "intl_terminal", "#f472b6", "#a78bfa"], "fill-opacity": ["match", ["get", "k"], "intl_terminal", 0.55, 0.22] } });
      var cf = TERM.features.filter(function (x) { return x.properties.k === "intl_terminal"; })[0];
      if (cf) { var cc = cf.geometry.coordinates[0], cx = 0, cy = 0; cc.forEach(function (p) { cx += p[0]; cy += p[1]; }); map.addSource("atlintl-pt", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [cx / cc.length, cy / cc.length] } } });
        map.addLayer({ id: "atlintl-ring", type: "circle", source: "atlintl-pt", paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 7, 14, 16, 16, 26], "circle-color": "rgba(244,114,182,0.18)", "circle-stroke-color": "#f472b6", "circle-stroke-width": 3 } }); }
      map.addLayer({ id: "atlintl-line", type: "line", source: "atlintl-term", paint: { "line-color": ["match", ["get", "k"], "intl_terminal", "#f9a8d4", "#c4b5fd"], "line-width": ["match", ["get", "k"], "intl_terminal", 3, 1.5] } });
      setVis();
    } catch (e) { }
  }
  function setVis() { ["atlintl-fill", "atlintl-line", "atlintl-ring"].forEach(function (id) { if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", AI.on ? "visible" : "none"); }); if (mk) mk.getElement().style.display = AI.on ? "" : "none"; }
  var mk = null;
  function addMarker() {
    if (mk || typeof maplibregl === "undefined") return;
    var f = TERM.features.filter(function (x) { return x.properties.k === "intl_terminal"; })[0]; if (!f) return;
    var c = f.geometry.coordinates[0], x = 0, y = 0; c.forEach(function (p) { x += p[0]; y += p[1]; }); x /= c.length; y /= c.length;
    var m = el("div", "ai-mk", "Intl Terminal pickup"); m.title = "International Terminal rideshare pickup: arrivals level, doors A1–A3 (per atl.com)"; m.style.pointerEvents = "none";
    mk = new maplibregl.Marker({ element: m, anchor: "bottom", offset: [0, -22] }).setLngLat([x, y]).addTo(map);
  }
  map.on("style.load", function () { addLayers(); });
  map.on("idle", function () { if (AI.on && !map.getSource("atlintl-term")) addLayers(); });
  if (map.isStyleLoaded()) addLayers(); else map.once("load", addLayers);
  function toggle(v) {
    AI.on = v; P.hidden = !v; btn.setAttribute("aria-pressed", String(v)); btn.classList.toggle("on", v);
    document.body.classList.toggle("atlintl-open", v); setExp(v ? (window.innerWidth > 800 ? true : AI.exp) : AI.exp);
    addLayers(); addMarker(); setVis();
    if (v) { load(); if (!AI.timer) AI.timer = setInterval(load, 300000); var mob = window.innerWidth <= 800; map.flyTo({ center: [-84.4205, 33.6403], zoom: mob ? 13.6 : 14.4, duration: 800, offset: mob ? [-27, -Math.round((window.innerHeight * 0.46 - 110) / 2)] : [-115, 0] }); }
    else if (AI.timer) { clearInterval(AI.timer); AI.timer = null; }
  }
  document.addEventListener("visibilitychange", function () { if (AI.on && document.visibilityState === "visible") load(); });
  // ---------- data ----------
  function getJ(n) { return fetch(BASE + n + "?t=" + Math.floor(Date.now() / 60000), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error(n + " HTTP " + r.status); return r.json(); }); }
  function load() {
    Promise.all(["manifest.json", "intl_forecast.json", "intl_flights.json", "airport_context.json", "source_health.json"].map(getJ)).then(function (a) {
      AI.data = { man: a[0], fc: a[1], fl: a[2], ctx: a[3], sh: a[4] }; AI.lastOk = Date.now(); AI.err = null; render();
    }).catch(function (e) { AI.err = String(e && e.message || e); render(); });
  }
  // ---------- chart ----------
  function chart(cv, bins, minutes) {
    var dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 320, H = cv.clientHeight || 150;
    cv.width = W * dpr; cv.height = H * dpr; var g = cv.getContext("2d"); g.scale(dpr, dpr); g.clearRect(0, 0, W, H);
    var L = 34, R = 6, Tp = 8, B = 22, now = Date.now();
    var arrK = minutes === 60 ? 1 : 1;
    var mx = 1; bins.forEach(function (b) { var a = b.onboard_arrivals; mx = Math.max(mx, b.eligible_releases_high || 0, (a && a.base) || 0, (b.eligible_releases_base || 0) + nudgeFor(b.bin_start, minutes)); });
    var n = bins.length, bw = (W - L - R) / n; function y(v) { return Tp + (H - Tp - B) * (1 - v / mx); }
    g.font = "10px system-ui, sans-serif"; g.fillStyle = "#8b949e"; g.strokeStyle = "rgba(139,148,158,.25)"; g.lineWidth = 1;
    [0, .5, 1].forEach(function (f) { var v = Math.round(mx * f), yy = y(v); g.beginPath(); g.moveTo(L, yy); g.lineTo(W - R, yy); g.stroke(); g.fillText(String(v), 2, yy + 3); });
    bins.forEach(function (b, i) {
      var x = L + i * bw, past = new Date(b.bin_end).getTime() <= now, a = b.onboard_arrivals;
      if (a && a.base != null) { g.fillStyle = past ? "rgba(100,116,139,.18)" : "rgba(148,163,184,.38)"; g.fillRect(x + 1, y(a.base * arrK), Math.max(1, bw - 2), y(0) - y(a.base * arrK)); }
      if (b.eligible_releases_base == null) { g.fillStyle = "rgba(245,158,11,.25)"; g.fillRect(x, Tp, bw, H - Tp - B); }
    });
    g.beginPath(); var st = false;
    bins.forEach(function (b, i) { if (b.eligible_releases_high == null) return; var x = L + (i + .5) * bw; if (!st) { g.moveTo(x, y(b.eligible_releases_high)); st = true; } else g.lineTo(x, y(b.eligible_releases_high)); });
    for (var i = n - 1; i >= 0; i--) { var b = bins[i]; if (b.eligible_releases_low == null) continue; g.lineTo(L + (i + .5) * bw, y(b.eligible_releases_low)); }
    g.closePath(); g.fillStyle = "rgba(244,114,182,.22)"; if (st) g.fill();
    g.beginPath(); st = false; g.strokeStyle = "#f472b6"; g.lineWidth = 2;
    bins.forEach(function (b, i) { if (b.eligible_releases_base == null) { st = false; return; } var x = L + (i + .5) * bw, yy = y(b.eligible_releases_base); if (!st) { g.moveTo(x, yy); st = true; } else g.lineTo(x, yy); }); g.stroke();
    var anyN = false; g.beginPath(); st = false; g.strokeStyle = "#a78bfa"; g.setLineDash([4, 3]);
    bins.forEach(function (b, i) { if (b.eligible_releases_base == null) return; var nv = nudgeFor(b.bin_start, minutes); if (nv) anyN = true; var x = L + (i + .5) * bw, yy = y(b.eligible_releases_base + nv); if (!st) { g.moveTo(x, yy); st = true; } else g.lineTo(x, yy); });
    if (anyN) g.stroke(); g.setLineDash([]);
    var nx = (now - new Date(bins[0].bin_start).getTime()) / (minutes * 60000); if (nx >= 0 && nx <= n) { g.strokeStyle = "#38bdf8"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(L + nx * bw, Tp); g.lineTo(L + nx * bw, H - B); g.stroke(); }
    g.fillStyle = "#8b949e"; var every = Math.max(1, Math.round(n / 6));
    bins.forEach(function (b, i) { if (i % every) return; g.fillText(fmtT.format(new Date(b.bin_start)).replace(":00", "").replace(" ", ""), L + i * bw, H - 6); });
  }
  function legend() { return '<div class="ai-leg"><span><i style="background:rgba(148,163,184,.6)"></i>CBP-covered arrivals (historical baseline)</span><span><i style="background:#f472b6"></i>Modeled curb release, local (scenario) + range</span><span><i style="background:#a78bfa"></i>+ your board entries</span><span><i style="background:rgba(245,158,11,.5)"></i>unknown</span></div>'; }
  // ---------- render ----------
  function row(k, v, cls) { return '<div class="ai-row' + (cls ? " " + cls : "") + '"><span>' + k + '</span><b>' + v + '</b></div>'; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function render() {
    if (!AI.on) return;
    var D = AI.data;
    if (!D) { body.innerHTML = '<p class="ai-muted">' + (AI.err ? "Could not load ATL-INTL data (" + esc(AI.err) + "). Unknown." : "Loading…") + "</p>"; return; }
    var fc = D.fc, sh = D.sh.sources, ctx = D.ctx;
    var st = fc.action && fc.action.state; pill.textContent = st || "UNKNOWN"; pill.className = "ai-pill s-" + (st || "unk").toLowerCase();
    var bn = [];
    bn.push('<div class="b-hist"><b>NOT LIVE</b> · historical baseline from CBP passport-control counts (through ' + esc(fc.cbp_latest_service_date || "unknown") + ', ' + (fc.cbp_lag_days == null ? "lag unknown" : fc.cbp_lag_days + " days behind") + '). No free live flight feed. Demand only; driver supply unknown.</div>');
    if (AI.err) bn.push('<div class="b-off">Refresh failed (' + esc(AI.err) + '). Showing the last data loaded ' + ageTxt(new Date(AI.lastOk).toISOString()) + '.</div>');
    var hb = holBanner(fc); if (hb) bn.push(hb);
    var exp = new Date(fc.valid_until).getTime() < Date.now(); if (exp) bn.push('<div class="b-stale">Forecast expired: generated ' + DT(fc.generated_at_utc) + ' (' + ageTxt(fc.generated_at_utc) + '). Confidence downgraded until the next refresh.</div>');
    ["awc_metar", "faa_nas", "adsb_lol"].forEach(function (k) { var s = srcStatus(sh[k]); if (s === "stale" || s === "offline" || s === "unknown" || s === "error") bn.push('<div class="b-' + (s === "stale" ? "stale" : "off") + '">' + esc(sh[k].name) + ': ' + s + ' (as of ' + DT(sh[k].source_as_of) + ', ' + ageTxt(sh[k].source_as_of) + ')</div>'); });
    banner.innerHTML = bn.join("");
    var h = "";
    var b15 = fc.bins_15min.filter(function (b) { return new Date(b.bin_end).getTime() > Date.now(); });
    if (AI.tab === "now") {
      var nx = b15.slice(0, 6), unk = nx.some(function (b) { return b.eligible_releases_base == null; });
      function sum(k) { return unk ? null : nx.reduce(function (a, b) { return a + (b[k] || 0); }, 0); }
      var arr = nx.every(function (b) { return b.onboard_arrivals; }) ? nx.reduce(function (a, b) { return [a[0] + b.onboard_arrivals.low, a[1] + b.onboard_arrivals.base, a[2] + b.onboard_arrivals.high]; }, [0, 0, 0]) : null;
      var nud = nx.reduce(function (a, b) { return a + nudgeFor(b.bin_start, 15); }, 0);
      var pk = null; b15.forEach(function (b) { if (b.eligible_releases_base != null && (!pk || b.eligible_releases_base > pk.eligible_releases_base)) pk = b; });
      var pkd = pickDay(fc);
      h += pkd ? dayCard(pkd, fc) : '<div class="ai-day"><b>Daily volume: unknown</b> — no day summary in the data (older file).</div>';
      h += '<div class="ai-state"><b>' + esc(st || "UNKNOWN") + '</b> · ' + esc(fc.action.reason || "") + '</div>';
      var cm = fc.confidence_by_metric || {};
      h += '<h4>Next 90 min · hourly counts ' + chip(cm.hourly_counts || fc.confidence) + '</h4>';
      h += row("Inbound intl passengers through CBP", arr ? rng(arr[0], arr[1], arr[2]) : "unknown", "e");
      h += row("Local pax released at Intl curb (scenario)", rng(sum("eligible_releases_low"), sum("eligible_releases_base"), sum("eligible_releases_high")) + (nud ? " +" + nud + " from your entries" : ""), "e");
      h += row("Expected rideshare requests", "unknown (adoption, party size, Lyft share unmeasured)", "u");
      h += row("Peak release in next 6 h", pk ? T(pk.bin_start) + " (base " + pk.eligible_releases_base + "/15 min)" : "unknown", "e");
      h += row("Confidence", esc((cm.hourly_counts || fc.confidence || "unknown").replace("_", " ")) + " for hourly counts — " + esc(fc.confidence_reasons.join("; ")), "");
      h += row("Forecast generated", DT(fc.generated_at_utc) + " · input cutoff " + DT(fc.input_cutoff_utc) + " · next refresh " + T(fc.next_scheduled_refresh), "");
      h += '<div class="ai-chhead"><h4>Release forecast</h4><span class="ai-seg"><button data-r="6h" class="' + (AI.range === "6h" ? "on" : "") + '">6 h · 15 min</button><button data-r="24h" class="' + (AI.range === "24h" ? "on" : "") + '">24 h · hourly</button></span></div><canvas id="ai-chart" class="ai-chart"></canvas>' + legend();
    } else if (AI.tab === "day") {
      var dv = D.fl.daily_overview, pr = D.fl.historical_hourly_profile;
      (fc.day_summary || []).forEach(function (d, i) { h += dayCard({ d: d, which: i === 0 ? "today" : "tomorrow", other: null }, fc); });
      h += '<h4>Today (' + esc(pr.date_local) + ') — historical baseline</h4>';
      h += row("Intl flights processed by CBP (typical)", N(dv.expected_cbp_flights_p50), "e") + row("Intl passengers through CBP (typical)", N(dv.expected_cbp_pax_p50), "e") + row("Still to arrive today (typical)", N(dv.remaining_cbp_pax_p50), "e");
      h += row("Scheduled / airborne / landed / canceled", "unknown — " + esc(dv.status_counts_reason), "u");
      h += row("Airport-wide intl deplaned incl. precleared", (ctx.calibration && ctx.calibration.airport_wide_intl_deplaned_today_est != null ? "≈" + N(ctx.calibration.airport_wide_intl_deplaned_today_est) + " (estimate, ×" + ctx.calibration.factor + " from ATL " + esc(ctx.calibration.latest_month) + " report; context only)" : "unknown"), "e");
      h += '<h4>Arrivals by hour (CBP, typical) vs modeled curb release</h4><canvas id="ai-day" class="ai-chart"></canvas>' + legend();
    } else if (AI.tab === "flights") {
      h += '<div class="ai-blocked"><b>Live flight list: unavailable.</b> ' + esc(D.fl.live_flights_reason) + '</div>';
      var nowH = new Date(); var pr2 = D.fl.historical_hourly_profile; var hrs = pr2.today.concat(pr2.tomorrow).filter(Boolean);
      var hNow = parseInt(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(nowH), 10);
      var rowsH = pr2.today.filter(function (p) { return p && p.h >= hNow; }).slice(0, 8);
      h += '<h4>Typical intl arrivals by hour (CBP history, not a schedule)</h4><table class="ai-t"><tr><th>Hour ET</th><th>Flights</th><th>Pax P10–P90 (widened ×1.2 5 AM–10 PM)</th><th>E / F (low conf.)</th></tr>' + rowsH.map(function (p) { return "<tr><td>" + (p.h % 12 || 12) + (p.h < 12 ? " AM" : " PM") + "</td><td>" + (p.flights_p50 == null ? "?" : p.flights_p50) + "</td><td>" + p.pax_p10 + "–" + p.pax_p90 + "</td><td>" + p.E_p50 + " / " + p.F_p50 + "</td></tr>"; }).join("") + "</table>";
      var mm = manual();
      h += '<h4>Your flight-board entries <span class="ai-tag">operator-observed</span></h4><p class="ai-muted">Type flights you see on the ATL board or the Lyft app. Stored only in this browser; expires after 6 h. Passengers are your estimate; leave blank if unknown (then the flight is shown but not counted).</p>';
      h += '<form id="ai-form" class="ai-form"><input name="t" type="time" required aria-label="Landing time ET"><input name="org" placeholder="From (e.g. LHR)" maxlength="4"><input name="fl" placeholder="Flight" maxlength="8"><input name="pax" type="number" min="1" max="600" placeholder="Pax est."><button type="submit">Add</button></form>';
      h += '<ul class="ai-man">' + (mm.length ? mm.map(function (m, i) { return '<li>' + T(m.landing_utc) + ' · ' + esc(m.flight || "flight ?") + ' from ' + esc(m.origin || "?") + ' · ' + (m.pax_est ? m.pax_est + " pax (your est.)" : "pax unknown") + ' · release ≈' + T(new Date(new Date(m.landing_utc).getTime() + 30 * 60000).toISOString()) + '–' + T(new Date(new Date(m.landing_utc).getTime() + 120 * 60000).toISOString()) + ' <button data-del="' + i + '" aria-label="Remove">×</button></li>'; }).join("") : '<li class="ai-muted">None.</li>') + '</ul>';
    } else if (AI.tab === "ctx") {
      var w = ctx.weather, m = w && w.metar, f = ctx.faa, a = ctx.inbound_aircraft;
      h += '<h4>Weather KATL <span class="ai-tag">' + srcStatus(sh.awc_metar) + '</span></h4>';
      h += m ? row("METAR " + T(m.obs_time_utc) + " (" + ageTxt(m.obs_time_utc) + ")", esc((m.flight_category || "?") + " · vis " + m.visibility_sm + " sm · ceiling " + (m.ceiling_ft == null ? "none" : m.ceiling_ft + " ft") + " · wind " + m.wind_dir + "@" + m.wind_kt + (m.gust_kt ? "G" + m.gust_kt : "") + " kt" + (m.wx ? " · " + m.wx : "")), "m") : row("METAR", "unknown", "u");
      if (w && w.taf) h += row("TAF issued " + T(w.taf.issue_time_utc), esc(w.taf.periods.slice(0, 4).map(function (p) { return T(p.from_utc).replace(" ET", "") + (p.change ? " " + p.change : "") + ": " + (p.wx || "no wx") + ", cig " + (p.ceiling_ft == null ? "—" : p.ceiling_ft) ; }).join(" | ")), "s");
      h += '<h4>FAA NAS status <span class="ai-tag">' + srcStatus(sh.faa_nas) + '</span></h4>';
      h += f ? row("Updated " + T(f.update_time_utc) + " (" + ageTxt(f.update_time_utc) + ")", f.atl_listed ? esc(f.atl_programs.map(function (p) { return p.type + ": " + (p.reason || "") + (p.avg ? " avg " + p.avg : ""); }).join("; ")) : "ATL not listed (no program reported)", "m") : row("FAA", "unknown", "u");
      h += '<h4>Aircraft near ATL <span class="ai-tag">' + srcStatus(sh.adsb_lol) + ' · estimate</span></h4>';
      h += a ? row("Within 120 nm, as of " + T(a.as_of_utc) + " (" + ageTxt(a.as_of_utc) + ")", N(a.airborne_positions) + " airborne · " + N(a.descending_below_fl180) + " descending <FL180 · " + N(a.within_30nm_below_8000ft) + " within 30 nm <8,000 ft · " + N(a.widebody_types) + " widebody", "e") + '<p class="ai-muted">' + esc(a.note) + '</p>' : row("adsb.lol", "unknown", "u");
      h += '<h4>Other context</h4>' + row("CBP passport wait, this hour (history)", ctx.cbp_wait_context.avg_wait_min_hist == null ? "unknown" : ctx.cbp_wait_context.avg_wait_min_hist + " min avg (" + ctx.cbp_wait_context.n_days + " comparable days)", "m");
      h += row("Road access", "unknown — " + esc(ctx.road_access.reason), "u") + row("Rideshare queue", "unknown — " + esc(ctx.queue.reason), "u") + row("Domestic flights", esc(ctx.domestic_note), "");
      h += row("Calibration (estimate)", ctx.calibration.factor ? "×" + ctx.calibration.factor + " = ATL intl deplaned " + N(ctx.calibration.atl_intl_deplaned) + " ÷ CBP " + N(ctx.calibration.cbp_covered) + " (" + esc(ctx.calibration.latest_month) + "). Not applied to terminal demand: " + esc(ctx.calibration.why_not_applied) : "unknown", "e");
    } else {
      h += '<h4>Sources (as-of and age in ET)</h4><table class="ai-t"><tr><th>Source</th><th>Status</th><th>As of</th><th>Age</th></tr>' + Object.keys(sh).map(function (k) { var s = sh[k]; return "<tr><td>" + esc(s.name) + "</td><td class='st-" + srcStatus(s).split(" ")[0] + "'>" + srcStatus(s) + "</td><td>" + (s.source_as_of ? DT(s.source_as_of) : "—") + "</td><td>" + (s.source_as_of ? ageTxt(s.source_as_of) : "—") + "</td></tr>"; }).join("") + "</table>";
      h += '<h4>Blocked or unknown</h4><ul class="ai-ul">' + Object.keys(D.sh.blocked).map(function (k) { var b = D.sh.blocked[k]; return "<li><b>" + esc(k) + "</b> (" + esc(b.status) + "): " + esc(b.reason) + "</li>"; }).join("") + "</ul>";
      h += row("Missing sources", esc(fc.missing_sources.join(", ")), "u") + row("Data generated", DT(D.man.generated_at_utc) + " · valid until " + DT(D.man.valid_until), "");
      h += '<h4>Calibrations applied (v25)</h4><ul class="ai-ul">' + (fc.model.calibrations || []).map(function (c) { return "<li><b>" + esc(c.id) + "</b> (" + esc(c["class"]) + "): " + esc(c.applies_to) + (c.k ? ", k=" + c.k + " — " + esc(c.rule) : "") + (c.multiplier ? ", multiplier ×" + c.multiplier + " from " + esc(c.prior_season) : "") + ". " + esc(c.evidence || c.label || "") + "</li>"; }).join("") + "</ul>";
      h += '<p class="ai-muted">Model: ' + esc(fc.model.comparables) + '. Release timing scenarios ' + Object.keys(fc.model.timing_scenarios_min).join("/") + ' (15–150 min after arrival, hypotheses, not measured). Local × Intl-exit share scenario ' + fc.model.eligible_share_scenarios.low + '/' + fc.model.eligible_share_scenarios.base + '/' + fc.model.eligible_share_scenarios.high + ' (unmeasured). Backtest: ' + esc((fc.backtest || {}).report || "n/a") + '. Sources: CBP (public domain), NOAA AWC, FAA NAS Status, adsb.lol (ODbL), ATL traffic report, terminal outlines © OpenStreetMap contributors (ODbL).</p>';
    }
    body.innerHTML = h;
    var cv = body.querySelector("#ai-chart"); if (cv) chart(cv, AI.range === "6h" ? b15.slice(0, 24) : fc.bins_hourly.filter(function (b) { return new Date(b.bin_end).getTime() > Date.now() - 3600e3; }), AI.range === "6h" ? 15 : 60);
    var cd = body.querySelector("#ai-day"); if (cd) chart(cd, fc.bins_hourly, 60);
    body.querySelectorAll(".ai-seg button").forEach(function (b) { b.addEventListener("click", function () { AI.range = b.dataset.r; render(); }); });
    var fm = body.querySelector("#ai-form");
    if (fm) fm.addEventListener("submit", function (ev) {
      ev.preventDefault(); var t = fm.t.value; if (!t) return;
      var parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
      var guess = new Date(parts + "T" + t + ":00Z"); // find UTC instant whose ET wall time = entered time (handles DST)
      for (var k = 0; k < 3; k++) { var wall = new Date(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(guess).replace(/(\d+)\/(\d+)\/(\d+), (\d+):(\d+)/, "$3-$1-$2T$4:$5:00Z")); guess = new Date(guess.getTime() - (wall.getTime() - new Date(parts + "T" + t + ":00Z").getTime())); }
      if (guess.getTime() < Date.now() - 4 * 3600e3) guess = new Date(guess.getTime() + 86400e3);
      var l = manual(); l.push({ landing_utc: guess.toISOString(), origin: fm.org.value.toUpperCase().slice(0, 4), flight: fm.fl.value.toUpperCase().slice(0, 8), pax_est: fm.pax.value ? Math.min(600, Math.max(1, parseInt(fm.pax.value, 10))) : null, entered_utc: new Date().toISOString(), class: "operator-observed" });
      saveManual(l); render();
    });
    body.querySelectorAll("[data-del]").forEach(function (b) { b.addEventListener("click", function () { var l = manual(); l.splice(+b.dataset.del, 1); saveManual(l); render(); }); });
  }
  window.addEventListener("resize", function () { if (AI.on && (AI.tab === "now" || AI.tab === "day")) render(); });
  window.__atlintl = { toggle: toggle, state: AI };
})();


/* ===== CityPulse Predict: Movement view (v29). People about to leave, 15-min bins. Estimates only. ===== */
(function () {
  "use strict";
  var PM = { on: false, data: null, anchor: null, sel: null, off: {}, err: null, hz: 4, zc: null };
  var SRC = "data/predict/outflow.json";
  var fmtT = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });
  var fmtD = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit" });
  var HZ = [[1, "15 min"], [2, "30 min"], [4, "60 min"], [8, "2 h"]];
  var CW = { "very low": 0.25, low: 0.6, medium: 0.85, high: 1 };
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function N(x) { return x == null ? "\u2014" : Math.round(x).toLocaleString("en-US"); }
  function hzLabel() { for (var i = 0; i < HZ.length; i++) if (HZ[i][0] === PM.hz) return HZ[i][1]; return PM.hz * 15 + " min"; }
  function binTime(j) { return new Date(Date.parse(PM.data.meta.t0) + j * 900000); }
  function nowBin() { return Math.floor((Date.now() - Date.parse(PM.data.meta.t0)) / 900000); }
  function expired() { return Date.now() > Date.parse(PM.data.meta.valid_until) - 3 * 3600000; }
  function stale() { return Date.now() > Date.parse(PM.data.meta.stale_after); }
  function streams() { return PM.data.meta.streams; }
  function zname(z) { return z.name.split(":")[0]; }
  function cw(st) { var c = String((streams()[st] || {}).confidence || ""); if (c.indexOf("very low") === 0) return CW["very low"]; if (c.indexOf("low") === 0) return CW.low; if (c.indexOf("medium daily") === 0) return 0.7; if (c.indexOf("medium") === 0) return CW.medium; return CW.high; }
  function confTxt(st) { var c = String((streams()[st] || {}).confidence || ""); if (c.indexOf("very low") === 0) return "very low confidence"; if (c.indexOf("medium daily") === 0) return "low confidence per 15 min"; if (c.indexOf("low") === 0) return "low confidence"; if (c.indexOf("medium") === 0) return "medium confidence"; return "high confidence"; }
  /* sum one zone/stream over bins [a, b); unknown bins are never counted as zero */
  function sumZ(zi, st, a, b) {
    var s = (PM.data.series[zi] || {})[st]; var r = { lo: 0, b: 0, hi: 0, unk: false };
    var z = PM.data.zones[zi]; if (z.unknown_bins && st === "intl") for (var u = 0; u < z.unknown_bins.length; u++) if (z.unknown_bins[u] >= a && z.unknown_bins[u] < b) r.unk = true;
    if (!s) return r;
    for (var i = 0; i < s.length; i++) { var j = s[i][0]; if (j >= a && j < b) { r.lo += s[i][1]; r.b += s[i][2]; r.hi += s[i][3]; } }
    return r;
  }
  /* one definition everywhere: people leaving (b), rideshare potential (pr, hypothetical), confidence-weighted score (sc, ranking and size only) */
  function zoneSum(zi, a, b) {
    var t = { lo: 0, b: 0, hi: 0, unk: false, by: {}, dom: null, pr: 0, prlo: 0, prhi: 0, sc: 0 }, best = -1;
    var ps = PM.data.meta.potential_rideshare_share;
    Object.keys(streams()).forEach(function (st) {
      if (PM.off[st]) return; var r = sumZ(zi, st, a, b); if (r.unk) t.unk = true;
      if (r.b > 0 || r.hi > 0) {
        var p = ps[st] || [0, 0, 0], pr = r.b * p[1], sc = pr * cw(st);
        t.by[st] = r; t.lo += r.lo; t.b += r.b; t.hi += r.hi; t.pr += pr; t.prlo += r.lo * p[0]; t.prhi += r.hi * p[2]; t.sc += sc;
        if (sc > best) { best = sc; t.dom = st; }
      }
    });
    return t;
  }
  function dur(min) { return min < 60 ? min + " min" : Math.floor(min / 60) + " h" + (min % 60 ? " " + (min % 60) + " min" : ""); }
  /* status from the place's own curve: releasing now, or a countdown to its peak */
  function status(zi, a) {
    var cur = zoneSum(zi, a, a + 1).b, prev = zoneSum(zi, Math.max(0, a - 2), a).b, pk = 0, pj = -1;
    for (var j = a; j < a + 8; j++) { var v = zoneSum(zi, j, j + 1).b; if (v > pk) { pk = v; pj = j; } }
    var thr = Math.max(5, pk * 0.5);
    if (cur >= thr && cur >= pk * 0.8) return { c: "active", t: "Releasing now" };
    if (pj > a && pk >= 5) return { c: pj - a <= 2 ? "imminent" : "developing", t: "Peaks in " + dur((pj - a) * 15) };
    if (prev >= 5) return { c: "residual", t: "Just peaked" };
    return { c: "inactive", t: "Quiet" };
  }
  /* size classes: fixed breaks on confidence-weighted potential per hour */
  var RB = [1, 3, 8, 20, 50];
  function bucket(rate) { var k = 0; for (var i = 0; i < RB.length; i++) if (rate >= RB[i]) k = i + 1; return k; }
  /* ---------- icons: neutral round markers, color = stream ---------- */
  function icon(color, gray) {
    var S = 48, c = document.createElement("canvas"); c.width = c.height = S; var x = c.getContext("2d"), m = S / 2;
    x.fillStyle = gray ? "#6b7280" : color; x.strokeStyle = "rgba(255,255,255,0.92)"; x.lineWidth = 4; x.beginPath(); x.arc(m, m, 14, 0, Math.PI * 2); x.fill(); x.stroke();
    return x.getImageData(0, 0, S, S);
  }
  function addIcons() {
    Object.keys(streams()).forEach(function (st) {
      var col = (streams()[st] || {}).color || "#ccc";
      if (!map.hasImage("pm-" + st)) map.addImage("pm-" + st, icon(col, false), { pixelRatio: 2 });
      if (!map.hasImage("pm-" + st + "-u")) map.addImage("pm-" + st + "-u", icon(col, true), { pixelRatio: 2 });
    });
  }
  function ensureLayers() {
    if (!PM.data) return false;
    try { return ensureLayers2(); } catch (e) { map.once("idle", render); return false; }
  }
  var EMPTY = { type: "FeatureCollection", features: [] };
  function ensureLayers2() {
    addIcons();
    if (!map.getSource("pm-zones")) map.addSource("pm-zones", { type: "geojson", data: EMPTY });
    if (!map.getSource("pm-rest")) map.addSource("pm-rest", { type: "geojson", data: EMPTY, cluster: true, clusterRadius: 48, clusterMaxZoom: 11 });
    if (!map.getLayer("pm-cl")) map.addLayer({ id: "pm-cl", type: "circle", source: "pm-rest", filter: ["has", "point_count"], layout: { visibility: "none" },
      paint: { "circle-radius": ["step", ["get", "point_count"], 13, 5, 17, 15, 22], "circle-color": "#475569", "circle-opacity": 0.8, "circle-stroke-width": 1.5, "circle-stroke-color": "rgba(255,255,255,0.8)" } });
    if (!map.getLayer("pm-cl-n")) map.addLayer({ id: "pm-cl-n", type: "symbol", source: "pm-rest", filter: ["has", "point_count"], layout: { visibility: "none", "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 11, "text-allow-overlap": true }, paint: { "text-color": "#f8fafc" } });
    if (!map.getLayer("pm-rest-dot")) map.addLayer({ id: "pm-rest-dot", type: "circle", source: "pm-rest", filter: ["!", ["has", "point_count"]], layout: { visibility: "none" },
      paint: { "circle-radius": 4, "circle-color": ["get", "col"], "circle-opacity": 0.85, "circle-stroke-width": 1, "circle-stroke-color": "rgba(255,255,255,0.8)" } });
    if (!map.getLayer("pm-halo")) map.addLayer({ id: "pm-halo", type: "circle", source: "pm-zones", layout: { visibility: "none" },
      paint: { "circle-radius": ["interpolate", ["linear"], ["get", "k"], 0, 7, 1, 10, 2, 14, 3, 19, 4, 25, 5, 32], "circle-color": ["get", "col"], "circle-opacity": ["case", ["get", "u"], 0.1, 0.18], "circle-stroke-width": 1, "circle-stroke-color": ["get", "col"], "circle-stroke-opacity": 0.5 } });
    if (!map.getLayer("pm-sym")) map.addLayer({ id: "pm-sym", type: "symbol", source: "pm-zones", layout: { visibility: "none", "icon-image": ["get", "ic"], "icon-allow-overlap": true, "icon-ignore-placement": true,
      "icon-size": ["interpolate", ["linear"], ["get", "k"], 0, 0.42, 5, 0.85], "symbol-sort-key": ["-", 0, ["get", "v"]],
      "text-field": ["step", ["zoom"], ["case", [">=", ["get", "k"], 3], ["get", "lab"], ""], 10.5, ["case", [">=", ["get", "k"], 2], ["get", "lab"], ""], 12, ["get", "lab"]],
      "text-font": ["Noto Sans Regular"], "text-size": 11, "text-offset": [0, 1.5], "text-anchor": "top", "text-max-width": 9, "text-optional": true },
      paint: { "text-color": "#e5e7eb", "text-halo-color": "rgba(8,12,20,0.9)", "text-halo-width": 1.4 } });
    return true;
  }
  var LAYERS = ["pm-cl", "pm-cl-n", "pm-rest-dot", "pm-halo", "pm-sym"];
  function setVis(v) { LAYERS.forEach(function (id) { if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", v ? "visible" : "none"); }); }
  /* metro zoom: only the biggest places draw one by one, the rest collapse into numbered clusters; everything opens up from z11.5 */
  function zcap(z) { return z < 9.2 ? 12 : z < 10 ? 20 : z < 10.8 ? 40 : z < 11.5 ? 80 : 100000; }
  function pushData() {
    if (!PM.feats || !map.getSource("pm-zones")) return;
    var c = zcap(map.getZoom()); PM.zc = c;
    map.getSource("pm-zones").setData({ type: "FeatureCollection", features: PM.feats.filter(function (f) { return f.properties.rk < c; }) });
    map.getSource("pm-rest").setData({ type: "FeatureCollection", features: PM.feats.filter(function (f) { return f.properties.rk >= c; }) });
  }
  function applyZoom() { if (PM.feats && zcap(map.getZoom()) !== PM.zc) pushData(); }
  function render() {
    if (!PM.data || !ensureLayers()) return;
    var a = PM.anchor, b = a + PM.hz, feats = [], per = 4 / PM.hz;
    PM.data.zones.forEach(function (z, i) {
      var t = zoneSum(i, a, b), rate = t.sc * per;
      if (!(rate >= 0.15 || t.unk)) return;
      var gray = t.unk && rate < 0.15 || expired();
      var col = gray ? "#6b7280" : (streams()[t.dom] || {}).color || "#9ca3af";
      feats.push({ type: "Feature", geometry: { type: "Point", coordinates: [z.lon, z.lat] }, properties: { i: i, v: t.sc, k: bucket(rate), u: !!gray, col: col, ic: "pm-" + (t.dom || (z.kind === "intl" ? "intl" : "industrial")) + (gray ? "-u" : ""), lab: zname(z) + " \u2248" + N(t.pr) } });
    });
    feats.sort(function (x, y) { return y.properties.v - x.properties.v; }); feats.forEach(function (f, j) { f.properties.rk = j; });
    PM.feats = feats; pushData(); setVis(PM.on); panel();
  }
  /* ---------- panel ---------- */
  var P;
  function conf(st) { return (streams()[st] || {}).confidence || ""; }
  function ranked(a, len) {
    var out = [];
    PM.data.zones.forEach(function (z, i) { var t = zoneSum(i, a, a + len); if (t.sc >= 0.15 && t.dom) out.push({ i: i, st: t.dom, r: t }); });
    out.sort(function (x, y) { return y.r.sc - x.r.sc; });
    return out;
  }
  function pot(t) { return "\u2248" + N(t.pr); }
  function panel() {
    if (!P) build();
    P.hidden = !PM.on; if (!PM.on) return;
    var m = PM.data.meta, a = PM.anchor;
    P.querySelector(".pm-when").textContent = "Next " + hzLabel() + " from " + fmtD.format(binTime(a)) + " ET";
    P.querySelector("#pm-range").value = a;
    P.querySelector(".pm-ban").innerHTML = expired() ? "<b>Forecast expired.</b> Shown gray: no current estimate (not zero)." : (stale() ? "<b>Stale:</b> built " + esc(fmtD.format(new Date(m.generated_at))) + " ET." : "Estimates, not live counts. Built " + esc(fmtD.format(new Date(m.generated_at))) + " ET.");
    var body = P.querySelector(".pm-body");
    if (PM.sel != null) { body.innerHTML = detail(PM.sel); return; }
    var top = ranked(a, PM.hz).slice(0, 7);
    var html = '<div class="pm-h">Departure radar</div><div class="pm-hz" role="group" aria-label="Window">' + HZ.map(function (x) { return '<button type="button" data-hz="' + x[0] + '" aria-pressed="' + (PM.hz === x[0]) + '" class="' + (PM.hz === x[0] ? "on" : "") + '">' + x[1] + "</button>"; }).join("") + "</div>";
    if (!top.length) html += '<p class="pm-mute">No modeled releases in this window. Unmodeled streams (concerts, conventions, offices) are not shown.</p>';
    html += '<ol class="pm-list">' + top.map(function (x) {
      var z = PM.data.zones[x.i], s = status(x.i, a);
      return '<li data-i="' + x.i + '"><span class="pm-dot" style="background:' + streams()[x.st].color + '"></span><div><b>' + esc(zname(z)) + '</b><br><span class="pm-st st-' + s.c + '">' + s.t + '</span> <span class="pm-mute">' + esc(streams()[x.st].label.split(":")[0].toLowerCase()) + ' \u00b7 ' + N(x.r.b) + ' leaving</span></div><div class="pm-num"><b>' + pot(x.r) + '</b><br><span class="pm-conf" title="' + esc(conf(x.st)) + '">' + confTxt(x.st) + "</span></div></li>";
    }).join("") + "</ol>";
    html += '<p class="pm-mute pm-small">Ranked by rideshare potential, weighted by confidence. Potential is relative, hypothetical and uncalibrated: a movement opportunity, not a promise of rides.</p>';
    body.innerHTML = html;
  }
  function bars(zi) {
    var a = PM.anchor, mx = 1, cols = [];
    for (var j = a; j < a + 12; j++) { var segs = [], tot = 0; Object.keys(streams()).forEach(function (st) { if (PM.off[st]) return; var r = sumZ(zi, st, j, j + 1); if (r.b > 0) { segs.push([st, r.b]); tot += r.b; } }); cols.push({ j: j, segs: segs, tot: tot, unk: sumZ(zi, "intl", j, j + 1).unk }); if (tot > mx) mx = tot; }
    return '<div class="pm-bars">' + cols.map(function (c) {
      return '<div class="pm-col' + (c.j < a + PM.hz ? "" : " pm-out") + '" title="' + fmtT.format(binTime(c.j)) + ' ET: \u2248' + N(c.tot) + ' leaving">' + (c.unk ? '<i class="pm-unk"></i>' : "") + c.segs.map(function (s) { return '<i style="height:' + Math.max(2, 64 * s[1] / mx) + 'px;background:' + streams()[s[0]].color + '"></i>'; }).join("") + "</div>";
    }).join("") + '</div><div class="pm-axis"><span>' + fmtT.format(binTime(a)) + '</span><span>15-min bars, next 3 h</span><span>+3h</span></div>';
  }
  function detail(zi) {
    var z = PM.data.zones[zi], a = PM.anchor, t = zoneSum(zi, a, a + PM.hz), m = PM.data.meta, ps = m.potential_rideshare_share, s0 = status(zi, a);
    var s = '<button class="pm-back" type="button">\u2039 Back</button><div class="pm-h">' + esc(zname(z)) + '</div>';
    s += '<div class="pm-kpis"><div><span>People leaving, next ' + hzLabel() + '</span><b>' + (t.unk && t.b < 1 ? "\u2014" : rng(t)) + '</b></div><div><span>Rideshare potential (relative)</span><b>' + pot(t) + ' <span class="pm-rng">(' + N(t.prlo) + "\u2013" + N(t.prhi) + ')</span></b></div><div><span>Status</span><b>' + s0.t + '</b></div></div>';
    s += bars(zi);
    s += '<div class="pm-h2">By stream</div><table class="pm-tab">' + Object.keys(t.by).map(function (st) { var r = t.by[st], pk = peakIn(zi, st, a, a + 12); return "<tr><td><span class=pm-dot style=\"background:" + streams()[st].color + "\"></span>" + esc(streams()[st].label) + '<br><span class="pm-mute">' + (pk ? "peak " + fmtT.format(binTime(pk[0])) + " ET \u00b7 " : "") + confTxt(st) + " \u00b7 ride-need share " + (ps[st] ? Math.round(ps[st][0] * 1000) / 10 + "\u2013" + Math.round(ps[st][2] * 1000) / 10 + "%" : "\u2014") + "</span></td><td>" + rng(r) + "</td></tr>"; }).join("") + "</table>";
    if (t.unk) s += '<p class="pm-warn">Part of this window has no comparable history, so it is left out, not counted as zero.</p>';
    var c = z.cohort || {}, ck = Object.keys(c);
    if (ck.length) s += '<div class="pm-h2">Headcount behind it (not movement)</div><p class="pm-mute">' + ck.map(function (k) { return esc(k.replace(/_/g, " ")) + ": " + N(c[k]) + (/venues|seats|pax/.test(k) ? "" : " jobs (LODES 2024, annual)"); }).join(" \u00b7 ") + "</p>";
    if (z.rail) s += '<p class="pm-mute">Nearest rail: ' + esc(z.rail.station) + " (" + z.rail.km + " km). Last scheduled train \u2248 " + esc(z.rail.last.weekday || "?") + " weekdays, " + esc(z.rail.last.saturday || "?") + " Sat (MARTA GTFS schedule; arrivals, not riders).</p>";
    (z.notes || []).forEach(function (n) { s += '<p class="pm-mute pm-small">' + esc(n) + "</p>"; });
    s += '<p class="pm-mute pm-small">Rideshare potential is hypothetical and uncalibrated. It shows where movement is, not what a driver will earn.</p>';
    s += '<details class="pm-src"><summary>Sources and assumptions</summary><ul>' + Object.keys(t.by).map(function (st) { return "<li><b>" + esc(streams()[st].label) + ":</b> " + streams()[st].sources.map(esc).join("; ") + "</li>"; }).join("") + "<li>Release timing: 0\u201360 min after shift end; bar close \u221260\u2026+45 min; game end \u221230\u2026+45 min (scenarios). Low/high = attendance and timing scenarios, not statistical intervals.</li><li>Model " + esc(m.model_version) + ", forecast " + esc(m.forecast_id) + ", valid until " + esc(fmtD.format(new Date(m.valid_until))) + " ET.</li></ul></details>";
    return s;
  }
  function rng(r) { return "\u2248" + N(r.b) + " <span class=pm-rng>(" + N(r.lo) + "\u2013" + N(r.hi) + ")</span>"; }
  function peakIn(zi, st, a, b) { var s = (PM.data.series[zi] || {})[st] || [], best = null; s.forEach(function (x) { if (x[0] >= a && x[0] < b && (!best || x[2] > best[2])) best = x; }); return best; }
  function legendHtml() {
    var st = streams();
    return '<div class="pm-lg-h">Movement</div>' + Object.keys(st).map(function (k) { return '<div class="pm-lg-r"><span class="pm-dot" style="background:' + st[k].color + '"></span>' + esc(st[k].label.split(":")[0]) + "</div>"; }).join("") +
      '<div class="pm-lg-r"><span class="pm-dot" style="background:#6b7280"></span>No estimate (not zero)</div><div class="pm-lg-r"><span class="pm-lgc">9</span>Collapsed areas (zoom in)</div>' +
      '<div class="pm-lg-s"><span class="pm-sz s1"></span><span class="pm-sz s2"></span><span class="pm-sz s3"></span> Size = rideshare potential, relative</div><div class="pm-lg-n">Estimates, not live counts.</div>';
  }
  function build() {
    P = h("aside", "pm-panel glass"); P.id = "pm-panel"; P.hidden = true;
    P.innerHTML = '<div class="pm-top"><button type="button" class="pm-fold" aria-label="Collapse or expand Movement panel"><b>Movement</b> <span class="pm-sub">people about to leave</span></button><button type="button" class="pm-i" aria-label="How this works">i</button></div>' +
      '<div class="pm-tag">movement opportunity only \u00b7 estimates</div>' +
      '<div class="pm-method" hidden></div>' +
      '<div class="pm-ctl"><span class="pm-when"></span><div class="pm-row"><button type="button" class="pm-now">Now</button><input id="pm-range" type="range" min="0" step="1" aria-label="Forecast start time, 15-minute steps"></div></div>' +
      '<div class="pm-chips"></div><div class="pm-ban pm-mute pm-small"></div><div class="pm-body"></div>';
    document.body.appendChild(P);
    var L = h("aside", "pm-legend glass"); L.id = "pm-legend"; L.innerHTML = legendHtml(); document.body.appendChild(L);
    var m = PM.data.meta;
    P.querySelector(".pm-method").innerHTML = "<p>Each dot is an area or venue. Color = main reason people leave. Size and rank = rideshare potential (people leaving \u00d7 the share who would plausibly need a ride, weighted by how much the source can be trusted). The number shown is the potential itself. Gray = unknown. Numbered gray circles are smaller areas collapsed at this zoom.</p><p>Headcount, movement and potential are separate numbers. Potential is hypothetical until it is calibrated against real trips. Built from public data; nothing here is live.</p>";
    var ch = P.querySelector(".pm-chips");
    Object.keys(streams()).forEach(function (st) { var b = h("button", "pm-chip on", '<span class="pm-dot" style="background:' + streams()[st].color + '"></span>' + esc(streams()[st].label.split(":")[0])); b.type = "button"; b.dataset.st = st; ch.appendChild(b); });
    var r = P.querySelector("#pm-range"); r.max = Math.max(0, m.nbins - 12);
    r.addEventListener("input", function () { PM.anchor = +r.value; render(); });
    P.querySelector(".pm-now").addEventListener("click", function () { PM.anchor = Math.max(0, nowBin()); render(); });
    P.querySelector(".pm-i").addEventListener("click", function () { var e = P.querySelector(".pm-method"); e.hidden = !e.hidden; });
    P.querySelector(".pm-fold").addEventListener("click", function () { P.classList.toggle("pm-min"); });
    ch.addEventListener("click", function (ev) { var b = ev.target.closest(".pm-chip"); if (!b) return; PM.off[b.dataset.st] = !PM.off[b.dataset.st]; b.classList.toggle("on", !PM.off[b.dataset.st]); render(); });
    P.querySelector(".pm-body").addEventListener("click", function (ev) {
      if (ev.target.closest(".pm-back")) { PM.sel = null; panel(); return; }
      var hz = ev.target.closest("[data-hz]"); if (hz) { PM.hz = +hz.dataset.hz; render(); return; }
      var li = ev.target.closest("li[data-i]"); if (li) { select(+li.dataset.i, true); }
    });
    if (window.matchMedia("(max-width: 640px)").matches) P.classList.add("pm-min");
  }
  function hideCard() { var cd = document.getElementById("card"); if (cd) cd.hidden = true; }
  function select(i, fly) { PM.sel = i; hideCard(); if (P) P.classList.remove("pm-min"); var z = PM.data.zones[i]; if (fly) map.easeTo({ center: [z.lon, z.lat], zoom: Math.max(map.getZoom(), 10.5) }); panel(); }
  /* tap handler, called first by the main map click: in the Movement view our dots win, district rings never take the tap */
  window.__pmClick = function (event) {
    if (!PM.on || !map.getLayer("pm-sym")) return false;
    var tp = window.matchMedia && matchMedia("(pointer: coarse)").matches ? 16 : 8, bb = [[event.point.x - tp, event.point.y - tp], [event.point.x + tp, event.point.y + tp]];
    var f = map.queryRenderedFeatures(bb, { layers: ["pm-sym", "pm-halo", "pm-rest-dot"] });
    if (f.length) { select(f[0].properties.i, false); return true; }
    var c = map.queryRenderedFeatures(bb, { layers: ["pm-cl", "pm-cl-n"] });
    if (c.length) { map.easeTo({ center: c[0].geometry.coordinates, zoom: Math.min(map.getZoom() + 1.8, 12) }); return true; }
    return false;
  };
  function setOn(v) {
    if (v === PM.on) return; PM.on = v;
    if (v && !PM.data) { load(); return; }
    document.body.classList.toggle("pm-active", v);
    if (v) hideCard();
    if (P) P.hidden = !v; setVis(v); if (v) render();
  }
  function load() {
    fetch(SRC + "?t=" + Math.floor(Date.now() / 600000)).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).then(function (d) {
      if (PM.on) hideCard();
      PM.data = d; PM.anchor = Math.min(Math.max(0, nowBin()), d.meta.nbins - 12); document.body.classList.toggle("pm-active", PM.on); render();
    }).catch(function (e) { PM.err = String(e); if (!P) { P = h("aside", "pm-panel glass"); P.id = "pm-panel"; document.body.appendChild(P); } P.hidden = false; P.innerHTML = "<b>Movement</b><p class='pm-mute'>Forecast file unavailable (" + esc(PM.err) + ").</p>"; });
  }
  function sync() { setOn(typeof state !== "undefined" && state.mode === "movement"); }
  document.addEventListener("click", function (ev) { if (ev.target.closest("#modes button")) setTimeout(sync, 0); }, true);
  map.on("styledata", function () { if (PM.on && PM.data && !map.getLayer("pm-sym")) setTimeout(render, 50); });
  map.on("zoom", applyZoom);
  map.on("load", function () { setTimeout(sync, 300); var q = new URLSearchParams(location.search); if (q.get("movement") === "1") { var b = document.querySelector('#modes button[data-mode="movement"]'); if (b) b.click(); } });
  setInterval(function () { if (PM.on && PM.data && PM.sel == null && PM.anchor === Math.max(0, nowBin() - 1)) { PM.anchor = Math.max(0, nowBin()); render(); } }, 60000);
  window.__pm = PM;
})();


/* ===== v28 polish: compact chrome. Method text behind "i", short status chip, collapsed credits, imminent-only event labels, dash for unknown. ===== */
(function () {
  "use strict";
  var FULL = "";
  try {
    paintStatus = function () {
      var chip = document.getElementById("status-chip"); if (!chip) return;
      var v = state.vintages || {};
      FULL = "Live feeds: " + (state.liveOffline ? "not connected" : "on") + ". Data: " + (v.lodes || "LODES 2024") + ", ATUS 2021–24, NCES, IPEDS, OSM Dec 2026. Estimates, not live counts.";
      chip.textContent = "Estimates · not live"; chip.title = FULL;
      var note = document.getElementById("vintage-note"); if (note && v.acs_note) note.textContent = (v.acs_note + " " + (v.roads_note || "")).trim();
    };
    paintStatus();
  } catch (e) { /* keep original */ }
  /* legend: long method notes and source lines fold behind an "i" per block */
  function foldLegend(root) {
    root.querySelectorAll(".legend-block").forEach(function (b) {
      if (b.dataset.pf) return; b.dataset.pf = "1";
      var long = [];
      Array.prototype.forEach.call(b.children, function (c) { if (c.tagName !== "STRONG" && !c.classList.contains("legend-row") && (c.textContent || "").length > 70) long.push(c); });
      if (!long.length) return;
      long.forEach(function (c) { c.classList.add("pf-fold"); });
      var h = b.querySelector("strong"); if (!h) return;
      var btn = document.createElement("button"); btn.type = "button"; btn.className = "pf-i"; btn.textContent = "i"; btn.title = "How this is measured"; btn.setAttribute("aria-label", "Show method and sources");
      btn.addEventListener("click", function (ev) { ev.stopPropagation(); b.classList.toggle("pf-open"); });
      h.appendChild(btn);
    });
  }
  var lg = document.getElementById("legend");
  if (lg) { atlNote(lg); foldLegend(lg); new MutationObserver(function () { atlNote(lg); foldLegend(lg); }).observe(lg, { childList: true, subtree: true }); }
  /* legend: what the "Atlanta ≈Nk people now" label covers */
  var ATL_NOTE = "On the map, \u201cAtlanta \u2248Nk people now\u201d is modeled activity (estimate) summed over the district areas for this hour. It is not a measured count. Tap Atlanta for the breakdown.";
  function atlNote(root) {
    root.querySelectorAll(".legend-block").forEach(function (b) {
      var h = b.querySelector("strong"); if (!h || !/confluence/i.test(h.textContent) || b.querySelector(".pf-atl")) return;
      var n = document.createElement("div"); n.className = "pf-fold pf-atl"; n.textContent = ATL_NOTE; b.insertBefore(n, b.querySelector(".pf-fold") || null);
    });
  }
  /* unknown -> compact dash with tooltip, inside cards and panels only */
  var UNK = /^\s*(city )?unknown\b[\s.:,]*/i;
  function dash(root) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
    while (w.nextNode()) { var t = w.currentNode; if (UNK.test(t.nodeValue) && t.parentNode && !t.parentNode.classList.contains("pf-dash")) list.push(t); }
    list.forEach(function (t) {
      var full = t.nodeValue.trim(), s = document.createElement("span");
      s.className = "pf-dash"; s.textContent = "—"; s.title = full.length > 8 ? full : "Unknown: no free source for this yet (not zero)";
      var rest = full.replace(UNK, "");
      t.parentNode.replaceChild(s, t);
      if (rest && rest.length <= 40) s.title = full;
    });
  }
  ["card", "intel", "dashboard"].forEach(function (id) { var e = document.getElementById(id); if (e) new MutationObserver(function () { dash(e); }).observe(e, { childList: true, subtree: true, characterData: false }); });
  /* events: on non-event tabs, label only imminent/active games */
  function evFilter() {
    if (!map.getLayer("ev-label") || typeof state === "undefined" || state.mode === "events") return;
    var f = ["match", ["get", "st"], ["arrivals", "progress", "departures", "today"], true, false];
    try { var cur = JSON.stringify(map.getFilter("ev-label")); if (cur !== JSON.stringify(f)) map.setFilter("ev-label", f); if (map.getLayer("ev-glow")) map.setFilter("ev-glow", f); } catch (e) {}
  }
  map.on("idle", evFilter);
  /* credits: collapsed behind the (i) on every screen size */
  function compact() {
    var el = document.querySelector(".maplibregl-ctrl-attrib"); if (!el) return false;
    el.classList.add("maplibregl-compact"); el.classList.remove("maplibregl-compact-show"); el.removeAttribute("open"); return true;
  }
  var n = 0, tm = setInterval(function () { if (compact() || ++n > 40) clearInterval(tm); }, 300);
/* weather radar: RainViewer public tiles (free, no key), latest past frame */
  function radar() {
    fetch("https://api.rainviewer.com/public/weather-maps.json").then(function (r) { return r.json(); }).then(function (j) {
      var f = j && j.radar && j.radar.past && j.radar.past[j.radar.past.length - 1]; if (!f || !j.host) return;
      var url = j.host + f.path + "/256/{z}/{x}/{y}/2/1_1.png";
      var go = function () {
        if (!map.getSource("radar")) return false;
        var before = null, ls = map.getStyle().layers, k = ls.findIndex(function (l) { return l.id === "radar"; });
        if (k >= 0 && ls[k + 1]) before = ls[k + 1].id;
        var vis = map.getLayer("radar") ? map.getLayoutProperty("radar", "visibility") : "none";
        var op = map.getLayer("radar") ? map.getPaintProperty("radar", "raster-opacity") : 0.42;
        if (map.getLayer("radar")) map.removeLayer("radar"); map.removeSource("radar");
        map.addSource("radar", { type: "raster", tiles: [url], tileSize: 256, maxzoom: 7, attribution: "RainViewer" });
        map.addLayer({ id: "radar", type: "raster", source: "radar", layout: { visibility: vis || "visible" }, paint: { "raster-opacity": op == null ? 0.42 : op } }, before || undefined);
        return true;
      };
      if (!go()) map.once("idle", go);
    }).catch(function () {});
  }
  radar(); setInterval(radar, 10 * 60 * 1000);
  /* airport panel body is created later */
  var aiTry = 0, aiT = setInterval(function () { var e = document.getElementById("ai-body"); if (e && !e.dataset.pfo) { e.dataset.pfo = "1"; dash(e); new MutationObserver(function () { dash(e); }).observe(e, { childList: true, subtree: true }); } if (++aiTry > 60) clearInterval(aiT); }, 1000);
  /* mobile: collapsible right control rail */
  (function () {
    var fl = document.getElementById("float"); if (!fl || fl.querySelector(".pf-rail")) return;
    var b = document.createElement("button"); b.type = "button"; b.className = "pf-rail"; b.setAttribute("aria-label", "Hide map controls"); b.title = "Hide map controls";
    b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
    function set(min) { document.body.classList.toggle("pf-rail-min", min); b.setAttribute("aria-label", min ? "Show map controls" : "Hide map controls"); b.title = b.getAttribute("aria-label"); b.setAttribute("aria-expanded", String(!min)); try { sessionStorage.setItem("pf-rail", min ? "1" : "0"); } catch (e) {} }
    b.addEventListener("click", function (ev) { ev.stopPropagation(); set(!document.body.classList.contains("pf-rail-min")); });
    fl.insertBefore(b, fl.firstChild);
    var saved = null; try { saved = sessionStorage.getItem("pf-rail"); } catch (e) {}
    set(saved === "1");
    /* in Movement on a phone the rail would sit behind the bottom sheet: start it collapsed unless the user chose */
    new MutationObserver(function () { if (document.body.classList.contains("pm-active") && saved === null && window.matchMedia("(max-width: 640px)").matches && !fl.dataset.pfAuto) { fl.dataset.pfAuto = "1"; set(true); try { sessionStorage.removeItem("pf-rail"); } catch (e) {} } }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  })();
})();

/* ===== v29 polish 2: event filter, tabs, cards, labels, scroll hints ===== */
(function () {
  "use strict";
  var mobile = function () { return window.matchMedia("(max-width: 640px)").matches; };
  /* games: outside the Events tab only imminent or active ones draw (labels, glow and dots) */
  var IMM = ["match", ["get", "st"], ["arrivals", "progress", "departures", "today"], true, false], EVL = ["ev-label", "ev-glow", "ev-dot"], ORIG = {}, sf = map.setFilter.bind(map);
  function eff(id) { var o = ORIG[id]; if (state.mode === "events") return o || null; return o ? ["all", IMM, o] : IMM; }
  map.setFilter = function (id, f, o) { if (EVL.indexOf(id) >= 0) { ORIG[id] = f; return sf(id, eff(id), o); } return sf(id, f, o); };
  function evReapply() { EVL.forEach(function (id) { if (!map.getLayer(id)) return; if (!(id in ORIG)) ORIG[id] = map.getFilter(id) || null; try { sf(id, eff(id)); } catch (e) {} }); }
  map.on("idle", evReapply);
  document.addEventListener("click", function (ev) { if (ev.target.closest("#modes button")) setTimeout(evReapply, 60); }, true);
  /* tabs: active tab is obvious and always scrolled into view on a phone */
  var modes = document.getElementById("modes");
  function reveal() { var b = modes && modes.querySelector("button.on"); if (!b || modes.scrollWidth <= modes.clientWidth + 2) return; modes.scrollTo({ left: Math.max(0, b.offsetLeft - (modes.clientWidth - b.offsetWidth) / 2), behavior: "smooth" }); }
  if (modes) { new MutationObserver(function () { setTimeout(reveal, 30); }).observe(modes, { attributes: true, subtree: true, attributeFilter: ["class"] }); [600, 2000, 5000].forEach(function (t) { setTimeout(reveal, t); }); }
  /* cards: no category codes, no empty rows, Five Points and other tags tidied */
  var CODE = /^\s*\d{2} [A-Za-z][A-Za-z &/]*? \u00b7 /;
  function tidyCard(root) {
    root.querySelectorAll(".kind, p.kind").forEach(function (k) { var t = k.textContent; if (CODE.test(t)) k.textContent = t.replace(CODE, ""); });
    var h3 = root.querySelector("h3"), hid = 0;
    root.querySelectorAll(".irow").forEach(function (r) {
      if (r.hidden) { hid++; return; }
      var v = r.querySelector(".ival"); if (!v) return; var t = (v.textContent || "").trim();
      if (/^(city )?unknown\b/i.test(t) || t === "\u2014" || t === "") { r.hidden = true; hid++; }
    });
    var tail = root.querySelector(".pf-hid");
    if (hid && !tail) { var p = document.createElement("p"); p.className = "pf-hid"; p.textContent = "Fields with no free source are not shown."; var c = root.querySelector("button:last-of-type"); root.insertBefore(p, c && c.parentNode === root ? c : null); }
  }
  var card = document.getElementById("card");
  if (card) new MutationObserver(function () { if (!card.hidden) tidyCard(card); }).observe(card, { childList: true, subtree: true });
  /* map labels: draw above markers, keep clear of each other, shorter employer names until zoom 13 */
  var done = false;
  function labels() {
    if (done || !map.getLayer("aoi-label") || !map.getLayer("dest-label")) return; done = true;
    ["venue-names", "dest-label", "aoi-label", "aoi-label-minor"].forEach(function (id) { if (!map.getLayer(id)) return; try { map.setLayoutProperty(id, "text-padding", 6); map.moveLayer(id); } catch (e) {} });
    ["aoi-label", "aoi-label-minor"].forEach(function (id) { try { map.setLayoutProperty(id, "text-field", ["step", ["zoom"], ["coalesce", ["get", "ns"], ["get", "n"]], 13, ["get", "n"]]); } catch (e) {} });
  }
  map.on("idle", labels);
  /* phones: lighter polygons by default */
  if (mobile()) { var op = document.getElementById("opacity"), sv = null; try { sv = sessionStorage.getItem("pf-op"); } catch (e) {} if (op && sv === null) { setTimeout(function () { op.value = "55"; op.dispatchEvent(new Event("input", { bubbles: true })); try { sessionStorage.setItem("pf-op", "1"); } catch (e) {} }, 1500); } }
  /* scroll hint: a fade at the bottom of any panel that scrolls */
  var HINT = ["#card", "#legend", "#pm-panel", "#layers", "#source-drawer", "#intel", ".pm-body"];
  function hint(e) { var more = e.scrollHeight > e.clientHeight + 6 && e.scrollTop + e.clientHeight < e.scrollHeight - 6; e.classList.toggle("pf-more", more); }
  function bindHints() { HINT.forEach(function (s) { document.querySelectorAll(s).forEach(function (e) { if (!e.dataset.pfh) { e.dataset.pfh = "1"; e.addEventListener("scroll", function () { hint(e); }, { passive: true }); } hint(e); }); }); }
  setInterval(bindHints, 700);
})();



/* ===== CityPulse Airport: holiday outlook (v30). Estimates from last year's same-period pattern; not live. ===== */
(function () {
  "use strict";
  var HO = { on: false, data: null, view: "pick", day: null, err: null, min: false };
  var SRC = "data/airport/holiday_outlook.json";
  var VIEWS = { pick: { t: "Intl pickups", s: "International curb (F/E), after customs" }, drop: { t: "Drop-offs", s: "Trips to ATL, all terminals" }, ret: { t: "After a drop", s: "Domestic drop-offs: return empty or reposition" } };
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function N(x) { return Math.round(x).toLocaleString("en-US"); }
  function hr(x) { x = (x + 24) % 24; return (x % 12 || 12) + (x < 12 ? " AM" : " PM"); }
  function pct(p) { return (p > 0 ? "+" : "") + Math.round(p) + "%"; }
  function dname(ds, o) { var p = ds.split("-"); return new Intl.DateTimeFormat("en-US", Object.assign({ timeZone: "UTC" }, o)).format(new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]))); }
  function todayET() { var f = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }); return f.format(new Date()); }
  function sumArr(a, b) { return a.map(function (x, i) { return x + (b ? b[i] : 0); }); }
  /* one series per view: hourly base / lo / hi / normal */
  function ser(d) {
    if (HO.view === "pick") return { b: d.intl_pickup.hours, lo: d.intl_pickup.hours_lo, hi: d.intl_pickup.hours_hi, n: d.intl_pickup.hours_normal };
    var a = d.dropoff_dom, c = d.dropoff_intl;
    return { b: sumArr(a.hours, c.hours), lo: sumArr(a.hours_lo, c.hours_lo), hi: sumArr(a.hours_hi, c.hours_hi), n: sumArr(a.hours_normal, c.hours_normal) };
  }
  function tot(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function spike(d) { var s = ser(d), n = tot(s.n); return n ? 100 * (tot(s.b) / n - 1) : 0; }
  function cls(p) { return p >= 30 ? "s3" : p >= 15 ? "s2" : p >= 0 ? "s1" : "s0"; }
  function day() { var ds = HO.data.days; for (var i = 0; i < ds.length; i++) if (ds[i].date === HO.day) return ds[i]; return ds[0]; }
  var P;
  function build() {
    P = h("aside", "ho-panel glass"); P.id = "ho-panel"; P.hidden = true;
    P.innerHTML = '<div class="ho-top"><button type="button" class="ho-fold" aria-label="Collapse or expand holiday outlook"><b>ATL holiday outlook</b> <span class="ho-sub"></span></button></div>' +
      '<div class="ho-tabs" role="group" aria-label="View">' + Object.keys(VIEWS).map(function (k) { return '<button type="button" data-v="' + k + '">' + VIEWS[k].t + '</button>'; }).join("") + '</div>' +
      '<div class="ho-body"></div>';
    document.body.appendChild(P);
    P.querySelector(".ho-fold").addEventListener("click", function () { HO.min = !HO.min; P.classList.toggle("ho-min", HO.min); });
    P.addEventListener("click", function (ev) {
      var v = ev.target.closest("[data-v]"); if (v) { HO.view = v.dataset.v; render(); return; }
      var c = ev.target.closest("[data-d]"); if (c) { HO.day = c.dataset.d; render(); return; }
    });
    if (window.matchMedia("(max-width: 640px)").matches) { HO.min = true; P.classList.add("ho-min"); }
  }
  function chart(d) {
    var s = ser(d), W = 320, H = 120, L = 30, R = 6, T = 8, B = 18, cv = document.createElement("canvas"), dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = "100%"; cv.style.maxWidth = W + "px"; cv.setAttribute("role", "img");
    var g = cv.getContext("2d"); g.scale(dpr, dpr);
    var mx = Math.max.apply(null, s.hi.concat(s.n).concat([1])), bw = (W - L - R) / 24;
    function y(v) { return T + (H - T - B) * (1 - v / mx); }
    g.font = "10px system-ui,sans-serif"; g.fillStyle = "#94a3b8"; g.strokeStyle = "rgba(148,163,184,.18)"; g.lineWidth = 1;
    [0, 0.5, 1].forEach(function (f) { var yy = y(mx * f); g.beginPath(); g.moveTo(L, yy); g.lineTo(W - R, yy); g.stroke(); g.fillText(f ? N(mx * f / 1000) + "k" : "0", 2, yy + 3); });
    var pkH = 0; s.b.forEach(function (v, i) { if (v > s.b[pkH]) pkH = i; });
    for (var i = 0; i < 24; i++) {
      var x = L + i * bw, up = s.n[i] > 0 && s.b[i] >= s.n[i] * 1.15;
      g.fillStyle = up ? "#f59e0b" : (HO.view === "pick" ? "#38bdf8" : "#a78bfa");
      g.fillRect(x + 1, y(s.b[i]), bw - 2, y(0) - y(s.b[i]));
      g.strokeStyle = "rgba(226,232,240,.55)"; g.beginPath(); g.moveTo(x + bw / 2, y(s.lo[i])); g.lineTo(x + bw / 2, y(s.hi[i])); g.stroke();
    }
    g.strokeStyle = "#e5e7eb"; g.setLineDash([3, 3]); g.beginPath();
    for (var j = 0; j < 24; j++) { var xx = L + (j + 0.5) * bw; if (j) g.lineTo(xx, y(s.n[j])); else g.moveTo(xx, y(s.n[j])); }
    g.stroke(); g.setLineDash([]);
    g.fillStyle = "#94a3b8"; [0, 6, 12, 18].forEach(function (t) { g.fillText(hr(t).replace(" ", ""), L + t * bw, H - 5); });
    cv.setAttribute("aria-label", "Hourly estimate, peak " + hr(pkH));
    return cv;
  }
  function topHours(d, n) {
    var s = ser(d), a = [];
    for (var i = 0; i < 24; i++) a.push(i);
    a.sort(function (x, y) { return s.b[y] - s.b[x]; });
    return a.slice(0, n).sort(function (x, y) { return x - y; }).map(function (i) { var p = s.n[i] ? 100 * (s.b[i] / s.n[i] - 1) : 0; return '<li><b>' + hr(i) + '</b> \u2248' + N(s.b[i]) + ' <span class="ho-rng">(' + N(s.lo[i]) + '\u2013' + N(s.hi[i]) + ')</span> <span class="ho-sp ' + cls(p) + '">' + pct(p) + '</span></li>'; }).join("");
  }
  function notes(d) {
    var o = [];
    if (d.holiday) o.push('<span class="ho-tag t-hol">' + esc(d.holiday) + '</span>');
    (d.school || []).forEach(function (x) { o.push('<span class="ho-tag t-sch">' + esc(x) + '</span>'); });
    (d.events || []).forEach(function (x) { o.push('<span class="ho-tag t-ev">' + esc(x) + '</span>'); });
    if (d.weather && d.weather.length) d.weather.forEach(function (x) { o.push('<span class="ho-tag t-wx">NWS: ' + esc(x) + '</span>'); });
    else if (d.weather) o.push('<span class="ho-tag">NWS 7-day: no disruption flag</span>');
    return o.join(" ");
  }
  function render() {
    if (!P) build();
    P.hidden = !HO.on; if (!HO.on) return;
    document.body.classList.toggle("ho-active", HO.on);
    P.querySelectorAll(".ho-tabs button").forEach(function (b) { var on = b.dataset.v === HO.view; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    var body = P.querySelector(".ho-body");
    if (!HO.data) { body.innerHTML = HO.err ? '<p class="ho-mute">Outlook file did not load (' + esc(HO.err) + ').</p>' : '<p class="ho-mute">Loading\u2026</p>'; return; }
    var m = HO.data.meta, ds = HO.data.days, d = day();
    P.querySelector(".ho-sub").textContent = dname(m.window[0], { month: "short", day: "numeric" }) + " \u2013 " + dname(m.window[1], { month: "short", day: "numeric" }) + " \u00b7 estimate";
    var hd = '<p class="ho-mute ho-small">' + esc(VIEWS[HO.view].s) + '. Color = change vs a normal early-December day of the same weekday' + (HO.view === "ret" ? ' (domestic drop-off demand).' : '. Orange bars = +15% or more.') + '</p>';
    /* calendar */
    var first = ds[0].date.split("-"), pad = new Date(Date.UTC(+first[0], +first[1] - 1, +first[2])).getUTCDay();
    var cal = '<div class="ho-cal">' + ["S", "M", "T", "W", "T", "F", "S"].map(function (x) { return '<i>' + x + '</i>'; }).join("");
    for (var k = 0; k < pad; k++) cal += '<span class="ho-pad"></span>';
    ds.forEach(function (x) {
      var p = HO.view === "ret" ? (x.dropoff_dom.spike_pct || 0) : spike(x);
      cal += '<button type="button" data-d="' + x.date + '" class="ho-day ' + cls(p) + (x.date === d.date ? " sel" : "") + (x.holiday ? " hol" : "") + '" aria-label="' + dname(x.date, { weekday: "long", month: "short", day: "numeric" }) + ', ' + pct(p) + ' vs normal"><b>' + +x.date.slice(8) + '</b><small>' + pct(p) + '</small></button>';
    });
    cal += '</div><div class="ho-key"><span class="s3"></span>+30%+ <span class="s2"></span>+15\u201330% <span class="s1"></span>0\u201315% <span class="s0"></span>below normal</div>';
    var det = '<div class="ho-h">' + dname(d.date, { weekday: "long", month: "long", day: "numeric" }) + '</div><div class="ho-notes">' + notes(d) + '</div>';
    if (HO.view === "ret") {
      var r = d.return || [];
      det += r.length ? '<ul class="ho-list">' + r.map(function (x) { return '<li><b>' + hr(x.hour) + '</b> ' + (x.kind === "expect empty return" ? '<span class="ho-sp s0">expect empty return</span>' : '<span class="ho-sp s3">reposition to F/E curb</span>') + '</li>'; }).join("") + '</ul>' : '<p class="ho-mute">No heavy domestic drop-off hours this day.</p>';
      det += '<p class="ho-mute ho-small">Domestic terminal: drop-off only for you. "Reposition" = the international curb (F/E) is busy in the hour after a heavy drop-off hour. "Expect empty return" = drop-offs are heavy but the F/E curb is quiet. Estimate from TSA and CBP history.</p>';
    } else {
      var s = ser(d), B = tot(s.b), Nn = tot(s.n), p = Nn ? 100 * (B / Nn - 1) : 0;
      det += '<div class="ho-kpis"><div><span>' + (HO.view === "pick" ? "Intl passengers to the curb" : "Trips toward ATL (people)") + '</span><b>\u2248' + N(B) + '</b></div><div><span>vs normal</span><b class="ho-sp ' + cls(p) + '">' + pct(p) + '</b></div></div>';
      det += '<div class="ho-chart"></div><div class="ho-leg"><span><i class="lb" style="background:' + (HO.view === "pick" ? "#38bdf8" : "#a78bfa") + '"></i>estimate</span><span><i class="lo"></i>+15% or more</span><span><i class="ln"></i>normal day</span><span><i class="lr"></i>low\u2013high</span></div>';
      det += '<div class="ho-h2">Busiest hours</div><ol class="ho-list">' + topHours(d, 4) + '</ol>';
    }
    /* ranked spike days for this view */
    var rk = ds.map(function (x) { return { d: x.date, p: HO.view === "ret" ? (x.dropoff_dom.spike_pct || 0) : spike(x) }; }).sort(function (a, b) { return b.p - a.p; }).slice(0, 5);
    var top = '<div class="ho-h2">Biggest spikes</div><ol class="ho-rank">' + rk.map(function (x) { return '<li data-d="' + x.d + '"><span>' + dname(x.d, { weekday: "short", month: "short", day: "numeric" }) + '</span><b class="ho-sp ' + cls(x.p) + '">' + pct(x.p) + '</b></li>'; }).join("") + '</ol>';
    var ctx = '<p class="ho-mute ho-small">Domestic arrivals: context only (no rideshare pickups for you there); no free hourly schedule, so they are not charted. ' +
      'Method: ' + esc(m.label) + '. Drop-offs from TSA checkpoint counts shifted 45\u201375 min earlier; pickups from CBP counts shifted 15\u201345 min later. Normal = ' + esc(m.normal_definition) + '. Sources: TSA FOIA throughput, CBP Airport Wait Times, AAA, NWS, school calendars.</p>';
    body.innerHTML = hd + cal + det + top + ctx;
    var ch = body.querySelector(".ho-chart"); if (ch) ch.appendChild(chart(d));
  }
  function load() {
    fetch(SRC + "?t=" + Math.floor(Date.now() / 600000)).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).then(function (d) {
      HO.data = d; var t = todayET(); HO.day = d.days.some(function (x) { return x.date === t; }) ? t : d.days[0].date; render();
    }).catch(function (e) { HO.err = String(e && e.message || e); render(); });
  }
  function setOn(v) { if (v === HO.on) return; HO.on = v; document.body.classList.toggle("ho-active", v); if (v && !HO.data) load(); render(); }
  function sync() { setOn(typeof state !== "undefined" && state.mode === "airport"); }
  document.addEventListener("click", function (ev) { if (ev.target.closest("#modes button")) setTimeout(sync, 0); }, true);
  function boot() { setTimeout(sync, 400); var q = new URLSearchParams(location.search); if (q.get("airport") === "1") { var b = document.querySelector('#modes button[data-mode="airport"]'); if (b && !(typeof state !== "undefined" && state.mode === "airport")) b.click(); } }
  if (map.loaded && map.loaded()) boot(); else map.on("load", boot);
  window.__ho = HO;
})();

/* ===== CityPulse: ATL Airport Queue Zone (v31). User-provided staging/queue boundary, display only; not used in any score. ===== */
(function () {
  "use strict";
  var SRC = "data/airport/queue_zone.geojson", ID = "atl-queue";
  var QZ = { data: null, popup: null, tip: null };
  function ready() { return map.getSource(ID); }
  function addLayers(fc) {
    if (ready()) return true;
    try { map.getStyle(); } catch (e) { return false; }
    map.addSource(ID, { type: "geojson", data: fc });
    map.addLayer({ id: ID + "-fill", type: "fill", source: ID, paint: {
      "fill-color": "#ffffff",
      "fill-opacity": ["interpolate", ["linear"], ["zoom"], 9, 0.03, 11.5, 0.06, 13.5, 0.10, 16, 0.12] } });
    map.addLayer({ id: ID + "-line", type: "line", source: ID, layout: { "line-join": "round", "line-cap": "round" }, paint: {
      "line-color": "#ffffff",
      "line-width": ["interpolate", ["linear"], ["zoom"], 9, 0.8, 11.5, 1.3, 13.5, 2.2, 16, 3],
      "line-opacity": ["interpolate", ["linear"], ["zoom"], 9, 0.45, 11.5, 0.75, 13.5, 0.95] } });
    return true;
  }
  function ensure() {
    if (ready()) return;
    if (QZ.data) { addLayers(QZ.data); return; }
    fetch(SRC).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (fc) {
      QZ.data = fc; if (!addLayers(fc)) map.once("idle", ensure);
    }).catch(function () { /* zone file unavailable: leave the map unchanged */ });
  }
  function hit(point) {
    if (!map.getLayer(ID + "-fill")) return false;
    var tp = window.matchMedia && matchMedia("(pointer: coarse)").matches ? 6 : 3;
    var bb = [[point.x - tp, point.y - tp], [point.x + tp, point.y + tp]];
    return map.queryRenderedFeatures(bb, { layers: [ID + "-fill"] }).length > 0;
  }
  function hideCard() { var c = document.getElementById("card"); if (c) c.hidden = true; }
  function showPopup(lngLat) {
    if (QZ.popup) QZ.popup.remove();
    QZ.popup = new maplibregl.Popup({ className: "qz-pop", closeButton: true, closeOnClick: true, offset: 10, maxWidth: "240px" })
      .setLngLat(lngLat).setHTML('<div class="qz-title">ATL Airport Queue Zone</div>').addTo(map);
  }
  /* Runs before the map's own click handlers: a tap on the zone shows only its label. */
  map.getCanvas().addEventListener("click", function (ev) {
    var rect = map.getCanvas().getBoundingClientRect();
    var pt = { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
    if (!hit(pt)) return;
    ev.stopImmediatePropagation();
    hideCard();
    showPopup(map.unproject([pt.x, pt.y]));
    setTimeout(hideCard, 0);
  }, true);
  map.on("mousemove", function (e) {
    if (!window.matchMedia || !matchMedia("(hover: hover)").matches) return;
    if (!hit(e.point)) { if (QZ.tip) { QZ.tip.remove(); QZ.tip = null; } return; }
    if (!QZ.tip) QZ.tip = new maplibregl.Popup({ className: "qz-pop qz-tip", closeButton: false, closeOnClick: false, offset: 12 }).setHTML('<div class="qz-title">ATL Airport Queue Zone</div>');
    QZ.tip.setLngLat(e.lngLat).addTo(map);
  });
  function focus() {
    if (!QZ.data) return;
    var cs = QZ.data.features[0].geometry.coordinates[0], b = new maplibregl.LngLatBounds(cs[0], cs[0]);
    cs.forEach(function (c) { b.extend(c); });
    var mob = window.innerWidth <= 640;
    map.fitBounds(b, { padding: mob ? { top: 70, bottom: 120, left: 24, right: 24 } : { top: 90, bottom: 60, left: 60, right: 60 }, duration: 900 });
  }
  function addAirportLink() {
    var P = document.getElementById("ho-panel");
    if (!P || P.querySelector(".qz-link")) return !!P;
    var b = document.createElement("button");
    b.type = "button"; b.className = "qz-link"; b.textContent = "Show ATL Airport Queue Zone";
    b.addEventListener("click", function (ev) { ev.stopPropagation(); focus(); });
    P.appendChild(b);
    return true;
  }
  function boot() {
    ensure();
    map.on("style.load", function () { setTimeout(ensure, 50); });
    addAirportLink();
    document.addEventListener("click", function (ev) { if (ev.target.closest && ev.target.closest("#modes button")) setTimeout(addAirportLink, 300); }, true);
    var q = new URLSearchParams(location.search);
    if (q.get("queue") === "1") (function waitData(n) { if (QZ.data && ready()) { setTimeout(focus, 300); return; } if (n < 120) setTimeout(function () { waitData(n + 1); }, 250); })(0);
  }
  /* Do not wait for map "load": it can stall while tiles stream. Poll until the style accepts sources. */
  (function waitStyle(n) {
    var ok = false; try { ok = map.isStyleLoaded() || !!map.getStyle(); } catch (e) { ok = false; }
    if (ok) { boot(); return; }
    if (n < 240) setTimeout(function () { waitStyle(n + 1); }, 250);
  })(0);
  QZ.focus = focus;
  window.__qz = QZ;
})();
