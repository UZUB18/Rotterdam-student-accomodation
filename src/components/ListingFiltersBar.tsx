import type { ListingFilters } from "../types";

interface ListingFiltersBarProps {
  filters: ListingFilters;
  districtOptions: string[];
  onChange: (filters: ListingFilters) => void;
}

function updateFilters<K extends keyof ListingFilters>(
  filters: ListingFilters,
  key: K,
  value: ListingFilters[K]
): ListingFilters {
  return {
    ...filters,
    [key]: value
  };
}

export function ListingFiltersBar({
  filters,
  districtOptions,
  onChange
}: ListingFiltersBarProps) {
  return (
    <section className="filters-panel">
      <div className="filters-grid">
        <label className="field">
          <span>Search</span>
          <input
            type="search"
            value={filters.search}
            onChange={(event) =>
              onChange(updateFilters(filters, "search", event.target.value))
            }
            placeholder="Title, agency, address, notes..."
          />
        </label>

        <label className="field">
          <span>Status</span>
          <select
            value={filters.status}
            onChange={(event) =>
              onChange(
                updateFilters(
                  filters,
                  "status",
                  event.target.value as ListingFilters["status"]
                )
              )
            }
          >
            <option value="all">All statuses</option>
            <option value="new">New</option>
            <option value="interested">Interested</option>
            <option value="contacted">Contacted</option>
            <option value="viewing">Viewing</option>
            <option value="applied">Applied</option>
            <option value="shortlisted">Shortlisted</option>
            <option value="rejected">Rejected</option>
            <option value="taken">Taken</option>
          </select>
        </label>

        <label className="field">
          <span>District</span>
          <input
            list="district-options"
            value={filters.district}
            onChange={(event) =>
              onChange(updateFilters(filters, "district", event.target.value))
            }
            placeholder="Kralingen, Delfshaven..."
          />
          <datalist id="district-options">
            {districtOptions.map((district) => (
              <option key={district} value={district} />
            ))}
          </datalist>
        </label>

        <label className="field">
          <span>Furnished</span>
          <select
            value={filters.furnished}
            onChange={(event) =>
              onChange(
                updateFilters(
                  filters,
                  "furnished",
                  event.target.value as ListingFilters["furnished"]
                )
              )
            }
          >
            <option value="all">Any</option>
            <option value="yes">Furnished</option>
            <option value="no">Unfurnished</option>
          </select>
        </label>

        <label className="field">
          <span>Min EUR</span>
          <input
            inputMode="decimal"
            value={filters.minPrice}
            onChange={(event) =>
              onChange(updateFilters(filters, "minPrice", event.target.value))
            }
            placeholder="600"
          />
        </label>

        <label className="field">
          <span>Max EUR</span>
          <input
            inputMode="decimal"
            value={filters.maxPrice}
            onChange={(event) =>
              onChange(updateFilters(filters, "maxPrice", event.target.value))
            }
            placeholder="1800"
          />
        </label>

        <label className="field">
          <span>Availability month</span>
          <input
            type="month"
            value={filters.availabilityMonth}
            onChange={(event) =>
              onChange(
                updateFilters(filters, "availabilityMonth", event.target.value)
              )
            }
          />
        </label>

        <div className="filter-toggles">
          <label className="toggle">
            <input
              type="checkbox"
              checked={filters.includeArchived}
              onChange={(event) =>
                onChange(
                  updateFilters(
                    filters,
                    "includeArchived",
                    event.target.checked
                  )
                )
              }
            />
            <span>Show archived too</span>
          </label>

          <label className="toggle">
            <input
              type="checkbox"
              checked={filters.onlyFavorites}
              onChange={(event) =>
                onChange(
                  updateFilters(filters, "onlyFavorites", event.target.checked)
                )
              }
            />
            <span>Favorites only</span>
          </label>
        </div>
      </div>

      <button
        className="ghost-button"
        type="button"
        onClick={() =>
          onChange({
            search: "",
            status: "all",
            district: "",
            furnished: "all",
            minPrice: "",
            maxPrice: "",
            availabilityMonth: "",
            includeArchived: filters.includeArchived,
            onlyFavorites: false
          })
        }
      >
        Reset filters
      </button>
    </section>
  );
}

