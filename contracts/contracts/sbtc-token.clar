;; Mock sBTC Token Contract for Local Development
;; Implements SIP-010 Fungible Token Standard

(define-trait sip010 (
  (transfer (uint principal principal (optional (buff 32))) (response bool uint))
  (get-balance (principal) (response uint uint))
  (get-decimals () (response uint uint))
  (get-name () (response (string-ascii 32) uint))
  (get-symbol () (response (string-ascii 32) uint))
  (get-total-supply () (response uint uint))
  (get-token-uri () (response (optional (string-utf8 256)) uint))
))

(define-constant ERR_NOT_OWNER (err u100))
(define-constant ERR_INSUFFICIENT_BALANCE (err u101))

(define-fungible-token sbtc-token)

(define-constant TOKEN_SUPPLY u210000000000000)

(define-public (mint (amount uint) (recipient principal))
  (ft-mint? sbtc-token amount recipient)
)

(define-public (transfer (amount uint) (sender principal) (recipient principal) (memo (optional (buff 32))))
  (if (is-eq tx-sender sender)
    (if (>= (ft-get-balance sbtc-token sender) amount)
      (begin
        (try! (ft-transfer? sbtc-token amount sender recipient))
        (print {
          event: "transfer",
          sender: sender,
          recipient: recipient,
          amount: amount
        })
        (ok true)
      )
      ERR_INSUFFICIENT_BALANCE
    )
    ERR_NOT_OWNER
  )
)

(define-read-only (get-balance (account principal))
  (ok (ft-get-balance sbtc-token account))
)

(define-read-only (get-decimals)
  (ok u8)
)

(define-read-only (get-name)
  (ok "sbtc-token")
)

(define-read-only (get-symbol)
  (ok "sBTC")
)

(define-read-only (get-total-supply)
  (ok TOKEN_SUPPLY)
)

(define-read-only (get-token-uri)
  (ok none)
)
