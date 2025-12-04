// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/**
 * @title DonationContract
 * @dev A smart contract for managing donation campaigns with funding goals
 * @notice Allows creating campaigns, accepting donations, and withdrawing funds when goals are reached
 */
contract DonationContract {
    // Owner of the contract
    address public owner;
    
    // Campaign counter
    uint256 public campaignCounter;
    
    // Campaign status enum
    enum CampaignStatus {
        Active,
        Ended
    }
    
    // Campaign structure
    struct Campaign {
        uint256 id;
        string name;
        uint256 goal;
        uint256 currentAmount;
        uint256 deadline;
        bool goalReached;
        bool fundsWithdrawn;
        address creator;
        CampaignStatus status;
    }
    
    // Donor information structure
    struct DonorInfo {
        address donor;
        uint256 amount;
        uint256 timestamp;
    }
    
    // Mapping from campaign ID to Campaign
    mapping(uint256 => Campaign) public campaigns;
    
    // Mapping from campaign ID to array of donors
    mapping(uint256 => DonorInfo[]) public campaignDonors;
    
    // Mapping from campaign ID to donor address to donation amount
    mapping(uint256 => mapping(address => uint256)) public donorContributions;
    
    // Mapping from campaign ID to donor address to index in donors array
    mapping(uint256 => mapping(address => uint256)) public donorIndex;
    
    // Mapping to check if address has donated to a campaign
    mapping(uint256 => mapping(address => bool)) public hasDonated;
    
    // Mapping to track refunds (prevent double refunding)
    mapping(uint256 => mapping(address => bool)) public hasRefunded;
    
    // Events
    event CampaignCreated(
        uint256 indexed campaignId,
        string name,
        uint256 goal,
        uint256 deadline,
        address creator
    );
    
    event DonationReceived(
        uint256 indexed campaignId,
        address indexed donor,
        uint256 amount,
        uint256 totalAmount
    );
    
    event FundsWithdrawn(
        uint256 indexed campaignId,
        address indexed owner,
        uint256 amount
    );
    
    event RefundIssued(
        uint256 indexed campaignId,
        address indexed donor,
        uint256 amount
    );
    
    // Modifiers
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can perform this action");
        _;
    }
    
    modifier validCampaign(uint256 _campaignId) {
        require(_campaignId > 0 && _campaignId <= campaignCounter, "Invalid campaign ID");
        require(campaigns[_campaignId].id != 0, "Campaign does not exist");
        _;
    }
    
    modifier campaignNotExpired(uint256 _campaignId) {
        require(block.timestamp <= campaigns[_campaignId].deadline, "Campaign has expired");
        _;
    }
    
    // Constructor
    constructor() {
        owner = msg.sender;
        campaignCounter = 0;
    }
    
    /**
     * @dev Create a new donation campaign
     * @param _name Name of the campaign
     * @param _goal Funding goal in Wei
     * @param _deadline Campaign deadline as Unix timestamp
     * @return campaignId The ID of the newly created campaign
     */
    function createCampaign(
        string memory _name,
        uint256 _goal,
        uint256 _deadline
    ) public returns (uint256) {
        require(bytes(_name).length > 0, "Campaign name cannot be empty");
        require(_goal > 0, "Goal must be greater than zero");
        require(_deadline > block.timestamp, "Deadline must be in the future");
        
        campaignCounter++;
        uint256 newCampaignId = campaignCounter;
        
        campaigns[newCampaignId] = Campaign({
            id: newCampaignId,
            name: _name,
            goal: _goal,
            currentAmount: 0,
            deadline: _deadline,
            goalReached: false,
            fundsWithdrawn: false,
            creator: msg.sender,
            status: CampaignStatus.Active
        });
        
        emit CampaignCreated(newCampaignId, _name, _goal, _deadline, msg.sender);
        
        return newCampaignId;
    }
    
    /**
     * @dev Make a donation to a campaign
     * @param _campaignId ID of the campaign to donate to
     * @notice If donation exceeds remaining goal, only accepts needed amount and refunds excess
     */
    function donate(uint256 _campaignId) public payable validCampaign(_campaignId) campaignNotExpired(_campaignId) {
        require(msg.value > 0, "Donation amount must be greater than zero");
        require(!campaigns[_campaignId].goalReached, "Campaign goal already reached");
        
        Campaign storage campaign = campaigns[_campaignId];
        uint256 remainingNeeded = campaign.goal - campaign.currentAmount;
        uint256 amountToAccept = msg.value;
        uint256 excessAmount = 0;
        
        // If donation exceeds remaining goal, only accept what's needed
        if (amountToAccept > remainingNeeded) {
            amountToAccept = remainingNeeded;
            excessAmount = msg.value - remainingNeeded;
        }
        
        // Update campaign amount
        campaign.currentAmount += amountToAccept;
        
        // Check if goal is reached
        if (campaign.currentAmount >= campaign.goal) {
            campaign.goalReached = true;
        }
        
        // Track donor information (only for accepted amount)
        if (!hasDonated[_campaignId][msg.sender]) {
            hasDonated[_campaignId][msg.sender] = true;
            donorIndex[_campaignId][msg.sender] = campaignDonors[_campaignId].length;
            campaignDonors[_campaignId].push(DonorInfo({
                donor: msg.sender,
                amount: amountToAccept,
                timestamp: block.timestamp
            }));
        } else {
            // Update existing donor's contribution
            uint256 index = donorIndex[_campaignId][msg.sender];
            campaignDonors[_campaignId][index].amount += amountToAccept;
        }
        
        donorContributions[_campaignId][msg.sender] += amountToAccept;
        
        emit DonationReceived(_campaignId, msg.sender, amountToAccept, campaign.currentAmount);
        
        // Refund excess amount if any
        if (excessAmount > 0) {
            // Refund excess - use sufficient gas for the transfer
            (bool refundSuccess, ) = payable(msg.sender).call{value: excessAmount, gas: 10000}("");
            require(refundSuccess, "Excess refund failed - transaction reverted");
            emit RefundIssued(_campaignId, msg.sender, excessAmount);
        }
    }
    
    /**
     * @dev Withdraw funds from a campaign (only when goal is reached and deadline not passed)
     * @param _campaignId ID of the campaign to withdraw from
     */
    function withdraw(uint256 _campaignId) public onlyOwner validCampaign(_campaignId) {
        Campaign storage campaign = campaigns[_campaignId];
        require(campaign.goalReached, "Campaign goal not reached yet");
        require(block.timestamp <= campaign.deadline, "Cannot withdraw: deadline passed and goal not reached - refunds available");
        require(!campaign.fundsWithdrawn, "Funds already withdrawn");
        require(campaign.currentAmount > 0, "No funds to withdraw");
        
        uint256 amount = campaign.currentAmount;
        campaign.fundsWithdrawn = true;
        campaign.currentAmount = 0;
        campaign.status = CampaignStatus.Ended; // Mark campaign as ended after withdrawal
        
        (bool success, ) = owner.call{value: amount}("");
        require(success, "Transfer failed");
        
        emit FundsWithdrawn(_campaignId, owner, amount);
    }
    
    /**
     * @dev Claim refund for a campaign (only if deadline passed and goal not reached)
     * @param _campaignId ID of the campaign to claim refund from
     */
    function claimRefund(uint256 _campaignId) public validCampaign(_campaignId) {
        Campaign storage campaign = campaigns[_campaignId];
        require(block.timestamp > campaign.deadline, "Campaign deadline has not passed yet");
        require(!campaign.goalReached, "Goal was reached - no refunds available");
        require(campaign.fundsWithdrawn == false, "Funds already withdrawn");
        require(donorContributions[_campaignId][msg.sender] > 0, "No donation found to refund");
        require(!hasRefunded[_campaignId][msg.sender], "Refund already claimed");
        
        uint256 refundAmount = donorContributions[_campaignId][msg.sender];
        require(refundAmount <= campaign.currentAmount, "Insufficient funds for refund");
        
        // Mark as refunded
        hasRefunded[_campaignId][msg.sender] = true;
        campaign.currentAmount -= refundAmount;
        
        // Transfer refund
        (bool success, ) = msg.sender.call{value: refundAmount}("");
        require(success, "Refund transfer failed");
        
        emit RefundIssued(_campaignId, msg.sender, refundAmount);
    }
    
    /**
     * @dev Check if a donor can claim refund
     * @param _campaignId ID of the campaign
     * @param _donor Address of the donor
     * @return canRefund Whether the donor can claim refund
     * @return refundAmount Amount that can be refunded
     */
    function canClaimRefund(uint256 _campaignId, address _donor) public view validCampaign(_campaignId) returns (bool canRefund, uint256 refundAmount) {
        Campaign memory campaign = campaigns[_campaignId];
        
        // Check conditions
        bool deadlinePassed = block.timestamp > campaign.deadline;
        bool goalNotReached = !campaign.goalReached;
        bool notWithdrawn = !campaign.fundsWithdrawn;
        bool hasDonation = donorContributions[_campaignId][_donor] > 0;
        bool notRefunded = !hasRefunded[_campaignId][_donor];
        
        canRefund = deadlinePassed && goalNotReached && notWithdrawn && hasDonation && notRefunded;
        refundAmount = canRefund ? donorContributions[_campaignId][_donor] : 0;
    }
    
    // Read-only functions (view)
    
    /**
     * @dev Get campaign information
     * @param _campaignId ID of the campaign
     * @return id Campaign ID
     * @return name Campaign name
     * @return goal Funding goal in Wei
     * @return currentAmount Current amount donated
     * @return deadline Campaign deadline timestamp
     * @return goalReached Whether the goal has been reached
     * @return fundsWithdrawn Whether funds have been withdrawn
     * @return creator Address of the campaign creator
     * @return status Campaign status (0 = Active, 1 = Ended)
     */
    function getCampaignInfo(uint256 _campaignId) public view validCampaign(_campaignId) returns (
        uint256 id,
        string memory name,
        uint256 goal,
        uint256 currentAmount,
        uint256 deadline,
        bool goalReached,
        bool fundsWithdrawn,
        address creator,
        uint256 status
    ) {
        Campaign memory campaign = campaigns[_campaignId];
        return (
            campaign.id,
            campaign.name,
            campaign.goal,
            campaign.currentAmount,
            campaign.deadline,
            campaign.goalReached,
            campaign.fundsWithdrawn,
            campaign.creator,
            uint256(campaign.status)
        );
    }
    
    /**
     * @dev Get total donations for a campaign
     * @param _campaignId ID of the campaign
     * @return Total amount donated to the campaign
     */
    function getTotalDonations(uint256 _campaignId) public view validCampaign(_campaignId) returns (uint256) {
        return campaigns[_campaignId].currentAmount;
    }
    
    /**
     * @dev Get number of donors for a campaign
     * @param _campaignId ID of the campaign
     * @return Number of unique donors
     */
    function getDonorCount(uint256 _campaignId) public view validCampaign(_campaignId) returns (uint256) {
        return campaignDonors[_campaignId].length;
    }
    
    /**
     * @dev Get donor's contribution information
     * @param _campaignId ID of the campaign
     * @param _donor Address of the donor
     * @return amount Total amount donated by the donor
     * @return hasDonatedToCampaign Whether the donor has donated to this campaign
     */
    function getDonorInfo(uint256 _campaignId, address _donor) public view validCampaign(_campaignId) returns (
        uint256 amount,
        bool hasDonatedToCampaign
    ) {
        return (
            donorContributions[_campaignId][_donor],
            hasDonated[_campaignId][_donor]
        );
    }
    
    /**
     * @dev Get all donors for a campaign
     * @param _campaignId ID of the campaign
     * @return donors Array of DonorInfo structs
     */
    function getAllDonors(uint256 _campaignId) public view validCampaign(_campaignId) returns (DonorInfo[] memory) {
        return campaignDonors[_campaignId];
    }
    
    /**
     * @dev Get the total number of campaigns
     * @return Total number of campaigns created
     */
    function getTotalCampaigns() public view returns (uint256) {
        return campaignCounter;
    }
    
    /**
     * @dev Get the number of active campaigns (not ended)
     * @return Number of active campaigns
     */
    function getActiveCampaignsCount() public view returns (uint256) {
        uint256 activeCount = 0;
        for (uint256 i = 1; i <= campaignCounter; i++) {
            if (campaigns[i].status == CampaignStatus.Active) {
                activeCount++;
            }
        }
        return activeCount;
    }
    
    /**
     * @dev Get list of active campaign IDs
     * @return Array of active campaign IDs
     */
    function getActiveCampaigns() public view returns (uint256[] memory) {
        uint256 activeCount = getActiveCampaignsCount();
        uint256[] memory activeCampaigns = new uint256[](activeCount);
        uint256 index = 0;
        
        for (uint256 i = 1; i <= campaignCounter; i++) {
            if (campaigns[i].status == CampaignStatus.Active) {
                activeCampaigns[index] = i;
                index++;
            }
        }
        
        return activeCampaigns;
    }
    
    /**
     * @dev Check if a campaign is active
     * @param _campaignId ID of the campaign
     * @return True if campaign is active, false if ended
     */
    function isCampaignActive(uint256 _campaignId) public view validCampaign(_campaignId) returns (bool) {
        return campaigns[_campaignId].status == CampaignStatus.Active;
    }
}

