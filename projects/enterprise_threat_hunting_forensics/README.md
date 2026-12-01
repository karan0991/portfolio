# Enterprise Threat Hunting, Network & Malware Forensics

Security investigation portfolio spanning SOC log triage, IDS signature correlation, volatile memory analysis, disk/mobile evidence recovery, and static malware reverse engineering.

## Investigations Highlighted
1. **Network Threat Hunting & QakBot Incident Response** (`reports/qakbot_suricata_ids_incident_response_report.pdf`, `reports/memory_and_pcap_network_forensics_report.pdf`)
   - Triaged **199,960** web server access log entries using Bash (`awk`/`grep`/`sort`/`uniq`) to isolate SQLi, LFI, XSS, and automated vulnerability scanner probes (`Nikto`/`sqlmap`).
   - Correlated Wireshark captures with Suricata (`eve.json` + `jq`) to diagnose a **14,765-packet TCP ACK flood** (`7,133 pkt/s`) and QakBot C2 traffic (`68.1.115.106:443`, `70` JA3 matches, `78` null-SNI TLS flows).
2. **Malware Reverse Engineering** (`reports/delphi_trojan_reversing_and_ir_report.pdf`)
   - Statically analyzed an unsigned 64-bit Delphi PE trojan (`DeviceBackup`) in **Ghidra 12.0.4**, identifying TLS anti-debug checks (`FUN_00417e70`), persistence paths (`%APPDATA%\PersBackup6\Persbackup.cfg`), and `SetWindowLongPtrW` window-subclassing keystroke hooks, paired with MITRE ATT&CK kill-chain mapping.
3. **Host Disk, Memory & Mobile Forensics** (`reports/disk_and_mobile_forensics_report.pdf`, `reports/memory_and_pcap_network_forensics_report.pdf`, `reports/malware_and_memory_triage_report.pdf`)
   - Executed **Volatility 3** triage (`windows.info`, `pslist`, `psscan`, `malfind` RWX injection, `hivelist`, `dlllist`), **FTK Imager** / **Autopsy 4.22** hash-verified disk recovery, and rooted Android `dd` + SQLite (`contacts2.db`, `mmssms.db`) artifact extraction.

## Folder Layout
- `reports/` — Published analytical incident-response and digital forensics reports (tracked in Git)
- `evidence/` — Supporting PCAP captures (`network_traffic_case*.pcap`), `web_server_access.log`, raw disk/memory images, and working drafts *(preserved locally and excluded via `.gitignore`)*
