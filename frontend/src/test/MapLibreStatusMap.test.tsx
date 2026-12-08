import { render, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { DemoFixture, FeasibilityResult } from "../types";

const mapMocks = vi.hoisted(() => ({
  markerElements: [] as HTMLElement[],
  mapEvents: new Map<string, (event: { originalEvent?: Event }) => void>(),
  fitBounds: vi.fn(),
  mapCreates: vi.fn(),
  mapRemoves: vi.fn(),
  markerRemoves: vi.fn()
}));

vi.mock("../services/maplibre", () => {
  class FakeMap {
    constructor(options: { container: HTMLElement }) {
      mapMocks.mapCreates(options);
      options.container.append(document.createElement("canvas"));
    }
    on(name: string, fn: (event: { originalEvent?: Event }) => void) {
      mapMocks.mapEvents.set(name, fn);
    }
    fitBounds = mapMocks.fitBounds;

    remove() {
      mapMocks.mapRemoves();
    }
  }

  class FakeMarker {
    constructor(options: { element: HTMLElement }) {
      mapMocks.markerElements.push(options.element);
    }
    setLngLat() {
      return this;
    }

    addTo() {
      return this;
    }

    setPopup() {
      return this;
    }

    remove() {
      mapMocks.markerRemoves();
    }
  }

  class FakePopup {
    setText() {
      return this;
    }
  }

  return {
    loadMapLibre: async () => ({
      default: { Map: FakeMap, Marker: FakeMarker, Popup: FakePopup }
    })
  };
});

const fixture: DemoFixture = {
  home_location: { name: "デモ自宅", address: "東京都デモ市1-2-3", lat: 35.68, lon: 139.76 },
  destinations: [
    {
      id: "demo-supermarket",
      category: "supermarket",
      name: "みどりスーパー",
      lat: 35.681,
      lon: 139.767,
      importance_weight: 0.25
    }
  ],
  default_mobility_profile: {
    walk_minutes: 10,
    max_transfers: 1,
    max_wait_minutes: 15,
    avoid_stairs: true,
    can_use_demand_transit: false,
    prefers_voice_guidance: true
  },
  time_windows: [],
  mock_transport_results: {}
};

const results: FeasibilityResult[] = [
  {
    destination_id: "demo-supermarket",
    destination_name: "みどりスーパー",
    category: "supermarket",
    status: "ok",
    reasons_ja: ["希望条件の範囲です。"],
    warnings: []
  }
];

describe("MapLibreStatusMap lifecycle", () => {
  it("labels the pilot origin as a test starting point, not a home", async () => {
    mapMocks.markerElements.length = 0;
    const { MapLibreStatusMap } = await import("../components/MapLibreStatusMap");
    render(<MapLibreStatusMap fixture={{...fixture, data_profile: "hakusan"}} results={results} />);
    await waitFor(() => expect(mapMocks.markerElements[0]?.textContent).toBe("起"));
    expect(mapMocks.markerElements[0].title).toContain("公開テスト地点");
  });
  beforeEach(() => {
    mapMocks.mapEvents.clear();
    mapMocks.fitBounds.mockClear();
    mapMocks.mapCreates.mockClear();
    mapMocks.mapRemoves.mockClear();
    mapMocks.markerRemoves.mockClear();
    vi.stubGlobal("ResizeObserver", class ResizeObserver {});
  });

  it("frames only valid selected points and preserves manual zoom when the layout changes", async () => {
    const { MapLibreStatusMap } = await import("../components/MapLibreStatusMap");
    const invalid = { ...fixture.destinations[0], id: "invalid", lat: 91 };
    render(<MapLibreStatusMap fixture={{...fixture, destinations: [...fixture.destinations, invalid]}}
      results={[...results, {...results[0], destination_id: invalid.id}]} />);
    await waitFor(() => expect(mapMocks.mapCreates).toHaveBeenCalledTimes(1));
    expect(mapMocks.mapCreates.mock.calls[0][0]).toMatchObject({
      bounds: [[139.76, 35.68], [139.767, 35.681]]
    });
    mapMocks.mapEvents.get("resize")?.({});
    expect(mapMocks.fitBounds).toHaveBeenCalledTimes(1);
    mapMocks.mapEvents.get("movestart")?.({ originalEvent: new Event("wheel") });
    mapMocks.mapEvents.get("resize")?.({});
    expect(mapMocks.fitBounds).toHaveBeenCalledTimes(1);
  });

  it("centers coincident coordinates without zooming in on an empty extent", async () => {
    const { MapLibreStatusMap } = await import("../components/MapLibreStatusMap");
    const destination = { ...fixture.destinations[0], lat: 0, lon: 0 };
    render(<MapLibreStatusMap fixture={{...fixture, home_location: {...fixture.home_location, lat: 0, lon: 0}, destinations: [destination]}} results={results} />);
    await waitFor(() => expect(mapMocks.mapCreates).toHaveBeenCalledTimes(1));
    const options = mapMocks.mapCreates.mock.calls[0][0];
    expect(options.center).toEqual([0, 0]);
    expect(options.bounds).toBeUndefined();
  });

  it("keeps one map instance under StrictMode and removes it on unmount", async () => {
    const { MapLibreStatusMap } = await import("../components/MapLibreStatusMap");
    const { container, unmount } = render(
      <StrictMode>
        <MapLibreStatusMap fixture={fixture} results={results} />
      </StrictMode>
    );

    await waitFor(() => expect(mapMocks.mapCreates).toHaveBeenCalledTimes(1));
    expect(container.querySelectorAll("canvas")).toHaveLength(1);

    unmount();
    expect(mapMocks.mapRemoves).toHaveBeenCalledTimes(1);
  });
});
