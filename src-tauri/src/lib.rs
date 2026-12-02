//! Native shell. Kept intentionally thin for the prototype: window creation only.
//! Future native work (wallpaper host, tray, autostart, multi-monitor) lives here.

mod wallpaper;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // News RSS feeds send no CORS headers, so the webview fetches them through Rust.
        .plugin(tauri_plugin_http::init())
        // Opens news articles in the system browser.
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            wallpaper::wallpaper_status,
            wallpaper::wallpaper_enable,
            wallpaper::wallpaper_disable,
            wallpaper::wallpaper_desktop_visible,
        ])
        .setup(|app| {
            if std::env::args().any(|a| a == "--wallpaper") || wallpaper::is_enabled(app.handle()) {
                if let Err(e) = wallpaper::open(app.handle()) {
                    eprintln!("[wallpaper] {e}");
                }
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running RaceOrbit");
}
