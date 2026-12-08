//! Native shell. Kept intentionally thin for the prototype: window creation only.
//! Future native work (wallpaper host, tray, autostart, multi-monitor) lives here.

mod wallpaper;

use tauri::{AppHandle, Manager, WebviewWindowBuilder};

/// A second launch shows the running app instead of starting another copy. With the live
/// wallpaper on, closing the main window leaves the process running for the wallpaper, so the
/// window may be gone: rebuild it from its config.
fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
        return;
    }
    let Some(config) = app.config().app.windows.iter().find(|w| w.label == "main") else { return };
    match WebviewWindowBuilder::from_config(app, config).and_then(|b| b.build()) {
        Ok(window) => {
            let _ = window.set_focus();
        }
        Err(e) => eprintln!("[main] could not reopen the window: {e}"),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Registered first, so a second launch exits before it opens anything.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show_main(app)))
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
