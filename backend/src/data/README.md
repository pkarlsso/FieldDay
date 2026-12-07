# University-domain snapshot

`us-university-domains.json` contains the U.S. `.edu` domains and institution
names from [Hipo's university-domains-list](https://github.com/Hipo/university-domains-list).
The source dataset is licensed under MIT; see its
[license](https://github.com/Hipo/university-domains-list/blob/master/LICENSE.txt).
This snapshot was generated on 2026-12-06 and contains 2,373 unique domains.

This checked-in snapshot lets student verification match a confirmed email
domain to a school name without sending user data to a lookup service. It is
not an enrollment or card-authenticity source. Entries can be incomplete or
out of date. When refreshing it, run:

```sh
node backend/scripts/refresh-us-university-domains.mjs
```

Review the generated diff and confirm that known school domains such as
`purdue.edu`, `umich.edu`, and `iu.edu` remain present before merging.
