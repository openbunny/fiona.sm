use rpgpie_sop::RPGSOP;

fn main() {
    sop::cli::main(&mut RPGSOP::default(), sop::cli::Variant::Verification);
}
