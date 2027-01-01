use axum::{extract::{Path, Query, State}, http::{header, HeaderMap, HeaderValue, Method, StatusCode}, response::IntoResponse, routing::get, Json, Router};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{collections::HashMap, env, net::SocketAddr, sync::{Arc, Mutex}, time::{Duration, Instant}};
use tower_http::{cors::CorsLayer, trace::TraceLayer};

#[derive(Clone)] struct AppState { client: reqwest::Client, key: String, cache: Arc<Mutex<HashMap<String, (Instant, Value)>>> }
#[derive(Deserialize)] struct Search { q: String }
#[derive(Clone, Deserialize, Serialize)] struct Provider { name: String, url: String }
async fn tmdb(s: &AppState, path: String) -> Result<Value, (StatusCode, String)> {
    if let Some((at, value)) = s.cache.lock().unwrap().get(&path) { if at.elapsed() < Duration::from_secs(300) { return Ok(value.clone()); } }
    let url = format!("https://api.themoviedb.org/3{path}");
    let value = s.client.get(url).bearer_auth(&s.key).send().await.map_err(|_| (StatusCode::BAD_GATEWAY, "TMDB unavailable".into()))?.error_for_status().map_err(|_| (StatusCode::BAD_GATEWAY, "TMDB request failed".into()))?.json::<Value>().await.map_err(|_| (StatusCode::BAD_GATEWAY, "Invalid TMDB response".into()))?;
    let mut cache = s.cache.lock().unwrap();
    if cache.len() > 128 { cache.clear(); }
    cache.insert(path, (Instant::now(), value.clone()));
    Ok(value)
}
async fn health() -> impl IntoResponse { (StatusCode::OK, Json(json!({"status":"ok"}))) }
async fn home(State(s): State<AppState>) -> Result<(HeaderMap, Json<Value>), (StatusCode,String)> {
    let trending = tmdb(&s,"/trending/movie/day".into()).await?;
    let mut results = trending["results"].as_array().cloned().unwrap_or_default();
    results.truncate(10);
    let payload = json!({"trending":results});
    let mut headers = HeaderMap::new();
    headers.insert(header::CACHE_CONTROL, HeaderValue::from_static("public, max-age=300, s-maxage=600, stale-while-revalidate=3600"));
    Ok((headers, Json(payload)))
}
async fn catalog(State(s): State<AppState>) -> Result<Json<Value>, (StatusCode,String)> {
    let (today, popular, top) = tokio::try_join!(
        tmdb(&s,"/trending/movie/day".into()),
        tmdb(&s,"/movie/popular".into()),
        tmdb(&s,"/movie/top_rated".into())
    )?;
    let trim = |value: &Value| {
        let mut items = value["results"].as_array().cloned().unwrap_or_default();
        items.truncate(16);
        items
    };
    Ok(Json(json!({"today":trim(&today),"popular":trim(&popular),"top_rated":trim(&top)})))
}
async fn search(State(s): State<AppState>, Query(q): Query<Search>) -> Result<Json<Value>, (StatusCode,String)> {
    let q = q.q.trim(); if q.is_empty() || q.len() > 120 { return Err((StatusCode::BAD_REQUEST,"Provide a search query under 120 characters".into())); }
    Ok(Json(tmdb(&s,format!("/search/movie?query={}",urlencoding(q))).await?))
}
fn urlencoding(s:&str)->String { s.bytes().map(|b| if b.is_ascii_alphanumeric() || b"-_.~".contains(&b) {(b as char).to_string()} else {format!("%{b:02X}")}).collect() }
async fn movie(State(s): State<AppState>, Path(id): Path<u64>) -> Result<Json<Value>, (StatusCode,String)> { Ok(Json(tmdb(&s,format!("/movie/{id}?append_to_response=videos,credits" )).await?)) }
async fn providers(Path(_id): Path<u64>) -> Json<Vec<Provider>> {
    let items = env::var("PLAYBACK_PROVIDERS").ok().and_then(|v| serde_json::from_str::<Vec<Provider>>(&v).ok()).unwrap_or_default();
    Json(items.into_iter().filter(|p| p.name.len() <= 64 && p.url.starts_with("https://") && p.url.contains("{id}") && p.url.len() < 2048).collect())
}
#[tokio::main] async fn main() {
    tracing_subscriber::fmt().with_env_filter("info").init();
    let key = env::var("TMDB_API_KEY").expect("TMDB_API_KEY must be set");
    let s = AppState { client:reqwest::Client::builder().timeout(Duration::from_secs(8)).build().unwrap(), key, cache:Arc::new(Mutex::new(HashMap::new())) };
    let cors = CorsLayer::new().allow_origin(env::var("FRONTEND_ORIGIN").ok().and_then(|v|HeaderValue::from_str(&v).ok()).unwrap_or_else(||HeaderValue::from_static("*"))).allow_methods([Method::GET]).allow_headers([header::CONTENT_TYPE]);
    let app = Router::new().route("/health",get(health)).route("/api/home",get(home)).route("/api/catalog",get(catalog)).route("/api/search",get(search)).route("/api/movie/:id",get(movie)).route("/api/movie/:id/providers",get(providers)).layer(cors).layer(TraceLayer::new_for_http()).with_state(s);
    let addr:SocketAddr = format!("0.0.0.0:{}",env::var("PORT").unwrap_or_else(|_|"3000".into())).parse().unwrap();
    let listener=tokio::net::TcpListener::bind(addr).await.unwrap(); axum::serve(listener,app).await.unwrap();
}
