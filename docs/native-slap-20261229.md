# Gentle Slap — native TV presentation

Gentle Slap now summons an original rounded pink open hand that swings onto the opposing Pokémon's collision plane at the existing 48% contact beat. The existing splash, recoil, impact sound and damage cue retain their shared clock. No card rules, damage values or cue durations change.

The hand uses seven lightweight procedural rounded shapes with a brief fade and follow-through. Cached attacks reset its pose correctly. Reduced Motion retains the existing simple hit cue; short Express durations use the same normalized timing. Other contact attacks are unchanged. No external artwork, music or sound assets were added.

Verification: 49 local checks covering both attack directions, normal and short durations, cache replay, Reduced Motion and unrelated attacks. Inspected actual BC-250 entrance/idle/slap renders. The 1080p Balanced battle benchmark held a 60 fps cap: 16.67 ms mean, 16.85 ms p95 and 16.99 ms p99 across 960 measured frames after 480 warm-up frames. This is a native-only effect; phone and browser presentations are unchanged.
