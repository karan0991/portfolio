# Commit-Reveal Decentralized Voting DApp

Solo Ethereum decentralized voting application implementing an on-chain 4-phase commit-reveal protocol to prevent mempool/calldata vote leakage and frontrunning.

- **Network:** Ethereum Sepolia Testnet
- **Deployed Contract:** `0x32BA99EE92DF3fDBc4A9d85Ae844F7E322D08Ed5`

## Key Architecture & Security Controls
- **4-Phase Lifecycle (`CommitRevealVoting.sol`):** `Setup` -> `Commit` -> `Reveal` -> `Finalized`, guarded by `onlyAdmin` and `inPhase` modifiers.
- **Privacy-Preserving Commitments:** Client browser generates a 16-byte CSPRNG salt (`window.crypto.getRandomValues`) and commits `keccak256(abi.encodePacked(optionIndex, salt, msg.sender))` during `Commit`, keeping choices hidden until `Reveal`.
- **Gas-Safe Pre-Flight Validation (`app.js`):** Executes Web3.js v4 `.call()` dry-run simulations before submitting `.send()` MetaMask (EIP-1193) transactions to block state/role reverts without burning gas.
- **Whitelist & Tie-Aware Tally:** `O(1)` voter whitelist mapping with swap-and-pop removal and multi-winner tie detection in `tallyResults()`.
- **Verification:** Verified across 14 end-to-end test steps on Sepolia (`commit_reveal_voting_architecture.pdf`).

## Contents
- `CommitRevealVoting.sol` — Solidity smart contract (`^0.8.19`)
- `index.html`, `style.css`, `app.js`, `web3.min.js` — Web3.js v4 + MetaMask frontend
- `commit_reveal_voting_architecture.pdf` — Architecture specification & Sepolia test evidence
