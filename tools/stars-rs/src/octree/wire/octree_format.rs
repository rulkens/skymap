//! The v2 octree object layout the browser reads: framing, the 24-byte node row, the column
//! stores and the star column schema. TS owns every value (`src/data/octree/octreeFormat.ts`,
//! `columnIds.ts`, `starOctreeFamily.ts`); this is a copy, so a change starts there.

use crate::format::{STAR_ABSMAG_MIN, STAR_ABSMAG_STEP, STAR_COLORIDX_MIN, STAR_COLORIDX_STEP};

// From octreeFormat.ts.
pub(crate) const OCTREE_INDEX_MAGIC: &[u8; 4] = b"SKOI";
pub(crate) const OCTREE_CHUNK_MAGIC: &[u8; 4] = b"SKOC";
pub(crate) const OCTREE_VERSION: u16 = 1;
pub(crate) const OCTREE_VERSION_OFFSET: usize = 4;
pub(crate) const OCTREE_HEADER_BYTES_OFFSET: usize = 6;
pub(crate) const OCTREE_JSON_OFFSET: usize = 10;
pub(crate) const OCTREE_ALIGN: usize = 8;
/// ASCII space: the JSON header's right padding, which `JSON.parse` ignores.
pub(crate) const OCTREE_JSON_PAD_BYTE: u8 = 0x20;

// From octreeFormat.ts; bytes 6–7 of a row are reserved, zero.
pub(crate) const OCTREE_NODE_BYTES: usize = 24;
pub(crate) const NODE_MORTON_OFFSET: usize = 0;
pub(crate) const NODE_LEVEL_OFFSET: usize = 4;
pub(crate) const NODE_CHILD_MASK_OFFSET: usize = 5;
pub(crate) const NODE_FIRST_RECORD_OFFSET: usize = 8;
pub(crate) const NODE_OWN_COUNT_OFFSET: usize = 12;
pub(crate) const NODE_BLOB_COUNT_OFFSET: usize = 16;
pub(crate) const NODE_CHUNK_REF_OFFSET: usize = 20;
pub(crate) const NO_CHUNK_REF: u32 = 0xffff_ffff;

// From octreeFormat.ts: `u16x3` is x at byte 0, y at 2, z at 4, each little-endian.
pub(crate) const U16X3_Y_BYTE_OFFSET: usize = 2;
pub(crate) const U16X3_Z_BYTE_OFFSET: usize = 4;
/// `u16x3` raw / this = fraction of the owning node's box (octreeFormat.ts).
pub(crate) const OFFSET_FRACTION_LEVELS: f64 = 65536.0;
/// Bake STOP above (octreeFormat.ts): the cut addresses a node's records as a 10-bit block × 8.
pub(crate) const MAX_OWN_COUNT: u32 = 8192;
/// Morton keys must fit 30 bits of a u32 (octreeFormat.ts).
pub(crate) const MAX_GRID_BITS: u32 = 10;
// From octreeFormat.ts: a child's Morton key is its parent's shifted left by OCTANT_BITS.
pub(crate) const OCTANTS: usize = 8;
pub(crate) const OCTANT_BITS: u32 = 3;
/// `level·2^32 + morton`: a row key that sorts as (level, morton) (octreeFormat.ts).
pub(crate) const LEVEL_KEY_STRIDE: u64 = 1 << 32;

/// The stores the star schema uses; TS's `ColumnStore` has more, which no Rust bake writes.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum ColumnStore {
    U16x3,
    U8,
}

impl ColumnStore {
    /// `COLUMN_STORE_BYTES` in octreeFormat.ts.
    pub(crate) fn bytes(self) -> usize {
        match self {
            ColumnStore::U16x3 => 6,
            ColumnStore::U8 => 1,
        }
    }

    /// The header JSON's `store` value.
    pub(crate) fn name(self) -> &'static str {
        match self {
            ColumnStore::U16x3 => "u16x3",
            ColumnStore::U8 => "u8",
        }
    }
}

/// `COLUMN_IDS` in columnIds.ts: append-only, a baked file names its columns by these.
pub(crate) const COLUMN_IDS: [&str; 3] = ["offset", "absMag", "colourIndex"];

pub(crate) struct ColumnSchema {
    pub id: &'static str,
    pub store: ColumnStore,
    pub q0: f64,
    pub q1: f64,
}

/// `STAR_COLUMN_SCHEMA` in starOctreeFamily.ts: q0 is the first LUT bin centre, q1 the step.
pub(crate) const STAR_COLUMN_SCHEMA: [ColumnSchema; 3] = [
    ColumnSchema {
        id: COLUMN_IDS[0],
        store: ColumnStore::U16x3,
        q0: 0.0,
        q1: 1.0,
    },
    ColumnSchema {
        id: COLUMN_IDS[1],
        store: ColumnStore::U8,
        q0: STAR_ABSMAG_MIN + 0.5 * STAR_ABSMAG_STEP,
        q1: STAR_ABSMAG_STEP,
    },
    ColumnSchema {
        id: COLUMN_IDS[2],
        store: ColumnStore::U8,
        q0: STAR_COLORIDX_MIN + 0.5 * STAR_COLORIDX_STEP,
        q1: STAR_COLORIDX_STEP,
    },
];

#[cfg(test)]
mod tests {
    use super::*;
    use crate::js::json::js_number;

    #[test]
    fn star_schema_prints_as_the_shipped_header() {
        // Today's index header carries these texts; a drifted q pair re-quantises every record.
        let text: Vec<String> = STAR_COLUMN_SCHEMA
            .iter()
            .map(|c| {
                format!(
                    "{}:{}:{}:{}",
                    c.id,
                    c.store.name(),
                    js_number(c.q0),
                    js_number(c.q1)
                )
            })
            .collect();
        assert_eq!(
            text,
            [
                "offset:u16x3:0:1",
                "absMag:u8:-5.905:0.19",
                "colourIndex:u8:-0.5609375:0.078125"
            ]
        );
    }
}
