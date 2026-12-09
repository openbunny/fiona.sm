#import "template.typ": cv, employer, entry, role, section, summary, ym
#import "identity.typ": identity, tools, topics

#show: cv.with(..identity)

#summary("Summary", tools, topics)[
  8 years 6 months in production systems. Most recently, principal software engineer at a listed German software group: Kubernetes services on AWS, acquisition due diligence and integration, and an ERP rewrite led as product owner. Outside work I build crypto trading systems and agentic development infrastructure.
]

#section(
  "Work experience",
  [
    #employer(
      "The Platform Group",
      "Apr 2023 – Oct 2026",
      location: "Remote, Germany",
      start: ym(2023, 4),
      end: ym(2026, 10),
      note: [The Platform Group AG until 15 Dec 2025; The Platform Group SE & Co. KGaA thereafter. Listed, ticker TPG.],
    )[
      #entry(
        "Principal Software Engineer",
        "Mar 2025 – Oct 2026",
        start: ym(2025, 3),
        end: ym(2026, 10),
      )[
        - Technical due diligence on acquisitions with the CTO, CPO and CEO, then integration or replacement of acquired platforms, productivity improvements and cost reduction
        - Architecture and production operation of Go and Rust ConnectRPC microservices on AWS and Kubernetes with PostgreSQL, MySQL, MongoDB, Redis and RabbitMQ; Terraform and OpenTofu IaC across AWS, Azure and GitHub; GitHub Actions CI/CD, CloudWatch and ELK; year-round on-call
        - Security assessments of operations, codebases and partner API integrations across the group, technology research and development, and mentored 15 developers
      ]

      #entry(
        "Software Engineer & Product Owner",
        "Apr 2024 – Feb 2025",
        start: ym(2024, 4),
        end: ym(2025, 2),
      )[
        - Product owner of the group ERP rewrite with a team of 10 developers: technical architecture and technology planning
        - Defined Go and Rust as the service languages and wrote the Go and Symfony service templates
        - ConnectRPC services in Go and Rust: document generation, authentication, authorization, data transformation and transfer
      ]

      #entry(
        "Software Engineer",
        "Apr 2023 – Mar 2024",
        start: ym(2023, 4),
        end: ym(2024, 3),
      )[
        - Expanded and maintained the system landscape keeping millions of records in sync with more than 50 marketplaces, shop systems, carriers, partner ERP, PIM and merchandise systems and channel middleware: PHP, Go and Rust over REST, SOAP and file transfer with RabbitMQ queues
        - Migrated engineering workflows from Azure DevOps to GitHub, Jira and Confluence
      ]
    ]

    #employer(
      "Laudert GmbH + Co. KG",
      "Oct 2019 – Apr 2023",
      location: "Vreden, Germany",
      start: ym(2019, 10),
      end: ym(2023, 4),
    )[
      #role("Software Developer")[
        - Shopware, Oxid and Symfony e-commerce with TypeScript Vue, React and Next.js frontends, Docker and CI/CD
        - Taught trainees PHP, TypeScript, Vue, Symfony and Shopware development, architecture and DevOps
      ]
    ]

    #employer(
      "S.HE Business GmbH",
      "Apr 2018 – Sep 2025",
      location: "Ahaus, Germany",
      start: ym(2018, 4),
      end: ym(2025, 9),
    )[
      #role(
        "Software Engineer and Systems Administrator",
        note: [Full-time through Sep 2019. Part-time Oct 2019 – Sep 2025, concurrent with Laudert and then The Platform Group.],
      )[
        - Healthcare mobile app: Go backend on AWS Lambda, API Gateway and ECS Fargate with a React Native frontend
        - Shopware 5 and 6 plugins and webshops; NAS and telephone systems administration
      ]
    ]
  ],
)

#section(
  "Projects",
  total: false,
  [
    #entry(
      "Quantitative trading systems · Family & friends, Limassol, Cyprus",
      "Mar 2022 – Present",
      start: ym(2022, 3),
      end: none,
    )[
      - Perpetual futures funding-rate arbitrage between decentralized exchanges, traded live by an OCaml execution engine: exact arithmetic, write-ahead order journal, crash recovery, liquidation guards
      - Rust market-data platform over about 100 crypto, macro and regulatory sources, including Hyperliquid, dYdX v4, Binance, Bybit and OKX, with a funding-rate arbitrage scanner
      - Leakage-safe strategy evaluation: day-partitioned Parquet queried with DuckDB, purged time-series folds with embargo
    ]

    #entry(
      "Agent and security infrastructure",
      "2025 – Present",
      above: 8.95pt,
    )[
      - MicroVM sandbox for autonomous AI coding agents without host access: prover-checked egress policy, gateway-held credentials, results returned as an exact commit and re-verified offline against a check the agent cannot change
      - Agent harness: Nix-declared standards and skills for Claude Code and Codex, deterministic task routing, a crash-safe coordination ledger; headless Mac Studio agent server with key-only LAN SSH and audited root sessions
      - Declarative GrapheneOS hardening: Go controller over ADB and fastboot, Kotlin Device Owner app, Ed25519-signed policy envelopes and a threat model; Nix-declared macOS workstation with a gated software-admission policy
    ]
  ],
)

#section(
  "Education",
  total: false,
  [
    #entry(
      "B.Sc. Computer Science – Software Systems (not completed)",
      "Aug 2019 – Jan 2024",
      org: "Westphalian University of Applied Sciences",
      location: "Bocholt, Germany",
      start: ym(2019, 8),
      end: ym(2024, 1),
    )[
      - Top grade (1.0, German scale) in Cloud Programming, Mobile Applications, Internet Applications and Software Engineering
      - Coursework in Kubernetes, Helm and AWS EKS
    ]

    #entry(
      "IT Specialist – Application Development",
      "Aug 2019 – Jun 2021",
      org: "Chamber of Industry and Commerce (IHK)",
      location: "Münster, Germany",
      start: ym(2019, 8),
      end: ym(2021, 6),
    )[
      - Final project: Symfony middleware between the fuel-card services of several vendors
    ]

    #entry(
      "Electrical and Electronics Engineering Diploma",
      "Jul 2017 – Jun 2019",
      org: "Occupational College for Technology",
      location: "Ahaus, Germany",
      start: ym(2017, 7),
      end: ym(2019, 6),
    )[
    ]
  ],
)
