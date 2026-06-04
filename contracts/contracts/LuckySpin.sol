// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract LuckySpin {
    struct Round {
        uint256 ticketPrice;
        uint256 pool;
        uint256 ticketCount;
        address winner;
        bool spun;
        uint256 createdAt;
        uint256 deadline;
    }

    Round[] public rounds;
    mapping(uint256 => address[]) public tickets;
    mapping(uint256 => mapping(address => uint256)) public myTickets;

    function createRound(uint256 ticketPrice, uint256 durationHours) external returns (uint256) {
        uint256 id = rounds.length;
        rounds.push(Round(ticketPrice, 0, 0, address(0), false, block.timestamp, block.timestamp + durationHours * 1 hours));
        return id;
    }

    function enter(uint256 roundId, uint256 count) external payable {
        Round storage r = rounds[roundId];
        require(!r.spun, "Already spun");
        require(block.timestamp < r.deadline, "Round ended");
        require(msg.value == r.ticketPrice * count, "Wrong amount");
        for (uint256 i = 0; i < count; i++) tickets[roundId].push(msg.sender);
        myTickets[roundId][msg.sender] += count;
        r.ticketCount += count;
        r.pool += msg.value;
    }

    function spin(uint256 roundId) external {
        Round storage r = rounds[roundId];
        require(block.timestamp >= r.deadline, "Not yet");
        require(!r.spun, "Already spun");
        require(r.ticketCount > 0, "No tickets");
        r.spun = true;
        uint256 idx = uint256(keccak256(abi.encodePacked(block.timestamp, block.prevrandao, roundId))) % r.ticketCount;
        r.winner = tickets[roundId][idx];
        payable(r.winner).transfer(r.pool);
    }

    function getRound(uint256 id) external view returns (Round memory) { return rounds[id]; }
    function totalRounds() external view returns (uint256) { return rounds.length; }
}
