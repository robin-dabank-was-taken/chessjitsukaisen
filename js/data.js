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
    blurb: "He promised a four-move mate. Double check if you try to block. Domain if you don't.",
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
    moves: [
      { key: "E", name: "Tempo", blurb: "Develop the attack. The fourth move is check." },
      { key: "1", name: "Attraction Sacrifice", blurb: "Hang a knight. He has to take. You pull the king in." },
      { key: "2", name: "Discovered Rook", blurb: "The rook was behind the sacrifice the whole time." },
      { key: "3", name: "Scholar's Mate", blurb: "e4, Qh5, Bc4, Qxf7. Four moves. As promised." },
      { key: "4", name: "En Passant", blurb: "Pass through. It's forced. Google it." },
      { key: "R", name: "Double Check", blurb: "Bishop and rook, same move. You can't block both. The king has to move." },
      { key: "G", name: "Unlimited Analysis", blurb: "Domain. Every line wins, and then a brilliant." },
    ],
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
    moves: [
      { key: "E", name: "Bullet Tempo", blurb: "Five premoved hits. The last one flags you airborne." },
      { key: "1", name: "Divergent Swindle", blurb: "The hit you saw, then the hit you resigned into." },
      { key: "2", name: "Knight Fork", blurb: "King and rook. Both. He hops the knight in." },
      { key: "3", name: "Time Scramble", blurb: "Rook-pawn spam. Your clock hates this." },
      { key: "4", name: "Zwischenzug", blurb: "An in-between move. A counter. He is not tilted." },
      { key: "R", name: "Brilliant Sacrifice", blurb: "He hangs the queen on purpose. Guard break. It's a brilliant." },
      { key: "G", name: "Vessel: Stockfish", blurb: "The engine enters. Press G again to cash out Tablebase." },
    ],
    vessel: [
      { key: "E", name: "Engine Tempo", blurb: "Slashes along the rank. Still a combo." },
      { key: "1", name: "Open File", blurb: "A file opens across the board." },
      { key: "2", name: "Seventh Rank", blurb: "Up close. Worse if the king is already low." },
      { key: "3", name: "Mate in One", blurb: "Stockfish says this is the move. A beam." },
      { key: "4", name: "The Engine Line", blurb: "One cut. Jump it or don't." },
      { key: "R", name: "Smothered Mate", blurb: "The knight hops in. His own pieces take the escape squares." },
      { key: "G", name: "Tablebase", blurb: "Forced mate. There is no defense. Ends the vessel." },
    ],
  },
};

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
