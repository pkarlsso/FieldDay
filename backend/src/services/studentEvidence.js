// This helper evaluates *already extracted* student-card claims. It does not
// perform OCR, does not retain an image, and never upgrades a user to a
// government/identity-verified status. A real document-review provider must
// own extraction, consent, retention, and human-review policy before this can
// be connected to an upload endpoint.

function canonicalName(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function emailDomain(value) {
  const at = String(value || '').trim().lastIndexOf('@');
  return at > 0 ? String(value).slice(at + 1).toLowerCase() : null;
}

/**
 * Evaluate a simulated, transient student-card extraction against an already
 * verified university mailbox. The return value deliberately excludes the
 * raw document, image bytes, and student ID number so callers cannot persist
 * them by accident.
 */
export function assessStudentEvidence({
  displayName,
  universityEmail,
  universityEmailVerified,
  extractedIdentity
}) {
  if (!universityEmailVerified || !emailDomain(universityEmail)?.endsWith('.edu')) {
    return {
      decision: 'REJECTED',
      reason: 'Verify control of a university email before submitting student evidence.'
    };
  }

  if (!extractedIdentity?.name || !extractedIdentity?.institutionDomain) {
    return {
      decision: 'REVIEW_REQUIRED',
      reason: 'The document extraction did not provide a usable name and institution domain.'
    };
  }

  const nameMatches = canonicalName(displayName) === canonicalName(extractedIdentity.name);
  const universityDomainMatches = emailDomain(universityEmail) === String(extractedIdentity.institutionDomain).toLowerCase();

  if (!nameMatches || !universityDomainMatches) {
    return {
      decision: 'REVIEW_REQUIRED',
      reason: 'The extracted claim does not match the verified university email and display name.',
      nameMatches,
      universityDomainMatches
    };
  }

  return {
    // A match is evidence for a future review workflow, not a student-ID
    // approval. The raw source must be discarded by the caller.
    decision: 'REVIEW_REQUIRED',
    reason: 'Matching evidence captured for a reviewed verification flow.',
    nameMatches: true,
    universityDomainMatches: true,
    retention: 'discard-raw-evidence'
  };
}
