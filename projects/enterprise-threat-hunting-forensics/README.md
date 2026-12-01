# Enterprise Threat Hunting, Network & Malware Forensics

Curated security investigation reports spanning SOC log triage, IDS signature correlation, volatile memory analysis, disk/mobile evidence acquisition, and static malware reverse engineering *(raw PCAP, disk `.001`, and memory dump binaries excluded from Git)*.

## Investigations Highlighted
1. **Network Threat Hunting & QakBot Incident Response (`A3_qakbot_suricata_ir.pdf`, `A2_memory_network_forensics.pdf`)**
   - Triaged **199,960** web server access log entries using Bash (`awk`/`grep`/`sort`/`uniq`) to isolate SQLi, LFI, XSS, and automated vulnerability scanner probes (`Nikto`/`sqlmap`).
   - Correlated Wireshark captures with Suricata (`eve.json` + `jq`) to diagnose a **14,765-packet TCP ACK flood** (`7,133 pkt/s`) and QakBot C2 traffic (`68.1.115.106:443`, `70` JA3 matches, `78` null-SNI TLS flows).
2. **Malware Reverse Engineering (`A1_incident_response_malware_reversing.pdf`)**
   - Statically analyzed an unsigned 64-bit Delphi PE trojan (`DeviceBackup`) in **Ghidra 12.0.4**, identifying TLS anti-debug checks (`FUN_00417e70`), persistence paths (`%APPDATA%\PersBackup6\Persbackup.cfg`), and `SetWindowLongPtrW` window-subclassing keystroke hooks, paired with MITRE ATT&CK kill-chain mapping.
3. **Host Disk, Memory & Mobile Forensics (`A1_digital_forensics.pdf`, `A2_memory_network_forensics.pdf`, `A3_forensics_lab.pdf`)**
   - Executed **Volatility 3** triage (`windows.info`, `pslist`, `psscan`, `malfind` RWX injection, `hivelist`, `dlllist`), **FTK Imager** / **Autopsy 4.22** hash-verified disk recovery, and rooted Android `dd` + SQLite (`contacts2.db`, `mmssms.db`) artifact extraction.
