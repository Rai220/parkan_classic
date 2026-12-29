//! Software equivalent of LoadCursorA / SetCursor for the monochrome cursor
//! groups of this PARKAN.EXE. Only the presented frame is modified.
use super::{EXE, Game};
use anyhow::{Context, Result, ensure};

const RT_CURSOR: u32 = 1;
const RT_GROUP_CURSOR: u32 = 12;
const SIDE: usize = 32;
const MASK: usize = SIDE * SIDE / 8;
const BITS: usize = 4 + 40 + 8; // hotspot, BITMAPINFOHEADER, two RGBQUADs

impl Game {
    pub(crate) fn has_cursor(&self) -> Result<bool> {
        Ok(self.cursor != 0 && self.get(0x44a7e8)? != 0)
    }
    pub(crate) fn draw_cursor(&self, frame: &mut [u32]) -> Result<()> {
        let Some(&address) = self.resources.get(&(EXE, RT_GROUP_CURSOR, self.cursor)) else {
            // Non-resource handles such as a system cursor have no PE image.
            return Ok(());
        };
        let group = self.read(address, 20)?;
        ensure!(
            group[..6] == [0, 0, 2, 0, 1, 0]
                && group[14..18] == ((BITS + 2 * MASK) as u32).to_le_bytes(),
            "Unexpected cursor group {:#x}",
            self.cursor
        );
        let image = u16::from_le_bytes([group[18], group[19]]) as u32;
        let address = self
            .resources
            .get(&(EXE, RT_CURSOR, image))
            .context("Missing RT_CURSOR")?;
        let cursor = self.read(*address, BITS + 2 * MASK)?;
        composite(frame, self.mouse, &cursor)
    }
}

fn composite(frame: &mut [u32], mouse: (i32, i32), cursor: &[u8]) -> Result<()> {
    ensure!(
        frame.len() == 640 * 480,
        "Expected 640x480 presentation frame"
    );
    ensure!(
        cursor.len() == BITS + 2 * MASK
            && cursor[4..24]
                == [
                    40, 0, 0, 0, 32, 0, 0, 0, 64, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0
                ],
        "Expected two 32x32 monochrome cursor masks"
    );
    let left = mouse
        .0
        .saturating_sub(u16::from_le_bytes([cursor[0], cursor[1]]) as i32);
    let top = mouse
        .1
        .saturating_sub(u16::from_le_bytes([cursor[2], cursor[3]]) as i32);
    if left <= -(SIDE as i32) || top <= -(SIDE as i32) || left >= 640 || top >= 480 {
        return Ok(());
    }
    let (xor, and) = cursor[BITS..].split_at(MASK);
    for row in 0..SIDE {
        let y = (top + row as i32) as usize;
        if y >= 480 {
            continue;
        }
        // Positive-height Win32 DIBs store the bottom scan line first.
        let offset = (SIDE - 1 - row) * 4;
        for col in 0..SIDE {
            let x = (left + col as i32) as usize;
            if x >= 640 {
                continue;
            }
            let byte = offset + col / 8;
            let bit = 0x80 >> (col % 8);
            let pixel = &mut frame[y * 640 + x];
            if and[byte] & bit == 0 {
                *pixel &= 0xff00_0000;
            }
            if xor[byte] & bit != 0 {
                *pixel ^= 0x00ff_ffff;
            }
        }
    }
    Ok(())
}
