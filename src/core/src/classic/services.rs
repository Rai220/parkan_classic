use super::*;
impl Game {
    pub(super) fn api(&mut self, name: &str, a: [u32; 12]) -> Result<(u32, u32)> {
        let [x, y, z, w, q, ..] = a;
        Ok(match name {
            "GetVersion" => (0, 0x0a280105),
            "GetModuleHandleA" => (1, EXE),
            "GetCommandLineA" => (0, 0x1000),
            "GetEnvironmentStringsW" => (0, 0),
            "GetEnvironmentStrings" | "GetEnvironmentStringsA" => (0, 0x1100),
            "GetModuleFileNameA" => {
                self.write(y, b"C:\\PARKAN\\PARKAN.EXE\0")?;
                (3, 20)
            }
            "HeapCreate" => (3, 1),
            "HeapAlloc" => (3, self.alloc(z)?),
            "LocalAlloc" | "GlobalAlloc" => (2, self.alloc(y)?),
            "HeapFree" => {
                self.free(z);
                (3, 1)
            }
            "HeapSize" => (3, self.sizes.get(&z).copied().unwrap_or(0)),
            "GlobalFree" | "LocalFree" => {
                self.free(x);
                (1, 0)
            }
            "VirtualAlloc" => (
                4,
                if x != 0 {
                    x
                } else {
                    self.heap = (self.heap + 65535) & !65535;
                    self.alloc(y)?
                },
            ),
            "VirtualFree" => {
                if z == 0x8000 {
                    self.free(x);
                }
                (3, 1)
            }
            "GetCurrentThreadId" => (0, 1),
            "GetCurrentProcess" => (0, u32::MAX),
            "TlsAlloc" => {
                let i = self.tls.len();
                self.tls.push(0);
                (0, i as u32)
            }
            "TlsSetValue" => {
                self.tls[x as usize] = y;
                (2, 1)
            }
            "TlsGetValue" => (1, self.tls.get(x as usize).copied().unwrap_or(0)),
            "GetLastError" => (0, 0),
            "SetLastError" | "SetUnhandledExceptionFilter" => (1, 0),
            "GetStartupInfoA" => {
                self.write(x, &[0; 68])?;
                (1, 0)
            }
            "GetStdHandle" => (1, x),
            "GetFileType" => (1, if x > 0xfffffff0 { 2 } else { 1 }),
            "GetACP" => (0, 1251),
            "GetOEMCP" => (0, 866),
            "GetCPInfo" => {
                self.write(
                    y,
                    &[1, 0, 0, 0, 63, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                )?;
                (2, 1)
            }
            "InterlockedIncrement" | "InterlockedDecrement" => {
                let new = self
                    .get(x)?
                    .wrapping_add(if name == "InterlockedIncrement" {
                        1
                    } else {
                        u32::MAX
                    });
                self.put(x, new)?;
                (1, new)
            }
            "FreeEnvironmentStringsA"
            | "FreeEnvironmentStringsW"
            | "TlsFree"
            | "SetHandleCount"
            | "FreeLibrary"
            | "InitializeCriticalSection"
            | "LeaveCriticalSection"
            | "EnterCriticalSection"
            | "DeleteCriticalSection"
            | "HeapDestroy" => (1, 1),
            "LoadLibraryA" => {
                let mut key = self.string(x)?.to_uppercase();
                if !key.ends_with(".DLL") {
                    key.push_str(".DLL");
                }
                (1, *self.modules.get(&key).unwrap_or(&0))
            }
            "GetProcAddress" => {
                let key = if y < 65536 {
                    y.to_string()
                } else {
                    self.string(y)?
                };
                (2, *self.exports.get(&(x, key)).unwrap_or(&0))
            }
            "GetSystemInfo" => {
                self.write(x, &[0; 36])?;
                self.put(x + 4, 4096)?;
                self.put(x + 20, 1)?;
                self.put(x + 24, 486)?;
                self.put(x + 28, 65536)?;
                (1, 1)
            }
            "GetDeviceCaps" => (
                2,
                match y {
                    8 => 640,
                    10 => 480,
                    12 => 32,
                    14 => 1,
                    _ => 0,
                },
            ),
            "GetDC" | "WindowFromDC" => (1, 1),
            "GetActiveWindow" => (0, 1),
            "ReleaseDC" => (2, 1),
            "FindResourceA" => (3, *self.resources.get(&(x, z, y)).unwrap_or(&0)),
            "LoadResource" => (2, y),
            "LockResource" => (1, x),
            "FreeResource" => (1, 1),
            "LoadStringA" => {
                let mut p = *self
                    .resources
                    .get(&(x, 6, y / 16 + 1))
                    .context("missing string")?;
                for _ in 0..y % 16 {
                    p += 2 + 2 * (self.get(p)? & 65535);
                }
                let n = (self.get(p)? & 65535).min(w - 1);
                let mut bytes = vec![];
                for i in 0..n {
                    bytes.push(self.get(p + 2 + 2 * i)? as u16);
                }
                let text = String::from_utf16_lossy(&bytes);
                let mut encoded = encoding_rs::WINDOWS_1251.encode(&text).0.into_owned();
                encoded.push(0);
                self.write(z, &encoded)?;
                (4, n)
            }
            "MessageBeep" => {
                let display = if self.get(0x44a7e8)? == 0 {
                    self.get(0x1081f85c)?
                } else {
                    self.get(0x4aa494)?
                };
                let fade = self.get(display + 0x58)?;
                let tables = [
                    0x4a5d44, 0x4a5d54, 0x4aa41c, 0x4aa424, 0x4aa42c, 0x4aa434, 0x4aa43c,
                ]
                .map(|i| self.get(i).unwrap_or(0));
                bail!(
                    "NGI: {}. display {display:x} fade {fade:x} type {} flags {} tables {:x?}",
                    self.files
                        .get("ERROR.TXT")
                        .map(|f| encoding_rs::WINDOWS_1251.decode(f).0.into_owned())
                        .unwrap_or_default(),
                    self.get(fade + 4)?,
                    self.get(display + 0x92)? & 255,
                    tables
                )
            }
            "MessageBoxA" if w & 15 == 4 => {
                if self.interactive_dialogs {
                    self.dialog = Some(self.string(y)?);
                    self.pause_call = true;
                }
                (4, 7)
            }
            "MessageBoxA" => bail!("{} {}", self.string(z)?, self.string(y)?),
            "GetStringTypeW" => (4, 0),
            "GetStringTypeA" => {
                let chars = self.read(z, w.min(65536) as usize)?;
                for (i, b) in chars.into_iter().enumerate() {
                    let f: u16 = if b.is_ascii_uppercase() {
                        0x101
                    } else if b.is_ascii_lowercase() {
                        0x102
                    } else if b.is_ascii_digit() {
                        4
                    } else if b.is_ascii_whitespace() {
                        8
                    } else if b.is_ascii_punctuation() {
                        16
                    } else {
                        0
                    };
                    self.write(q + i as u32 * 2, &f.to_le_bytes())?;
                }
                (5, 1)
            }
            "LCMapStringW" => (6, 0),
            "LCMapStringA" => {
                let mut bytes = self.read(z, w.min(65536) as usize)?;
                if y & 0x100 != 0 {
                    bytes.make_ascii_lowercase()
                } else if y & 0x200 != 0 {
                    bytes.make_ascii_uppercase()
                }
                if q != 0 {
                    self.write(q, &bytes)?;
                }
                (6, w)
            }
            "IsBadReadPtr" | "IsBadWritePtr" => (2, 0),
            "IsBadCodePtr" => (1, 0),
            "lstrcmpiA" => (
                2,
                self.string(x)?
                    .to_uppercase()
                    .cmp(&self.string(y)?.to_uppercase()) as i32 as u32,
            ),
            "timeGetTime" | "GetTickCount" => {
                if self.live && self.get(0x44a7e8)? == 0 {
                    self.clock = self.clock.wrapping_add(1);
                }
                (0, self.clock)
            }
            "SystemParametersInfoA" => (4, 1),
            "joyGetNumDevs" => (0, 0),
            "SetRect" => {
                for (i, v) in [y, z, w, q].into_iter().enumerate() {
                    self.put(x + 4 * i as u32, v)?;
                }
                (5, 1)
            }
            "GetWindowRect" => {
                self.write(y, &[0; 16])?;
                self.put(y + 8, 640)?;
                self.put(y + 12, 480)?;
                (2, 1)
            }
            "ScreenToClient" | "ClientToScreen" | "SetCursorPos" | "KillTimer" => (2, 1),
            "LoadCursorA" => (2, y),
            "SetCursor" => {
                let old = self.cursor;
                self.cursor = x;
                (1, old)
            }
            "ShowCursor" | "ClipCursor" => (1, 1),
            "DeleteObject" => {
                self.free(x);
                (1, 1)
            }
            "SetTimer" => (4, y),
            "PeekMessageA" => {
                // The two original menus determine hover before Sleep(80).
                // A newer click may already be queued with the preceding move.
                // Let the game consume that move before acting on the click.
                if z == 0x201
                    && w == 0x201
                    && self
                        .messages
                        .iter()
                        .take_while(|m| m[0] != 0x201)
                        .any(|m| m[0] == 0x200)
                {
                    return Ok((5, 0));
                }
                if let Some(idx) = self
                    .messages
                    .iter()
                    .position(|m| (z == 0 && w == 0) || (m[0] >= z && m[0] <= w))
                {
                    let m = self.messages[idx];
                    if q & 1 != 0 {
                        self.messages.remove(idx);
                    }
                    for (i, v) in [
                        1,
                        m[0],
                        m[1],
                        m[2],
                        self.clock,
                        self.mouse.0 as u32,
                        self.mouse.1 as u32,
                    ]
                    .into_iter()
                    .enumerate()
                    {
                        self.put(x + 4 * i as u32, v)?;
                    }
                    (5, 1)
                } else {
                    if z == 0 && w == 0 {
                        self.pause_call = true;
                    }
                    (5, 0)
                }
            }
            "TranslateMessage" => (1, 0),
            "DefWindowProcA" => (4, 0),
            "PostMessageA" => {
                self.messages.push_back([y, z, w]);
                (4, 1)
            }
            "PostQuitMessage" => {
                self.quit = true;
                (1, 0)
            }
            "mciSendCommandA" => {
                let mut params = [0; 8];
                if w != 0 {
                    for (i, p) in params.iter_mut().enumerate() {
                        *p = self.get(w + 4 * i as u32)?;
                    }
                }
                let code = self.music.command(y, z, &mut params);
                if w != 0 {
                    self.put(w + 4, params[1])?;
                }
                (4, code)
            }
            "display" => (2, 1),
            "NAV32.DLL.1" => (1, 0x1200),
            n if n.starts_with("sound_") => return self.effects(name, a),
            "cutscene" => {
                self.put(0x4aa464, 0)?;
                self.videos.push_back(self.string(y)?);
                self.pause_call = self.live;
                (0, 1)
            }
            "CreateDIBSection" => {
                let p =
                    self.alloc(self.get(y + 4)? * (self.get(y + 8)? as i32).unsigned_abs() + 32)?;
                self.put(w, p)?;
                (6, p)
            }
            "flush" | "redraw" => {
                self.flush(x)?;
                (if name == "flush" { 1 } else { 5 }, 0)
            }
            "joyGetPosEx" => (2, 167),
            "joyGetDevCapsA" => (3, 167),
            "GetSystemPaletteEntries" => (4, 0),
            "CreatePalette" => (1, 1),
            "RealizePalette" => (1, 1),
            "SelectPalette" => (3, 1),
            "GetSystemPaletteUse" => (1, 1),
            "SetSystemPaletteUse" => (2, 1),
            "GetWindowDC" => (1, 1),
            "CreateCompatibleDC" => (1, 2),
            "SelectObject" => (2, 1),
            "DeleteDC" => (1, 1),
            "GdiFlush" => (0, 1),
            "LoadKeyboardLayoutA" => (2, 0x409),
            "UnloadKeyboardLayout" => (1, 1),
            "SetEvent" | "ResetEvent" => (1, 1),
            "Sleep" => {
                self.pause_call = true;
                (1, 0)
            }
            "GetTimeZoneInformation" => {
                self.write(x, &[0; 172])?;
                (1, 0)
            }
            "QueryPerformanceCounter" => {
                self.write(x, &((self.clock as u64) * 1000).to_le_bytes())?;
                (1, 1)
            }
            "wsprintfA" => (0, self.format_string(x, y, &a[2..])?),
            "HeapReAlloc" => {
                let p = self.alloc(w)?;
                let n = self.sizes.get(&z).copied().unwrap_or(0).min(w);
                if n > 0 {
                    let bytes = self.read(z, n as usize)?;
                    self.write(p, &bytes)?;
                    self.free(z);
                }
                (4, p)
            }
            "GetLocaleInfoW" => (4, 0),
            "GetLocaleInfoA" => (4, 0),
            "CompareStringW" => (6, 0),
            "CompareStringA" => (6, (self.string(z)?.cmp(&self.string(q)?) as i32 + 2) as u32),
            "GetLocalTime" | "GetSystemTime" => {
                let t = self.clock;
                for (i, b) in [
                    1997,
                    1,
                    3,
                    1,
                    (t / 3600000) % 24,
                    (t / 60000) % 60,
                    (t / 1000) % 60,
                    t % 1000,
                ]
                .into_iter()
                .enumerate()
                {
                    self.write(x + 2 * i as u32, &(b as u16).to_le_bytes())?;
                }
                (1, 0)
            }
            "GetClipCursor" => {
                self.write(x, &[0; 16])?;
                self.put(x + 8, 640)?;
                self.put(x + 12, 480)?;
                (1, 1)
            }
            "LoadCursorFromFileA" => (1, 0x71),
            "SetCapture" => (1, 1),
            "ReleaseCapture" => (0, 1),
            "GetCursor" => (0, self.cursor),
            "DirectSoundCreate" => (3, 0x88780078),
            "game_rand" => {
                let slot = self.get(0x44baf0)? as usize;
                let rng = *self.tls.get(slot).context("missing game thread")? + 20;
                let seed = self.get(rng)?.wrapping_mul(214013).wrapping_add(2531011);
                self.put(rng, seed)?;
                (0, (seed >> 16) & 32767)
            }
            "rotate" => {
                if z != 0 && y > 0 {
                    ensure!(y <= 2500, "unexpected vector count");
                    let rot = crate::original::Turn {
                        mask: z as u8,
                        c: f32::from_bits(w),
                        s: f32::from_bits(q),
                        rate: 0,
                    };
                    let mut data = vec![0f32; y as usize * 3];
                    self.cpu
                        .mem_read(x as u64, bytemuck::cast_slice_mut(&mut data))?;
                    for v in data.as_chunks_mut::<3>().0 {
                        *v = rot.rotate(glam::Vec3::from_array(*v)).to_array();
                    }
                    self.write(x, bytemuck::cast_slice(&data))?;
                }
                (5, z)
            }
            "project" => {
                let count = self.get(0x44a81c)? as usize + 145;
                let out = crate::starfield::project_buffer(&self.read(0x490618, count * 12)?);
                self.write(0x49e5f0, &out)?;
                let n = (out.len() / 12) as u32;
                self.put(0x4aa4c0, n)?;
                (0, n)
            }
            "BeginPaint" => (2, 1),
            "EndPaint" => (2, 1),
            "GetVolumeInformationA" => (8, 0),
            _ => return self.io(name, a),
        })
    }
}
impl Game {
    fn format_string(&mut self, dst: u32, fmt: u32, args: &[u32]) -> Result<u32> {
        let fmt = self.string(fmt)?;
        let mut out = String::new();
        let mut iter = fmt.chars().peekable();
        let mut args = args.iter();
        while let Some(c) = iter.next() {
            if c != '%' {
                out.push(c);
                continue;
            }
            if iter.peek() == Some(&'%') {
                iter.next();
                out.push('%');
                continue;
            }
            let zero = iter.peek() == Some(&'0');
            let mut width = 0;
            while let Some(n) = iter.peek().and_then(|c| c.to_digit(10)) {
                width = (width * 10 + n as usize).min(512);
                iter.next();
            }
            if iter.peek() == Some(&'l') {
                iter.next();
            }
            let val = *args.next().context("too many printf arguments")?;
            let field = match iter.next().context("bad printf")? {
                's' => self.string(val)?,
                'c' => encoding_rs::WINDOWS_1251
                    .decode(&[val as u8])
                    .0
                    .into_owned(),
                'u' => val.to_string(),
                'x' => format!("{val:x}"),
                'X' => format!("{val:X}"),
                _ => (val as i32).to_string(),
            };
            for _ in field.chars().count()..width {
                out.push(if zero { '0' } else { ' ' });
            }
            out.push_str(&field);
        }
        let mut bytes = encoding_rs::WINDOWS_1251.encode(&out).0.into_owned();
        let n = bytes.len();
        bytes.push(0);
        self.write(dst, &bytes)?;
        Ok(n as u32)
    }
    pub(super) fn flush(&mut self, s: u32) -> Result<()> {
        let x = self.get(s + 0x5c)? as usize;
        let y = self.get(s + 0x60)? as usize;
        let w = self.get(s + 0x7c)? as usize;
        let h = self.get(s + 0x80)? as usize;
        let ptr = self.get(s + 0x4c)?;
        ensure!(x + w <= 640 && y + h <= 480, "window {x} {y} {w} {h}");
        // Keep the display buffer in browser byte order. Convert the palette
        // once per flush, not the entire screen once per submitted frame.
        let mut palette = [0u32; 256];
        self.cpu.mem_read(
            (NGI + 0x293bc) as u64,
            bytemuck::cast_slice_mut(&mut palette),
        )?;
        for color in &mut palette {
            *color |= 0xff00_0000;
        }
        let source = &mut self.indices[..w * h];
        self.cpu.mem_read(ptr as u64, source)?;
        if w > 0 {
            for (j, row) in source.chunks_exact(w).enumerate() {
                let first = (y + j) * 640 + x;
                for (dst, &index) in self.pixels[first..first + w].iter_mut().zip(row) {
                    *dst = palette[index as usize];
                }
            }
        }
        Ok(())
    }
}
