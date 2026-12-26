//! The 88-entry IAU abbreviation → Latin name table for the d3-celestial feature ids.

/// Expand a 3-letter IAU abbreviation (the d3-celestial feature `id`) to the
/// full Latin constellation name. An id absent from the table falls back to the
/// abbreviation itself so a FUTURE upstream addition still produces a (less
/// pretty) label rather than panicking. Every id in the vendored line data is
/// expected to hit the table proper — the completeness test asserts it, so a
/// typo in the 88-entry table fails tests instead of silently degrading a real
/// label to its 3-letter code.
pub(super) fn latin_name(abbr: &str) -> &'static str {
    latin_name_in_table(abbr).unwrap_or_else(|| Box::leak(abbr.to_string().into_boxed_str()))
}

/// The 88-entry IAU abbreviation → full Latin name table; `None` for an id not
/// in it. Split from `latin_name` so the completeness test can distinguish a
/// real table hit from the fallback: some Latin names ("Ara", "Leo") equal their
/// own abbreviation, so a name-vs-id comparison can't detect a fallthrough, but a
/// `None` can.
pub(super) fn latin_name_in_table(abbr: &str) -> Option<&'static str> {
    Some(match abbr {
        "And" => "Andromeda",
        "Ant" => "Antlia",
        "Aps" => "Apus",
        "Aqr" => "Aquarius",
        "Aql" => "Aquila",
        "Ara" => "Ara",
        "Ari" => "Aries",
        "Aur" => "Auriga",
        "Boo" => "Boötes",
        "Cae" => "Caelum",
        "Cam" => "Camelopardalis",
        "Cnc" => "Cancer",
        "CVn" => "Canes Venatici",
        "CMa" => "Canis Major",
        "CMi" => "Canis Minor",
        "Cap" => "Capricornus",
        "Car" => "Carina",
        "Cas" => "Cassiopeia",
        "Cen" => "Centaurus",
        "Cep" => "Cepheus",
        "Cet" => "Cetus",
        "Cha" => "Chamaeleon",
        "Cir" => "Circinus",
        "Col" => "Columba",
        "Com" => "Coma Berenices",
        "CrA" => "Corona Australis",
        "CrB" => "Corona Borealis",
        "Crv" => "Corvus",
        "Crt" => "Crater",
        "Cru" => "Crux",
        "Cyg" => "Cygnus",
        "Del" => "Delphinus",
        "Dor" => "Dorado",
        "Dra" => "Draco",
        "Equ" => "Equuleus",
        "Eri" => "Eridanus",
        "For" => "Fornax",
        "Gem" => "Gemini",
        "Gru" => "Grus",
        "Her" => "Hercules",
        "Hor" => "Horologium",
        "Hya" => "Hydra",
        "Hyi" => "Hydrus",
        "Ind" => "Indus",
        "Lac" => "Lacerta",
        "Leo" => "Leo",
        "LMi" => "Leo Minor",
        "Lep" => "Lepus",
        "Lib" => "Libra",
        "Lup" => "Lupus",
        "Lyn" => "Lynx",
        "Lyr" => "Lyra",
        "Men" => "Mensa",
        "Mic" => "Microscopium",
        "Mon" => "Monoceros",
        "Mus" => "Musca",
        "Nor" => "Norma",
        "Oct" => "Octans",
        "Oph" => "Ophiuchus",
        "Ori" => "Orion",
        "Pav" => "Pavo",
        "Peg" => "Pegasus",
        "Per" => "Perseus",
        "Phe" => "Phoenix",
        "Pic" => "Pictor",
        "Psc" => "Pisces",
        "PsA" => "Piscis Austrinus",
        "Pup" => "Puppis",
        "Pyx" => "Pyxis",
        "Ret" => "Reticulum",
        "Sge" => "Sagitta",
        "Sgr" => "Sagittarius",
        "Sco" => "Scorpius",
        "Scl" => "Sculptor",
        "Sct" => "Scutum",
        "Ser" => "Serpens",
        "Sex" => "Sextans",
        "Tau" => "Taurus",
        "Tel" => "Telescopium",
        "Tri" => "Triangulum",
        "TrA" => "Triangulum Australe",
        "Tuc" => "Tucana",
        "UMa" => "Ursa Major",
        "UMi" => "Ursa Minor",
        "Vel" => "Vela",
        "Vir" => "Virgo",
        "Vol" => "Volans",
        "Vul" => "Vulpecula",
        _ => return None,
    })
}
