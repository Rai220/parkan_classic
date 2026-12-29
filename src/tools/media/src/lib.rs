//! Original IV32/RLE8 packets from Parkan's NAV clips, one instance per clip.
//! JS owns the container, indexing and audio. No filesystem or browser imports.

use oxideav_indeo::indeo3::Indeo3PictureDecoder;
use std::cell::RefCell;

const WIDTH: usize = 640;

struct Clip {
    input: Vec<u8>,
    rgba: Vec<u32>,
    height: usize,
    iv: Option<Indeo3PictureDecoder>,
    palette: [u32; 256],
}

thread_local! {
    static STATE: RefCell<Option<Clip>> = const { RefCell::new(None) };
}

fn rgba(r: u8, g: u8, b: u8) -> u32 {
    u32::from_le_bytes([r, g, b, 255])
}

/// Reserves a bounded packet buffer for the JS caller.
#[unsafe(no_mangle)]
pub extern "C" fn prepare(height: usize, capacity: usize, indexed: u32) -> *mut u8 {
    if !matches!(height, 248 | 480) || !(1024..=1_048_576).contains(&capacity) || indexed > 1 {
        return std::ptr::null_mut();
    }
    let mut clip = Clip {
        input: vec![0; capacity],
        rgba: vec![rgba(0, 0, 0); WIDTH * height],
        height,
        iv: (indexed == 0).then(Indeo3PictureDecoder::new),
        palette: [0; 256],
    };
    let result = clip.input.as_mut_ptr();
    STATE.with(|cell| *cell.borrow_mut() = Some(clip));
    result
}

/// The on-disk palette is BGRA, with an unused high byte.
#[unsafe(no_mangle)]
pub extern "C" fn set_palette() {
    STATE.with(|cell| {
        if let Some(c) = cell.borrow_mut().as_mut() {
            for (p, &[b, g, r, _]) in c.palette.iter_mut().zip(c.input[..1024].as_chunks::<4>().0) {
                *p = rgba(r, g, b);
            }
        }
    });
}

/// The pointer remains valid until the next call. JS obtains a new typed
/// array after each packet, since growing WebAssembly memory detaches views.
#[unsafe(no_mangle)]
pub extern "C" fn decode(len: usize) -> *const u32 {
    STATE.with(|cell| {
        let mut state = cell.borrow_mut();
        let Some(c) = state.as_mut() else {
            return std::ptr::null();
        };
        if c.frame(len).is_some() {
            c.rgba.as_ptr()
        } else {
            std::ptr::null()
        }
    })
}

impl Clip {
    fn frame(&mut self, len: usize) -> Option<()> {
        let data = self.input.get(..len)?;
        if let Some(iv) = &mut self.iv {
            let pic = iv.decode(data).ok()?;
            if pic.width as usize != WIDTH || pic.height as usize != self.height {
                return None;
            }
            for (y, line) in self.rgba.as_chunks_mut::<WIDTH>().0.iter_mut().enumerate() {
                let cy = y / 4 * pic.chroma_width as usize;
                for (x, dst) in line.iter_mut().enumerate() {
                    let u = pic.chroma_u[cy + x / 4] as i32 - 128;
                    let v = pic.chroma_v[cy + x / 4] as i32 - 128;
                    let l = 298 * (pic.luma[y * WIDTH + x] as i32 - 16) + 128;
                    let channel = |c: i32| ((c >> 8).clamp(0, 255)) as u8;
                    *dst = rgba(
                        channel(l + 409 * v),
                        channel(l - 100 * u - 208 * v),
                        channel(l + 516 * u),
                    );
                }
            }
            Some(())
        } else {
            rle(data, &self.palette, &mut self.rgba)
        }
    }
}

// Bottom-up, with delta records and unchanged pixels inherited from the last picture.
fn rle(packet: &[u8], table: &[u32; 256], pixels: &mut [u32]) -> Option<()> {
    let mut it = packet.iter().map(|&b| b as usize);
    let (mut x, mut y) = (0, 0);
    loop {
        match (it.next()?, it.next()?) {
            (0, 0) => {
                x = 0;
                y += 1;
            }
            (0, 1) => return Some(()),
            (0, 2) => {
                x += it.next()?;
                y += it.next()?;
            }
            (n, op) => {
                let count = if n == 0 { op } else { n };
                if x + count > WIDTH || y >= pixels.len() / WIDTH {
                    return None;
                }
                let offset = pixels.len() - (y + 1) * WIDTH + x;
                let out = &mut pixels[offset..offset + count];
                if n != 0 {
                    out.fill(table[op]);
                } else {
                    for dst in out {
                        *dst = table[it.next()?];
                    }
                    if count % 2 == 1 {
                        it.next()?;
                    }
                }
                x += count;
            }
        }
    }
}
