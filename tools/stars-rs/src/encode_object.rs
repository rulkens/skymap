//! Frames one v2 octree object (index or chunk) — port of the retired TS `encodeOctreeObject.ts` (now `tests/helpers/octree/`):
//! magic, version, header length, JSON padded with spaces to 8, the node table, then each
//! column aligned to 8 with zero gaps. Columns arrive already quantised and packed.

use crate::octree_format::{
    ColumnStore, NODE_BLOB_COUNT_OFFSET, NODE_CHILD_MASK_OFFSET, NODE_CHUNK_REF_OFFSET,
    NODE_FIRST_RECORD_OFFSET, NODE_LEVEL_OFFSET, NODE_MORTON_OFFSET, NODE_OWN_COUNT_OFFSET,
    OCTREE_ALIGN, OCTREE_HEADER_BYTES_OFFSET, OCTREE_JSON_OFFSET, OCTREE_JSON_PAD_BYTE,
    OCTREE_NODE_BYTES, OCTREE_VERSION, OCTREE_VERSION_OFFSET,
};

/// One node row as the file stores it. `first_record` is object-local once chunked.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct NodeRow {
    pub morton: u32,
    /// 0 = finest cell.
    pub level: u8,
    /// Non-zero ⇒ a blob record follows the row's own records.
    pub child_mask: u8,
    pub first_record: u32,
    pub own: u32,
    /// Real records the blob stands for.
    pub blob: u32,
    /// Index into the index header's `chunks`, `NO_CHUNK_REF` when none.
    pub chunk_ref: u32,
}

impl NodeRow {
    /// Own records plus the blob, if any: the row's share of the record columns.
    pub(crate) fn records(&self) -> u32 {
        self.own + u32::from(self.child_mask != 0)
    }
}

pub(crate) fn encode_octree_object(
    magic: &[u8; 4],
    header_json: &str,
    nodes: &[NodeRow],
    columns: &[(ColumnStore, &[u8])],
) -> Vec<u8> {
    let json = header_json.as_bytes();
    let node_table = (OCTREE_JSON_OFFSET + json.len()).next_multiple_of(OCTREE_ALIGN);
    let mut cursor = node_table + nodes.len() * OCTREE_NODE_BYTES;
    let records = columns
        .first()
        .map(|(store, bytes)| bytes.len() / store.bytes());
    let starts: Vec<usize> = columns
        .iter()
        .map(|(store, bytes)| {
            assert_eq!(
                Some(bytes.len()),
                records.map(|n| n * store.bytes()),
                "columns disagree on record count"
            );
            let start = cursor.next_multiple_of(OCTREE_ALIGN);
            cursor = start + bytes.len();
            start
        })
        .collect();

    let mut out = vec![0u8; cursor];
    out[..4].copy_from_slice(magic);
    put(
        &mut out,
        OCTREE_VERSION_OFFSET,
        &OCTREE_VERSION.to_le_bytes(),
    );
    let header_bytes = (node_table - OCTREE_JSON_OFFSET) as u32;
    put(
        &mut out,
        OCTREE_HEADER_BYTES_OFFSET,
        &header_bytes.to_le_bytes(),
    );
    put(&mut out, OCTREE_JSON_OFFSET, json);
    out[OCTREE_JSON_OFFSET + json.len()..node_table].fill(OCTREE_JSON_PAD_BYTE);

    for (i, n) in nodes.iter().enumerate() {
        let b = node_table + i * OCTREE_NODE_BYTES;
        put(&mut out, b + NODE_MORTON_OFFSET, &n.morton.to_le_bytes());
        out[b + NODE_LEVEL_OFFSET] = n.level;
        out[b + NODE_CHILD_MASK_OFFSET] = n.child_mask;
        put(
            &mut out,
            b + NODE_FIRST_RECORD_OFFSET,
            &n.first_record.to_le_bytes(),
        );
        put(&mut out, b + NODE_OWN_COUNT_OFFSET, &n.own.to_le_bytes());
        put(&mut out, b + NODE_BLOB_COUNT_OFFSET, &n.blob.to_le_bytes());
        put(
            &mut out,
            b + NODE_CHUNK_REF_OFFSET,
            &n.chunk_ref.to_le_bytes(),
        );
    }
    for ((_, bytes), start) in columns.iter().zip(starts) {
        put(&mut out, start, bytes);
    }
    out
}

fn put(out: &mut [u8], at: usize, bytes: &[u8]) {
    out[at..at + bytes.len()].copy_from_slice(bytes);
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::octree_format::{
        NO_CHUNK_REF, OCTREE_CHUNK_MAGIC, U16X3_Y_BYTE_OFFSET, U16X3_Z_BYTE_OFFSET,
    };

    #[test]
    fn encoded_object_matches_ts_bytes() {
        // Golden from the TS `encodeOctreeObject` (a one-off tsx script, not kept) over this
        // header, these two rows, and the star schema's raw columns below.
        let header = r#"{"kind":"chunk","level":1,"morton":5,"nodes":2,"records":3,"chunks":[]}"#;
        let nodes = [
            NodeRow {
                morton: 40,
                level: 0,
                child_mask: 0,
                first_record: 0,
                own: 2,
                blob: 0,
                chunk_ref: NO_CHUNK_REF,
            },
            NodeRow {
                morton: 5,
                level: 1,
                child_mask: 0b1,
                first_record: 2,
                own: 0,
                blob: 2,
                chunk_ref: 7,
            },
        ];
        let offset_raw: [u16; 9] = [0, 1, 65535, 258, 4660, 32768, 7, 300, 65534];
        let mut offset = vec![0u8; 3 * ColumnStore::U16x3.bytes()];
        for (r, xyz) in offset_raw.chunks(3).enumerate() {
            let b = r * ColumnStore::U16x3.bytes();
            for (a, at) in [0, U16X3_Y_BYTE_OFFSET, U16X3_Z_BYTE_OFFSET]
                .into_iter()
                .enumerate()
            {
                offset[b + at..b + at + 2].copy_from_slice(&xyz[a].to_le_bytes());
            }
        }
        let abs_mag = [0u8, 127, 255];
        let colour = [63u8, 1, 200];
        let bytes = encode_octree_object(
            OCTREE_CHUNK_MAGIC,
            header,
            &nodes,
            &[
                (ColumnStore::U16x3, &offset),
                (ColumnStore::U8, &abs_mag),
                (ColumnStore::U8, &colour),
            ],
        );
        let golden = include_bytes!(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/tests/golden/encoded_chunk.bin"
        ));
        assert_eq!(bytes, golden);
    }
}
