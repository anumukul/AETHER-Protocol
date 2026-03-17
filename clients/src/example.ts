const PRIVATE_KEY = process.env.PRIVATE_KEY;

if (!PRIVATE_KEY) {
  console.error("Please set PRIVATE_KEY environment variable");
  console.log("Example: PRIVATE_KEY=your_private_key node dist/example.js");
  process.exit(1);
}

const { createAetherClient } = require("./index");

const client = createAetherClient({
  network: "testnet",
  sessionRegistryAddress: "ST2EVSFTY19K398SQB0GSNHNJFHQXJ4RFWFGMF5TR",
  sessionRegistryName: "aether-session-registry",
  sbtcTokenAddress: "ST1F7QA2MDF17S807EPA36TSS8AMEFY4KA9TVGWXT.sbtc-token",
  turnkeySubOrgId: "agent-001",
});

async function main() {
  console.log("=== AETHER Protocol Test ===\n");
  console.log("Contract:", client.getContractAddress());
  console.log("sBTC Token:", client.getSbtcTokenAddress());
  console.log("");

  try {
    console.log("1. Getting current session count...");
    const count = await client.getSessionCount();
    console.log(`   Current sessions: ${count}\n`);

    console.log("2. Creating a new session...");
    console.log("   Allowance: 1000000 sats");
    console.log("   Duration: 500 blocks");
    const sessionId = await client.createSession(1000000, 500, PRIVATE_KEY);
    console.log(`   Session created with ID: ${sessionId}\n`);

    console.log("3. Checking session details...");
    const session = await client.getSession(sessionId);
    if (session) {
      console.log(`   Principal: ${session.principal}`);
      console.log(`   Allowance: ${session.allowance} sats`);
      console.log(`   Spent: ${session.spent} sats`);
      console.log(`   Remaining: ${session.allowance - session.spent} sats`);
      console.log(`   Expiry Block: ${session.expiryBlock}`);
      console.log(`   Active: ${session.isActive}\n`);
    }

    console.log("4. Getting session balance...");
    const balance = await client.getSessionBalance(sessionId);
    console.log(`   Remaining balance: ${balance} sats\n`);

    console.log("5. Checking if session is active...");
    const isActive = await client.isSessionActive(sessionId);
    console.log(`   Session active: ${isActive}\n`);

    console.log("=== Test Complete ===");
    console.log(`Session ID: ${sessionId}`);

  } catch (error: any) {
    console.error("Error:", error.message || error);
    if (error.response) {
      console.error("Response:", error.response.data);
    }
  }
}

main();
