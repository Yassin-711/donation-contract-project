// Web3 and Contract Setup
let web3;
let contract;
let accounts = [];
let contractAddress;

// Initialize on page load
window.addEventListener('load', async () => {
    await init();
});

async function init() {
    try {
        // Connect to Ganache
        if (typeof window.ethereum !== 'undefined') {
            web3 = new Web3(window.ethereum);
            await window.ethereum.enable();
        } else {
            // Connect to Ganache directly
            web3 = new Web3('http://127.0.0.1:7545');
        }

        // Get accounts
        accounts = await web3.eth.getAccounts();
        updateStatus('Connected to Ganache', 'connected');
        console.log('Connected accounts:', accounts);

        // Load contract ABI and address
        const response = await fetch('./build/contracts/DonationContract.json');
        const contractData = await response.json();
        
        // Get contract address from network (assuming network ID 5777 for Ganache)
        const networkId = await web3.eth.net.getId();
        contractAddress = contractData.networks[networkId]?.address;
        
        if (!contractAddress) {
            // Try common Ganache network IDs
            const networkIds = ['5777', '1337', '1', '*'];
            for (const id of networkIds) {
                if (contractData.networks[id]) {
                    contractAddress = contractData.networks[id].address;
                    break;
                }
            }
        }

        if (!contractAddress) {
            throw new Error('Contract not deployed. Please run: truffle migrate');
        }

        // Create contract instance
        contract = new web3.eth.Contract(contractData.abi, contractAddress);
        console.log('Contract loaded at:', contractAddress);

        // Load campaigns on startup
        await listAllCampaigns();
    } catch (error) {
        console.error('Error initializing:', error);
        updateStatus('Error: ' + error.message, 'error');
    }
}

function updateStatus(message, type = '') {
    const statusDiv = document.getElementById('status');
    statusDiv.textContent = message;
    statusDiv.className = 'status ' + type;
}

function showResult(elementId, message, isError = false) {
    const resultDiv = document.getElementById(elementId);
    resultDiv.innerHTML = `<div class="${isError ? 'error' : 'success'}">${message}</div>`;
    setTimeout(() => {
        resultDiv.innerHTML = '';
    }, 5000);
}

// Create Campaign
async function createCampaign() {
    try {
        const name = document.getElementById('campaignName').value;
        const goal = document.getElementById('campaignGoal').value;
        const days = document.getElementById('campaignDays').value;

        if (!name || !goal || !days) {
            showResult('createResult', 'Please fill all fields', true);
            return;
        }

        const goalWei = web3.utils.toWei(goal, 'ether');
        const deadline = Math.floor(Date.now() / 1000) + (parseInt(days) * 86400);

        updateStatus('Creating campaign...', '');
        
        const tx = await contract.methods.createCampaign(name, goalWei, deadline).send({
            from: accounts[0],
            gas: 300000
        });

        const campaignId = tx.events.CampaignCreated.returnValues.campaignId;
        showResult('createResult', `✅ Campaign created! ID: ${campaignId}`);
        
        // Clear form
        document.getElementById('campaignName').value = '';
        document.getElementById('campaignGoal').value = '';
        document.getElementById('campaignDays').value = '1';
        
        // Refresh campaign list
        await listAllCampaigns();
    } catch (error) {
        showResult('createResult', '❌ Error: ' + error.message, true);
        console.error('Create campaign error:', error);
    }
}

// Make Donation
async function makeDonation() {
    try {
        const campaignId = document.getElementById('donateCampaignId').value;
        const amount = document.getElementById('donateAmount').value;
        const accountIndex = parseInt(document.getElementById('donateAccount').value);

        if (!campaignId || !amount) {
            showResult('donateResult', 'Please fill all fields', true);
            return;
        }

        const amountWei = web3.utils.toWei(amount, 'ether');

        updateStatus('Processing donation...', '');
        
        const tx = await contract.methods.donate(campaignId).send({
            from: accounts[accountIndex],
            value: amountWei,
            gas: 300000
        });

        showResult('donateResult', `✅ Donation successful! TX: ${tx.transactionHash.substring(0, 10)}...`);
        
        // Clear form
        document.getElementById('donateCampaignId').value = '';
        document.getElementById('donateAmount').value = '';
        
        // Refresh campaign list
        await listAllCampaigns();
    } catch (error) {
        showResult('donateResult', '❌ Error: ' + error.message, true);
        console.error('Donation error:', error);
    }
}

// View Campaign
async function viewCampaign() {
    try {
        const campaignId = document.getElementById('viewCampaignId').value;

        if (!campaignId) {
            showResult('viewResult', 'Please enter campaign ID', true);
            return;
        }

        updateStatus('Loading campaign info...', '');
        
        const info = await contract.methods.getCampaignInfo(campaignId).call();
        const goalEth = web3.utils.fromWei(info.goal, 'ether');
        const balanceEth = web3.utils.fromWei(info.currentAmount, 'ether');
        const deadline = new Date(parseInt(info.deadline) * 1000).toLocaleString();
        const status = parseInt(info.status);
        const isEnded = status === 1;
        const statusText = isEnded ? '🔒 ENDED' : '✅ ACTIVE';
        const statusClass = isEnded ? 'ended' : 'active';

        let html = `
            <div class="info-display ${statusClass}" style="${isEnded ? 'opacity: 0.6; filter: blur(1px);' : ''}">
                <h3>Campaign #${info.id} ${statusText}</h3>
                <div class="info-item"><strong>Name:</strong> ${info.name}</div>
                <div class="info-item"><strong>Status:</strong> ${statusText}</div>
                <div class="info-item"><strong>Goal:</strong> ${goalEth} ETH</div>
                <div class="info-item"><strong>Current Balance:</strong> ${balanceEth} ETH</div>
                <div class="info-item"><strong>Progress:</strong> ${((parseFloat(balanceEth) / parseFloat(goalEth)) * 100).toFixed(1)}%</div>
                <div class="info-item"><strong>Goal Reached:</strong> ${info.goalReached ? '✅ Yes' : '❌ No'}</div>
                <div class="info-item"><strong>Funds Withdrawn:</strong> ${info.fundsWithdrawn ? '✅ Yes' : '❌ No'}</div>
                <div class="info-item"><strong>Deadline:</strong> ${deadline}</div>
                <div class="info-item"><strong>Creator:</strong> ${info.creator}</div>
                ${isEnded ? '<div class="info-item" style="color: #d32f2f; font-weight: bold;">⚠️ This campaign has ended</div>' : ''}
            </div>
        `;

        document.getElementById('viewResult').innerHTML = html;
    } catch (error) {
        showResult('viewResult', '❌ Error: ' + error.message, true);
        console.error('View campaign error:', error);
    }
}

// Withdraw Funds
async function withdrawFunds() {
    try {
        const campaignId = document.getElementById('withdrawCampaignId').value;

        if (!campaignId) {
            showResult('withdrawResult', 'Please enter campaign ID', true);
            return;
        }

        updateStatus('Processing withdrawal...', '');
        
        const tx = await contract.methods.withdraw(campaignId).send({
            from: accounts[0], // Owner
            gas: 300000
        });

        showResult('withdrawResult', `✅ Withdrawal successful! TX: ${tx.transactionHash.substring(0, 10)}...`);
        
        // Clear form
        document.getElementById('withdrawCampaignId').value = '';
        
        // Refresh campaign list
        await listAllCampaigns();
    } catch (error) {
        showResult('withdrawResult', '❌ Error: ' + error.message, true);
        console.error('Withdraw error:', error);
    }
}

// Claim Refund
async function claimRefund() {
    try {
        const campaignId = document.getElementById('refundCampaignId').value;
        const accountIndex = parseInt(document.getElementById('refundAccount').value);

        if (!campaignId) {
            showResult('refundResult', 'Please enter campaign ID', true);
            return;
        }

        updateStatus('Processing refund...', '');
        
        const tx = await contract.methods.claimRefund(campaignId).send({
            from: accounts[accountIndex],
            gas: 300000
        });

        showResult('refundResult', `✅ Refund successful! TX: ${tx.transactionHash.substring(0, 10)}...`);
        
        // Clear form
        document.getElementById('refundCampaignId').value = '';
        
        // Refresh campaign list
        await listAllCampaigns();
    } catch (error) {
        showResult('refundResult', '❌ Error: ' + error.message, true);
        console.error('Refund error:', error);
    }
}

// List All Campaigns (only active by default)
async function listAllCampaigns() {
    try {
        const listDiv = document.getElementById('campaignsList');
        listDiv.innerHTML = '<div class="loading">Loading campaigns...</div>';

        // Get only active campaigns
        const activeCampaigns = await contract.methods.getActiveCampaigns().call();
        const total = await contract.methods.getTotalCampaigns().call();
        const activeCount = activeCampaigns.length;
        const totalCount = parseInt(total);

        if (totalCount === 0) {
            listDiv.innerHTML = '<p style="text-align: center; color: #666;">No campaigns created yet.</p>';
            return;
        }

        let html = `<p style="margin-bottom: 15px; color: #666;"><strong>Active Campaigns:</strong> ${activeCount} | <strong>Total:</strong> ${totalCount} (${totalCount - activeCount} ended)</p>`;

        if (activeCount === 0) {
            html += '<p style="text-align: center; color: #666;">No active campaigns. All campaigns have ended.</p>';
        } else {
            for (let i = 0; i < activeCampaigns.length; i++) {
                const campaignId = activeCampaigns[i];
                try {
                    const info = await contract.methods.getCampaignInfo(campaignId).call();
                    const goalEth = web3.utils.fromWei(info.goal, 'ether');
                    const balanceEth = web3.utils.fromWei(info.currentAmount, 'ether');
                    const deadline = new Date(parseInt(info.deadline) * 1000).toLocaleString();
                    const progress = parseFloat(balanceEth) / parseFloat(goalEth) * 100;

                    html += `
                        <div class="campaign-item">
                            <h4>✅ #${campaignId}: ${info.name} [ACTIVE]</h4>
                            <p><strong>Goal:</strong> ${goalEth} ETH | <strong>Balance:</strong> ${balanceEth} ETH</p>
                            <p><strong>Progress:</strong> ${progress.toFixed(1)}%</p>
                            <p><strong>Status:</strong> ${info.goalReached ? '✅ Goal Reached' : '⏳ Active'}</p>
                            <p><strong>Deadline:</strong> ${deadline}</p>
                        </div>
                    `;
                } catch (e) {
                    // Skip if campaign doesn't exist
                }
            }
        }

        listDiv.innerHTML = html || '<p style="text-align: center; color: #666;">No active campaigns found.</p>';
    } catch (error) {
        document.getElementById('campaignsList').innerHTML = 
            `<div class="error">Error loading campaigns: ${error.message}</div>`;
        console.error('List campaigns error:', error);
    }
}

