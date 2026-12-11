import { MapContainer, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { CENTAR_SARAJEVA } from "@komsilook/shared";

export function SarajevoMap() {
  return (
    <MapContainer
      center={[CENTAR_SARAJEVA.lat, CENTAR_SARAJEVA.lng]}
      zoom={13}
      style={{ height: "70vh", width: "100%" }}
    >
      <TileLayer
        attribution="&copy; OpenStreetMap contributors"
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
    </MapContainer>
  );
}
