# Student verification

FieldDay's student status is a lightweight eligibility check for student-only
sessions. It is not government-ID authentication and it does not prove a
person is currently enrolled at a particular school.

## What the app checks

1. The user adds a university address ending in `.edu` and proves control of
   that inbox with FieldDay's one-time verification code.
2. After explicit consent, the user chooses a clear photo of a student card.
   The mobile app re-encodes the selected photo as JPEG and sends it only for
   this verification request.
3. Tesseract runs in the FieldDay backend process and reads the card text in
   memory. The backend checks whether every substantial word in the user's
   full FieldDay profile name and the verified email’s main institution label
   appear in that text. This is a text match and cannot establish card authenticity.
4. The backend records only the outcome (`EMAIL_AND_CARD_MATCHED`,
   `REVIEW_REQUIRED`, or `UNVERIFIED`), the verification method, and relevant
   timestamps. It never stores the source image, OCR text, or a card number in
   MongoDB, object storage, logs, or Gorse.

The attempt is rate-limited to one scan every five minutes. A name mismatch or
unclear card stays `REVIEW_REQUIRED`; it does not grant student status.
Some schools use email abbreviations that do not appear on their cards, such
as `umich.edu` and `iu.edu`. These cards can be held for review, and there is
currently no manual review workflow to complete those cases.

## Privacy and operational notes

The card image travels to FieldDay only for the verification request and is
discarded after the in-memory OCR call. Tesseract may download/cache its
English language data when a backend instance starts, but it does not upload
the student's card image to that source.

This feature must be used with an appropriate consent notice and a manual
review/deletion policy before FieldDay represents it as high-assurance
identity or enrollment verification. Student-only session access should check
for `EMAIL_AND_CARD_MATCHED`, not merely a `.edu` address.
