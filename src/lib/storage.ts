import {
  defaultFilters,
  type PersistedUiState
} from "../types";

const STORAGE_KEY = "rotterdam-accommodation-ui";

export function loadUiState(): PersistedUiState {
  const fallback: PersistedUiState = {
    activeView: "overview",
    filters: defaultFilters
  };

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return fallback;
    }

    const parsed = JSON.parse(raw) as Partial<PersistedUiState>;
    return {
      activeView:
        parsed.activeView === "listings" || parsed.activeView === "map"
          ? parsed.activeView
          : "overview",
      filters: {
        ...defaultFilters,
        ...(parsed.filters ?? {})
      }
    };
  } catch {
    return fallback;
  }
}

export function saveUiState(state: PersistedUiState): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
