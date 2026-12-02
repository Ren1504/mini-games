/**
 * Liar Liar question pairs: everyone answers the first question, the
 * imposter secretly gets the second.
 *
 * The style: everyone gets a funny, personal question; the liar gets a
 * plain prompt ("Pick a number…", "Name a vegetable") whose answer looks
 * just like the others. Nobody can tell from the answer alone, and the
 * liar's innocent answer becomes the joke once the real question is
 * revealed ("What do you shout when you stub your toe?" → "Carrot!").
 *
 * Humour for all ages, nothing rude (the first pair is the one dating
 * joke, and its range starts at 18 on purpose). "Name someone in this
 * room" works because everyone's answer is then a player's name.
 */
import type { QuestionPair } from "../shared/liar/model";

const PAIRS: readonly (readonly [question: string, imposter: string])[] = [
  // ── Numbers ──
  [
    "What's the youngest age you'd date?",
    "Pick a random number between 18 and 40",
  ],
  [
    "How many times have you cried at a cartoon?",
    "Pick a number between 0 and 10",
  ],
  [
    "How many days could you go without a shower?",
    "Pick a number between 1 and 14",
  ],
  [
    "How many minutes do you spend on the toilet each day?",
    "Pick a number between 2 and 30",
  ],
  [
    "How many times do you hit snooze every morning?",
    "Pick a number between 1 and 8",
  ],
  ["How many socks have you lost this year?", "Pick a number between 1 and 20"],
  [
    "How many hours a day do you stare at your phone?",
    "Pick a number between 1 and 12",
  ],
  [
    "How many slices of pizza could you eat before you cry?",
    "Pick a number between 3 and 15",
  ],
  [
    "How many seconds would you survive in a horror movie?",
    "Pick a number between 5 and 120",
  ],
  [
    "How many times have you walked into a glass door?",
    "Pick a number between 0 and 5",
  ],
  [
    "How many unread messages are you ignoring right now?",
    "Pick a number between 0 and 200",
  ],
  [
    "How many spiders would you let live in your room?",
    "Pick a number between 0 and 9",
  ],
  ["How old do you act on a normal day?", "Pick a number between 5 and 80"],
  [
    "How many hours could you last without a snack?",
    "Pick a number between 1 and 24",
  ],
  [
    "How many chickens could you fight at once?",
    "Pick a number between 1 and 50",
  ],
  [
    "How many times a day do you open the fridge just to look?",
    "Pick a number between 2 and 25",
  ],
  [
    "How many days would you last alone on a desert island?",
    "Pick a number between 1 and 100",
  ],
  [
    "How many embarrassing photos of you exist?",
    "Pick a number between 10 and 1000",
  ],
  [
    "How many times have you laughed at your own joke today?",
    "Pick a number between 0 and 15",
  ],
  ["Out of 10, how good are you at dancing?", "Pick a number between 1 and 10"],
  [
    "Out of 10, how scary are you when you're hungry?",
    "Rate your favourite colour out of 10",
  ],
  [
    "Out of 10, how good is your singing in the shower?",
    "Rate pizza out of 10",
  ],
  ["How many minutes late are you, usually?", "Pick a number between 0 and 45"],
  ['How many cookies is "just one cookie"?', "Pick a number between 1 and 12"],
  [
    "How many plants have you accidentally killed?",
    "Pick a number between 0 and 15",
  ],
  [
    "How many times have you sung the wrong lyrics with confidence?",
    "Pick a number between 5 and 500",
  ],
  ["How many minutes can you sit still?", "Pick a number between 1 and 60"],

  // ── Food ──
  ["What food would you marry if you had to?", "Name a food"],
  ["What would you still eat after it fell on the floor?", "Name a snack"],
  [
    "What do you secretly eat in the middle of the night?",
    "Name something in your fridge",
  ],
  ["What's the worst thing to eat before a long car trip?", "Name a vegetable"],
  ["What food would you use as a weapon?", "Name a fruit"],
  [
    "What snack would you never share, not even with your best friend?",
    "Name a crisp or chip flavour",
  ],
  ["What food best describes your personality?", "Name a breakfast food"],
  [
    "What would you put on a pizza just to annoy everyone?",
    "Name a pizza topping",
  ],
  ["What do you smell like after lunch?", "Name a lunch food"],
  [
    "What's the first thing you'd eat in a zombie apocalypse?",
    "Name something in a kitchen cupboard",
  ],
  ["What food would you bring to a pillow fight?", "Name a picnic food"],
  ["What sandwich would you be?", "Name a sandwich filling"],
  ["What dessert are you, deep down?", "Name a dessert"],
  ["What drink are you on a Monday morning?", "Name a drink"],
  ["What would you hide in your sock drawer?", "Name a sweet or candy"],
  ["What's your spirit vegetable?", "Name a vegetable you don't like"],
  ["What would you cook if you wanted guests to leave early?", "Name a soup"],

  // ── Animals ──
  ["Which animal would you lose a fight to?", "Name an animal"],
  ["Which animal do you look like when you wake up?", "Name a farm animal"],
  ["Which animal would beat you in a spelling test?", "Name a zoo animal"],
  ["Which animal would you trust to babysit you?", "Name a pet"],
  ["Which animal secretly runs your house?", "Name a small animal"],
  ["Which animal would be your evil twin?", "Name a jungle animal"],
  ["What animal do you dance like?", "Name a bird"],
  ["Which animal would you hire as your bodyguard?", "Name a big animal"],
  [
    "What animal would you bring to a job interview?",
    "Name an animal with a tail",
  ],
  ["Which sea creature are you at a party?", "Name a sea creature"],
  [
    "Which animal would be the worst at keeping your secrets?",
    "Name an animal that makes a lot of noise",
  ],
  ["What animal would you be scared of if it were giant?", "Name an insect"],

  // ── Places ──
  [
    "Where would you hide if you broke something expensive?",
    "Name a room in a house",
  ],
  ["Where do you do your best thinking?", "Name a place in a house"],
  [
    "Where would you go to escape your family for a day?",
    "Name a place in your town",
  ],
  ["Where's the worst place to sneeze?", "Name a place"],
  [
    "Where would you go if you were invisible for a day?",
    "Name a famous place",
  ],
  ["Where would you get lost first?", "Name a shop"],
  [
    "What's the weirdest place you've fallen asleep?",
    "Name a piece of furniture",
  ],
  ["Where would a zombie find you first?", "Name a room in a school"],
  ["Which country would you get banned from first?", "Name a country"],
  [
    "Where's the worst place to get the hiccups?",
    "Name a place you'd go on a school trip",
  ],
  ["Where would you build your evil lair?", "Name a holiday destination"],
  ["Where's the best place to hide a cake?", "Name a cupboard or drawer"],

  // ── Things ──
  ["What's under your bed right now?", "Name a household object"],
  [
    "What would you grab first if a monster chased you?",
    "Name something in a bedroom",
  ],
  ["What's the weirdest thing you've ever licked?", "Name an object"],
  [
    "What would you use in a pillow fight instead of a pillow?",
    "Name something soft",
  ],
  ["What do you talk to when nobody's around?", "Name something in a kitchen"],
  [
    "What's the most useless thing in your bag?",
    "Name something you'd find in a bag",
  ],
  ["What would you take to a desert island?", "Name something in a garage"],
  [
    "What have you broken and blamed on someone else?",
    "Name something made of glass",
  ],
  [
    "What piece of furniture are you?",
    "Name a piece of furniture you'd find in an office",
  ],
  [
    "What's your secret weapon in a snowball fight?",
    "Name something you'd wear in winter",
  ],
  ["What would you bring to show-and-tell to scare the class?", "Name a toy"],
  [
    "What's the worst present you've ever got?",
    "Name something you can buy in a shop",
  ],

  // ── Who in this room ──
  ["Who here would survive a zombie attack?", "Name someone in this room"],
  [
    "Who here would get lost in a supermarket?",
    "Pick a player whose name you like",
  ],
  [
    "Who here is most likely to become famous?",
    "Name someone sitting near you",
  ],
  [
    "Who here would eat the last slice without asking?",
    "Name the first player you see",
  ],
  ["Who here takes the longest in the bathroom?", "Pick a player at random"],
  [
    "Who here would be the worst at keeping a secret?",
    "Name someone in this room you've known longest",
  ],
  [
    "Who here would lose a staring contest to a cat?",
    "Name someone in this room with a nice smile",
  ],
  ["Who here laughs at their own jokes the most?", "Name someone in this room"],
  [
    "Who here would cry at a dog food advert?",
    "Name a player whose doodle you like",
  ],
  [
    "Who here could trip over a flat floor?",
    "Pick a player whose name has the letter A or E",
  ],
  [
    "Who here would be a terrible pirate?",
    "Name someone in this room you'd sit next to on a bus",
  ],
  ["Who here would talk to a plant for an hour?", "Pick a player at random"],

  // ── Characters ──
  ["Which cartoon character are you in real life?", "Name a cartoon character"],
  ["Which superhero would you be the worst sidekick for?", "Name a superhero"],
  [
    "Which famous person would you swap lives with for a day?",
    "Name a famous person",
  ],
  ["Which movie villain are you before breakfast?", "Name a movie villain"],
  [
    "Which fairy-tale character would you never trust?",
    "Name a fairy-tale character",
  ],
  [
    "Which video game character would you be useless as?",
    "Name a video game character",
  ],

  // ── Words, sounds and names ──
  ["What do you shout when you stub your toe?", "Name a vegetable"],
  ["What would you yell on a rollercoaster?", "Name a fruit"],
  ["What sound do you make when you stand up?", "Name an animal noise"],
  ["What's your superhero name?", "Name a kitchen tool"],
  ["What would your wrestler name be?", "Name a cheese"],
  ["What would you call your band?", "Name a type of bread"],
  ["What would you name your boat?", "Name a breakfast cereal"],
  ["What would you rename Monday?", "Name a soup you'd never eat"],
  ["What do you mumble in your sleep?", "Say a random word"],
  ["What's your most-used word?", "Say the first word that comes to mind"],
  ["What would be the title of your life story?", "Name a movie"],
  ["What song plays when you walk into a room?", "Name a song"],
  ["What colour is your mood right now?", "Name a colour"],
  ["What does your room smell like?", "Name a smell"],

  // ── Habits & life ──
  ["What's your secret talent nobody asked for?", "Name a hobby"],
  ["What's your go-to dance move?", "Name a kitchen appliance"],
  ["What job would you get fired from on day one?", "Name a job"],
  [
    "What did you want to be when you were five?",
    "Name a job you'd see in a hospital",
  ],
  ["What would you never do, even for a million dollars?", "Name a chore"],
  [
    "What's the first thing you'd do as ruler of the world?",
    "Name something you do on weekends",
  ],
  ["What sport would you be hilariously bad at?", "Name a sport"],
  ["What would you win an Olympic medal in?", "Name an Olympic sport"],
  [
    "What instrument would you play to annoy the neighbours?",
    "Name an instrument",
  ],
  ["What's your worst habit?", "Name something you do every day"],
  ["What's the most childish thing you still do?", "Name a playground game"],
  ["What's the best way to wake you up?", "Name a sound"],
  [
    "What would you do first if you could fly?",
    "Name something you'd do at the beach",
  ],
  [
    "What would you do if a bear knocked on your door?",
    "Name something you do when you're bored",
  ],
];

export const LIAR_QUESTIONS: readonly QuestionPair[] = PAIRS.map(
  ([question, imposterQuestion], i) => ({
    id: `q${i + 1}`,
    question,
    imposterQuestion,
  }),
);
