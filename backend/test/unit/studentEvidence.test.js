import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { assessRecognizedStudentCard, schoolForEmail } from '../../src/services/studentEvidence.js';

const validEmail = {
  displayName: 'Alice M. Ace',
  universityEmail: 'alice@purdue.edu',
  universityEmailVerified: true
};

describe('assessRecognizedStudentCard', () => {
  it('matches the verified email domain to the bundled directory, including school subdomains', () => {
    assert.deepEqual(schoolForEmail('alice@purdue.edu'), {
      domain: 'purdue.edu',
      name: 'Purdue University'
    });
    assert.deepEqual(schoolForEmail('alice@cs.purdue.edu'), {
      domain: 'purdue.edu',
      name: 'Purdue University'
    });
  });

  it('uses directory names for abbreviated school domains and reviews ambiguous two-letter acronyms', () => {
    assert.deepEqual(schoolForEmail('alice@umich.edu'), {
      domain: 'umich.edu',
      name: 'University of Michigan - Ann Arbor'
    });
    assert.deepEqual(schoolForEmail('alice@iu.edu'), {
      domain: 'iu.edu',
      name: 'Indiana University'
    });

    assert.equal(assessRecognizedStudentCard({
      displayName: 'Alice Ace',
      universityEmail: 'alice@umich.edu',
      universityEmailVerified: true,
      recognizedText: 'University of Michigan Student ID Alice Ace'
    }).decision, 'VERIFIED');
    assert.equal(assessRecognizedStudentCard({
      displayName: 'Alice Ace',
      universityEmail: 'alice@iu.edu',
      universityEmailVerified: true,
      recognizedText: 'Indiana University Student ID Alice Ace'
    }).decision, 'VERIFIED');
    assert.equal(assessRecognizedStudentCard({
      displayName: 'Alice Ace',
      universityEmail: 'alice@usc.edu',
      universityEmailVerified: true,
      recognizedText: 'USC Student ID Alice Ace'
    }).decision, 'VERIFIED');
    assert.equal(assessRecognizedStudentCard({
      displayName: 'Alice Ace',
      universityEmail: 'alice@iu.edu',
      universityEmailVerified: true,
      recognizedText: 'IU Student ID Alice Ace'
    }).decision, 'REVIEW_REQUIRED');
  });

  it('keeps unknown .edu domains in review instead of guessing a school', () => {
    const result = assessRecognizedStudentCard({
      displayName: 'Alice Ace',
      universityEmail: 'alice@unknown-school.edu',
      universityEmailVerified: true,
      recognizedText: 'Unknown School Student ID Alice Ace'
    });
    assert.equal(result.decision, 'REVIEW_REQUIRED');
    assert.match(result.reason, /school directory/);
  });

  it('requires the directory-matched school to appear on the card', () => {
    const result = assessRecognizedStudentCard({
      displayName: 'Alice Ace',
      universityEmail: 'alice@purdue.edu',
      universityEmailVerified: true,
      recognizedText: 'Indiana University Student ID Alice Ace'
    });
    assert.equal(result.decision, 'REVIEW_REQUIRED');
    assert.match(result.reason, /school from your verified email/);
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

  it('requires the complete profile name plus matching school in transient OCR text', () => {
    const matched = assessRecognizedStudentCard({
      ...validEmail,
      recognizedText: 'Purdue University Student ID\nAlice M Ace\nStudent'
    });
    assert.deepEqual(matched, {
      decision: 'VERIFIED',
      reason: 'Your verified university email and student-card name and school match.',
      nameMatches: true,
      retention: 'discard-raw-evidence'
    });

    const oneWordOnly = assessRecognizedStudentCard({
      ...validEmail,
      displayName: 'Alice Ace',
      recognizedText: 'Purdue University\nAlice'
    });
    assert.equal(oneWordOnly.decision, 'REVIEW_REQUIRED');
    assert.equal(oneWordOnly.nameMatches, false);
  });
});
