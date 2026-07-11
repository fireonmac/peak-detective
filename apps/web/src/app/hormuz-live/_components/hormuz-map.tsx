"use client";

import { divIcon, tileLayer } from "leaflet";
import { Maximize2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CircleMarker, MapContainer, Marker, Popup, useMap } from "react-leaflet";
import { Button } from "@/components/ui/button.tsx";
import { cn } from "@/lib/utils.ts";
import type { HormuzVesselObservation } from "../_lib/data.ts";
import { getHormuzSpeedState, knotsToKmh, type HormuzSpeedState } from "../_lib/speed.ts";

const HORMUZ_CENTER = [26.56, 56.28] as [number, number];

const HORMUZ_LABELS: Array<{
  position: [number, number];
  label: string;
  tone: "water" | "land";
}> = [
  { position: [26.58, 56.33], label: "호르무즈 해협", tone: "water" },
  { position: [26.84, 56.0], label: "이란", tone: "land" },
  { position: [26.2, 56.24], label: "오만 무산담", tone: "land" },
  { position: [26.02, 56.92], label: "오만만", tone: "water" },
  { position: [26.72, 55.58], label: "페르시아만", tone: "water" },
];

export function HormuzMap({ vessels }: { vessels: HormuzVesselObservation[] }) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <>
      <MapFrame
        className="h-[520px] min-h-[420px]"
        onExpand={() => setIsExpanded(true)}
        vessels={vessels}
      />
      {isExpanded ? (
        <ExpandedMapDialog
          onClose={() => setIsExpanded(false)}
          vessels={vessels}
        />
      ) : null}
    </>
  );
}

function ExpandedMapDialog({
  vessels,
  onClose,
}: {
  vessels: HormuzVesselObservation[];
  onClose: () => void;
}) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [onClose]);

  return (
    <div
      aria-label="호르무즈 해협 지도 확장 보기"
      aria-modal="true"
      className="fixed inset-0 z-[1200] bg-background"
      role="dialog"
    >
      <MapFrame
        className="h-dvh rounded-none"
        isExpanded
        onClose={onClose}
        vessels={vessels}
      />
    </div>
  );
}

function MapFrame({
  vessels,
  className,
  isExpanded = false,
  onExpand,
  onClose,
}: {
  vessels: HormuzVesselObservation[];
  className: string;
  isExpanded?: boolean;
  onExpand?: () => void;
  onClose?: () => void;
}) {
  return (
    <div className={cn("hormuz-map-frame relative self-start overflow-hidden rounded-lg bg-muted/30 shadow-sm", className)}>
      <div className="absolute right-3 top-3 z-[1100] flex gap-2">
        {isExpanded ? (
          <Button
            aria-label="지도 닫기"
            className="bg-card/95 shadow-sm"
            onClick={onClose}
            size="icon-lg"
            type="button"
            variant="ghost"
          >
            <X className="size-4" />
          </Button>
        ) : (
          <Button
            aria-label="지도 확장"
            className="bg-card/95 shadow-sm"
            onClick={onExpand}
            size="icon-lg"
            type="button"
            variant="ghost"
          >
            <Maximize2 className="size-4" />
          </Button>
        )}
      </div>
      <MapContainer
        attributionControl={false}
        center={HORMUZ_CENTER}
        className={cn("h-full w-full bg-muted/30", isExpanded ? "rounded-none" : "rounded-lg")}
        maxZoom={12}
        minZoom={7}
        scrollWheelZoom={false}
        zoom={9}
      >
        <HormuzTileLayer />
        <HormuzLabels />
        {vessels.map((vessel) => (
          <CircleMarker
            center={[vessel.latitude, vessel.longitude]}
            fillColor={vesselColor(getHormuzSpeedState(vessel.speedKnots))}
            fillOpacity={0.85}
            key={vessel.mmsi}
            pathOptions={{
              color: "var(--background)",
              weight: 1,
            }}
            radius={6}
          >
            <Popup>
              <div className="grid gap-1 text-xs">
                <strong>{vessel.vesselName ?? "이름 없음"}</strong>
                <span>{vessel.vesselType ?? "선종 미상"}</span>
                <span>{formatVesselSpeed(vessel.speedKnots)}</span>
              </div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
      <p className="absolute bottom-1 right-2 z-[900] rounded-sm bg-card/85 px-1.5 py-0.5 text-[10px] font-medium leading-none text-muted-foreground shadow-sm">
        ©{" "}
        <a
          className="underline-offset-2 hover:underline"
          href="https://www.openstreetmap.org/copyright"
          rel="noreferrer"
          target="_blank"
        >
          OpenStreetMap contributors
        </a>
      </p>
    </div>
  );
}

function HormuzTileLayer() {
  const map = useMap();

  useEffect(() => {
    let isDisposed = false;
    const layer = tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      opacity: 0.72,
    });

    map.whenReady(() => {
      if (!isDisposed) {
        layer.addTo(map);
      }
    });

    return () => {
      isDisposed = true;
      layer.remove();
    };
  }, [map]);

  return null;
}

function HormuzLabels() {
  const labels = useMemo(
    () =>
      HORMUZ_LABELS.map((label) => ({
        ...label,
        icon: divIcon({
          className: "",
          html: `<span style="
            display:inline-block;
            min-width:max-content;
            padding:2px 6px;
            border-radius:4px;
            background:${label.tone === "water" ? "rgba(7, 89, 133, 0.82)" : "rgba(15, 23, 42, 0.76)"};
            color:white;
            font:700 12px/1.25 system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            text-shadow:0 1px 2px rgba(0,0,0,0.55);
            box-shadow:0 1px 4px rgba(0,0,0,0.24);
            pointer-events:none;
            white-space:nowrap;
          ">${label.label}</span>`,
          iconAnchor: [48, 8],
        }),
      })),
    [],
  );

  return labels.map((label) => (
    <Marker
      icon={label.icon}
      interactive={false}
      key={label.label}
      keyboard={false}
      position={label.position}
      zIndexOffset={-500}
    />
  ));
}

function vesselColor(speedState: HormuzSpeedState): string {
  switch (speedState) {
    case "transit":
      return "var(--up)";
    case "slow":
      return "var(--down)";
    case "neutral":
      return "var(--muted-foreground)";
  }
}

function formatVesselSpeed(speedKnots: number | null): string {
  const speedKmh = knotsToKmh(speedKnots);

  if (speedKmh === null) {
    return "속도 없음";
  }

  return `속도 ${speedKmh.toFixed(1)} km/h`;
}
