/**
 * Liar Liar question pairs: everyone answers the first question, the
 * imposter secretly gets the second. The two are written so their answers
 * look alike (numbers with numbers, foods with foods, places with places),
 * which lets the imposter blend in until the real question is revealed.
 * Family-friendly on purpose: rooms are often kids and parents.
 */
import type { QuestionPair } from "../shared/liar/model";

const PAIRS: readonly (readonly [question: string, imposter: string])[] = [
  // ── Numbers ──
  [
    "How many hours of sleep do you need?",
    "How many hours could you go without your phone?",
  ],
  [
    "How many cups of tea or coffee do you drink a day?",
    "How many times a day do you open the fridge?",
  ],
  [
    "How old were you when you learned to ride a bike?",
    "What's the perfect age to be?",
  ],
  ["How many pairs of shoes do you own?", "How many pets would be too many?"],
  [
    "How many minutes does your morning routine take?",
    "How many minutes is too long to wait for food?",
  ],
  [
    "How many people would you invite to your birthday party?",
    "How many people live on your street?",
  ],
  [
    "How many slices of pizza can you eat in one go?",
    "How many times do you hit snooze?",
  ],
  [
    "How many countries have you visited?",
    "How many languages would you like to speak?",
  ],
  [
    "What's the highest number of goals you'd expect in a football match?",
    "How many cousins do you have?",
  ],
  [
    "How many hours a day do you spend on your phone?",
    "How many hours a week do you exercise?",
  ],
  [
    "How many times have you moved house?",
    "How many times have you broken a bone?",
  ],
  [
    "At what age should kids get their first phone?",
    "At what age did you stop believing in monsters under the bed?",
  ],
  [
    "How many books do you read in a year?",
    "How many movies do you watch in a month?",
  ],
  [
    "How many steps do you walk in a day?",
    "How many dollars would you pay for a really good sandwich?",
  ],
  [
    "How many seconds can you hold your breath?",
    "How many seconds does it take you to fall asleep?",
  ],
  [
    "How many tabs do you usually have open?",
    "How many unread messages do you have right now?",
  ],
  [
    "What's a good number of kids for a family?",
    "How many scoops of ice cream is the perfect amount?",
  ],
  [
    "How many days could you survive on a desert island?",
    "How many days could you go without chocolate?",
  ],
  [
    "How many minutes should a perfect movie last?",
    "How many minutes do you spend in the shower?",
  ],
  [
    "How tall would you like to be, in centimetres?",
    "How much would you pay for concert tickets?",
  ],
  [
    "How many alarms do you set in the morning?",
    "How many spoons of sugar go in your tea?",
  ],
  [
    "What age would you like to retire at?",
    "What's the oldest age you'd go on a rollercoaster?",
  ],
  [
    "How many hours is too long for a car trip?",
    "How many hours do you spend cooking in a week?",
  ],
  [
    "How many photos are on your phone (roughly)?",
    "How many songs do you know all the words to?",
  ],
  [
    "How many push-ups can you do?",
    "How many friends do you talk to every day?",
  ],
  // ── Food & drink ──
  ["What's the best pizza topping?", "What's the worst pizza topping?"],
  [
    "What's the best ice cream flavour?",
    "What flavour would you never put in a cake?",
  ],
  [
    "What do you eat for breakfast most days?",
    "What would you eat at midnight?",
  ],
  ["What's your favourite fruit?", "What fruit would make the worst juice?"],
  ["What would be your last meal?", "What food do you secretly hate?"],
  [
    "What's the best snack for a movie?",
    "What snack would you hide from your family?",
  ],
  ["What's the best sandwich filling?", "What's the messiest food to eat?"],
  ["What's your go-to takeaway?", "What would you cook to impress someone?"],
  [
    "What drink do you order at a café?",
    "What drink would you give a sick friend?",
  ],
  ["What's the best soup?", "What food tastes better cold than hot?"],
  [
    "What's the best thing to put on toast?",
    "What's the strangest food combo you like?",
  ],
  [
    "What vegetable do you like most?",
    "What vegetable would make the best superhero?",
  ],
  ["What's the best birthday cake?", "What dessert is overrated?"],
  [
    "What do you always buy at the supermarket?",
    "What would you bring to a picnic?",
  ],
  [
    "What's the best crisps or chips flavour?",
    "What flavour would a dragon's breath be?",
  ],
  [
    "What's the best food at a fair or festival?",
    "What food reminds you of your childhood?",
  ],
  [
    "Which cuisine could you eat every day?",
    "Which country's food would you like to try next?",
  ],
  ["What's the best topping for pancakes?", "What would you put on a hot dog?"],
  [
    "What's your favourite sweet or candy?",
    "What would you use as bait to catch a friend?",
  ],
  ["What's the best pasta shape?", "What food looks the funniest?"],
  // ── Places ──
  [
    "What's your dream holiday destination?",
    "Where would you never want to live?",
  ],
  [
    "Which city would you love to live in?",
    "Which city has the worst weather?",
  ],
  [
    "Where would you go on a first date?",
    "Where do you go when you need to be alone?",
  ],
  [
    "Where's the best place to watch a sunset?",
    "Where would you hide treasure?",
  ],
  [
    "What's the best room in a house?",
    "Where in the house do you lose things the most?",
  ],
  [
    "Where would you go if you could teleport right now?",
    "Where were you on your best birthday?",
  ],
  [
    "Which country would you move to?",
    "Which country do you know the least about?",
  ],
  [
    "Where's the best place to read a book?",
    "Where do you fall asleep by accident?",
  ],
  [
    "What's the best shop in a shopping centre?",
    "Where would you spend a rainy afternoon?",
  ],
  ["Where would you build your dream house?", "Where would a dragon live?"],
  [
    "Which planet would you visit?",
    "Which planet would be the best name for a cat?",
  ],
  [
    "What's the best theme park ride?",
    "What's the scariest place you've been?",
  ],
  [
    "Where's the best place for a school trip?",
    "Where would you take a visiting alien?",
  ],
  [
    "Which beach would you like to visit?",
    "Where would you go to escape the heat?",
  ],
  [
    "Where's the best place to have a party?",
    "Where's the worst place to get stuck?",
  ],
  // ── Animals ──
  [
    "Which animal would make the best pet?",
    "Which animal would you not want to meet in the dark?",
  ],
  [
    "Which animal are you most like?",
    "Which animal would be the worst roommate?",
  ],
  [
    "What's the cutest baby animal?",
    "What animal would you want to ride to school?",
  ],
  [
    "Which animal would win in a race?",
    "Which animal would be the best at hide and seek?",
  ],
  [
    "What's your favourite sea creature?",
    "What creature would you put in a moat?",
  ],
  ["Which animal would you like to talk to?", "Which animal is secretly evil?"],
  [
    "What animal would you be for a day?",
    "What animal would make the best teacher?",
  ],
  ["What's the best farm animal?", "What animal makes the funniest noise?"],
  ["Which bird is the coolest?", "Which animal would be the best spy?"],
  [
    "Which zoo animal would you visit first?",
    "Which animal would you put on a flag?",
  ],
  // ── People & characters ──
  [
    "Which famous person would you like to have dinner with?",
    "Which famous person would be a terrible babysitter?",
  ],
  [
    "Which cartoon character would be your best friend?",
    "Which cartoon character would be the worst driver?",
  ],
  ["Who's the best superhero?", "Which superhero has the most useless power?"],
  [
    "Who in your family is the funniest?",
    "Who in your family would survive a zombie attack?",
  ],
  [
    "Which singer would you like to see live?",
    "Which singer would you want in your karaoke team?",
  ],
  [
    "Which movie character would you want to be?",
    "Which movie villain would make a great teacher?",
  ],
  [
    "Which athlete do you admire most?",
    "Which famous person would you swap lives with for a day?",
  ],
  [
    "Who was your favourite teacher?",
    "Who would you call if you were stuck up a tree?",
  ],
  [
    "Which book character would you like to meet?",
    "Which character would be the worst party guest?",
  ],
  [
    "Which video game character would you be?",
    "Which character would you trust with a secret?",
  ],
  // ── Things & objects ──
  [
    "What would you take to a desert island?",
    "What's the most useless thing you own?",
  ],
  [
    "What's the best present you've ever got?",
    "What's something you'd regift?",
  ],
  [
    "What would you buy first with a million dollars?",
    "What's the most expensive thing you've broken?",
  ],
  ["What's your most-used app?", "What app would you delete first?"],
  [
    "What's the best thing to bring on a long trip?",
    "What do you always forget to pack?",
  ],
  [
    "What's the best invention ever?",
    "What invention should never have been made?",
  ],
  [
    "What's in your pocket or bag right now?",
    "What would you find under your bed?",
  ],
  [
    "What's the best board game?",
    "What game makes your family argue the most?",
  ],
  [
    "What's the best toy from when you were little?",
    "What toy would come to life and be scary?",
  ],
  ["What's your favourite colour?", "What colour should a car never be?"],
  [
    "What's the best sport to watch?",
    "What sport would be funnier with animals?",
  ],
  ["What would you put in a time capsule?", "What would you save in a fire?"],
  [
    "What's the best musical instrument?",
    "What instrument would annoy your neighbours most?",
  ],
  ["What's the best vehicle?", "What vehicle would a superhero drive?"],
  [
    "What's the best thing about winter?",
    "What's the worst thing about summer?",
  ],
  // ── Habits & life ──
  [
    "What do you do first when you wake up?",
    "What do you do when you can't sleep?",
  ],
  ["What's your favourite hobby?", "What hobby would you quit after one day?"],
  [
    "What's the best way to spend a Sunday?",
    "What do you do when you're bored?",
  ],
  ["What job would you love to have?", "What job would you be the worst at?"],
  ["What subject was your best at school?", "What subject would you ban?"],
  ["What's your hidden talent?", "What's a skill you wish you had?"],
  ["What do you sing in the shower?", "What song gets stuck in your head?"],
  ["What would you name a pet goldfish?", "What would you name a pirate ship?"],
  ["What's your favourite movie?", "What movie made you cry?"],
  [
    "What's your favourite TV show?",
    "What show could you watch over and over?",
  ],
  [
    "What's the best season of the year?",
    "When is your favourite time of day?",
  ],
  [
    "What's your favourite day of the week?",
    "What's the best day for a party?",
  ],
  ["What word do you say too much?", "What word sounds the funniest?"],
  [
    "What's the best thing to do at a sleepover?",
    "What's the best way to cheer someone up?",
  ],
  [
    "What would your superpower be?",
    "What would you do if you were invisible for a day?",
  ],
  [
    "What's the first thing you'd do as a grown-up (or did)?",
    "What's something adults do that kids find weird?",
  ],
  [
    "What's the best excuse for being late?",
    "What's the best excuse for not doing homework?",
  ],
  ["What's a smell you love?", "What smell reminds you of home?"],
  ["What's your favourite sound?", "What noise would make you jump?"],
  [
    "What would you do on a snow day?",
    "What's the best thing to do in a power cut?",
  ],
  [
    "What's the best thing to shout on a rollercoaster?",
    "What would you yell if you won the lottery?",
  ],
  ["What's a good name for a band?", "What's a good name for a robot?"],
  ["What emoji do you use most?", "What emoji describes your mornings?"],
  ["What's the best trick you can do?", "What's a trick you'd teach a dog?"],
  ["What's the best thing to collect?", "What do you have way too many of?"],
  [
    "What would you invent if you could?",
    "What chore should robots do for us?",
  ],
  ["What's your favourite word?", "What would you name a new planet?"],
];

export const LIAR_QUESTIONS: readonly QuestionPair[] = PAIRS.map(
  ([question, imposterQuestion], i) => ({
    id: `q${i + 1}`,
    question,
    imposterQuestion,
  }),
);
