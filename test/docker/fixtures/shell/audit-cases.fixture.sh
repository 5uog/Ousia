# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

AUDIT_CASES=(
  'clean|pass|full||'
  'findings|pass|full|FIXTURE_DEVELOPMENT_VULNERABILITY_STATUS=10 FIXTURE_BUILD_VULNERABILITY_STATUS=10|'
  'development-findings|pass|full|FIXTURE_DEVELOPMENT_VULNERABILITY_STATUS=10|'
  'build-findings|pass|full|FIXTURE_BUILD_VULNERABILITY_STATUS=10|'
  'publication-findings|fail|none|FIXTURE_BUILD_VULNERABILITY_STATUS=10|--require-clean-images'
  'publication-clean|pass|full||--require-clean-images'
  'scanner-error|fail|none|FIXTURE_DEVELOPMENT_VULNERABILITY_STATUS=1|'
  'docker-error|fail|none|FIXTURE_BUILD_VULNERABILITY_STATUS=125|'
  'secret-findings|fail|none|FIXTURE_DEVELOPMENT_VULNERABILITY_STATUS=10 FIXTURE_SECRET_STATUS=1|'
  'report-error|fail|none|FIXTURE_REPORT_STATUS=10|'
  'identity-error|fail|none|FIXTURE_IDENTITY_STATUS=1|'
  'development-error|fail|development|FIXTURE_BUILD_VULNERABILITY_STATUS=10 FIXTURE_DEVELOPMENT_STATUS=1|'
  'distribution-error|fail|full|FIXTURE_BUILD_VULNERABILITY_STATUS=10 FIXTURE_DISTRIBUTION_STATUS=1|'
)
AUDIT_DEVELOPMENT_IMAGE=fixture-development
AUDIT_BUILD_IMAGE=fixture-build
AUDIT_TRACE_NAME=trace
AUDIT_TRACE_VULNERABILITY=vulnerability
AUDIT_TRACE_SECRET=secret
AUDIT_TRACE_STARTUP=startup
AUDIT_TRACE_DEVELOPMENT=development
AUDIT_TRACE_SHUTDOWN=shutdown
AUDIT_TRACE_DISTRIBUTION=distribution
