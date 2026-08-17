// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import "forge-std/Script.sol";
import "../src/ElectionFactory.sol";

contract Deploy is Script {
    function run() external returns (ElectionFactory factory) {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");

        // Розгортання фабрики в обраній мережі.
        vm.startBroadcast(deployerPrivateKey);
        factory = new ElectionFactory();
        vm.stopBroadcast();
    }
}
