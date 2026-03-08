#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod db;
mod models;

use std::fs;

use db::AppState;
use models::{GeocodeInput, ListingFiltersPayload, ListingImage, ListingSavePayload};
use tauri::{Manager, State};

#[tauri::command]
fn list_listings(
    state: State<'_, AppState>,
    filters: ListingFiltersPayload,
) -> Result<Vec<models::AccommodationListing>, String> {
    db::list_listings(&state, &filters)
}

#[tauri::command]
fn save_listing(
    state: State<'_, AppState>,
    payload: ListingSavePayload,
) -> Result<models::AccommodationListing, String> {
    db::save_listing(&state, &payload)
}

#[tauri::command]
fn duplicate_listing(
    state: State<'_, AppState>,
    id: i64,
) -> Result<models::AccommodationListing, String> {
    db::duplicate_listing(&state, id)
}

#[tauri::command]
fn archive_listing(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    db::archive_listing(&state, id)
}

#[tauri::command]
fn restore_listing(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    db::restore_listing(&state, id)
}

#[tauri::command]
fn hard_delete_listing(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    db::hard_delete_listing(&state, id)
}

#[tauri::command]
fn set_favorite(
    state: State<'_, AppState>,
    id: i64,
    is_favorite: bool,
) -> Result<(), String> {
    db::set_favorite(&state, id, is_favorite)
}

#[tauri::command]
fn upload_listing_image(
    state: State<'_, AppState>,
    file_name: String,
    bytes: Vec<u8>,
) -> Result<ListingImage, String> {
    db::upload_listing_image(&state, &file_name, &bytes)
}

#[tauri::command]
async fn geocode_address(input: GeocodeInput) -> Result<Option<models::GeocodeResult>, String> {
    let query = [
        input.address_line.trim(),
        input.postal_code.trim(),
        input.district.trim(),
        input.city.trim(),
        "Netherlands",
    ]
    .into_iter()
    .filter(|part| !part.is_empty())
    .collect::<Vec<_>>()
    .join(", ");

    db::geocode_listing_address(&query).await
}

#[tauri::command]
fn open_external(url: String) -> Result<(), String> {
    if url.trim().is_empty() {
        return Ok(());
    }
    open::that_detached(url).map_err(|error| error.to_string())
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let app_data_dir = app.path().app_data_dir()?;
            fs::create_dir_all(&app_data_dir)?;
            let images_dir = app_data_dir.join("images");
            fs::create_dir_all(&images_dir)?;
            let db_path = app_data_dir.join("rotterdam-accommodation.sqlite");

            db::init_database(&db_path).map_err(std::io::Error::other)?;
            let state = AppState { db_path, images_dir };
            db::cleanup_orphaned_images(&state).map_err(std::io::Error::other)?;
            app.manage(state);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_listings,
            save_listing,
            duplicate_listing,
            archive_listing,
            restore_listing,
            hard_delete_listing,
            set_favorite,
            upload_listing_image,
            geocode_address,
            open_external
        ])
        .run(tauri::generate_context!())
        .expect("failed to run Tauri application");
}
