# AETHER Protocol

Autonomous Enclave Transaction & High-speed Execution Protocol

A non-custodial middleware protocol for autonomous machine-to-machine (M2M) commerce on Stacks L2. AETHER enables AI agents to pay for digital resources using sBTC without requiring human-in-the-loop transaction signing.

## Overview

AETHER solves the fundamental friction of autonomous M2M commerce by:
- Isolating transaction signing within Turnkey secure enclave
- Implementing x402 (Payment Required) HTTP standard for real-time Bitcoin payments
- Leveraging Stacks L2 with sBTC for settlement

## Project Structure

```
aether_protocol/
├── contracts/           # Smart contracts (Clarinet project)
│   ├── contracts/
│   │   ├── aether-session-registry.clar  # Main contract
│   │   └── sbtc-token.clar               # Mock sBTC token
│   ├── tests/
│   │   └── aether-session-registry.test.ts
│   ├── settings/
│   │   ├── Devnet.toml
│   │   ├── Testnet.toml
│   │   └── Mainnet.toml
│   ├── Clarinet.toml
│   ├── vitest.config.ts
│   └── package.json
├── clients/           # Agent client implementation
└── server/           # x402 server implementation
```

## Getting Started

### Prerequisites

- [Clarinet](https://github.com/stx-labs/clarinet) - Clarity smart contract development tool
- Node.js 18+
- Hiro API key (for testnet deployment)

### Install Dependencies

```bash
cd contracts
npm install
```

### Check Contracts

```bash
cd contracts
clarinet check
```

### Run Tests

```bash
cd contracts
npx vitest run
```

## Contract Functions

### Session Management

- `create-session(turnkey-sub-org, allowance, duration)` - Create a new agent session
- `execute-payment(session-id, recipient, amount)` - Execute payment from session
- `claim-refund(session-id)` - Claim unused sBTC after expiration
- `close-session(session-id)` - Close session early

### Read-Only Functions

- `get-session(session-id)` - Get session details
- `get-session-balance(session-id)` - Get remaining balance
- `is-session-active(session-id)` - Check if session is active
- `get-contract-balance()` - Get contract sBTC balance
- `get-session-count()` - Get total session count

## Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   User      │────▶│  Turnkey    │────▶│   Stacks    │
│  (Principal)│     │   Enclave   │     │     L2      │
└─────────────┘     └─────────────┘     └─────────────┘
       │                   │                   │
       │                   │                   │
       ▼                   ▼                   ▼
  Creates            Signs              sBTC
  Session           Transactions       Settlement
```

## License

MIT
