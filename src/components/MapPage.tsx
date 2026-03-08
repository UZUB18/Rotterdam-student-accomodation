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

function markerIcon(selected: boolean, favorite: boolean, isFiltered: boolean) {
  const classNames = [
    "map-pin",
    selected ? "selected" : "",
    favorite ? "favorite" : "",
    !isFiltered ? "faded" : ""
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
  allListings: AccommodationListing[];
  filters: ListingFilters;
  districtOptions: string[];
  onFiltersChange: (filters: ListingFilters) => void;
  onEdit: (listing: AccommodationListing) => void;
  onOpenLink: (url: string) => void;
}

export function MapPage({
  listings,
  allListings,
  filters,
  districtOptions,
  onFiltersChange,
  onEdit,
  onOpenLink
}: MapPageProps) {
  const mappableFilteredListings = listings.filter(
    (listing) => listing.latitude !== null && listing.longitude !== null
  );
  
  const mappableAllListings = allListings.filter(
    (listing) => listing.latitude !== null && listing.longitude !== null
  );

  const [selectedId, setSelectedId] = useState<number | null>(
    mappableFilteredListings[0]?.id ?? mappableAllListings[0]?.id ?? null
  );

  const selectedListing =
    mappableAllListings.find((listing) => listing.id === selectedId) ??
    mappableFilteredListings[0] ??
    mappableAllListings[0] ??
    null;

  useEffect(() => {
    // If we have filtered results and the current selection isn't one of them,
    // optionally auto-select the first filtered one. 
    // But maybe we want to keep selection if the user explicitly clicked a faded marker.
    // For now, let's just ensure selectedId is valid.
    if (!mappableAllListings.length) {
      setSelectedId(null);
      return;
    }

    const stillExists = mappableAllListings.some(
      (listing) => listing.id === selectedId
    );
    if (!stillExists && mappableFilteredListings.length > 0) {
      setSelectedId(mappableFilteredListings[0].id);
    }
  }, [mappableFilteredListings, mappableAllListings, selectedId]);

  const filteredIds = new Set(listings.map(l => l.id));

  return (
    <section className="page-section">
      <div className="page-head">
        <div>
          <p className="eyebrow">Map Explorer</p>
          <h2>Rotterdam Accommodation Map</h2>
          <p className="muted">
            Viewing all tracked pins. Bright pins match your current filters.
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
              {mappableFilteredListings.length} filtered / {allListings.length} total
            </span>
          </div>

          {listings.length === 0 ? (
            <div className="empty-state">
              <p>No listings match the current filters.</p>
              <p className="muted">Displaying all saved locations on the map.</p>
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
                      <span>{hasCoordinates ? "Pinned" : "No pin"}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        <section className="panel map-panel">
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

            {mappableAllListings.map((listing) => (
              <Marker
                key={listing.id}
                position={[listing.latitude!, listing.longitude!]}
                icon={markerIcon(
                  selectedListing?.id === listing.id,
                  listing.isFavorite,
                  filteredIds.has(listing.id)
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
          
          {mappableAllListings.length === 0 && (
            <div className="empty-state" style={{ marginTop: '1rem' }}>
              <p className="muted">No pins available. Add coordinates to a listing to see it here.</p>
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
