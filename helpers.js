// Helper functions for DonationContract
// Load this in Truffle console with: .load helpers.js

// Initialize contract and accounts (lazy loading - called by each function)
async function initialize() {
  if (typeof contract === 'undefined') {
    contract = await DonationContract.deployed();
    console.log("✓ Contract loaded");
  }
  
  if (typeof accounts === 'undefined') {
    accounts = await web3.eth.getAccounts();
    console.log("✓ Accounts loaded");
  }
}

// Helper function to create a campaign easily
async function createCampaign(name, goalInEth, daysFromNow = 1) {
  await initialize(); // Ensure initialized
  try {
    const goal = web3.utils.toWei(goalInEth.toString(), "ether");
    const deadline = Math.floor(Date.now() / 1000) + (daysFromNow * 86400);
    
    const tx = await contract.createCampaign(name, goal, deadline);
    const campaignId = tx.logs[0].args.campaignId.toNumber();
    
    console.log("\n✓ Campaign created successfully!");
    console.log("Campaign ID:", campaignId);
    console.log("Name:", name);
    console.log("Goal:", goalInEth, "ETH");
    console.log("Deadline:", new Date(deadline * 1000).toLocaleString());
    
    return campaignId;
  } catch (error) {
    console.error("✗ Error creating campaign:", error.message);
    throw error;
  }
}

// Helper function to donate easily
async function donate(campaignId, amountInEth, fromAccount = 6) {
  await initialize(); // Ensure initialized
  try {
    const amount = web3.utils.toWei(amountInEth.toString(), "ether");
    
    // Get campaign info before donation
    const infoBefore = await contract.getCampaignInfo(campaignId);
    const remainingNeeded = web3.utils.toBN(infoBefore.goal).sub(web3.utils.toBN(infoBefore.currentAmount));
    const donationAmount = web3.utils.toBN(amount);
    
    console.log("\nDonation Details:");
    console.log("  Campaign Goal:", web3.utils.fromWei(infoBefore.goal, "ether"), "ETH");
    console.log("  Current Balance:", web3.utils.fromWei(infoBefore.currentAmount, "ether"), "ETH");
    console.log("  Remaining Needed:", web3.utils.fromWei(remainingNeeded, "ether"), "ETH");
    console.log("  Donation Amount:", amountInEth, "ETH");
    
    if (donationAmount.gt(remainingNeeded)) {
      const excess = donationAmount.sub(remainingNeeded);
      console.log("  ⚠ Excess Amount:", web3.utils.fromWei(excess, "ether"), "ETH (will be refunded)");
    }
    
    const tx = await contract.donate(campaignId, {
      from: accounts[fromAccount],
      value: amount,
      gas: 300000  // Increased gas for refund processing
    });
    
    console.log("\n✓ Donation successful!");
    console.log("Transaction:", tx.tx);
    console.log("Amount Donated:", amountInEth, "ETH");
    
    // Check for refund event
    if (tx.logs && tx.logs.length > 0) {
      const refundEvent = tx.logs.find(log => log.event === 'RefundIssued');
      if (refundEvent) {
        const refundAmount = web3.utils.fromWei(refundEvent.args.amount, "ether");
        console.log("  ✅ Excess Refunded:", refundAmount, "ETH");
      }
    }
    
    // Get updated campaign info
    const info = await contract.getCampaignInfo(campaignId);
    console.log("Campaign Balance:", web3.utils.fromWei(info.currentAmount, "ether"), "ETH");
    console.log("Goal Reached:", info.goalReached);
    
    return tx;
  } catch (error) {
    console.error("✗ Error donating:", error.message);
    throw error;
  }
}

// Helper function to view campaign info easily
async function viewCampaign(campaignId) {
  await initialize(); // Ensure initialized
  try {
    const info = await contract.getCampaignInfo(campaignId);
    const status = info.status.toNumber();
    const statusText = status === 0 ? "Active" : "Ended";
    
    console.log("\n=== Campaign Info ===");
    console.log("ID:", info.id.toString());
    console.log("Name:", info.name);
    console.log("Status:", statusText, status === 1 ? "🔒" : "✅");
    console.log("Goal:", web3.utils.fromWei(info.goal, "ether"), "ETH");
    console.log("Current Balance:", web3.utils.fromWei(info.currentAmount, "ether"), "ETH");
    console.log("Goal Reached:", info.goalReached);
    console.log("Funds Withdrawn:", info.fundsWithdrawn);
    console.log("Deadline:", new Date(info.deadline.toNumber() * 1000).toLocaleString());
    console.log("Creator:", info.creator);
    
    if (status === 1) {
      console.log("\n⚠️  This campaign has ended (funds withdrawn)");
    }
    
    return info;
  } catch (error) {
    console.error("✗ Error viewing campaign:", error.message);
    throw error;
  }
}

// Helper function to list all campaigns
async function listCampaigns(showEnded = false) {
  await initialize(); // Ensure initialized
  try {
    const total = await contract.getTotalCampaigns();
    const count = total.toNumber();
    
    if (showEnded) {
      console.log("\n=== All Campaigns (Including Ended) ===");
    } else {
      console.log("\n=== Active Campaigns Only ===");
    }
    console.log("Total campaigns:", count);
    
    const activeCampaigns = await contract.getActiveCampaigns();
    console.log("Active campaigns:", activeCampaigns.length);
    console.log("");
    
    let activeShown = 0;
    let endedShown = 0;
    
    for (let i = 1; i <= count; i++) {
      try {
        const info = await contract.getCampaignInfo(i);
        const status = info.status.toNumber();
        const isEnded = status === 1;
        
        // Skip ended campaigns if showEnded is false
        if (!showEnded && isEnded) {
          continue;
        }
        
        if (isEnded) {
          console.log(`🔒 Campaign ${i}: ${info.name} [ENDED]`);
          endedShown++;
        } else {
          console.log(`✅ Campaign ${i}: ${info.name} [ACTIVE]`);
          activeShown++;
        }
        console.log(`  Goal: ${web3.utils.fromWei(info.goal, "ether")} ETH`);
        console.log(`  Balance: ${web3.utils.fromWei(info.currentAmount, "ether")} ETH`);
        console.log(`  Goal Reached: ${info.goalReached ? "Yes" : "No"}`);
        console.log("");
      } catch (e) {
        // Skip if campaign doesn't exist
      }
    }
    
    if (!showEnded && endedShown === 0) {
      console.log(`(${count - activeShown} ended campaign(s) hidden - use listCampaigns(true) to show)`);
    }
    
    return count;
  } catch (error) {
    console.error("✗ Error listing campaigns:", error.message);
    throw error;
  }
}

// Helper function to withdraw funds
async function withdraw(campaignId, fromAccount = 0) {
  await initialize(); // Ensure initialized
  try {
    const tx = await contract.withdraw(campaignId, { from: accounts[fromAccount] });
    
    console.log("\n✓ Withdrawal successful!");
    console.log("Transaction:", tx.tx);
    
    const info = await contract.getCampaignInfo(campaignId);
    console.log("Campaign Balance:", web3.utils.fromWei(info.currentAmount, "ether"), "ETH");
    console.log("Funds Withdrawn:", info.fundsWithdrawn);
    
    return tx;
  } catch (error) {
    console.error("✗ Error withdrawing:", error.message);
    throw error;
  }
}

// Helper function to check account balances
async function checkBalances() {
  await initialize(); // Ensure initialized
  console.log("\n=== Account Balances ===");
  for (let i = 0; i < Math.min(accounts.length, 10); i++) {
    const balance = await web3.eth.getBalance(accounts[i]);
    console.log(`Account ${i}: ${web3.utils.fromWei(balance, "ether")} ETH`);
  }
}

// Helper function to claim refund (if deadline passed and goal not reached)
async function claimRefund(campaignId, fromAccount = 6) {
  await initialize(); // Ensure initialized
  try {
    // Check if refund is available
    const canRefund = await contract.canClaimRefund(campaignId, accounts[fromAccount]);
    
    if (!canRefund.canRefund) {
      console.log("\n⚠ Cannot claim refund:");
      console.log("  Refundable amount:", web3.utils.fromWei(canRefund.refundAmount, "ether"), "ETH");
      console.log("\nPossible reasons:");
      const info = await contract.getCampaignInfo(campaignId);
      const now = Math.floor(Date.now() / 1000);
      if (now <= info.deadline.toNumber()) {
        console.log("  - Campaign deadline has not passed yet");
      }
      if (info.goalReached) {
        console.log("  - Goal was reached (no refunds)");
      }
      if (canRefund.refundAmount.toString() === "0") {
        console.log("  - No donation found for this account");
      }
      return;
    }
    
    const tx = await contract.claimRefund(campaignId, { from: accounts[fromAccount] });
    
    console.log("\n✓ Refund successful!");
    console.log("Transaction:", tx.tx);
    console.log("Refunded amount:", web3.utils.fromWei(canRefund.refundAmount, "ether"), "ETH");
    
    return tx;
  } catch (error) {
    console.error("✗ Error claiming refund:", error.message);
    throw error;
  }
}

// Helper function to check refund eligibility
async function checkRefund(campaignId, fromAccount = 6) {
  await initialize(); // Ensure initialized
  try {
    const canRefund = await contract.canClaimRefund(campaignId, accounts[fromAccount]);
    const info = await contract.getCampaignInfo(campaignId);
    
    console.log("\n=== Refund Status ===");
    console.log("Campaign:", info.name);
    console.log("Can claim refund:", canRefund.canRefund);
    console.log("Refundable amount:", web3.utils.fromWei(canRefund.refundAmount, "ether"), "ETH");
    console.log("Current time:", new Date().toLocaleString());
    console.log("Deadline:", new Date(info.deadline.toNumber() * 1000).toLocaleString());
    console.log("Goal reached:", info.goalReached);
    console.log("Current balance:", web3.utils.fromWei(info.currentAmount, "ether"), "ETH");
    
    return canRefund;
  } catch (error) {
    console.error("✗ Error checking refund:", error.message);
    throw error;
  }
}

console.log("\n✓ Helper functions loaded!");
console.log("\nAvailable functions:");
console.log("  createCampaign(name, goalInEth, daysFromNow) - Create a new campaign");
console.log("  donate(campaignId, amountInEth, fromAccount) - Make a donation (excess auto-refunded)");
console.log("  viewCampaign(campaignId) - View campaign details");
console.log("  listCampaigns(showEnded) - List active campaigns (set true to show ended)");
console.log("  withdraw(campaignId, fromAccount) - Withdraw funds (owner only, marks campaign as ended)");
console.log("  claimRefund(campaignId, fromAccount) - Claim refund (deadline passed, goal not reached)");
console.log("  checkRefund(campaignId, fromAccount) - Check refund eligibility");
console.log("  checkBalances() - Check account balances");
console.log("\nExample usage:");
console.log('  const id = await createCampaign("Help GAZA", 15, 1)');
console.log('  await donate(id, 5, 7)');
console.log('  await donate(id, 20, 6)  // Excess automatically refunded!');
console.log('  await viewCampaign(id)');
console.log('  await withdraw(id, 0)  // Marks campaign as ended');
console.log('  await listCampaigns()  // Shows only active campaigns');
console.log('  await listCampaigns(true)  // Shows all including ended');
console.log("");

