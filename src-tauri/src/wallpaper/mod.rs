//! Live wallpaper host: a borderless webview window placed behind the desktop icons.
//!
//! The on/off choice is kept in `<app config dir>/wallpaper.json` so it is known at
//! startup, before any webview runs. While the window exists, a watcher thread keeps it
//! attached (Explorer restarts), sized to the primary monitor, and tells the page when
//! the desktop is covered so the globe stops rendering.

#[cfg(windows)]
mod desktop;

use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

pub const LABEL: &str = "wallpaper";
/// Sent to the wallpaper page with `true` (desktop visible) or `false` (covered).
pub const VISIBILITY_EVENT: &str = "wallpaper-visibility";

/// The only window allowed to turn the wallpaper on or off.
const CONTROLLER: &str = "main";

/// Latest visibility, for a page that loads after the last event.
static DESKTOP_VISIBLE: AtomicBool = AtomicBool::new(true);

/// Run number of the current wallpaper window, bumped by every open and close. A watcher
/// works only while it holds this lock and the number is still its own, so after a window
/// is replaced (even one that reuses the same HWND) its old watcher can no longer act.
static RUN: Mutex<u64> = Mutex::new(0);

/// Enable and disable run one at a time, so the window and the saved setting agree.
static SWITCH: Mutex<()> = Mutex::new(());

fn next_run() -> u64 {
    let mut run = RUN.lock().unwrap_or_else(|e| e.into_inner());
    *run += 1;
    *run
}

fn check_caller(window: &WebviewWindow) -> Result<(), String> {
    if window.label() == CONTROLLER {
        Ok(())
    } else {
        Err(format!("the wallpaper can only be switched from the {CONTROLLER} window"))
    }
}

#[derive(Default, Serialize, Deserialize)]
struct Config {
    enabled: bool,
}

fn config_path(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join("wallpaper.json"))
}

pub fn is_enabled(app: &AppHandle) -> bool {
    config_path(app)
        .and_then(|p| std::fs::read_to_string(p).ok())
        .and_then(|s| serde_json::from_str::<Config>(&s).ok())
        .is_some_and(|c| c.enabled)
}

fn save_enabled(app: &AppHandle, enabled: bool) -> Result<(), String> {
    let path = config_path(app).ok_or("no app config dir")?;
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    std::fs::write(path, serde_json::to_string(&Config { enabled }).unwrap()).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn wallpaper_status(app: AppHandle) -> bool {
    app.get_webview_window(LABEL).is_some()
}

/// Whether the desktop behind the icons is currently on screen (not covered).
#[tauri::command]
pub fn wallpaper_desktop_visible() -> bool {
    DESKTOP_VISIBLE.load(Ordering::Relaxed)
}

/// Saves "on", then opens the wallpaper; if opening fails the setting goes back to "off".
#[tauri::command]
pub async fn wallpaper_enable(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    check_caller(&window)?;
    let _switch = SWITCH.lock().unwrap_or_else(|e| e.into_inner());
    save_enabled(&app, true)?;
    open(&app).inspect_err(|_| {
        let _ = save_enabled(&app, false);
    })
}

/// Closes the wallpaper, then saves "off" (only once it is really gone).
#[tauri::command]
pub async fn wallpaper_disable(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    check_caller(&window)?;
    let _switch = SWITCH.lock().unwrap_or_else(|e| e.into_inner());
    close(&app)?;
    save_enabled(&app, false)
}

/// Removes the wallpaper window; Windows repaints the normal wallpaper.
pub fn close(app: &AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(LABEL) {
        next_run();
        window.destroy().map_err(|e| e.to_string())?;
        #[cfg(windows)]
        desktop::repaint_wallpaper();
    }
    Ok(())
}

/// Opens the wallpaper window on the primary monitor and attaches it to the desktop layer.
pub fn open(app: &AppHandle) -> Result<(), String> {
    if app.get_webview_window(LABEL).is_some() {
        return Ok(());
    }
    let window = WebviewWindowBuilder::new(app, LABEL, WebviewUrl::App("wallpaper.html".into()))
        .title("RaceOrbit wallpaper")
        .decorations(false)
        .skip_taskbar(true)
        .focused(false)
        .resizable(false)
        .shadow(false)
        .visible(false)
        .background_color(tauri::window::Color(5, 7, 10, 255))
        .build()
        .map_err(|e| e.to_string())?;

    #[cfg(windows)]
    {
        use windows::Win32::Foundation::HWND;
        let hwnd = match window.hwnd() {
            Ok(h) => HWND(h.0 as _),
            Err(e) => {
                // Same as a failed attach: leave no hidden, unattached window registered.
                let _ = window.destroy();
                return Err(e.to_string());
            }
        };
        let screen = desktop::primary_rect();
        let run = next_run();
        let layout = match desktop::attach(hwnd, screen) {
            Ok(layout) => layout,
            Err(e) => {
                // Leave nothing registered, so the next enable starts from scratch.
                let _ = window.destroy();
                return Err(e);
            }
        };
        eprintln!("[wallpaper] attached, layout {layout:?}, screen {screen:?}");
        watch(app.clone(), hwnd.0 as isize, run);
    }
    #[cfg(not(windows))]
    let _ = window;
    Ok(())
}

/// Once a second while its run is current: re-attach after Explorer restarts or a failed
/// attempt, follow primary-monitor size changes, and report whether the desktop is covered.
#[cfg(windows)]
fn watch(app: AppHandle, raw: isize, run: u64) {
    use windows::Win32::Foundation::HWND;
    std::thread::spawn(move || {
        let hwnd = HWND(raw as _);
        let mut screen = desktop::primary_rect();
        // False after a failed attempt (e.g. re-parented but not resized): retried every tick.
        let mut placed = true;
        let mut visible: Option<bool> = None;
        loop {
            std::thread::sleep(Duration::from_secs(1));
            let current = RUN.lock().unwrap_or_else(|e| e.into_inner());
            if *current != run {
                return;
            }
            let Some(window) = app.get_webview_window(LABEL) else { return };
            let now = desktop::primary_rect();
            if !placed || !desktop::is_attached(hwnd) || now != screen {
                match desktop::attach(hwnd, now) {
                    Ok(layout) => {
                        screen = now;
                        placed = true;
                        eprintln!("[wallpaper] re-attached, layout {layout:?}, screen {screen:?}");
                    }
                    Err(e) => {
                        placed = false;
                        eprintln!("[wallpaper] re-attach failed: {e}");
                    }
                }
            }
            let shown = !desktop::is_covered(screen);
            if visible != Some(shown) {
                visible = Some(shown);
                DESKTOP_VISIBLE.store(shown, Ordering::Relaxed);
                let _ = window.emit_to(LABEL, VISIBILITY_EVENT, shown);
            }
            drop(current);
        }
    });
}
