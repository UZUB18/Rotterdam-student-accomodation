import { invoke, convertFileSrc } from "@tauri-apps/api/core";
import type {
  AccommodationListing,
  GeocodeInput,
  GeocodeResult,
  ListingFilters,
  ListingFiltersPayload,
  ListingImage,
  ListingSavePayload
} from "../types";

function parseNumericFilter(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function toFiltersPayload(filters: ListingFilters): ListingFiltersPayload {
  return {
    search: filters.search.trim(),
    status: filters.status === "all" ? null : filters.status,
    district: filters.district.trim() || null,
    furnished:
      filters.furnished === "all"
        ? null
        : filters.furnished === "yes",
    minPrice: parseNumericFilter(filters.minPrice),
    maxPrice: parseNumericFilter(filters.maxPrice),
    availabilityMonth: filters.availabilityMonth || null,
    includeArchived: filters.includeArchived,
    onlyFavorites: filters.onlyFavorites
  };
}

export async function listListings(
  filters: ListingFilters
): Promise<AccommodationListing[]> {
  return invoke("list_listings", { filters: toFiltersPayload(filters) });
}

export async function saveListing(
  payload: ListingSavePayload
): Promise<AccommodationListing> {
  return invoke("save_listing", { payload });
}

export async function duplicateListing(
  id: number
): Promise<AccommodationListing> {
  return invoke("duplicate_listing", { id });
}

export async function archiveListing(id: number): Promise<void> {
  return invoke("archive_listing", { id });
}

export async function restoreListing(id: number): Promise<void> {
  return invoke("restore_listing", { id });
}

export async function hardDeleteListing(id: number): Promise<void> {
  return invoke("hard_delete_listing", { id });
}

export async function setFavorite(
  id: number,
  isFavorite: boolean
): Promise<void> {
  return invoke("set_favorite", { id, isFavorite });
}

export async function geocodeAddress(
  input: GeocodeInput
): Promise<GeocodeResult | null> {
  return invoke("geocode_address", { input });
}

export async function uploadListingImage(file: File): Promise<ListingImage> {
  const buffer = await file.arrayBuffer();
  const bytes = Array.from(new Uint8Array(buffer));
  return invoke("upload_listing_image", {
    fileName: file.name,
    bytes
  });
}

export async function openExternal(url: string): Promise<void> {
  return invoke("open_external", { url });
}

export function resolveImageSource(image: ListingImage): string {
  return image.sourceKind === "local"
    ? convertFileSrc(image.source)
    : image.source;
}
