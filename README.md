# Simple Donation Contract Project

A blockchain-based donation contract system built with Solidity, Truffle, and Ganache. This project allows users to create donation campaigns with funding goals, accept donations, and withdraw funds when goals are reached.

## Project Overview

This smart contract implements a donation system with the following features:

- **Campaign Management**: Create multiple donation campaigns with funding goals
- **Donation Tracking**: Track individual donors and their contributions
- **Goal-Based Withdrawal**: Owner can withdraw funds only when campaign goals are reached
- **Read-Only Functions**: Query campaign information, donor lists, and donation totals
- **State-Changing Functions**: Create campaigns, make donations, and withdraw funds

## Requirements

- Node.js (v12 or higher)
- npm or yarn
- Ganache (local blockchain)
- Truffle framework

## Installation

1. **Install Node.js dependencies:**
   ```bash
   npm install
   ```

2. **Install Truffle globally (if not already installed):**
   ```bash
   npm install -g truffle
   ```

3. **Install Ganache:**
   - Download from [Ganache website](https://trufflesuite.com/ganache/)
   - Or install via npm: `npm install -g ganache-cli`

## Setup

1. **Start Ganache:**
   - Open Ganache application
   - Create a new workspace or use default settings
   - Note the RPC Server address (default: `http://127.0.0.1:7545`)
   - Ensure the network ID matches your `truffle-config.js` (default: `*`)

2. **Configure Truffle:**
   - The `truffle-config.js` is already configured for Ganache
   - Default settings: `host: 127.0.0.1`, `port: 7545`

## Compilation

Compile the smart contracts:

```bash
truffle compile
```

## Migration (Deployment)

Deploy the contracts to Ganache:

```bash
truffle migrate
```

To reset and redeploy:

```bash
truffle migrate --reset
```

## Testing

Run the test suite:

```bash
truffle test
```

The test suite includes:
- Contract deployment tests
- Campaign creation tests
- Donation functionality tests
- Read-only function tests
- Withdrawal functionality tests
- Multiple campaign tests

## Web GUI (Graphical User Interface)

A simple web interface is available for easy interaction with the contract without using the command line.

### Using the Web GUI

1. **Deploy the contract first:**
   ```bash
   truffle migrate
   ```

2. **Start a local web server:**
   
   **Option A: Using Python (if installed):**
   ```bash
   python -m http.server 8000
   ```
   
   **Option B: Using Node.js http-server:**
   ```bash
   npm install -g http-server
   http-server -p 8000
   ```
   
   **Option C: Using PHP (if installed):**
   ```bash
   php -S localhost:8000
   ```

3. **Open in browser:**
   - Navigate to: `http://localhost:8000`
   - The GUI will automatically connect to Ganache

4. **Use the interface:**
   - **Create Campaign**: Fill in name, goal (ETH), and days until deadline
   - **Make Donation**: Enter campaign ID, amount (ETH), and select account
   - **View Campaign**: Enter campaign ID to see all details
   - **Withdraw Funds**: Owner can withdraw when goal is reached
   - **Claim Refund**: Donors can claim refunds if deadline passed and goal not reached
   - **All Campaigns**: View list of all campaigns with their status

### GUI Features

- ✅ Simple button-based interface
- ✅ No coding required
- ✅ Real-time campaign information
- ✅ Automatic connection to Ganache
- ✅ Error messages and success notifications
- ✅ Account selection dropdown
- ✅ Campaign progress display
- ✅ Responsive design

**Note:** Make sure Ganache is running on `http://127.0.0.1:7545` before using the GUI.

## Contract Functions

### State-Changing Functions

#### `createCampaign(string memory _name, uint256 _goal, uint256 _deadline)`
Creates a new donation campaign.
- `_name`: Name of the campaign
- `_goal`: Funding goal in Wei
- `_deadline`: Campaign deadline as Unix timestamp
- Returns: Campaign ID

#### `donate(uint256 _campaignId)`
Makes a donation to a campaign (payable function).
- `_campaignId`: ID of the campaign to donate to
- Requires: Campaign exists, not expired, goal not reached, amount > 0

#### `withdraw(uint256 _campaignId)`
Withdraws funds from a campaign (owner only).
- `_campaignId`: ID of the campaign to withdraw from
- Requires: Owner only, goal reached, deadline not passed, funds not already withdrawn

#### `claimRefund(uint256 _campaignId)`
Claims refund for a campaign (donors only).
- `_campaignId`: ID of the campaign to claim refund from
- Requires: Deadline passed, goal not reached, donor has contributed, not already refunded
- Returns: Refunds the donor's contribution

#### `canClaimRefund(uint256 _campaignId, address _donor)`
Checks if a donor can claim refund.
- Returns: canRefund (bool), refundAmount (uint256)

### Read-Only Functions (view)

#### `getCampaignInfo(uint256 _campaignId)`
Returns complete campaign information.
- Returns: id, name, goal (in Wei), currentAmount (in Wei), deadline, goalReached, fundsWithdrawn, creator
- Note: Use `web3.utils.fromWei(value, "ether")` to convert Wei to ETH for display

#### `getTotalDonations(uint256 _campaignId)`
Returns total donations for a campaign.
- Returns: Total amount in Wei
- Note: Use `web3.utils.fromWei(value, "ether")` to convert to ETH

#### `getDonorCount(uint256 _campaignId)`
Returns number of unique donors.
- Returns: Number of donors

#### `getDonorInfo(uint256 _campaignId, address _donor)`
Returns donor's contribution information.
- Returns: amount, hasDonatedToCampaign

#### `getAllDonors(uint256 _campaignId)`
Returns array of all donors for a campaign.
- Returns: Array of DonorInfo structs

#### `getTotalCampaigns()`
Returns total number of campaigns created.
- Returns: Campaign count

## Events

- **CampaignCreated**: Emitted when a new campaign is created
- **DonationReceived**: Emitted when a donation is made
- **FundsWithdrawn**: Emitted when owner withdraws funds

## Usage Example

> **💡 Tip:** We recommend using the helper functions (Easy Method) to avoid variable declaration errors and simplify interactions. Just load `helpers.js` in the Truffle console!

### Easy Method: Using Helper Functions (Recommended)

The easiest way to interact with the contract is using the provided helper functions that prevent variable declaration errors and simplify operations.

1. **Open Truffle console:**
   ```bash
   truffle console
   ```

2. **Load helper functions (REQUIRED - do this first!):**
   ```javascript
   .load helpers.js
   ```
   ⚠️ **Important:** You MUST load the helpers first! Without this step, you'll get `ReferenceError: createCampaign is not defined`.
   
   This loads all helper functions and sets up the contract instance automatically. You should see:
   ```
   ✓ Contract loaded
   ✓ Accounts loaded
   ✓ Helper functions loaded!
   ```

3. **Create a campaign (simple one-liner):**
   ```javascript
   const campaignId = await createCampaign("Help the Community", 10, 1)
   ```
   - First parameter: Campaign name
   - Second parameter: Goal in ETH (not Wei)
   - Third parameter: Days until deadline (default: 1 day)

4. **Make a donation (simple one-liner):**
   ```javascript
   await donate(campaignId, 5, 7)
   ```
   - First parameter: Campaign ID
   - Second parameter: Amount in ETH
   - Third parameter: Account index to donate from (default: 6)

5. **View campaign info:**
   ```javascript
   await viewCampaign(campaignId)
   ```
   Displays all campaign information in a readable format.

6. **List all campaigns:**
   ```javascript
   await listCampaigns()
   ```
   Shows all created campaigns with their status.

7. **Withdraw funds (when goal reached):**
   ```javascript
   await withdraw(campaignId, 0)
   ```
   - First parameter: Campaign ID
   - Second parameter: Account index (default: 0, owner)

8. **Check account balances:**
   ```javascript
   await checkBalances()
   ```
   Shows balances for all accounts.

9. **Claim refund (if deadline passed and goal not reached):**
   ```javascript
   await claimRefund(campaignId, 7)
   ```
   - First parameter: Campaign ID
   - Second parameter: Account index that donated (default: 6)
   - Only works if deadline passed AND goal not reached

10. **Check refund eligibility:**
   ```javascript
   await checkRefund(campaignId, 7)
   ```
   Shows if a donor can claim a refund and how much.

### Complete Example Workflow

```javascript
// Step 1: Load helpers (REQUIRED - do this first!)
.load helpers.js
// You should see: ✓ Helper functions loaded!

// Step 2: Create a campaign
const id = await createCampaign("Help GAZA", 15, 1)

// 3. Make donations
await donate(id, 5, 7)   // Donate 5 ETH from account 7
await donate(id, 3, 6)   // Donate 3 ETH from account 6

// 4. Check progress
await viewCampaign(id)

// 5. When goal is reached, withdraw (owner only)
await withdraw(id, 0)

// 6. List all campaigns
await listCampaigns()
```

### Advanced Method: Direct Contract Interaction

If you prefer to interact directly with the contract:

1. **Open Truffle console:**
   ```bash
   truffle console
   ```

2. **Get contract instance:**
   ```javascript
   const contract = await DonationContract.deployed()
   const accounts = await web3.eth.getAccounts()
   ```

3. **Create a campaign:**
   ```javascript
   const deadline = Math.floor(Date.now() / 1000) + 86400 // 24 hours
   const goal = web3.utils.toWei("10", "ether")
   const tx = await contract.createCampaign("Help the Community", goal, deadline)
   const campaignId = tx.logs[0].args.campaignId.toNumber()
   ```

4. **Make a donation:**
   ```javascript
   await contract.donate(campaignId, { from: accounts[1], value: web3.utils.toWei("5", "ether") })
   ```

5. **Check campaign info:**
   ```javascript
   const info = await contract.getCampaignInfo(campaignId)
   console.log("Campaign ID:", info.id)
   console.log("Name:", info.name)
   console.log("Goal:", web3.utils.fromWei(info.goal, "ether"), "ETH")
   console.log("Current Balance:", web3.utils.fromWei(info.currentAmount, "ether"), "ETH")
   console.log("Goal Reached:", info.goalReached)
   console.log("Funds Withdrawn:", info.fundsWithdrawn)
   console.log("Deadline:", new Date(info.deadline * 1000).toLocaleString())
   console.log("Creator:", info.creator)
   ```

6. **Withdraw funds (when goal reached):**
   ```javascript
   await contract.withdraw(campaignId, { from: accounts[0] })
   ```

## Project Structure

```
.
├── contracts/
│   ├── Migrations.sol          # Truffle migration contract
│   └── DonationContract.sol    # Main donation contract
├── migrations/
│   ├── 1_initial_migration.js  # Initial migration
│   └── 2_deploy_donation.js    # Deploy donation contract
├── test/
│   └── DonationContract.test.js # Test suite
├── helpers.js                  # Helper functions for Truffle console
├── index.html                  # Web GUI interface (NEW!)
├── app.js                      # Web GUI JavaScript (NEW!)
├── truffle-config.js           # Truffle configuration
├── package.json                 # Dependencies
└── README.md                    # This file
```

## Security Features

- Owner-only withdrawal function
- Goal validation before withdrawal
- Input validation for campaign creation
- Prevention of donations after goal is reached
- Prevention of double withdrawal
- Campaign expiration checks
- Automatic excess refund (if donation exceeds remaining goal)
- Refund mechanism for failed campaigns (deadline passed, goal not reached)
- Prevention of double refunding

## Key Features Explained

### 1. Excess Donation Handling

**Scenario:** Donor sends 20 ETH when goal is 10 ETH and current balance is 0 ETH

**What happens:**
- ✅ Contract accepts only 10 ETH (the amount needed to reach the goal)
- ✅ Automatically refunds 10 ETH excess back to the donor
- ✅ Campaign goal is marked as reached
- ✅ No further donations accepted

**Example:**
```javascript
// Campaign goal: 10 ETH, Current: 0 ETH
await donate(campaignId, 20, 7)  // Donate 20 ETH
// Result: 10 ETH accepted, 10 ETH automatically refunded
```

### 2. Automatic Refund Mechanism (All-or-Nothing Model)

**Scenario:** Campaign deadline passes and goal is NOT reached

**What happens:**
- ✅ Donors can claim refunds of their contributions
- ✅ Owner CANNOT withdraw funds (goal not reached)
- ✅ Each donor must call `claimRefund()` to get their money back
- ✅ Prevents double refunding

**Example:**
```javascript
// Campaign deadline passed, goal not reached
await checkRefund(campaignId, 7)  // Check if account 7 can refund
await claimRefund(campaignId, 7)  // Account 7 claims their refund
```

### 3. Withdrawal Rules

**Owner can withdraw ONLY when:**
- ✅ Goal is reached
- ✅ Deadline has NOT passed yet
- ✅ Funds not already withdrawn

**Owner CANNOT withdraw when:**
- ❌ Goal not reached (even if deadline passed)
- ❌ Deadline passed and goal not reached (refunds available instead)

## Team Project Requirements

This project meets all the requirements for the Security Distributed Systems project:

- ✅ Implemented using Solidity
- ✅ Deployable on Ganache
- ✅ Includes read-only functions (view)
- ✅ Includes state-changing functions
- ✅ Includes transactions (sending Ether)
- ✅ **Bonus:** Implements real-world refund mechanism (all-or-nothing model)
- ✅ **Bonus:** Handles excess donations automatically

## Notes

- All amounts are in Wei (1 Ether = 10^18 Wei)
- Use `web3.utils.toWei()` to convert Ether to Wei
- Campaign deadlines are Unix timestamps
- Only the contract owner can withdraw funds
- Funds can only be withdrawn when the campaign goal is reached

## Troubleshooting

**Issue: Migration fails**
- Ensure Ganache is running
- Check that the port in `truffle-config.js` matches Ganache (default: 7545)
- Verify network ID matches

**Issue: Tests fail**
- Run `truffle compile` first
- Ensure contracts are migrated: `truffle migrate`
- Check Ganache is running and has sufficient accounts

**Issue: "Invalid campaign ID" error**
- Ensure the campaign exists (check campaign counter)
- Campaign IDs start from 1

## License

MIT

