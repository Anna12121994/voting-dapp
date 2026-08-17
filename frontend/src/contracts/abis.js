export const factoryAbi = [
  "event ElectionCreated(uint256 indexed electionId,address indexed voting,address indexed registry,address organizer,string title)",
  "function createElection(string title,string description,uint64 endTime) returns (address votingAddress,address registryAddress)",
  "function getElections() view returns ((address voting,address registry,address organizer,string title,uint64 createdAt)[])"
];
export const votingAbi = [
  "function addCandidate(string name,string metadataCid)",
  "function vote(uint256 candidateId)",
  "function forceEndElection()",
  "function endElection()",
  "function getCandidates() view returns ((uint256 id,string name,string metadataCid,uint256 voteCount)[])",
  "function getResults() view returns ((uint256 id,string name,string metadataCid,uint256 voteCount)[])",
  "function getWinner() view returns ((uint256 id,string name,string metadataCid,uint256 voteCount))",
  "function candidateCount() view returns (uint256)",
  "function hasVoted(address) view returns (bool)",
  "function organizer() view returns (address)",
  "function endTime() view returns (uint64)",
  "function ended() view returns (bool)",
  "function isOpen() view returns (bool)"
];

export const registryAbi = [
  "function registerVoter(address voter)",
  "function isRegistered(address voter) view returns (bool)",
  "function getVoters() view returns (address[])"
];
