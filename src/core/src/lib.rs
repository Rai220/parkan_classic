//! One instance per worker. Starting a new campaign creates a fresh worker.
mod classic;
mod cpu;
#[allow(dead_code)]
mod original;
#[allow(dead_code)]
mod starfield;
use anyhow::{Context, Result, ensure};
use classic::Game;
use std::{cell::RefCell, collections::HashMap};
#[link(wasm_import_module = "env")]
unsafe extern "C" {
    fn report(kind: u32, ptr: *const u8, len: usize);
    fn put_slot(path: *const u8, len: usize, p: *const u8, n: usize);
}
fn send(kind: u32, s: &str) {
    unsafe { report(kind, s.as_ptr(), s.len()) }
}
#[derive(Default)]
struct Session {
    staging: Vec<u8>,
    files: HashMap<String, Vec<u8>>,
    parts: Vec<(String, Vec<u8>)>,
    game: Option<Game>,
    rgba: Vec<u32>,
}
thread_local! {static SESSION:RefCell<Session>=RefCell::new(Session::default());}
fn run(f: impl FnOnce(&mut Session) -> Result<u32>) -> u32 {
    SESSION.with_borrow_mut(|s| match f(s) {
        Ok(n) => n,
        Err(e) => {
            send(0, &format!("{e:#}"));
            u32::MAX
        }
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn stage(n: usize) -> *mut u8 {
    SESSION.with_borrow_mut(|s| {
        s.staging.resize(n, 0);
        s.staging.as_mut_ptr()
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn add_file(name: usize) -> u32 {
    run(|s| {
        let data = std::mem::take(&mut s.staging);
        let key = std::str::from_utf8(&data[..name])?.to_ascii_uppercase();
        ensure!(key.len() < 96 && !key.contains(".."), "invalid asset");
        let mut bytes = data;
        bytes.copy_within(name.., 0);
        bytes.truncate(bytes.len() - name);
        // After boot, stage the next save list separately from live assets.
        if let Some(g) = &mut s.game
            && !key.contains(".SAV/")
        {
            g.supply(key, bytes)?;
        } else if key.ends_with(".PART") {
            s.parts.push((key, bytes));
        } else {
            s.files.insert(key, bytes);
        }
        Ok(0)
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn replace_saves() -> u32 {
    run(|s| {
        let g = s.game.as_mut().context("No game")?;
        g.replace_saves(std::mem::take(&mut s.files));
        Ok(0)
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn start(seed: u32, load: u32) -> u32 {
    std::panic::set_hook(Box::new(|p| send(0, &p.to_string())));
    let created = run(|s| {
        let mut game = Game::new(std::mem::take(&mut s.files), seed)?;
        for (key, bytes) in std::mem::take(&mut s.parts) {
            game.supply(key, bytes)?;
        }
        s.game = Some(game);
        s.rgba = vec![0; 640 * 480];
        send(1, "modules");
        Ok(0)
    });
    if created == 0 { boot(load) } else { created }
}
/// Boots the game. Then 1 opens the saved-game browser, 2 the snapshot.
/// Returns 1 if a library record is missing (see report 5). Supply it and
/// repeat the call.
#[unsafe(no_mangle)]
pub extern "C" fn boot(load: u32) -> u32 {
    game(|g| {
        let done = g.boot()?
            && match load {
                0 => true,
                2 => g.open_autosave()?,
                _ => g.open_load_slots()?,
            };
        Ok(!done as u32)
    })
}
fn game(f: impl FnOnce(&mut Game) -> Result<u32>) -> u32 {
    run(|s| f(s.game.as_mut().context("No game")?))
}
#[unsafe(no_mangle)]
pub extern "C" fn step() -> u32 {
    game(|g| {
        g.tick()?;
        g.sync_web();
        Ok(0)
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn message(msg: u32, a: u32, b: u32) -> u32 {
    game(|g| {
        g.messages.push_back([msg, a, b]);
        Ok(0)
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn action(cmd: u32, a: u32, b: u32) -> u32 {
    game(|g| g.action(cmd, a, b))
}
#[unsafe(no_mangle)]
pub extern "C" fn state() -> u32 {
    game(Game::state)
}
/// FSIN, FCOS and FPATAN for web/aot.js. The Rust library and the CPU emulator
/// both use the musl algorithms, so the results are the same to the last bit.
#[unsafe(no_mangle)]
pub extern "C" fn x87(op: u32, x: f64, y: f64) -> f64 {
    match op {
        1 | 2 if x.abs() > 9223372036854775808.0 => x,
        1 => x.sin(),
        2 => x.cos(),
        _ => x.atan2(y),
    }
}
#[unsafe(no_mangle)]
pub extern "C" fn pixels(cursor: u32) -> u32 {
    run(|s| {
        let g = s.game.as_ref().context("No game")?;
        if cursor == 0 {
            // Reference capture uses the classic framebuffer without a cursor.
            for (out, pixel) in s.rgba.iter_mut().zip(&g.pixels) {
                *out = pixel.swap_bytes() >> 8;
            }
        } else if !g.has_cursor()? {
            return Ok(g.pixels.as_ptr() as u32);
        } else {
            s.rgba.copy_from_slice(&g.pixels);
            g.draw_cursor(&mut s.rgba)?;
        }
        Ok(s.rgba.as_ptr() as u32)
    })
}
