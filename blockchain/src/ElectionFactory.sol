// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import "./Voting.sol";
import "./VoterRegistry.sol";

contract ElectionFactory {
    struct ElectionInfo {
        address voting;
        address registry;
        address organizer;
        string title;
        uint64 createdAt;
    }

    ElectionInfo[] private elections;

    event ElectionCreated(
        uint256 indexed electionId,
        address indexed voting,
        address indexed registry,
        address organizer,
        string title
    );

    // Створення нового голосування та окремого реєстру виборців.
    function createElection(string calldata title, string calldata description, uint64 endTime)
        external
        returns (address votingAddress, address registryAddress)
    {
        VoterRegistry registry = new VoterRegistry(msg.sender);
        Voting voting = new Voting(msg.sender, address(registry), title, description, endTime);

        elections.push(ElectionInfo({
            voting: address(voting),
            registry: address(registry),
            organizer: msg.sender,
            title: title,
            createdAt: uint64(block.timestamp)
        }));

        emit ElectionCreated(elections.length - 1, address(voting), address(registry), msg.sender, title);
        return (address(voting), address(registry));
    }

    function getElections() external view returns (ElectionInfo[] memory) {
        return elections;
    }

    function electionCount() external view returns (uint256) {
        return elections.length;
    }
}
