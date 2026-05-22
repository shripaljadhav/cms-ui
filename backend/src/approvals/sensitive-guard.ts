import { ForbiddenException } from '@nestjs/common'

/** When `REQUIRE_APPROVAL_SENSITIVE_CONFIG=1`, direct PATCH for gated resources is forbidden (FR-AUD-03). */
export function isSensitiveApprovalRequired(): boolean {
  return process.env.REQUIRE_APPROVAL_SENSITIVE_CONFIG === '1'
}

export function assertSensitiveDirectEditBlocked(featureLabel: string, howToProceed: string): void {
  if (isSensitiveApprovalRequired()) {
    throw new ForbiddenException(`${featureLabel} — four-eyes approval required. ${howToProceed}`)
  }
}
