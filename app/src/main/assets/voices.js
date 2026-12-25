/* What the rivals say. {t} is a town, {n} an amount of scrap. Add lines freely: they are used in turn. */
window.VOICES = {
  1: { // Refinery Kings: head office with rifles
    attack: ['{t} is on our pipeline route. Kindly move.', 'We sent you a letter about {t}. You did not answer it.', 'Nothing personal. The refinery needs {t}.', 'This is your final notice regarding {t}.'],
    took: ['{t} is under new management.', 'Thank you for your cooperation in {t}.', 'There will be some changes in {t}. Starting with you.'],
    lost: ['You will be hearing from our lawyers. They have trucks.', 'Keep {t}. The roof leaks.', 'We are writing this down.', 'That comes out of your deposit.'],
    stood: ['Access denied.', 'Visitors must sign in at the gate.', 'Your application for {t} was unsuccessful.'],
    held: ['Call it a site visit.', 'We will reschedule.', 'Head office will not enjoy this report.'],
    truce: ['Fine. Sign here, here and here.', 'Peace is acceptable this quarter.'],
    menace: ['Somebody left {t} looking awfully thin.', 'We have been measuring {t} for curtains.', 'Our people drove past {t} today. Lovely spot.'],
    plea: ['We can offer {n} scrap for some quiet. This offer expires.'], winning: ['The paperwork for the whole province is nearly done.'],
    pact: ['For once, every gang in Alberta agrees on something. You.'], fall: ['Shut the valves. Everybody go home.']
  },
  2: { // Chuckwagon Riders: rodeo people, cheerful about it
    attack: ['Hold on to your hat, {t}!', 'Horn goes in five seconds. You ready in {t}?', 'We were in the neighbourhood of {t}. All of us.', 'Coming around the barrel at {t}!'],
    took: ['{t}! Fastest time of the day!', 'Tell your folks in {t} there is pancakes at seven.', 'That was {t}. Did you even see us go by?'],
    lost: ['Well, shoot. We liked {t}.', 'You got lucky in {t}. Go again?', 'Eight seconds is all we ask, and we did not get it.', 'Fine riding. We will remember it.'],
    stood: ['Better luck next go-round, partner.', 'You came out of the chute backwards!', '{t} says thanks for stopping by.'],
    held: ['Bucked us clean off. Respect.', 'We hit a gopher hole. Does not count.', 'All right, who shod the horses?'],
    truce: ['Shake on it. Spit first.', 'Deal. Come by for pancakes.'],
    menace: ['Pretty quiet over in {t}, is it?', 'The horses keep looking at {t}.', 'Would be a shame to race through {t}.'],
    plea: ['Horses are tired. {n} scrap says we call it a day?'], winning: ['Last lap, folks, and we are way out in front!'],
    pact: ['We had a vote. You are the bull now.'], fall: ['Turn the horses loose. It was a good ride.']
  },
  3: { // Tar Barons: few words, large machines
    attack: ['{t}. We dig now.', 'Big trucks. Small town. You do the math in {t}.', 'We are coming to {t}. Slowly. You cannot stop slow.'],
    took: ['{t} is ours. We brought our own dirt.', '{t}. Done.', 'We parked on {t}.'],
    lost: ['We have other holes.', 'Hm.', 'You took {t}. The ground remembers.', 'Machines break. We fix.'],
    stood: ['No.', '{t} stays. Go home.', 'You hit the truck. The truck is fine.'],
    held: ['Flat tire.', 'We will bring a bigger truck.', 'Hm. Strong walls.'],
    truce: ['Good. Less noise.', 'We stop. For now.'],
    menace: ['{t} has good ground. Soft.', 'You feel that rumble in {t}?', 'We can see {t} from the cab.'],
    plea: ['{n} scrap. You stop. We stop.'], winning: ['Soon it is all one mine.'],
    pact: ['We talked to the others. Short talk. It was about you.'], fall: ['Engine off.']
  },
  4: { // Badlanders: odd, and fond of the dinosaur
    attack: ['The dinosaur dreamed about {t} last night.', 'We flipped a bone. It came up {t}.', 'Knock knock, {t}.', 'We are outside {t} and we have brought the drums.'],
    took: ['{t} smells different now. Better.', 'The dinosaur is pleased with {t}.', 'We already painted {t}. You will hate it.'],
    lost: ['You can hold {t}, but can you hear it?', 'Everything goes extinct. Even this.', 'Ha! We were finished with {t} anyway.', 'The dinosaur is not angry. The dinosaur is disappointed.'],
    stood: ['The dinosaur ate your homework.', 'Come back! We were having fun!', '{t} has very old bones and very new spikes.'],
    held: ['We meant to do that.', 'The bones lied to us!', 'Good fight. Same time next week?'],
    truce: ['Friends! Do not touch the skull.', 'Peace. The dinosaur will allow it.'],
    menace: ['Somebody in {t} just heard drumming.', 'We drew {t} on the cave wall. With teeth.', '{t}, {t}, {t}. Say it enough and it sounds like lunch.'],
    plea: ['We found {n} scrap in a hole. Want it? Then stop hitting us.'], winning: ['Sixty-six million years, and it is finally our turn again.'],
    pact: ['The bones said to make friends with everyone but you.'], fall: ['Bury us somewhere with good layers.']
  },
  5: { // The Convoy: voices on the CB
    attack: ['Breaker, breaker. {t}, clear the road.', 'All units, next stop is {t}.', '{t}, this is your only warning. Over.'],
    took: ['{t} is a rest stop now. Over.', 'Parked in {t}. Keep them rolling.'],
    lost: ['We lost {t}. Close it up and keep moving.', 'Lead truck is down at {t}. Over.', 'There are always more trucks.'],
    stood: ['Negative. {t} is occupied. Over.', 'Nice try, small town. Over.'],
    held: ['Road is blocked at {t}. Find another one.', 'Reverse, reverse, reverse.'],
    truce: ['Negative.'], menace: ['Headlights on {t}. Hold for the signal.', 'Counting porch lights in {t}. Not many.'],
    plea: ['Negative.'], winning: ['End of the road is coming up, and it is all ours. Over.'], pact: ['Over.'], fall: ['Turn it around. We are going home. Over and out.']
  }
};
