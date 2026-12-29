//! Browser implementation of the Win32 host used by Parkan Classic.
use crate::cpu::{Cpu, Reg as R};
use anyhow::{Context, Result, bail, ensure};
use sha2::{Digest, Sha256};
use std::{
    collections::{BTreeMap, HashMap, VecDeque},
    path::Path,
};
mod archive;
mod cursor;
mod effects;
mod files;
mod music;
mod saves;
mod services;
const RETURN: u32 = 0xd00000;
const STACK: u32 = 0xbf0000;
const EXE: u32 = 0x400000;
const NGI: u32 = 0x10000000;
pub struct Game {
    saves: saves::State,
    dirty_slots: u16,
    effects: effects::Effects,
    dialog: Option<String>,
    interactive_dialogs: bool,
    pub(crate) cabin_click: Option<u8>,
    pending: Option<u32>,
    need_files: bool,
    awaiting_library: bool,
    stage: usize,
    slot_step: u32,
    menu_row: Option<u32>,
    loader_entries: HashMap<u32, u32>,
    archives: HashMap<String, archive::Archive>,
    pause_call: bool,
    live: bool,
    pub music: music::Music,
    cursor: u32,
    pub mouse: (i32, i32),
    cpu: Cpu,
    modules: HashMap<String, u32>,
    exports: HashMap<(u32, String), u32>,
    resources: HashMap<(u32, u32, u32), u32>,
    services: HashMap<u32, String>,
    startup: Vec<(u32, u32)>,
    heap: u32,
    sizes: HashMap<u32, u32>,
    free: BTreeMap<u32, Vec<u32>>,
    tls: Vec<u32>,
    handles: HashMap<u32, (String, usize)>,
    next: u32,
    files: HashMap<String, Vec<u8>>,
    pub pixels: Vec<u32>,
    indices: Vec<u8>,
    pub clock: u32,
    pub quit: bool,
    trace: bool,
    pub messages: VecDeque<[u32; 3]>,
    pub videos: VecDeque<String>,
    history: VecDeque<String>,
}
impl Game {
    fn interior(key: &str) -> bool {
        include_str!("interior.txt").lines().any(|name| name == key)
    }
    pub fn new(files: HashMap<String, Vec<u8>>, seed: u32) -> Result<Self> {
        let cpu = Cpu;
        let mut g = Self {
            saves: Default::default(),
            dirty_slots: 0,
            effects: Default::default(),
            dialog: None,
            interactive_dialogs: true,
            cabin_click: None,
            pending: None,
            need_files: false,
            awaiting_library: false,
            stage: 0,
            slot_step: 0,
            menu_row: None,
            loader_entries: Default::default(),
            archives: Default::default(),
            pause_call: false,
            live: false,
            music: music::Music::new(Path::new("")),
            cursor: 0x71,
            mouse: (318, 208),
            cpu,
            modules: Default::default(),
            exports: Default::default(),
            resources: Default::default(),
            services: Default::default(),
            startup: vec![],
            heap: 0x20000000,
            sizes: Default::default(),
            free: Default::default(),
            tls: vec![0],
            handles: Default::default(),
            next: 0x3000,
            files,
            pixels: vec![0xff00_0000; 640 * 480],
            indices: vec![0; 640 * 480],
            clock: seed,
            quit: false,
            trace: std::env::var_os("PARKAN_TRACE").is_some(),
            messages: Default::default(),
            videos: Default::default(),
            history: Default::default(),
        };
        for (start, len) in [(0, 0x10000), (0x600000, 0x800000), (0x20000000, 0x10000000)] {
            g.cpu.mem_map(start, len)?;
        }
        g.put(0, u32::MAX)?;
        g.put(4, 0xc00000)?;
        g.put(8, 0x600000)?;
        g.write(0x1000, b"PARKAN.EXE\0")?;
        g.write(0x1100, b"PATH=C:\\PARKAN\0\0")?;
        g.cpu.reg_write(R::FPCW, 0x27f)?;
        g.load()?;
        Ok(g)
    }
    fn load(&mut self) -> Result<()> {
        let mut base = 0;
        let mut delta = 0;
        let mut data: Vec<u8> = vec![];
        let mut imports = vec![];
        for line in include_str!("layout.txt").lines() {
            let w: Vec<_> = line.split_ascii_whitespace().collect();
            let val = |i: usize| w[i].parse::<u32>().unwrap();
            match w[0] {
                "module" => {
                    data = self.files.remove(w[1]).with_context(|| w[1].to_string())?;
                    ensure!(
                        format!("{:x}", Sha256::digest(&data)) == w[2],
                        "Wrong version of {}",
                        w[1]
                    );
                    base = val(3);
                    delta = base.wrapping_sub(val(4));
                    self.modules.insert(w[1].to_string(), base);
                    self.cpu
                        .mem_map(base as u64, ((val(5) + 4095) & !4095) as u64)?;
                    self.startup.push((base, base + val(6)));
                }
                "section" => self.write(
                    base + val(1),
                    &data[val(2) as usize..(val(2) + val(3)) as usize],
                )?,
                "relocate" => {
                    for i in 1..w.len() {
                        let p = base + val(i);
                        self.put(p, self.get(p)?.wrapping_add(delta))?;
                    }
                }
                "export" => {
                    for name in &w[1..=2] {
                        self.exports.insert((base, name.to_string()), base + val(3));
                    }
                }
                "import" => imports.push((base + val(1), w[2], w[3])),
                "resource" => {
                    self.resources.insert((base, val(1), val(2)), base + val(3));
                }
                _ => bail!("bad image layout"),
            }
        }
        for (ptr, dll, name) in imports {
            let entry = if let Some(&id) = self.modules.get(dll) {
                *self
                    .exports
                    .get(&(id, name.to_string()))
                    .with_context(|| format!("{dll} {name}"))?
            } else {
                let addr = RETURN + 16 + self.services.len() as u32 * 16;
                let label = if name.parse::<u32>().is_ok() {
                    format!("{dll}.{name}")
                } else {
                    name.to_string()
                };
                self.services.insert(addr, label);
                addr
            };
            self.put(ptr, entry)?;
        }
        for (addr, label) in [
            (0x1072cf80, "sound_init"),
            (0x1072cfa0, "sound_device"),
            (0x1072cfd0, "sound_sample"),
            (0x1072cff0, "sound_play"),
            (0x1072d010, "sound_pan"),
            (0x1072d050, "sound_stop"),
            (0x1072d060, "sound_release"),
            (0x1072d070, "sound_shutdown"),
            (0x4378b0, "sound_shutdown"),
            (0x4225f0, "WinMain"),
            (0x41eb30, "cutscene"),
            (0x4377c0, "sound_init"),
            (0x4377e0, "sound_device"),
            (0x437810, "sound_sample"),
            (0x437830, "sound_play"),
            (0x437850, "sound_pan"),
            (0x437890, "sound_stop"),
            (0x4378a0, "sound_release"),
            (0x1000a040, "display"),
            (0x10010560, "flush"),
            (0x10010740, "redraw"),
        ] {
            self.services.insert(addr, label.into());
        }
        {
            self.services.insert(0x42baa0, "project".to_owned());
            self.services.insert(0x41ea5e, "rotate".to_owned());
            self.services.insert(0x4380b0, "game_rand".to_owned());
        }
        // The two NGI fixed-shade stores are handled by the CPU bridge.
        self.install_archive_checks()?;
        let mut exits = vec![RETURN];
        exits.extend(self.services.keys().copied());
        self.cpu.set_exits(&exits);
        Ok(())
    }
    fn write(&mut self, p: u32, b: &[u8]) -> Result<()> {
        self.cpu.mem_write(p as u64, b)?;
        Ok(())
    }
    fn read(&self, p: u32, n: usize) -> Result<Vec<u8>> {
        ensure!(n < 100_000_000, "excessive read {n}");
        Ok(self.cpu.mem_read_as_vec(p as u64, n)?)
    }
    fn get(&self, p: u32) -> Result<u32> {
        let mut b = [0; 4];
        self.cpu.mem_read(p as u64, &mut b)?;
        Ok(u32::from_le_bytes(b))
    }
    fn put(&mut self, p: u32, v: u32) -> Result<()> {
        self.write(p, &v.to_le_bytes())
    }
    fn string(&self, p: u32) -> Result<String> {
        if p == 0 {
            return Ok(String::new());
        }
        let bytes = self.read(p, 256)?;
        let n = bytes.iter().position(|&b| b == 0).unwrap_or(bytes.len());
        Ok(encoding_rs::WINDOWS_1251.decode(&bytes[..n]).0.into_owned())
    }
    fn alloc(&mut self, n: u32) -> Result<u32> {
        self.allocate(n, true)
    }
    fn allocate(&mut self, n: u32, clear: bool) -> Result<u32> {
        ensure!(n < 0x8000000, "allocation {n}");
        let n = (n.max(1) + 15) & !15;
        let p = if let Some(p) = self.free.get_mut(&n).and_then(|v| v.pop()) {
            if clear {
                static ZERO: [u8; 4096] = [0; 4096];
                let mut left = n;
                while left > 0 {
                    let k = left.min(ZERO.len() as u32);
                    self.write(p + n - left, &ZERO[..k as usize])?;
                    left -= k;
                }
            }
            p
        } else {
            let p = self.heap;
            self.heap += n;
            ensure!(self.heap <= 0x30000000, "out of guest memory {n}");
            p
        };
        self.sizes.insert(p, n);
        Ok(p)
    }
    fn free(&mut self, p: u32) {
        if let Some(n) = self.sizes.remove(&p) {
            self.free.entry(n).or_default().push(p);
        }
    }
    fn call(&mut self, entry: u32, args: &[u32]) -> Result<u32> {
        self.cpu.reg_write(R::ESP, STACK as u64)?;
        self.put(STACK, RETURN)?;
        for (i, &x) in args.iter().enumerate() {
            self.put(STACK + 4 + 4 * i as u32, x)?;
        }
        self.resume(entry)
    }
    fn resume(&mut self, entry: u32) -> Result<u32> {
        let mut pc = entry;
        for _ in 0..200000 {
            let res = self.cpu.emu_start(pc as u64, 0, 0, 0);
            let at = self.cpu.reg_read(R::EIP)? as u32;
            let sp = self.cpu.reg_read(R::ESP)? as u32;
            if res.is_err() || (at != RETURN && !self.services.contains_key(&at)) {
                let stack: Vec<_> = (0..18)
                    .map(|i| self.get(sp.wrapping_add(i * 4)).unwrap_or(0))
                    .collect();
                let regs: Vec<_> = [R::EAX, R::ECX, R::EDX, R::EBX, R::ESI, R::EDI, R::EBP]
                    .map(|r| self.cpu.reg_read(r).unwrap_or_default())
                    .to_vec();
                bail!(
                    "game {entry:x} after {pc:x} at {at:x} {res:?}, regs {regs:x?} esp {sp:x} {stack:x?}, last {:?}",
                    self.history
                )
            }
            if at == RETURN || at == 0x4225f0 {
                return Ok(self.cpu.reg_read(R::EAX)? as u32);
            }
            if let Some(&entry) = self.loader_entries.get(&at) {
                if !self.archives.is_empty() {
                    if let Some(key) = self.missing_library(self.get(sp + 4)?, self.get(sp + 8)?)? {
                        self.wait_for_library(at, &key);
                        return Ok(0);
                    }
                }
                pc = entry;
                continue;
            }
            let name = self.services[&at].clone();
            let mut a = [0u32; 12];
            self.cpu
                .mem_read((sp + 4) as u64, bytemuck::cast_slice_mut(&mut a))?;
            pc = self.get(sp)?;
            if self.trace
                && !matches!(
                    name.as_str(),
                    "GetLastError"
                        | "SetLastError"
                        | "EnterCriticalSection"
                        | "LeaveCriticalSection"
                        | "TlsGetValue"
                )
            {
                eprintln!("{pc:x} {name} {:x?}", &a[..5]);
            }
            if self.trace {
                if self.history.len() > 7 {
                    self.history.pop_front();
                }
                self.history.push_back(format!("{pc:x} {name}"));
            }
            if name == "DispatchMessageA" {
                let msg = a[0];
                let values = [
                    1,
                    self.get(msg + 4)?,
                    self.get(msg + 8)?,
                    self.get(msg + 12)?,
                ];
                let dest = sp - 12;
                self.put(dest, pc)?;
                for (i, v) in values.into_iter().enumerate() {
                    self.put(dest + 4 + i as u32 * 4, v)?;
                }
                self.cpu.reg_write(R::ESP, dest as u64)?;
                pc = 0x4221d0;
                continue;
            }
            // If a transition bypasses the movie, keep the call frame intact.
            if self.live && name == "CreateFileA" && a[4] == 3 {
                let path = self.string(a[0])?.replace('\\', "/").to_uppercase();
                if let Some(key) = self.saves.key(&path) {
                    if !self.files.contains_key(&key) && Self::interior(&key) {
                        self.pending = Some(at);
                        self.need_files = true;
                        return Ok(0);
                    }
                }
            }
            // Only NGI full-file views may be partial. A direct file access
            // needs every byte and resumes at the exact same service call.
            if !self.archives.is_empty()
                && (matches!(
                    name.as_str(),
                    "ReadFile" | "WriteFile" | "SetFilePointer" | "SetEndOfFile"
                ) || name == "MapViewOfFile" && (a[2] != 0 || a[3] != 0 || a[4] != 0))
            {
                if let Some((file, _)) = self.handles.get(&a[0]) {
                    if self.archives.contains_key(file) {
                        self.wait_for_library(at, &file.clone());
                        return Ok(0);
                    }
                }
            }
            if name == "sound_sample" {
                if let Some(key) = self.missing_sound(a[3])? {
                    self.wait_for_library(at, &key);
                    return Ok(0);
                }
            }
            let (pop, r) = self
                .api(&name, a)
                .with_context(|| format!("at {pc:x} {name} {:x?}", &a[..6]))?;
            self.cpu.reg_write(R::EAX, r as u64)?;
            self.cpu.reg_write(R::ESP, (sp + 4 + pop * 4) as u64)?;
            if self.pause_call && self.live {
                self.pause_call = false;
                self.pending = Some(pc);
                return Ok(0);
            }
        }
        bail!("too many host requests")
    }
    /// Runs the startup calls of the original program. Returns false when a
    /// library record is missing, call it again once the record is supplied.
    pub fn boot(&mut self) -> Result<bool> {
        if self.live {
            return Ok(true);
        }
        let modules = self.startup.iter().skip(1);
        let mut calls: Vec<(u32, Vec<u32>)> = modules
            .filter(|(module, _)| *module == NGI || *module >= 0x10700000)
            .map(|&(module, entry)| (entry, vec![module, 1, 0]))
            .collect();
        calls.push((self.startup[0].1, vec![]));
        calls.push((0x4221d0, vec![1, 1, 0, 0]));
        calls.push((0x422810, vec![1]));
        calls.push((0x424f70, vec![1]));
        while self.stage < calls.len() || self.pending.is_some() {
            if let Some(pc) = self.pending.take() {
                self.awaiting_library = false;
                self.resume(pc)?;
            } else {
                let (entry, args) = &calls[self.stage];
                self.stage += 1;
                if *entry == 0x4221d0 {
                    self.put(0x4a6acc, EXE)?;
                    self.put(0x4a6a94, 1)?;
                    self.put(0x469b58, 1)?;
                }
                if *entry == 0x424f70 {
                    self.put(0x4aa48c, 1)?;
                    ensure!(
                        self.get(0x4aa4b4)? & 255 == 0,
                        "initialization rejected by game"
                    );
                }
                self.call(*entry, args)?;
            }
            if self.pending.is_some() {
                return Ok(false);
            }
        }
        self.live = true;
        self.videos.clear();
        Ok(true)
    }
    pub fn event(&mut self, msg: [u32; 3]) -> Result<()> {
        self.call(0x4221d0, &[1, msg[0], msg[1], msg[2]])?;
        Ok(())
    }
    /// WALK3D!1002a4e0 creates a LIGHT32 instance and keeps the LITE
    /// resource alive for its lifetime. 1001f740 drops the scene but not
    /// these two allocations. Run the game's destructors only when the
    /// outer guest frame is back in space (no suspended movie or menu).
    fn retire_lighting(&mut self) -> Result<()> {
        let walker = self.modules["WALK3D.DLL"];
        let light = self.modules["LIGHT32.DLL"];
        let obj = self.get(walker + 0x79114)?;
        let data = self.get(walker + 0x154470)?;
        if self.sizes.get(&obj) != Some(&0x600)
            || !self.sizes.contains_key(&data)
            || self.get(obj)? != light + 0xc050
            || self.get(obj + 4)? != data
            || self.get(data)? != u32::from_le_bytes(*b"LITE")
        {
            return Ok(());
        }
        self.call(light + 0x1990, &[obj])?;
        self.call(NGI + 0xdad0, &[data])?;
        self.put(walker + 0x79114, 0)?;
        self.put(walker + 0x154470, 0)?;
        Ok(())
    }
    pub fn tick(&mut self) -> Result<()> {
        if self.awaiting_library {
            self.awaiting_library = false;
            let pc = self.pending.take().context("no pending resource")?;
            self.resume(pc)?;
            self.choose_row();
            if self.pending.is_none() && self.get(0x44a7e8)? == 1 {
                self.retire_lighting()?;
            }
            return Ok(());
        }
        self.need_files = false;
        self.clock = self.clock.wrapping_add(40);
        self.music.tick();
        // Optional laptop shortcut for the existing clickable pilot-exit control.
        // The game still decides whether leaving the bridge is possible.
        if let Some(step) = self.cabin_click {
            let xy = 95 + (438 << 16);
            // Leaving the hover zone dismisses the original tooltip, which
            // otherwise clears the IDTI press during the bridge redraw.
            let t = step % 28;
            let msg = match t {
                0 if self.get(0x4aa500)? == 20 => Some([0x200, 0, 318 + (208 << 16)]),
                0 | 2 => Some([0x200, 0, xy]),
                3 => Some([0x204, 2, xy]),
                4 => Some([0x205, 0, xy]),
                22 if self.get(0x49da88)? == 0 => Some([0x201, 1, xy]),
                23 => Some([0x202, 0, xy]),
                _ => None,
            };
            if let Some(m) = msg {
                self.messages.push_back(m);
            }
            // One retry via normal mouse events if an incoming transmission
            // replaced the bridge panel between the two clicks.
            self.cabin_click = if t < 27
                || (step == 27
                    && self.get(0x49da88)? == 2
                    && self.get(0x44a7e8)? == 1
                    && self.pending.is_none())
            {
                Some(step + 1)
            } else {
                None
            };
        }
        if let Some(pc) = self.pending.take() {
            self.resume(pc)?;
            if self.pending.is_none() && self.get(0x44a7e8)? == 1 {
                self.retire_lighting()?;
            }
            return Ok(());
        }
        while let Some(msg) = self.messages.pop_front() {
            if msg[0] == 0x10 {
                self.quit = true;
                return Ok(());
            }
            self.event(msg)?;
            if self.pending.is_some() {
                return Ok(());
            }
        }
        self.event([0x113, 123, 0])?;
        if self.get(0x4aa4b4)? & 255 != 0 {
            self.quit = true;
        }
        Ok(())
    }
}
impl Game {
    // Use the normal game handlers and original saved-game browser. Esc
    // is ignored until the inbound jump sets the space state to zero.
    // Like boot, returns false while a library record is missing.
    pub fn open_load_slots(&mut self) -> Result<bool> {
        loop {
            if self.awaiting_library {
                self.tick()?;
            }
            if self.awaiting_library {
                return Ok(false);
            }
            match self.slot_step {
                0..80 if self.get(0x4aa548)? != 0 => {
                    self.slot_step += 1;
                    self.tick()?;
                }
                0..=80 => {
                    self.slot_step = 81;
                    self.event([0x101, 27, 0xc0010001])?;
                }
                81 => {
                    ensure!(
                        self.pending == Some(0x406035),
                        "Original service menu not ready"
                    );
                    self.menu_click(320, 181);
                    self.slot_step = 82;
                    self.tick()?;
                }
                _ if self.pending == Some(0x407669) => return Ok(true),
                82..85 => {
                    self.slot_step += 1;
                    self.tick()?;
                }
                _ => bail!("Original slot menu not ready"),
            }
        }
    }
    // The service menu can stop at a missing library record while it opens.
    fn choose_row(&mut self) {
        if self.awaiting_library {
            return;
        }
        if let Some(y) = self.menu_row.take() {
            if self.pending == Some(0x406035) {
                self.menu_click(320, y);
            }
        }
    }
    pub(super) fn menu_click(&mut self, x: u32, y: u32) {
        let xy = x | (y << 16);
        self.messages
            .extend([[0x200, 0, xy], [0x201, 1, xy], [0x202, 0, xy]]);
    }
}

impl Game {
    pub fn sync_web(&mut self) {
        if self.pending.is_some() || self.dirty_slots == 0 {
            return;
        }
        // Send the whole touched slot (including all remaining inventories).
        // Other slots may have changed in another tab since boot.
        for (k, v) in &self.files {
            if saves::slot_bit(k) & self.dirty_slots != 0 {
                unsafe { crate::put_slot(k.as_ptr(), k.len(), v.as_ptr(), v.len()) }
            }
        }
        crate::send(4, "");
        self.dirty_slots = 0;
    }
    pub fn state(&mut self) -> Result<u32> {
        let walker = self.get(0x44a7e8)? == 0;
        let look = walker
            && self.get(0x10863bc8)? != 0
            && self.get(0x10863bc0)? == 0
            && self.get(0x10863a54)? == 0
            && self.get(0x10863a84)? == 0;
        let mut flags = walker as u32 | (look as u32) << 1;
        if self.need_files {
            flags |= 1024;
        }
        if self.pending == Some(0x406035) {
            flags |= 4;
        }
        if self.pending == Some(0x407669) {
            flags |= 8;
        }
        if self.quit {
            flags |= 16;
        }
        if let Some(msg) = &self.dialog {
            flags |= 32;
            crate::send(2, msg);
        }
        if let Some(m) = self.videos.front() {
            flags |= 64;
            crate::send(3, m);
            crate::send(7, &self.destination()?);
        }
        if self.pending.is_none()
            && !walker
            && self.get(0x4aa548)? == 0
            && self.get(0x498238)? == 0
            && self.get(0x4a6a90)? & 255 == 0
        {
            flags |= 128;
        }
        if self.cabin_click.is_some() {
            flags |= 256;
        }
        if walker && self.get(0x10863bc0)? != 0 {
            flags |= 512;
        }
        Ok(flags)
    }
    pub fn action(&mut self, cmd: u32, a: u32, b: u32) -> Result<u32> {
        match cmd {
            1 => {
                if self.pending.is_none()
                    && self.get(0x44a7e8)? == 1
                    && self.get(0x4aa548)? == 0
                    && self.get(0x4aa520)? == 0
                {
                    self.cabin_click = Some(0);
                    self.mouse = (95, 438);
                }
            }
            2 => {
                if self.dialog.take().is_some() {
                    self.cpu.reg_write(R::EAX, if a == 1 { 6 } else { 7 })?;
                }
            }
            3 => {
                self.videos.pop_front();
                if a != 0 {
                    self.videos.clear();
                }
                self.put(0x4aa464, a)?;
            }
            4 => {
                self.mouse = (a as i32, b as i32);
                self.messages.push_back([0x200, 0, a | (b << 16)]);
            }
            5 => {
                let x = self.get(0x107f4108)? as i32;
                let y = self.get(0x107f4134)? as i32;
                self.mouse = (x, y);
                self.messages.push_back([
                    0x200,
                    0,
                    (x + (a as i32).clamp(-300, 300)) as u32
                        | (((y + (b as i32).clamp(-200, 200)) as u32) << 16),
                ]);
            }
            6 => {
                if self.pending.is_none() {
                    self.menu_row = Some(if a == 1 { 147 } else { 181 });
                    self.event([0x101, 27, 0xc0010001])?;
                    self.choose_row();
                }
            }
            7 => self.menu_click(a, b),
            8 => return self.get(0x4aa504),
            9 => {
                self.interactive_dialogs = a != 0;
            }
            10 => {
                self.music.pause(a != 0);
                self.effects.pause(a != 0);
            }
            11 => return Ok(self.autosave()? as u32),
            _ => bail!("unknown command"),
        }
        Ok(0)
    }
}
