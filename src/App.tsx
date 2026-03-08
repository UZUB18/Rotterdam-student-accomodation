import { startTransition, useDeferredValue, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  archiveListing,
  duplicateListing,
  hardDeleteListing,
  listListings,
  openExternal,
  restoreListing,
  saveListing,
  setFavorite
} from "./lib/api";
import { saveUiState, loadUiState } from "./lib/storage";
import { ListingEditor } from "./components/ListingEditor";
import { ListingsPage } from "./components/ListingsPage";
import { MapPage } from "./components/MapPage";
import { OverviewPage } from "./components/OverviewPage";
import {
  defaultFilters,
  type AccommodationListing,
  type AppView,
  type ListingFilters,
  type ListingSavePayload
} from "./types";

const initialUiState = loadUiState();

export default function App() {
  const queryClient = useQueryClient();
  const [activeView, setActiveView] = useState<AppView>(initialUiState.activeView);
  const [filters, setFilters] = useState<ListingFilters>(initialUiState.filters);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingListing, setEditingListing] =
    useState<AccommodationListing | null>(null);
  const [appError, setAppError] = useState("");
  const deferredFilters = useDeferredValue(filters);

  useEffect(() => {
    saveUiState({ activeView, filters });
  }, [activeView, filters]);

  const overviewQuery = useQuery({
    queryKey: ["listings", "overview"],
    queryFn: () => listListings(defaultFilters)
  });

  const filteredListingsQuery = useQuery({
    queryKey: ["listings", deferredFilters],
    queryFn: () => listListings(deferredFilters)
  });

  const allListingsQuery = useQuery({
    queryKey: ["listings", "all"],
    queryFn: () =>
      listListings({
        ...defaultFilters,
        includeArchived: true
      })
  });

  const saveMutation = useMutation({
    mutationFn: (payload: ListingSavePayload) => saveListing(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["listings"] });
      setEditorOpen(false);
      setEditingListing(null);
      setAppError("");
    },
    onError: (error) => {
      setAppError(error instanceof Error ? error.message : "Saving failed.");
    }
  });

  const archiveMutation = useMutation({
    mutationFn: (id: number) => archiveListing(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["listings"] });
      setAppError("");
    },
    onError: (error) => {
      setAppError(error instanceof Error ? error.message : "Archiving failed.");
    }
  });

  const restoreMutation = useMutation({
    mutationFn: (id: number) => restoreListing(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["listings"] });
      setAppError("");
    },
    onError: (error) => {
      setAppError(error instanceof Error ? error.message : "Restore failed.");
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => hardDeleteListing(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["listings"] });
      setEditorOpen(false);
      setEditingListing(null);
      setAppError("");
    },
    onError: (error) => {
      setAppError(error instanceof Error ? error.message : "Delete failed.");
    }
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: number) => duplicateListing(id),
    onSuccess: async (listing) => {
      await queryClient.invalidateQueries({ queryKey: ["listings"] });
      setEditingListing(listing);
      setEditorOpen(true);
      setActiveView("listings");
      setAppError("");
    },
    onError: (error) => {
      setAppError(error instanceof Error ? error.message : "Duplicate failed.");
    }
  });

  const favoriteMutation = useMutation({
    mutationFn: ({
      id,
      isFavorite
    }: {
      id: number;
      isFavorite: boolean;
    }) => setFavorite(id, isFavorite),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["listings"] });
      setAppError("");
    },
    onError: (error) => {
      setAppError(error instanceof Error ? error.message : "Favorite update failed.");
    }
  });

  function openCreateEditor() {
    startTransition(() => {
      setEditingListing(null);
      setEditorOpen(true);
    });
  }

  function openEditEditor(listing: AccommodationListing) {
    startTransition(() => {
      setEditingListing(listing);
      setEditorOpen(true);
    });
  }

  function handleChangeView(view: AppView) {
    startTransition(() => {
      setActiveView(view);
    });
  }

  async function handleOpenLink(url: string) {
    if (!url) {
      return;
    }

    try {
      await openExternal(url);
    } catch (error) {
      setAppError(error instanceof Error ? error.message : "Could not open link.");
    }
  }

  async function handleArchive(listing: AccommodationListing) {
    try {
      await archiveMutation.mutateAsync(listing.id);
    } catch {
      return;
    }
  }

  async function handleRestore(listing: AccommodationListing) {
    try {
      await restoreMutation.mutateAsync(listing.id);
    } catch {
      return;
    }
  }

  async function handleDelete(listing: AccommodationListing) {
    const confirmed = window.confirm(
      `Delete "${listing.title}" permanently? This also removes copied local images.`
    );
    if (!confirmed) {
      return;
    }

    try {
      await deleteMutation.mutateAsync(listing.id);
    } catch {
      return;
    }
  }

  const busy =
    saveMutation.isPending ||
    archiveMutation.isPending ||
    restoreMutation.isPending ||
    deleteMutation.isPending ||
    duplicateMutation.isPending ||
    favoriteMutation.isPending;

  const filteredListings = filteredListingsQuery.data ?? [];
  const overviewListings = overviewQuery.data ?? [];
  const allListings = allListingsQuery.data ?? [];
  const districtOptions = Array.from(
    new Set(
      allListings
        .map((listing) => listing.district.trim())
        .filter((district) => Boolean(district))
    )
  ).sort((left, right) => left.localeCompare(right));

  return (
    <main className="app-shell">
      <aside className="sidebar-shell">
        <div className="brand-block">
          <p className="eyebrow">Rotterdam 2026</p>
          <h1>Accommodation tracker</h1>
          <p className="muted">
            A local desktop workspace for links, notes, pricing, images, and
            map pins.
          </p>
        </div>

        <nav className="nav-stack" aria-label="Primary navigation">
          <button
            className={activeView === "overview" ? "nav-item active" : "nav-item"}
            type="button"
            onClick={() => handleChangeView("overview")}
          >
            Overview
          </button>
          <button
            className={activeView === "listings" ? "nav-item active" : "nav-item"}
            type="button"
            onClick={() => handleChangeView("listings")}
          >
            Listings
          </button>
          <button
            className={activeView === "map" ? "nav-item active" : "nav-item"}
            type="button"
            onClick={() => handleChangeView("map")}
          >
            Map
          </button>
        </nav>

        <section className="sidebar-summary">
          <div>
            <span>Tracked</span>
            <strong>{overviewListings.filter((listing) => !listing.isArchived).length}</strong>
          </div>
          <div>
            <span>Favorites</span>
            <strong>{overviewListings.filter((listing) => listing.isFavorite).length}</strong>
          </div>
          <div>
            <span>Pinned</span>
            <strong>
              {
                overviewListings.filter(
                  (listing) =>
                    listing.latitude !== null && listing.longitude !== null
                ).length
              }
            </strong>
          </div>
        </section>

        <button className="primary-button full-width" type="button" onClick={openCreateEditor}>
          Add listing
        </button>
      </aside>

      <section className="content-shell">
        <header className="topbar">
          <div>
            <span className="topbar-label">Current view</span>
            <strong>
              {activeView === "overview"
                ? "Dashboard"
                : activeView === "listings"
                  ? "Listings"
                  : "Map explorer"}
            </strong>
          </div>
          <div className="topbar-meta">
            <span>
              {filteredListingsQuery.isFetching || overviewQuery.isFetching
                ? "Refreshing data..."
                : "Local SQLite data"}
            </span>
            <span>
              {filters.availabilityMonth
                ? `Target month: ${filters.availabilityMonth}`
                : "Any move-in month"}
            </span>
          </div>
        </header>

        {appError ? <p className="error-banner">{appError}</p> : null}
        {filteredListingsQuery.isError || overviewQuery.isError || allListingsQuery.isError ? (
          <section className="panel empty-panel">
            <p>
              Data loading failed. Check the Tauri backend setup and SQLite
              initialization.
            </p>
          </section>
        ) : null}

        {activeView === "overview" ? (
          <OverviewPage
            listings={overviewListings}
            onCreate={openCreateEditor}
            onEdit={openEditEditor}
          />
        ) : null}

        {activeView === "listings" ? (
          <ListingsPage
            listings={filteredListings}
            filters={filters}
            districtOptions={districtOptions}
            busy={busy}
            onFiltersChange={setFilters}
            onCreate={openCreateEditor}
            onEdit={openEditEditor}
            onArchive={handleArchive}
            onRestore={handleRestore}
            onDelete={handleDelete}
            onDuplicate={(listing) => {
              void duplicateMutation.mutateAsync(listing.id).catch(() => undefined);
            }}
            onFavorite={(listing) => {
              void favoriteMutation
                .mutateAsync({
                  id: listing.id,
                  isFavorite: !listing.isFavorite
                })
                .catch(() => undefined);
            }}
            onOpenLink={handleOpenLink}
          />
        ) : null}

        {activeView === "map" ? (
          <MapPage
            listings={filteredListings}
            allListings={allListings}
            filters={filters}
            districtOptions={districtOptions}
            onFiltersChange={setFilters}
            onEdit={openEditEditor}
            onOpenLink={handleOpenLink}
          />
        ) : null}
      </section>

      <ListingEditor
        isOpen={editorOpen}
        listing={editingListing}
        saving={saveMutation.isPending}
        acting={busy && !saveMutation.isPending}
        onClose={() => {
          setEditorOpen(false);
          setEditingListing(null);
        }}
        onSave={async (payload) => {
          await saveMutation.mutateAsync(payload);
        }}
        onArchive={handleArchive}
        onRestore={handleRestore}
        onDelete={handleDelete}
      />
    </main>
  );
}
