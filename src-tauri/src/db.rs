use std::{
    collections::HashSet,
    fs,
    path::{Path, PathBuf},
};

use chrono::Utc;
use rusqlite::{named_params, params, Connection, OptionalExtension, Row};
use uuid::Uuid;

use crate::models::{
    AccommodationListing, GeocodeResult, ImageSourceKind, ListingFiltersPayload, ListingImage,
    ListingLink, ListingSavePayload,
};

#[derive(Clone)]
pub struct AppState {
    pub db_path: PathBuf,
    pub images_dir: PathBuf,
}

pub fn init_database(db_path: &Path) -> Result<(), String> {
    let conn = open_connection(db_path)?;
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS listings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            source_url TEXT NOT NULL DEFAULT '',
            title TEXT NOT NULL,
            landlord_name TEXT NOT NULL DEFAULT '',
            host_phone TEXT NOT NULL DEFAULT '',
            address_line TEXT NOT NULL DEFAULT '',
            postal_code TEXT NOT NULL DEFAULT '',
            district TEXT NOT NULL DEFAULT '',
            city TEXT NOT NULL DEFAULT 'Rotterdam',
            monthly_rent REAL,
            deposit REAL,
            utilities_included INTEGER NOT NULL DEFAULT 0,
            student_accommodation INTEGER NOT NULL DEFAULT 0,
            size_sqm REAL,
            bedrooms INTEGER,
            furnished INTEGER NOT NULL DEFAULT 0,
            available_from TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'new',
            description TEXT NOT NULL DEFAULT '',
            notes TEXT NOT NULL DEFAULT '',
            commute_notes TEXT NOT NULL DEFAULT '',
            latitude REAL,
            longitude REAL,
            is_favorite INTEGER NOT NULL DEFAULT 0,
            is_archived INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS listing_images (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            listing_id INTEGER NOT NULL,
            source_kind TEXT NOT NULL,
            source TEXT NOT NULL,
            caption TEXT NOT NULL DEFAULT '',
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            FOREIGN KEY(listing_id) REFERENCES listings(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS listing_tags (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            listing_id INTEGER NOT NULL,
            tag TEXT NOT NULL,
            sort_order INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY(listing_id) REFERENCES listings(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS listing_links (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            listing_id INTEGER NOT NULL,
            label TEXT NOT NULL DEFAULT '',
            url TEXT NOT NULL,
            sort_order INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY(listing_id) REFERENCES listings(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_listings_status ON listings(status);
        CREATE INDEX IF NOT EXISTS idx_listings_archived ON listings(is_archived);
        CREATE INDEX IF NOT EXISTS idx_listings_favorite ON listings(is_favorite);
        CREATE INDEX IF NOT EXISTS idx_listings_district ON listings(district);
        CREATE INDEX IF NOT EXISTS idx_listing_images_listing_id ON listing_images(listing_id);
        CREATE INDEX IF NOT EXISTS idx_listing_tags_listing_id ON listing_tags(listing_id);
        CREATE INDEX IF NOT EXISTS idx_listing_links_listing_id ON listing_links(listing_id);
        ",
    )
    .map_err(|error| error.to_string())?;

    ensure_listing_column(&conn, "host_phone", "TEXT NOT NULL DEFAULT ''")?;
    ensure_listing_column(&conn, "student_accommodation", "INTEGER NOT NULL DEFAULT 0")?;
    Ok(())
}

pub fn cleanup_orphaned_images(state: &AppState) -> Result<(), String> {
    let conn = open_connection(&state.db_path)?;
    let mut stmt = conn
        .prepare("SELECT source FROM listing_images WHERE source_kind = 'local'")
        .map_err(|error| error.to_string())?;

    let referenced_paths = stmt
        .query_map([], |row| row.get::<_, String>(0))
        .map_err(|error| error.to_string())?
        .collect::<Result<HashSet<String>, _>>()
        .map_err(|error| error.to_string())?;

    if !state.images_dir.exists() {
        return Ok(());
    }

    for entry in fs::read_dir(&state.images_dir).map_err(|error| error.to_string())? {
        let entry = entry.map_err(|error| error.to_string())?;
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let candidate = path.to_string_lossy().into_owned();
        if !referenced_paths.contains(&candidate) {
            let _ = fs::remove_file(path);
        }
    }

    Ok(())
}

fn open_connection(db_path: &Path) -> Result<Connection, String> {
    let conn = Connection::open(db_path).map_err(|error| error.to_string())?;
    conn.execute_batch(
        "
        PRAGMA foreign_keys = ON;
        PRAGMA journal_mode = WAL;
        ",
    )
    .map_err(|error| error.to_string())?;
    Ok(conn)
}

fn ensure_listing_column(conn: &Connection, column_name: &str, definition: &str) -> Result<(), String> {
    let mut stmt = conn
        .prepare("PRAGMA table_info(listings)")
        .map_err(|error| error.to_string())?;

    let columns = stmt
        .query_map([], |row| row.get::<_, String>(1))
        .map_err(|error| error.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|error| error.to_string())?;

    if columns.iter().any(|column| column == column_name) {
        return Ok(());
    }

    conn.execute(
        &format!("ALTER TABLE listings ADD COLUMN {column_name} {definition}"),
        [],
    )
    .map_err(|error| error.to_string())?;

    Ok(())
}

fn map_listing_row(row: &Row<'_>) -> rusqlite::Result<AccommodationListing> {
    Ok(AccommodationListing {
        id: row.get("id")?,
        source_url: row.get("source_url")?,
        title: row.get("title")?,
        landlord_name: row.get("landlord_name")?,
        host_phone: row.get("host_phone")?,
        address_line: row.get("address_line")?,
        postal_code: row.get("postal_code")?,
        district: row.get("district")?,
        city: row.get("city")?,
        monthly_rent: row.get("monthly_rent")?,
        deposit: row.get("deposit")?,
        utilities_included: row.get::<_, i64>("utilities_included")? != 0,
        student_accommodation: row.get::<_, i64>("student_accommodation")? != 0,
        size_sqm: row.get("size_sqm")?,
        bedrooms: row.get("bedrooms")?,
        furnished: row.get::<_, i64>("furnished")? != 0,
        available_from: row.get("available_from")?,
        status: row.get("status")?,
        description: row.get("description")?,
        notes: row.get("notes")?,
        commute_notes: row.get("commute_notes")?,
        latitude: row.get("latitude")?,
        longitude: row.get("longitude")?,
        is_favorite: row.get::<_, i64>("is_favorite")? != 0,
        is_archived: row.get::<_, i64>("is_archived")? != 0,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
        images: Vec::new(),
        tags: Vec::new(),
        links: Vec::new(),
    })
}

fn populate_listing_children(conn: &Connection, listing: &mut AccommodationListing) -> Result<(), String> {
    listing.images = load_images(conn, listing.id)?;
    listing.tags = load_tags(conn, listing.id)?;
    listing.links = load_links(conn, listing.id)?;
    Ok(())
}

fn load_images(conn: &Connection, listing_id: i64) -> Result<Vec<ListingImage>, String> {
    let mut stmt = conn
        .prepare(
            "
            SELECT id, source_kind, source, caption, sort_order
            FROM listing_images
            WHERE listing_id = ?1
            ORDER BY sort_order ASC, id ASC
            ",
        )
        .map_err(|error| error.to_string())?;

    let rows = stmt
        .query_map(params![listing_id], |row| {
        Ok(ListingImage {
            id: row.get("id")?,
            source_kind: match row.get::<_, String>("source_kind")?.as_str() {
                "local" => ImageSourceKind::Local,
                _ => ImageSourceKind::Remote,
            },
            source: row.get("source")?,
            caption: row.get("caption")?,
            sort_order: row.get("sort_order")?,
        })
    })
        .map_err(|error| error.to_string())?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|error| error.to_string())
}

fn load_tags(conn: &Connection, listing_id: i64) -> Result<Vec<String>, String> {
    let mut stmt = conn
        .prepare(
            "
            SELECT tag
            FROM listing_tags
            WHERE listing_id = ?1
            ORDER BY sort_order ASC, id ASC
            ",
        )
        .map_err(|error| error.to_string())?;

    let rows = stmt
        .query_map(params![listing_id], |row| row.get::<_, String>(0))
        .map_err(|error| error.to_string())?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|error| error.to_string())
}

fn load_links(conn: &Connection, listing_id: i64) -> Result<Vec<ListingLink>, String> {
    let mut stmt = conn
        .prepare(
            "
            SELECT id, label, url, sort_order
            FROM listing_links
            WHERE listing_id = ?1
            ORDER BY sort_order ASC, id ASC
            ",
        )
        .map_err(|error| error.to_string())?;

    let rows = stmt
        .query_map(params![listing_id], |row| {
        Ok(ListingLink {
            id: row.get("id")?,
            label: row.get("label")?,
            url: row.get("url")?,
            sort_order: row.get("sort_order")?,
        })
    })
        .map_err(|error| error.to_string())?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|error| error.to_string())
}

fn replace_child_rows(
    tx: &rusqlite::Transaction<'_>,
    listing_id: i64,
    payload: &ListingSavePayload,
) -> Result<(), String> {
    tx.execute("DELETE FROM listing_images WHERE listing_id = ?1", params![listing_id])
        .map_err(|error| error.to_string())?;
    tx.execute("DELETE FROM listing_tags WHERE listing_id = ?1", params![listing_id])
        .map_err(|error| error.to_string())?;
    tx.execute("DELETE FROM listing_links WHERE listing_id = ?1", params![listing_id])
        .map_err(|error| error.to_string())?;

    let now = now_string();
    for (index, image) in payload.images.iter().enumerate() {
        tx.execute(
            "
            INSERT INTO listing_images (listing_id, source_kind, source, caption, sort_order, created_at)
            VALUES (?1, ?2, ?3, ?4, ?5, ?6)
            ",
            params![
                listing_id,
                image.source_kind.as_str(),
                image.source,
                image.caption.trim(),
                index as i64,
                now.as_str(),
            ],
        )
        .map_err(|error| error.to_string())?;
    }

    for (index, tag) in payload.tags.iter().enumerate() {
        let clean_tag = tag.trim();
        if clean_tag.is_empty() {
            continue;
        }
        tx.execute(
            "INSERT INTO listing_tags (listing_id, tag, sort_order) VALUES (?1, ?2, ?3)",
            params![listing_id, clean_tag, index as i64],
        )
        .map_err(|error| error.to_string())?;
    }

    for (index, link) in payload.links.iter().enumerate() {
        if link.url.trim().is_empty() {
            continue;
        }
        tx.execute(
            "
            INSERT INTO listing_links (listing_id, label, url, sort_order)
            VALUES (?1, ?2, ?3, ?4)
            ",
            params![listing_id, link.label.trim(), link.url.trim(), index as i64],
        )
        .map_err(|error| error.to_string())?;
    }

    Ok(())
}

fn load_listing_with_connection(conn: &Connection, id: i64) -> Result<AccommodationListing, String> {
    let mut listing = conn
        .query_row("SELECT * FROM listings WHERE id = ?1", params![id], map_listing_row)
        .optional()
        .map_err(|error| error.to_string())?
        .ok_or_else(|| "Listing not found.".to_string())?;

    populate_listing_children(conn, &mut listing)?;
    Ok(listing)
}

fn now_string() -> String {
    Utc::now().to_rfc3339()
}

fn sanitize_file_name(name: &str) -> String {
    let sanitized: String = name
        .chars()
        .map(|character| {
            if character.is_ascii_alphanumeric() || matches!(character, '.' | '_' | '-') {
                character
            } else {
                '-'
            }
        })
        .collect();

    let trimmed = sanitized.trim_matches('-');
    if trimmed.is_empty() {
        "image.bin".to_string()
    } else {
        trimmed.to_string()
    }
}

#[derive(serde::Deserialize)]
struct NominatimResponse {
    lat: String,
    lon: String,
    display_name: String,
}

pub fn list_listings(
    state: &AppState,
    filters: &ListingFiltersPayload,
) -> Result<Vec<AccommodationListing>, String> {
    let conn = open_connection(&state.db_path)?;
    let mut stmt = conn
        .prepare(
            "
            SELECT *
            FROM listings
            WHERE (:include_archived = 1 OR is_archived = 0)
              AND (:only_favorites = 0 OR is_favorite = 1)
              AND (
                :search = ''
                OR lower(title) LIKE '%' || lower(:search) || '%'
                OR lower(landlord_name) LIKE '%' || lower(:search) || '%'
                OR lower(address_line) LIKE '%' || lower(:search) || '%'
                OR lower(district) LIKE '%' || lower(:search) || '%'
                OR lower(notes) LIKE '%' || lower(:search) || '%'
              )
              AND (:status IS NULL OR status = :status)
              AND (:district IS NULL OR lower(district) = lower(:district))
              AND (:furnished IS NULL OR furnished = :furnished)
              AND (:min_price IS NULL OR monthly_rent >= :min_price)
              AND (:max_price IS NULL OR monthly_rent <= :max_price)
              AND (
                :availability_month IS NULL
                OR substr(available_from, 1, 7) = :availability_month
              )
            ORDER BY is_favorite DESC, is_archived ASC, updated_at DESC
            ",
        )
        .map_err(|error| error.to_string())?;

    let base_rows = stmt
        .query_map(
            named_params! {
                ":include_archived": filters.include_archived,
                ":only_favorites": filters.only_favorites,
                ":search": filters.search.as_str(),
                ":status": filters.status.as_deref(),
                ":district": filters.district.as_deref(),
                ":furnished": filters.furnished,
                ":min_price": filters.min_price,
                ":max_price": filters.max_price,
                ":availability_month": filters.availability_month.as_deref(),
            },
            map_listing_row,
        )
        .map_err(|error| error.to_string())?;

    let mut listings = Vec::new();
    for row in base_rows {
        let mut listing = row.map_err(|error| error.to_string())?;
        populate_listing_children(&conn, &mut listing)?;
        listings.push(listing);
    }

    Ok(listings)
}

pub fn load_listing(state: &AppState, id: i64) -> Result<AccommodationListing, String> {
    let conn = open_connection(&state.db_path)?;
    load_listing_with_connection(&conn, id)
}

pub fn save_listing(state: &AppState, payload: &ListingSavePayload) -> Result<AccommodationListing, String> {
    let mut conn = open_connection(&state.db_path)?;
    let now = now_string();
    let tx = conn.transaction().map_err(|error| error.to_string())?;

    let city = if payload.city.trim().is_empty() {
        "Rotterdam"
    } else {
        payload.city.trim()
    };

    let listing_id = if let Some(id) = payload.id {
        tx.execute(
            "
            UPDATE listings
            SET source_url = ?1,
                title = ?2,
                landlord_name = ?3,
                host_phone = ?4,
                address_line = ?5,
                postal_code = ?6,
                district = ?7,
                city = ?8,
                monthly_rent = ?9,
                deposit = ?10,
                utilities_included = ?11,
                student_accommodation = ?12,
                size_sqm = ?13,
                bedrooms = ?14,
                furnished = ?15,
                available_from = ?16,
                status = ?17,
                description = ?18,
                notes = ?19,
                commute_notes = ?20,
                latitude = ?21,
                longitude = ?22,
                is_favorite = ?23,
                updated_at = ?24
            WHERE id = ?25
            ",
            params![
                payload.source_url.trim(),
                payload.title.trim(),
                payload.landlord_name.trim(),
                payload.host_phone.trim(),
                payload.address_line.trim(),
                payload.postal_code.trim(),
                payload.district.trim(),
                city,
                payload.monthly_rent,
                payload.deposit,
                payload.utilities_included,
                payload.student_accommodation,
                payload.size_sqm,
                payload.bedrooms,
                payload.furnished,
                payload.available_from.trim(),
                payload.status.trim(),
                payload.description.trim(),
                payload.notes.trim(),
                payload.commute_notes.trim(),
                payload.latitude,
                payload.longitude,
                payload.is_favorite,
                now,
                id,
            ],
        )
        .map_err(|error| error.to_string())?;
        id
    } else {
        tx.execute(
            "
            INSERT INTO listings (
                source_url,
                title,
                landlord_name,
                host_phone,
                address_line,
                postal_code,
                district,
                city,
                monthly_rent,
                deposit,
                utilities_included,
                student_accommodation,
                size_sqm,
                bedrooms,
                furnished,
                available_from,
                status,
                description,
                notes,
                commute_notes,
                latitude,
                longitude,
                is_favorite,
                is_archived,
                created_at,
                updated_at
            )
            VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22, ?23, 0, ?24, ?24)
            ",
            params![
                payload.source_url.trim(),
                payload.title.trim(),
                payload.landlord_name.trim(),
                payload.host_phone.trim(),
                payload.address_line.trim(),
                payload.postal_code.trim(),
                payload.district.trim(),
                city,
                payload.monthly_rent,
                payload.deposit,
                payload.utilities_included,
                payload.student_accommodation,
                payload.size_sqm,
                payload.bedrooms,
                payload.furnished,
                payload.available_from.trim(),
                payload.status.trim(),
                payload.description.trim(),
                payload.notes.trim(),
                payload.commute_notes.trim(),
                payload.latitude,
                payload.longitude,
                payload.is_favorite,
                now,
            ],
        )
        .map_err(|error| error.to_string())?;
        tx.last_insert_rowid()
    };

    replace_child_rows(&tx, listing_id, payload)?;
    tx.commit().map_err(|error| error.to_string())?;
    load_listing(state, listing_id)
}

pub fn duplicate_listing(state: &AppState, id: i64) -> Result<AccommodationListing, String> {
    let original = load_listing(state, id)?;

    let payload = ListingSavePayload {
        id: None,
        source_url: original.source_url,
        title: format!("{} (Copy)", original.title),
        landlord_name: original.landlord_name,
        host_phone: original.host_phone,
        address_line: original.address_line,
        postal_code: original.postal_code,
        district: original.district,
        city: original.city,
        monthly_rent: original.monthly_rent,
        deposit: original.deposit,
        utilities_included: original.utilities_included,
        student_accommodation: original.student_accommodation,
        size_sqm: original.size_sqm,
        bedrooms: original.bedrooms,
        furnished: original.furnished,
        available_from: original.available_from,
        status: original.status,
        description: original.description,
        notes: original.notes,
        commute_notes: original.commute_notes,
        latitude: original.latitude,
        longitude: original.longitude,
        is_favorite: false,
        images: original
            .images
            .into_iter()
            .map(|mut image| {
                image.id = None;
                image
            })
            .collect(),
        tags: original.tags,
        links: original
            .links
            .into_iter()
            .map(|mut link| {
                link.id = None;
                link
            })
            .collect(),
    };

    save_listing(state, &payload)
}

pub fn archive_listing(state: &AppState, id: i64) -> Result<(), String> {
    set_archived_flag(state, id, true)
}

pub fn restore_listing(state: &AppState, id: i64) -> Result<(), String> {
    set_archived_flag(state, id, false)
}

pub fn set_favorite(state: &AppState, id: i64, is_favorite: bool) -> Result<(), String> {
    let conn = open_connection(&state.db_path)?;
    conn.execute(
        "UPDATE listings SET is_favorite = ?1, updated_at = ?2 WHERE id = ?3",
        params![is_favorite, now_string(), id],
    )
    .map_err(|error| error.to_string())?;
    Ok(())
}

pub fn hard_delete_listing(state: &AppState, id: i64) -> Result<(), String> {
    let mut conn = open_connection(&state.db_path)?;
    let image_paths = {
        let mut stmt = conn
            .prepare("SELECT source FROM listing_images WHERE listing_id = ?1 AND source_kind = 'local'")
            .map_err(|error| error.to_string())?;
        let rows = stmt
            .query_map(params![id], |row| row.get::<_, String>(0))
            .map_err(|error| error.to_string())?;
        rows.collect::<Result<Vec<_>, _>>()
            .map_err(|error| error.to_string())?
    };

    let tx = conn.transaction().map_err(|error| error.to_string())?;
    tx.execute("DELETE FROM listings WHERE id = ?1", params![id])
        .map_err(|error| error.to_string())?;
    tx.commit().map_err(|error| error.to_string())?;

    for path in image_paths {
        let remaining_references: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM listing_images WHERE source = ?1 AND source_kind = 'local'",
                params![path],
                |row| row.get(0),
            )
            .map_err(|error| error.to_string())?;

        if remaining_references == 0 {
            let candidate = PathBuf::from(path);
            if candidate.exists() {
                let _ = fs::remove_file(candidate);
            }
        }
    }

    Ok(())
}

pub fn upload_listing_image(
    state: &AppState,
    file_name: &str,
    bytes: &[u8],
) -> Result<ListingImage, String> {
    let clean_name = sanitize_file_name(file_name);
    let target = state
        .images_dir
        .join(format!("{}-{}", Uuid::new_v4(), clean_name));

    fs::write(&target, bytes).map_err(|error| error.to_string())?;

    Ok(ListingImage {
        id: None,
        source_kind: ImageSourceKind::Local,
        source: target.to_string_lossy().into_owned(),
        caption: String::new(),
        sort_order: 0,
    })
}

fn set_archived_flag(state: &AppState, id: i64, archived: bool) -> Result<(), String> {
    let conn = open_connection(&state.db_path)?;
    conn.execute(
        "UPDATE listings SET is_archived = ?1, updated_at = ?2 WHERE id = ?3",
        params![archived, now_string(), id],
    )
    .map_err(|error| error.to_string())?;
    Ok(())
}

pub async fn geocode_listing_address(query: &str) -> Result<Option<GeocodeResult>, String> {
    if query.trim().is_empty() {
        return Ok(None);
    }

    let client = reqwest::Client::new();
    let response = client
        .get("https://nominatim.openstreetmap.org/search")
        .header(
            reqwest::header::USER_AGENT,
            "RotterdamAccommodationTracker/0.1 (local desktop app)",
        )
        .query(&[
            ("q", query),
            ("format", "jsonv2"),
            ("limit", "1"),
            ("countrycodes", "nl"),
        ])
        .send()
        .await
        .map_err(|error| error.to_string())?;

    let results = response
        .json::<Vec<NominatimResponse>>()
        .await
        .map_err(|error| error.to_string())?;

    let Some(first) = results.into_iter().next() else {
        return Ok(None);
    };

    let latitude = first.lat.parse::<f64>().map_err(|error| error.to_string())?;
    let longitude = first.lon.parse::<f64>().map_err(|error| error.to_string())?;

    Ok(Some(GeocodeResult {
        latitude,
        longitude,
        display_name: first.display_name,
    }))
}
