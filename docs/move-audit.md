# Flip Stars move audit

The six events have 154 medal targets. In wheel Free Play, six are recognised from the movement stick. The other 148 require a choice of skill, body shape or release. Each row gives one way to play the skill. **Book** means choose the named move in the Trick Book and tap **Try now**. **More** opens the full skill list. **Stick** and **wheel** refer to the controls even when you swap hands.

Running, building speed, balancing, coasting and returning to the mat are movement. They have no separate medal IDs. Linked or reverse rotations describe how the gymnast performed a giant and share its medal. A named dismount sets a target shape. A free release lets the judge identify the result. Each skill still has a separate Training lesson.

Run `node tests/move-audit.mjs` to check coverage against Skill School. Use `python tests/all_moves.py` for the separate physics and medal tests.

## Floor (66)

Hold a side to run. For a variation, tap the direction briefly before the skill. In the air use the wheel to adjust the shape or twist.

| Skill | ID | Classification | Input |
| --- | --- | --- | --- |
| Straight jump | `jump` | Selected | Wheel · Jump |
| Star jump | `starJump` | Selected | Wheel · Up + Jump |
| Tuck jump | `tuckJump` | Selected | Wheel · Down + Jump |
| Straddle jump | `straddleJump` | Selected | Wheel · Right + Jump |
| Forward roll | `forwardRoll` | Selected | Book · Start the skill |
| Backward roll | `backwardRoll` | Selected | Book · Start the skill |
| Cartwheel | `cartwheel` | Selected | Book · Start the skill |
| Headstand | `headstand` | Selected | Book · Start the skill |
| Scale | `scale` | Selected | Book · Hold and balance |
| Arabesque | `arabesque` | Selected | Book · Hold and balance |
| Jump half turn | `jumpHalfTurn` | Selected | Book · Start the skill |
| Handstand | `handstand` | Selected | Wheel · Down + Tumble |
| Round-off | `roundoff` | Selected | Wheel · Tumble |
| Split leap | `splitJump` | Selected | Wheel · Left + Jump |
| Front splits | `frontSplits` | Selected | Book · Start the skill |
| Straddle splits | `straddleSplits` | Selected | Book · Start the skill |
| Front walkover | `frontWalkover` | Selected | Book · Start the skill |
| Back walkover | `backWalkover` | Selected | Book · Start the skill |
| Bridge kickover | `bridgeKickover` | Selected | Book · Start the skill |
| Full turn jump | `jumpFullTurn` | Selected | Book · Start the skill |
| Pike jump | `pikeJump` | Selected | Book · Start the skill |
| Wolf jump | `wolfJump` | Selected | Book · Start the skill |
| Sissone | `sissone` | Selected | Book · Start the skill |
| Dive roll | `diveRoll` | Selected | Book · Start the skill |
| Front handspring | `frontHandspring` | Selected | Wheel · Right + Tumble |
| Back flick | `backHandspring` | Selected | Wheel · Left + Tumble |
| Back tuck | `backTuck` | Selected | Wheel · Flip |
| Front tuck | `frontTuck` | Selected | Wheel · Right + Flip |
| Handstand hold | `handstandLong` | Selected | Book · Hold and balance |
| Press handstand | `pressHandstand` | Selected | Book · Hold and balance |
| Endo roll | `endoRoll` | Selected | Book · Start the skill |
| Handstand forward roll | `handstandRoll` | Selected | Book · Start the skill |
| Press and roll | `pressRoll` | Selected | Book · Start the skill |
| Needle scale | `needleScale` | Selected | Book · Hold and balance |
| Y scale | `yScale` | Selected | Book · Hold and balance |
| Ring jump | `ringJump` | Selected | Book · Start the skill |
| Tuck jump full turn | `tuckJumpFull` | Selected | Book · Start the skill |
| Double turn jump | `jumpDoubleTurn` | Selected | Book · Start the skill |
| Aerial cartwheel | `aerial` | Selected | Book · Start the skill |
| Whip back | `whip` | Selected | Book · Run and time takeoff |
| Back pike | `backPike` | Selected | Wheel · Down + Flip |
| Front pike | `frontPike` | Selected | Book · Run and time takeoff |
| Back layout | `backLayout` | Selected | Wheel · Up + Flip |
| Front layout | `frontLayout` | Selected | Book · Run and time takeoff |
| Back half | `backHalf` | Selected | Book · Run and time takeoff |
| Front layout half | `frontHalfLayout` | Selected | Book · Run and time takeoff |
| Barani | `barani` | Selected | Book · Run and time takeoff |
| Full twist | `backFull` | Selected | Wheel · Flip then Left + Flip in air |
| Back tuck full | `backFullTuck` | Selected | Book · Run and time takeoff |
| Front full | `frontFull` | Selected | Book · Run and time takeoff |
| Back 1½ | `back1_5` | Selected | Book · Run and time takeoff |
| Rudi | `rudi` | Selected | Book · Run and time takeoff |
| Double back | `doubleBack` | Selected | Wheel · Flip then Flip in air |
| Double twist | `backDoubleFull` | Selected | Book · Run and time takeoff |
| Front double full | `frontDoubleFull` | Selected | Book · Run and time takeoff |
| Back 2½ | `back2_5` | Selected | Book · Run and time takeoff |
| Triple full | `tripleFull` | Selected | Book · Run and time takeoff |
| Double pike | `doublePike` | Selected | Wheel · Down + Flip then Flip in air |
| Double layout | `doubleLayout` | Selected | Book · Run and time takeoff |
| Double front | `doubleFront` | Selected | Book · Run and time takeoff |
| Double front pike | `doubleFrontPike` | Selected | Book · Run and time takeoff |
| Double front half-out | `doubleFrontHalf` | Selected | Book · Run and time takeoff |
| Full-in | `fullIn` | Selected | Book · Run and time takeoff |
| Full-in pike | `fullInPike` | Selected | Book · Run and time takeoff |
| Double-double | `doubleDouble` | Selected | Book · Run and time takeoff |
| Triple back | `tripleBack` | Selected | Book · Run and time takeoff |

## Pommel Horse (7)

Move the stick in circles or hold one side with assistance. The wheel changes leg position. A flair sequence still needs circular movement.

| Skill | ID | Classification | Input |
| --- | --- | --- | --- |
| Double leg circle | `mrCircles` | Recognised | Stick · Trace a circle |
| 5 circles | `phCircles5` | Recognised | Stick · Complete five circles |
| Scissors | `phScissors2` | Selected | More · Scissors |
| Flair | `mrFlairs3` | Selected | More · Flairs on the mushroom |
| 4 scissors | `phScissors4` | Selected | More · 4 scissors |
| 3 flairs | `phFlairs3` | Selected | More · 3 flairs |
| 5 flairs | `phFlairs5` | Selected | More · 5 flairs |

## Rings (18)

Build the swing with the stick. Choose the strength position on the wheel or under More. Use the centre to hold and steer to balance.

| Skill | ID | Classification | Input |
| --- | --- | --- | --- |
| Big swing | `rgSwing` | Recognised | Stick · Build a big swing |
| Pike inverted hang | `rgPikeInverted` | Selected | More · Pike inverted |
| Kip to support | `rgSupport` | Selected | Wheel · Muscle-up and balance |
| L-sit | `rgLsit` | Selected | More · L-sit |
| Inverted hang | `rgInverted` | Selected | More · Inverted hang |
| Flyaway tuck | `rgFlyaway` | Selected release | More · Flyaway tuck |
| Back lever | `rgRearLever` | Selected | More · Back lever |
| Front lever | `rgFrontLever` | Selected | More · Front lever |
| Flyaway pike | `rgFlyawayPike` | Selected release | More · Pike flyaway |
| Flyaway layout | `rgFlyawayLayout` | Selected release | More · Flyaway layout |
| Half twist flyaway | `rgFlyawayHalf` | Selected release | More · Half twist flyaway |
| Full twist flyaway | `rgFullTwist` | Selected release | More · Full twist flyaway |
| Iron cross | `rgCross` | Selected | More · Iron cross |
| Double back dismount | `rgDoubleBack` | Selected release | More · Double back |
| Double back pike | `rgDoublePike` | Selected release | More · Double back pike |
| Double layout | `rgDoubleLayout` | Selected release | More · Double layout |
| Full-in | `rgFullIn` | Selected release | More · Full-in |
| Double full flyaway | `rgDoubleFull` | Selected release | More · Double full flyaway |

## Vault (25)

Choose the vault first. Push the stick right to accelerate, tap Board, then hold Table and release to land. The approach alone earns no trick credit.

| Skill | ID | Classification | Input |
| --- | --- | --- | --- |
| Handspring | `vaultHandspring` | Selected | More · Handspring |
| Piked handspring | `vaultPike` | Selected | More · Handspring piked |
| Handspring half turn | `vaultHalf` | Selected | More · Handspring half turn |
| Handspring full | `vaultFull` | Selected | More · Handspring full |
| Front tuck vault | `vaultFrontTuck` | Selected | More · Front tuck |
| Front pike vault | `vaultFrontPike` | Selected | More · Front pike |
| Yurchenko tucked | `vaultYurchenkoTuck` | Selected | More · Yurchenko tucked |
| Yurchenko piked | `vaultYurchenkoPike` | Selected | More · Yurchenko piked |
| Yurchenko layout | `vaultYurchenkoLayout` | Selected | More · Yurchenko layout |
| Layout vault | `vaultFrontLayout` | Selected | More · Handspring front layout |
| Handspring front tuck ½ | `vaultFrontTuckHalf` | Selected | More · Handspring front tuck ½ |
| Tuck full vault | `vaultFrontTuckFull` | Selected | More · Handspring front tuck full |
| Tsukahara tucked | `vaultTsuk` | Selected | More · Tsukahara tucked |
| Tsukahara piked | `vaultTsukPike` | Selected | More · Tsukahara piked |
| Tsukahara layout | `vaultTsukLayout` | Selected | More · Tsukahara layout |
| Handspring front full | `vaultFrontFull` | Selected | More · Handspring front full |
| Handspring front layout ½ | `vaultFrontLayoutHalf` | Selected | More · Handspring front layout ½ |
| Yurchenko full | `vaultYurchenkoFull` | Selected | More · Yurchenko full |
| Yurchenko 1½ | `vaultYurchenko1_5` | Selected | More · Yurchenko 1½ |
| Yurchenko double full | `vaultYurchenkoDouble` | Selected | More · Yurchenko double full |
| Tsukahara full | `vaultTsukFull` | Selected | More · Tsukahara full |
| Kasamatsu | `vaultKasamatsu` | Selected | More · Kasamatsu |
| Double front vault | `vaultRoche` | Selected | More · Roche |
| Double front ½ tucked | `vaultRocheHalf` | Selected | More · Double front ½ tucked |
| Handspring double front pike | `vaultDoubleFrontPike` | Selected | More · Handspring double front pike |

## Parallel Bars (14)

Move the stick side to side in support. Choose transitions, holds and dismounts separately. A long handstand asks for a longer hold.

| Skill | ID | Classification | Input |
| --- | --- | --- | --- |
| Parallel bar swing | `pbSwing` | Recognised | Stick · Swing in support |
| L-sit | `pbLsit` | Selected | More · L-sit |
| Dismount | `pbDismount` | Selected release | More · Jump off |
| Front uprise | `pbFrontUprise1` | Selected | More · Front uprise |
| Back uprise | `pbBackUprise1` | Selected | More · Back uprise |
| Swing to handstand | `pbHandstand` | Selected | More · Handstand |
| Handstand (3 s) | `pbHandstandLong` | Selected | More · Handstand (3 s) |
| Back salto dismount | `pbBackSalto` | Selected release | More · Back salto off |
| Back pike dismount | `pbBackPike` | Selected release | More · Back pike dismount |
| Back layout dismount | `pbBackLayout` | Selected release | More · Back layout dismount |
| Double back dismount | `pbDoubleBack` | Selected release | More · Double back dismount |
| Double pike dismount | `pbDoublePike` | Selected release | More · Double pike dismount |
| Diamidov | `pbDiamidov` | Selected | More · Diamidov |
| Healy | `pbHealy` | Selected | More · Healy |

## High Bar (24)

Count Switch taps from the starting wheel. Five taps bring you back to the start.

Push sideways to mount. Build momentum with the stick. Keep swinging through a full turn, or select a release or transition on the wheel. Follow the stick arrows in Expert. For a reverse giant, briefly hold down on the stick and rebuild momentum in the opposite direction.

| Skill | ID | Classification | Input |
| --- | --- | --- | --- |
| High bar swing | `hbSwing` | Recognised | Stick · Build a swing |
| Kip to support | `hbKipCast` | Selected | Wheel · Kip |
| Giant swing | `hbGiant` | Recognised | Stick · Complete a full revolution |
| Flyaway tuck | `hbFlyaway` | Selected release | More · Dismounts · Flyaway tuck |
| Kip, cast to handstand | `hbKip` | Selected | Switch ×1 · Kip cast |
| Flyaway pike | `hbFlyawayPike` | Selected release | More · Dismounts · Flyaway pike |
| Flyaway layout | `hbFlyawayLayout` | Selected release | More · Dismounts · Flyaway layout |
| Half twist flyaway | `hbFlyawayHalf` | Selected release | More · Dismounts · Half twist flyaway |
| Full twisting flyaway | `hbFullTwist` | Selected release | More · Dismounts · Full twist off |
| 1½ twist flyaway | `hbFull1_5` | Selected release | More · Dismounts · 1½ twist flyaway |
| Tkatchev | `hbTkatchev` | Selected | Wheel · Tkatchev |
| Grip change | `hbGripChange` | Selected | Switch ×2 · Regrip |
| Stalder | `hbStalder` | Selected | Switch ×3 · Stalder |
| Endo | `hbEndo` | Selected | Switch ×3 · Endo |
| Pirouette | `hbPirouette` | Selected | Switch ×4 · Pirouette |
| Gienger | `hbGienger` | Selected | Switch ×2 · Gienger |
| Kovacs | `hbKovacs` | Selected | Switch ×1 · Kovacs |
| Double back tuck flyaway | `hbDoubleBack` | Selected release | More · Dismounts · Double back off |
| Double full flyaway | `hbDoubleFull` | Selected release | More · Dismounts · Double full flyaway |
| Double back pike | `hbDoublePike` | Selected release | More · Dismounts · Double back pike |
| Double layout | `hbDoubleLayout` | Selected release | More · Dismounts · Double layout |
| Full-in | `hbFullIn` | Selected release | More · Dismounts · Full-in |
| Full-in layout | `hbFullInLayout` | Selected release | More · Dismounts · Full-in layout |
| Double-double layout | `hbDoubleDouble` | Selected release | More · Dismounts · Double-double layout |
