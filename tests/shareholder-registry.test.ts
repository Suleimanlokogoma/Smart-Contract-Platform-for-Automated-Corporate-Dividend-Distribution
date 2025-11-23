import { describe, expect, it, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const wallet3 = accounts.get("wallet_3")!;
const wallet4 = accounts.get("wallet_4")!;

// Role constants
const ROLE_DISTRIBUTOR = Cl.uint(1);

// Error constants matching the contract
const ERR_UNAUTHORIZED = Cl.uint(200);
const ERR_SHAREHOLDER_NOT_FOUND = Cl.uint(201);
const ERR_SHAREHOLDER_ALREADY_EXISTS = Cl.uint(202);
const ERR_INVALID_SHARES = Cl.uint(203);
const ERR_SHAREHOLDER_INACTIVE = Cl.uint(204);

describe("shareholder-registry contract", () => {

  // Helper function to grant DISTRIBUTOR role
  const grantDistributorRole = (address: string) => {
    simnet.callPublicFn(
      "access-control",
      "grant-role",
      [Cl.principal(address), ROLE_DISTRIBUTOR],
      deployer
    );
  };

  describe("initialization", () => {
    it("should start with zero total shares", () => {
      const { result } = simnet.callReadOnlyFn(
        "shareholder-registry",
        "get-total-shares",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.uint(0));
    });

    it("should start with zero shareholder count", () => {
      const { result } = simnet.callReadOnlyFn(
        "shareholder-registry",
        "get-shareholder-count",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.uint(0));
    });
  });

  describe("register-shareholder function", () => {
    it("should allow distributor to register new shareholder", () => {
      // Grant DISTRIBUTOR role to wallet1
      grantDistributorRole(wallet1);

      // Register shareholder
      const { result } = simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("should reject registration from non-distributor", () => {
      const { result } = simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );
      expect(result).toBeErr(ERR_UNAUTHORIZED);
    });

    it("should reject registration with zero shares", () => {
      grantDistributorRole(wallet1);

      const { result } = simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(0)],
        wallet1
      );
      expect(result).toBeErr(ERR_INVALID_SHARES);
    });

    it("should reject duplicate shareholder registration", () => {
      grantDistributorRole(wallet1);

      // First registration succeeds
      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      // Second registration should fail
      const { result } = simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(500)],
        wallet1
      );
      expect(result).toBeErr(ERR_SHAREHOLDER_ALREADY_EXISTS);
    });

    it("should update total shares after registration", () => {
      grantDistributorRole(wallet1);

      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "shareholder-registry",
        "get-total-shares",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.uint(1000));
    });

    it("should update shareholder count after registration", () => {
      grantDistributorRole(wallet1);

      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "shareholder-registry",
        "get-shareholder-count",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.uint(1));
    });

    it("should emit shareholder-registered event", () => {
      grantDistributorRole(wallet1);

      const { events } = simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      expect(events).toHaveLength(1);
      expect(events[0].event).toBe("print_event");
    });
  });

  describe("update-shares function", () => {
    it("should allow distributor to update shares", () => {
      grantDistributorRole(wallet1);

      // Register shareholder first
      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      // Update shares
      const { result } = simnet.callPublicFn(
        "shareholder-registry",
        "update-shares",
        [Cl.principal(wallet2), Cl.uint(2000)],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("should reject update from non-distributor", () => {
      grantDistributorRole(wallet1);

      // Register shareholder
      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      // Try to update from non-distributor
      const { result } = simnet.callPublicFn(
        "shareholder-registry",
        "update-shares",
        [Cl.principal(wallet2), Cl.uint(2000)],
        wallet3
      );
      expect(result).toBeErr(ERR_UNAUTHORIZED);
    });

    it("should reject update for non-existent shareholder", () => {
      grantDistributorRole(wallet1);

      const { result } = simnet.callPublicFn(
        "shareholder-registry",
        "update-shares",
        [Cl.principal(wallet2), Cl.uint(2000)],
        wallet1
      );
      expect(result).toBeErr(ERR_SHAREHOLDER_NOT_FOUND);
    });

    it("should reject update with zero shares", () => {
      grantDistributorRole(wallet1);

      // Register shareholder
      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      // Try to update to zero shares
      const { result } = simnet.callPublicFn(
        "shareholder-registry",
        "update-shares",
        [Cl.principal(wallet2), Cl.uint(0)],
        wallet1
      );
      expect(result).toBeErr(ERR_INVALID_SHARES);
    });

    it("should update total shares correctly", () => {
      grantDistributorRole(wallet1);

      // Register shareholder with 1000 shares
      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      // Update to 2000 shares
      simnet.callPublicFn(
        "shareholder-registry",
        "update-shares",
        [Cl.principal(wallet2), Cl.uint(2000)],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "shareholder-registry",
        "get-total-shares",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.uint(2000));
    });

    it("should emit shares-updated event", () => {
      grantDistributorRole(wallet1);

      // Register shareholder
      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      // Update shares
      const { events } = simnet.callPublicFn(
        "shareholder-registry",
        "update-shares",
        [Cl.principal(wallet2), Cl.uint(2000)],
        wallet1
      );

      expect(events).toHaveLength(1);
      expect(events[0].event).toBe("print_event");
    });

    it("should reject update for inactive shareholder", () => {
      grantDistributorRole(wallet1);

      // Register and then deactivate shareholder
      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      simnet.callPublicFn(
        "shareholder-registry",
        "deactivate-shareholder",
        [Cl.principal(wallet2)],
        wallet1
      );

      // Try to update inactive shareholder
      const { result } = simnet.callPublicFn(
        "shareholder-registry",
        "update-shares",
        [Cl.principal(wallet2), Cl.uint(2000)],
        wallet1
      );
      expect(result).toBeErr(ERR_SHAREHOLDER_INACTIVE);
    });
  });

  describe("deactivate-shareholder function", () => {
    it("should allow distributor to deactivate shareholder", () => {
      grantDistributorRole(wallet1);

      // Register shareholder
      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      // Deactivate shareholder
      const { result } = simnet.callPublicFn(
        "shareholder-registry",
        "deactivate-shareholder",
        [Cl.principal(wallet2)],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("should reject deactivation from non-distributor", () => {
      grantDistributorRole(wallet1);

      // Register shareholder
      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      // Try to deactivate from non-distributor
      const { result } = simnet.callPublicFn(
        "shareholder-registry",
        "deactivate-shareholder",
        [Cl.principal(wallet2)],
        wallet3
      );
      expect(result).toBeErr(ERR_UNAUTHORIZED);
    });

    it("should reject deactivation of non-existent shareholder", () => {
      grantDistributorRole(wallet1);

      const { result } = simnet.callPublicFn(
        "shareholder-registry",
        "deactivate-shareholder",
        [Cl.principal(wallet2)],
        wallet1
      );
      expect(result).toBeErr(ERR_SHAREHOLDER_NOT_FOUND);
    });

    it("should reject deactivation of already inactive shareholder", () => {
      grantDistributorRole(wallet1);

      // Register and deactivate shareholder
      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      simnet.callPublicFn(
        "shareholder-registry",
        "deactivate-shareholder",
        [Cl.principal(wallet2)],
        wallet1
      );

      // Try to deactivate again
      const { result } = simnet.callPublicFn(
        "shareholder-registry",
        "deactivate-shareholder",
        [Cl.principal(wallet2)],
        wallet1
      );
      expect(result).toBeErr(ERR_SHAREHOLDER_INACTIVE);
    });

    it("should subtract shares from total when deactivating", () => {
      grantDistributorRole(wallet1);

      // Register shareholder with 1000 shares
      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      // Deactivate shareholder
      simnet.callPublicFn(
        "shareholder-registry",
        "deactivate-shareholder",
        [Cl.principal(wallet2)],
        wallet1
      );

      // Total shares should be 0
      const { result } = simnet.callReadOnlyFn(
        "shareholder-registry",
        "get-total-shares",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.uint(0));
    });

    it("should emit shareholder-deactivated event", () => {
      grantDistributorRole(wallet1);

      // Register shareholder
      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      // Deactivate shareholder
      const { events } = simnet.callPublicFn(
        "shareholder-registry",
        "deactivate-shareholder",
        [Cl.principal(wallet2)],
        wallet1
      );

      expect(events).toHaveLength(1);
      expect(events[0].event).toBe("print_event");
    });
  });

  describe("read-only functions", () => {
    it("get-shareholder-info should return complete shareholder data", () => {
      grantDistributorRole(wallet1);

      // Register shareholder
      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "shareholder-registry",
        "get-shareholder-info",
        [Cl.principal(wallet2)],
        deployer
      );

      expect(result).toBeOk(
        Cl.some(
          Cl.tuple({
            "share-count": Cl.uint(1000),
            "registration-date": Cl.uint(simnet.blockHeight),
            "last-updated": Cl.uint(simnet.blockHeight),
            "is-active": Cl.bool(true)
          })
        )
      );
    });

    it("get-shareholder-info should return none for non-existent shareholder", () => {
      const { result } = simnet.callReadOnlyFn(
        "shareholder-registry",
        "get-shareholder-info",
        [Cl.principal(wallet2)],
        deployer
      );
      expect(result).toBeOk(Cl.none());
    });

    it("is-shareholder-active should return true for active shareholder", () => {
      grantDistributorRole(wallet1);

      // Register shareholder
      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "shareholder-registry",
        "is-shareholder-active",
        [Cl.principal(wallet2)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("is-shareholder-active should return false for inactive shareholder", () => {
      grantDistributorRole(wallet1);

      // Register and deactivate shareholder
      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      simnet.callPublicFn(
        "shareholder-registry",
        "deactivate-shareholder",
        [Cl.principal(wallet2)],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "shareholder-registry",
        "is-shareholder-active",
        [Cl.principal(wallet2)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(false));
    });

    it("is-shareholder-active should return false for non-existent shareholder", () => {
      const { result } = simnet.callReadOnlyFn(
        "shareholder-registry",
        "is-shareholder-active",
        [Cl.principal(wallet2)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(false));
    });

    it("get-share-count should return share count for existing shareholder", () => {
      grantDistributorRole(wallet1);

      // Register shareholder
      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "shareholder-registry",
        "get-share-count",
        [Cl.principal(wallet2)],
        deployer
      );
      expect(result).toBeOk(Cl.some(Cl.uint(1000)));
    });

    it("get-share-count should return none for non-existent shareholder", () => {
      const { result } = simnet.callReadOnlyFn(
        "shareholder-registry",
        "get-share-count",
        [Cl.principal(wallet2)],
        deployer
      );
      expect(result).toBeOk(Cl.none());
    });
  });

  describe("integration scenarios", () => {
    it("should handle multiple shareholders correctly", () => {
      grantDistributorRole(wallet1);

      // Register multiple shareholders
      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet3), Cl.uint(2000)],
        wallet1
      );

      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet4), Cl.uint(3000)],
        wallet1
      );

      // Verify total shares
      const totalShares = simnet.callReadOnlyFn(
        "shareholder-registry",
        "get-total-shares",
        [],
        deployer
      );
      expect(totalShares.result).toBeOk(Cl.uint(6000));

      // Verify shareholder count
      const count = simnet.callReadOnlyFn(
        "shareholder-registry",
        "get-shareholder-count",
        [],
        deployer
      );
      expect(count.result).toBeOk(Cl.uint(3));
    });

    it("should correctly update total shares with mixed operations", () => {
      grantDistributorRole(wallet1);

      // Register shareholders
      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet3), Cl.uint(2000)],
        wallet1
      );

      // Update shares for wallet2
      simnet.callPublicFn(
        "shareholder-registry",
        "update-shares",
        [Cl.principal(wallet2), Cl.uint(1500)],
        wallet1
      );

      // Deactivate wallet3
      simnet.callPublicFn(
        "shareholder-registry",
        "deactivate-shareholder",
        [Cl.principal(wallet3)],
        wallet1
      );

      // Total should be 1500 (wallet2 only, wallet3 deactivated)
      const { result } = simnet.callReadOnlyFn(
        "shareholder-registry",
        "get-total-shares",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.uint(1500));
    });

    it("should maintain shareholder count even after deactivation", () => {
      grantDistributorRole(wallet1);

      // Register shareholders
      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet2), Cl.uint(1000)],
        wallet1
      );

      simnet.callPublicFn(
        "shareholder-registry",
        "register-shareholder",
        [Cl.principal(wallet3), Cl.uint(2000)],
        wallet1
      );

      // Deactivate one shareholder
      simnet.callPublicFn(
        "shareholder-registry",
        "deactivate-shareholder",
        [Cl.principal(wallet3)],
        wallet1
      );

      // Count should still be 2
      const { result } = simnet.callReadOnlyFn(
        "shareholder-registry",
        "get-shareholder-count",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.uint(2));
    });
  });
});