//! Quantises and encodes every object. An object's
//! header names its child chunks' hashes, so children encode before parents (descending id, since
//! ids run breadth-first) and the index comes last: written in this order, a crash mid-bake never
//! leaves an object naming a chunk that is not on disk. Header JSON keeps its fixed key order and
//! `JSON.stringify` number text, because it is hashed into the file names, which are in the shipped bake.

use crate::format::Grid;
use crate::js::json::js_number;
use crate::js::math::js_round;
use crate::octree::chunk::objects::{OctreeObject, OctreeObjects};
use crate::octree::stratify::Stratify;
use crate::octree::wire::content_hash::content_hash8;
use crate::octree::wire::encode_object::encode_octree_object;
use crate::octree::wire::octree_format::{
    ColumnStore, OCTREE_CHUNK_MAGIC, OCTREE_INDEX_MAGIC, OFFSET_FRACTION_LEVELS,
    STAR_COLUMN_SCHEMA, U16X3_Y_BYTE_OFFSET, U16X3_Z_BYTE_OFFSET,
};

/// `STAR_OCTREE_FAMILY.dataPrefix` (starOctreeFamily.ts) + the star catalog name (octreeCatalogs.ts).
const STAR_CATALOG_PATH: &str = "star-catalog/v2/stars";

/// What the index header carries beyond the objects (`OctreeCatalogMeta`); the family is `star`.
pub(crate) struct CatalogMeta<'a> {
    pub grid: &'a Grid,
    pub stratify: &'a Stratify,
    pub star_count: usize,
}

/// Every object as `(path, bytes)` in write order: chunks `<star-catalog path>/<level>-<morton>.<hash8>.bin`
/// children first, then the index `<star-catalog path>.bin`.
pub(crate) fn write_catalog(objects: &OctreeObjects, meta: &CatalogMeta) -> Vec<(String, Vec<u8>)> {
    let mut kids: Vec<Vec<usize>> = vec![Vec::new(); objects.chunks.len() + 1];
    let slot = |parent: Option<usize>| parent.map_or(0, |p| p + 1);
    for (id, c) in objects.chunks.iter().enumerate() {
        kids[slot(c.parent)].push(id);
    }
    let mut refs: Vec<String> = vec![String::new(); objects.chunks.len()];
    let refs_under = |refs: &[String], parent: Option<usize>| {
        let list: Vec<&str> = kids[slot(parent)]
            .iter()
            .map(|&id| refs[id].as_str())
            .collect();
        format!("[{}]", list.join(","))
    };

    let mut files = Vec::with_capacity(objects.chunks.len() + 1);
    for id in (0..objects.chunks.len()).rev() {
        let c = &objects.chunks[id];
        let (nodes, records) = (c.object.nodes.len(), c.object.records());
        let header = format!(
            r#"{{"kind":"chunk","level":{},"morton":{},"nodes":{nodes},"records":{records},"chunks":{}}}"#,
            c.level,
            c.morton,
            refs_under(&refs, Some(id))
        );
        let bytes = encode(OCTREE_CHUNK_MAGIC, &header, &c.object);
        let hash = content_hash8(&bytes);
        let roots: Vec<String> = c.roots.iter().map(u32::to_string).collect();
        refs[id] = format!(
            r#"{{"id":{id},"level":{},"morton":{},"roots":[{}],"hash":"{hash}","bytes":{},"nodes":{nodes},"records":{records},"recordBase":{}}}"#,
            c.level,
            c.morton,
            roots.join(","),
            bytes.len(),
            c.record_base
        );
        files.push((
            format!("{STAR_CATALOG_PATH}/{}-{}.{hash}.bin", c.level, c.morton),
            bytes,
        ));
    }

    let (g, s) = (meta.grid, meta.stratify);
    let origin: Vec<String> = g.origin.iter().map(|&o| js_number(o)).collect();
    let columns: Vec<String> = STAR_COLUMN_SCHEMA
        .iter()
        .map(|c| {
            format!(
                r#"{{"id":"{}","store":"{}","q0":{},"q1":{}}}"#,
                c.id,
                c.store.name(),
                js_number(c.q0),
                js_number(c.q1)
            )
        })
        .collect();
    let header = format!(
        concat!(
            r#"{{"kind":"index","family":"star","#,
            r#""grid":{{"bits":{},"cellEdge":{},"origin":[{}]}},"#,
            r#""stratify":{{"thr":{},"mLim":{},"refUnit":{}}},"#,
            r#""chunkCapacity":{},"chunkNodeCap":{},"nodes":{},"records":{},"columns":[{}],"#,
            r#""stats":{{"starCount":{},"chunkCount":{}}},"chunks":{}}}"#
        ),
        g.morton_bits_per_axis,
        js_number(g.cell_edge_pc),
        origin.join(","),
        js_number(s.thr),
        js_number(s.m_lim),
        js_number(s.ref_unit),
        objects.chunk_capacity,
        objects.chunk_node_cap,
        objects.index.nodes.len(),
        objects.index.records(),
        columns.join(","),
        meta.star_count,
        objects.chunks.len(),
        refs_under(&refs, None)
    );
    files.push((
        format!("{STAR_CATALOG_PATH}.bin"),
        encode(OCTREE_INDEX_MAGIC, &header, &objects.index),
    ));
    files
}

/// Quantises the star columns (`quantiseColumn`) and frames the object. Each column's store comes
/// from `STAR_COLUMN_SCHEMA`, the same source as the header text.
fn encode(magic: &[u8; 4], header: &str, object: &OctreeObject) -> Vec<u8> {
    let c = &object.columns;
    let sources: [&[f32]; 3] = [&c.offset, &c.abs_mag, &c.colour];
    let quantised: Vec<(ColumnStore, Vec<u8>)> = STAR_COLUMN_SCHEMA
        .iter()
        .zip(sources)
        .map(|(col, values)| {
            let bytes = match col.store {
                ColumnStore::U16x3 => quantise_offsets(values),
                ColumnStore::U8 => values
                    .iter()
                    .map(|&v| {
                        js_round((v as f64 - col.q0) / col.q1).clamp(0.0, u8::MAX as f64) as u8
                    })
                    .collect(),
            };
            (col.store, bytes)
        })
        .collect();
    let columns: Vec<(ColumnStore, &[u8])> = quantised.iter().map(|(s, b)| (*s, &b[..])).collect();
    encode_octree_object(magic, header, &object.nodes, &columns)
}

fn quantise_offsets(values: &[f32]) -> Vec<u8> {
    let mut out = vec![0u8; values.len() / 3 * ColumnStore::U16x3.bytes()];
    for (r, xyz) in values.as_chunks::<3>().0.iter().enumerate() {
        let b = r * ColumnStore::U16x3.bytes();
        for (f, at) in xyz
            .iter()
            .zip([0, U16X3_Y_BYTE_OFFSET, U16X3_Z_BYTE_OFFSET])
        {
            let raw = js_round(*f as f64 * OFFSET_FRACTION_LEVELS)
                .clamp(0.0, OFFSET_FRACTION_LEVELS - 1.0);
            out[b + at..b + at + 2].copy_from_slice(&(raw as u16).to_le_bytes());
        }
    }
    out
}
