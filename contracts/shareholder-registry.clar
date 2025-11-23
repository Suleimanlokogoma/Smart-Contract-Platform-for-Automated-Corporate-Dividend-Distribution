;; title: shareholder-registry
;; version: 1.0.0
;; summary: Authoritative registry of shareholders and ownership stakes
;; description: This contract maintains the single source of truth for shareholder
;;              information in the dividend distribution system. It tracks shareholder
;;              addresses, share counts, registration dates, and active status. Only
;;              users with DISTRIBUTOR role can modify shareholder data, while all
;;              read operations are public for transparency. The contract integrates
;;              with access-control for permission verification.

;; traits
;; None - This contract does not implement or use traits

;; token definitions
;; None - This contract does not manage tokens

;; constants
;;

;; Error codes - Descriptive error constants for all failure scenarios
(define-constant ERR_UNAUTHORIZED (err u200))
(define-constant ERR_SHAREHOLDER_NOT_FOUND (err u201))
(define-constant ERR_SHAREHOLDER_ALREADY_EXISTS (err u202))
(define-constant ERR_INVALID_SHARES (err u203))
(define-constant ERR_SHAREHOLDER_INACTIVE (err u204))
(define-constant ERR_CANNOT_DEACTIVATE_NONEXISTENT (err u205))

;; Role constant for access control integration
(define-constant ROLE_DISTRIBUTOR u1)

;; Access control contract principal - Must be set to deployed access-control contract
;; This will be the deployer's address with the contract name appended
(define-constant ACCESS_CONTROL_CONTRACT .access-control)

;; data vars
;;

;; Total shares issued across all shareholders
;; Used for dividend calculations and ownership percentage verification
(define-data-var total-shares uint u0)

;; Count of registered shareholders (both active and inactive)
;; Useful for analytics and reporting
(define-data-var shareholder-count uint u0)

;; data maps
;;

;; Shareholder registry - Maps principal addresses to shareholder profiles
;; Key: shareholder's principal address
;; Value: Complete shareholder profile with shares, timestamps, and status
(define-map shareholders
  { address: principal }
  {
    share-count: uint,
    registration-date: uint,
    last-updated: uint,
    is-active: bool
  }
)

;; public functions
;;

;; Register a new shareholder with initial share allocation
;; @param address: The principal address of the new shareholder
;; @param shares: The number of shares to allocate (must be > 0)
;; @returns (response bool uint) - ok true on success, error code on failure
;; @auth Only users with DISTRIBUTOR role can register shareholders
;; @emits Prints shareholder-registered event with address, shares, and block height
(define-public (register-shareholder (address principal) (shares uint))
  (begin
    ;; Verify caller has DISTRIBUTOR role via access-control contract
    (asserts! (is-authorized-distributor tx-sender) ERR_UNAUTHORIZED)

    ;; Validate shares is greater than zero
    (asserts! (> shares u0) ERR_INVALID_SHARES)

    ;; Verify shareholder doesn't already exist
    (asserts! (is-none (map-get? shareholders { address: address })) ERR_SHAREHOLDER_ALREADY_EXISTS)

    ;; Create shareholder record with current block height
    (map-set shareholders
      { address: address }
      {
        share-count: shares,
        registration-date: stacks-block-height,
        last-updated: stacks-block-height,
        is-active: true
      }
    )

    ;; Update total shares and shareholder count
    (var-set total-shares (+ (var-get total-shares) shares))
    (var-set shareholder-count (+ (var-get shareholder-count) u1))

    ;; Emit event for off-chain tracking
    (print {
      event: "shareholder-registered",
      address: address,
      shares: shares,
      registered-at: stacks-block-height
    })

    (ok true)
  )
)

;; Update the share count for an existing shareholder
;; @param address: The principal address of the shareholder
;; @param new-shares: The new total share count (must be > 0)
;; @returns (response bool uint) - ok true on success, error code on failure
;; @auth Only users with DISTRIBUTOR role can update shares
;; @emits Prints shares-updated event with address, old shares, new shares, and block height
;; @note This sets the absolute share count, not a delta
(define-public (update-shares (address principal) (new-shares uint))
  (let
    (
      (shareholder-data (unwrap! (map-get? shareholders { address: address }) ERR_SHAREHOLDER_NOT_FOUND))
      (old-shares (get share-count shareholder-data))
    )
    ;; Verify caller has DISTRIBUTOR role
    (asserts! (is-authorized-distributor tx-sender) ERR_UNAUTHORIZED)

    ;; Validate new shares is greater than zero
    (asserts! (> new-shares u0) ERR_INVALID_SHARES)

    ;; Verify shareholder is active
    (asserts! (get is-active shareholder-data) ERR_SHAREHOLDER_INACTIVE)

    ;; Update shareholder record with new share count
    (map-set shareholders
      { address: address }
      (merge shareholder-data {
        share-count: new-shares,
        last-updated: stacks-block-height
      })
    )

    ;; Update total shares (subtract old, add new)
    (var-set total-shares (+ (- (var-get total-shares) old-shares) new-shares))

    ;; Emit event for off-chain tracking
    (print {
      event: "shares-updated",
      address: address,
      old-shares: old-shares,
      new-shares: new-shares,
      updated-at: stacks-block-height
    })

    (ok true)
  )
)

;; Deactivate a shareholder (soft delete - preserves historical data)
;; @param address: The principal address of the shareholder to deactivate
;; @returns (response bool uint) - ok true on success, error code on failure
;; @auth Only users with DISTRIBUTOR role can deactivate shareholders
;; @emits Prints shareholder-deactivated event with address and block height
;; @note Deactivated shareholders retain their data but are excluded from distributions
(define-public (deactivate-shareholder (address principal))
  (let
    (
      (shareholder-data (unwrap! (map-get? shareholders { address: address }) ERR_SHAREHOLDER_NOT_FOUND))
    )
    ;; Verify caller has DISTRIBUTOR role
    (asserts! (is-authorized-distributor tx-sender) ERR_UNAUTHORIZED)

    ;; Verify shareholder is currently active
    (asserts! (get is-active shareholder-data) ERR_SHAREHOLDER_INACTIVE)

    ;; Mark shareholder as inactive and update timestamp
    (map-set shareholders
      { address: address }
      (merge shareholder-data {
        is-active: false,
        last-updated: stacks-block-height
      })
    )

    ;; Subtract shares from total (inactive shareholders don't count toward total)
    (var-set total-shares (- (var-get total-shares) (get share-count shareholder-data)))

    ;; Emit event for off-chain tracking
    (print {
      event: "shareholder-deactivated",
      address: address,
      deactivated-at: stacks-block-height
    })

    (ok true)
  )
)

;; read only functions
;;

;; Get complete shareholder information
;; @param address: The principal address of the shareholder
;; @returns (response (optional {...}) uint) - Shareholder data if found, none otherwise
;; @note Returns all shareholder fields including share count, dates, and active status
(define-read-only (get-shareholder-info (address principal))
  (ok (map-get? shareholders { address: address }))
)

;; Get the total number of shares issued (active shareholders only)
;; @returns (response uint uint) - Total shares across all active shareholders
;; @note Used for dividend calculations and ownership percentage computations
(define-read-only (get-total-shares)
  (ok (var-get total-shares))
)

;; Get the total count of registered shareholders
;; @returns (response uint uint) - Count of all shareholders (active and inactive)
;; @note Useful for analytics and reporting purposes
(define-read-only (get-shareholder-count)
  (ok (var-get shareholder-count))
)

;; Check if a shareholder is active
;; @param address: The principal address to check
;; @returns (response bool uint) - ok true if shareholder exists and is active, ok false otherwise
;; @note Returns false for non-existent shareholders
(define-read-only (is-shareholder-active (address principal))
  (match (map-get? shareholders { address: address })
    shareholder-data (ok (get is-active shareholder-data))
    (ok false)
  )
)

;; Get the share count for a specific shareholder
;; @param address: The principal address of the shareholder
;; @returns (response (optional uint) uint) - Share count if shareholder exists, none otherwise
;; @note Convenience function for quick share count lookups
(define-read-only (get-share-count (address principal))
  (ok (match (map-get? shareholders { address: address })
    shareholder-data (some (get share-count shareholder-data))
    none
  ))
)

;; private functions
;;

;; Check if a principal has DISTRIBUTOR role via access-control contract
;; @param user: The principal to check
;; @returns bool - true if user has DISTRIBUTOR role, false otherwise
;; @note This is a private helper function that calls the access-control contract
(define-private (is-authorized-distributor (user principal))
  (unwrap-panic (contract-call? .access-control has-role user ROLE_DISTRIBUTOR))
)
