;; AETHER Session Registry Contract
;; Non-custodial on-chain record of active agentic permissions with escrow management
;; Enables AI agents to pay for digital resources using sBTC

(define-constant CONTRACT_OWNER tx-sender)

(define-constant ERR_NOT_AUTHORIZED (err u1001))
(define-constant ERR_SESSION_NOT_FOUND (err u1002))
(define-constant ERR_SESSION_EXPIRED (err u1003))
(define-constant ERR_INSUFFICIENT_ALLOWANCE (err u1004))
(define-constant ERR_ALLOWANCE_EXCEEDED (err u1005))
(define-constant ERR_SESSION_STILL_ACTIVE (err u1006))
(define-constant ERR_INVALID_AMOUNT (err u1007))

;; sBTC Token Contract - Testnet
;; Using: ST1F7QA2MDF17S807EPA36TSS8AMEFY4KA9TVGWXT.sbtc-token

(define-map sessions
  uint
  {
    principal: principal,
    turnkey-sub-org: (string-ascii 64),
    allowance: uint,
    spent: uint,
    expiry-block: uint,
    is-active: bool,
  }
)

(define-data-var session-counter uint u0)
(define-data-var contract-balance uint u0)

(define-read-only (get-session (session-id uint))
  (map-get? sessions session-id)
)

(define-read-only (get-session-balance (session-id uint))
  (let ((session (unwrap! (map-get? sessions session-id) ERR_SESSION_NOT_FOUND)))
    (ok (- (get allowance session) (get spent session)))
  )
)

(define-read-only (is-session-active (session-id uint))
  (let ((session (unwrap! (map-get? sessions session-id) ERR_SESSION_NOT_FOUND)))
    (ok (and (get is-active session) (< burn-block-height (get expiry-block session))))
  )
)

(define-public (create-session (turnkey-sub-org (string-ascii 64)) (allowance uint) (duration uint))
  (let (
    (session-id (+ (var-get session-counter) u1))
    (expiry-block (+ burn-block-height duration))
  )
    (asserts! (> allowance u0) ERR_INVALID_AMOUNT)
    (asserts! (> duration u0) ERR_INVALID_AMOUNT)

    (try! (contract-call? 'ST1F7QA2MDF17S807EPA36TSS8AMEFY4KA9TVGWXT.sbtc-token transfer allowance tx-sender (as-contract tx-sender) none))

    (map-set sessions session-id {
      principal: tx-sender,
      turnkey-sub-org: turnkey-sub-org,
      allowance: allowance,
      spent: u0,
      expiry-block: expiry-block,
      is-active: true
    })

    (var-set session-counter session-id)
    (var-set contract-balance (+ (var-get contract-balance) allowance))

    (print {
      event: "session-created",
      session-id: session-id,
      principal: tx-sender,
      allowance: allowance,
      expiry-block: expiry-block
    })

    (ok session-id)
  )
)

(define-public (execute-payment (session-id uint) (recipient principal) (amount uint))
  (let (
    (session (unwrap! (map-get? sessions session-id) ERR_SESSION_NOT_FOUND))
    (remaining (- (get allowance session) (get spent session)))
  )
    (asserts! (get is-active session) ERR_NOT_AUTHORIZED)
    (asserts! (< burn-block-height (get expiry-block session)) ERR_SESSION_EXPIRED)
    (asserts! (> amount u0) ERR_INVALID_AMOUNT)
    (asserts! (<= amount remaining) ERR_ALLOWANCE_EXCEEDED)

    (as-contract (try! (contract-call? 'ST1F7QA2MDF17S807EPA36TSS8AMEFY4KA9TVGWXT.sbtc-token transfer amount tx-sender recipient none)))

    (map-set sessions session-id (merge session { spent: (+ (get spent session) amount) }))
    (var-set contract-balance (- (var-get contract-balance) amount))

    (print {
      event: "payment-executed",
      session-id: session-id,
      recipient: recipient,
      amount: amount,
      spent: (+ (get spent session) amount)
    })

    (ok true)
  )
)

(define-public (claim-refund (session-id uint))
  (let (
    (session (unwrap! (map-get? sessions session-id) ERR_SESSION_NOT_FOUND))
    (remaining (- (get allowance session) (get spent session)))
  )
    (asserts! (is-eq tx-sender (get principal session)) ERR_NOT_AUTHORIZED)
    (asserts! (>= burn-block-height (get expiry-block session)) ERR_SESSION_STILL_ACTIVE)
    (asserts! (> remaining u0) ERR_INSUFFICIENT_ALLOWANCE)

    (as-contract (try! (contract-call? 'ST1F7QA2MDF17S807EPA36TSS8AMEFY4KA9TVGWXT.sbtc-token transfer remaining tx-sender (get principal session) none)))

    (map-set sessions session-id (merge session { is-active: false }))
    (var-set contract-balance (- (var-get contract-balance) remaining))

    (print {
      event: "refund-claimed",
      session-id: session-id,
      principal: (get principal session),
      amount: remaining
    })

    (ok true)
  )
)

(define-public (close-session (session-id uint))
  (let (
    (session (unwrap! (map-get? sessions session-id) ERR_SESSION_NOT_FOUND))
  )
    (asserts! (is-eq tx-sender (get principal session)) ERR_NOT_AUTHORIZED)
    (asserts! (get is-active session) ERR_NOT_AUTHORIZED)

    (map-set sessions session-id (merge session { is-active: false }))

    (print {
      event: "session-closed",
      session-id: session-id,
      principal: (get principal session)
    })

    (ok true)
  )
)

(define-read-only (get-contract-balance)
  (ok (var-get contract-balance))
)

(define-read-only (get-session-count)
  (ok (var-get session-counter))
)
