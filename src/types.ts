export const listingStatuses = [
  "new",
  "interested",
  "contacted",
  "viewing",
  "applied",
  "shortlisted",
  "rejected",
  "taken"
] as const;

export type ListingStatus = (typeof listingStatuses)[number];

export interface ListingImage {
  id?: number | null;
  sourceKind: "local" | "remote";
  source: string;
  caption: string;
  sortOrder: number;
}

export interface ListingLink {
  id?: number | null;
  label: string;
  url: string;
  sortOrder: number;
}

export interface AccommodationListing {
  id: number;
  sourceUrl: string;
  title: string;
  landlordName: string;
  hostPhone: string;
  addressLine: string;
  postalCode: string;
  district: string;
  city: string;
  monthlyRent: number | null;
  deposit: number | null;
  utilitiesIncluded: boolean;
  studentAccommodation: boolean;
  sizeSqm: number | null;
  bedrooms: number | null;
  furnished: boolean;
  availableFrom: string;
  status: ListingStatus;
  description: string;
  notes: string;
  commuteNotes: string;
  latitude: number | null;
  longitude: number | null;
  isFavorite: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  images: ListingImage[];
  tags: string[];
  links: ListingLink[];
}

export interface ListingFilters {
  search: string;
  status: "all" | ListingStatus;
  district: string;
  furnished: "all" | "yes" | "no";
  minPrice: string;
  maxPrice: string;
  availabilityMonth: string;
  includeArchived: boolean;
  onlyFavorites: boolean;
}

export interface ListingFiltersPayload {
  search: string;
  status: string | null;
  district: string | null;
  furnished: boolean | null;
  minPrice: number | null;
  maxPrice: number | null;
  availabilityMonth: string | null;
  includeArchived: boolean;
  onlyFavorites: boolean;
}

export interface ListingSavePayload {
  id?: number | null;
  sourceUrl: string;
  title: string;
  landlordName: string;
  hostPhone: string;
  addressLine: string;
  postalCode: string;
  district: string;
  city: string;
  monthlyRent: number | null;
  deposit: number | null;
  utilitiesIncluded: boolean;
  studentAccommodation: boolean;
  sizeSqm: number | null;
  bedrooms: number | null;
  furnished: boolean;
  availableFrom: string;
  status: ListingStatus;
  description: string;
  notes: string;
  commuteNotes: string;
  latitude: number | null;
  longitude: number | null;
  isFavorite: boolean;
  images: ListingImage[];
  tags: string[];
  links: ListingLink[];
}

export interface ListingDraft {
  id?: number | null;
  sourceUrl: string;
  title: string;
  landlordName: string;
  hostPhone: string;
  addressLine: string;
  postalCode: string;
  district: string;
  city: string;
  monthlyRent: string;
  deposit: string;
  utilitiesIncluded: boolean;
  studentAccommodation: boolean;
  sizeSqm: string;
  bedrooms: string;
  furnished: boolean;
  availableFrom: string;
  status: ListingStatus;
  description: string;
  notes: string;
  commuteNotes: string;
  latitude: string;
  longitude: string;
  isFavorite: boolean;
  images: ListingImage[];
  tags: string[];
  links: ListingLink[];
}

export interface GeocodeInput {
  addressLine: string;
  postalCode: string;
  district: string;
  city: string;
}

export interface GeocodeResult {
  latitude: number;
  longitude: number;
  displayName: string;
}

export type AppView = "overview" | "listings" | "map";

export interface PersistedUiState {
  activeView: AppView;
  filters: ListingFilters;
}

export const defaultFilters: ListingFilters = {
  search: "",
  status: "all",
  district: "",
  furnished: "all",
  minPrice: "",
  maxPrice: "",
  availabilityMonth: "",
  includeArchived: false,
  onlyFavorites: false
};

export function createEmptyDraft(): ListingDraft {
  return {
    sourceUrl: "",
    title: "",
    landlordName: "",
    hostPhone: "",
    addressLine: "",
    postalCode: "",
    district: "",
    city: "Rotterdam",
    monthlyRent: "",
    deposit: "",
    utilitiesIncluded: false,
    studentAccommodation: false,
    sizeSqm: "",
    bedrooms: "",
    furnished: false,
    availableFrom: "",
    status: "new",
    description: "",
    notes: "",
    commuteNotes: "",
    latitude: "",
    longitude: "",
    isFavorite: false,
    images: [],
    tags: [],
    links: []
  };
}

export function draftFromListing(
  listing: AccommodationListing | null
): ListingDraft {
  if (!listing) {
    return createEmptyDraft();
  }

  return {
    id: listing.id,
    sourceUrl: listing.sourceUrl,
    title: listing.title,
    landlordName: listing.landlordName,
    hostPhone: listing.hostPhone,
    addressLine: listing.addressLine,
    postalCode: listing.postalCode,
    district: listing.district,
    city: listing.city || "Rotterdam",
    monthlyRent:
      listing.monthlyRent === null ? "" : String(listing.monthlyRent),
    deposit: listing.deposit === null ? "" : String(listing.deposit),
    utilitiesIncluded: listing.utilitiesIncluded,
    studentAccommodation: listing.studentAccommodation,
    sizeSqm: listing.sizeSqm === null ? "" : String(listing.sizeSqm),
    bedrooms: listing.bedrooms === null ? "" : String(listing.bedrooms),
    furnished: listing.furnished,
    availableFrom: listing.availableFrom,
    status: listing.status,
    description: listing.description,
    notes: listing.notes,
    commuteNotes: listing.commuteNotes,
    latitude: listing.latitude === null ? "" : String(listing.latitude),
    longitude: listing.longitude === null ? "" : String(listing.longitude),
    isFavorite: listing.isFavorite,
    images: listing.images.map((image) => ({ ...image })),
    tags: [...listing.tags],
    links: listing.links.map((link) => ({ ...link }))
  };
}
