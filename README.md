# Smart Contract Platform for Automated Corporate Dividend Distribution

A blockchain-based system built on the Stacks Layer 1 Bitcoin blockchain that automates the calculation, management, and distribution of corporate dividends to shareholders. This platform eliminates manual processes, reduces operational overhead, ensures transparent audit trails, and provides real-time dividend tracking for all stakeholders.

## Features

- **Automated Dividend Calculation**: Calculate dividends based on shareholder ownership percentages and configurable dividend rates
- **Transparent Distribution Records**: Immutable, on-chain records of all dividend distributions with complete audit trails
- **Shareholder Management**: Register, update, and manage shareholder information with real-time share tracking
- **Role-Based Access Control**: Granular permissions for corporate treasurers, auditors, and system administrators
- **Real-Time Tracking**: Shareholders can view dividend history, payment status, and verify calculations independently
- **Regulatory Compliance**: Built-in audit capabilities and compliance reporting for SOX, SEC, and tax requirements
- **Multi-Token Support**: Support for STX payments or custom dividend tokens based on corporate requirements
- **Post-Condition Protection**: User-level transaction validation ensuring funds are available before execution
- **Security by Design**: Leverages Clarity's decidability, reentrancy prevention, and overflow/underflow protection

## Architecture Overview

The platform uses a modular smart contract architecture with five specialized contracts:

- **access-control**: Foundational role-based access control (RBAC) managing permissions for all system operations
- **shareholder-registry**: Maintains authoritative shareholder records, ownership stakes, and registration metadata
- **dividend-calculator**: Performs dividend calculations based on shareholder ownership and dividend rates
- **dividend-distributor**: Orchestrates the distribution process, coordinates payments, and maintains distribution records
- **dividend-token**: Optional semi-fungible token contract for custom dividend payments (alternative to STX)

Each contract is independently deployable and testable, with clear dependencies and minimal coupling.

## Technology Stack

- **Blockchain**: Stacks (Layer 1 Bitcoin) - Proof of Transfer consensus
- **Smart Contract Language**: Clarity (decidable, non-Turing complete)
- **Frontend Framework**: Next.js 14+ with React
- **Contract Integration**: Stacks.js (@stacks/connect, @stacks/transactions, @stacks/network)
- **Wallet Integration**: Stacks Wallet for browser-based authentication
- **State Management**: Zustand or React Context
- **UI Framework**: Tailwind CSS with Headless UI
- **Data Storage**: On-chain (smart contracts) with optional off-chain indexing

## Prerequisites

Before setting up the project, ensure you have the following installed:

- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher (or yarn/pnpm)
- **Clarinet**: v1.0.0 or higher (Clarity development environment)
- **Stacks CLI**: Latest version for contract deployment
- **Git**: For version control

Install Clarinet and Stacks CLI:

```bash
# Install Clarinet (macOS/Linux)
curl -L https://github.com/hirosystems/clarinet/releases/download/v1.0.0/clarinet-linux-x64.tar.gz | tar xz

# Install Stacks CLI
npm install -g @stacks/cli
```

## Installation

### 1. Clone the Repository

```bash
git clone https://github.com/your-org/dividend-distribution-platform.git
cd dividend-distribution-platform
```

### 2. Install Dependencies

```bash
# Install Node.js dependencies
npm install

# Install Clarity contract dependencies
clarinet check
```

### 3. Set Up Development Environment

```bash
# Create environment configuration
cp .env.example .env.local

# Configure network settings
# Edit .env.local with your Stacks network configuration
```

### 4. Configure Environment Variables

Create a `.env.local` file in the project root:

```bash
# Stacks Network Configuration
NEXT_PUBLIC_STACKS_NETWORK=testnet
NEXT_PUBLIC_STACKS_API_URL=https://stacks-testnet-api.herokuapp.com

# Contract Addresses (set after deployment)
NEXT_PUBLIC_ACCESS_CONTROL_ADDRESS=SP...
NEXT_PUBLIC_SHAREHOLDER_REGISTRY_ADDRESS=SP...
NEXT_PUBLIC_DIVIDEND_CALCULATOR_ADDRESS=SP...
NEXT_PUBLIC_DIVIDEND_DISTRIBUTOR_ADDRESS=SP...
NEXT_PUBLIC_DIVIDEND_TOKEN_ADDRESS=SP...

# Application Configuration
NEXT_PUBLIC_APP_NAME=Dividend Distribution Platform
NEXT_PUBLIC_TREASURY_ADDRESS=SP...
```

## Smart Contract Deployment

Deploy contracts in the following order to satisfy dependencies:

### Phase 1: Foundation Layer

```bash
# Deploy access-control contract
clarinet contract deploy contracts/access-control.clar

# Grant initial roles
# (Execute via Stacks Wallet or CLI after deployment)
```

### Phase 2: Data Layer

```bash
# Deploy shareholder-registry contract
clarinet contract deploy contracts/shareholder-registry.clar

# Verify deployment
clarinet contract call shareholder-registry get-shareholder-count
```

### Phase 3: Calculation Layer

```bash
# Deploy dividend-calculator contract
clarinet contract deploy contracts/dividend-calculator.clar

# Set initial dividend rate (500 = 5%)
clarinet contract call dividend-calculator set-dividend-rate 500
```

### Phase 4: Token Layer (Optional)

```bash
# Deploy dividend-token contract (if using custom tokens)
clarinet contract deploy contracts/dividend-token.clar

# Mint initial token supply
clarinet contract call dividend-token mint-token 1000000 <recipient-address>
```

### Phase 5: Orchestration Layer

```bash
# Deploy dividend-distributor contract
clarinet contract deploy contracts/dividend-distributor.clar

# Verify system is ready
clarinet contract call dividend-distributor get-distribution-info 0
```

For detailed deployment instructions, see the [Contract Deployment Order](PRD-dividend-distribution.md#contract-deployment-order) section in the PRD.

## Usage

### Connect Wallet

```javascript
import { showConnect } from '@stacks/connect';

const connectWallet = async () => {
  await showConnect({
    appDetails: {
      name: 'Dividend Distribution Platform',
      icon: window.location.origin + '/logo.png',
    },
    redirectTo: '/',
    onFinish: () => {
      const userAddress = userSession.loadUserData().profile.stxAddress.mainnet;
      console.log('Connected:', userAddress);
    },
  });
};
```

### Register Shareholders

```javascript
import { makeContractCall, broadcastTransaction } from '@stacks/transactions';

const registerShareholder = async (address, shares) => {
  const tx = await makeContractCall({
    contractAddress: REGISTRY_ADDRESS,
    contractName: 'shareholder-registry',
    functionName: 'register-shareholder',
    functionArgs: [principalCV(address), uintCV(shares)],
    senderKey: treasurerPrivateKey,
    network: stacksNetwork,
  });

  return await broadcastTransaction(tx, stacksNetwork);
};
```

### Initiate Dividend Distribution

```javascript
const initiateDividend = async (totalAmount) => {
  const tx = await makeContractCall({
    contractAddress: DISTRIBUTOR_ADDRESS,
    contractName: 'dividend-distributor',
    functionName: 'initiate-distribution',
    functionArgs: [uintCV(totalAmount)],
    senderKey: treasurerPrivateKey,
    network: stacksNetwork,
    postConditions: [
      makeStandardSTXPostCondition(
        treasurerAddress,
        FungibleConditionCode.LessEqual,
        totalAmount
      ),
    ],
  });

  return await broadcastTransaction(tx, stacksNetwork);
};
```

### View Dividend History

```javascript
import { callReadOnlyFunction } from '@stacks/transactions';

const getDividendHistory = async (shareholderAddress) => {
  const result = await callReadOnlyFunction({
    contractAddress: DISTRIBUTOR_ADDRESS,
    contractName: 'dividend-distributor',
    functionName: 'get-distribution-history',
    functionArgs: [principalCV(shareholderAddress)],
    network: stacksNetwork,
  });

  return result;
};
```

## Project Structure

```
dividend-distribution-platform/
├── contracts/
│   ├── access-control.clar
│   ├── shareholder-registry.clar
│   ├── dividend-calculator.clar
│   ├── dividend-distributor.clar
│   └── dividend-token.clar
├── tests/
│   ├── unit/
│   │   ├── access-control.test.ts
│   │   ├── shareholder-registry.test.ts
│   │   ├── dividend-calculator.test.ts
│   │   ├── dividend-distributor.test.ts
│   │   └── dividend-token.test.ts
│   ├── integration/
│   │   └── end-to-end.test.ts
│   └── security/
│       └── security-audit.test.ts
├── src/
│   ├── components/
│   │   ├── WalletConnect.tsx
│   │   ├── ShareholderDashboard.tsx
│   │   ├── DistributionInitiator.tsx
│   │   ├── PaymentProcessor.tsx
│   │   └── AuditDashboard.tsx
│   ├── services/
│   │   ├── contractService.ts
│   │   ├── walletService.ts
│   │   └── calculationService.ts
│   ├── hooks/
│   │   ├── useWallet.ts
│   │   ├── useDividends.ts
│   │   └── useDistribution.ts
│   ├── types/
│   │   └── index.ts
│   └── pages/
│       ├── index.tsx
│       ├── dashboard.tsx
│       └── audit.tsx
├── public/
│   └── logo.png
├── .env.example
├── .env.local
├── clarinet.toml
├── Clarinet.toml
├── package.json
├── tsconfig.json
├── next.config.js
├── PRD-dividend-distribution.md
└── README.md
```

## Testing

### Run Unit Tests

```bash
# Test all contracts
npm run test:unit

# Test specific contract
npm run test:unit -- access-control

# Test with coverage
npm run test:unit:coverage
```

### Run Integration Tests

```bash
# Test end-to-end workflows
npm run test:integration

# Test with verbose output
npm run test:integration -- --verbose
```

### Run Security Tests

```bash
# Run security audit tests
npm run test:security

# Test specific vulnerability
npm run test:security -- reentrancy
```

### Run All Tests

```bash
npm run test
```

## Security

The platform implements multiple layers of security:

- **Reentrancy Prevention**: Clarity language prevents reentrancy at the language level
- **Overflow/Underflow Protection**: Automatic transaction abort on arithmetic overflow/underflow
- **Post-Condition Validation**: Users can attach post-conditions to verify transaction outcomes
- **Role-Based Access Control**: Three-tier permission system (OWNER, DISTRIBUTOR, AUDITOR)
- **Principal-Based Authorization**: All transactions signed by caller's private key
- **Immutable Audit Trail**: All operations recorded on-chain and cannot be modified
- **Data Integrity**: Shareholder data validated at registration and stored on-chain

For detailed security analysis, see the [Security Considerations](PRD-dividend-distribution.md#security-considerations) section in the PRD.

## Contributing

Contributions are welcome! Please follow these guidelines:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Commit your changes (`git commit -am 'Add your feature'`)
4. Push to the branch (`git push origin feature/your-feature`)
5. Submit a Pull Request

Please ensure all tests pass and code follows the project's style guidelines.

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Documentation

For comprehensive technical specifications, see the full [Product Requirements Document](PRD-dividend-distribution.md).

Key sections:
- [Smart Contract Architecture](PRD-dividend-distribution.md#smart-contract-architecture)
- [Contract Deployment Order](PRD-dividend-distribution.md#contract-deployment-order)
- [Frontend Integration Requirements](PRD-dividend-distribution.md#frontend-integration-requirements)
- [Security Considerations](PRD-dividend-distribution.md#security-considerations)
- [Data Models and Business Logic](PRD-dividend-distribution.md#data-models-and-business-logic)
- [Testing and Validation Strategy](PRD-dividend-distribution.md#testing-and-validation-strategy)

## Support

For issues, questions, or suggestions, please open an issue on GitHub or contact the development team.

---

**Project Status**: Ready for Development
**Last Updated**: October 23, 2025
**Version**: 1.0.0

