# Update Signing Key Management

## Custody and Authorized Use

The Proprietor shall retain custody of the Ed25519 private key, which shall be sequestered from every person and process lacking an express signing commission. Repository contents, Git history, diagnostic artifacts and public reports shall remain devoid of that key and every recoverable representation thereof. The custodian shall restrict access to the actual key file, its backups and authorized signing processes; the lookup convention alone affords no assurance of encrypted storage or adequate access control.

Local signing resolves `OUSIA_UPDATE_SIGNING_KEY_FILE`, falling back to `.ousia-signing/update-private.pem` beneath the user's home directory, outside the repository. In CI, the signing process obtains the PEM from its designated Environment secret and expunges that variable from its process environment. A key is admitted to signing only if its derived public counterpart equals the configured trust anchor.

## Compromise and Replacement

Credible indication of compromise warrants immediate suspension of the affected signing authority and investigation of distributions authenticated thereunder. Examine GitHub credentials and Environment access independently. Withdrawal of a secret from the legitimate signing system cannot invalidate extant signatures or extinguish an adversary's retained copy.

Replacement requires a fresh key pair generated in an authorized environment and withdrawal of the compromised private key from legitimate custody. The present updater embeds a solitary trust anchor and implements no online revocation, multi-key transition or automatic rotation. Existing installations retaining the compromised key's public counterpart may therefore continue to accept signatures issued by its possessor. Recovery requires a distribution containing the successor public key whose authenticity is independently established without reliance upon the compromised authority. Incident disclosure shall identify affected releases and the independently trustworthy migration procedure.
