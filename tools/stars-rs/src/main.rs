//! stars-rs: the Gaia star bake. The pipeline lives in `bake.rs`, the flags in `cli.rs`.

mod bake;
mod cli;
mod constellations;
mod format;
mod input;
mod js;
mod octree;

fn main() {
    match cli::parse_command() {
        cli::Command::Bake(args) => bake::run(&args),
        cli::Command::Fixtures { out } => octree::fixtures::write_fixtures(&out),
    }
}
