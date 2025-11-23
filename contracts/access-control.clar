;; title: access-control
;; version: 1.0.0
;; summary: Foundational role-based access control (RBAC) for dividend distribution system
;; description: This contract provides centralized permission management for the dividend
;;              distribution platform. It implements a trait-based pattern for composition,
;;              allowing other contracts to verify permissions without tight coupling.
;;              The contract manages three core roles: OWNER (full control), DISTRIBUTOR
;;              (can initiate distributions), and AUDITOR (read-only access).

;; traits
;; None - This is a foundational contract with no external trait dependencies

;; token definitions
;; None - This contract does not manage tokens

;; constants
;;

;; Role definitions - Using uint for efficient storage and comparison
(define-constant ROLE_OWNER u0)
(define-constant ROLE_DISTRIBUTOR u1)
(define-constant ROLE_AUDITOR u2)

;; Error codes - Descriptive error constants for all failure scenarios
(define-constant ERR_UNAUTHORIZED (err u100))
(define-constant ERR_INVALID_ROLE (err u101))
(define-constant ERR_ROLE_NOT_FOUND (err u102))
(define-constant ERR_ALREADY_HAS_ROLE (err u103))
(define-constant ERR_CANNOT_REVOKE_OWNER (err u104))

;; data vars
;;

;; Contract owner - Immutable after deployment, set to tx-sender at contract creation
;; The owner has full control over role assignments and system configuration
(define-data-var contract-owner principal tx-sender)

;; data maps
;;

;; User roles mapping - Stores role assignments with timestamp for audit trail
;; Key: principal address of the user
;; Value: role (uint) and granted-at (block height) for accountability
(define-map user-roles
  { user: principal }
  { role: uint, granted-at: uint }
)

;; public functions
;;

;; Grant a role to a user
;; @param user: The principal address to receive the role
;; @param role: The role identifier (ROLE_OWNER, ROLE_DISTRIBUTOR, or ROLE_AUDITOR)
;; @returns (response bool uint) - ok true on success, error code on failure
;; @auth Only contract owner can grant roles
;; @emits Prints role-granted event with user, role, and block height
(define-public (grant-role (user principal) (role uint))
  (begin
    ;; Verify caller is contract owner
    (asserts! (is-eq tx-sender (var-get contract-owner)) ERR_UNAUTHORIZED)

    ;; Validate role is one of the defined roles
    (asserts! (or (is-eq role ROLE_OWNER)
                  (is-eq role ROLE_DISTRIBUTOR)
                  (is-eq role ROLE_AUDITOR))
              ERR_INVALID_ROLE)

    ;; Check if user already has a role
    (asserts! (is-none (map-get? user-roles { user: user })) ERR_ALREADY_HAS_ROLE)

    ;; Store role assignment with current block height for audit trail
    (map-set user-roles
      { user: user }
      { role: role, granted-at: stacks-block-height }
    )

    ;; Emit event for off-chain tracking
    (print {
      event: "role-granted",
      user: user,
      role: role,
      granted-at: stacks-block-height
    })

    (ok true)
  )
)

;; Revoke a user's role
;; @param user: The principal address whose role should be revoked
;; @returns (response bool uint) - ok true on success, error code on failure
;; @auth Only contract owner can revoke roles
;; @emits Prints role-revoked event with user and block height
;; @note Cannot revoke the contract owner's role for security
(define-public (revoke-role (user principal))
  (begin
    ;; Verify caller is contract owner
    (asserts! (is-eq tx-sender (var-get contract-owner)) ERR_UNAUTHORIZED)

    ;; Verify user has a role to revoke
    (asserts! (is-some (map-get? user-roles { user: user })) ERR_ROLE_NOT_FOUND)

    ;; Prevent revoking owner role as a safety measure
    (let ((user-role-data (unwrap! (map-get? user-roles { user: user }) ERR_ROLE_NOT_FOUND)))
      (asserts! (not (is-eq (get role user-role-data) ROLE_OWNER)) ERR_CANNOT_REVOKE_OWNER)
    )

    ;; Delete role assignment
    (map-delete user-roles { user: user })

    ;; Emit event for off-chain tracking
    (print {
      event: "role-revoked",
      user: user,
      revoked-at: stacks-block-height
    })

    (ok true)
  )
)

;; read only functions
;;

;; Check if a user has a specific role
;; @param user: The principal address to check
;; @param role: The role identifier to verify
;; @returns (response bool uint) - ok true if user has the role, ok false otherwise
;; @note This is a public read-only function for use by other contracts
(define-read-only (has-role (user principal) (role uint))
  (match (map-get? user-roles { user: user })
    user-role-data (ok (is-eq (get role user-role-data) role))
    (ok false)
  )
)

;; Get a user's current role
;; @param user: The principal address to query
;; @returns (response (optional uint) uint) - ok with role if found, ok none if no role assigned
;; @note Returns the role as an optional to distinguish between no role and role 0 (OWNER)
(define-read-only (get-user-role (user principal))
  (ok (match (map-get? user-roles { user: user })
    user-role-data (some (get role user-role-data))
    none
  ))
)

;; Get complete user role information including grant timestamp
;; @param user: The principal address to query
;; @returns (response (optional {role: uint, granted-at: uint}) uint) - Full role data or none
;; @note Useful for audit purposes to see when roles were granted
(define-read-only (get-user-role-info (user principal))
  (ok (map-get? user-roles { user: user }))
)

;; Check if a user is the contract owner
;; @param user: The principal address to check
;; @returns (response bool uint) - ok true if user is owner, ok false otherwise
;; @note Convenience function for owner-only operations
(define-read-only (is-owner (user principal))
  (ok (is-eq user (var-get contract-owner)))
)

;; Get the contract owner address
;; @returns (response principal uint) - The contract owner's principal address
;; @note Useful for frontend applications to display owner information
(define-read-only (get-contract-owner)
  (ok (var-get contract-owner))
)

;; private functions
;; None - All functions are public or read-only for transparency and composability

