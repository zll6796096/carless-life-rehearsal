import "maplibre-gl/dist/maplibre-gl.css";

import { useEffect, useRef, useState } from "react";

import { loadMapLibre } from "../services/maplibre";
import type { DemoFixture, FeasibilityResult } from "../types";

const statusColors = {
  ok: "#1f8a63",
  caution: "#b7791f",
  support_needed: "#c2410c",
  unknown: "#64748b"
};

type Point = [number, number];

function mapPoint(place: { lon: number | null; lat: number | null }): Point | null {
  const { lon, lat } = place;
  return lon !== null && lat !== null && Number.isFinite(lon) && Number.isFinite(lat)
    && Math.abs(lon) <= 180 && Math.abs(lat) <= 90 ? [lon, lat] : null;
}

export function MapLibreStatusMap({
  fixture,
  results
}: {
  fixture: DemoFixture | null;
  results: FeasibilityResult[];
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    if (!fixture || !containerRef.current) return;
    if (!("ResizeObserver" in window)) {
      setMapError("この環境では地図を読み込めません。");
      return;
    }

    setMapError(null);
    let disposed = false;
    let cleanup = () => {};

    void loadMapLibre()
      .then(({ default: maplibregl }) => {
        if (disposed || !containerRef.current) return;
        const origin = mapPoint(fixture.home_location);
        const plotted = results.flatMap(result => {
          const place = fixture.destinations.find(item => item.id === result.destination_id);
          const point = place && mapPoint(place);
          return place && point ? [{ place, point, result }] : [];
        });
        const points = plotted.map(item => item.point);
        if (origin) points.push(origin);
        if (!points.length) {
          setMapError("位置を確認できる地点がありません。");
          return;
        }
        const longitudes = points.map(([lon]) => lon);
        const latitudes = points.map(([, lat]) => lat);
        const sw: Point = [Math.min(...longitudes), Math.min(...latitudes)];
        const ne: Point = [Math.max(...longitudes), Math.max(...latitudes)];
        const bounds: [Point, Point] | undefined = sw[0] !== ne[0] || sw[1] !== ne[1] ? [sw, ne] : undefined;
        const fitBoundsOptions = { padding: 32, maxZoom: 15, duration: 0 };
        const map = new maplibregl.Map({
          container: containerRef.current,
          center: origin ?? points[0],
          zoom: 13,
          bounds,
          fitBoundsOptions,
          interactive: true,
          style: {
            version: 8,
            sources: {},
            layers: [
              {
                id: "background",
                type: "background",
                paint: { "background-color": "#edf5ef" }
              }
            ]
          }
        });
        if (bounds) {
          let userMoved = false;
          map.on("movestart", event => { if (event.originalEvent) userMoved = true; });
          map.on("resize", () => { if (!userMoved) map.fitBounds(bounds, fitBoundsOptions); });
        }

        const markers: maplibregl.Marker[] = [];
        if (origin) {
          const homeEl = document.createElement("div");
          homeEl.className = "map-marker home-marker";
          homeEl.textContent = fixture.data_profile === "hakusan" ? "起" : "家";
          homeEl.title = fixture.data_profile === "hakusan" ? "公開テスト地点（自宅ではありません）" : fixture.home_location.name;
          markers.push(new maplibregl.Marker({ element: homeEl }).setLngLat(origin).addTo(map));
        }

        for (const { place, point, result } of plotted) {
          const el = document.createElement("div");
          el.className = "map-marker";
          el.style.background = statusColors[result.status];
          el.textContent = place.name.slice(0, 1);
          markers.push(
            new maplibregl.Marker({ element: el })
              .setLngLat(point)
              .setPopup(
                new maplibregl.Popup({ offset: 18 }).setText(
                  `${place.name}: ${result.reasons_ja[0] ?? ""}`
                )
              )
              .addTo(map)
          );
        }

        const removeMap = () => {
          markers.forEach((marker) => marker.remove());
          map.remove();
        };
        if (disposed) {
          removeMap();
          return;
        }
        cleanup = removeMap;
      })
      .catch(() => {
        if (!disposed) {
          setMapError("地図の読み込みに失敗しました。");
        }
      });

    return () => {
      disposed = true;
      cleanup();
    };
  }, [fixture, results]);

  return (
    <section className="map-panel" aria-label="家族向けマップ表示">
      {mapError && <p className="map-fallback" role="status">
        {mapError} <a href="#family-report-title">地点の一覧を確認する</a>
      </p>}
      <div ref={containerRef} className="map-canvas" hidden={Boolean(mapError)} />
    </section>
  );
}
