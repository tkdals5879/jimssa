(() => {
  class LatLng {
    constructor(lat, lng) { this.a = lat; this.o = lng; }
    lat() { return this.a; }
    lng() { return this.o; }
  }
  class LatLngBounds {
    constructor() { this.list = []; }
    extend(point) { this.list.push(point); return this; }
    getCenter() { return this.list[0]; }
  }
  class Map {
    constructor(node) {
      this.node = node;
      this.base = { lat: 33.59, lng: 130.41 };
      this.overlays = new Set();
      this.handlers = new Set();
      node.dataset.maps = String((window.fakeMaps = (window.fakeMaps ?? 0) + 1));
      node.dataset.lines = "0";
      node.style.position = "relative";
      node.style.overflow = "hidden";
      node.addEventListener("click", (event) => {
        const box = node.getBoundingClientRect();
        const lat = this.base.lat - (event.clientY - box.top - box.height / 2) / 8000;
        const lng = this.base.lng + (event.clientX - box.left - box.width / 2) / 8000;
        this.handlers.forEach((run) => run({ latLng: new LatLng(lat, lng) }));
      });
    }
    setOptions(options) {
      if (options.styles) this.node.dataset.styles = String(options.styles.length);
    }
    setZoom() {}
    setCenter(point) { this.base = { lat: point.lat, lng: point.lng }; this.redraw(); }
    fitBounds(bounds) {
      const mid = (key) => (Math.min(...bounds.list.map((p) => p[key])) + Math.max(...bounds.list.map((p) => p[key]))) / 2;
      this.base = { lat: mid("lat"), lng: mid("lng") };
      this.redraw();
    }
    redraw() { this.overlays.forEach((item) => item.draw()); }
    addListener(name, run) {
      this.handlers.add(run);
      return { remove: () => this.handlers.delete(run) };
    }
  }
  class OverlayView {
    getPanes() { return { overlayMouseTarget: this.map.node }; }
    getProjection() {
      return { fromLatLngToDivPixel: (point) => ({
        x: this.map.node.clientWidth / 2 + (point.lng() - this.map.base.lng) * 8000,
        y: this.map.node.clientHeight / 2 - (point.lat() - this.map.base.lat) * 8000,
      }) };
    }
    setMap(map) {
      if (!map) { this.map.overlays.delete(this); this.onRemove(); return; }
      this.map = map;
      map.overlays.add(this);
      this.onAdd();
      this.draw();
    }
  }
  class Polyline {
    constructor(options) { this.map = options.map; this.add(1); }
    add(step) { this.map.node.dataset.lines = String(Number(this.map.node.dataset.lines) + step); }
    setMap() { this.add(-1); }
  }
  window.google = { maps: { LatLng, LatLngBounds, Map, OverlayView, Polyline, SymbolPath: { CIRCLE: 0 }, importLibrary: async () => ({}) } };
  window.jimssaMapReady();
})();
