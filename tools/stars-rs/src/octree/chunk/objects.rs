//! The object types a chunking produces (index + chunks, each its rows and records) and the row gather.

use crate::octree::stratify::{StarColumns, StratifiedTree};
use crate::octree::wire::encode_object::NodeRow;

/// Rows and their records, `first_record` local to the object.
pub(crate) struct OctreeObject {
    pub nodes: Vec<NodeRow>,
    pub columns: StarColumns,
}

impl OctreeObject {
    pub(crate) fn records(&self) -> u32 {
        self.nodes.iter().map(NodeRow::records).sum()
    }
}

pub(crate) struct ChunkObject {
    /// The first root's level and Morton key, which name the file.
    pub level: u8,
    pub morton: u32,
    /// Id of the chunk whose rows hold this chunk's roots; `None` when the index holds them.
    pub parent: Option<usize>,
    /// The parent object's rows that root this chunk, in Morton order.
    pub roots: Vec<u32>,
    /// Catalog-global ordinal of its first record.
    pub record_base: u32,
    pub object: OctreeObject,
}

pub(crate) struct OctreeObjects {
    pub index: OctreeObject,
    pub chunk_capacity: usize,
    pub chunk_node_cap: usize,
    /// Indexed by chunk id.
    pub chunks: Vec<ChunkObject>,
}

/// Copies `rows` (ascending) and their records into a fresh object, `first_record` from 0.
pub(super) fn gather_rows(
    tree: &StratifiedTree,
    rows: &[usize],
    chunk_ref_of: impl Fn(usize) -> u32,
) -> OctreeObject {
    let mut nodes = Vec::with_capacity(rows.len());
    let mut columns = StarColumns {
        offset: Vec::new(),
        abs_mag: Vec::new(),
        colour: Vec::new(),
    };
    for &row in rows {
        let src = tree.nodes[row];
        nodes.push(NodeRow {
            first_record: columns.abs_mag.len() as u32,
            chunk_ref: chunk_ref_of(row),
            ..src
        });
        let (from, to) = (
            src.first_record as usize,
            (src.first_record + src.records()) as usize,
        );
        columns
            .offset
            .extend_from_slice(&tree.columns.offset[3 * from..3 * to]);
        columns
            .abs_mag
            .extend_from_slice(&tree.columns.abs_mag[from..to]);
        columns
            .colour
            .extend_from_slice(&tree.columns.colour[from..to]);
    }
    OctreeObject { nodes, columns }
}
