//! Native shell. Kept intentionally thin for the prototype: window creation only.
//! Future native work (wallpaper host, tray, autostart, multi-monitor) lives here.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running RaceOrbit");
}
