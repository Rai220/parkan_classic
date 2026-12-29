//! Star and jump draw lists from the Russian Parkan executable. The lists use
//! resource indices so the same code can feed the original pixel blitter.
use crate::original::{CENTER, F};
use glam::Vec3;
const CX: i32 = CENTER.x as i32;
const CY: i32 = CENTER.y as i32;

/// 0041e9bc as called at 0042baa0. The FST checks are single precision,
/// while FISTP takes the unrounded x87 value and rounds to nearest/even.
/// The NGI viewport performs a separate, tighter clip on each primitive.
fn offset(p: Vec3) -> Option<(i32, i32)> {
    if !p.is_finite() || p.z <= 1.0e-5 {
        return None;
    }
    let k = F as f64 / p.z as f64;
    let x = p.x as f64 * k;
    let y = p.y as f64 * k;
    if (x as f32).abs() > 639. || (y as f32).abs() > 479. {
        return None;
    }
    Some((x.round_ties_even() as i32, y.round_ties_even() as i32))
}

fn point(record: &[u8; 12]) -> Vec3 {
    let w = record.as_chunks::<4>().0;
    Vec3::new(
        f32::from_le_bytes(w[0]),
        f32::from_le_bytes(w[1]),
        f32::from_le_bytes(w[2]),
    )
}

/// Adapter for 0042baa0 in the 640x480 build. Pass 12 * (stars + 145)
/// bytes starting at 00490618. Write the returned records at 0049e5f0
/// and the record count (length / 12) at 004aa4c0. Each record is an
/// offset x, offset y, and source point index, three little-endian i32s.
pub fn project_buffer(input: &[u8]) -> Vec<u8> {
    let mut packed = Vec::with_capacity(input.len());
    for (id, p) in input.as_chunks::<12>().0.iter().enumerate() {
        if let Some((x, y)) = offset(point(p)) {
            packed.extend_from_slice(&x.to_le_bytes());
            packed.extend_from_slice(&y.to_le_bytes());
            packed.extend_from_slice(&(id as i32).to_le_bytes());
        }
    }
    packed
}

/// In the original point array, positive camera Y points toward the bottom.
pub fn projected(p: Vec3) -> Option<(i32, i32)> {
    offset(p).map(|(x, y)| (CX + x, CY + y))
}
