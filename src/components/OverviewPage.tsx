import {
  average,
  compactAddress,
  extractFollowUpDate,
  formatCurrency,
  formatDate,
  relativeDateLabel
} from "../lib/format";
import type { AccommodationListing } from "../types";

interface OverviewPageProps {
  listings: AccommodationListing[];
  onCreate: () => void;
  onEdit: (listing: AccommodationListing) => void;
}

export function OverviewPage({
  listings,
  onCreate,
  onEdit
}: OverviewPageProps) {
  const activeListings = listings.filter((listing) => !listing.isArchived);
  const monthlyRents = activeListings
    .map((listing) => listing.monthlyRent)
    .filter((value): value is number => value !== null);
  const reminders = activeListings
    .map((listing) => ({
      listing,
      followUp: extractFollowUpDate(listing.notes)
    }))
    .filter(
      (
        reminder
      ): reminder is { listing: AccommodationListing; followUp: Date } =>
        reminder.followUp !== null && reminder.followUp.getTime() >= Date.now()
    )
    .sort((left, right) => left.followUp.getTime() - right.followUp.getTime())
    .slice(0, 5);
  const recentListings = [...activeListings]
    .sort(
      (left, right) =>
        new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
    )
    .slice(0, 6);

  const stats = [
    {
      label: "Tracked listings",
      value: String(activeListings.length)
    },
    {
      label: "Shortlisted",
      value: String(
        activeListings.filter((listing) => listing.status === "shortlisted")
          .length
      )
    },
    {
      label: "Contacted",
      value: String(
        activeListings.filter((listing) => listing.status === "contacted")
          .length
      )
    },
    {
      label: "Rejected",
      value: String(
        activeListings.filter((listing) => listing.status === "rejected")
          .length
      )
    },
    {
      label: "Average rent",
      value: formatCurrency(average(monthlyRents))
    }
  ];

  return (
    <section className="page-section">
      <div className="page-head">
        <div>
          <p className="eyebrow">September 2026 planning</p>
          <h2>Research dashboard</h2>
          <p className="muted">
            Keep one local view of neighborhoods, pricing, agencies, and notes
            while you search around Rotterdam.
          </p>
        </div>

        <button className="primary-button" type="button" onClick={onCreate}>
          Add listing
        </button>
      </div>

      <div className="stats-grid">
        {stats.map((stat) => (
          <article className="stat-card" key={stat.label}>
            <span>{stat.label}</span>
            <strong>{stat.value}</strong>
          </article>
        ))}
      </div>

      <div className="split-layout">
        <section className="panel">
          <div className="panel-head">
            <h3>Recent listings</h3>
            <span>{recentListings.length} shown</span>
          </div>

          {recentListings.length === 0 ? (
            <div className="empty-state">
              <p>No listings yet.</p>
              <button
                className="ghost-button"
                type="button"
                onClick={onCreate}
              >
                Add your first listing
              </button>
            </div>
          ) : (
            <div className="compact-list">
              {recentListings.map((listing) => (
                <button
                  className="compact-item"
                  key={listing.id}
                  type="button"
                  onClick={() => onEdit(listing)}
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
                    <span className={`status-chip status-${listing.status}`}>
                      {listing.status}
                    </span>
                    <span>{formatCurrency(listing.monthlyRent)}</span>
                    <span>{relativeDateLabel(listing.createdAt)}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h3>Upcoming reminders</h3>
            <span>Use YYYY-MM-DD in notes</span>
          </div>

          {reminders.length === 0 ? (
            <div className="empty-state">
              <p>
                No upcoming follow-up dates found in notes. Add a note like
                <code> follow-up: 2026-06-15</code>.
              </p>
            </div>
          ) : (
            <div className="compact-list">
              {reminders.map(({ listing, followUp }) => (
                <button
                  className="compact-item"
                  key={`${listing.id}-${followUp.toISOString()}`}
                  type="button"
                  onClick={() => onEdit(listing)}
                >
                  <div>
                    <strong>{listing.title}</strong>
                    <p>{listing.notes}</p>
                  </div>
                  <div className="compact-meta">
                    <span>{formatDate(followUp.toISOString())}</span>
                    <span>{listing.status}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </section>
  );
}

