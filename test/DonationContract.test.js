const DonationContract = artifacts.require("DonationContract");
const { expect } = require("chai");

contract("DonationContract", (accounts) => {
  let donationContract;
  const owner = accounts[0];
  const donor1 = accounts[1];
  const donor2 = accounts[2];
  const donor3 = accounts[3];

  beforeEach(async () => {
    donationContract = await DonationContract.new({ from: owner });
  });

  describe("Contract Deployment", () => {
    it("should set the owner correctly", async () => {
      const contractOwner = await donationContract.owner();
      assert.equal(contractOwner, owner, "Owner should be set correctly");
    });

    it("should initialize campaign counter to 0", async () => {
      const counter = await donationContract.campaignCounter();
      assert.equal(counter.toNumber(), 0, "Campaign counter should start at 0");
    });
  });

  describe("Campaign Creation", () => {
    it("should create a new campaign successfully", async () => {
      const campaignName = "Help the Community";
      const goal = web3.utils.toWei("0.01", "ether");
      const deadline = Math.floor(Date.now() / 1000) + 86400; // 24 hours from now

      const tx = await donationContract.createCampaign(
        campaignName,
        goal,
        deadline,
        { from: owner }
      );

      assert.equal(tx.logs.length, 1, "Should emit one event");
      assert.equal(tx.logs[0].event, "CampaignCreated", "Should emit CampaignCreated event");

      const campaignInfo = await donationContract.getCampaignInfo(1);
      assert.equal(campaignInfo.name, campaignName, "Campaign name should match");
      assert.equal(campaignInfo.goal.toString(), goal, "Campaign goal should match");
      assert.equal(campaignInfo.currentAmount.toNumber(), 0, "Initial amount should be 0");
      assert.equal(campaignInfo.goalReached, false, "Goal should not be reached initially");
    });

    it("should reject campaign creation with empty name", async () => {
      const goal = web3.utils.toWei("0.01", "ether");
      const deadline = Math.floor(Date.now() / 1000) + 86400;

      try {
        await donationContract.createCampaign("", goal, deadline, { from: owner });
        assert.fail("Should have thrown an error");
      } catch (error) {
        assert(error.message.includes("Campaign name cannot be empty"), "Should reject empty name");
      }
    });

    it("should reject campaign creation with zero goal", async () => {
      const deadline = Math.floor(Date.now() / 1000) + 86400;

      try {
        await donationContract.createCampaign("Test", 0, deadline, { from: owner });
        assert.fail("Should have thrown an error");
      } catch (error) {
        assert(error.message.includes("Goal must be greater than zero"), "Should reject zero goal");
      }
    });

    it("should reject campaign creation with past deadline", async () => {
      const goal = web3.utils.toWei("0.01", "ether");
      const pastDeadline = Math.floor(Date.now() / 1000) - 86400;

      try {
        await donationContract.createCampaign("Test", goal, pastDeadline, { from: owner });
        assert.fail("Should have thrown an error");
      } catch (error) {
        assert(error.message.includes("Deadline must be in the future"), "Should reject past deadline");
      }
    });
  });

  describe("Donations", () => {
    let campaignId;
    const goal = web3.utils.toWei("0.01", "ether");

    beforeEach(async () => {
      const deadline = Math.floor(Date.now() / 1000) + 86400;
      const tx = await donationContract.createCampaign("Test Campaign", goal, deadline, { from: owner });
      campaignId = tx.logs[0].args.campaignId.toNumber();
    });

    it("should accept donations", async () => {
      const donationAmount = web3.utils.toWei("0.01", "ether");
      const tx = await donationContract.donate(campaignId, {
        from: accounts[4],
        value: donationAmount,
      });

      assert.equal(tx.logs.length, 1, "Should emit one event");
      assert.equal(tx.logs[0].event, "DonationReceived", "Should emit DonationReceived event");

      const totalDonations = await donationContract.getTotalDonations(campaignId);
      assert.equal(totalDonations.toString(), donationAmount, "Total donations should match");

      const donorCount = await donationContract.getDonorCount(campaignId);
      assert.equal(donorCount.toNumber(), 1, "Should have one donor");
    });

    it("should track multiple donors", async () => {
      const amount1 = web3.utils.toWei("0.005", "ether");
      const amount2 = web3.utils.toWei("0.005", "ether");

      await donationContract.donate(campaignId, { from: accounts[4], value: amount1 });
      await donationContract.donate(campaignId, { from: accounts[5], value: amount2 });

      const donorCount = await donationContract.getDonorCount(campaignId);
      assert.equal(donorCount.toNumber(), 2, "Should have two donors");

      const totalDonations = await donationContract.getTotalDonations(campaignId);
      const expectedTotal = web3.utils.toBN(amount1).add(web3.utils.toBN(amount2));
      assert.equal(totalDonations.toString(), expectedTotal.toString(), "Total should be sum of donations");
    });

    it("should allow same donor to donate multiple times", async () => {
      const amount1 = web3.utils.toWei("0.005", "ether");
      const amount2 = web3.utils.toWei("0.005", "ether");

      await donationContract.donate(campaignId, { from: accounts[4], value: amount1 });
      await donationContract.donate(campaignId, { from: accounts[4], value: amount2 });

      const donorInfo = await donationContract.getDonorInfo(campaignId, accounts[4]);
      const expectedTotal = web3.utils.toBN(amount1).add(web3.utils.toBN(amount2));
      assert.equal(donorInfo.amount.toString(), expectedTotal.toString(), "Should accumulate donations");
    });

    it("should reject zero amount donations", async () => {
      try {
        await donationContract.donate(campaignId, { from: accounts[4], value: 0 });
        assert.fail("Should have thrown an error");
      } catch (error) {
        assert(error.message.includes("Donation amount must be greater than zero"), "Should reject zero donation");
      }
    });

    it("should mark goal as reached when sufficient donations are made", async () => {
      const donationAmount = web3.utils.toWei("0.01", "ether");
      await donationContract.donate(campaignId, { from: accounts[4], value: donationAmount });

      const campaignInfo = await donationContract.getCampaignInfo(campaignId);
      assert.equal(campaignInfo.goalReached, true, "Goal should be reached");
    });

    it("should reject donations after goal is reached", async () => {
      const donationAmount = web3.utils.toWei("0.01", "ether");
      await donationContract.donate(campaignId, { from: accounts[4], value: donationAmount });

      try {
        await donationContract.donate(campaignId, { from: accounts[5], value: web3.utils.toWei("0.01", "ether") });
        assert.fail("Should have thrown an error");
      } catch (error) {
        assert(error.message.includes("Campaign goal already reached"), "Should reject donations after goal reached");
      }
    });
  });

  describe("Read-Only Functions", () => {
    let campaignId;
    const goal = web3.utils.toWei("0.01", "ether");

    beforeEach(async () => {
      const deadline = Math.floor(Date.now() / 1000) + 86400;
      const tx = await donationContract.createCampaign("Test Campaign", goal, deadline, { from: owner });
      campaignId = tx.logs[0].args.campaignId.toNumber();
    });

    it("should return correct campaign information", async () => {
      const campaignInfo = await donationContract.getCampaignInfo(campaignId);
      assert.equal(campaignInfo.name, "Test Campaign", "Name should match");
      assert.equal(campaignInfo.goal.toString(), goal, "Goal should match");
      assert.equal(campaignInfo.currentAmount.toNumber(), 0, "Initial amount should be 0");
    });

    it("should return correct total donations", async () => {
      const amount = web3.utils.toWei("0.005", "ether");
      await donationContract.donate(campaignId, { from: accounts[4], value: amount });

      const totalDonations = await donationContract.getTotalDonations(campaignId);
      assert.equal(totalDonations.toString(), amount, "Total donations should match");
    });

    it("should return correct donor count", async () => {
      await donationContract.donate(campaignId, { from: accounts[4], value: web3.utils.toWei("0.005", "ether") });
      await donationContract.donate(campaignId, { from: accounts[5], value: web3.utils.toWei("0.005", "ether") });

      const donorCount = await donationContract.getDonorCount(campaignId);
      assert.equal(donorCount.toNumber(), 2, "Should have two donors");
    });

    it("should return correct donor information", async () => {
      const amount = web3.utils.toWei("0.005", "ether");
      await donationContract.donate(campaignId, { from: accounts[4], value: amount });

      const donorInfo = await donationContract.getDonorInfo(campaignId, accounts[4]);
      assert.equal(donorInfo.amount.toString(), amount, "Donor amount should match");
      assert.equal(donorInfo.hasDonatedToCampaign, true, "Should indicate donor has donated");
    });

    it("should return all donors", async () => {
      await donationContract.donate(campaignId, { from: accounts[4], value: web3.utils.toWei("0.005", "ether") });
      await donationContract.donate(campaignId, { from: accounts[5], value: web3.utils.toWei("0.005", "ether") });

      const allDonors = await donationContract.getAllDonors(campaignId);
      assert.equal(allDonors.length, 2, "Should return two donors");
      assert.equal(allDonors[0].donor, accounts[4], "First donor should match");
      assert.equal(allDonors[1].donor, accounts[5], "Second donor should match");
    });
  });

  describe("Withdrawal", () => {
    let campaignId;
    const goal = web3.utils.toWei("0.01", "ether");

    beforeEach(async () => {
      const deadline = Math.floor(Date.now() / 1000) + 86400;
      const tx = await donationContract.createCampaign("Test Campaign", goal, deadline, { from: owner });
      campaignId = tx.logs[0].args.campaignId.toNumber();
    });

    it("should allow owner to withdraw when goal is reached", async () => {
      const donationAmount = web3.utils.toWei("0.01", "ether");
      
      await donationContract.donate(campaignId, { from: accounts[4], value: donationAmount });

      // Capture balance right before withdraw
      const ownerBalanceBefore = await web3.eth.getBalance(owner);
      
      const tx = await donationContract.withdraw(campaignId, { from: owner });
      const gasUsed = tx.receipt.gasUsed;
      const gasPrice = tx.receipt.effectiveGasPrice || await web3.eth.getGasPrice();
      const gasCost = web3.utils.toBN(gasUsed).mul(web3.utils.toBN(gasPrice));

      assert.equal(tx.logs.length, 1, "Should emit one event");
      assert.equal(tx.logs[0].event, "FundsWithdrawn", "Should emit FundsWithdrawn event");

      const ownerBalanceAfter = await web3.eth.getBalance(owner);
      const balanceIncrease = web3.utils.toBN(ownerBalanceAfter).sub(web3.utils.toBN(ownerBalanceBefore)).add(gasCost);
      assert.equal(balanceIncrease.toString(), donationAmount, "Owner should receive the funds");
    });

    it("should reject withdrawal before goal is reached", async () => {
      const donationAmount = web3.utils.toWei("0.005", "ether");
      await donationContract.donate(campaignId, { from: accounts[4], value: donationAmount });

      try {
        await donationContract.withdraw(campaignId, { from: owner });
        assert.fail("Should have thrown an error");
      } catch (error) {
        assert(error.message.includes("Campaign goal not reached yet"), "Should reject withdrawal before goal");
      }
    });

    it("should reject withdrawal by non-owner", async () => {
      const donationAmount = web3.utils.toWei("0.01", "ether");
      await donationContract.donate(campaignId, { from: donor3, value: donationAmount });

      try {
        await donationContract.withdraw(campaignId, { from: donor3 });
        assert.fail("Should have thrown an error");
      } catch (error) {
        assert(error.message.includes("Only owner can perform this action"), "Should reject non-owner withdrawal");
      }
    });

    it("should prevent double withdrawal", async () => {
      const donationAmount = web3.utils.toWei("0.01", "ether");
      await donationContract.donate(campaignId, { from: donor3, value: donationAmount });

      await donationContract.withdraw(campaignId, { from: owner });

      try {
        await donationContract.withdraw(campaignId, { from: owner });
        assert.fail("Should have thrown an error");
      } catch (error) {
        assert(error.message.includes("Funds already withdrawn"), "Should prevent double withdrawal");
      }
    });
  });

  describe("Multiple Campaigns", () => {
    it("should handle multiple campaigns independently", async () => {
      const deadline = Math.floor(Date.now() / 1000) + 86400;
      const goal1 = web3.utils.toWei("0.01", "ether");
      const goal2 = web3.utils.toWei("0.02", "ether");

      const tx1 = await donationContract.createCampaign("Campaign 1", goal1, deadline, { from: owner });
      const tx2 = await donationContract.createCampaign("Campaign 2", goal2, deadline, { from: owner });

      const campaignId1 = tx1.logs[0].args.campaignId.toNumber();
      const campaignId2 = tx2.logs[0].args.campaignId.toNumber();

      await donationContract.donate(campaignId1, { from: donor3, value: web3.utils.toWei("0.005", "ether") });
      await donationContract.donate(campaignId2, { from: accounts[4], value: web3.utils.toWei("0.015", "ether") });

      const total1 = await donationContract.getTotalDonations(campaignId1);
      const total2 = await donationContract.getTotalDonations(campaignId2);

      assert.equal(total1.toString(), web3.utils.toWei("0.005", "ether"), "Campaign 1 should have correct total");
      assert.equal(total2.toString(), web3.utils.toWei("0.015", "ether"), "Campaign 2 should have correct total");
    });
  });
});

