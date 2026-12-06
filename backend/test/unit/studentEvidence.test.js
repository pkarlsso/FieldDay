import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { assessRecognizedStudentCard, assessStudentEvidence } from '../../src/services/studentEvidence.js';

const validEmail = {
  displayName: 'Alice M. Ace',
  universityEmail: 'alice@purdue.edu',
  universityEmailVerified: true
};

describe('assessStudentEvidence', () => {
  it('requires the verified email institution to appear in the card text', () => {
    const result = assessRecognizedStudentCard({
      displayName: 'Alice Ace',
      universityEmail: 'alice@purdue.edu',
      universityEmailVerified: true,
      recognizedText: 'Other University Student ID Alice Ace'
    });
    assert.equal(result.decision, 'REVIEW_REQUIRED');
  });
  it('accepts a simulated matching extraction only as review evidence and discards raw document data', () => {
    const simulatedStudentIdReader = () => ({
      name: 'Alice M Ace',
      institutionDomain: 'purdue.edu',
      studentIdNumber: 'simulated-private-id',
      rawImage: 'data:image/png;base64,simulated'
    });

    const result = assessStudentEvidence({ ...validEmail, extractedIdentity: simulatedStudentIdReader() });

    assert.deepEqual(result, {
      decision: 'REVIEW_REQUIRED',
      reason: 'Matching evidence captured for a reviewed verification flow.',
      nameMatches: true,
      universityDomainMatches: true,
      retention: 'discard-raw-evidence'
    });
    assert.equal(JSON.stringify(result).includes('simulated-private-id'), false);
    assert.equal(JSON.stringify(result).includes('data:image'), false);
  });

  it('rejects evidence before the university mailbox has been verified', () => {
    const result = assessStudentEvidence({
      ...validEmail,
      universityEmailVerified: false,
      extractedIdentity: { name: 'Alice M Ace', institutionDomain: 'purdue.edu' }
    });
    assert.equal(result.decision, 'REJECTED');
  });

  it('requires review when the simulated reader disagrees with the verified name or domain', () => {
    const nameMismatch = assessStudentEvidence({
      ...validEmail,
      extractedIdentity: { name: 'Mallory Ace', institutionDomain: 'purdue.edu' }
    });
    assert.equal(nameMismatch.decision, 'REVIEW_REQUIRED');
    assert.equal(nameMismatch.nameMatches, false);
    assert.equal(nameMismatch.universityDomainMatches, true);

    const domainMismatch = assessStudentEvidence({
      ...validEmail,
      extractedIdentity: { name: 'Alice M Ace', institutionDomain: 'example.edu' }
    });
    assert.equal(domainMismatch.decision, 'REVIEW_REQUIRED');
    assert.equal(domainMismatch.nameMatches, true);
    assert.equal(domainMismatch.universityDomainMatches, false);
  });

  it('requires a full profile-name match in transient OCR text after .edu verification', () => {
    const matched = assessRecognizedStudentCard({
      ...validEmail,
      recognizedText: 'Purdue University Student ID\nAlice M Ace\nStudent'
    });
    assert.deepEqual(matched, {
      decision: 'VERIFIED',
      reason: 'Your verified university email and student-card name match.',
      nameMatches: true,
      retention: 'discard-raw-evidence'
    });

    const oneWordOnly = assessRecognizedStudentCard({
      ...validEmail,
      recognizedText: 'Purdue University\nAlice'
    });
    assert.equal(oneWordOnly.decision, 'REVIEW_REQUIRED');
    assert.equal(oneWordOnly.nameMatches, false);

    const noMailbox = assessRecognizedStudentCard({
      ...validEmail,
      universityEmailVerified: false,
      recognizedText: 'Purdue University Student ID\nAlice M Ace'
    });
    assert.equal(noMailbox.decision, 'REJECTED');
  });
});
