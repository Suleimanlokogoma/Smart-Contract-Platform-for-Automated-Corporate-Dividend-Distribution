import { describe, expect, it, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const wallet3 = accounts.get("wallet_3")!;

// Role constants matching the contract
const ROLE_OWNER = Cl.uint(0);
const ROLE_DISTRIBUTOR = Cl.uint(1);
const ROLE_AUDITOR = Cl.uint(2);

// Error constants matching the contract
const ERR_UNAUTHORIZED = Cl.uint(100);
const ERR_INVALID_ROLE = Cl.uint(101);
const ERR_ROLE_NOT_FOUND = Cl.uint(102);
const ERR_ALREADY_HAS_ROLE = Cl.uint(103);
const ERR_CANNOT_REVOKE_OWNER = Cl.uint(104);

describe("access-control contract", () => {

  describe("initialization", () => {
    it("should set deployer as contract owner", () => {
      const { result } = simnet.callReadOnlyFn(
        "access-control",
        "get-contract-owner",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.principal(deployer));
    });

    it("should confirm deployer is owner", () => {
      const { result } = simnet.callReadOnlyFn(
        "access-control",
        "is-owner",
        [Cl.principal(deployer)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("should confirm non-deployer is not owner", () => {
      const { result } = simnet.callReadOnlyFn(
        "access-control",
        "is-owner",
        [Cl.principal(wallet1)],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(false));
    });
  });

  describe("grant-role function", () => {
    it("should allow owner to grant DISTRIBUTOR role", () => {
      const { result } = simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet1), ROLE_DISTRIBUTOR],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("should allow owner to grant AUDITOR role", () => {
      const { result } = simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet2), ROLE_AUDITOR],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("should allow owner to grant OWNER role to another user", () => {
      const { result } = simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet1), ROLE_OWNER],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("should reject grant-role from non-owner", () => {
      const { result } = simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet2), ROLE_DISTRIBUTOR],
        wallet1
      );
      expect(result).toBeErr(ERR_UNAUTHORIZED);
    });

    it("should reject invalid role", () => {
      const { result } = simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet1), Cl.uint(999)],
        deployer
      );
      expect(result).toBeErr(ERR_INVALID_ROLE);
    });

    it("should reject granting role to user who already has a role", () => {
      // First grant succeeds
      simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet1), ROLE_DISTRIBUTOR],
        deployer
      );

      // Second grant should fail
      const { result } = simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet1), ROLE_AUDITOR],
        deployer
      );
      expect(result).toBeErr(ERR_ALREADY_HAS_ROLE);
    });

    it("should emit role-granted event", () => {
      const { events } = simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet1), ROLE_DISTRIBUTOR],
        deployer
      );

      expect(events).toHaveLength(1);
      expect(events[0].event).toBe("print_event");
    });
  });

  describe("revoke-role function", () => {
    it("should allow owner to revoke DISTRIBUTOR role", () => {
      // First grant the role
      simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet1), ROLE_DISTRIBUTOR],
        deployer
      );

      // Then revoke it
      const { result } = simnet.callPublicFn(
        "access-control",
        "revoke-role",
        [Cl.principal(wallet1)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("should allow owner to revoke AUDITOR role", () => {
      // First grant the role
      simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet1), ROLE_AUDITOR],
        deployer
      );

      // Then revoke it
      const { result } = simnet.callPublicFn(
        "access-control",
        "revoke-role",
        [Cl.principal(wallet1)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("should reject revoke-role from non-owner", () => {
      // First grant a role
      simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet1), ROLE_DISTRIBUTOR],
        deployer
      );

      // Try to revoke from non-owner
      const { result } = simnet.callPublicFn(
        "access-control",
        "revoke-role",
        [Cl.principal(wallet1)],
        wallet2
      );
      expect(result).toBeErr(ERR_UNAUTHORIZED);
    });

    it("should reject revoking role from user with no role", () => {
      const { result } = simnet.callPublicFn(
        "access-control",
        "revoke-role",
        [Cl.principal(wallet1)],
        deployer
      );
      expect(result).toBeErr(ERR_ROLE_NOT_FOUND);
    });

    it("should reject revoking OWNER role", () => {
      // First grant OWNER role to wallet1
      simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet1), ROLE_OWNER],
        deployer
      );

      // Try to revoke OWNER role
      const { result } = simnet.callPublicFn(
        "access-control",
        "revoke-role",
        [Cl.principal(wallet1)],
        deployer
      );
      expect(result).toBeErr(ERR_CANNOT_REVOKE_OWNER);
    });

    it("should emit role-revoked event", () => {
      // First grant a role
      simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet1), ROLE_DISTRIBUTOR],
        deployer
      );

      // Revoke and check event
      const { events } = simnet.callPublicFn(
        "access-control",
        "revoke-role",
        [Cl.principal(wallet1)],
        deployer
      );

      expect(events).toHaveLength(1);
      expect(events[0].event).toBe("print_event");
    });
  });

  describe("has-role function", () => {
    it("should return true when user has the specified role", () => {
      // Grant DISTRIBUTOR role
      simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet1), ROLE_DISTRIBUTOR],
        deployer
      );

      // Check if user has DISTRIBUTOR role
      const { result } = simnet.callReadOnlyFn(
        "access-control",
        "has-role",
        [Cl.principal(wallet1), ROLE_DISTRIBUTOR],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("should return false when user has different role", () => {
      // Grant DISTRIBUTOR role
      simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet1), ROLE_DISTRIBUTOR],
        deployer
      );

      // Check if user has AUDITOR role (should be false)
      const { result } = simnet.callReadOnlyFn(
        "access-control",
        "has-role",
        [Cl.principal(wallet1), ROLE_AUDITOR],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(false));
    });

    it("should return false when user has no role", () => {
      const { result } = simnet.callReadOnlyFn(
        "access-control",
        "has-role",
        [Cl.principal(wallet1), ROLE_DISTRIBUTOR],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(false));
    });
  });

  describe("get-user-role function", () => {
    it("should return role when user has one", () => {
      // Grant DISTRIBUTOR role
      simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet1), ROLE_DISTRIBUTOR],
        deployer
      );

      // Get user role
      const { result } = simnet.callReadOnlyFn(
        "access-control",
        "get-user-role",
        [Cl.principal(wallet1)],
        wallet1
      );
      expect(result).toBeOk(Cl.some(ROLE_DISTRIBUTOR));
    });

    it("should return none when user has no role", () => {
      const { result } = simnet.callReadOnlyFn(
        "access-control",
        "get-user-role",
        [Cl.principal(wallet1)],
        wallet1
      );
      expect(result).toBeOk(Cl.none());
    });
  });

  describe("get-user-role-info function", () => {
    it("should return complete role info including timestamp", () => {
      // Grant DISTRIBUTOR role
      simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet1), ROLE_DISTRIBUTOR],
        deployer
      );

      // Get user role info
      const { result } = simnet.callReadOnlyFn(
        "access-control",
        "get-user-role-info",
        [Cl.principal(wallet1)],
        wallet1
      );

      expect(result).toBeOk(
        Cl.some(
          Cl.tuple({
            role: ROLE_DISTRIBUTOR,
            "granted-at": Cl.uint(simnet.blockHeight)
          })
        )
      );
    });

    it("should return none when user has no role", () => {
      const { result } = simnet.callReadOnlyFn(
        "access-control",
        "get-user-role-info",
        [Cl.principal(wallet1)],
        wallet1
      );
      expect(result).toBeOk(Cl.none());
    });
  });

  describe("integration scenarios", () => {
    it("should allow granting role after revocation", () => {
      // Grant role
      simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet1), ROLE_DISTRIBUTOR],
        deployer
      );

      // Revoke role
      simnet.callPublicFn(
        "access-control",
        "revoke-role",
        [Cl.principal(wallet1)],
        deployer
      );

      // Grant role again (should succeed)
      const { result } = simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet1), ROLE_AUDITOR],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("should handle multiple users with different roles", () => {
      // Grant different roles to different users
      simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet1), ROLE_DISTRIBUTOR],
        deployer
      );

      simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet2), ROLE_AUDITOR],
        deployer
      );

      // Verify each user has correct role
      const result1 = simnet.callReadOnlyFn(
        "access-control",
        "has-role",
        [Cl.principal(wallet1), ROLE_DISTRIBUTOR],
        wallet1
      );
      expect(result1.result).toBeOk(Cl.bool(true));

      const result2 = simnet.callReadOnlyFn(
        "access-control",
        "has-role",
        [Cl.principal(wallet2), ROLE_AUDITOR],
        wallet2
      );
      expect(result2.result).toBeOk(Cl.bool(true));
    });

    it("should verify role is removed after revocation", () => {
      // Grant role
      simnet.callPublicFn(
        "access-control",
        "grant-role",
        [Cl.principal(wallet1), ROLE_DISTRIBUTOR],
        deployer
      );

      // Revoke role
      simnet.callPublicFn(
        "access-control",
        "revoke-role",
        [Cl.principal(wallet1)],
        deployer
      );

      // Verify role is gone
      const { result } = simnet.callReadOnlyFn(
        "access-control",
        "has-role",
        [Cl.principal(wallet1), ROLE_DISTRIBUTOR],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(false));
    });
  });
});