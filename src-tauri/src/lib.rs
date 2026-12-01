//! Native shell. Kept intentionally thin for the prototype: window creation only.
//! Future native work (wallpaper host, tray, autostart, multi-monitor) lives here.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // News RSS feeds send no CORS headers, so the webview fetches them through Rust.
        .plugin(tauri_plugin_http::init())
        // Opens news articles in the system browser.
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("error while running RaceOrbit");
}
