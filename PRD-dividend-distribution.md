# Product Requirements Document: Smart Contract Platform for Automated Corporate Dividend Distribution

## Table of Contents

1. [Project Overview](#project-overview)
2. [Smart Contract Architecture](#smart-contract-architecture)
3. [Contract Deployment Order](#contract-deployment-order)
4. [Frontend Integration Requirements](#frontend-integration-requirements)
5. [Security Considerations](#security-considerations)
6. [Data Models and Business Logic](#data-models-and-business-logic)
7. [Testing and Validation Strategy](#testing-and-validation-strategy)
8. [Glossary](#glossary)

---

## Project Overview

### Purpose

The Smart Contract Platform for Automated Corporate Dividend Distribution is a blockchain-based system built on the Stacks Layer 1 Bitcoin blockchain that automates the calculation, management, and distribution of corporate dividends to shareholders. This platform eliminates manual processes, reduces operational overhead, ensures transparent audit trails, and provides real-time dividend tracking for all stakeholders.

### Target Users

- **Corporate Treasurers**: Manage dividend policies, initiate distributions, and oversee the process
- **Shareholders**: View dividend history, track payments, and verify ownership records
- **Compliance Officers**: Monitor regulatory compliance and audit trails
- **Auditors**: Verify distribution accuracy and access historical records
- **System Administrators**: Manage access control and system configuration

### Key Features and Capabilities

1. **Automated Dividend Calculation**: Calculate dividends based on shareholder ownership percentages and dividend rates
2. **Transparent Distribution Records**: Immutable, on-chain records of all dividend distributions
3. **Shareholder Management**: Register, update, and manage shareholder information
4. **Role-Based Access Control**: Granular permissions for different user types
5. **Real-Time Tracking**: Shareholders can view dividend history and payment status
6. **Regulatory Compliance**: Audit trails and compliance reporting capabilities
7. **Multi-Token Support**: Support for STX or custom dividend tokens
8. **Post-Condition Protection**: User-level transaction validation for security

### Technical Stack

- **Blockchain**: Stacks (Layer 1 Bitcoin)
- **Smart Contract Language**: Clarity (decidable, non-Turing complete)
- **Frontend Framework**: Next.js (React-based)
- **Frontend Integration**: Stacks.js (@stacks/connect, @stacks/transactions)
- **Wallet Integration**: Stacks Wallet for browser-based authentication
- **Data Storage**: On-chain (smart contracts) + optional off-chain indexing

### Business Value Proposition

**Problem Solved**:
- Traditional dividend distribution requires manual reconciliation, multiple intermediaries, and days to settle
- Lack of transparency creates trust issues and audit complexity
- Regulatory compliance requires extensive documentation and manual verification
- Shareholders have limited visibility into dividend calculations and payment status

**Solution Benefits**:
- **Efficiency**: Automated calculations and distributions reduce processing time from days to minutes
- **Transparency**: Immutable on-chain records provide complete audit trails
- **Cost Reduction**: Eliminates intermediaries and manual processes
- **Compliance**: Built-in audit capabilities and regulatory reporting
- **Trust**: Shareholders can independently verify calculations and payments
- **Security**: Leverages Bitcoin's security through Stacks' Proof of Transfer consensus

---

## Smart Contract Architecture

### Contract 1: access-control

**Contract Name (kebab-case)**: `access-control`

**Purpose**: 
Provides foundational role-based access control (RBAC) for the dividend distribution system. This contract manages user roles and permissions, ensuring only authorized principals can execute sensitive operations. It implements a trait-based pattern for composition, allowing other contracts to check permissions without direct inheritance.

**Data Structures**:

```clarity
;; Role definitions
(define-constant ROLE_OWNER u0)
(define-constant ROLE_DISTRIBUTOR u1)
(define-constant ROLE_AUDITOR u2)

;; Data map: principal -> role
(define-map user-roles
  { user: principal }
  { role: uint, granted-at: uint }
)

;; Data map: role -> permissions (bitmap)
(define-map role-permissions
  { role: uint }
  { permissions: uint }
)

;; Contract owner (immutable after deployment)
(define-data-var contract-owner principal tx-sender)
```

**Key Functions**:

| Function | Signature | Return Type | Access | Purpose |
|----------|-----------|-------------|--------|---------|
| `grant-role` | `(grant-role (user principal) (role uint))` | `(response bool uint)` | Owner only | Assign a role to a user |
| `revoke-role` | `(revoke-role (user principal))` | `(response bool uint)` | Owner only | Remove user's role |
| `has-role` | `(has-role (user principal) (role uint))` | `(response bool uint)` | Public read-only | Check if user has specific role |
| `check-permission` | `(check-permission (user principal) (permission uint))` | `(response bool uint)` | Public read-only | Verify user has permission |
| `get-user-role` | `(get-user-role (user principal))` | `(response (optional uint) uint)` | Public read-only | Retrieve user's current role |

**Access Control**:
- **Roles**: 
  - `ROLE_OWNER` (0): Full system control, can grant/revoke roles
  - `ROLE_DISTRIBUTOR` (1): Can initiate dividend distributions
  - `ROLE_AUDITOR` (2): Read-only access to audit trails
- **Authorization**: Only contract owner can modify roles
- **Validation**: All role assignments include timestamp for audit purposes

**Events/Logging**:
- `role-granted`: Emitted when role is assigned (user, role, timestamp)
- `role-revoked`: Emitted when role is removed (user, timestamp)

**Justification**: 
This contract is essential as the foundation for all access control. By centralizing permission management, we ensure consistent security policies across all contracts and simplify auditing. The trait-based design allows other contracts to depend on this contract's interface without tight coupling.

**Dependencies**: None (foundational contract)

---

### Contract 2: shareholder-registry

**Contract Name (kebab-case)**: `shareholder-registry`

**Purpose**:
Maintains the authoritative registry of shareholders, their ownership stakes, and registration metadata. This contract is the single source of truth for shareholder information and provides read-only access to shareholder data for dividend calculations.

**Data Structures**:

```clarity
;; Shareholder profile
(define-map shareholders
  { address: principal }
  {
    share-count: uint,
    registration-date: uint,
    last-updated: uint,
    is-active: bool
  }
)

;; Total shares tracking
(define-data-var total-shares uint u0)

;; Shareholder count
(define-data-var shareholder-count uint u0)
```

**Key Functions**:

| Function | Signature | Return Type | Access | Purpose |
|----------|-----------|-------------|--------|---------|
| `register-shareholder` | `(register-shareholder (address principal) (shares uint))` | `(response bool uint)` | Distributor role | Add new shareholder |
| `update-shares` | `(update-shares (address principal) (new-shares uint))` | `(response bool uint)` | Distributor role | Modify share count |
| `deactivate-shareholder` | `(deactivate-shareholder (address principal))` | `(response bool uint)` | Distributor role | Mark shareholder inactive |
| `get-shareholder-info` | `(get-shareholder-info (address principal))` | `(response (optional {...}) uint)` | Public read-only | Retrieve shareholder data |
| `get-total-shares` | `(get-total-shares)` | `(response uint uint)` | Public read-only | Get total shares issued |
| `get-shareholder-count` | `(get-shareholder-count)` | `(response uint uint)` | Public read-only | Get number of shareholders |

**Access Control**:
- Only `ROLE_DISTRIBUTOR` can register/update shareholders
- All read operations are public
- Auditors can access full shareholder list

**Events/Logging**:
- `shareholder-registered`: New shareholder added
- `shares-updated`: Share count modified
- `shareholder-deactivated`: Shareholder marked inactive

**Justification**:
This contract is critical for maintaining accurate shareholder records. Separating shareholder management from dividend calculation allows for independent verification and simplifies updates to shareholder information without affecting distribution logic.

**Dependencies**: `access-control` (for role verification)

---

### Contract 3: dividend-calculator

**Contract Name (kebab-case)**: `dividend-calculator`

**Purpose**:
Performs dividend calculations based on shareholder ownership and dividend rates. This contract implements the business logic for determining how much each shareholder should receive, ensuring mathematical accuracy and preventing calculation errors.

**Data Structures**:

```clarity
;; Dividend rate (in basis points, e.g., 500 = 5%)
(define-data-var dividend-rate uint u0)

;; Calculation history
(define-map calculation-history
  { calculation-id: uint }
  {
    total-dividend-pool: uint,
    total-shares: uint,
    per-share-amount: uint,
    calculated-at: uint
  }
)

(define-data-var calculation-counter uint u0)
```

**Key Functions**:

| Function | Signature | Return Type | Access | Purpose |
|----------|-----------|-------------|--------|---------|
| `set-dividend-rate` | `(set-dividend-rate (rate uint))` | `(response bool uint)` | Owner role | Set dividend percentage |
| `calculate-dividend` | `(calculate-dividend (shareholder-shares uint) (total-shares uint))` | `(response uint uint)` | Public read-only | Calculate individual dividend |
| `calculate-batch` | `(calculate-batch (total-pool uint) (total-shares uint))` | `(response uint uint)` | Public read-only | Calculate per-share amount |
| `get-dividend-rate` | `(get-dividend-rate)` | `(response uint uint)` | Public read-only | Retrieve current rate |
| `get-calculation-history` | `(get-calculation-history (id uint))` | `(response (optional {...}) uint)` | Auditor role | Access calculation records |

**Access Control**:
- Only `ROLE_OWNER` can set dividend rates
- Calculations are public (read-only)
- Auditors can access calculation history

**Events/Logging**:
- `dividend-rate-updated`: Rate changed
- `calculation-performed`: Batch calculation completed

**Justification**:
Isolating calculation logic ensures accuracy and allows independent verification. This contract can be audited separately and updated without affecting distribution execution.

**Dependencies**: `access-control`, `shareholder-registry`

---

### Contract 4: dividend-distributor

**Contract Name (kebab-case)**: `dividend-distributor`

**Purpose**:
Orchestrates the dividend distribution process, coordinating calculations, managing payment execution, and maintaining distribution records. This is the primary contract that shareholders and treasurers interact with.

**Data Structures**:

```clarity
;; Distribution record
(define-map distributions
  { distribution-id: uint }
  {
    initiated-by: principal,
    initiated-at: uint,
    total-amount: uint,
    status: (string-ascii 20),
    completed-at: (optional uint)
  }
)

;; Payment records per shareholder
(define-map payments
  { distribution-id: uint, shareholder: principal }
  {
    amount: uint,
    status: (string-ascii 20),
    paid-at: (optional uint)
  }
)

(define-data-var distribution-counter uint u0)
```

**Key Functions**:

| Function | Signature | Return Type | Access | Purpose |
|----------|-----------|-------------|--------|---------|
| `initiate-distribution` | `(initiate-distribution (total-amount uint))` | `(response uint uint)` | Distributor role | Start new distribution |
| `process-payment` | `(process-payment (dist-id uint) (shareholder principal) (amount uint))` | `(response bool uint)` | Distributor role | Execute individual payment |
| `record-distribution` | `(record-distribution (dist-id uint))` | `(response bool uint)` | Distributor role | Mark distribution complete |
| `get-distribution-info` | `(get-distribution-info (dist-id uint))` | `(response (optional {...}) uint)` | Public read-only | Retrieve distribution details |
| `get-payment-status` | `(get-payment-status (dist-id uint) (shareholder principal))` | `(response (optional {...}) uint)` | Public read-only | Check payment status |
| `get-distribution-history` | `(get-distribution-history (shareholder principal))` | `(response (list 100 uint) uint)` | Public read-only | Get shareholder's distribution history |

**Access Control**:
- Only `ROLE_DISTRIBUTOR` can initiate and process distributions
- All read operations are public
- Auditors have full access to distribution records

**Events/Logging**:
- `distribution-initiated`: New distribution started
- `payment-processed`: Individual payment executed
- `distribution-completed`: Distribution finalized

**Justification**:
This contract serves as the orchestrator, coordinating all dividend distribution activities. Separating it from calculation logic allows for flexible distribution strategies and easier maintenance.

**Dependencies**: `access-control`, `shareholder-registry`, `dividend-calculator`

---

### Contract 5: dividend-token (Optional)

**Contract Name (kebab-case)**: `dividend-token`

**Purpose**:
Implements a Semi-Fungible Token (SFT) for dividend payments, allowing dividends to be paid in a custom token rather than STX. This provides flexibility for corporations that want to issue dividend tokens.

**Data Structures**:

```clarity
;; Uses Clarity's built-in SFT support
(define-fungible-token dividend-token)

;; Token metadata
(define-data-var token-name (string-ascii 32) "Dividend Token")
(define-data-var token-symbol (string-ascii 8) "DIV")
(define-data-var token-decimals uint u8)
```

**Key Functions**:

| Function | Signature | Return Type | Access | Purpose |
|----------|-----------|-------------|--------|---------|
| `mint-token` | `(mint-token (amount uint) (recipient principal))` | `(response bool uint)` | Owner role | Create new tokens |
| `transfer-token` | `(transfer-token (amount uint) (sender principal) (recipient principal))` | `(response bool uint)` | Public | Transfer tokens |
| `burn-token` | `(burn-token (amount uint) (owner principal))` | `(response bool uint)` | Owner role | Destroy tokens |
| `get-balance` | `(get-balance (owner principal))` | `(response uint uint)` | Public read-only | Check token balance |
| `get-total-supply` | `(get-total-supply)` | `(response uint uint)` | Public read-only | Get total tokens issued |

**Access Control**:
- Only `ROLE_OWNER` can mint/burn tokens
- Token transfers are public
- Balances are publicly queryable

**Events/Logging**:
- `token-minted`: Tokens created
- `token-transferred`: Tokens moved
- `token-burned`: Tokens destroyed

**Justification**:
Optional contract providing flexibility for dividend payment mechanisms. Corporations can choose to use STX or a custom dividend token based on their requirements.

**Dependencies**: `access-control`

---

## Contract Deployment Order

### Deployment Sequence

1. **access-control** (Foundation)
2. **shareholder-registry** (Depends on: access-control)
3. **dividend-calculator** (Depends on: access-control, shareholder-registry)
4. **dividend-token** (Depends on: access-control) - *Optional*
5. **dividend-distributor** (Depends on: all above)

### Deployment Justification

**Phase 1: Foundation (access-control)**
- Must be deployed first as all other contracts depend on it
- Establishes role-based access control framework
- No initialization parameters required
- Post-deployment: Owner must grant DISTRIBUTOR and AUDITOR roles

**Phase 2: Data Layer (shareholder-registry)**
- Deployed after access-control is verified
- Requires access-control contract address for role checking
- Initialization: None required, starts with empty shareholder list
- Post-deployment: Owner can begin registering shareholders

**Phase 3: Calculation Layer (dividend-calculator)**
- Deployed after shareholder-registry is operational
- Requires both access-control and shareholder-registry addresses
- Initialization: Set initial dividend rate (e.g., 500 basis points = 5%)
- Post-deployment: Verify calculation accuracy with test data

**Phase 4: Token Layer (dividend-token) - Optional**
- Can be deployed in parallel with dividend-calculator
- Requires access-control address
- Initialization: Set token name, symbol, decimals
- Post-deployment: Mint initial token supply if needed

**Phase 5: Orchestration Layer (dividend-distributor)**
- Deployed last after all dependencies are verified
- Requires addresses of all previous contracts
- Initialization: None required
- Post-deployment: System is ready for dividend distributions

### Initialization Parameters

| Contract | Parameter | Value | Purpose |
|----------|-----------|-------|---------|
| access-control | contract-owner | Deployer address | Initial owner for role management |
| dividend-calculator | dividend-rate | 500 (5%) | Initial dividend percentage |
| dividend-token | token-name | "Dividend Token" | Token display name |
| dividend-token | token-symbol | "DIV" | Token ticker symbol |
| dividend-token | token-decimals | 8 | Token precision |

### Post-Deployment Configuration

1. **Access Control Setup**:
   - Grant ROLE_DISTRIBUTOR to treasury team addresses
   - Grant ROLE_AUDITOR to compliance team addresses
   - Verify role assignments

2. **Shareholder Registry Setup**:
   - Import initial shareholder list
   - Verify total shares calculation
   - Validate shareholder data

3. **Dividend Calculator Setup**:
   - Test calculation with sample data
   - Verify per-share amount calculations
   - Document dividend rate policy

4. **Token Setup** (if using dividend-token):
   - Mint initial token supply
   - Distribute tokens to distributor contract
   - Verify token transfers

5. **System Integration**:
   - Connect frontend to all contract addresses
   - Test end-to-end distribution workflow
   - Perform security audit

---

## Frontend Integration Requirements

### Technology Stack

- **Framework**: Next.js 14+ with React
- **Wallet Integration**: @stacks/connect
- **Transaction Building**: @stacks/transactions
- **Contract Interaction**: @stacks/network
- **State Management**: Zustand or React Context
- **UI Components**: Tailwind CSS + Headless UI

### Key User Workflows

#### Workflow 1: Shareholder Views Dividend History

**User**: Shareholder
**Goal**: Check past dividend payments and current balance

**Steps**:
1. User connects wallet via Stacks Wallet
2. Frontend retrieves user's principal address
3. Call `dividend-distributor.get-distribution-history(user-principal)` (read-only)
4. Display list of distributions with amounts and dates
5. For each distribution, call `dividend-distributor.get-payment-status(dist-id, user-principal)` (read-only)
6. Show payment status (pending, completed, failed)

**Contract Calls**:
```javascript
// Using Stacks.js
const distributionHistory = await callReadOnlyFunction({
  contractAddress: DISTRIBUTOR_ADDRESS,
  contractName: 'dividend-distributor',
  functionName: 'get-distribution-history',
  functionArgs: [principalCV(userAddress)],
  network: stacksNetwork,
});

const paymentStatus = await callReadOnlyFunction({
  contractAddress: DISTRIBUTOR_ADDRESS,
  contractName: 'dividend-distributor',
  functionName: 'get-payment-status',
  functionArgs: [uintCV(distributionId), principalCV(userAddress)],
  network: stacksNetwork,
});
```

#### Workflow 2: Treasurer Initiates Dividend Distribution

**User**: Corporate Treasurer (ROLE_DISTRIBUTOR)
**Goal**: Start a new dividend distribution cycle

**Steps**:
1. Treasurer logs in and navigates to "Initiate Distribution"
2. Enters total dividend amount to distribute
3. Frontend calls `dividend-distributor.initiate-distribution(total-amount)` (public function)
4. Transaction is signed by treasurer's wallet
5. Upon confirmation, distribution ID is returned
6. Frontend displays confirmation with distribution ID
7. Treasurer can now process individual payments

**Contract Calls**:
```javascript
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

const txId = await broadcastTransaction(tx, stacksNetwork);
```

#### Workflow 3: Treasurer Processes Individual Payments

**User**: Corporate Treasurer (ROLE_DISTRIBUTOR)
**Goal**: Execute dividend payments to shareholders

**Steps**:
1. Treasurer selects distribution from list
2. Frontend retrieves shareholder list via `shareholder-registry.get-shareholder-info(address)` (read-only)
3. For each shareholder, calculate dividend using `dividend-calculator.calculate-dividend(shares, total-shares)` (read-only)
4. Treasurer reviews calculated amounts
5. Treasurer clicks "Process Payments"
6. Frontend batches calls to `dividend-distributor.process-payment(dist-id, shareholder, amount)` (public function)
7. Each payment is signed and broadcast
8. Frontend tracks payment status

**Contract Calls**:
```javascript
// Get shareholder info
const shareholderInfo = await callReadOnlyFunction({
  contractAddress: REGISTRY_ADDRESS,
  contractName: 'shareholder-registry',
  functionName: 'get-shareholder-info',
  functionArgs: [principalCV(shareholderAddress)],
  network: stacksNetwork,
});

// Calculate dividend
const dividendAmount = await callReadOnlyFunction({
  contractAddress: CALCULATOR_ADDRESS,
  contractName: 'dividend-calculator',
  functionName: 'calculate-dividend',
  functionArgs: [uintCV(shares), uintCV(totalShares)],
  network: stacksNetwork,
});

// Process payment
const paymentTx = await makeContractCall({
  contractAddress: DISTRIBUTOR_ADDRESS,
  contractName: 'dividend-distributor',
  functionName: 'process-payment',
  functionArgs: [
    uintCV(distributionId),
    principalCV(shareholderAddress),
    uintCV(dividendAmount),
  ],
  senderKey: treasurerPrivateKey,
  network: stacksNetwork,
  postConditions: [
    makeStandardSTXPostCondition(
      treasurerAddress,
      FungibleConditionCode.LessEqual,
      dividendAmount
    ),
  ],
});
```

#### Workflow 4: Auditor Reviews Distribution Records

**User**: Compliance Officer (ROLE_AUDITOR)
**Goal**: Verify dividend distribution accuracy and compliance

**Steps**:
1. Auditor logs in to audit dashboard
2. Frontend retrieves all distributions via `dividend-distributor.get-distribution-info(dist-id)` (read-only)
3. For each distribution, retrieve calculation history via `dividend-calculator.get-calculation-history(id)` (read-only)
4. Auditor can export reports with full audit trail
5. Auditor can verify individual payments via `dividend-distributor.get-payment-status(dist-id, shareholder)` (read-only)

**Contract Calls**:
```javascript
// Get distribution info
const distributionInfo = await callReadOnlyFunction({
  contractAddress: DISTRIBUTOR_ADDRESS,
  contractName: 'dividend-distributor',
  functionName: 'get-distribution-info',
  functionArgs: [uintCV(distributionId)],
  network: stacksNetwork,
});

// Get calculation history
const calculationHistory = await callReadOnlyFunction({
  contractAddress: CALCULATOR_ADDRESS,
  contractName: 'dividend-calculator',
  functionName: 'get-calculation-history',
  functionArgs: [uintCV(calculationId)],
  network: stacksNetwork,
});
```

### Required Frontend Components

| Component | Purpose | Contract Dependencies |
|-----------|---------|----------------------|
| `WalletConnect` | User authentication | access-control |
| `ShareholderDashboard` | View dividend history | dividend-distributor |
| `DistributionInitiator` | Start new distribution | dividend-distributor |
| `PaymentProcessor` | Execute individual payments | dividend-distributor, dividend-calculator |
| `AuditDashboard` | Review distribution records | all contracts |
| `ShareholderRegistry` | Manage shareholder list | shareholder-registry |
| `DividendCalculator` | View/verify calculations | dividend-calculator |
| `TransactionMonitor` | Track pending transactions | all contracts |

### Authentication and Wallet Integration

- **Wallet**: Stacks Wallet for browser
- **Connection Flow**: 
  1. User clicks "Connect Wallet"
  2. @stacks/connect opens wallet popup
  3. User approves connection
  4. Frontend stores user's principal address
  5. Frontend checks user's role via `access-control.has-role(principal, role)` (read-only)
  6. UI displays role-appropriate features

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
      // User connected, retrieve principal
      const userAddress = userSession.loadUserData().profile.stxAddress.mainnet;
      // Check user role
      checkUserRole(userAddress);
    },
  });
};
```

---

## Security Considerations

### Access Control Mechanisms

**Role-Based Access Control (RBAC)**:
- Three roles: OWNER, DISTRIBUTOR, AUDITOR
- Implemented in `access-control` contract
- All sensitive operations check role before execution
- Role changes are logged and auditable

**Principal-Based Authorization**:
- Each transaction is signed by the caller's private key
- Stacks blockchain verifies signature authenticity
- Only the principal who signed can execute the transaction
- No delegation of authority without explicit role grant

**Trait-Based Composition**:
- Contracts implement traits for interface consistency
- Reduces attack surface by limiting contract interactions
- Enables independent verification of contract behavior

### Financial Security Protections

**Reentrancy Prevention**:
- Clarity language prevents reentrancy at the language level
- No recursive calls possible within a single transaction
- State changes are atomic and cannot be interrupted

**Overflow/Underflow Protection**:
- Clarity automatically aborts transactions on arithmetic overflow/underflow
- All dividend calculations are protected from integer overflow
- Share counts and amounts are validated before use

**Post-Condition Validation**:
- Users can attach post-conditions to transactions
- Example: "Only execute if exactly X STX is transferred"
- Prevents unexpected state changes due to contract bugs

**Amount Validation**:
- All dividend amounts are validated before payment
- Total distribution amount must match sum of individual payments
- Prevents accidental overpayment or underpayment

### Data Integrity and Validation

**Immutable Audit Trail**:
- All distributions and payments are recorded on-chain
- Records cannot be modified or deleted
- Complete history available for audit

**Shareholder Verification**:
- Shareholder data is validated at registration
- Share counts are verified against total shares
- Inactive shareholders cannot receive dividends

**Calculation Verification**:
- Dividend calculations are deterministic and reproducible
- Calculation history is stored for verification
- Auditors can independently verify all calculations

### Potential Vulnerabilities and Mitigations

| Vulnerability | Risk | Mitigation |
|---------------|------|-----------|
| Unauthorized role assignment | Attacker gains distributor privileges | Only owner can grant roles; role changes are logged |
| Incorrect dividend calculation | Shareholders receive wrong amounts | Calculations are read-only; auditors can verify |
| Double payment | Shareholder paid twice for same distribution | Payment status tracked; duplicate payments rejected |
| Shareholder data tampering | Incorrect ownership records | Data stored on-chain; immutable |
| Transaction front-running | Attacker sees pending distribution and acts first | Stacks uses Proof of Transfer; no mempool visibility |
| Insufficient funds | Distribution fails mid-process | Post-conditions ensure funds available before execution |

### Audit Trail and Transparency Requirements

**Event Logging**:
- All role changes logged with timestamp
- All shareholder registrations/updates logged
- All distributions initiated and completed logged
- All payments processed logged

**Historical Records**:
- Calculation history stored for verification
- Distribution records immutable and permanent
- Payment records include timestamp and status
- Audit reports can be generated from on-chain data

**Regulatory Compliance**:
- Supports SOX compliance requirements
- Enables SEC reporting for public companies
- Provides audit trail for tax purposes
- Supports dividend withholding verification

---

## Data Models and Business Logic

### Shareholder Data Structure

```clarity
{
  address: principal,           ;; Shareholder's Stacks address
  share-count: uint,            ;; Number of shares owned
  registration-date: uint,      ;; Block height when registered
  last-updated: uint,           ;; Block height of last update
  is-active: bool               ;; Whether shareholder can receive dividends
}
```

**Constraints**:
- `share-count` must be > 0 for active shareholders
- `registration-date` cannot be in the future
- `last-updated` must be >= `registration-date`
- Only one record per principal address

### Dividend Calculation Methodology

**Formula**:
```
Individual Dividend = (Shareholder Shares / Total Shares) × Total Dividend Pool
```

**Example**:
- Total Dividend Pool: 1,000,000 STX
- Total Shares: 1,000,000
- Shareholder A Shares: 100,000
- Shareholder A Dividend: (100,000 / 1,000,000) × 1,000,000 = 100,000 STX

**Precision Handling**:
- All calculations use uint (no decimals)
- Rounding: Use floor division (truncate remainder)
- Remainder handling: Distribute remainder to largest shareholders first

### Distribution Rules and Conditions

**Distribution Eligibility**:
- Shareholder must be registered in shareholder-registry
- Shareholder must be marked as active (is-active = true)
- Shareholder must have share-count > 0
- Distribution must be initiated by ROLE_DISTRIBUTOR

**Distribution Execution**:
- Treasurer initiates distribution with total amount
- System calculates per-share amount
- Individual payments are processed sequentially
- Each payment is recorded with timestamp and status
- Distribution is marked complete when all payments processed

**Payment Status Tracking**:
- `pending`: Payment initiated but not yet executed
- `completed`: Payment successfully transferred
- `failed`: Payment failed (insufficient funds, etc.)
- `cancelled`: Payment cancelled by administrator

### Token/Asset Handling Approach

**STX Payments** (Default):
- Dividends paid directly in STX
- Uses Stacks' native currency
- No additional token contract required
- Immediate settlement on Stacks blockchain

**Custom Dividend Token** (Optional):
- Corporations can issue custom dividend tokens
- Tokens minted by `dividend-token` contract
- Tokens transferred to shareholders
- Enables future dividend reinvestment or trading

**Multi-Token Support**:
- System can support both STX and custom tokens
- Dividend payment method configurable per distribution
- Auditors can track both payment types

### Historical Record Keeping Requirements

**Distribution Records**:
- Distribution ID (auto-incrementing)
- Initiator (principal address)
- Initiation timestamp
- Total amount
- Status (pending, completed, failed)
- Completion timestamp

**Payment Records**:
- Distribution ID
- Shareholder address
- Payment amount
- Payment status
- Payment timestamp

**Calculation Records**:
- Calculation ID
- Total dividend pool
- Total shares
- Per-share amount
- Calculation timestamp

**Retention Policy**:
- All records retained indefinitely on-chain
- Off-chain indexing for performance
- Archival strategy for historical data

---

## Testing and Validation Strategy

### Key Test Scenarios

#### Unit Tests

**access-control Contract**:
- [ ] Grant role to new user
- [ ] Revoke role from user
- [ ] Check role verification
- [ ] Verify only owner can grant roles
- [ ] Verify role changes are logged

**shareholder-registry Contract**:
- [ ] Register new shareholder
- [ ] Update shareholder shares
- [ ] Deactivate shareholder
- [ ] Verify total shares calculation
- [ ] Prevent duplicate registrations
- [ ] Validate share count > 0

**dividend-calculator Contract**:
- [ ] Calculate dividend for single shareholder
- [ ] Calculate per-share amount for batch
- [ ] Verify calculation accuracy
- [ ] Test with various share distributions
- [ ] Verify dividend rate updates

**dividend-distributor Contract**:
- [ ] Initiate new distribution
- [ ] Process individual payment
- [ ] Record distribution completion
- [ ] Verify payment status tracking
- [ ] Prevent duplicate payments

**dividend-token Contract** (if used):
- [ ] Mint tokens
- [ ] Transfer tokens
- [ ] Burn tokens
- [ ] Verify balance tracking
- [ ] Prevent unauthorized minting

#### Integration Tests

- [ ] End-to-end distribution workflow
- [ ] Multiple shareholders receiving dividends
- [ ] Shareholder registration → dividend calculation → payment
- [ ] Role-based access control across all contracts
- [ ] Audit trail completeness

#### Edge Cases

- [ ] Single shareholder (100% ownership)
- [ ] Many shareholders (1000+)
- [ ] Very large dividend amounts (overflow testing)
- [ ] Very small share counts (precision testing)
- [ ] Inactive shareholders excluded from distribution
- [ ] Shareholder with zero shares
- [ ] Distribution with zero amount
- [ ] Concurrent distribution attempts

### Security Testing

- [ ] Unauthorized role assignment attempts
- [ ] Unauthorized payment processing
- [ ] Double payment attempts
- [ ] Calculation verification
- [ ] Post-condition validation
- [ ] Transaction signature verification

### Performance Testing

- [ ] Calculation speed for 1000+ shareholders
- [ ] Payment processing throughput
- [ ] Read-only function response times
- [ ] Contract deployment gas costs
- [ ] Transaction confirmation times

### Compliance Testing

- [ ] Audit trail completeness
- [ ] Historical record accuracy
- [ ] Regulatory reporting capability
- [ ] Tax withholding calculations
- [ ] Shareholder notification requirements

---

## Glossary

**Basis Points**: Unit of measurement for interest rates and percentages. 1 basis point = 0.01% (100 basis points = 1%)

**Clarity**: Decidable smart contract language designed for Stacks blockchain. Non-Turing complete, preventing infinite loops and ensuring predictable execution.

**Dividend**: Distribution of corporate profits to shareholders, typically proportional to ownership stake

**Fungible Token**: Interchangeable token where each unit is identical and has the same value

**Principal**: Unique identifier for an account on Stacks blockchain (similar to Ethereum address)

**Post-Condition**: User-specified assertion about transaction outcome; transaction reverts if post-condition fails

**Proof of Transfer (PoX)**: Stacks consensus mechanism where miners spend BTC to mine STX blocks

**Role-Based Access Control (RBAC)**: Security model where permissions are assigned to roles, and users are assigned roles

**Semi-Fungible Token (SFT)**: Token that can be both fungible and non-fungible depending on implementation

**Shareholder**: Individual or entity that owns shares in a corporation

**Stacks**: Layer 1 blockchain that brings smart contracts to Bitcoin without modifying Bitcoin itself

**STX**: Native token of Stacks blockchain

**Trait**: Interface definition in Clarity that contracts can implement for composition

**Transaction**: Atomic operation on blockchain that changes state; either fully succeeds or fully fails

---

**Document Version**: 1.0
**Last Updated**: October 23, 2025
**Status**: Ready for Development

