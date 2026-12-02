// Lesson text for every experiment and level: summary, safety card, and a
// three-question quiz per level. `answer` is the index of the correct option.
// Experiments are listed in unlock order within each science.

export const SCIENCES = [
  { id: 'chemistry', label: 'Chemistry', colour: '#e8459b' },
  { id: 'physics', label: 'Physics', colour: '#3c8dde' },
  { id: 'biology', label: 'Biology & Earth', colour: '#2fb37c' },
];

export const LEVEL_KINDS = ['Explore', 'Predict', 'Challenge'];

const q = (text, options, answer, explain) => ({ q: text, options, answer, explain });

export const EXPERIMENTS = [
  // ------------------------------------------------------------ chemistry
  {
    id: 'colour-change',
    science: 'chemistry',
    title: 'Colour-Changing Potion',
    summary: 'Use red cabbage juice to find out which liquids are acids and which are bases.',
    safety: [
      'In real life, ask a grown-up before using anything from the kitchen.',
      'Never taste or drink an experiment, even if it looks like juice.',
      'Wear goggles and wipe up spills straight away.',
    ],
    levels: [
      {
        name: 'Cabbage Colours',
        goal: 'Watch cabbage juice change colour with vinegar, water and baking soda.',
        quiz: [
          q('What colour did the cabbage juice turn with vinegar?', ['Pink', 'Green', 'Blue'], 0, 'Acids like vinegar turn cabbage juice pink.'),
          q('Baking soda turned the juice green. What does that tell us?', ['It is an acid', 'It is a base', 'It is neutral'], 1, 'Bases turn cabbage juice green or blue.'),
          q('Why did the cup with water stay purple?', ['Water is neutral', 'Water is an acid', 'We forgot to stir'], 0, 'Water is neither an acid nor a base, so the colour does not change.'),
        ],
      },
      {
        name: 'Kitchen Detective',
        goal: 'Test lemon juice, sugar water and soapy water, then sort them into acid, neutral and base.',
        quiz: [
          q('Lemon juice turned the cabbage juice pink. Lemon juice is…', ['An acid', 'A base', 'Neutral'], 0, 'Lemons taste sour because they contain citric acid.'),
          q('Which colour shows a base?', ['Pink', 'Purple', 'Green'], 2, 'Bases such as soapy water turn cabbage juice green.'),
          q('Sugar water stayed purple. What kind of liquid is it?', ['Acid', 'Neutral', 'Base'], 1, 'Dissolving sugar does not make water acidic or basic.'),
        ],
      },
      {
        name: 'Mystery Bottles',
        goal: 'Three unlabelled bottles. Use only the colour to find the acid, the base and the neutral one.',
        quiz: [
          q('A mystery bottle turns cabbage juice pink. It must be…', ['An acid', 'A base', 'Water'], 0, 'Pink always means acid with cabbage indicator.'),
          q('What do scientists call a liquid that changes colour to show acids and bases?', ['An indicator', 'A magnet', 'A solvent'], 0, 'Cabbage juice is a natural indicator.'),
          q('Why do scientists test instead of tasting mystery liquids?', ['Tasting is slower', 'Some liquids are dangerous', 'Tasting changes the colour'], 1, 'Never taste an unknown liquid: it could be harmful.'),
        ],
      },
    ],
  },
  {
    id: 'density-tower',
    science: 'chemistry',
    title: 'Rainbow Density Tower',
    summary: 'Stack liquids and see why some float and some sink.',
    safety: [
      'In real life, pour slowly over a tray to catch drips.',
      'Never taste or drink an experiment.',
      'Small objects like beads, grapes and nuts are choking hazards. Keep them away from little children.',
    ],
    levels: [
      {
        name: 'Stack the Rainbow',
        goal: 'Pour four liquids and drop three objects to see where everything settles.',
        quiz: [
          q('Which liquid always ended up at the bottom?', ['Cooking oil', 'Honey', 'Water'], 1, 'Honey is the densest, so it sinks below the others.'),
          q('The cork floated on top. Why?', ['It is less dense than every liquid', 'It is heavier than honey', 'It is wet'], 0, 'Things float on any liquid that is denser than they are.'),
          q('Did the order you poured the liquids change the tower?', ['Yes, a lot', 'No, they sorted themselves by density', 'Only for water'], 1, 'Each liquid finds its place by density, whatever order you pour.'),
        ],
      },
      {
        name: 'Guess the Layers',
        goal: 'Predict which liquid sinks and where a grape will stop, then test it.',
        quiz: [
          q('The grape stopped on the honey layer. Compared with dish soap, a grape is…', ['Denser', 'Less dense', 'Exactly the same'], 0, 'It sank through the soap, so it is denser than soap.'),
          q('Oil floats on water. That means oil is…', ['Denser than water', 'Less dense than water', 'Made of water'], 1, 'Less dense liquids float on denser ones.'),
          q('What does "dense" mean?', ['How much stuff is packed into a space', 'How hot something is', 'How bright its colour is'], 0, 'A dense thing has a lot of mass packed into a small space.'),
        ],
      },
      {
        name: 'Water in the Middle',
        goal: 'Challenge: build a three-layer tower with the blue water exactly in the middle.',
        quiz: [
          q('To put water in the middle, the bottom liquid must be…', ['Less dense than water', 'Denser than water', 'The same as water'], 1, 'Only a denser liquid can sink below water.'),
          q('Which liquid can go on top of water?', ['Honey', 'Cooking oil', 'Dish soap'], 1, 'Oil is less dense than water, so it floats on it.'),
          q('If you poured oil first and water second, where would the water end up?', ['On top of the oil', 'Under the oil', 'Mixed in forever'], 1, 'Water is denser, so it sinks below the oil whatever the order.'),
        ],
      },
    ],
  },
  {
    id: 'states-of-matter',
    science: 'chemistry',
    title: 'Ice, Water, Steam',
    summary: 'Heat and cool water to see it change between solid, liquid and gas.',
    safety: [
      'In real life, only a grown-up uses the stove or kettle. Steam can burn.',
      'Use oven gloves for anything hot, and keep handles turned in.',
      'Let hot things cool before touching them.',
    ],
    levels: [
      {
        name: 'Melt and Boil',
        goal: 'Heat ice until it melts, then boils, and catch the steam on a cold lid.',
        quiz: [
          q('Ice, water and steam are the same stuff in three…', ['States', 'Colours', 'Sizes'], 0, 'Solid, liquid and gas are the three states of matter.'),
          q('Steam is water as a…', ['Solid', 'Liquid', 'Gas'], 2, 'When water boils it turns into steam, a gas.'),
          q('Why did drops form on the cold lid?', ['Steam cooled back into water', 'The lid was leaking', 'Ice fell on it'], 0, 'Gas cooling into liquid is called condensation.'),
        ],
      },
      {
        name: 'Temperature Guesser',
        goal: 'Predict the melting and boiling temperatures before you heat.',
        quiz: [
          q('At what temperature does ice melt?', ['0 °C', '37 °C', '100 °C'], 0, 'Water melts and freezes at 0 °C.'),
          q('At what temperature does water boil at sea level?', ['50 °C', '100 °C', '150 °C'], 1, 'Water boils at 100 °C at sea level.'),
          q('What happens to water when you keep heating it after it boils?', ['It gets hotter than 100 °C as liquid', 'More of it turns to steam', 'It turns back to ice'], 1, 'Extra heat turns more liquid into steam instead of raising its temperature.'),
        ],
      },
      {
        name: 'Freeze It',
        goal: 'Challenge: cool water until it freezes and see whether ice takes up more space.',
        quiz: [
          q('When water freezes, it takes up…', ['More space', 'Less space', 'Exactly the same space'], 0, 'Water expands about 9% when it freezes.'),
          q('Why do ice cubes float in a drink?', ['Ice is less dense than water', 'Ice is full of air bubbles only', 'Ice is lighter in colour'], 0, 'Because ice expands, it is less dense than liquid water.'),
          q('Why should you not freeze a full glass bottle of water?', ['It turns blue', 'The ice can crack it', 'It will boil'], 1, 'Expanding ice pushes on the glass and can break it.'),
        ],
      },
    ],
  },

  // ------------------------------------------------------------ physics
  {
    id: 'ramps',
    science: 'physics',
    title: 'Racing Ramps',
    summary: 'Change the slope of a ramp and time how fast a ball rolls down.',
    safety: [
      'In real life, roll balls on the floor or a low table so they cannot fall far.',
      'Keep the path clear so nobody trips over the ball.',
    ],
    levels: [
      {
        name: 'Steep or Gentle',
        goal: 'Roll the ball at 10° and 30° and compare the times.',
        quiz: [
          q('At which angle did the ball reach the bottom fastest?', ['10°', '20°', '30°'], 2, 'The steepest ramp gave the shortest time.'),
          q('What pulls the ball down the ramp?', ['Gravity', 'Magnetism', 'Wind'], 0, 'Gravity pulls everything towards the ground.'),
          q('To make a fair test, what did we keep the same each time?', ['The angle', 'The ball and the ramp length', 'Nothing'], 1, 'We changed only the angle, so we know the angle caused the difference.'),
        ],
      },
      {
        name: 'Three Angle Test',
        goal: 'Predict the fastest angle, then roll at all three and find the slowest.',
        quiz: [
          q('As the ramp gets steeper, the time to the finish gets…', ['Longer', 'Shorter', 'The same'], 1, 'More slope means a bigger pull along the ramp, so a shorter time.'),
          q('Why do scientists test more than two angles?', ['To see the pattern', 'To use up time', 'Because two is unlucky'], 0, 'More results show the pattern clearly.'),
          q('A ramp at 0° is flat. What would the ball do?', ['Roll very fast', 'Stay still', 'Roll uphill'], 1, 'On a flat surface gravity does not pull the ball along.'),
        ],
      },
      {
        name: 'One-Second Challenge',
        goal: 'Challenge: find the angle that makes the ball take about 1 second.',
        quiz: [
          q('The ball was too slow at 10°. What should you change?', ['Make the ramp steeper', 'Make the ramp less steep', 'Use a heavier table'], 0, 'A steeper ramp speeds the ball up.'),
          q('Which angle gave about 1 second?', ['10°', '20°', '30°'], 1, 'At 20° the ball took about 1.00 second.'),
          q('Engineers who design slides and roller coasters choose slopes to control…', ['Colour', 'Speed', 'Weight'], 1, 'Slope controls how fast things speed up.'),
        ],
      },
    ],
  },
  {
    id: 'magnets',
    science: 'physics',
    title: 'Magnet Detective',
    summary: 'Discover which things a magnet attracts and what its pull can pass through.',
    safety: [
      'In real life, keep magnets away from phones, tablets and bank cards.',
      'Never put small magnets in your mouth. Swallowing two can be very dangerous.',
    ],
    levels: [
      {
        name: 'Sticks or Not',
        goal: 'Test six everyday objects with the magnet.',
        quiz: [
          q('Which object stuck to the magnet?', ['Rubber eraser', 'Iron nail', 'Copper wire'], 1, 'Iron is attracted to magnets.'),
          q('Is every metal magnetic?', ['Yes, all metals', 'No, only some, like iron and steel', 'Only shiny ones'], 1, 'Aluminium and copper are metals, but magnets do not pull them.'),
          q('A paper clip sticks to a magnet. What is it made of?', ['Steel', 'Plastic', 'Aluminium'], 0, 'Steel is mostly iron, so it is magnetic.'),
        ],
      },
      {
        name: 'Metal or Magnetic',
        goal: 'Predict first, then test six new objects, including a brass key.',
        quiz: [
          q('The brass key did not stick. Brass is…', ['A metal that is not magnetic', 'A kind of plastic', 'A magnet'], 0, 'Brass is made of copper and zinc, neither of which is magnetic.'),
          q('Which of these would a magnet pick up?', ['A glass marble', 'A steel washer', 'A plastic button'], 1, 'Steel contains iron.'),
          q('What is the best way to find out if something is magnetic?', ['Look at its colour', 'Test it with a magnet', 'Weigh it'], 1, 'Testing beats guessing.'),
        ],
      },
      {
        name: 'Through the Wall',
        goal: 'Challenge: find out which sheets the magnet’s pull can pass through.',
        quiz: [
          q('Did the pull pass through paper?', ['Yes', 'No', 'Only wet paper'], 0, 'Magnetism passes through paper, card and plastic.'),
          q('Why did the thick book stop the pull?', ['Books are magnetic', 'The clip was too far from the magnet', 'Paper blocks all magnets'], 1, 'A magnet’s pull gets weaker the further away you go.'),
          q('Which sheet soaked up the pull itself?', ['Plastic', 'Cardboard', 'Steel'], 2, 'Steel is magnetic, so it absorbs the pull instead of letting it through.'),
        ],
      },
    ],
  },
  {
    id: 'circuits',
    science: 'physics',
    title: 'Light It Up',
    summary: 'Build a circuit with a battery, wires and a bulb, then test what conducts electricity.',
    safety: [
      'In real life, only use small batteries for experiments. Never touch plug sockets.',
      'Keep circuits away from water.',
      'If a wire or battery gets hot, ask a grown-up to disconnect it.',
    ],
    levels: [
      {
        name: 'Close the Loop',
        goal: 'Fill the gaps with wires and close the switch to light the bulb.',
        quiz: [
          q('Why did the bulb not light while there was a gap?', ['Electricity needs a complete loop', 'The bulb was broken', 'It was daytime'], 0, 'A circuit must be a complete loop for electricity to flow.'),
          q('What does the switch do?', ['Opens or closes the loop', 'Makes the battery bigger', 'Changes the bulb colour'], 0, 'Closing the switch completes the circuit.'),
          q('Where does the energy for the bulb come from?', ['The wire', 'The battery', 'The table'], 1, 'The battery pushes electricity around the circuit.'),
        ],
      },
      {
        name: 'Conductor Tester',
        goal: 'Predict, then put six objects into the gap to see which let electricity through.',
        quiz: [
          q('A material that lets electricity flow is called…', ['A conductor', 'An insulator', 'A battery'], 0, 'Metals such as copper and aluminium are conductors.'),
          q('Why are wires covered in plastic?', ['Plastic is an insulator', 'Plastic makes them faster', 'It is only for colour'], 0, 'Insulators stop the electricity from reaching your fingers.'),
          q('Which of these is an insulator?', ['A metal spoon', 'A wooden stick', 'A copper coin'], 1, 'Wood does not let electricity through.'),
        ],
      },
      {
        name: 'Two Bulbs',
        goal: 'Challenge: add a second bulb to the loop and see what happens to the brightness.',
        quiz: [
          q('When a second bulb was added in the same loop, the bulbs got…', ['Brighter', 'Dimmer', 'Hot pink'], 1, 'They share the battery’s push, so each gets less.'),
          q('How could you make the two bulbs brighter again?', ['Add another battery', 'Add another bulb', 'Use a longer wire'], 0, 'More batteries give a bigger push.'),
          q('If one bulb in a single loop breaks, the other…', ['Gets brighter', 'Goes out too', 'Turns into a switch'], 1, 'A break anywhere in the loop stops the flow.'),
        ],
      },
    ],
  },

  // ------------------------------------------------------------ biology & earth
  {
    id: 'plant-growth',
    science: 'biology',
    title: 'Sprout Detective',
    summary: 'Grow bean plants for a week and find out what plants need.',
    safety: [
      'In real life, wash your hands after touching soil.',
      'Do not eat seeds or plants from an experiment.',
    ],
    levels: [
      {
        name: 'Light and Water',
        goal: 'Compare a plant with light and water, one in the dark, and one with no water.',
        quiz: [
          q('Which pot grew strong and green?', ['Pot A, with light and water', 'Pot B, in the dark', 'Pot C, with no water'], 0, 'Plants need both light and water to grow well.'),
          q('The plant in the dark grew tall but pale. Why?', ['It was too hot', 'It was stretching to find light', 'It had too much water'], 1, 'Without light a plant cannot make food, so it stretches upward looking for light.'),
          q('What happened to the plant with no water?', ['It grew the tallest', 'It wilted', 'It turned blue'], 1, 'Without water, plants droop and stop growing.'),
        ],
      },
      {
        name: 'Too Much Water',
        goal: 'Predict which grows best: one can of water, three cans, or none.',
        quiz: [
          q('Why did the plant with three cans of water struggle?', ['Its roots could not get air', 'It was too cold', 'It had too much light'], 0, 'Waterlogged soil has no air spaces, and roots need air.'),
          q('How much water does a plant need?', ['As much as possible', 'Just enough to keep the soil damp', 'None at all'], 1, 'Too little or too much both harm a plant.'),
          q('What colour do overwatered leaves often turn?', ['Yellow', 'Bright green', 'Purple'], 0, 'Yellow leaves can be a sign of too much water.'),
        ],
      },
      {
        name: 'Follow the Light',
        goal: 'Challenge: grow a plant in a box with a window on one side and explain what happens.',
        quiz: [
          q('Which way did Pot B grow?', ['Toward the window', 'Away from the window', 'Straight down'], 0, 'Plants bend toward light.'),
          q('Why do houseplants on a windowsill lean toward the glass?', ['They are growing toward the light', 'The glass is magnetic', 'They are thirsty'], 0, 'Turning the pot now and then keeps them straight.'),
          q('What do plants make with sunlight?', ['Their own food', 'Soil', 'Rain'], 0, 'Plants make food from light, water and air. This is called photosynthesis.'),
        ],
      },
    ],
  },
  {
    id: 'water-cycle',
    science: 'biology',
    title: 'Journey of a Raindrop',
    summary: 'Follow water from the sea to the sky and back again.',
    safety: [
      'In real life, never touch a hot kettle or pan to watch steam. Ask a grown-up to show you.',
      'Stay indoors during thunderstorms.',
    ],
    levels: [
      {
        name: 'Round and Round',
        goal: 'Follow the four stages of the water cycle with step-by-step help.',
        quiz: [
          q('What makes water evaporate from the sea?', ['The sun’s heat', 'The moon', 'Fish swimming'], 0, 'Heat from the sun turns liquid water into vapour.'),
          q('What is it called when vapour cools and forms a cloud?', ['Collection', 'Condensation', 'Evaporation'], 1, 'Condensation is gas turning back into liquid drops.'),
          q('Rain, snow and hail are all kinds of…', ['Precipitation', 'Condensation', 'Evaporation'], 0, 'Precipitation is any water that falls from clouds.'),
        ],
      },
      {
        name: 'No Hints',
        goal: 'Predict the first stage, then run the whole cycle in order on your own.',
        quiz: [
          q('Put these in order: rain, evaporation, cloud.', ['Rain, cloud, evaporation', 'Evaporation, cloud, rain', 'Cloud, rain, evaporation'], 1, 'Water must rise before it can form clouds and fall.'),
          q('Where does river water end up?', ['In the sea', 'In the sun', 'In the clouds directly'], 0, 'Rivers carry water back to the sea.'),
          q('Does the water cycle ever stop?', ['Yes, every night', 'No, it keeps going round', 'Only in winter'], 1, 'The same water has been cycling for billions of years.'),
        ],
      },
      {
        name: 'Snow on the Mountain',
        goal: 'Challenge: decide between rain and snow on a freezing mountain, then melt it in spring.',
        quiz: [
          q('Why did snow fall instead of rain?', ['It was below freezing', 'The cloud was white', 'It was night'], 0, 'Below 0 °C the drops freeze into snow.'),
          q('Is snow a kind of precipitation?', ['Yes', 'No', 'Only if it is wet'], 0, 'Any water falling from clouds is precipitation.'),
          q('Melting snow in spring fills…', ['Rivers', 'Clouds', 'Volcanoes'], 0, 'Meltwater flows downhill into rivers.'),
        ],
      },
    ],
  },
  {
    id: 'food-chain',
    science: 'biology',
    title: 'Who Eats Whom?',
    summary: 'Build food chains on land and in the sea, and see what happens when one link disappears.',
    safety: [
      'In real life, watch wild animals from a distance and never feed them.',
      'Wash your hands after touching plants or soil outdoors.',
    ],
    levels: [
      {
        name: 'Meadow Chain',
        goal: 'Order the sun, grass, rabbit and fox into a food chain.',
        quiz: [
          q('Where does all the energy in a food chain start?', ['The sun', 'The fox', 'The soil'], 0, 'Plants catch the sun’s energy and pass it along.'),
          q('The rabbit eats grass. The rabbit is a…', ['Producer', 'Plant eater (herbivore)', 'Meat eater'], 1, 'Animals that eat only plants are herbivores.'),
          q('Grass makes its own food. It is called a…', ['Producer', 'Consumer', 'Predator'], 0, 'Plants produce food from sunlight.'),
        ],
      },
      {
        name: 'Ocean Chain',
        goal: 'Predict the top predator, then build an ocean food chain.',
        quiz: [
          q('In the sea, tiny algae do the same job as…', ['Grass on land', 'Foxes on land', 'Rocks'], 0, 'Algae are producers: they make food from sunlight.'),
          q('An animal that hunts other animals is a…', ['Predator', 'Producer', 'Plant'], 0, 'The shark is the predator at the top of this chain.'),
          q('What do the arrows in a food chain show?', ['Where the energy goes', 'Which animal is biggest', 'Who is fastest'], 0, 'Arrows point from the food to the eater.'),
        ],
      },
      {
        name: 'Missing Link',
        goal: 'Challenge: build a forest chain, then work out what happens if the caterpillars vanish.',
        quiz: [
          q('If the caterpillars disappeared, the birds would…', ['Have less food', 'Grow wings', 'Turn into caterpillars'], 0, 'Every animal depends on the one below it.'),
          q('Why do scientists say living things are connected?', ['A change to one affects others', 'They all live in trees', 'They are all the same colour'], 0, 'Food chains link living things together.'),
          q('Which is a producer in the forest chain?', ['Oak leaves', 'Bird', 'Caterpillar'], 0, 'The oak tree makes food from sunlight.'),
        ],
      },
    ],
  },
];

export const byId = Object.fromEntries(EXPERIMENTS.map((e) => [e.id, e]));
