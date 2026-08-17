// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import "forge-std/Test.sol";
import "../src/Voting.sol";
import "../src/VoterRegistry.sol";

contract VotingTest is Test {
    address organizer = address(0xA11CE);
    address alice = address(0xB0B);
    address bob = address(0xCAFE);

    VoterRegistry registry;
    Voting voting;

    function setUp() public {
        vm.startPrank(organizer);
        registry = new VoterRegistry(organizer);
        voting = new Voting(
            organizer,
            address(registry),
            "Student Council",
            "Demo election",
            uint64(block.timestamp + 1 days)
        );

        registry.registerVoter(alice);
        registry.registerVoter(bob);
        voting.addCandidate("Anna", "bafy-anna");
        voting.addCandidate("Maria", "bafy-maria");
        vm.stopPrank();
    }

    function testRegisteredUserCanVoteOnce() public {
        vm.prank(alice);
        voting.vote(0);

        assertTrue(voting.hasVoted(alice));
        assertEq(voting.getCandidates()[0].voteCount, 1);

        vm.prank(alice);
        vm.expectRevert(Voting.AlreadyVoted.selector);
        voting.vote(1);
    }

    function testUnregisteredUserCannotVote() public {
        vm.prank(address(1234));
        vm.expectRevert(Voting.NotRegistered.selector);
        voting.vote(0);
    }

    function testWinner() public {
        vm.prank(alice);
        voting.vote(1);

        vm.prank(bob);
        voting.vote(1);

        Voting.Candidate memory winner = voting.getWinner();
        assertEq(winner.id, 1);
        assertEq(winner.voteCount, 2);
    }

    function testOrganizerCanForceEnd() public {
        vm.prank(organizer);
        voting.forceEndElection();
        assertTrue(voting.ended());
    }
}
