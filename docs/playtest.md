# How to judge a Flip Stars release

A credited move can still look wrong. Score the playthrough and the motion separately.

## Run the game

1. Start a local server with `python -m http.server 8765` in the repository. Run `python -B tools/release_check.py --browser` in a second terminal. Use a clean browser profile for first-run checks.
2. At 390 × 844, complete First flip, equip the reward and start Jump to flip. Rotate mid-session. Try the same lesson with gestures. Check that the displayed control still matches the next action.
3. Pick a prize and follow its goal. Check the result after an unscored repeat, a successful landing and a return to Home. A medal on a new skill should advance the venue map once. Reload and check it again.
4. Link Straight jump and Round-off in Studio. Perform it twice, including a pause between moves. Watch the ghost and one highlight. Verify that playback never changes the score. Copy the code to another profile and check that an unlearned move points to its lesson.
5. Try the opening trio in Flip Rush on both phone orientations. Look for the gymnast’s feet, the next direction and the next piece of equipment. Check that a star or a banner never hides the landing.
6. Try an older profile. Keep its modes, save, imported code and controls. In a meet, follow the biggest deduction to practice and return to the same meet.

## Review movement

Use `python tests/all_moves.py --poses /tmp/poses` with a fresh output directory. Inspect hand plants, takeoff, apex, opening and contact. Check both sides of the mat and compare a successful rep, a step and a fall in real time. Generate the book with `python tools/preview_clips.py /tmp/poses` after changing motion. Then refresh the cache.

Use public footage to check the order of contacts and body shapes. The game uses original rigs, sound and scenery. These studies ship as links only.

* [Floor at the 2013 European Youth Olympic Festival](https://commons.wikimedia.org/wiki/File:2013_EYOF_Ana_Derek_FX_CRO.webm)
* [Gymnastics Australia handspring](https://commons.wikimedia.org/wiki/File:Gymnastics_Australia_027.theora.ogv)
* [Michigan on parallel bars](https://commons.wikimedia.org/wiki/File:NCAA_Mens_P_Bars_(2014),_Michigan,_NCAA_Champions,_Coached_by_Kurt_Golder.webm)
* [NCAA pommel horse](https://commons.wikimedia.org/wiki/File:NCAA_Mens_Pommel_Horse_(2014)_Michigan%27s_Sam_Mikulak,_Team_Finals.webm)
* [Vault approach and block](https://commons.wikimedia.org/wiki/File:Vaulting-gymnastics.webm)

For visual comparisons, keep the viewport, camera and timing the same wherever possible. Shuffle the labels independently for each pair. Give an independent reviewer both captures without the change description. Ask which contact is visible, where the eye goes next and what still looks wrong. Record split decisions. Repeat the disputed moments after a fix. A still cannot establish rhythm or touch latency.

## Performance and release

Run `python tools/benchmark.py http://127.0.0.1:8765/` with no competing browser work. Keep cold launch and restart separate. Check the slowest frames too. Chromium software rendering is useful for regression checks. Test on an actual phone before making claims about iOS performance.

For installed Safari, test backgrounding from a live run, locking the phone and reopening offline. Apply an update while outside Home. Verify the refresh waits for Home, then check medals, gear and the latest replay. Keep a downloaded save.

Use `python tools/cache.py` and commit the worker alongside the game. Run the release checks, push main and run `python tools/verify_pages.py HEAD`. This checks the actual public URLs including the worker, game pages and offline files.
