//! Places a window in the desktop layer: above the static wallpaper, below the icons.
//!
//! Explorer creates that layer when Progman receives the undocumented message 0x052C.
//! Two layouts exist:
//! - Classic (before Windows 11 24H2): a top-level WorkerW is spawned behind the
//!   top-level window that holds `SHELLDLL_DefView` (the icons); we parent to it.
//! - Raised desktop (24H2 and later): `SHELLDLL_DefView` and a WorkerW are children of
//!   Progman; we parent to Progman and sit between the icons and the WorkerW.

use windows::core::{w, BOOL};
use windows::Win32::Foundation::{HWND, LPARAM, RECT, WPARAM};
use windows::Win32::Foundation::POINT;
use windows::Win32::Graphics::Gdi::{
    GetMonitorInfoW, MapWindowPoints, MonitorFromPoint, MonitorFromWindow, MONITORINFO, MONITOR_DEFAULTTONULL,
    MONITOR_DEFAULTTOPRIMARY,
};
use windows::Win32::UI::WindowsAndMessaging::{
    EnumWindows, FindWindowExW, FindWindowW, GetAncestor, GetClassNameW, GetForegroundWindow, GetWindowLongPtrW,
    GetWindowRect, IsIconic, IsWindow, IsWindowVisible, IsZoomed, SendMessageTimeoutW, SetParent, SetWindowLongPtrW,
    SetWindowPos, SystemParametersInfoW, GA_PARENT, GWL_STYLE, SMTO_NORMAL, SPIF_SENDCHANGE, SPI_GETDESKWALLPAPER,
    SPI_SETDESKWALLPAPER, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_SHOWWINDOW, SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS,
    WS_CAPTION, WS_CHILD, WS_POPUP, WS_THICKFRAME,
};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Layout {
    Classic,
    Raised,
}

fn find_child(parent: Option<HWND>, after: Option<HWND>, class: windows::core::PCWSTR) -> Option<HWND> {
    unsafe { FindWindowExW(parent, after, class, None) }.ok().filter(|h| !h.is_invalid())
}

/// Classic layout: the top-level WorkerW right after the window holding the icons.
fn classic_worker() -> Option<HWND> {
    unsafe extern "system" fn visit(top: HWND, out: LPARAM) -> BOOL {
        if find_child(Some(top), None, w!("SHELLDLL_DefView")).is_some() {
            if let Some(worker) = find_child(None, Some(top), w!("WorkerW")) {
                unsafe { *(out.0 as *mut Option<HWND>) = Some(worker) };
                return BOOL(0);
            }
        }
        BOOL(1)
    }
    let mut found: Option<HWND> = None;
    // EnumWindows reports an error when the callback stops early; `found` tells us the outcome.
    let _ = unsafe { EnumWindows(Some(visit), LPARAM(&mut found as *mut _ as isize)) };
    found
}

/// Makes `hwnd` a borderless child of the desktop layer covering `screen` (physical pixels).
pub fn attach(hwnd: HWND, screen: RECT) -> Result<Layout, String> {
    let progman = unsafe { FindWindowW(w!("Progman"), None) }.map_err(|e| format!("Progman not found: {e}"))?;
    // Ask Explorer to create the wallpaper layer (no-op if it exists).
    unsafe { SendMessageTimeoutW(progman, 0x052C, WPARAM(0xD), LPARAM(1), SMTO_NORMAL, 1000, None) };

    let (layout, parent) = match find_child(Some(progman), None, w!("SHELLDLL_DefView")) {
        Some(_) => (Layout::Raised, progman),
        None => (Layout::Classic, classic_worker().ok_or("desktop WorkerW not found")?),
    };

    unsafe {
        let style = GetWindowLongPtrW(hwnd, GWL_STYLE) as u32;
        let style = (style & !(WS_POPUP.0 | WS_CAPTION.0 | WS_THICKFRAME.0)) | WS_CHILD.0;
        SetWindowLongPtrW(hwnd, GWL_STYLE, style as isize);
        SetParent(hwnd, Some(parent)).map_err(|e| format!("SetParent failed: {e}"))?;

        // Child coordinates are relative to the parent, whose origin is the virtual screen's.
        let mut pts = [screen];
        MapWindowPoints(None, Some(parent), std::slice::from_raw_parts_mut(pts.as_mut_ptr().cast(), 2));
        let r = pts[0];

        // Raised: directly below the icons (insert after DefView); the static WorkerW stays below us.
        let after = match layout {
            Layout::Raised => find_child(Some(progman), None, w!("SHELLDLL_DefView")),
            Layout::Classic => None,
        };
        SetWindowPos(hwnd, after, r.left, r.top, r.right - r.left, r.bottom - r.top, SWP_NOACTIVATE | SWP_SHOWWINDOW)
            .map_err(|e| format!("SetWindowPos failed: {e}"))?;
        if layout == Layout::Raised {
            if let Some(worker) = find_child(Some(progman), None, w!("WorkerW")) {
                let _ = SetWindowPos(worker, Some(hwnd), 0, 0, 0, 0, SWP_NOACTIVATE | SWP_NOMOVE | SWP_NOSIZE);
            }
        }
    }
    Ok(layout)
}

/// Bounds of the primary monitor in physical screen pixels.
pub fn primary_rect() -> RECT {
    let mut info = MONITORINFO { cbSize: size_of::<MONITORINFO>() as u32, ..Default::default() };
    unsafe {
        let monitor = MonitorFromPoint(POINT { x: 0, y: 0 }, MONITOR_DEFAULTTOPRIMARY);
        let _ = GetMonitorInfoW(monitor, &mut info);
    }
    info.rcMonitor
}

fn class_of(hwnd: HWND) -> String {
    let mut buf = [0u16; 64];
    let n = unsafe { GetClassNameW(hwnd, &mut buf) };
    String::from_utf16_lossy(&buf[..n.max(0) as usize])
}

/// Still a child of a live desktop layer (false after Explorer restarts).
pub fn is_attached(hwnd: HWND) -> bool {
    let parent = unsafe { GetAncestor(hwnd, GA_PARENT) };
    if parent.is_invalid() || !unsafe { IsWindow(Some(parent)) }.as_bool() {
        return false;
    }
    match class_of(parent).as_str() {
        "Progman" => true,
        "WorkerW" => unsafe { IsWindowVisible(parent) }.as_bool(),
        _ => false,
    }
}

/// The foreground window hides the primary monitor: maximised on it, or covering it (full screen).
pub fn is_covered(screen: RECT) -> bool {
    let fg = unsafe { GetForegroundWindow() };
    if fg.is_invalid() || unsafe { IsIconic(fg) }.as_bool() {
        return false;
    }
    if matches!(class_of(fg).as_str(), "Progman" | "WorkerW" | "Shell_TrayWnd" | "Shell_SecondaryTrayWnd") {
        return false;
    }
    let primary = unsafe { MonitorFromPoint(POINT { x: screen.left, y: screen.top }, MONITOR_DEFAULTTOPRIMARY) };
    if unsafe { MonitorFromWindow(fg, MONITOR_DEFAULTTONULL) } != primary {
        return false;
    }
    if unsafe { IsZoomed(fg) }.as_bool() {
        return true;
    }
    let mut r = RECT::default();
    unsafe { GetWindowRect(fg, &mut r) }.is_ok()
        && r.left <= screen.left
        && r.top <= screen.top
        && r.right >= screen.right
        && r.bottom >= screen.bottom
}

/// Re-applies the user's current static wallpaper so no frame of ours is left behind.
pub fn repaint_wallpaper() {
    let mut path = [0u16; 260];
    unsafe {
        if SystemParametersInfoW(SPI_GETDESKWALLPAPER, path.len() as u32, Some(path.as_mut_ptr().cast()), SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS(0)).is_ok() {
            let _ = SystemParametersInfoW(SPI_SETDESKWALLPAPER, 0, Some(path.as_mut_ptr().cast()), SPIF_SENDCHANGE);
        }
    }
}
