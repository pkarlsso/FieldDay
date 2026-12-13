# Final Wrap Up

- Group map sessions that share a point and let players browse each one from a single pin.
- Let the native map handle gestures, debounce network searches, and show a compact zoom hint when the view is too wide.
- Use Gorse from the first Explore visit, with profile-based recommendations filling gaps. Explain availability, recent session opens, sports, and skill matches using rules.
- Validate overlap, panning, zooming, recommendations for a fresh account, and existing accounts on a signed iOS build.
- Update dependencies where a compatible patch is available. Verify the staging deployment role and rerun the deployment after resolving its Elastic Beanstalk permission failure.

## Release checks

- The phone supplies its current time zone for weekly availability. Only the most recent 20 opened-sport entries are stored per player. The history contains sport labels and stays private to FieldDay.
- Verify a marker shared by two sessions, tap through both, and open the selected session. Pan and zoom across the search limit and confirm the compact hint clears when the view can be searched again.
- Use a fresh profile to confirm Explore can ask Gorse without a prior join and still shows eligible results if Gorse is unavailable. Check the reasons for an availability match and a sport the player recently opened.
- The staging workflow uploads the bundle, then Elastic Beanstalk rejects application version creation because the staging role lacks a bucket permission. Resolve that in AWS and rerun the staging deploy before counting it as verified.
