import { compactAddress, formatCurrency } from "../lib/format";
import { ListingFiltersBar } from "./ListingFiltersBar";
import type { AccommodationListing, ListingFilters } from "../types";

interface ListingsPageProps {
  listings: AccommodationListing[];
  filters: ListingFilters;
  districtOptions: string[];
  busy: boolean;
  onFiltersChange: (filters: ListingFilters) => void;
  onCreate: () => void;
  onEdit: (listing: AccommodationListing) => void;
  onArchive: (listing: AccommodationListing) => void;
  onRestore: (listing: AccommodationListing) => void;
  onDelete: (listing: AccommodationListing) => void;
  onDuplicate: (listing: AccommodationListing) => void;
  onFavorite: (listing: AccommodationListing) => void;
  onOpenLink: (url: string) => void;
}

export function ListingsPage({
  listings,
  filters,
  districtOptions,
  busy,
  onFiltersChange,
  onCreate,
  onEdit,
  onArchive,
  onRestore,
  onDelete,
  onDuplicate,
  onFavorite,
  onOpenLink
}: ListingsPageProps) {
  function handleShareWhatsApp(listing: AccommodationListing) {
    const text = `*${listing.title}*\nPrice: ${formatCurrency(listing.monthlyRent)}\nLink: ${listing.sourceUrl || "No link provided"}`;
    // Using web.whatsapp.com directly targets the browser web interface, avoiding the wa.me interstitial page that can hang.
    const url = `https://web.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    onOpenLink(url);
  }

  return (
    <section className="page-section">
      <div className="page-head">
        <div>
          <p className="eyebrow">Listings</p>
          <h2>Track opportunities and compare details</h2>
          <p className="muted">
            Every result below comes from the same local database and filter
            set as the map.
          </p>
        </div>

        <button className="primary-button" type="button" onClick={onCreate}>
          Add listing
        </button>
      </div>

      <ListingFiltersBar
        filters={filters}
        districtOptions={districtOptions}
        onChange={onFiltersChange}
      />

      <div className="listings-grid">
        {listings.length === 0 ? (
          <section className="panel empty-panel">
            <p>No listings match the current filters.</p>
          </section>
        ) : (
          listings.map((listing) => (
            <article
              className={`listing-card${listing.isArchived ? " archived" : ""}`}
              key={listing.id}
            >
              <div className="listing-card-head">
                <div>
                  <div className="card-title-row">
                    <h3>{listing.title}</h3>
                    {listing.isFavorite ? (
                      <span className="favorite-badge">Favorite</span>
                    ) : null}
                  </div>
                  <p className="muted">
                    {compactAddress([
                      listing.addressLine,
                      listing.postalCode,
                      listing.district,
                      listing.city
                    ])}
                  </p>
                </div>

                <div className="card-top-meta">
                  <span className={`status-chip status-${listing.status}`}>
                    {listing.status}
                  </span>
                  {listing.isArchived ? (
                    <span className="archived-chip">Archived</span>
                  ) : null}
                </div>
              </div>

              <div className="listing-metrics">
                <div>
                  <span>Monthly rent</span>
                  <strong>{formatCurrency(listing.monthlyRent)}</strong>
                </div>
                <div>
                  <span>Utilities</span>
                  <strong>
                    {listing.utilitiesIncluded ? "Included" : "Excluded"}
                  </strong>
                </div>
                <div>
                  <span>Room size</span>
                  <strong>
                    {listing.sizeSqm === null ? "Not set" : `${listing.sizeSqm} sqm`}
                  </strong>
                </div>
                <div>
                  <span>Student</span>
                  <strong>
                    {listing.studentAccommodation ? "Student only" : "Open"}
                  </strong>
                </div>
              </div>

              <div className="tag-row">
                <span className="tag-chip">
                  Host: {listing.landlordName || "Not set"}
                </span>
                {listing.hostPhone ? (
                  <span className="tag-chip">Phone: {listing.hostPhone}</span>
                ) : null}
              </div>

              <p className="description-snippet">
                {listing.notes || "No notes saved yet."}
              </p>

              <div className="card-actions">
                <button type="button" onClick={() => onEdit(listing)}>
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleShareWhatsApp(listing)}
                >
                  Share
                </button>
                <button
                  type="button"
                  onClick={() => onFavorite(listing)}
                  disabled={busy}
                >
                  {listing.isFavorite ? "Unfavorite" : "Favorite"}
                </button>
                <button
                  type="button"
                  onClick={() => onDuplicate(listing)}
                  disabled={busy}
                >
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => onOpenLink(listing.sourceUrl)}
                  disabled={!listing.sourceUrl}
                >
                  Open source
                </button>
                {listing.isArchived ? (
                  <button
                    type="button"
                    onClick={() => onRestore(listing)}
                    disabled={busy}
                  >
                    Restore
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onArchive(listing)}
                    disabled={busy}
                  >
                    Archive
                  </button>
                )}
                <button
                  type="button"
                  className="danger-button"
                  onClick={() => onDelete(listing)}
                  disabled={busy}
                >
                  Delete permanently
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
