// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

// INTE2628 Assignment 3 - Student ID: s4083503
// Blockchain Voting System using a Commit-Reveal scheme.
// This hides vote choices during the voting period so nobody can see partial tallies
// or front-run / influence other voters.

contract S4083503_Voting {

    // 4 phases for the election lifecycle:
    // 0: Setup - Admin sets up topic, adds options, and registers eligible voters
    // 1: Commit - Registered voters submit a hash commitment of their vote
    // 2: Reveal - Voters reveal their actual choice + secret salt to be counted
    // 3: Finalized - Results and winner(s) are officially published on-chain
    enum Phase { Setup, Commit, Reveal, Finalized }

    address public admin;
    Phase public currentPhase;
    uint256 public electionId;

    string public topic;
    string[] private options;
    uint256[] private voteCounts;

    // Voter whitelist mapping and array for cleanup
    mapping(address => bool) private registered;
    address[] private registeredList;

    // Commit tracking: storing the hash of (optionIndex + salt + address)
    mapping(address => bytes32) private commitments;
    mapping(address => bool) private hasCommitted;
    address[] private committerList;

    // Reveal tracking: make sure each voter can only reveal once
    mapping(address => bool) private hasRevealed;
    uint256 private totalRevealed;

    // Storing winning option indices (supports multiple winners in case of a tie)
    uint256[] private winningIndices;

    // Events to log all important state changes on-chain
    event ElectionCreated(uint256 indexed electionId, string topic, uint256 optionCount);
    event VoterRegistered(address indexed voter);
    event VoterRemoved(address indexed voter);
    event PhaseChanged(Phase indexed newPhase);
    event VoteCommitted(address indexed voter);
    event VoteRevealed(address indexed voter, uint256 indexed optionIndex);
    event ResultsFinalized(address indexed finalizedBy, uint256 totalVotesTallied);
    event ElectionReset(address indexed resetBy, uint256 previousElectionId);

    // Only the contract deployer can call admin functions
    modifier onlyAdmin() {
        require(msg.sender == admin, "Caller is not the admin");
        _;
    }

    // Enforce that actions can only be called in their allowed phase
    modifier inPhase(Phase _phase) {
        require(currentPhase == _phase, "Action not allowed in current phase");
        _;
    }

    constructor() {
        admin = msg.sender;
        currentPhase = Phase.Setup;
        electionId = 0;
    }

    // --- Admin Setup Functions ---

    // Sets up a new election with a topic and candidate options
    function createElection(
        string calldata _topic,
        string[] calldata _options
    ) external onlyAdmin inPhase(Phase.Setup) {
        require(bytes(_topic).length > 0, "Topic cannot be empty");
        require(_options.length >= 2, "At least 2 options are required");

        // Clear any old data if admin creates another election while still in Setup
        _clearElectionData();

        topic = _topic;
        for (uint256 i = 0; i < _options.length; i++) {
            require(bytes(_options[i]).length > 0, "Option cannot be empty");
            options.push(_options[i]);
            voteCounts.push(0);
        }

        electionId++;
        emit ElectionCreated(electionId, _topic, _options.length);
    }

    // Adds a voter to the eligibility whitelist
    function registerVoter(address _voter) external onlyAdmin inPhase(Phase.Setup) {
        require(_voter != address(0), "Invalid voter address");
        require(_voter != admin, "Admin cannot be registered as voter");
        require(!registered[_voter], "Voter already registered");

        registered[_voter] = true;
        registeredList.push(_voter);
        emit VoterRegistered(_voter);
    }

    // Removes a voter from the whitelist before election starts
    function removeVoter(address _voter) external onlyAdmin inPhase(Phase.Setup) {
        require(registered[_voter], "Voter is not registered");

        registered[_voter] = false;
        // Find and swap with last element to remove from array
        for (uint256 i = 0; i < registeredList.length; i++) {
            if (registeredList[i] == _voter) {
                registeredList[i] = registeredList[registeredList.length - 1];
                registeredList.pop();
                break;
            }
        }
        emit VoterRemoved(_voter);
    }

    // --- Phase Transitions ---

    // Starts the election (moves from Setup to Commit)
    function startElection() external onlyAdmin inPhase(Phase.Setup) {
        require(options.length >= 2, "Election options must be defined first");
        require(registeredList.length > 0, "At least one voter must be registered");

        currentPhase = Phase.Commit;
        emit PhaseChanged(Phase.Commit);
    }

    // Closes voting and opens the reveal phase
    function endVoting() external onlyAdmin inPhase(Phase.Commit) {
        currentPhase = Phase.Reveal;
        emit PhaseChanged(Phase.Reveal);
    }

    // Tally revealed votes, check for winner/ties, and finalize
    function tallyResults() external onlyAdmin inPhase(Phase.Reveal) {
        uint256 highestVotes = 0;
        for (uint256 i = 0; i < voteCounts.length; i++) {
            if (voteCounts[i] > highestVotes) {
                highestVotes = voteCounts[i];
            }
        }

        delete winningIndices;
        if (highestVotes > 0) {
            for (uint256 i = 0; i < voteCounts.length; i++) {
                if (voteCounts[i] == highestVotes) {
                    winningIndices.push(i);
                }
            }
        }

        currentPhase = Phase.Finalized;
        emit PhaseChanged(Phase.Finalized);
        emit ResultsFinalized(msg.sender, totalRevealed);
    }

    // Resets contract state so a new election cycle can be run
    function resetElection() external onlyAdmin inPhase(Phase.Finalized) {
        uint256 prevId = electionId;
        _clearElectionData();
        currentPhase = Phase.Setup;
        emit PhaseChanged(Phase.Setup);
        emit ElectionReset(msg.sender, prevId);
    }

    // --- Voter Actions ---

    // Voter submits their commitment hash during the Commit phase.
    // The hash is: keccak256(abi.encodePacked(optionIndex, salt, msg.sender))
    function commitVote(bytes32 _commitment) external inPhase(Phase.Commit) {
        require(msg.sender != admin, "Admin cannot participate in voting");
        require(registered[msg.sender], "Caller is not eligible to vote");
        require(!hasCommitted[msg.sender], "Vote already committed");
        require(_commitment != bytes32(0), "Commitment cannot be empty");

        commitments[msg.sender] = _commitment;
        hasCommitted[msg.sender] = true;
        committerList.push(msg.sender);

        emit VoteCommitted(msg.sender);
    }

    // Voter reveals their choice + secret salt during the Reveal phase.
    // Contract re-hashes them with msg.sender and compares with the stored commitment.
    function revealVote(uint256 _optionIndex, string calldata _salt) external inPhase(Phase.Reveal) {
        require(hasCommitted[msg.sender], "No commitment found for this caller");
        require(!hasRevealed[msg.sender], "Vote has already been revealed");
        require(_optionIndex < options.length, "Invalid option selected");

        // Verify the revealed data matches what was committed earlier
        bytes32 expectedHash = keccak256(abi.encodePacked(_optionIndex, _salt, msg.sender));
        require(expectedHash == commitments[msg.sender], "Hash mismatch - invalid vote or salt");

        // Checks-effects-interactions: update state before tallying
        hasRevealed[msg.sender] = true;
        voteCounts[_optionIndex] += 1;
        totalRevealed += 1;

        emit VoteRevealed(msg.sender, _optionIndex);
    }

    // --- Helper / View Functions ---

    // Helper pure function to compute hash on-chain (handy to test/verify against Web3)
    function computeHash(
        uint256 _optionIndex,
        string calldata _salt,
        address _voter
    ) external pure returns (bytes32) {
        return keccak256(abi.encodePacked(_optionIndex, _salt, _voter));
    }

    // Check if an address is the admin
    function isAdmin(address _addr) external view returns (bool) {
        return _addr == admin;
    }

    // Returns general election information
    function getElectionInfo() external view returns (
        string memory _topic,
        string[] memory _options,
        Phase _phase,
        uint256 _electionId
    ) {
        return (topic, options, currentPhase, electionId);
    }

    // Voter can check their own registration, commit, and reveal status
    function getMyStatus() external view returns (
        bool isRegistered,
        bool committed,
        bool revealed
    ) {
        return (registered[msg.sender], hasCommitted[msg.sender], hasRevealed[msg.sender]);
    }

    // Admin can view the full list of whitelisted voters
    function getRegisteredVoters() external view onlyAdmin returns (address[] memory) {
        return registeredList;
    }

    // Admin can look up a specific voter's status
    function getVoterStatusForAdmin(address _voter) external view onlyAdmin returns (
        bool isRegistered,
        bool committed,
        bool revealed
    ) {
        return (registered[_voter], hasCommitted[_voter], hasRevealed[_voter]);
    }

    // Returns aggregate numbers for dashboard stats
    function getVotingStats() external view returns (
        uint256 totalRegistered,
        uint256 totalCommitted,
        uint256 revealedCount
    ) {
        return (registeredList.length, committerList.length, totalRevealed);
    }

    // View published results (only callable in Finalized phase)
    function getResults() external view inPhase(Phase.Finalized) returns (
        string[] memory _options,
        uint256[] memory _counts,
        uint256[] memory _winningIndices,
        uint256 _totalRevealed
    ) {
        return (options, voteCounts, winningIndices, totalRevealed);
    }

    // Internal function to clean up storage arrays and mappings on reset
    function _clearElectionData() private {
        delete topic;
        delete options;
        delete voteCounts;
        delete winningIndices;

        for (uint256 i = 0; i < committerList.length; i++) {
            delete commitments[committerList[i]];
            delete hasCommitted[committerList[i]];
            delete hasRevealed[committerList[i]];
        }
        delete committerList;

        for (uint256 i = 0; i < registeredList.length; i++) {
            delete registered[registeredList[i]];
        }
        delete registeredList;

        totalRevealed = 0;
    }
}
