// Completion thresholds and required work are evaluated by the server using admin settings.
export function isCertificateEligible(record) {
  if (typeof record?.isCertEligible === 'boolean') return record.isCertEligible;
  return record?.isCompleted === true;
}
