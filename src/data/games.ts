import type { CrayonName } from "@/lib/palette";

export type CategoryId =
  "puzzle" | "arcade" | "board" | "word" | "classic" | "party";
export type TabId = "all" | CategoryId | "two-player";
export type Difficulty = 1 | 2 | 3;
/** How many people can play, inclusive (e.g. 1–2, or 3–12 for party games). */
export type PlayerRange = { min: number; max: number };

/** Key into the doodle thumbnail map (components/games/Thumbnails.tsx). */
export type ThumbnailKey =
  | "snake"
  | "tic-tac-toe"
  | "memory"
  | "hangman"
  | "pong"
  | "flappy"
  | "2048"
  | "minesweeper"
  | "rps"
  | "whack"
  | "dots"
  | "sudoku"
  | "doodle-drop"
  | "word-search"
  | "checkers"
  | "chess"
  | "imposter"
  | "liar-liar";

export type Control = { keys: readonly string[]; action: string };

export type Game = {
  id: string;
  slug: string;
  title: string;
  category: CategoryId;
  difficulty: Difficulty;
  players: PlayerRange;
  avgMinutes: number;
  description: string;
  howToPlay: readonly string[];
  controls: readonly Control[];
  thumbnail: ThumbnailKey;
  isNew: boolean;
  isFeatured: boolean;
  plays: number;
  /** ISO date, used by the "Newest" sort. */
  addedAt: string;
  /** Extra labels shown as small badges on the card (e.g. "Multiplayer"). */
  tags?: readonly string[];
};

export type Tab = { id: TabId; label: string; color: CrayonName | "graphite" };

export const tabs: readonly Tab[] = [
  { id: "all", label: "All", color: "graphite" },
  { id: "puzzle", label: "Puzzle", color: "purple" },
  { id: "arcade", label: "Arcade", color: "red" },
  { id: "board", label: "Board", color: "blue" },
  { id: "word", label: "Word", color: "orange" },
  { id: "classic", label: "Classic", color: "green" },
  { id: "two-player", label: "2-Player", color: "yellow" },
  { id: "party", label: "Party", color: "pink" },
];

export const categoryColor: Record<CategoryId, CrayonName> = {
  puzzle: "purple",
  arcade: "red",
  board: "blue",
  word: "orange",
  classic: "green",
  party: "pink",
};

export const categoryLabel: Record<CategoryId, string> = {
  puzzle: "Puzzle",
  arcade: "Arcade",
  board: "Board",
  word: "Word",
  classic: "Classic",
  party: "Party",
};

const arrows: Control = { keys: ["←", "↑", "↓", "→"], action: "Move" };
const click: Control = { keys: ["Click"], action: "Pick a square" };

export const games: readonly Game[] = [
  {
    id: "g01",
    slug: "snake",
    title: "Snake",
    category: "arcade",
    difficulty: 2,
    players: { min: 1, max: 1 },
    avgMinutes: 5,
    description: "Gobble apples, grow longer, and don't bite your own tail.",
    howToPlay: [
      "Steer the snake toward the apple.",
      "Every apple makes you one piece longer.",
      "Hitting a wall or yourself ends the round.",
    ],
    controls: [arrows, { keys: ["Space"], action: "Pause" }],
    thumbnail: "snake",
    isNew: false,
    isFeatured: false,
    plays: 48210,
    addedAt: "2026-03-02",
  },
  {
    id: "g02",
    slug: "tic-tac-toe",
    title: "Tic-Tac-Toe",
    category: "classic",
    difficulty: 1,
    players: { min: 1, max: 2 },
    avgMinutes: 2,
    description: "Three in a row wins. Beat a friend or the doodle bot.",
    howToPlay: [
      "Take turns drawing an X or an O in an empty square.",
      "Get three of your marks in a line to win.",
      "If the grid fills up first, it's a tie.",
    ],
    controls: [click, { keys: ["R"], action: "Restart" }],
    thumbnail: "tic-tac-toe",
    isNew: false,
    isFeatured: false,
    plays: 61540,
    addedAt: "2026-01-15",
  },
  {
    id: "g03",
    slug: "memory-match",
    title: "Memory Match",
    category: "puzzle",
    difficulty: 1,
    players: { min: 1, max: 1 },
    avgMinutes: 4,
    description: "Flip two cards at a time and find every matching pair.",
    howToPlay: [
      "Pick a board from 4×4 up to 8×8, then press Start.",
      "Flip any two cards face up.",
      "If they match, they stay. If not, they flip back.",
      "Find every pair in as few moves and as little time as you can.",
    ],
    controls: [
      { keys: ["Click", "Tap"], action: "Flip a card" },
      { keys: ["←", "↑", "→", "↓"], action: "Move between cards" },
      { keys: ["Enter"], action: "Flip the selected card" },
    ],
    thumbnail: "memory",
    isNew: false,
    isFeatured: false,
    plays: 39880,
    addedAt: "2026-02-10",
  },
  {
    id: "g04",
    slug: "hangman",
    title: "Hangman",
    category: "word",
    difficulty: 2,
    players: { min: 1, max: 2 },
    avgMinutes: 4,
    description:
      "Guess the secret word one letter at a time before the drawing is done.",
    howToPlay: [
      "Pick a letter you think is in the word.",
      "Right guesses fill in the blanks.",
      "Each wrong guess adds a line to the drawing. Solve it first!",
    ],
    controls: [{ keys: ["A", "…", "Z"], action: "Guess a letter" }],
    thumbnail: "hangman",
    isNew: false,
    isFeatured: false,
    plays: 27310,
    addedAt: "2026-02-22",
  },
  {
    id: "g05",
    slug: "pong",
    title: "Pong",
    category: "arcade",
    difficulty: 2,
    players: { min: 1, max: 2 },
    avgMinutes: 3,
    description:
      "Bounce the ball past your rival's paddle. First to seven wins.",
    howToPlay: [
      "Move your paddle up and down to hit the ball.",
      "Miss the ball and your rival scores.",
      "First to seven points wins the match.",
    ],
    controls: [
      { keys: ["W", "S"], action: "Left paddle" },
      { keys: ["↑", "↓"], action: "Right paddle" },
    ],
    thumbnail: "pong",
    isNew: false,
    isFeatured: false,
    plays: 35120,
    addedAt: "2026-04-05",
  },
  {
    id: "g06",
    slug: "flappy-doodle",
    title: "Flappy Doodle",
    category: "arcade",
    difficulty: 3,
    players: { min: 1, max: 1 },
    avgMinutes: 3,
    description: "Flap a paper bird through the gaps between pencil pipes.",
    howToPlay: [
      "Tap to flap and fly up. Gravity does the rest.",
      "Squeeze through the gaps between the pipes.",
      "Each pipe you pass is one point.",
    ],
    controls: [{ keys: ["Space"], action: "Flap" }],
    thumbnail: "flappy",
    isNew: true,
    isFeatured: true,
    plays: 12890,
    addedAt: "2026-11-18",
  },
  {
    id: "g07",
    slug: "2048",
    title: "2048",
    category: "puzzle",
    difficulty: 3,
    players: { min: 1, max: 1 },
    avgMinutes: 8,
    description: "Slide numbered tiles, merge the matches, and reach 2048.",
    howToPlay: [
      "Slide every tile in one direction at once.",
      "Two tiles with the same number merge into one.",
      "Make a 2048 tile before the board fills up.",
    ],
    controls: [arrows, { keys: ["Swipe"], action: "Move on phones" }],
    thumbnail: "2048",
    isNew: false,
    isFeatured: false,
    plays: 44760,
    addedAt: "2026-05-12",
  },
  {
    id: "g08",
    slug: "minesweeper",
    title: "Minesweeper",
    category: "classic",
    difficulty: 3,
    players: { min: 1, max: 1 },
    avgMinutes: 6,
    description:
      "Use the number clues to clear the field without hitting a mine.",
    howToPlay: [
      "Click a square to uncover it.",
      "A number tells you how many mines touch that square.",
      "Flag the mines and uncover everything else to win.",
    ],
    controls: [
      { keys: ["Click"], action: "Uncover" },
      { keys: ["Right-click"], action: "Flag" },
    ],
    thumbnail: "minesweeper",
    isNew: false,
    isFeatured: false,
    plays: 22450,
    addedAt: "2026-03-28",
  },
  {
    id: "g09",
    slug: "rock-paper-scissors",
    title: "Rock Paper Scissors",
    category: "classic",
    difficulty: 1,
    players: { min: 1, max: 2 },
    avgMinutes: 1,
    description: "Rock beats scissors, scissors beat paper, paper beats rock.",
    howToPlay: [
      "Pick rock, paper or scissors.",
      "Your rival picks at the same time.",
      "Best of five rounds wins.",
    ],
    controls: [{ keys: ["R", "P", "S"], action: "Choose" }],
    thumbnail: "rps",
    isNew: true,
    isFeatured: false,
    plays: 18030,
    addedAt: "2026-11-10",
  },
  {
    id: "g10",
    slug: "whack-a-mole",
    title: "Whack-a-Mole",
    category: "arcade",
    difficulty: 1,
    players: { min: 1, max: 1 },
    avgMinutes: 2,
    description: "Moles pop up fast. Bonk as many as you can in 30 seconds.",
    howToPlay: [
      "Watch the holes for a popping mole.",
      "Click it before it ducks back down.",
      "Score as many bonks as you can before time runs out.",
    ],
    controls: [{ keys: ["Click"], action: "Bonk" }],
    thumbnail: "whack",
    isNew: false,
    isFeatured: false,
    plays: 29900,
    addedAt: "2026-06-01",
  },
  {
    id: "g11",
    slug: "dots-and-boxes",
    title: "Dots & Boxes",
    category: "classic",
    difficulty: 2,
    players: { min: 2, max: 2 },
    avgMinutes: 5,
    description: "Connect the dots. Close a box to claim it and go again.",
    howToPlay: [
      "Take turns drawing one line between two dots.",
      "Close the fourth side of a box to claim it and play again.",
      "Whoever owns the most boxes at the end wins.",
    ],
    controls: [{ keys: ["Click"], action: "Draw a line" }],
    thumbnail: "dots",
    isNew: false,
    isFeatured: false,
    plays: 9840,
    addedAt: "2026-07-19",
  },
  {
    id: "g12",
    slug: "sudoku",
    title: "Sudoku",
    category: "puzzle",
    difficulty: 3,
    players: { min: 1, max: 1 },
    avgMinutes: 15,
    description: "Fill the grid so every row, column and box has 1 to 9.",
    howToPlay: [
      "Pick an empty square.",
      "Each row, column and 3×3 box needs the numbers 1–9 once.",
      "Use pencil marks for numbers you're not sure about yet.",
    ],
    controls: [
      { keys: ["1", "…", "9"], action: "Write a number" },
      { keys: ["N"], action: "Pencil marks" },
    ],
    thumbnail: "sudoku",
    isNew: false,
    isFeatured: false,
    plays: 31270,
    addedAt: "2026-04-21",
  },
  {
    id: "g13",
    slug: "doodle-drop",
    title: "Doodle Drop",
    category: "board",
    difficulty: 2,
    players: { min: 2, max: 2 },
    avgMinutes: 5,
    description:
      "Drop buttons into pencil-drawn jars and line up four before your friend does. Play online.",
    howToPlay: [
      "Host a room and send your friend the invite link.",
      "Take turns dropping a button into one of seven jars.",
      "Four of your buttons in a line, across, up or diagonal, wins.",
      "Stay within the turn timer if the host set one, or you lose the game.",
    ],
    controls: [
      { keys: ["Click", "Tap"], action: "Drop into a jar" },
      { keys: ["←", "→"], action: "Pick a jar" },
      { keys: ["Enter"], action: "Drop" },
    ],
    thumbnail: "doodle-drop",
    isNew: true,
    isFeatured: false,
    plays: 15420,
    addedAt: "2026-11-02",
  },
  {
    id: "g14",
    slug: "word-search",
    title: "Word Search",
    category: "word",
    difficulty: 1,
    players: { min: 1, max: 1 },
    avgMinutes: 6,
    description:
      "Find the hidden words in a jumble of letters and circle them.",
    howToPlay: [
      "Look for the words from the list in the grid.",
      "Words can run across, down or diagonally.",
      "Drag across a word to circle it.",
    ],
    controls: [{ keys: ["Drag"], action: "Circle a word" }],
    thumbnail: "word-search",
    isNew: false,
    isFeatured: false,
    plays: 20660,
    addedAt: "2026-08-14",
  },
  {
    id: "g15",
    slug: "checkers",
    title: "Checkers",
    category: "board",
    difficulty: 2,
    players: { min: 1, max: 2 },
    avgMinutes: 12,
    description: "Hop over your rival's pieces and crown your own kings.",
    howToPlay: [
      "Move pieces diagonally forward onto dark squares.",
      "Jump over a rival's piece to capture it.",
      "Reach the far side to crown a king that moves both ways.",
    ],
    controls: [{ keys: ["Click"], action: "Pick & move" }],
    thumbnail: "checkers",
    isNew: false,
    isFeatured: false,
    plays: 17350,
    addedAt: "2026-05-30",
  },
  {
    id: "g16",
    slug: "chess",
    title: "Chess",
    category: "board",
    difficulty: 3,
    players: { min: 2, max: 2 },
    avgMinutes: 20,
    description:
      "The classic battle of kings, queens and sneaky knights. Play a friend online.",
    howToPlay: [
      "Host a room and send your friend the invite link.",
      "Tap a piece to see its moves; red squares are captures.",
      "Tap a square or drag the piece there. Your color is always at the bottom.",
      "Trap the rival king with checkmate to win. You can also offer a draw or resign.",
    ],
    controls: [
      { keys: ["Click", "Tap"], action: "Pick a piece, then a square" },
      { keys: ["Drag"], action: "Move a piece" },
      { keys: ["←", "↑", "→", "↓"], action: "Move between squares" },
      { keys: ["Enter"], action: "Pick up / put down" },
    ],
    thumbnail: "chess",
    isNew: false,
    isFeatured: false,
    plays: 26080,
    addedAt: "2026-09-09",
  },
  {
    id: "g17",
    slug: "imposter",
    title: "Imposter",
    category: "party",
    difficulty: 2,
    players: { min: 3, max: 10 },
    avgMinutes: 6,
    description:
      "Everyone gets the same secret word except one imposter, who has to bluff and blend in.",
    howToPlay: [
      "One player hosts a room and shares the code; friends join on their phones.",
      "Everyone secretly sees the same word, except the imposter, who only gets a vague clue.",
      "Take turns typing one hint about the word, without giving it away.",
      "Talk it over, then vote. Catch the imposter to win, or they win by staying hidden!",
    ],
    controls: [
      { keys: ["Hold"], action: "Peek at your secret card" },
      { keys: ["Type"], action: "Give your hint" },
      { keys: ["Tap"], action: "Vote for the imposter" },
    ],
    thumbnail: "imposter",
    isNew: true,
    isFeatured: false,
    plays: 0,
    addedAt: "2026-11-23",
    tags: ["Multiplayer"],
  },
  {
    id: "g18",
    slug: "liar-liar",
    title: "Liar Liar",
    category: "party",
    difficulty: 2,
    players: { min: 3, max: 10 },
    avgMinutes: 6,
    description:
      "Everyone answers the same question, except one liar who secretly got a different one. Spot the answer that doesn't fit.",
    howToPlay: [
      "One player hosts a room and shares the code; friends join on their phones.",
      "Everyone answers their question in 60 seconds. One player got a different question, and nobody knows who, not even them.",
      "All the answers go up around the table. 15 seconds later the real question is revealed, and the liar finds out it's them.",
      "Everyone defends their answer, then votes. Catch the liar to win, or the liar wins by blending in!",
    ],
    controls: [
      { keys: ["Type"], action: "Write your answer" },
      { keys: ["Done"], action: "Lock it in (or skip)" },
      { keys: ["Tap"], action: "Vote for the liar" },
    ],
    thumbnail: "liar-liar",
    isNew: true,
    isFeatured: false,
    plays: 0,
    addedAt: "2026-12-02",
    tags: ["Multiplayer"],
  },
];

export function getGame(slug: string): Game | undefined {
  return games.find((g) => g.slug === slug);
}

export function getFeaturedGame(): Game {
  return games.find((g) => g.isFeatured) ?? games[0];
}
