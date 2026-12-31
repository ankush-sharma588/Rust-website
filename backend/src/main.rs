use axum::{routing::get_service, Router};
use std::net::SocketAddr;
use tower_http::services::ServeDir;

#[tokio::main]
async fn main() {
    // Serve files from the frontend directory
    let app = Router::new().nest_service(
        "/",
        get_service(ServeDir::new("backend/frontend").append_index_html_on_directories(true))
            .handle_error(|error| async move {
                (
                    axum::http::StatusCode::INTERNAL_SERVER_ERROR,
                    format!("Unhandled internal error: {error}"),
                )
            }),
    );

    let addr = SocketAddr::from(([0, 0, 0, 0], 3000));
    println!("Serving on {}", addr);
    axum::Server::bind(&addr)
        .serve(app.into_make_service())
        .await
        .unwrap();
}
