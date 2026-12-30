import { readFileSync } from "node:fs";
import { createServer } from "node:http";

const port = Number(process.argv[2]);
const counts = {};
const maps = readFileSync(new URL("./maps.js", import.meta.url));

const walk = (seconds) => ({ travelMode: "WALK", staticDuration: `${seconds}s`, polyline: { encodedPolyline: "_p~iF~ps|U_ulLnnqC" } });
const ride = (name, seconds, from, to, stopCount) => ({
  travelMode: "TRANSIT", staticDuration: `${seconds}s`, polyline: { encodedPolyline: "_ulLnnqC_mqNvxq`@" },
  transitDetails: {
    stopDetails: { departureStop: { name: from }, arrivalStop: { name: to } },
    transitLine: { name, nameShort: name, color: "#E8590C", textColor: "#FFFFFF" }, stopCount,
  },
});
const transit = (minutes, fare, steps) => ({
  duration: `${minutes * 60}s`, distanceMeters: 4200, polyline: { encodedPolyline: "_p~iF~ps|U_ulLnnqC_mqNvxq`@" },
  ...(fare ? { travelAdvisory: { transitFare: { currencyCode: "JPY", units: String(fare) } } } : {}), legs: [{ steps }],
});

function routes(body) {
  const hour = Number((body.departureTime ?? "T03").split("T")[1].slice(0, 2)) + 9;
  if (body.travelMode === "WALK") return [{ duration: "840s", distanceMeters: 1100, polyline: { encodedPolyline: "_p~iF~ps|U_ulLnnqC" } }];
  if (body.travelMode === "DRIVE") return [{ duration: "540s", distanceMeters: 2000, polyline: { encodedPolyline: "_p~iF~ps|U_ulLnnqC" } }];
  if (hour % 24 >= 23) return [];
  return [
    transit(27, 300, [walk(300), ride("버스 6", 600, "공원 앞", "덴진", 5), ride("하코자키선", 300, "덴진", "나카스", 1), walk(120)]),
    transit(22, 260, [walk(420), ride("지하철 공항선", 480, "오호리코엔", "나카스카와바타", 3), walk(420)]),
    transit(22, 260, [walk(420), ride("지하철 공항선", 480, "오호리코엔", "나카스카와바타", 3), walk(420)]),
    transit(25, 0, [walk(420), ride("버스 13", 660, "공원 앞", "나카스", 4), walk(420)]),
    transit(40, 240, [walk(420), ride("버스 99", 1560, "공원 앞", "나카스", 14), walk(420)]),
  ];
}

createServer(async (request, response) => {
  const url = new URL(request.url, "http://localhost");
  const send = (status, body) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(body));
  };
  let raw = "";
  for await (const chunk of request) raw += chunk;
  counts[url.pathname] = (counts[url.pathname] ?? 0) + 1;

  if (url.pathname === "/health") return send(200, { ok: true });
  if (url.pathname === "/counts") return send(200, counts);
  const fx = url.pathname.match(/^\/fx\/@fawazahmed0\/currency-api@([\w-]+)\/v1\/currencies\/(\w+)\.min\.json$/);
  if (fx) {
    const rates = { jpy: 9, usd: 1400.5, vnd: 0.055 };
    const rate = rates[fx[2]];
    return rate ? send(200, { date: fx[1], [fx[2]]: { krw: rate } }) : send(404, {});
  }
  if (url.pathname === "/google/directions/v2:computeRoutes") {
    if (request.headers["x-goog-api-key"] !== "fake" || !request.headers["x-goog-fieldmask"] || request.headers["x-goog-fieldmask"].includes("*")) return send(400, {});
    return send(200, { routes: routes(JSON.parse(raw)) });
  }
  if (url.pathname === "/google/maps/api/js") {
    response.writeHead(url.searchParams.get("key") === "fake-browser" ? 200 : 403, { "content-type": "text/javascript" });
    return response.end(maps);
  }
  const mask = request.headers["x-goog-fieldmask"] ?? "";
  const allowed = request.headers["x-goog-api-key"] === "fake" && mask && !mask.includes("*");
  if (url.pathname === "/google/v1/places:searchText") {
    if (!allowed || /rating|OpeningHours/.test(mask)) return send(400, {});
    const { textQuery, includedType } = JSON.parse(raw);
    if (textQuery.includes("없는")) return send(200, {});
    const place = (id, text, types, shift) => ({
      id, displayName: { text, languageCode: "ko" }, formattedAddress: `${text} 주소`, types, location: { latitude: 33.59 + shift, longitude: 130.41 + shift },
    });
    if (includedType === "lodging") return send(200, { places: [place("fake-hotel", `${textQuery} 호텔`, ["hotel", "lodging"], 0)] });
    return send(200, { places: [
      place("fake-first", textQuery, includedType === "restaurant" ? ["ramen_restaurant"] : ["shrine", "tourist_attraction"], 0.004),
      place("fake-second", `${textQuery} 별관`, ["museum"], -0.004),
    ] });
  }
  if (url.pathname.startsWith("/google/v1/places/fake-")) {
    if (!allowed) return send(400, {});
    const open = [0, 2, 3, 4, 5, 6].map((day) => ({ open: { day, hour: 9, minute: 0 }, close: { day, hour: 23, minute: 0 } }));
    return send(200, { location: { latitude: 33.594, longitude: 130.414 }, rating: 4.3, userRatingCount: 1204, businessStatus: "OPERATIONAL", regularOpeningHours: { periods: open } });
  }
  return send(404, {});
}).listen(port, "127.0.0.1");
