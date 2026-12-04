use sequoia_sop::SQOP;

fn main() {
    sop::cli::main(&mut SQOP::default(), sop::cli::Variant::Full);
}
