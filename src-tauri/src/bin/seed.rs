use rusqlite::{params, Connection};
use std::path::PathBuf;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let app_data = std::env::var("APPDATA")?;
    let db_path = PathBuf::from(app_data)
        .join("com.trbuz.rotterdamaccommodationtracker")
        .join("rotterdam-accommodation.sqlite");

    if !db_path.exists() {
        println!("Database not found at {:?}. Run the app first!", db_path);
        return Ok(());
    }

    let conn = Connection::open(db_path)?;
    
    // Check if we already have this listing
    let exists: i64 = conn.query_row(
        "SELECT COUNT(*) FROM listings WHERE title = ?",
        ["Erasmus University Studio - Markthal"],
        |row| row.get(0),
    )?;

    if exists > 0 {
        println!("Example listing already exists!");
        return Ok(());
    }

    let now = chrono::Utc::now().to_rfc3339();

    conn.execute(
        "INSERT INTO listings (
            title, source_url, landlord_name, address_line, postal_code, district, city,
            monthly_rent, deposit, utilities_included, size_sqm, bedrooms, furnished,
            available_from, status, description, notes, latitude, longitude,
            is_favorite, is_archived, created_at, updated_at
        ) VALUES (
            ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22, ?23
        )",
        params![
            "Erasmus University Studio - Markthal",
            "https://www.pararius.com/studio-for-rent/rotterdam/example-markthal",
            "Rotterdam Living B.V.",
            "Hoogstraat 126",
            "3011 PV",
            "Stadsdriehoek",
            "Rotterdam",
            1250.0,
            2500.0,
            1, // Utilities included
            35.0,
            1, // Bedrooms
            1, // Furnished
            "2026-04-01",
            "interested",
            "Modern studio right next to the famous Markthal. High ceilings and large windows with city view.",
            "Contacted via website, waiting for viewing slot on Saturday.",
            51.9202,
            4.4870,
            1, // Favorite
            0, // Not archived
            &now,
            &now,
        ],
    )?;

    let listing_id = conn.last_insert_rowid();

    conn.execute(
        "INSERT INTO listing_tags (listing_id, tag) VALUES (?1, ?2), (?1, ?3), (?1, ?4)",
        params![listing_id, "Central", "Close to Uni", "Great View"],
    )?;

    conn.execute(
        "INSERT INTO listing_links (listing_id, label, url) VALUES (?1, ?2, ?3)",
        params![listing_id, "Official Website", "https://markthal.nl"],
    )?;

    println!("Successfully added example listing: Erasmus University Studio - Markthal");
    Ok(())
}
