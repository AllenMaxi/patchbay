#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::process::{Child, Command};
use std::sync::Mutex;
use tauri::Manager;

struct ServerState(Mutex<Option<Child>>);

#[tauri::command]
fn desktop_runtime_info() -> serde_json::Value {
    serde_json::json!({
        "runtime": "tauri-rust",
        "os": std::env::consts::OS,
        "arch": std::env::consts::ARCH
    })
}

fn main() {
    tauri::Builder::default()
        .manage(ServerState(Mutex::new(None)))
        .invoke_handler(tauri::generate_handler![desktop_runtime_info])
        .setup(|app| {
            // In production builds, launch the local Next.js server strictly bound to 127.0.0.1
            #[cfg(not(debug_assertions))]
            {
                if let Ok(child) = Command::new("npx")
                    .args(["next", "start", "-H", "127.0.0.1", "-p", "3000"])
                    .spawn()
                {
                    let state = app.state::<ServerState>();
                    if let Ok(mut guard) = state.0.lock() {
                        *guard = Some(child);
                    }
                }
            }
            let _ = app;
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Destroyed = event {
                let state = window.state::<ServerState>();
                if let Ok(mut guard) = state.0.lock() {
                    if let Some(mut child) = guard.take() {
                        let _ = child.kill();
                    }
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Patchbay Tauri desktop app");
}
