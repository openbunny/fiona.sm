#let tools = (
  "Go",
  "Rust",
  "OCaml",
  "TypeScript",
  "AWS",
  "Kubernetes",
  "Docker",
  "Terraform",
  "Nix",
  "GitHub Actions",
  "gRPC",
  "PostgreSQL",
  "RabbitMQ",
)

#let topics = (
  "Trading systems",
  "risk management",
  "threat modeling",
  "agentic development",
)

#let identity = (
  name: "Fiona Pesch",
  contacts: (
    link("mailto:mail@fiona.sm", "mail@fiona.sm"),
    link("tel:+46727729346", "+46 72-772 93 46"),
    link("https://linkedin.com/in/fionapesch", "linkedin.com/in/fionapesch"),
    [German (native), English (C2)],
  ),
  headline: [Principal Software Engineer],
  description: "Principal software engineer. Kubernetes services on AWS, acquisition due diligence and integration, an ERP rewrite, live trading systems, and agent infrastructure.",
  keywords: tools + topics.map(lower),
  pgp: "4820FA938BA2573DE08E4FAD45B4B5460D72A034",
)
