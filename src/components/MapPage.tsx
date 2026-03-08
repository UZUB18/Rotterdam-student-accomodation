import { useEffect, useState } from "react";
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap
} from "react-leaflet";
import { divIcon, type LatLngExpression } from "leaflet";
import { ListingFiltersBar } from "./ListingFiltersBar";
import { compactAddress, formatCurrency } from "../lib/format";
import type { AccommodationListing, ListingFilters } from "../types";

const ROTTERDAM_CENTER: LatLngExpression = [51.9244, 4.4777];

function markerIcon(selected: boolean, favorite: boolean) {
  const classNames = [
    "map-pin",
    selected ? "selected" : "",
    favorite ? "favorite" : ""
  ]
    .filter(Boolean)
    .join(" ");

  return divIcon({
    className: "map-pin-wrapper",
    html: `<span class="${classNames}"></span>`,
    iconAnchor: [12, 24]
  });
}

function MapViewportSync({
  listing
}: {
  listing: AccommodationListing | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!listing || listing.latitude === null || listing.longitude === null) {
      return;
    }

    map.flyTo([listing.latitude, listing.longitude], 14, {
      duration: 0.6
    });
  }, [listing, map]);

  return null;
}

interface MapPageProps {
  listings: AccommodationListing[];
  filters: ListingFilters;
  districtOptions: string[];
  onFiltersChange: (filters: ListingFilters) => void;
  onEdit: (listing: AccommodationListing) => void;
  onOpenLink: (url: string) => void;
}

export function MapPage({
  listings,
  filters,
  districtOptions,
  onFiltersChange,
  onEdit,
  onOpenLink
}: MapPageProps) {
  const mappableListings = listings.filter(
    (listing) => listing.latitude !== null && listing.longitude !== null
  );
  const [selectedId, setSelectedId] = useState<number | null>(
    mappableListings[0]?.id ?? null
  );
  const selectedListing =
    mappableListings.find((listing) => listing.id === selectedId) ??
    mappableListings[0] ??
    null;

  useEffect(() => {
    if (!mappableListings.length) {
      setSelectedId(null);
      return;
    }

    const stillVisible = mappableListings.some(
      (listing) => listing.id === selectedId
    );
    if (!stillVisible) {
      setSelectedId(mappableListings[0].id);
    }
  }, [mappableListings, selectedId]);

  return (
    <section className="page-section">
      <div className="page-head">
        <div>
          <p className="eyebrow">Map</p>
          <h2>See where every option sits in Rotterdam</h2>
          <p className="muted">
            Pins and sidebar cards always reflect the same local filter state.
          </p>
        </div>
      </div>

      <ListingFiltersBar
        filters={filters}
        districtOptions={districtOptions}
        onChange={onFiltersChange}
      />

      <div className="map-layout">
        <aside className="map-sidebar panel">
          <div className="panel-head">
            <h3>Visible results</h3>
            <span>
              {mappableListings.length} pinned / {listings.length} total
            </span>
          </div>

          {listings.length === 0 ? (
            <div className="empty-state">
              <p>No listings match the current filters.</p>
            </div>
          ) : (
            <div className="map-list">
              {listings.map((listing) => {
                const isSelected = listing.id === selectedListing?.id;
                const hasCoordinates =
                  listing.latitude !== null && listing.longitude !== null;

                return (
                  <button
                    className={`map-list-item${isSelected ? " active" : ""}`}
                    key={listing.id}
                    type="button"
                    onClick={() =>
                      hasCoordinates ? setSelectedId(listing.id) : onEdit(listing)
                    }
                  >
                    <div>
                      <strong>{listing.title}</strong>
                      <p>
                        {compactAddress([
                          listing.addressLine,
                          listing.district,
                          listing.city
                        ])}
                      </p>
                    </div>
                    <div className="compact-meta">
                      <span>{formatCurrency(listing.monthlyRent)}</span>
                      <span>{hasCoordinates ? "Pinned" : "Missing map pin"}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        <section className="panel map-panel">
          {mappableListings.length === 0 ? (
            <div className="empty-state map-empty">
              <p>
                None of the filtered listings have coordinates yet. Open a
                listing and use the address fields to trigger geocoding.
              </p>
            </div>
          ) : (
            <MapContainer
              center={
                selectedListing &&
                selectedListing.latitude !== null &&
                selectedListing.longitude !== null
                  ? [selectedListing.latitude, selectedListing.longitude]
                  : ROTTERDAM_CENTER
              }
              zoom={12}
              className="leaflet-map"
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <MapViewportSync listing={selectedListing} />

              {mappableListings.map((listing) => (
                <Marker
                  key={listing.id}
                  position={[listing.latitude!, listing.longitude!]}
                  icon={markerIcon(
                    selectedListing?.id === listing.id,
                    listing.isFavorite
                  )}
                  eventHandlers={{
                    click: () => setSelectedId(listing.id)
                  }}
                >
                  <Popup>
                    <div className="popup-card">
                      <strong>{listing.title}</strong>
                      <p>{formatCurrency(listing.monthlyRent)}</p>
                      <p>
                        {compactAddress([
                          listing.addressLine,
                          listing.district,
                          listing.city
                        ])}
                      </p>
                      <div className="popup-actions">
                        <button type="button" onClick={() => onEdit(listing)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenLink(listing.sourceUrl)}
                          disabled={!listing.sourceUrl}
                        >
                          Open source
                        </button>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          )}
        </section>
      </div>
    </section>
  );
}
