import { useDeferredValue, useEffect, useState, type ChangeEvent } from "react";
import { MapContainer, Marker, TileLayer } from "react-leaflet";
import { divIcon, type LatLngExpression } from "leaflet";
import { geocodeAddress, resolveImageSource, uploadListingImage } from "../lib/api";
import { compactAddress, formatCurrency } from "../lib/format";
import {
  createEmptyDraft,
  draftFromListing,
  listingStatuses,
  type AccommodationListing,
  type GeocodeResult,
  type ListingDraft,
  type ListingImage,
  type ListingLink,
  type ListingSavePayload
} from "../types";

const ROTTERDAM_CENTER: LatLngExpression = [51.9244, 4.4777];
const wizardSteps = [
  {
    title: "Basics",
    description: "Give the listing a name and save the main host contact."
  },
  {
    title: "Price",
    description: "Capture the monthly rent and whether utilities are included."
  },
  {
    title: "Location",
    description: "Save the address and exact map position."
  },
  {
    title: "Notes",
    description: "Add room details, student fit, and any notes. Everything else is optional."
  }
] as const;

function previewIcon() {
  return divIcon({
    className: "map-pin-wrapper",
    html: '<span class="map-pin selected"></span>',
    iconAnchor: [12, 24]
  });
}

function parseNullableNumber(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function resequenceImages(images: ListingImage[]): ListingImage[] {
  return images.map((image, index) => ({ ...image, sortOrder: index }));
}

function resequenceLinks(links: ListingLink[]): ListingLink[] {
  return links.map((link, index) => ({ ...link, sortOrder: index }));
}

interface ListingEditorProps {
  isOpen: boolean;
  listing: AccommodationListing | null;
  saving: boolean;
  acting: boolean;
  onClose: () => void;
  onSave: (payload: ListingSavePayload) => Promise<void> | void;
  onArchive: (listing: AccommodationListing) => void;
  onRestore: (listing: AccommodationListing) => void;
  onDelete: (listing: AccommodationListing) => void;
}

export function ListingEditor({
  isOpen,
  listing,
  saving,
  acting,
  onClose,
  onSave,
  onArchive,
  onRestore,
  onDelete
}: ListingEditorProps) {
  const [draft, setDraft] = useState<ListingDraft>(createEmptyDraft());
  const [remoteImageUrl, setRemoteImageUrl] = useState("");
  const [remoteImageCaption, setRemoteImageCaption] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [editorError, setEditorError] = useState("");
  const [geoResult, setGeoResult] = useState<GeocodeResult | null>(null);
  const [geoState, setGeoState] = useState<
    "idle" | "loading" | "success" | "empty" | "error"
  >("idle");
  const [uploading, setUploading] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setDraft(draftFromListing(listing));
    setRemoteImageUrl("");
    setRemoteImageCaption("");
    setLinkLabel("");
    setLinkUrl("");
    setEditorError("");
    setGeoResult(null);
    setGeoState("idle");
    setUploading(false);
    setStepIndex(0);
  }, [isOpen, listing]);

  const deferredAddressKey = useDeferredValue(
    `${draft.addressLine}|${draft.postalCode}|${draft.district}|${draft.city}`
  );

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const hasEnoughAddress =
      draft.addressLine.trim().length >= 5 ||
      draft.postalCode.trim().length >= 4 ||
      draft.district.trim().length >= 3;

    if (!hasEnoughAddress) {
      setGeoState("idle");
      setGeoResult(null);
      return;
    }

    let cancelled = false;
    setGeoState("loading");

    const timeoutId = window.setTimeout(async () => {
      try {
        const result = await geocodeAddress({
          addressLine: draft.addressLine,
          postalCode: draft.postalCode,
          district: draft.district,
          city: draft.city || "Rotterdam"
        });

        if (!cancelled) {
          setGeoResult(result);
          setGeoState(result ? "success" : "empty");
        }
      } catch {
        if (!cancelled) {
          setGeoResult(null);
          setGeoState("error");
        }
      }
    }, 650);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [
    deferredAddressKey,
    draft.addressLine,
    draft.city,
    draft.district,
    draft.postalCode,
    isOpen
  ]);

  if (!isOpen) {
    return null;
  }

  const isLastStep = stepIndex === wizardSteps.length - 1;
  const manualLatitude = parseNullableNumber(draft.latitude);
  const manualLongitude = parseNullableNumber(draft.longitude);
  const previewLatitude = manualLatitude ?? geoResult?.latitude ?? null;
  const previewLongitude = manualLongitude ?? geoResult?.longitude ?? null;
  const previewAddress = geoResult?.displayName
    ? geoResult.displayName
    : compactAddress([
        draft.addressLine,
        draft.postalCode,
        draft.district,
        draft.city
      ]);

  async function handleSave() {
    if (!draft.title.trim()) {
      setEditorError("A listing title is required.");
      setStepIndex(0);
      return;
    }

    if (
      (manualLatitude === null && manualLongitude !== null) ||
      (manualLatitude !== null && manualLongitude === null)
    ) {
      setEditorError("Set both latitude and longitude, or leave both empty.");
      setStepIndex(2);
      return;
    }

    setEditorError("");

    try {
      await onSave({
        id: draft.id ?? null,
        sourceUrl: draft.sourceUrl.trim(),
        title: draft.title.trim(),
        landlordName: draft.landlordName.trim(),
        hostPhone: draft.hostPhone.trim(),
        addressLine: draft.addressLine.trim(),
        postalCode: draft.postalCode.trim(),
        district: draft.district.trim(),
        city: draft.city.trim() || "Rotterdam",
        monthlyRent: parseNullableNumber(draft.monthlyRent),
        deposit: parseNullableNumber(draft.deposit),
        utilitiesIncluded: draft.utilitiesIncluded,
        studentAccommodation: draft.studentAccommodation,
        sizeSqm: parseNullableNumber(draft.sizeSqm),
        bedrooms: parseNullableNumber(draft.bedrooms),
        furnished: draft.furnished,
        availableFrom: draft.availableFrom,
        status: draft.status,
        description: draft.description.trim(),
        notes: draft.notes.trim(),
        commuteNotes: draft.commuteNotes.trim(),
        latitude: manualLatitude ?? geoResult?.latitude ?? null,
        longitude: manualLongitude ?? geoResult?.longitude ?? null,
        isFavorite: draft.isFavorite,
        images: resequenceImages(draft.images),
        tags: draft.tags,
        links: resequenceLinks(draft.links)
      });
    } catch (error) {
      setEditorError(error instanceof Error ? error.message : "Saving failed.");
    }
  }

  function handleNext() {
    if (stepIndex === 0 && !draft.title.trim()) {
      setEditorError("Give the listing a title before continuing.");
      return;
    }

    setEditorError("");
    setStepIndex((current) => Math.min(current + 1, wizardSteps.length - 1));
  }

  function addRemoteImage() {
    const source = remoteImageUrl.trim();
    if (!source) {
      return;
    }

    setDraft((current) => ({
      ...current,
      images: resequenceImages([
        ...current.images,
        {
          sourceKind: "remote",
          source,
          caption: remoteImageCaption.trim(),
          sortOrder: current.images.length
        }
      ])
    }));
    setRemoteImageUrl("");
    setRemoteImageCaption("");
  }

  function addExtraLink() {
    const url = linkUrl.trim();
    if (!url) {
      return;
    }

    setDraft((current) => ({
      ...current,
      links: resequenceLinks([
        ...current.links,
        {
          label: linkLabel.trim(),
          url,
          sortOrder: current.links.length
        }
      ])
    }));
    setLinkLabel("");
    setLinkUrl("");
  }

  async function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const files = event.target.files;
    if (!files?.length) {
      return;
    }

    setUploading(true);
    setEditorError("");

    try {
      const uploaded = await Promise.all(
        Array.from(files).map((file) => uploadListingImage(file))
      );

      setDraft((current) => ({
        ...current,
        images: resequenceImages([...current.images, ...uploaded])
      }));
    } catch {
      setEditorError("Image upload failed. Try another image.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  function renderStep() {
    if (stepIndex === 0) {
      return (
        <section className="wizard-panel">
          <div className="form-grid">
            <label className="field field-span-2">
              <span>Listing title</span>
              <input
                value={draft.title}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, title: event.target.value }))
                }
                placeholder="Private room in Kralingen"
              />
            </label>

            <label className="field">
              <span>Host name</span>
              <input
                value={draft.landlordName}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    landlordName: event.target.value
                  }))
                }
                placeholder="Agency or landlord"
              />
            </label>

            <label className="field">
              <span>Phone number</span>
              <input
                value={draft.hostPhone}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, hostPhone: event.target.value }))
                }
                placeholder="+31 ..."
              />
            </label>

            <label className="field field-span-2">
              <span>Source link (optional)</span>
              <input
                value={draft.sourceUrl}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    sourceUrl: event.target.value
                  }))
                }
                placeholder="https://..."
              />
            </label>
          </div>
        </section>
      );
    }

    if (stepIndex === 1) {
      return (
        <section className="wizard-panel">
          <div className="form-grid">
            <label className="field">
              <span>Monthly rent (EUR)</span>
              <input
                inputMode="decimal"
                value={draft.monthlyRent}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    monthlyRent: event.target.value
                  }))
                }
                placeholder="850"
              />
            </label>

            <label className="field">
              <span>Deposit (optional)</span>
              <input
                inputMode="decimal"
                value={draft.deposit}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    deposit: event.target.value
                  }))
                }
                placeholder="850"
              />
            </label>
          </div>

          <div className="field">
            <span>Utilities</span>
            <div className="choice-grid">
              <button
                className={
                  draft.utilitiesIncluded
                    ? "choice-card active"
                    : "choice-card"
                }
                type="button"
                onClick={() =>
                  setDraft((current) => ({
                    ...current,
                    utilitiesIncluded: true
                  }))
                }
              >
                Included
              </button>
              <button
                className={
                  !draft.utilitiesIncluded
                    ? "choice-card active"
                    : "choice-card"
                }
                type="button"
                onClick={() =>
                  setDraft((current) => ({
                    ...current,
                    utilitiesIncluded: false
                  }))
                }
              >
                Excluded
              </button>
            </div>
          </div>
        </section>
      );
    }

    if (stepIndex === 2) {
      return (
        <section className="wizard-panel">
          <div className="form-grid">
            <label className="field field-span-2">
              <span>Address line</span>
              <input
                value={draft.addressLine}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    addressLine: event.target.value
                  }))
                }
              />
            </label>

            <label className="field">
              <span>Postal code</span>
              <input
                value={draft.postalCode}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    postalCode: event.target.value
                  }))
                }
              />
            </label>

            <label className="field">
              <span>District</span>
              <input
                value={draft.district}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    district: event.target.value
                  }))
                }
                placeholder="Kralingen, Centrum..."
              />
            </label>

            <label className="field">
              <span>City</span>
              <input
                value={draft.city}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, city: event.target.value }))
                }
              />
            </label>

            <label className="field">
              <span>Latitude override</span>
              <input
                inputMode="decimal"
                value={draft.latitude}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    latitude: event.target.value
                  }))
                }
              />
            </label>

            <label className="field">
              <span>Longitude override</span>
              <input
                inputMode="decimal"
                value={draft.longitude}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    longitude: event.target.value
                  }))
                }
              />
            </label>
          </div>

          <div className="panel inset-panel">
            <div className="panel-head">
              <h3>Exact location</h3>
              <span>
                {geoState === "loading"
                  ? "Checking address..."
                  : geoState === "success"
                    ? "Pin found"
                    : geoState === "empty"
                      ? "No match found"
                      : geoState === "error"
                        ? "Geocoding failed"
                        : "Waiting for address"}
              </span>
            </div>

            <p className="muted">
              {previewLatitude !== null && previewLongitude !== null
                ? `Previewing ${previewAddress || "this location"}`
                : "You can skip exact coordinates and add them later."}
            </p>

            <div className="map-preview-shell">
              <MapContainer
                center={
                  previewLatitude !== null && previewLongitude !== null
                    ? [previewLatitude, previewLongitude]
                    : ROTTERDAM_CENTER
                }
                zoom={previewLatitude !== null ? 14 : 11}
                className="leaflet-map preview-map"
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {previewLatitude !== null && previewLongitude !== null ? (
                  <Marker
                    position={[previewLatitude, previewLongitude]}
                    icon={previewIcon()}
                  />
                ) : null}
              </MapContainer>
            </div>
          </div>
        </section>
      );
    }

    return (
      <section className="wizard-panel">
        <div className="form-grid">
          <label className="field">
            <span>Room size (sqm)</span>
            <input
              inputMode="decimal"
              value={draft.sizeSqm}
              onChange={(event) =>
                setDraft((current) => ({ ...current, sizeSqm: event.target.value }))
              }
              placeholder="18"
            />
          </label>

          <label className="field">
            <span>Status</span>
            <select
              value={draft.status}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  status: event.target.value as ListingDraft["status"]
                }))
              }
            >
              {listingStatuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="field">
          <span>Student accommodation</span>
          <div className="choice-grid">
            <button
              className={
                draft.studentAccommodation ? "choice-card active" : "choice-card"
              }
              type="button"
              onClick={() =>
                setDraft((current) => ({
                  ...current,
                  studentAccommodation: true
                }))
              }
            >
              Student only
            </button>
            <button
              className={
                !draft.studentAccommodation ? "choice-card active" : "choice-card"
              }
              type="button"
              onClick={() =>
                setDraft((current) => ({
                  ...current,
                  studentAccommodation: false
                }))
              }
            >
              Open to anyone
            </button>
          </div>
        </div>

        <label className="field">
          <span>Notes</span>
          <textarea
            rows={5}
            value={draft.notes}
            onChange={(event) =>
              setDraft((current) => ({ ...current, notes: event.target.value }))
            }
            placeholder="Viewing notes, contact result, things to check..."
          />
        </label>

        <details className="optional-details">
          <summary>Optional extras</summary>

          <div className="details-stack">
            <label className="toggle card-toggle">
              <input
                type="checkbox"
                checked={draft.isFavorite}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    isFavorite: event.target.checked
                  }))
                }
              />
              <span>Mark as favorite</span>
            </label>

            <section className="panel inset-panel">
              <div className="panel-head">
                <h3>Images</h3>
                <span>{draft.images.length} saved</span>
              </div>

              <label className="field">
                <span>Upload local image files</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileUpload}
                />
              </label>

              <div className="inline-entry">
                <input
                  value={remoteImageUrl}
                  onChange={(event) => setRemoteImageUrl(event.target.value)}
                  placeholder="Remote image URL"
                />
                <input
                  value={remoteImageCaption}
                  onChange={(event) => setRemoteImageCaption(event.target.value)}
                  placeholder="Caption"
                />
                <button type="button" onClick={addRemoteImage}>
                  Add image
                </button>
              </div>

              <div className="image-grid">
                {draft.images.length ? (
                  draft.images.map((image, index) => (
                    <article className="image-card" key={`${image.source}-${index}`}>
                      <img
                        src={resolveImageSource(image)}
                        alt={image.caption || draft.title || "Listing image"}
                      />
                      <div className="image-card-body">
                        <span className="eyebrow">
                          {image.sourceKind === "local" ? "Local image" : "Remote image"}
                        </span>
                        <input
                          value={image.caption}
                          onChange={(event) =>
                            setDraft((current) => ({
                              ...current,
                              images: current.images.map((entry, imageIndex) =>
                                imageIndex === index
                                  ? { ...entry, caption: event.target.value }
                                  : entry
                              )
                            }))
                          }
                          placeholder="Caption"
                        />
                        <button
                          type="button"
                          className="ghost-button"
                          onClick={() =>
                            setDraft((current) => ({
                              ...current,
                              images: resequenceImages(
                                current.images.filter(
                                  (_, imageIndex) => imageIndex !== index
                                )
                              )
                            }))
                          }
                        >
                          Remove image
                        </button>
                      </div>
                    </article>
                  ))
                ) : (
                  <div className="empty-state">
                    <p>No images added yet.</p>
                  </div>
                )}
              </div>
            </section>

            <section className="panel inset-panel">
              <div className="panel-head">
                <h3>Extra links</h3>
                <span>{draft.links.length} saved</span>
              </div>

              <div className="inline-entry">
                <input
                  value={linkLabel}
                  onChange={(event) => setLinkLabel(event.target.value)}
                  placeholder="Label"
                />
                <input
                  value={linkUrl}
                  onChange={(event) => setLinkUrl(event.target.value)}
                  placeholder="https://..."
                />
                <button type="button" onClick={addExtraLink}>
                  Add link
                </button>
              </div>

              <div className="compact-list">
                {draft.links.length ? (
                  draft.links.map((link, index) => (
                    <div className="compact-item static" key={`${link.url}-${index}`}>
                      <div>
                        <strong>{link.label || "Extra link"}</strong>
                        <p>{link.url}</p>
                      </div>
                      <button
                        className="ghost-button"
                        type="button"
                        onClick={() =>
                          setDraft((current) => ({
                            ...current,
                            links: resequenceLinks(
                              current.links.filter(
                                (_, linkIndex) => linkIndex !== index
                              )
                            )
                          }))
                        }
                      >
                        Remove
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="empty-state">
                    <p>No extra links yet.</p>
                  </div>
                )}
              </div>
            </section>
          </div>
        </details>
      </section>
    );
  }

  return (
    <div className="editor-backdrop" onClick={onClose} role="presentation">
      <aside
        className="editor-sheet"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="editor-header">
          <div>
            <p className="eyebrow">
              {listing ? "Edit accommodation" : "New accommodation"}
            </p>
            <h2>{listing ? listing.title : "Add a new Rotterdam option"}</h2>
            <p className="muted">{wizardSteps[stepIndex].description}</p>
          </div>

          <button className="ghost-button" type="button" onClick={onClose}>
            Close
          </button>
        </header>

        <div className="editor-body">
          <section className="editor-form">
            <div className="wizard-stepper" role="tablist" aria-label="Listing steps">
              {wizardSteps.map((step, index) => (
                <button
                  key={step.title}
                  type="button"
                  className={
                    index === stepIndex
                      ? "wizard-step active"
                      : index < stepIndex
                        ? "wizard-step complete"
                        : "wizard-step"
                  }
                  onClick={() => {
                    if (index <= stepIndex) {
                      setStepIndex(index);
                    }
                  }}
                >
                  <span>{index + 1}</span>
                  <strong>{step.title}</strong>
                </button>
              ))}
            </div>

            {renderStep()}

            {editorError ? <p className="error-text">{editorError}</p> : null}

            <div className="editor-footer">
              <div className="footer-meta">
                <span>
                  {draft.monthlyRent
                    ? `Rent preview: ${formatCurrency(
                        parseNullableNumber(draft.monthlyRent)
                      )}`
                    : "Rent not set"}
                </span>
                <span>{uploading ? "Uploading images..." : "You can skip optional fields"}</span>
              </div>

              <div className="footer-actions">
                {listing ? (
                  listing.isArchived ? (
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={() => onRestore(listing)}
                      disabled={acting || saving}
                    >
                      Restore
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={() => onArchive(listing)}
                      disabled={acting || saving}
                    >
                      Archive
                    </button>
                  )
                ) : null}

                {listing ? (
                  <button
                    type="button"
                    className="danger-button"
                    onClick={() => onDelete(listing)}
                    disabled={acting || saving}
                  >
                    Delete permanently
                  </button>
                ) : null}

                {stepIndex > 0 ? (
                  <button
                    type="button"
                    className="ghost-button"
                    onClick={() => setStepIndex((current) => current - 1)}
                    disabled={saving || acting || uploading}
                  >
                    Back
                  </button>
                ) : null}

                {!isLastStep ? (
                  <button
                    type="button"
                    className="ghost-button"
                    onClick={() =>
                      setStepIndex((current) =>
                        Math.min(current + 1, wizardSteps.length - 1)
                      )
                    }
                    disabled={saving || acting || uploading}
                  >
                    Skip for now
                  </button>
                ) : null}

                {!isLastStep ? (
                  <button
                    type="button"
                    className="primary-button"
                    onClick={handleNext}
                    disabled={saving || acting || uploading}
                  >
                    Next
                  </button>
                ) : (
                  <button
                    type="button"
                    className="primary-button"
                    onClick={handleSave}
                    disabled={saving || acting || uploading}
                  >
                    {saving ? "Saving..." : listing ? "Save changes" : "Create listing"}
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
