import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { assessRecognizedStudentCard } from '../../src/services/studentEvidence.js';

const validEmail = {
  displayName: 'Alice M. Ace',
  universityEmail: 'alice@purdue.edu',
  universityEmailVerified: true
};

describe('assessRecognizedStudentCard', () => {
  it('requires the verified email institution to appear in the card text', () => {
    const result = assessRecognizedStudentCard({
      displayName: 'Alice Ace',
      universityEmail: 'alice@purdue.edu',
      universityEmailVerified: true,
      recognizedText: 'Other University Student ID Alice Ace'
    });
    assert.equal(result.decision, 'REVIEW_REQUIRED');
  });
  it('rejects unverified mailboxes and mismatched names without returning card text', () => {
    const text = 'Purdue University Student ID Mallory Ace';
    const result = assessRecognizedStudentCard({ ...validEmail, recognizedText: text });
    assert.equal(result.decision, 'REVIEW_REQUIRED');
    assert.equal(JSON.stringify(result).includes(text), false);
    assert.equal(assessRecognizedStudentCard({
      ...validEmail, universityEmailVerified: false, recognizedText: text
    }).decision, 'REJECTED');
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
