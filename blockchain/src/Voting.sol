// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

interface IVoterRegistry {
    function isRegistered(address voter) external view returns (bool);
}

contract Voting {
    struct Candidate {
        uint256 id;
        string name;
        string metadataCid;
        uint256 voteCount;
    }

    address public immutable organizer;
    IVoterRegistry public immutable registry;
    string public title;
    string public description;
    uint64 public endTime;
    bool public ended;

    Candidate[] private candidates;
    mapping(address => bool) public hasVoted;
    mapping(address => uint256) public votedCandidateId;

    event CandidateAdded(uint256 indexed candidateId, string name, string metadataCid);
    event VoteCast(address indexed voter, uint256 indexed candidateId);
    event ElectionEnded(uint256 indexed winnerId, string winnerName, uint256 votes);

    error NotOrganizer();
    error ElectionClosed();
    error ElectionStillOpen();
    error NotRegistered();
    error AlreadyVoted();
    error InvalidCandidate();
    error EmptyCandidateName();
    error NoCandidates();

    constructor(
        address organizer_,
        address registry_,
        string memory title_,
        string memory description_,
        uint64 endTime_
    ) {
        require(organizer_ != address(0) && registry_ != address(0), "zero address");
        require(endTime_ > block.timestamp, "endTime must be future");

        organizer = organizer_;
        registry = IVoterRegistry(registry_);
        title = title_;
        description = description_;
        endTime = endTime_;
    }

    modifier onlyOrganizer() {
        if (msg.sender != organizer) revert NotOrganizer();
        _;
    }

    modifier whenOpen() {
        if (ended || block.timestamp >= endTime) revert ElectionClosed();
        _;
    }

    function addCandidate(string calldata name, string calldata metadataCid) external onlyOrganizer whenOpen {
        if (bytes(name).length == 0) revert EmptyCandidateName();

        uint256 id = candidates.length;
        candidates.push(Candidate({id: id, name: name, metadataCid: metadataCid, voteCount: 0}));
        emit CandidateAdded(id, name, metadataCid);
    }

    // Один зареєстрований гаманець може проголосувати лише один раз.
    function vote(uint256 candidateId) external whenOpen {
        if (!registry.isRegistered(msg.sender)) revert NotRegistered();
        if (hasVoted[msg.sender]) revert AlreadyVoted();
        if (candidateId >= candidates.length) revert InvalidCandidate();

        hasVoted[msg.sender] = true;
        votedCandidateId[msg.sender] = candidateId;
        candidates[candidateId].voteCount += 1;
        emit VoteCast(msg.sender, candidateId);
    }

    function endElection() external onlyOrganizer {
        if (ended) revert ElectionClosed();
        if (block.timestamp < endTime) revert ElectionStillOpen();
        if (candidates.length == 0) revert NoCandidates();

        ended = true;
        Candidate memory winner = _winner();
        emit ElectionEnded(winner.id, winner.name, winner.voteCount);
    }

    // Дострокове завершення голосування організатором.
    function forceEndElection() external onlyOrganizer {
        if (ended) revert ElectionClosed();
        if (candidates.length == 0) revert NoCandidates();

        ended = true;
        Candidate memory winner = _winner();
        emit ElectionEnded(winner.id, winner.name, winner.voteCount);
    }

    function getCandidates() external view returns (Candidate[] memory) {
        return candidates;
    }

    function getResults() external view returns (Candidate[] memory) {
        return candidates;
    }

    function getWinner() external view returns (Candidate memory) {
        if (candidates.length == 0) revert NoCandidates();
        return _winner();
    }

    function candidateCount() external view returns (uint256) {
        return candidates.length;
    }

    function isOpen() external view returns (bool) {
        return !ended && block.timestamp < endTime;
    }

    function _winner() internal view returns (Candidate memory) {
        Candidate memory best = candidates[0];

        for (uint256 i = 1; i < candidates.length; i++) {
            if (candidates[i].voteCount > best.voteCount) {
                best = candidates[i];
            }
        }

        return best;
    }
}
