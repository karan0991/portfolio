// References & Concepts Applied from Tutorials And Lecture.
// - Lecture 10 & Tutorial 10 (Q6 & Q7): Hashing via web3.utils.soliditySha3 and keccak256
// - Lecture 11 (Security & Limitations): Commit-Reveal scheme; "private" variable privacy myth
// - Tutorial 5 & 6 (MetaMask & Web3.js): Provider setup, account/network reading, .call()
// - Tutorial 7: State changes with .send(), dry-run simulation (.call() before .send()), receipt logging

// Deployed contract address on Sepolia testnet
var contract_address = "0x32BA99EE92DF3fDBc4A9d85Ae844F7E322D08Ed5";

// ABI for S4083503_Voting.sol
var contract_abi = [
  {
    inputs: [
      {
        internalType: "bytes32",
        name: "_commitment",
        type: "bytes32",
      },
    ],
    name: "commitVote",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      {
        internalType: "string",
        name: "_topic",
        type: "string",
      },
      {
        internalType: "string[]",
        name: "_options",
        type: "string[]",
      },
    ],
    name: "createElection",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [],
    stateMutability: "nonpayable",
    type: "constructor",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "uint256",
        name: "electionId",
        type: "uint256",
      },
      {
        indexed: false,
        internalType: "string",
        name: "topic",
        type: "string",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "optionCount",
        type: "uint256",
      },
    ],
    name: "ElectionCreated",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "address",
        name: "resetBy",
        type: "address",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "previousElectionId",
        type: "uint256",
      },
    ],
    name: "ElectionReset",
    type: "event",
  },
  {
    inputs: [],
    name: "endVoting",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "enum S4083503_Voting.Phase",
        name: "newPhase",
        type: "uint8",
      },
    ],
    name: "PhaseChanged",
    type: "event",
  },
  {
    inputs: [
      {
        internalType: "address",
        name: "_voter",
        type: "address",
      },
    ],
    name: "registerVoter",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      {
        internalType: "address",
        name: "_voter",
        type: "address",
      },
    ],
    name: "removeVoter",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [],
    name: "resetElection",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "address",
        name: "finalizedBy",
        type: "address",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "totalVotesTallied",
        type: "uint256",
      },
    ],
    name: "ResultsFinalized",
    type: "event",
  },
  {
    inputs: [
      {
        internalType: "uint256",
        name: "_optionIndex",
        type: "uint256",
      },
      {
        internalType: "string",
        name: "_salt",
        type: "string",
      },
    ],
    name: "revealVote",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [],
    name: "startElection",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [],
    name: "tallyResults",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "address",
        name: "voter",
        type: "address",
      },
    ],
    name: "VoteCommitted",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "address",
        name: "voter",
        type: "address",
      },
      {
        indexed: true,
        internalType: "uint256",
        name: "optionIndex",
        type: "uint256",
      },
    ],
    name: "VoteRevealed",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "address",
        name: "voter",
        type: "address",
      },
    ],
    name: "VoterRegistered",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "address",
        name: "voter",
        type: "address",
      },
    ],
    name: "VoterRemoved",
    type: "event",
  },
  {
    inputs: [],
    name: "admin",
    outputs: [
      {
        internalType: "address",
        name: "",
        type: "address",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      {
        internalType: "uint256",
        name: "_optionIndex",
        type: "uint256",
      },
      {
        internalType: "string",
        name: "_salt",
        type: "string",
      },
      {
        internalType: "address",
        name: "_voter",
        type: "address",
      },
    ],
    name: "computeHash",
    outputs: [
      {
        internalType: "bytes32",
        name: "",
        type: "bytes32",
      },
    ],
    stateMutability: "pure",
    type: "function",
  },
  {
    inputs: [],
    name: "currentPhase",
    outputs: [
      {
        internalType: "enum S4083503_Voting.Phase",
        name: "",
        type: "uint8",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "electionId",
    outputs: [
      {
        internalType: "uint256",
        name: "",
        type: "uint256",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getElectionInfo",
    outputs: [
      {
        internalType: "string",
        name: "_topic",
        type: "string",
      },
      {
        internalType: "string[]",
        name: "_options",
        type: "string[]",
      },
      {
        internalType: "enum S4083503_Voting.Phase",
        name: "_phase",
        type: "uint8",
      },
      {
        internalType: "uint256",
        name: "_electionId",
        type: "uint256",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getMyStatus",
    outputs: [
      {
        internalType: "bool",
        name: "isRegistered",
        type: "bool",
      },
      {
        internalType: "bool",
        name: "committed",
        type: "bool",
      },
      {
        internalType: "bool",
        name: "revealed",
        type: "bool",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getRegisteredVoters",
    outputs: [
      {
        internalType: "address[]",
        name: "",
        type: "address[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getResults",
    outputs: [
      {
        internalType: "string[]",
        name: "_options",
        type: "string[]",
      },
      {
        internalType: "uint256[]",
        name: "_counts",
        type: "uint256[]",
      },
      {
        internalType: "uint256[]",
        name: "_winningIndices",
        type: "uint256[]",
      },
      {
        internalType: "uint256",
        name: "_totalRevealed",
        type: "uint256",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      {
        internalType: "address",
        name: "_voter",
        type: "address",
      },
    ],
    name: "getVoterStatusForAdmin",
    outputs: [
      {
        internalType: "bool",
        name: "isRegistered",
        type: "bool",
      },
      {
        internalType: "bool",
        name: "committed",
        type: "bool",
      },
      {
        internalType: "bool",
        name: "revealed",
        type: "bool",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getVotingStats",
    outputs: [
      {
        internalType: "uint256",
        name: "totalRegistered",
        type: "uint256",
      },
      {
        internalType: "uint256",
        name: "totalCommitted",
        type: "uint256",
      },
      {
        internalType: "uint256",
        name: "revealedCount",
        type: "uint256",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      {
        internalType: "address",
        name: "_addr",
        type: "address",
      },
    ],
    name: "isAdmin",
    outputs: [
      {
        internalType: "bool",
        name: "",
        type: "bool",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "topic",
    outputs: [
      {
        internalType: "string",
        name: "",
        type: "string",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
];

// App state variables
var web3 = null;
var userAddress = null;
var contract = null;
var isAdminUser = false;
var currentPhase = 0;
var currentElectionId = 0;
var votingOptions = [];

// Check if MetaMask is installed on page load
window.addEventListener("load", function () {
  if (typeof window.ethereum !== "undefined") {
    web3 = new Web3(window.ethereum);
    showStatus(
      'MetaMask is detected. Please click "Connect Wallet" to start.',
      "info",
    );
  } else {
    showStatus(
      "MetaMask is not installed. Please install MetaMask to use this app.",
      "error",
    );
  }
});

// Prompt user to connect wallet via MetaMask and auto-switch to Sepolia if needed
async function connectWallet() {
  if (!web3) {
    alert("Please install MetaMask first!");
    return;
  }
  try {
    var accounts = await window.ethereum.request({
      method: "eth_requestAccounts",
    });
    userAddress = accounts[0];
    document.getElementById("walletAddress").innerText = userAddress;

    // Check if network is Sepolia (chainId 0xaa36a7 = 11155111)
    var chainIdHex = await window.ethereum.request({ method: "eth_chainId" });
    if (chainIdHex !== "0xaa36a7") {
      try {
        await window.ethereum.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: "0xaa36a7" }],
        });
      } catch (switchErr) {
        console.warn("Network switch to Sepolia prompt:", switchErr);
      }
    }

    if (contract_address === "0x0000000000000000000000000000000000000000") {
      showStatus(
        "Wallet connected. NOTE: Paste the deployed contract address into app.js!",
        "info",
      );
    } else {
      contract = new web3.eth.Contract(contract_abi, contract_address);
    }

    await loadWalletInfo();
    await detectRole();
    await loadSessionInfo();
    await checkMyStatus();
    updateWarnings();

    showStatus("Connected with wallet: " + userAddress, "success");
  } catch (error) {
    console.error("Wallet connection failed:", error);
    showStatus(
      "Failed to connect wallet: " + (error.message || error),
      "error",
    );
  }
}

// Display ETH balance and network name
async function loadWalletInfo() {
  try {
    var balanceWei = await web3.eth.getBalance(userAddress);
    var balanceEth = web3.utils.fromWei(balanceWei, "ether");
    document.getElementById("walletBalance").innerText =
      parseFloat(balanceEth).toFixed(4);

    var chainId = await web3.eth.getChainId();
    var networks = {
      1: "Ethereum Mainnet",
      11155111: "Sepolia Testnet",
      1337: "Localhost (Hardhat/Ganache)",
    };
    var netName = networks[Number(chainId)] || "Chain ID: " + chainId;
    document.getElementById("networkName").innerText = netName;
  } catch (error) {
    console.error("loadWalletInfo error:", error);
  }
}

// Check if connected address is the admin
async function detectRole() {
  if (!contract || !userAddress) return;
  try {
    var adminCheck = await contract.methods.isAdmin(userAddress).call();
    isAdminUser = Boolean(adminCheck);

    var roleEl = document.getElementById("userRole");
    roleEl.innerText = isAdminUser ? "Admin" : "Voter / Participant";
    roleEl.className = isAdminUser ? "role-admin" : "role-participant";
  } catch (error) {
    console.error("detectRole error:", error);
    document.getElementById("userRole").innerText = "Unknown";
  }
}

// Fetch election state, phase, topic, options from contract
async function loadSessionInfo() {
  if (!contract) return;
  try {
    var info = await contract.methods.getElectionInfo().call();
    currentPhase = Number(info._phase);
    currentElectionId = Number(info._electionId);
    votingOptions = info._options || [];

    var phaseNames = [
      "Setup (0)",
      "Commit / Voting (1)",
      "Reveal / Validation (2)",
      "Finalized (3)",
    ];
    var phaseEl = document.getElementById("currentPhase");
    phaseEl.innerText = phaseNames[currentPhase] || "Unknown";
    phaseEl.className = "phase-badge phase-" + currentPhase;

    document.getElementById("electionIdDisplay").innerText =
      currentElectionId > 0 ? currentElectionId : "None";
    document.getElementById("votingTopic").innerText = info._topic
      ? info._topic
      : "No topic defined";

    displayOptionsList();
    populateCommitRadios();
    populateRevealRadios();
    await loadVotingStats();
  } catch (error) {
    console.error("loadSessionInfo error:", error);
  }
}

// Show candidate options in the overview section
function displayOptionsList() {
  var list = document.getElementById("optionsList");
  list.innerHTML = "";
  if (votingOptions.length === 0) {
    list.innerHTML = "<li>No options defined yet.</li>";
    return;
  }
  for (var i = 0; i < votingOptions.length; i++) {
    var li = document.createElement("li");
    li.innerText = votingOptions[i];
    list.appendChild(li);
  }
}

// Populate radio buttons for the commit panel
function populateCommitRadios() {
  var container = document.getElementById("voteOptionsContainer");
  container.innerHTML = "";
  if (votingOptions.length === 0) {
    container.innerHTML =
      "<p>No voting options available. Wait for election creation.</p>";
    return;
  }
  for (var i = 0; i < votingOptions.length; i++) {
    var div = document.createElement("div");
    div.innerHTML =
      "<label>" +
      '<input type="radio" name="commitVoteOption" value="' +
      i +
      '" onchange="updateComputedHashPreview()"> ' +
      "<strong>[" +
      i +
      "]</strong> " +
      votingOptions[i] +
      "</label>";
    container.appendChild(div);
  }
}

// Populate radio buttons for the reveal panel
function populateRevealRadios() {
  var container = document.getElementById("revealOptionsContainer");
  container.innerHTML = "";
  if (votingOptions.length === 0) {
    container.innerHTML = "<p>No options available.</p>";
    return;
  }
  for (var i = 0; i < votingOptions.length; i++) {
    var div = document.createElement("div");
    div.innerHTML =
      "<label>" +
      '<input type="radio" name="revealVoteOption" value="' +
      i +
      '"> ' +
      "<strong>[" +
      i +
      "]</strong> " +
      votingOptions[i] +
      "</label>";
    container.appendChild(div);
  }
}

// Load registered, committed, and revealed numbers
async function loadVotingStats() {
  if (!contract) return;
  try {
    var stats = await contract.methods.getVotingStats().call();
    document.getElementById("statRegistered").innerText = Number(
      stats.totalRegistered,
    );
    document.getElementById("statCommitted").innerText = Number(
      stats.totalCommitted,
    );
    document.getElementById("statRevealed").innerText = Number(
      stats.revealedCount,
    );
  } catch (error) {
    console.error("loadVotingStats error:", error);
  }
}

// Update guidance messages based on the current phase and user role
function updateWarnings() {
  var warnings = document.querySelectorAll(".warning");
  for (var i = 0; i < warnings.length; i++) {
    warnings[i].innerText = "";
  }

  if (!userAddress) return;

  // Admin section warnings
  if (!isAdminUser) {
    document.getElementById("warnCreate").innerText =
      "Only the Admin can create an election.";
    document.getElementById("warnEligibility").innerText =
      "Only the Admin can manage voter eligibility.";
    document.getElementById("warnFlow").innerText =
      "Only the Admin can transition election phases.";
  } else {
    if (currentPhase === 0) {
      document.getElementById("warnFlow").innerText =
        "Define options and register voters before starting the election.";
    } else if (currentPhase === 1) {
      document.getElementById("warnCreate").innerText =
        "Election is active (Commit phase). End voting before creating a new round.";
      document.getElementById("warnEligibility").innerText =
        "Voter eligibility can only be modified during Setup.";
    } else if (currentPhase === 2) {
      document.getElementById("warnCreate").innerText =
        "Voting ended (Reveal phase). Tally results before starting a new round.";
      document.getElementById("warnEligibility").innerText =
        "Voter eligibility cannot be modified in Reveal phase.";
    } else if (currentPhase === 3) {
      document.getElementById("warnCreate").innerText =
        'Election is finalized. Click "Reset Election" to prepare a new election cycle.';
    }
  }

  // Voter section warnings
  if (isAdminUser) {
    document.getElementById("warnCommit").innerText =
      "Admin address is restricted from voting to preserve election fairness.";
    document.getElementById("warnReveal").innerText =
      "Admin does not submit vote reveals.";
  } else {
    if (currentPhase === 0) {
      document.getElementById("warnCommit").innerText =
        "Voting is not active yet (currently in Setup phase).";
      document.getElementById("warnReveal").innerText =
        "Validation is not active yet (currently in Setup phase).";
    } else if (currentPhase === 1) {
      document.getElementById("warnReveal").innerText =
        "Reveal phase is not open yet. Please wait until Admin ends voting.";
    } else if (currentPhase === 2) {
      document.getElementById("warnCommit").innerText =
        "Commit phase is closed. No new vote commitments accepted.";
    } else if (currentPhase === 3) {
      document.getElementById("warnCommit").innerText =
        "Election finalized. Voting is closed.";
      document.getElementById("warnReveal").innerText =
        "Election finalized. Reveals are closed.";
    }
  }

  // Results warning
  if (currentPhase !== 3) {
    document.getElementById("warnResults").innerText =
      "Final results are only published and verifiable after Phase 3 (Finalized).";
  }
}

// Generate a random 16-byte hex salt using browser crypto (CSPRNG)
function generateRandomSalt() {
  var array = new Uint8Array(16);
  window.crypto.getRandomValues(array);
  var salt = Array.from(array, function (byte) {
    return byte.toString(16).padStart(2, "0");
  }).join("");

  document.getElementById("inputSalt").value = salt;
  updateComputedHashPreview();
}

// Copy the secret salt to clipboard so the voter can back it up
function copySaltToClipboard() {
  var salt = document.getElementById("inputSalt").value.trim();
  if (!salt) return alert("No salt to copy. Generate or type a salt first.");
  navigator.clipboard.writeText(salt).then(function () {
    alert(
      "Secret salt copied to clipboard! Keep this safe to reveal your vote.",
    );
  });
}

// Recompute and show hash preview in the UI whenever option or salt changes
function updateComputedHashPreview() {
  var selected = document.querySelector(
    'input[name="commitVoteOption"]:checked',
  );
  var salt = document.getElementById("inputSalt").value.trim();
  var hashDisplay = document.getElementById("computedHashDisplay");

  if (!selected || !salt || !userAddress || !web3) {
    hashDisplay.innerText =
      "Select an option, enter a salt, and ensure wallet is connected to preview hash";
    return;
  }

  var optionIndex = parseInt(selected.value, 10);
  try {
    // Equivalent to Solidity: keccak256(abi.encodePacked(optionIndex, salt, msg.sender))
    var hash = web3.utils.soliditySha3(
      { type: "uint256", value: optionIndex },
      { type: "string", value: salt },
      { type: "address", value: userAddress },
    );
    hashDisplay.innerText = hash;
  } catch (error) {
    hashDisplay.innerText = "Hash computation error: " + error.message;
  }
}

// Storage key for saving salt locally per election and voter
function getStorageKey() {
  return (
    "commit_reveal_vote_e" +
    currentElectionId +
    "_" +
    (userAddress ? userAddress.toLowerCase() : "")
  );
}

// Helper to auto-fill salt and choice from localStorage during Reveal phase
function autoFillSavedSalt() {
  var dataStr = localStorage.getItem(getStorageKey());
  if (!dataStr) {
    return alert(
      "No locally saved salt found for this election and wallet address.",
    );
  }
  try {
    var data = JSON.parse(dataStr);
    if (data.salt) {
      document.getElementById("revealSalt").value = data.salt;
      var radio = document.querySelector(
        'input[name="revealVoteOption"][value="' + data.optionIndex + '"]',
      );
      if (radio) radio.checked = true;
      showStatus(
        "Auto-filled saved option and salt for Election #" + currentElectionId,
        "info",
      );
    }
  } catch (e) {
    console.error("Error parsing saved vote data:", e);
  }
}

// Check caller's own voter status (registered, committed, revealed)
async function checkMyStatus() {
  if (!contract || !userAddress || isAdminUser) return;
  try {
    var status = await contract.methods
      .getMyStatus()
      .call({ from: userAddress });
    var elStatus = document.getElementById("myEligibilityStatus");
    var comStatus = document.getElementById("myCommitStatus");
    var revStatus = document.getElementById("myRevealStatus");

    elStatus.innerText = status.isRegistered
      ? "Registered (Eligible)"
      : "Not Registered (Ineligible)";
    elStatus.style.color = status.isRegistered ? "#27ae60" : "#c0392b";

    comStatus.innerText = status.committed ? "Yes (Commitment Stored)" : "No";
    comStatus.style.color = status.committed ? "#27ae60" : "#7f8c8d";

    revStatus.innerText = status.revealed ? "Yes (Vote Counted)" : "No";
    revStatus.style.color = status.revealed ? "#27ae60" : "#7f8c8d";

    if (currentPhase === 1) {
      if (!status.isRegistered) {
        document.getElementById("warnCommit").innerText =
          "You are not on the registered voter whitelist.";
      } else if (status.committed) {
        document.getElementById("warnCommit").innerText =
          "You have already submitted a commitment for this election.";
      }
    } else if (currentPhase === 2) {
      if (!status.committed) {
        document.getElementById("warnReveal").innerText =
          "You cannot reveal because no commitment was submitted.";
      } else if (status.revealed) {
        document.getElementById("warnReveal").innerText =
          "Your vote has already been validated and counted.";
      }
    }
  } catch (error) {
    console.error("checkMyStatus error:", error);
  }
}

// Submit vote commitment (Phase 1)
async function commitVote() {
  if (!contract || !userAddress) return alert("Connect wallet first");

  var selected = document.querySelector(
    'input[name="commitVoteOption"]:checked',
  );
  if (!selected) return showStatus("Please select a voting option.", "error");

  var salt = document.getElementById("inputSalt").value.trim();
  if (!salt)
    return showStatus("Please generate or enter a secret salt.", "error");

  var optionIndex = parseInt(selected.value, 10);

  // Compute hash on frontend before sending
  var commitmentHash = web3.utils.soliditySha3(
    { type: "uint256", value: optionIndex },
    { type: "string", value: salt },
    { type: "address", value: userAddress },
  );

  try {
    // Dry-run simulation first to test without spending gas
    showStatus("Simulating commitment submission (dry run)...", "info");
    await contract.methods
      .commitVote(commitmentHash)
      .call({ from: userAddress });

    // Store in localStorage so voter doesn't lose salt
    localStorage.setItem(
      getStorageKey(),
      JSON.stringify({
        electionId: currentElectionId,
        optionIndex: optionIndex,
        salt: salt,
        commitmentHash: commitmentHash,
      }),
    );

    // Send real transaction
    showStatus(
      "Simulation succeeded. Confirm transaction in MetaMask...",
      "info",
    );
    var receipt = await contract.methods
      .commitVote(commitmentHash)
      .send({ from: userAddress });

    console.log("VoteCommitted Receipt:", receipt);
    showStatus(
      "Vote commitment recorded! TX Hash: " +
        receipt.transactionHash +
        " (Gas Used: " +
        receipt.gasUsed +
        ")",
      "success",
    );

    await loadSessionInfo();
    await checkMyStatus();
    updateWarnings();
  } catch (error) {
    console.error("commitVote error:", error);
    showStatus("Commitment failed: " + (error.message || error), "error");
  }
}

// Reveal vote choice and salt (Phase 2)
async function revealVote() {
  if (!contract || !userAddress) return alert("Connect wallet first");

  var selected = document.querySelector(
    'input[name="revealVoteOption"]:checked',
  );
  if (!selected)
    return showStatus(
      "Please select the option you originally voted for.",
      "error",
    );

  var salt = document.getElementById("revealSalt").value.trim();
  if (!salt)
    return showStatus(
      "Please enter the secret salt used during commitment.",
      "error",
    );

  var optionIndex = parseInt(selected.value, 10);

  try {
    // Dry-run check
    showStatus("Simulating vote reveal and validation (dry run)...", "info");
    await contract.methods
      .revealVote(optionIndex, salt)
      .call({ from: userAddress });

    // Send real transaction
    showStatus("Simulation passed! Confirm reveal in MetaMask...", "info");
    var receipt = await contract.methods
      .revealVote(optionIndex, salt)
      .send({ from: userAddress });

    console.log("VoteRevealed Receipt:", receipt);
    showStatus(
      "Vote validated and tallied! TX Hash: " +
        receipt.transactionHash +
        " (Gas: " +
        receipt.gasUsed +
        ")",
      "success",
    );

    await loadSessionInfo();
    await checkMyStatus();
    updateWarnings();
  } catch (error) {
    console.error("revealVote error:", error);
    showStatus("Reveal failed: " + (error.message || error), "error");
  }
}

// --- Admin Functions ---

// Admin creates a new election topic and candidate list
async function createElection() {
  if (!contract || !userAddress) return alert("Connect wallet first");

  var topic = document.getElementById("inputTopic").value.trim();
  var optionsRaw = document.getElementById("inputOptions").value.trim();

  if (!topic) return showStatus("Please enter an election topic.", "error");
  if (!optionsRaw)
    return showStatus("Please enter options (comma-separated).", "error");

  var options = optionsRaw
    .split(",")
    .map(function (opt) {
      return opt.trim();
    })
    .filter(function (opt) {
      return opt.length > 0;
    });

  if (options.length < 2)
    return showStatus("At least 2 options are required.", "error");

  try {
    showStatus("Simulating election creation (dry run)...", "info");
    await contract.methods
      .createElection(topic, options)
      .call({ from: userAddress });

    showStatus("Simulation passed. Please confirm in MetaMask...", "info");
    var receipt = await contract.methods
      .createElection(topic, options)
      .send({ from: userAddress });

    console.log("ElectionCreated Receipt:", receipt);
    showStatus("Election created! TX: " + receipt.transactionHash, "success");

    document.getElementById("inputTopic").value = "";
    document.getElementById("inputOptions").value = "";

    await loadSessionInfo();
    updateWarnings();
  } catch (error) {
    console.error("createElection error:", error);
    showStatus(
      "Failed to create election: " + (error.message || error),
      "error",
    );
  }
}

// Admin registers an eligible voter address
async function registerVoter() {
  if (!contract || !userAddress) return alert("Connect wallet first");
  var voterAddr = document.getElementById("inputVoterAddress").value.trim();
  if (!web3.utils.isAddress(voterAddr))
    return showStatus("Enter a valid Ethereum address.", "error");

  try {
    showStatus("Simulating voter registration...", "info");
    await contract.methods.registerVoter(voterAddr).call({ from: userAddress });

    showStatus("Simulation passed. Confirm in MetaMask...", "info");
    var receipt = await contract.methods
      .registerVoter(voterAddr)
      .send({ from: userAddress });

    showStatus(
      "Voter registered: " + voterAddr + " | TX: " + receipt.transactionHash,
      "success",
    );
    document.getElementById("inputVoterAddress").value = "";
    await loadVotingStats();
    await loadRegisteredList();
  } catch (error) {
    console.error("registerVoter error:", error);
    showStatus("Registration failed: " + (error.message || error), "error");
  }
}

// Admin removes a voter from the whitelist
async function removeVoter() {
  if (!contract || !userAddress) return alert("Connect wallet first");
  var voterAddr = document.getElementById("inputVoterAddress").value.trim();
  if (!web3.utils.isAddress(voterAddr))
    return showStatus("Enter a valid Ethereum address.", "error");

  try {
    showStatus("Simulating voter removal...", "info");
    await contract.methods.removeVoter(voterAddr).call({ from: userAddress });

    showStatus("Simulation passed. Confirm in MetaMask...", "info");
    var receipt = await contract.methods
      .removeVoter(voterAddr)
      .send({ from: userAddress });

    showStatus(
      "Voter removed: " + voterAddr + " | TX: " + receipt.transactionHash,
      "success",
    );
    document.getElementById("inputVoterAddress").value = "";
    await loadVotingStats();
    await loadRegisteredList();
  } catch (error) {
    console.error("removeVoter error:", error);
    showStatus("Removal failed: " + (error.message || error), "error");
  }
}

// Fetch and display all registered voter addresses
async function loadRegisteredList() {
  if (!contract || !userAddress) return;
  try {
    var voters = await contract.methods
      .getRegisteredVoters()
      .call({ from: userAddress });
    var display = document.getElementById("registeredListDisplay");
    if (!voters || voters.length === 0) {
      display.innerHTML = "<p>No voters registered yet.</p>";
      return;
    }
    var html =
      "<strong>Registered Voters (" + voters.length + "):</strong><ul>";
    for (var i = 0; i < voters.length; i++) {
      html += "<li>" + voters[i] + "</li>";
    }
    html += "</ul>";
    display.innerHTML = html;
  } catch (error) {
    console.error("loadRegisteredList error:", error);
  }
}

// Admin check on a specific address's participation status
async function checkVoterStatusAdmin() {
  if (!contract || !userAddress) return;
  var voterAddr = document.getElementById("inputVoterAddress").value.trim();
  if (!web3.utils.isAddress(voterAddr))
    return showStatus("Enter a valid Ethereum address.", "error");

  try {
    var status = await contract.methods
      .getVoterStatusForAdmin(voterAddr)
      .call({ from: userAddress });
    var display = document.getElementById("voterStatusDisplay");
    display.innerHTML =
      '<div class="readonly-box">' +
      "<strong>Address:</strong> " +
      voterAddr +
      "<br>" +
      "<strong>Registered:</strong> " +
      (status.isRegistered ? "Yes" : "No") +
      "<br>" +
      "<strong>Committed:</strong> " +
      (status.committed ? "Yes" : "No") +
      "<br>" +
      "<strong>Revealed:</strong> " +
      (status.revealed ? "Yes" : "No") +
      "</div>";
  } catch (error) {
    console.error("checkVoterStatusAdmin error:", error);
    showStatus("Check failed: " + (error.message || error), "error");
  }
}

// Admin starts the election (moves to Commit phase)
async function startElection() {
  if (!contract || !userAddress) return alert("Connect wallet first");
  try {
    showStatus("Simulating startElection...", "info");
    await contract.methods.startElection().call({ from: userAddress });

    showStatus("Simulation passed. Confirm in MetaMask...", "info");
    var receipt = await contract.methods
      .startElection()
      .send({ from: userAddress });

    showStatus(
      "Election started! Commit phase is now OPEN. TX: " +
        receipt.transactionHash,
      "success",
    );
    await loadSessionInfo();
    updateWarnings();
  } catch (error) {
    console.error("startElection error:", error);
    showStatus(
      "Failed to start election: " + (error.message || error),
      "error",
    );
  }
}

// Admin ends voting (moves to Reveal phase)
async function endVoting() {
  if (!contract || !userAddress) return alert("Connect wallet first");
  try {
    showStatus("Simulating endVoting...", "info");
    await contract.methods.endVoting().call({ from: userAddress });

    showStatus("Simulation passed. Confirm in MetaMask...", "info");
    var receipt = await contract.methods
      .endVoting()
      .send({ from: userAddress });

    showStatus(
      "Voting ended! Reveal / Validation phase is now OPEN. TX: " +
        receipt.transactionHash,
      "success",
    );
    await loadSessionInfo();
    updateWarnings();
  } catch (error) {
    console.error("endVoting error:", error);
    showStatus("Failed to end voting: " + (error.message || error), "error");
  }
}

// Admin finalizes and tallies votes
async function tallyResults() {
  if (!contract || !userAddress) return alert("Connect wallet first");
  try {
    showStatus("Simulating tallyResults...", "info");
    await contract.methods.tallyResults().call({ from: userAddress });

    showStatus("Simulation passed. Confirm in MetaMask...", "info");
    var receipt = await contract.methods
      .tallyResults()
      .send({ from: userAddress });

    showStatus(
      "Results finalized and published on-chain! TX: " +
        receipt.transactionHash,
      "success",
    );
    await loadSessionInfo();
    updateWarnings();
    await loadResults();
  } catch (error) {
    console.error("tallyResults error:", error);
    showStatus(
      "Failed to finalize results: " + (error.message || error),
      "error",
    );
  }
}

// Admin resets election to start a new round
async function resetElection() {
  if (!contract || !userAddress) return alert("Connect wallet first");
  if (
    !confirm(
      "Are you sure you want to reset the election? This clears records and prepares for a new cycle.",
    )
  ) {
    return;
  }
  try {
    showStatus("Simulating resetElection...", "info");
    await contract.methods.resetElection().call({ from: userAddress });

    showStatus("Simulation passed. Confirm in MetaMask...", "info");
    var receipt = await contract.methods
      .resetElection()
      .send({ from: userAddress });

    showStatus(
      "Election reset successfully! TX: " + receipt.transactionHash,
      "success",
    );
    document.getElementById("resultsTable").style.display = "none";
    document.getElementById("winnerDisplay").innerText = "";
    await loadSessionInfo();
    updateWarnings();
  } catch (error) {
    console.error("resetElection error:", error);
    showStatus(
      "Failed to reset election: " + (error.message || error),
      "error",
    );
  }
}

// Public view function to display final election results and winners/ties
async function loadResults() {
  if (!contract) return alert("Connect wallet first");
  try {
    var res = await contract.methods.getResults().call();
    var options = res._options;
    var counts = res._counts;
    var winningIndices = res._winningIndices;
    var totalRevealed = Number(res._totalRevealed);

    var tbody = document.getElementById("resultsBody");
    tbody.innerHTML = "";

    for (var i = 0; i < options.length; i++) {
      var count = Number(counts[i]);
      var pct =
        totalRevealed > 0
          ? ((count / totalRevealed) * 100).toFixed(1) + "%"
          : "0.0%";
      var row = document.createElement("tr");
      row.innerHTML =
        "<td><strong>[" +
        i +
        "]</strong> " +
        options[i] +
        "</td>" +
        "<td>" +
        count +
        "</td>" +
        "<td>" +
        pct +
        "</td>";
      tbody.appendChild(row);
    }

    document.getElementById("resultsTable").style.display = "table";

    var winnerDiv = document.getElementById("winnerDisplay");
    if (winningIndices.length === 0 || totalRevealed === 0) {
      winnerDiv.innerHTML =
        "<strong>No valid votes were revealed in this election.</strong>";
    } else if (winningIndices.length === 1) {
      var wIdx = Number(winningIndices[0]);
      winnerDiv.innerHTML =
        "<strong>Election Winner: " +
        options[wIdx] +
        " (" +
        Number(counts[wIdx]) +
        " votes)</strong>";
    } else {
      var tied = [];
      for (var k = 0; k < winningIndices.length; k++) {
        var tIdx = Number(winningIndices[k]);
        tied.push(options[tIdx] + " (" + Number(counts[tIdx]) + " votes)");
      }
      winnerDiv.innerHTML = "<strong>Tied Winners:</strong> " + tied.join(", ");
    }

    showStatus("Final verified results loaded from contract.", "success");
  } catch (error) {
    console.error("loadResults error:", error);
    showStatus("Unable to load results: " + (error.message || error), "error");
  }
}

// Helper to show status and feedback messages in the status bar
function showStatus(msg, type) {
  var el = document.getElementById("statusMsg");
  el.innerText = msg;
  el.className = "status-" + type;
}

// Listen to MetaMask account and chain switching events
if (window.ethereum) {
  window.ethereum.on("accountsChanged", function (accounts) {
    if (accounts.length > 0) {
      userAddress = accounts[0];
      document.getElementById("walletAddress").innerText = userAddress;
      loadWalletInfo();
      detectRole().then(function () {
        loadSessionInfo().then(function () {
          checkMyStatus().then(function () {
            updateWarnings();
          });
        });
      });
      showStatus("Switched account to: " + userAddress, "info");
    } else {
      userAddress = null;
      isAdminUser = false;
      document.getElementById("walletAddress").innerText = "Not connected";
      document.getElementById("userRole").innerText = "—";
      document.getElementById("walletBalance").innerText = "—";
      updateWarnings();
      showStatus("Wallet disconnected.", "info");
    }
  });

  window.ethereum.on("chainChanged", function () {
    window.location.reload();
  });
}
