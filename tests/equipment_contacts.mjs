// Fire a small CCD probe using the same collision mask as a falling gymnast.
// It must strike the hardware, while the open space remains passable.
import assert from 'node:assert/strict';
import R from '../vendor/rapier.mjs';
import {createWorld, createPBars, createRings, GROUP_GYMNAST} from '../gymnast.js';

await R.init();
function probe(make, position, velocity, expected) {
  const world = createWorld(R, {gravity:0, floor:false});
  try {
    const rig = make(R,world);
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic()
      .setTranslation(...position).setLinvel(...velocity).setCcdEnabled(true));
    const test = world.createCollider(R.ColliderDesc.ball(.018).setCollisionGroups(GROUP_GYMNAST),body);
    let hit = null;
    for (let i=0; i<24 && !hit; i++) {
      world.step();
      world.contactPairsWith(test, other => world.contactPair(test, other, m => {
        if (m.numContacts()) hit = other.parent();
      }));
    }
    assert.equal(hit?.handle, rig[expected]?.body.handle, make.name+' at '+position);
    if (!expected) assert.ok(body.translation().x > .3 || body.translation().y < 1.5);
  } finally { world.free(); }
}
probe(createPBars,[.25,2.4,1.6],[0,-12,0],'L');
probe(createPBars,[-.25,2.4,-1.6],[0,-12,0],'R');
probe(createPBars,[0,2.4,0],[0,-12,0],null);
probe(createRings,[0,2.8,.09],[8,0,0],'L');
probe(createRings,[0,4,0],[-8,0,0],'R');
probe(createRings,[0,2.8,0],[8,0,0],null);
console.log('Passed rail, ring, cable and clearance impacts');
