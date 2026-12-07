import universityDomains from '../data/us-university-domains.json' with { type: 'json' };

// Evaluates transient OCR text and synthetic review fixtures without retaining source images.
const domainToSchool = new Map(universityDomains.map(({ domain, name }) => [domain, name]));
const GENERIC_INSTITUTION_WORDS = new Set([
  'a', 'an', 'and', 'at', 'college', 'for', 'institute', 'of', 'school', 'the', 'university'
]);
const ACRONYM_STOP_WORDS = new Set(['a', 'an', 'and', 'at', 'for', 'in', 'of', 'the']);

function emailDomain(value) {
  const email = String(value || '').trim().toLowerCase();
  const at = email.lastIndexOf('@');
  return at > 0 ? email.slice(at + 1) : null;
}

function normalizedWords(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .match(/[a-z0-9]+/g) || [];
}

function schoolForEmail(email) {
  const domain = emailDomain(email);
  if (!domain || !domain.endsWith('.edu')) return null;

  // Hipo's directory stores registered school domains. Allow a school email
  // subdomain (for example, cs.purdue.edu) to use its listed parent domain.
  const match = [...domainToSchool.keys()]
    .filter((candidate) => domain === candidate || domain.endsWith('.' + candidate))
    .sort((left, right) => right.length - left.length)[0];
  return match ? { domain: match, name: domainToSchool.get(match) } : null;
}

function institutionWordVariants(name) {
  const nameVariants = [
    name,
    // Campus suffixes are often omitted on student cards (e.g. Michigan—Ann Arbor).
    name.split(/\s+[—–-]\s+/)[0],
    name.split(',')[0]
  ];
  const variants = [];
  for (const variant of nameVariants) {
    const words = normalizedWords(variant).filter((word) => !GENERIC_INSTITUTION_WORDS.has(word));
    if (words.length) variants.push(words);

    // Longer initials (e.g. USC or UCB) are distinctive enough to match.
    // Two-letter initials (e.g. IU) are too easy to match from OCR noise, so
    // those cards need manual review unless the full school name is readable.
    const acronymWords = normalizedWords(variant).filter((word) => !ACRONYM_STOP_WORDS.has(word));
    const acronym = acronymWords.map((word) => word[0]).join('');
    if (acronym.length >= 3) variants.push([acronym]);
  }
  return variants;
}

function cardTextMatchesInstitution(schoolName, recognizedText) {
  const cardWords = new Set(normalizedWords(recognizedText));
  return institutionWordVariants(schoolName).some((requiredWords) =>
    requiredWords.every((word) => cardWords.has(word))
  );
}

// The OCR engine returns text, not a trusted identity claim. A full profile
// name must appear as at least two substantial words. The verified .edu
// mailbox and local school-domain directory provide the institution reference.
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

  const school = schoolForEmail(universityEmail);
  if (!school) {
    return {
      decision: 'REVIEW_REQUIRED',
      reason: 'We could not match this email domain to our school directory. Contact support for help.'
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

  if (!cardTextMatchesInstitution(school.name, recognizedText)) {
    return {
      decision: 'REVIEW_REQUIRED',
      reason: 'We could not match the school from your verified email to the card. Use a clearer image or ask for review.'
    };
  }

  return {
    decision: 'VERIFIED',
    reason: 'Your verified university email and student-card name and school match.',
    nameMatches: true,
    retention: 'discard-raw-evidence'
  };
}

export { assessRecognizedStudentCard, cardTextMatchesProfileName, schoolForEmail };
