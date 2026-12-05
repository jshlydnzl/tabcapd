mod native_host;
mod pressure;

fn main() -> std::io::Result<()> {
    native_host::serve(std::io::stdin().lock(), std::io::stdout().lock())
}
