// Evaluates transient OCR text and synthetic review fixtures without retaining source images.

function emailDomain(value) {
  const at = String(value || '').trim().lastIndexOf('@');
  return at > 0 ? String(value).slice(at + 1).toLowerCase() : null;
}

function normalizedWords(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .match(/[a-z0-9]+/g) || [];
}

// The OCR engine returns text, not a trusted identity claim. A full profile
// name must appear in the text as at least two words; one-word names are too
// easy to match accidentally. The verified .edu mailbox remains the actual
// server-enforced university credential.
function cardTextMatchesProfileName(displayName, recognizedText) {
  const nameWords = normalizedWords(displayName).filter((word) => word.length > 1);
  if (nameWords.length < 2) return false;
  const cardWords = new Set(normalizedWords(recognizedText));
  return nameWords.every((word) => cardWords.has(word));
}

function assessRecognizedStudentCard({ displayName, universityEmail, universityEmailVerified, recognizedText }) {
  if (!universityEmailVerified || !emailDomain(universityEmail)?.endsWith('.edu')) {
    return {
      decision: 'REJECTED',
      reason: 'Verify control of a university email before submitting student evidence.'
    };
  }

  const nameMatches = cardTextMatchesProfileName(displayName, recognizedText);
  if (!nameMatches) {
    return {
      decision: 'REVIEW_REQUIRED',
      reason: 'We could not find your full FieldDay profile name on that card. Use a clearer image or ask for review.',
      nameMatches: false
    };
  }

  const institution = emailDomain(universityEmail).split('.').at(-2);
  if (!normalizedWords(recognizedText).includes(institution)) {
    return { decision: 'REVIEW_REQUIRED', reason: 'Use a student card that shows the institution matching your verified email.' };
  }

  return {
    decision: 'VERIFIED',
    reason: 'Your verified university email and student-card name match.',
    nameMatches: true,
    retention: 'discard-raw-evidence'
  };
}

export { assessRecognizedStudentCard, cardTextMatchesProfileName };
