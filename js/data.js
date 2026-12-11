export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2200;
export const GROUND = 604;
export const WALL = 110;
export const GRAVITY = 2300;

export const CHARS = {
  levy: {
    id: "levy",
    name: "Levy Rozman",
    title: "The Honored One",
    honor: "International Master",
    pronouns: "he/him",
    blurb: "He pulls you in, promised a four-move mate, and when the meter fills he sees all sixty-four squares.",
    accent: "#79c7ff",
    clock: "RAPID",
    skin: "#efc2a2",
    hair: "#2a211c",
    cloth: "#161822",
    trim: "#79c7ff",
    passive: {
      name: "Defended Piece",
      blurb: "One clean hit is an illegal move. It comes back.",
    },
    kits: {
      base: [
        { key: "E", name: "Tempo", blurb: "Four hits. Hold Space on the fourth for an uppercut. Press while falling to downslam." },
        { key: "1", name: "Attraction Sacrifice", blurb: "A knight drops on the target and drags it in. The kick is unblockable." },
        { key: "2", name: "Discovered Rook", blurb: "A red rook that bursts on contact. Half damage on block, and the block holds." },
        { key: "3", name: "Scholar's Mate", blurb: "Spin-kick into a held flurry. e4, Qh5, Bc4, Qxf7." },
        { key: "4", name: "Double Check", blurb: "Kick them up, then kick again. The second one can't be blocked." },
        { key: "R", name: "En Passant", blurb: "Teleport to the target. If it's in the air, kick it into the floor." },
        { key: "G", name: "Sixty-Four Squares", blurb: "Awaken for 20 seconds. Heals 20. Every move turns MAX." },
      ],
      awakened: [
        { key: "E", name: "Tempo", blurb: "Same four hits, same uppercut and downslam." },
        { key: "1", name: "Limitless Blue: Fish", blurb: "A vortex you steer by looking. Two seconds of pull. A kill inside leaves an orb." },
        { key: "2", name: "Limitless Reversal: Pawn", blurb: "Charge, then a red pawn that pierces everything. Hit the orb to flip the board." },
        { key: "3", name: "Queen Promotion", blurb: "Blue and red pawns merge. 45 damage, can't be stopped. Once per awakening." },
        { key: "4", name: "64-Fold Infinite Theory", blurb: "Domain expansion. Everyone inside freezes for three seconds. Once per awakening." },
        { key: "R", name: "En Passant", blurb: "Teleport to the target. If it's in the air, kick it into the floor." },
        { key: "G", name: "Board Flip", blurb: "Not a button: hit the Fish orb with the Pawn. Hits everyone, Levy too, and ends the awakening." },
      ],
    },
  },
  hikaru: {
    id: "hikaru",
    name: "Hikaru Nakamura",
    title: "The Vessel",
    honor: "Grandmaster",
    pronouns: "he/him",
    blurb: "Bullet hands, a swindle in the pocket, and an engine sleeping in the vessel.",
    accent: "#e6c15a",
    clock: "BULLET",
    skin: "#c4844a",
    hair: "#141414",
    cloth: "#141414",
    trim: "#e6c15a",
    passive: {
      name: "Premove",
      blurb: "His dash is already played. The startup is invincible.",
    },
    kits: {
      base: [
        { key: "E", name: "Bullet Tempo", blurb: "Five premoved hits. Hold Space on the fifth for an uppercut. Press while falling to downslam." },
        { key: "1", name: "Time Scramble", blurb: "Slide in, grab, rook-pawn flurry. Ends on a flag that slows them. Blockable from any side." },
        { key: "2", name: "Knight Fork", blurb: "Slam the floor, grab the closest one, slam twice and bounce them up." },
        { key: "3", name: "Divergent Swindle", blurb: "A punch, then a late hit. Press 3 again as the fist flashes for a Brilliant Move." },
        { key: "4", name: "Zwischenzug", blurb: "Counter stance. Hit him, or shoot him, and he kicks back." },
        { key: "R", name: "Takeback", blurb: "Cancel a move during its windup and keep it off cooldown." },
        { key: "G", name: "Stockfish Has Entered", blurb: "Open the vessel for 18 seconds. Heals 20." },
      ],
      vessel: [
        { key: "E", name: "Engine Tempo", blurb: "Four ranged slashes. Blockable from any side." },
        { key: "1", name: "Open File", blurb: "A barrage of cuts in a long cone. Blockable from any side." },
        { key: "2", name: "Mate in One", blurb: "Clap, throw a bishop, and a pillar opens where it lands. Unblockable." },
        { key: "3", name: "Seventh Rank", blurb: "Rush in, carry them, knee them up, slam them down." },
        { key: "4", name: "Malevolent Castle", blurb: "Domain expansion. Cuts everyone inside for five seconds. Once per vessel." },
        { key: "R", name: "Smothered Mate", blurb: "Grab and cleave for 40% of their current health, 10 at least." },
        { key: "G", name: "Vessel", blurb: "The engine runs out on its own." },
      ],
    },
  },
};

for (const c of Object.values(CHARS)) c.moves = c.kits.base;

// Which cooldown each hotbar key reads, per kit.
export const KIT_CDS = {
  levy: {
    base: { 1: "attract", 2: "rook", 3: "scholar", 4: "double", R: "passant" },
    awakened: { 1: "blueMax", 2: "redMax", 3: "purple", 4: "infinite", R: "passant" },
  },
  hikaru: {
    base: { 1: "scramble", 2: "fork", 3: "swindle", 4: "zwischen", R: "takeback" },
    vessel: { 1: "dismantle", 2: "open", 3: "rush", 4: "castle", R: "cleave" },
  },
};

// Read by the older 2D build only.
export const CD_MAP = {
  levy: { 1: "attract", 2: "rook", 3: "scholar", 4: "passant", R: "double" },
  hikaru: { 1: "swindle", 2: "fork", 3: "scramble", 4: "zwischen", R: "sacrifice" },
  vessel: { 1: "file", 2: "rank", 3: "mate", 4: "engine", R: "smother" },
};

export const TITLE_TICKER = [
  "en passant is forced",
  "hi guys, it's Levy",
  "I'm not tilted",
  "how to win at chess",
  "the rook is coming",
  "google en passant",
  "never resign",
  "touch move",
  "stockfish has entered the game",
  "that is a brilliant move",
  "oh no. oh no my queen",
  "scholars mate? in this economy?",
  "it's equal. it's equal.",
  "the london would have held",
  "premove checkmate",
  "accuracy 100. personality 100.",
  "chat, he's hacking",
  "and that is checkmate",
];

// Wording is shifted off public captions and the memed lines.
// Levy's transcript cadence is "hey what's up everybody / alright, so / you know / right there."
// Hikaru's is clipped, repeated, and aimed at chat.
export const LEVY_TAUNTS = [
  { text: "Hey. What's up, everybody. Levy here.", mood: "greet" },
  { text: "Alright. So. In this position, white is just winning.", mood: "teach" },
  { text: "So what I'm gonna do is show you the mate.", mood: "teach" },
  { text: "You know, you just take. You take, and you take.", mood: "teach" },
  { text: "I like this. I like this a lot, actually.", mood: "hype" },
  { text: "Guys. King safety. King safety.", mood: "teach" },
  { text: "We castle. You have to castle. Alright?", mood: "teach" },
  { text: "d4. And we play the London. Obviously.", mood: "greet" },
  { text: "The rook. Look at the rook.", mood: "hype" },
  { text: "Brilliant. That is a brilliant move.", mood: "hype" },
  { text: "Simple chess. Simple chess wins the game.", mood: "teach" },
  { text: "According to the engine, this is completely winning.", mood: "teach" },
  { text: "Right there. That's the tactic. Right there.", mood: "hype" },
  { text: "The idea is we attack the king. Right?", mood: "teach" },
  { text: "If he takes, we take back. Simple.", mood: "teach" },
  { text: "Don't do this. Never do this.", mood: "panic" },
  { text: "Let's go. Let's go.", mood: "hype" },
  { text: "Guys, look. Look at this.", mood: "hype" },
];

export const HIKARU_TAUNTS = [
  { text: "Chat. This guy is so, so bad.", mood: "flat" },
  { text: "I'm not tilted. I'm not.", mood: "tilt" },
  { text: "Draw? You taking the draw?", mood: "ask" },
  { text: "It's equal. Plus nothing. Equal.", mood: "flat" },
  { text: "Why would you play that. Why.", mood: "flat" },
  { text: "Premoved. Already played it.", mood: "clip" },
  { text: "Too slow. Way too slow.", mood: "clip" },
  { text: "It's bullet. You don't think in bullet.", mood: "flat" },
  { text: "Just take it. Take the piece.", mood: "clip" },
  { text: "Chat. Stop. Stop.", mood: "tilt" },
  { text: "I knew that move. I knew it.", mood: "flat" },
  { text: "There's a swindle. I see it.", mood: "hype" },
  { text: "Eval's wrong. Engine's wrong.", mood: "flat" },
  { text: "This is winning. Trust. It's winning.", mood: "flat" },
  { text: "One second. One.", mood: "clip" },
  { text: "No increment. And you're late.", mood: "tilt" },
  { text: "Bro. What was that.", mood: "flat" },
  { text: "How is that a move. How.", mood: "ask" },
  { text: "You're lost. Chat, he's lost.", mood: "flat" },
  { text: "Rematch. Right now.", mood: "clip" },
];

export const LEVY_HURT = [
  { text: "Oh no. No. No no no.", mood: "panic" },
  { text: "What? What is happening right now?", mood: "panic" },
  { text: "He hung my queen. He just hung my queen.", mood: "panic" },
  { text: "That was so bad from me. So bad.", mood: "panic" },
  { text: "Are you kidding me? Are you serious?", mood: "hype" },
  { text: "No way. There is no way he played that.", mood: "panic" },
  { text: "Alright. We can save this. We can.", mood: "teach" },
  { text: "You know what? We recalculate.", mood: "teach" },
];

export const HIKARU_HURT = [
  { text: "I'm not tilted. I'm not.", mood: "tilt" },
  { text: "Wait. Wait wait. Wait.", mood: "tilt" },
  { text: "No. No no. No.", mood: "tilt" },
  { text: "Mouse slip. Totally a mouse slip.", mood: "flat" },
  { text: "It lagged. The packet lagged.", mood: "flat" },
  { text: "Chat. Don't. I'm not tilted.", mood: "tilt" },
  { text: "Eval's wrong. That was not plus three.", mood: "flat" },
  { text: "Okay. Okay okay. I still see it.", mood: "hype" },
];

export const KO_LINES = {
  "levy:hikaru": [
    { text: "And that... is checkmate. Good game.", mood: "mate" },
    { text: "Alright. So. That's how you win the game.", mood: "teach" },
    { text: "Let's go. He just lost. Let's go.", mood: "hype" },
  ],
  "hikaru:levy": [
    { text: "Flagged. Chat, he flagged.", mood: "clip" },
    { text: "Too slow. That's the game.", mood: "flat" },
    { text: "Not gg. Rematch. Right now.", mood: "tilt" },
  ],
  "levy:levy": [
    { text: "And that is checkmate. The other guy forgot to castle.", mood: "mate" },
    { text: "Alright. So. One of us calculated. Right there.", mood: "teach" },
  ],
  "hikaru:hikaru": [
    { text: "Draw? No. He didn't take the draw.", mood: "ask" },
    { text: "Too slow. Even for me. And I'm not tilted.", mood: "flat" },
  ],
};

export const CHAT_USERS = [
  "enPassantFan",
  "notTilted",
  "hangingQueen",
  "rookBeliever",
  "accuracy12",
  "googleIt",
  "premoveDemon",
  "londonEnjoyer",
  "tablebase",
  "mouseSlip",
  "touchMoveMod",
  "scholarsMate",
];

export const IDLE_CHAT = [
  "who hangs the queen in a battleground",
  "en passant is forced btw",
  "hi guys its levy in the chat too",
  "im not tilted",
  "stockfish said this was equal",
  "touch move",
  "the rook. THE ROOK.",
  "scholars mate in the big 2026",
  "he didn't castle",
  "clip that",
  "accuracy 37",
  "draw? no? okay.",
  "google it. right now.",
  "holy hell",
  "premoved your whole opening",
  "oh no my queen",
  "this is why you play the london",
  "never resign",
  "chat he's hacking",
  "brilliant. brilliant. brilliant.",
];
