// Test script for withdrawal functionality
// Run with: node test_withdrawal.js

const DonationContract = artifacts.require("DonationContract");

module.exports = async function(callback) {
  try {
    console.log("=== Testing Withdrawal Functionality ===\n");
    
    // Get contract instance
    const contract = await DonationContract.deployed();
    console.log("✓ Contract deployed");
    
    // Get accounts
    const accounts = await web3.eth.getAccounts();
    const owner = accounts[0];
    const donor = accounts[6];
    
    console.log("Owner:", owner);
    console.log("Donor:", donor);
    console.log("");
    
    // Check owner balance before
    const ownerBalanceBefore = await web3.eth.getBalance(owner);
    console.log("Owner balance before:", web3.utils.fromWei(ownerBalanceBefore, "ether"), "ETH");
    
    // Get campaign info (assuming campaignId = 1)
    const campaignId = 1;
    const infoBefore = await contract.getCampaignInfo(campaignId);
    
    console.log("\n=== Campaign Info Before Withdrawal ===");
    console.log("Campaign ID:", infoBefore.id.toString());
    console.log("Name:", infoBefore.name);
    console.log("Goal:", web3.utils.fromWei(infoBefore.goal, "ether"), "ETH");
    console.log("Current Balance:", web3.utils.fromWei(infoBefore.currentAmount, "ether"), "ETH");
    console.log("Goal Reached:", infoBefore.goalReached);
    console.log("Funds Withdrawn:", infoBefore.fundsWithdrawn);
    console.log("");
    
    // Check if goal is reached
    if (!infoBefore.goalReached) {
      console.log("⚠ Warning: Goal not reached yet. Cannot withdraw.");
      console.log("Current:", web3.utils.fromWei(infoBefore.currentAmount, "ether"), "ETH");
      console.log("Goal:", web3.utils.fromWei(infoBefore.goal, "ether"), "ETH");
      callback();
      return;
    }
    
    // Check if already withdrawn
    if (infoBefore.fundsWithdrawn) {
      console.log("⚠ Warning: Funds already withdrawn from this campaign.");
      callback();
      return;
    }
    
    // Attempt withdrawal
    console.log("=== Attempting Withdrawal ===");
    const tx = await contract.withdraw(campaignId, { from: owner });
    console.log("✓ Withdrawal transaction successful!");
    console.log("Transaction hash:", tx.tx);
    console.log("Gas used:", tx.receipt.gasUsed.toString());
    console.log("");
    
    // Get campaign info after withdrawal
    const infoAfter = await contract.getCampaignInfo(campaignId);
    
    console.log("=== Campaign Info After Withdrawal ===");
    console.log("Current Balance:", web3.utils.fromWei(infoAfter.currentAmount, "ether"), "ETH");
    console.log("Funds Withdrawn:", infoAfter.fundsWithdrawn);
    console.log("");
    
    // Check owner balance after
    const ownerBalanceAfter = await web3.eth.getBalance(owner);
    const balanceIncrease = web3.utils.toBN(ownerBalanceAfter).sub(web3.utils.toBN(ownerBalanceBefore));
    const gasUsed = tx.receipt.gasUsed;
    const gasPrice = tx.receipt.effectiveGasPrice || await web3.eth.getGasPrice();
    const gasCost = web3.utils.toBN(gasUsed).mul(web3.utils.toBN(gasPrice));
    const netReceived = balanceIncrease.add(gasCost);
    
    console.log("=== Owner Balance Change ===");
    console.log("Owner balance after:", web3.utils.fromWei(ownerBalanceAfter, "ether"), "ETH");
    console.log("Net received (including gas):", web3.utils.fromWei(netReceived, "ether"), "ETH");
    console.log("Gas cost:", web3.utils.fromWei(gasCost, "ether"), "ETH");
    console.log("");
    
    console.log("✓ Withdrawal test completed successfully!");
    
  } catch (error) {
    console.error("✗ Error:", error.message);
    if (error.reason) {
      console.error("Reason:", error.reason);
    }
  }
  
  callback();
};

