# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

RECEIPT_STAGES=(development build)
RECEIPT_CLEAN_STATUS=$'vulnerability=0\nsecret=0'
RECEIPT_FINDINGS_STATUS=$'vulnerability=10\nsecret=0'
RECEIPT_SCANNER_ERROR_STATUS=$'vulnerability=1\nsecret=0'
RECEIPT_SECRET_FINDINGS_STATUS=$'vulnerability=0\nsecret=1'
RECEIPT_IMAGE_METADATA='{}'
RECEIPT_TAMPER_CONTENT=changed
RECEIPT_WARNING='vulnerability=10'
RECEIPT_SAVED_DIGEST=original.sha256
RECEIPT_VERIFICATION_LOG=verified.log
RECEIPT_PARTIAL_DIGEST_LINES=1
RECEIPT_TAMPERED_STAGE=build
