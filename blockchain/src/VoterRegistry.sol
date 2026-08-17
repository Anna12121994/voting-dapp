// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

contract VoterRegistry {
    address public immutable owner;
    mapping(address => bool) private registered;
    address[] private voters;

    event VoterRegistered(address indexed voter);

    error NotOwner();
    error ZeroAddress();
    error AlreadyRegistered();

    constructor(address initialOwner) {
        if (initialOwner == address(0)) revert ZeroAddress();
        owner = initialOwner;
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    // Реєструвати учасників може тільки організатор голосування.
    function registerVoter(address voter) external onlyOwner {
        if (voter == address(0)) revert ZeroAddress();
        if (registered[voter]) revert AlreadyRegistered();

        registered[voter] = true;
        voters.push(voter);
        emit VoterRegistered(voter);
    }

    function isRegistered(address voter) external view returns (bool) {
        return registered[voter];
    }

    function getVoters() external view returns (address[] memory) {
        return voters;
    }

    function voterCount() external view returns (uint256) {
        return voters.length;
    }
}
