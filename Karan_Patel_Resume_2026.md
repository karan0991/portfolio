# Karan Patel
Lalor, VIC, Australia | 0473 643 861 | karanp.0906@gmail.com | www.linkedin.com/in/karan-patel-628b28295 | github.com/karan0991

---

## Education & Academic Strengths

**Bachelor of Computer Science (Major: Cyber Security)** — RMIT University, Melbourne, VIC | Mar 2024 – Dec 2026
- **Core Coursework:** Computational Machine Learning, Software Engineering Fundamentals, Blockchain Technology Fundamentals, Decentralized Application Development, Data Communication & Net-Centric Computing, Cyber Attack Analysis & Incident Response, Computer & Internet Forensics
- **Academic & Capstone Highlights:**
  - **Industry Client Capstone (COSC2408):** Equal 25% contributor (125 logged hours across 12 Jira Scrum sprints) delivering an industry-sponsored LLM hallucination verification platform for LatMatrix.
  - **Systems, Cryptography & Software Engineering:** Built [RoadRegistry](https://github.com/karan0991/portfolio/tree/master/projects/roadregistry-java) (Java 17, Maven, JUnit 5, GitHub Actions CI) enforcing ID/age immutability and rolling demerit suspension rules, a 4-node [BFT Distributed Ledger](https://github.com/karan0991/portfolio/tree/master/projects/bft-distributed-ledger) in pure Python stdlib (`n >= 3f+1` consensus, Extended Euclidean RSA, Harn multi-signatures), and an 8-table relational SQL schema for **WasteStop AU**.

---

## Portfolio Projects

**LATVerifyAI — LLM Hallucination Detection Platform** | *Next.js 16, React 19, TypeScript, FastAPI, Python, Firebase, Stripe* | https://github.com/karan0991/portfolio/tree/master/projects/latverifyai-hallucination-detector
- Engineered authenticated Next.js 16 / React 19 / TypeScript client workflows integrating Firebase Auth (email/password, Google and GitHub OAuth, password reset), client-side input validation, auth-proxying Next.js API routes, and user-scoped Cloud Firestore history.
- Built tiered Stripe checkout/portal billing with multi-currency support, an Admin dashboard managing free/pro/enterprise quotas, feedback submission flows, Project Charter docs, and AWS/GCP/Azure cost analysis across a 4-person Scrum team.
- Contributed to a FastAPI / spaCy / Gemini 2.5 Flash RAG verification backend (Wikipedia, Wikidata, Google Search) capped at 3 concurrent jobs, 4 parallel LLM calls, and 30s timeouts, supporting abstention-aware weighted voting that raised factual consensus from 0% to 100%.

**Colon Histopathology Cell Classification Pipeline** | *Python, PyTorch, Torchvision (ResNet18), scikit-learn, NumPy, Pandas* | https://github.com/karan0991/portfolio/tree/master/projects/colon-histopathology-ml
- Built an end-to-end PyTorch computer vision pipeline across 20,280 27x27 RGB tissue patches (98 patients) for binary cancer detection (`isCancerous`) and 9,890 patches (60 patients) for 4-class `cellType` classification, enforcing patient-level `GroupShuffleSplit` (60/20/20) to prevent data leakage.
- Benchmarked Random Forest, PCA + RBF-SVM (2,187 to 100 features), a 3-layer custom CNN, CIFAR-10 transfer learning, and upsampled (224x224) ImageNet-pretrained ResNet18 with class-weighted `CrossEntropyLoss` and Cosine Annealing LR (0.0003, 30 epochs), achieving **0.9081 Macro F1 (92.67% accuracy)** on cancer detection and **0.6414 Macro F1 (70.58% accuracy)** on unseen patients.

**Commit-Reveal Decentralized Voting DApp** | *Solidity, Web3.js v4, Ethereum (Sepolia), MetaMask (EIP-1193), JavaScript* | https://github.com/karan0991/portfolio/tree/master/projects/commit-reveal-voting-dapp
- Authored and deployed `S4083503_Voting.sol` (`0x32BA99EE92DF3fDBc4A9d85Ae844F7E322D08Ed5` on Sepolia) enforcing a 4-phase commit-reveal protocol (`Setup`, `Commit`, `Reveal`, `Finalized`) using 16-byte CSPRNG salts (`crypto.getRandomValues`) and `keccak256` commitments to prevent calldata vote leakage and frontrunning.
- Implemented `onlyAdmin`/`inPhase` access guards, O(1) whitelist management with swap-and-pop removal, tie-aware `tallyResults()`, and Web3.js `.call()` dry-run pre-flight simulation before `.send()`, catching state/role reverts with zero wasted gas across 14 verified end-to-end Sepolia test cases.

**Enterprise Threat Hunting, Network & Malware Forensics** | *Suricata, Wireshark, Ghidra 12.0.4, Volatility 3, FTK Imager, Autopsy, Bash/jq* | https://github.com/karan0991/portfolio/tree/master/projects/enterprise-threat-hunting-forensics
- Triaged 199,960 web access log records via Bash pipelines for SQLi, LFI, XSS, and scanner probes, and correlated Wireshark captures with Suricata (`eve.json`/`jq`) to isolate a 14,765-packet TCP ACK flood (7,133 pkt/s) and QakBot C2 traffic (70 JA3 matches, 78 null-SNI TLS flows).
- Executed Volatility 3 memory forensics (`pslist`, `psscan`, `malfind` RWX injection), FTK Imager / Autopsy evidence recovery, and Ghidra 12.0.4 static decompilation of an unsigned 64-bit Delphi Trojan, identifying TLS anti-debugging (`FUN_00417e70`) and `SetWindowLongPtrW` keystroke hooks.

---

## Technical Skills

- **Languages:** Python, TypeScript, JavaScript, Java 17, Solidity, PHP, SQL, C, Bash
- **Frameworks & Libraries:** Next.js 16, React 19, FastAPI, PyTorch, Torchvision, scikit-learn, NumPy, Pandas, spaCy, Web3.js v4, JUnit 5
- **Cloud, DevOps & Infrastructure:** Firebase (Auth, Cloud Firestore), Docker, GitHub Actions CI/CD, Railway, AWS EC2, Linux, MetaMask (EIP-1193), Stripe API, `iptables`
- **Databases & Tools:** Cloud Firestore, SQLite, Relational SQL, Git, Maven, Jira, Wireshark, Suricata (`jq`), Volatility 3, Ghidra, FTK Imager, Autopsy, Nmap, Scapy

---

## Certifications, Hackathons & Experience

- **Certifications & Technical Programs:**
  - **Certificate of Cloud Security Knowledge (CCSK v5)** — Cloud Security Alliance (CSA) | Aug 2026 *(Verification Code: `yUCcv6th2evKJSMteHpPERGG`)*
  - **Study Australia Industry Experience Program** | Sep 2025

- **Experience:**
  - **Food Service Assistant** — Estia Aged Care, Victoria, Australia | Sep 2024 – Present
    - Coordinated 30+ daily meal deliveries under regulated food-safety, hygiene, and allergen protocols alongside kitchen and care teams during peak service shifts.
    - Maintained hazard-free preparation workstations and dependable roster coverage across recurring shifts.
  - **Retail Sales Assistant** — Big Bazaar, Lalor, VIC | Apr 2024 – Aug 2024
    - Processed 50+ daily POS transactions, assisted 30+ customers per shift, and reconciled stock across 10+ inventory categories while studying full-time.
