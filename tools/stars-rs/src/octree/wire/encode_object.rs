//! Frames one v2 octree object (index or chunk), the layout `tests/helpers/octree/encodeOctreeObject.ts` writes too:
//! magic, version, header length, JSON padded with spaces to 8, the node table, then each
//! column aligned to 8 with zero gaps. Columns arrive already quantised and packed.

use crate::octree::wire::octree_format::{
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
