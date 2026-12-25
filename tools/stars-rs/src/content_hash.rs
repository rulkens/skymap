//! The content-hash infix of a chunk file name — port of `tools/utils/data/contentHash8.ts`.

use sha2::{Digest, Sha256};

/// The first 8 lowercase-hex characters of the SHA-256 of `bytes`.
pub(crate) fn content_hash8(bytes: &[u8]) -> String {
    Sha256::digest(bytes)[..4]
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn matches_node_crypto() {
        // `createHash('sha256').update('abc').digest('hex').slice(0, 8)`
        assert_eq!(content_hash8(b"abc"), "ba7816bf");
    }
}
