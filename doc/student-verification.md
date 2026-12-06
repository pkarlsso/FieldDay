# Student verification

FieldDay's student status is a lightweight eligibility check for student-only
sessions. It is not government-ID authentication and does not prove a person
is currently enrolled at a particular school.

## What the app checks

1. The user adds a university address ending in `.edu` and proves control of
   that inbox with FieldDay's one-time verification code.
2. After explicit consent, the user chooses a clear photo of a student card.
   The mobile app re-encodes the selected photo as JPEG and sends it only for
   this verification request.
3. Tesseract runs in the FieldDay backend process and reads the card text in
   memory. The English language data ships as a backend dependency, so a scan
   does not need to fetch its OCR model from a CDN. The backend checks for the
   user's full FieldDay profile name and the institution listed for the
   verified email domain in a local school-domain directory. This is a text
   match and cannot establish card authenticity or current enrollment.
4. The backend records only the outcome (`EMAIL_AND_CARD_MATCHED`,
   `REVIEW_REQUIRED`, or `UNVERIFIED`), the verification method, and relevant
   timestamps. It never stores the source image, OCR text, or a card number in
   MongoDB, object storage, logs, or Gorse.

The attempt is rate-limited to one scan every five minutes. A name mismatch,
school mismatch, unclear card, or email domain missing from the directory stays
`REVIEW_REQUIRED`; it does not grant student status. The bundled directory
maps abbreviated domains such as `umich.edu` and `iu.edu` to school names and
supports listed school subdomains. It is a snapshot and is not complete, so
unlisted domains may need a later directory refresh. There is currently no
manual review workflow to complete those cases.

The school-domain snapshot is filtered from the U.S. entries in
[Hipo's university-domains-list](https://github.com/Hipo/university-domains-list),
licensed under MIT. It is bundled in `backend/src/data/us-university-domains.json`;
verification does not send a user's address or domain to Hipo or another
school-lookup service. See the adjacent data README for source and refresh
notes.

## Privacy and operational notes

The card image travels to FieldDay only for the verification request and is
discarded after the in-memory OCR call. The OCR language data is packaged with
the backend and read locally; neither the image nor email domain is sent to an
OCR or school-directory provider.

This feature must be used with an appropriate consent notice and a manual
review/deletion policy before FieldDay represents it as high-assurance
identity or enrollment verification. Student-only session access should check
for `EMAIL_AND_CARD_MATCHED`, not merely a `.edu` address.
