//! Quantises and encodes every object — port of `tools/octree/writeOctreeCatalog.ts`. An object's
//! header names its child chunks' hashes, so children encode before parents (descending id, since
//! ids run breadth-first) and the index comes last: written in this order, a crash mid-bake never
//! leaves an object naming a chunk that is not on disk. Header JSON keeps the TS key order and
//! `JSON.stringify` number text, because it is hashed into the file names.

use crate::chunk::{OctreeObject, OctreeObjects};
use crate::content_hash::content_hash8;
use crate::encode_object::encode_octree_object;
use crate::format::Grid;
use crate::js_json::js_number;
use crate::js_math::js_round;
use crate::octree_format::{
    ColumnStore, OCTREE_CHUNK_MAGIC, OCTREE_INDEX_MAGIC, OFFSET_FRACTION_LEVELS,
    STAR_COLUMN_SCHEMA, U16X3_Y_BYTE_OFFSET, U16X3_Z_BYTE_OFFSET,
};
use crate::stratify::Stratify;

/// What the index header carries beyond the objects (`OctreeCatalogMeta`); the family is `star`.
pub(crate) struct CatalogMeta<'a> {
    pub grid: &'a Grid,
    pub stratify: &'a Stratify,
    pub star_count: usize,
}

/// Every object as `(path, bytes)` in write order: chunks `<name>/<level>-<morton>.<hash8>.bin`
/// children first, then the index `<name>.bin`.
pub(crate) fn write_catalog(
    objects: &OctreeObjects,
    meta: &CatalogMeta,
    name: &str,
) -> Vec<(String, Vec<u8>)> {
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
        files.push((format!("{name}/{}-{}.{hash}.bin", c.level, c.morton), bytes));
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
        format!("{name}.bin"),
        encode(OCTREE_INDEX_MAGIC, &header, &objects.index),
    ));
    files
}

/// Quantises the star columns (`quantiseColumn`) and frames the object.
fn encode(magic: &[u8; 4], header: &str, object: &OctreeObject) -> Vec<u8> {
    let [offset_schema, abs_mag_schema, colour_schema] = &STAR_COLUMN_SCHEMA;
    debug_assert_eq!(offset_schema.store, ColumnStore::U16x3);
    let mut offset = vec![0u8; object.columns.abs_mag.len() * ColumnStore::U16x3.bytes()];
    for (r, xyz) in object.columns.offset.chunks_exact(3).enumerate() {
        let b = r * ColumnStore::U16x3.bytes();
        for (f, at) in xyz
            .iter()
            .zip([0, U16X3_Y_BYTE_OFFSET, U16X3_Z_BYTE_OFFSET])
        {
            let raw = js_round(*f as f64 * OFFSET_FRACTION_LEVELS)
                .clamp(0.0, OFFSET_FRACTION_LEVELS - 1.0);
            offset[b + at..b + at + 2].copy_from_slice(&(raw as u16).to_le_bytes());
        }
    }
    let bin = |values: &[f32], q0: f64, q1: f64| -> Vec<u8> {
        values
            .iter()
            .map(|&v| js_round((v as f64 - q0) / q1).clamp(0.0, u8::MAX as f64) as u8)
            .collect()
    };
    let abs_mag = bin(
        &object.columns.abs_mag,
        abs_mag_schema.q0,
        abs_mag_schema.q1,
    );
    let colour = bin(&object.columns.colour, colour_schema.q0, colour_schema.q1);
    encode_octree_object(
        magic,
        header,
        &object.nodes,
        &[
            (ColumnStore::U16x3, &offset),
            (ColumnStore::U8, &abs_mag),
            (ColumnStore::U8, &colour),
        ],
    )
}
