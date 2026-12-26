//! The command line: `stars-rs bake` (every input path and `--out` a required flag, `--pages <n>` the
//! one optional) and `stars-rs fixtures --out <dir>`. A bad line exits 2, the launcher's contract.
//! `npm run build-stars` fills the bake flags from the raw-data registry:
//!   stars-rs bake --gaia-pages <dir> --gcns <f> --hip <f> --hip-xmatch <f> --famous-seed <f>
//!                 --constellation-lines <f> --constellation-overrides <f> --out <dir> [--pages <n>]
//!   stars-rs fixtures --out <dir>    # the committed test octrees (octree/fixtures.rs)

use rustc_hash::FxHashMap;
use std::path::PathBuf;

pub enum Command {
    Bake(Args),
    Fixtures { out: PathBuf },
}

pub struct Args {
    pub gaia_pages: PathBuf,
    pub gcns: PathBuf,
    pub hip: PathBuf,
    pub hip_xmatch: PathBuf,
    pub famous_seed: PathBuf,
    pub constellation_lines: PathBuf,
    pub constellation_overrides: PathBuf,
    /// Output root; also where the dust bricks are read from (`manifest.json`).
    pub out_dir: PathBuf,
    pub max_pages: Option<usize>,
}

/// Exit 2 with a message: the launcher's contract for a bad command line.
fn usage_error(msg: String) -> ! {
    eprintln!("stars-rs: {msg}");
    std::process::exit(2);
}

pub fn parse_command() -> Command {
    let argv: Vec<String> = std::env::args().skip(1).collect();
    if argv.first().map(String::as_str) == Some("fixtures") {
        return match &argv[1..] {
            [flag, out] if flag == "--out" => Command::Fixtures {
                out: PathBuf::from(out),
            },
            _ => usage_error("usage: stars-rs fixtures --out <dir>".into()),
        };
    }
    Command::Bake(parse_bake_args(&argv))
}

fn parse_bake_args(argv: &[String]) -> Args {
    if argv.first().map(String::as_str) != Some("bake") {
        usage_error("usage: stars-rs fixtures --out <dir> | stars-rs bake --gaia-pages <dir> --gcns <file> --hip <file> --hip-xmatch <file> --famous-seed <file> --constellation-lines <file> --constellation-overrides <file> --out <dir> [--pages <n>]".into());
    }
    let mut paths: FxHashMap<&str, PathBuf> = FxHashMap::default();
    let mut max_pages = None;
    let mut i = 1;
    while i < argv.len() {
        let flag = argv[i].as_str();
        let value = argv
            .get(i + 1)
            .unwrap_or_else(|| usage_error(format!("missing value for {flag}")));
        match flag {
            "--pages" => {
                max_pages = Some(value.parse().unwrap_or_else(|_| {
                    usage_error(format!("--pages needs a number, got {value}"))
                }))
            }
            "--gaia-pages"
            | "--gcns"
            | "--hip"
            | "--hip-xmatch"
            | "--famous-seed"
            | "--constellation-lines"
            | "--constellation-overrides"
            | "--out" => {
                paths.insert(flag, PathBuf::from(value));
            }
            other => usage_error(format!("unknown flag {other}")),
        }
        i += 2;
    }
    let mut take = |flag: &str| {
        paths
            .remove(flag)
            .unwrap_or_else(|| usage_error(format!("missing required flag {flag}")))
    };
    Args {
        gaia_pages: take("--gaia-pages"),
        gcns: take("--gcns"),
        hip: take("--hip"),
        hip_xmatch: take("--hip-xmatch"),
        famous_seed: take("--famous-seed"),
        constellation_lines: take("--constellation-lines"),
        constellation_overrides: take("--constellation-overrides"),
        out_dir: take("--out"),
        max_pages,
    }
}
