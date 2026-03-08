use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AccommodationListing {
    pub id: i64,
    pub source_url: String,
    pub title: String,
    pub landlord_name: String,
    pub host_phone: String,
    pub address_line: String,
    pub postal_code: String,
    pub district: String,
    pub city: String,
    pub monthly_rent: Option<f64>,
    pub deposit: Option<f64>,
    pub utilities_included: bool,
    pub student_accommodation: bool,
    pub size_sqm: Option<f64>,
    pub bedrooms: Option<i64>,
    pub furnished: bool,
    pub available_from: String,
    pub status: String,
    pub description: String,
    pub notes: String,
    pub commute_notes: String,
    pub latitude: Option<f64>,
    pub longitude: Option<f64>,
    pub is_favorite: bool,
    pub is_archived: bool,
    pub created_at: String,
    pub updated_at: String,
    pub images: Vec<ListingImage>,
    pub tags: Vec<String>,
    pub links: Vec<ListingLink>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ListingSavePayload {
    pub id: Option<i64>,
    pub source_url: String,
    pub title: String,
    pub landlord_name: String,
    pub host_phone: String,
    pub address_line: String,
    pub postal_code: String,
    pub district: String,
    pub city: String,
    pub monthly_rent: Option<f64>,
    pub deposit: Option<f64>,
    pub utilities_included: bool,
    pub student_accommodation: bool,
    pub size_sqm: Option<f64>,
    pub bedrooms: Option<i64>,
    pub furnished: bool,
    pub available_from: String,
    pub status: String,
    pub description: String,
    pub notes: String,
    pub commute_notes: String,
    pub latitude: Option<f64>,
    pub longitude: Option<f64>,
    pub is_favorite: bool,
    pub images: Vec<ListingImage>,
    pub tags: Vec<String>,
    pub links: Vec<ListingLink>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ListingFiltersPayload {
    pub search: String,
    pub status: Option<String>,
    pub district: Option<String>,
    pub furnished: Option<bool>,
    pub min_price: Option<f64>,
    pub max_price: Option<f64>,
    pub availability_month: Option<String>,
    pub include_archived: bool,
    pub only_favorites: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ListingLink {
    pub id: Option<i64>,
    pub label: String,
    pub url: String,
    pub sort_order: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ListingImage {
    pub id: Option<i64>,
    pub source_kind: ImageSourceKind,
    pub source: String,
    pub caption: String,
    pub sort_order: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ImageSourceKind {
    Local,
    Remote,
}

impl ImageSourceKind {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Local => "local",
            Self::Remote => "remote",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GeocodeInput {
    pub address_line: String,
    pub postal_code: String,
    pub district: String,
    pub city: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GeocodeResult {
    pub latitude: f64,
    pub longitude: f64,
    pub display_name: String,
}
