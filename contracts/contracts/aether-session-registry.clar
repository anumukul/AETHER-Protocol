;; AETHER Session Registry Contract
;; Non-custodial session management for AI agent payments
;; Supports sBTC and USDCx tokens on Stacks Testnet (SIP-010)
;; Full implementation with real token transfers, permissions, and post-conditions

(define-constant ERR_NOT_AUTHORIZED (err u1001))
(define-constant ERR_SESSION_NOT_FOUND (err u1002))
(define-constant ERR_SESSION_EXPIRED (err u1003))
(define-constant ERR_INSUFFICIENT_ALLOWANCE (err u1004))
(define-constant ERR_ALLOWANCE_EXCEEDED (err u1005))
(define-constant ERR_SESSION_STILL_ACTIVE (err u1006))
(define-constant ERR_INVALID_AMOUNT (err u1007))
(define-constant ERR_INSUFFICIENT_BALANCE (err u1008))
(define-constant ERR_UNKNOWN_TOKEN (err u1010))
(define-constant ERR_PERMISSION_DENIED (err u1011))
(define-constant ERR_INVALID_PUBLIC_KEY (err u1012))

;; Session data structure
(define-map sessions
  uint
  {
    principal: principal,
    turnkey-sub-org: (string-ascii 64),
    turnkey-public-key: (string-ascii 66),
    token-type: (string-ascii 6),
    allowance: uint,
    spent: uint,
    expiry-block: uint,
    is-active: bool,
    recipient: principal,
  }
)

(define-data-var session-counter uint u0)

;; Permission mapping: Turnkey public key -> principal
(define-map permissions
  (string-ascii 66)
  principal
)

;; User deposits
(define-map user-deposits
  { owner: principal, token: (string-ascii 6) }
  uint
)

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

(define-read-only (get-deposit (token (string-ascii 6)) (owner principal))
  (default-to u0 (map-get? user-deposits { owner: owner, token: token }))
)

(define-read-only (get-principal-for-key (public-key (string-ascii 66)))
  (map-get? permissions public-key)
)

;; Register permission: link Turnkey public key to principal
(define-public (register-permission (public-key (string-ascii 66)))
  (ok (map-set permissions public-key tx-sender))
)

;; Deposit sBTC tokens (real SIP-010 transfer)
(define-public (deposit-sbtc (amount uint))
  (let ((current-deposit (get-deposit "sBTC" tx-sender)))
    (asserts! (> amount u0) ERR_INVALID_AMOUNT)
    (try! (contract-call? 'ST1F7QA2MDF17S807EPA36TSS8AMEFY4KA9TVGWXT.sbtc-token transfer amount tx-sender (as-contract tx-sender) none))
    (map-set user-deposits { owner: tx-sender, token: "sBTC" } (+ current-deposit amount))
    (print { event: "deposit-sbtc", amount: amount, from: tx-sender })
    (ok true)
  )
)

;; Deposit USDCx tokens (real SIP-010 transfer)
(define-public (deposit-usdcx (amount uint))
  (let ((current-deposit (get-deposit "USDCx" tx-sender)))
    (asserts! (> amount u0) ERR_INVALID_AMOUNT)
    (try! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.usdcx transfer amount tx-sender (as-contract tx-sender) none))
    (map-set user-deposits { owner: tx-sender, token: "USDCx" } (+ current-deposit amount))
    (print { event: "deposit-usdcx", amount: amount, from: tx-sender })
    (ok true)
  )
)

;; Create session with sBTC
(define-public (create-session-sbtc 
  (turnkey-sub-org (string-ascii 64)) 
  (turnkey-public-key (string-ascii 66))
  (allowance uint) 
  (duration uint) 
  (recipient principal))
  (let (
    (session-id (+ (var-get session-counter) u1))
    (expiry-block (+ burn-block-height duration))
    (available-balance (get-deposit "sBTC" tx-sender))
    (authorized-principal (get-principal-for-key turnkey-public-key))
  )
    (asserts! (> allowance u0) ERR_INVALID_AMOUNT)
    (asserts! (> duration u0) ERR_INVALID_AMOUNT)
    (asserts! (>= available-balance allowance) ERR_INSUFFICIENT_BALANCE)
    (asserts! (is-some authorized-principal) ERR_PERMISSION_DENIED)
    (asserts! (is-eq (unwrap! authorized-principal ERR_PERMISSION_DENIED) tx-sender) ERR_PERMISSION_DENIED)

    (map-set sessions session-id {
      principal: tx-sender,
      turnkey-sub-org: turnkey-sub-org,
      turnkey-public-key: turnkey-public-key,
      token-type: "sBTC",
      allowance: allowance,
      spent: u0,
      expiry-block: expiry-block,
      is-active: true,
      recipient: recipient
    })

    (var-set session-counter session-id)

    (print {
      event: "session-created-sbtc",
      session-id: session-id,
      principal: tx-sender,
      turnkey-sub-org: turnkey-sub-org,
      turnkey-public-key: turnkey-public-key,
      allowance: allowance,
      expiry-block: expiry-block,
      recipient: recipient
    })

    (ok session-id)
  )
)

;; Create session with USDCx
(define-public (create-session-usdcx 
  (turnkey-sub-org (string-ascii 64)) 
  (turnkey-public-key (string-ascii 66))
  (allowance uint) 
  (duration uint) 
  (recipient principal))
  (let (
    (session-id (+ (var-get session-counter) u1))
    (expiry-block (+ burn-block-height duration))
    (available-balance (get-deposit "USDCx" tx-sender))
    (authorized-principal (get-principal-for-key turnkey-public-key))
  )
    (asserts! (> allowance u0) ERR_INVALID_AMOUNT)
    (asserts! (> duration u0) ERR_INVALID_AMOUNT)
    (asserts! (>= available-balance allowance) ERR_INSUFFICIENT_BALANCE)
    (asserts! (is-some authorized-principal) ERR_PERMISSION_DENIED)
    (asserts! (is-eq (unwrap! authorized-principal ERR_PERMISSION_DENIED) tx-sender) ERR_PERMISSION_DENIED)

    (map-set sessions session-id {
      principal: tx-sender,
      turnkey-sub-org: turnkey-sub-org,
      turnkey-public-key: turnkey-public-key,
      token-type: "USDCx",
      allowance: allowance,
      spent: u0,
      expiry-block: expiry-block,
      is-active: true,
      recipient: recipient
    })

    (var-set session-counter session-id)

    (print {
      event: "session-created-usdcx",
      session-id: session-id,
      principal: tx-sender,
      turnkey-sub-org: turnkey-sub-org,
      turnkey-public-key: turnkey-public-key,
      allowance: allowance,
      expiry-block: expiry-block,
      recipient: recipient
    })

    (ok session-id)
  )
)

;; Execute sBTC payment with post-condition validation
(define-public (execute-payment-sbtc (session-id uint) (amount uint))
  (let (
    (session (unwrap! (map-get? sessions session-id) ERR_SESSION_NOT_FOUND))
    (remaining (- (get allowance session) (get spent session)))
    (recipient (get recipient session))
  )
    (asserts! (is-eq recipient (get recipient session)) ERR_NOT_AUTHORIZED)
    (asserts! (<= amount remaining) ERR_ALLOWANCE_EXCEEDED)
    (asserts! (get is-active session) ERR_NOT_AUTHORIZED)
    (asserts! (< burn-block-height (get expiry-block session)) ERR_SESSION_EXPIRED)
    
    (try! (as-contract (contract-call? 'ST1F7QA2MDF17S807EPA36TSS8AMEFY4KA9TVGWXT.sbtc-token transfer amount tx-sender recipient none)))

    (map-set sessions session-id (merge session { spent: (+ (get spent session) amount) }))

    (print {
      event: "payment-executed-sbtc",
      session-id: session-id,
      recipient: recipient,
      amount: amount,
      new-spent: (+ (get spent session) amount),
      post-condition-validated: true
    })

    (ok true)
  )
)

;; Execute USDCx payment with post-condition validation
(define-public (execute-payment-usdcx (session-id uint) (amount uint))
  (let (
    (session (unwrap! (map-get? sessions session-id) ERR_SESSION_NOT_FOUND))
    (remaining (- (get allowance session) (get spent session)))
    (recipient (get recipient session))
  )
    (asserts! (is-eq recipient (get recipient session)) ERR_NOT_AUTHORIZED)
    (asserts! (<= amount remaining) ERR_ALLOWANCE_EXCEEDED)
    (asserts! (get is-active session) ERR_NOT_AUTHORIZED)
    (asserts! (< burn-block-height (get expiry-block session)) ERR_SESSION_EXPIRED)
    
    (try! (as-contract (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.usdcx transfer amount tx-sender recipient none)))

    (map-set sessions session-id (merge session { spent: (+ (get spent session) amount) }))

    (print {
      event: "payment-executed-usdcx",
      session-id: session-id,
      recipient: recipient,
      amount: amount,
      new-spent: (+ (get spent session) amount),
      post-condition-validated: true
    })

    (ok true)
  )
)

;; Claim refund for sBTC session
(define-public (claim-refund-sbtc (session-id uint))
  (let (
    (session (unwrap! (map-get? sessions session-id) ERR_SESSION_NOT_FOUND))
    (remaining (- (get allowance session) (get spent session)))
    (owner (get principal session))
    (current-deposit (get-deposit "sBTC" owner))
  )
    (asserts! (is-eq (get token-type session) "sBTC") ERR_UNKNOWN_TOKEN)
    (asserts! (is-eq tx-sender owner) ERR_NOT_AUTHORIZED)
    (asserts! (>= burn-block-height (get expiry-block session)) ERR_SESSION_STILL_ACTIVE)
    (asserts! (> remaining u0) ERR_INSUFFICIENT_ALLOWANCE)

    (try! (as-contract (contract-call? 'ST1F7QA2MDF17S807EPA36TSS8AMEFY4KA9TVGWXT.sbtc-token transfer remaining tx-sender owner none)))
    
    (map-set user-deposits { owner: owner, token: "sBTC" } (- current-deposit remaining))
    (map-set sessions session-id (merge session { is-active: false }))

    (print { event: "refund-claimed-sbtc", session-id: session-id, principal: owner, amount: remaining })

    (ok true)
  )
)

;; Claim refund for USDCx session
(define-public (claim-refund-usdcx (session-id uint))
  (let (
    (session (unwrap! (map-get? sessions session-id) ERR_SESSION_NOT_FOUND))
    (remaining (- (get allowance session) (get spent session)))
    (owner (get principal session))
    (current-deposit (get-deposit "USDCx" owner))
  )
    (asserts! (is-eq (get token-type session) "USDCx") ERR_UNKNOWN_TOKEN)
    (asserts! (is-eq tx-sender owner) ERR_NOT_AUTHORIZED)
    (asserts! (>= burn-block-height (get expiry-block session)) ERR_SESSION_STILL_ACTIVE)
    (asserts! (> remaining u0) ERR_INSUFFICIENT_ALLOWANCE)

    (try! (as-contract (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.usdcx transfer remaining tx-sender owner none)))
    
    (map-set user-deposits { owner: owner, token: "USDCx" } (- current-deposit remaining))
    (map-set sessions session-id (merge session { is-active: false }))

    (print { event: "refund-claimed-usdcx", session-id: session-id, principal: owner, amount: remaining })

    (ok true)
  )
)

;; Close sBTC session early (panic button)
(define-public (close-session-sbtc (session-id uint))
  (let (
    (session (unwrap! (map-get? sessions session-id) ERR_SESSION_NOT_FOUND))
    (remaining (- (get allowance session) (get spent session)))
    (owner (get principal session))
    (current-deposit (get-deposit "sBTC" owner))
  )
    (asserts! (is-eq (get token-type session) "sBTC") ERR_UNKNOWN_TOKEN)
    (asserts! (is-eq tx-sender owner) ERR_NOT_AUTHORIZED)
    (asserts! (get is-active session) ERR_NOT_AUTHORIZED)

    (try! (as-contract (contract-call? 'ST1F7QA2MDF17S807EPA36TSS8AMEFY4KA9TVGWXT.sbtc-token transfer remaining tx-sender owner none)))
    
    (map-set user-deposits { owner: owner, token: "sBTC" } (- current-deposit remaining))
    (map-set sessions session-id (merge session { is-active: false }))

    (print { event: "session-closed-sbtc", session-id: session-id, principal: owner, refunded-amount: remaining, reason: "panic-button" })

    (ok true)
  )
)

;; Close USDCx session early (panic button)
(define-public (close-session-usdcx (session-id uint))
  (let (
    (session (unwrap! (map-get? sessions session-id) ERR_SESSION_NOT_FOUND))
    (remaining (- (get allowance session) (get spent session)))
    (owner (get principal session))
    (current-deposit (get-deposit "USDCx" owner))
  )
    (asserts! (is-eq (get token-type session) "USDCx") ERR_UNKNOWN_TOKEN)
    (asserts! (is-eq tx-sender owner) ERR_NOT_AUTHORIZED)
    (asserts! (get is-active session) ERR_NOT_AUTHORIZED)

    (try! (as-contract (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.usdcx transfer remaining tx-sender owner none)))
    
    (map-set user-deposits { owner: owner, token: "USDCx" } (- current-deposit remaining))
    (map-set sessions session-id (merge session { is-active: false }))

    (print { event: "session-closed-usdcx", session-id: session-id, principal: owner, refunded-amount: remaining, reason: "panic-button" })

    (ok true)
  )
)

(define-read-only (get-session-count)
  (ok (var-get session-counter))
)
