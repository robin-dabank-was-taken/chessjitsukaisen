import {
  CHARS,
  CHAT_USERS,
  GRAVITY,
  GROUND,
  HIKARU_HURT,
  HIKARU_TAUNTS,
  IDLE_CHAT,
  KO_LINES,
  LEVY_HURT,
  LEVY_TAUNTS,
  WALL,
  WORLD_W,
} from "./data.js";
import { play } from "./audio.js";
import { speakLine } from "./voice.js";

const PIN_CD = 4.8;

export function blankInput() {
  return {
    axis: 0,
    jump: false,
    down: false,
    attack: false,
    block: false,
    dash: false,
    ult: false,
    special: false,
    taunt: false,
    skills: [false, false, false, false],
  };
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function pick(list) {
  return list[(Math.random() * list.length) | 0];
}

function hurtbox(f) {
  const h = f.dummy ? 150 : 116;
  const w = f.dummy ? 70 : 48;
  return { x: f.x - w / 2, y: f.y - h, w, h };
}

function hitRect(f, hb) {
  const w = hb.w;
  const h = hb.h;
  const x = f.facing === 1 ? f.x + hb.ox : f.x - hb.ox - w;
  const y = f.y - hb.oy + (f.visualDy || 0);
  return { x, y, w, h };
}

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class Game {
  constructor() {
    this.phase = "menu";
    this.time = 0;
    this.mode = "cpu";
    this.you = "levy";
    this.opp = "hikaru";
    this.fighters = [];
    this.projectiles = [];
    this.particles = [];
    this.floats = [];
    this.ghosts = [];
    this.chat = [];
    this.banner = null;
    this.bannerQ = [];
    this.camX = 400;
    this.shake = 0;
    this.flash = 0;
    this.flashColor = "#fff";
    this.hitstop = 0;
    this.timeScale = 1;
    this.slowT = 0;
    this.introT = 0;
    this.koT = 0;
    this.winner = null;
    this.loser = null;
    this.koLine = "";
    this.koTitle = "";
    this.idleChatT = 2.5;
    this.comboText = "";
    this.comboLife = 0;
    this.comboWho = -1;
    this.beams = [];
    this.arrows = [];
  }

  start(you, opp, mode) {
    this.you = you;
    this.opp = opp;
    this.mode = mode;
    this.phase = "intro";
    this.introT = 2.35;
    this.koT = 0;
    this.winner = null;
    this.loser = null;
    this.projectiles = [];
    this.particles = [];
    this.floats = [];
    this.ghosts = [];
    this.chat = [];
    this.banner = null;
    this.bannerQ = [];
    this.beams = [];
    this.arrows = [];
    this.hitstop = 0;
    this.slowT = 0;
    this.shake = 0;
    this.time = 0;
    const leftId = you;
    const rightId = mode === "analysis" ? "king" : opp;
    const aiRight = mode === "cpu";
    this.fighters = [
      this.makeFighter(leftId, 760, 1, false),
      this.makeFighter(rightId, 1440, -1, aiRight),
    ];
    this.fighters[0].team = 0;
    this.fighters[1].team = 1;
    this.hintT = 9;
    if (leftId === rightId) this.fighters[1].alt = true;
    this.bannerSet("TOUCH MOVE", "the game is live the moment the clock starts", "#f3e6d0", 4, 1.4);
    this.chatBurst([
      ["touchMoveMod", "touch move. no takebacks."],
      ["londonEnjoyer", "hi guys"],
      ["notTilted", "im not tilted"],
    ]);
  }

  makeFighter(id, x, facing, ai) {
    const dummy = id === "king";
    const base = dummy
      ? {
          id: "king",
          name: "Resigned King",
          title: "He said he resigned",
          accent: "#f3e6d0",
          skin: "#e7d3a1",
          hair: "#f3e6d0",
          cloth: "#f7f1e4",
          trim: "#c9a24a",
        }
      : CHARS[id];
    return {
      id,
      dummy,
      ai,
      name: base.name,
      title: base.title,
      accent: base.accent,
      skin: base.skin,
      hair: base.hair,
      cloth: base.cloth,
      trim: base.trim,
      x,
      y: GROUND,
      vx: 0,
      vy: 0,
      facing,
      hp: dummy ? 100 : id === "hikaru" ? 96 : 104,
      maxHp: dummy ? 100 : id === "hikaru" ? 96 : 104,
      meter: this.mode === "analysis" ? 100 : 0,
      clock: id === "hikaru" ? 60 : 180,
      clockName: dummy ? "DAILY" : base.clock || "RAPID",
      onGround: true,
      state: "idle",
      pose: "idle",
      anim: Math.random() * 6,
      action: null,
      hitstun: 0,
      blockT: 0,
      knockT: 0,
      invuln: 0,
      poise: 0,
      blocking: false,
      launched: false,
      lockT: 0,
      counterT: 0,
      counterCd: 0,
      pinCharges: id === "levy" ? 1 : 0,
      pinCd: 0,
      kit: "base",
      formT: 0,
      tablebaseUsed: false,
      cds: {},
      combo: 0,
      freeT: 1,
      m1: 0,
      m1T: 0,
      connected: false,
      brilliantT: 0,
      brilliantCd: 0,
      brilliantTarget: null,
      airDash: true,
      coyote: 0,
      jumpBuf: 0,
      atkBuf: 0,
      dashBuf: 0,
      skillBuf: -1,
      specialBuf: 0,
      speech: null,
      visualDy: 0,
      squash: 0,
      panicked: false,
      hurtBark: 0,
      idleBark: 2 + Math.random() * 3,
      aiT: 0.4,
      react: 0,
      blockHold: 0,
      axis: 0,
      slowT: 0,
      suctionT: 0,
      suctionX: 0,
      ghostT: 0,
      team: 0,
      alt: false,
    };
  }

  foe(f) {
    return this.fighters[0] === f ? this.fighters[1] : this.fighters[0];
  }

  update(realDt, inputs) {
    if (realDt > 0.05) realDt = 0.05;
    this.time += realDt;
    if (this.slowT > 0) {
      this.slowT -= realDt;
      this.timeScale = 0.4;
    } else if (this.phase === "ko") {
      this.timeScale = this.koT < 1.1 ? 0.45 : 1;
    } else {
      this.timeScale = 1;
    }
    if (this.phase === "menu" || this.phase === "pause") {
      this.updateVfx(realDt);
      return;
    }
    if (this.hitstop > 0) {
      this.hitstop -= realDt;
      this.shake = Math.max(0, this.shake - realDt * 2.4);
      return;
    }
    const dt = realDt * this.timeScale;
    if (this.phase === "intro") {
      this.introT -= dt;
      if (this.introT <= 0) {
        this.phase = "fight";
        this.bannerSet("FIGHT", "touch move", "#f3e6d0", 6, 0.7);
      }
    }
    const allow = this.phase === "fight";
    const p1 = allow ? inputs?.p1 || blankInput() : blankInput();
    const p2 =
      allow && this.mode === "local" ? inputs?.p2 || blankInput() : blankInput();
    this.updateFighter(this.fighters[0], p1, dt, false);
    if (this.fighters[1].ai && allow) this.runAi(this.fighters[1], dt);
    this.updateFighter(this.fighters[1], this.fighters[1].ai || !allow ? this.aiInput(this.fighters[1]) : p2, dt, this.fighters[1].ai);
    this.separate();
    this.updateProjectiles(dt);
    this.updateBeams(dt);
    this.updateVfx(dt);
    this.updateCamera(dt);
    this.idleChatT -= dt;
    if (this.idleChatT <= 0 && this.phase === "fight") {
      this.idleChatT = 3.4 + Math.random() * 2.6;
      this.chatLine(pick(CHAT_USERS), pick(IDLE_CHAT));
    }
    if (this.phase === "ko") this.koT += realDt;
    this.flash = Math.max(0, this.flash - realDt * 1.6);
    this.shake = Math.max(0, this.shake - realDt * 2.2);
    if (this.comboLife > 0) this.comboLife -= dt;
    if (this.hintT > 0) this.hintT -= dt;
  }

  aiInput(f) {
    const input = blankInput();
    input.axis = f.axis || 0;
    input.block = f.blockHold > 0;
    return input;
  }

  runAi(f, dt) {
    f.aiT -= dt;
    f.react = Math.max(0, f.react - dt);
    f.blockHold = Math.max(0, f.blockHold - dt);
    if (f.aiT > 0) return;
    f.aiT = 0.1 + Math.random() * 0.08;
    if (f.dummy || f.dead || this.phase !== "fight") return;
    const opp = this.foe(f);
    if (f.brilliantT > 0 && Math.random() < 0.45) {
      this.doBrilliant(f, opp);
      return;
    }
    if (!this.isFree(f) && !(f.action && f.action.cancel && f.connected)) return;
    const dx = opp.x - f.x;
    const dist = Math.abs(dx);
    const dir = Math.sign(dx) || f.facing;
    f.facing = dir > 0 ? 1 : -1;
    if (opp.action && dist < 190 && f.react <= 0 && this.isFree(f)) {
      f.react = 0.28 + Math.random() * 0.15;
      const r = Math.random();
      if (f.id === "hikaru" && f.kit === "base" && (f.cds.zwischen || 0) <= 0 && r < 0.42) {
        this.trySkill(f, opp, 3);
        return;
      }
      if (r < 0.55) {
        f.blockHold = 0.32;
        f.axis = 0;
        return;
      }
      if ((f.cds.dash || 0) <= 0 && r < 0.78) {
        this.tryDash(f, -dir);
        return;
      }
    }
    if (f.meter >= 100 && dist < 460 && Math.random() < 0.55 && this.isFree(f)) {
      this.tryUlt(f, opp);
      return;
    }
    if (f.kit === "vessel") {
      if (f.formT < 3.2 && f.formT > 0.8 && (opp.hp < 42 || Math.random() < 0.18)) {
        this.tryUlt(f, opp);
        return;
      }
      if (dist > 190 && (f.cds.file || 0) <= 0 && Math.random() < 0.65) return this.trySkill(f, opp, 0);
      if (dist < 130 && (f.cds.rank || 0) <= 0 && Math.random() < 0.6) return this.trySkill(f, opp, 1);
      if (dist < 150 && (f.cds.smother || 0) <= 0 && Math.random() < 0.48) return this.trySpecial(f, opp);
      if (dist > 70 && dist < 280 && (f.cds.mate || 0) <= 0 && Math.random() < 0.35) return this.trySkill(f, opp, 2);
      if (dist < 420 && (f.cds.engine || 0) <= 0 && Math.random() < 0.22) return this.trySkill(f, opp, 3);
    }
    if (!this.isFree(f)) {
      if (f.action?.cancel && f.connected) this.tryM1(f, opp);
      return;
    }
    if (dist > 250) {
      f.axis = dir > 0 ? 1 : -1;
      if (f.id === "levy" && (f.cds.attract || 0) <= 0 && Math.random() < 0.55) return this.trySkill(f, opp, 0);
      if (f.id === "hikaru" && (f.cds.fork || 0) <= 0 && dist < 380 && Math.random() < 0.4) return this.trySkill(f, opp, 1);
      if (dist > 420 && (f.cds.dash || 0) <= 0 && Math.random() < 0.35) this.tryDash(f, dir);
      return;
    }
    if (dist > 100) {
      f.axis = dir > 0 ? 1 : -1;
      if (f.id === "levy") {
        if ((f.cds.double || 0) <= 0 && dist < 230 && Math.random() < 0.42) return this.trySpecial(f, opp);
        if ((f.cds.scholar || 0) <= 0 && Math.random() < 0.4) return this.trySkill(f, opp, 2);
        if ((f.cds.rook || 0) <= 0 && Math.random() < 0.45) return this.trySkill(f, opp, 1);
        if ((f.cds.passant || 0) <= 0 && Math.random() < 0.35) return this.trySkill(f, opp, 3);
      } else if (f.kit === "base") {
        if ((f.cds.sacrifice || 0) <= 0 && dist < 170 && Math.random() < 0.4) return this.trySpecial(f, opp);
        if ((f.cds.scramble || 0) <= 0 && Math.random() < 0.42) return this.trySkill(f, opp, 2);
        if ((f.cds.swindle || 0) <= 0 && dist < 170 && Math.random() < 0.5) return this.trySkill(f, opp, 0);
        if ((f.cds.fork || 0) <= 0 && Math.random() < 0.35) return this.trySkill(f, opp, 1);
      }
      return;
    }
    f.axis = Math.random() < 0.2 ? -dir : 0;
    if (Math.random() < 0.82) this.tryM1(f, opp);
  }

  updateFighter(f, input, dt, isAi) {
    if (!f) return;
    f.anim += dt;
    f.squash = Math.max(0, f.squash - dt);
    f.visualDy = 0;
    f.hitstun = Math.max(0, f.hitstun - dt);
    f.blockT = Math.max(0, f.blockT - dt);
    f.knockT = Math.max(0, f.knockT - dt);
    f.invuln = Math.max(0, f.invuln - dt);
    f.lockT = Math.max(0, f.lockT - dt);
    f.counterT = Math.max(0, f.counterT - dt);
    f.brilliantT = Math.max(0, f.brilliantT - dt);
    f.brilliantCd = Math.max(0, f.brilliantCd - dt);
    f.m1T = Math.max(0, f.m1T - dt);
    f.suctionT = Math.max(0, f.suctionT - dt);
    f.slowT = Math.max(0, f.slowT - dt);
    f.hurtBark = Math.max(0, f.hurtBark - dt);
    if (f.pinCharges <= 0 && f.id === "levy") {
      f.pinCd -= dt;
      if (f.pinCd <= 0) {
        f.pinCharges = 1;
        f.pinCd = 0;
        this.float(f.x, f.y - 140, "defended", "#79c7ff", false);
      }
    }
    for (const k of Object.keys(f.cds)) f.cds[k] = Math.max(0, f.cds[k] - dt * (this.mode === "analysis" ? 2.4 : 1));
    if (f.speech) {
      f.speech.life -= dt;
      if (f.speech.life <= 0) f.speech = null;
    }
    if (f.formT > 0) {
      f.formT -= dt;
      if (f.formT <= 0) this.endVessel(f, false);
    }
    f.clock = Math.max(0, f.clock - dt * (f.id === "hikaru" ? 1 : 0.35));
    if (f.hitstun <= 0 && f.knockT <= 0 && !f.launched && !f.action) f.freeT += dt;
    else f.freeT = 0;
    if (f.freeT > 0.48) f.combo = 0;

    if (f.dead) {
      this.physics(f, dt, true);
      f.pose = "down";
      return;
    }

    if (f.dummy && f.knockT > 0) {
      this.physics(f, dt, true);
      f.pose = "down";
      return;
    }

    const opp = this.foe(f);
    if (input.jump) f.jumpBuf = 0.12;
    else f.jumpBuf -= dt;
    if (input.attack) f.atkBuf = 0.14;
    else f.atkBuf -= dt;
    if (input.dash) f.dashBuf = 0.1;
    else f.dashBuf -= dt;
    const skillI = input.skills.findIndex(Boolean);
    if (skillI >= 0) f.skillBuf = skillI;
    if (input.special) f.specialBuf = 0.14;
    else f.specialBuf = Math.max(0, (f.specialBuf || 0) - dt);

    if (f.brilliantT > 0 && (input.attack || f.atkBuf > 0) && f.brilliantCd <= 0 && !isAi) {
      this.doBrilliant(f, opp);
      f.atkBuf = 0;
    }

    if (f.knockT > 0) {
      this.physics(f, dt, true);
      f.pose = "down";
      f.blocking = false;
      return;
    }

    if (f.hitstun > 0) {
      this.physics(f, dt, false);
      f.pose = "hurt";
      f.blocking = false;
      f.action = null;
      if (f.onGround && f.launched && f.vy === 0) this.landLaunch(f, input);
      return;
    }

    if (f.launched && f.onGround) this.landLaunch(f, input);

    if (f.action) {
      this.stepAction(f, opp, dt);
      this.physics(f, dt, !!f.action?.stickGround);
      if (f.action?.cancel && f.connected && (input.attack || f.atkBuf > 0) && f.action.t > f.action.cancelAt) {
        f.action = null;
        f.atkBuf = 0;
        this.tryM1(f, opp);
      } else if (f.action && f.dashBuf > 0 && f.connected && f.action.t > (f.action.cancelAt || 0.2)) {
        f.action = null;
        this.tryDash(f, input.axis || f.facing);
      }
      this.syncPose(f);
      return;
    }

    if (f.counterT > 0) {
      this.physics(f, dt, false);
      f.pose = "counter";
      f.vx *= 0.6;
      return;
    }

    if (!this.isFree(f)) {
      this.physics(f, dt, false);
      this.syncPose(f);
      return;
    }

    if (f.lockT > 0) {
      f.vx = 0;
      f.pose = "calc";
      this.physics(f, dt, false);
      return;
    }

    if (f.blockT > 0 || (input.block && f.onGround)) {
      f.blocking = true;
      f.vx *= 0.5;
      f.pose = "block";
      f.axis = 0;
      this.physics(f, dt, false);
      if (f.blockT <= 0 && !input.block) f.blocking = false;
      return;
    }
    f.blocking = false;

    if (f.dashBuf > 0) {
      f.dashBuf = 0;
      if (this.tryDash(f, input.axis || f.facing)) {
        this.physics(f, dt, false);
        return;
      }
    }

    if (input.taunt) this.tryTaunt(f);

    if (input.ult) this.tryUlt(f, opp);
    if (!f.action && f.specialBuf > 0) {
      f.specialBuf = 0;
      this.trySpecial(f, opp);
    }
    if (f.skillBuf >= 0 && !f.action) {
      const idx = f.skillBuf;
      f.skillBuf = -1;
      this.trySkill(f, opp, idx);
    }
    if ((input.attack || f.atkBuf > 0) && !f.action && f.counterT <= 0) {
      f.atkBuf = 0;
      if (!f.onGround && input.down) this.startSlam(f);
      else if (!f.onGround) this.startAir(f);
      else this.tryM1(f, opp);
    }

    if (!f.action && f.counterT <= 0) {
      const speed = (f.id === "hikaru" ? 340 : 280) * (f.kit === "vessel" ? 1.12 : 1) * (f.slowT > 0 ? 0.62 : 1);
      const axis = isAi ? f.axis : input.axis;
      if (!isAi) f.axis = axis;
      if (axis) f.facing = axis > 0 ? 1 : -1;
      const want = (axis || 0) * speed;
      f.vx += (want - f.vx) * Math.min(1, dt * 10);
      if (!f.onGround && input.down) f.vy += 900 * dt;
      if ((input.jump || f.jumpBuf > 0) && (f.onGround || f.coyote > 0)) {
        f.vy = f.id === "hikaru" ? -690 : -660;
        f.onGround = false;
        f.coyote = 0;
        f.jumpBuf = 0;
        f.airDash = true;
      }
      if (Math.abs(f.vx) < 8 && !axis) f.vx = 0;
    }

    if (!f.action) {
      f.idleBark -= dt;
      if (f.idleBark <= 0 && this.phase === "fight" && !f.dummy) {
        f.idleBark = 7 + Math.random() * 4;
        this.say(f, pick(f.id === "levy" ? LEVY_TAUNTS : HIKARU_TAUNTS), 0);
      }
    }

    this.physics(f, dt, false);
    this.faceFoe(f, opp);
    this.syncPose(f);
    if (f.hp < f.maxHp * 0.28 && !f.panicked && !f.dummy) {
      f.panicked = true;
      this.say(
        f,
        f.id === "levy"
          ? { text: "Oh no. No. No no no.", mood: "panic" }
          : { text: "I'm not tilted. I'm not.", mood: "tilt" },
        2
      );
      this.chatBurst(
        f.id === "levy"
          ? [
              ["hangingQueen", "OH NO MY QUEEN"],
              ["londonEnjoyer", "we can salvage this"],
            ]
          : [
              ["notTilted", "HES NOT TILTED"],
              ["mouseSlip", "lag. it was lag."],
            ]
      );
    }
  }

  faceFoe(f, opp) {
    if (!opp || f.action || f.hitstun > 0 || f.dummy) return;
    if (Math.abs(f.vx) < 20 && f.onGround) f.facing = opp.x < f.x ? -1 : 1;
  }

  isFree(f) {
    return !f.dead && f.knockT <= 0 && f.hitstun <= 0 && !f.action && f.counterT <= 0 && f.lockT <= 0 && f.blockT <= 0;
  }

  physics(f, dt, stick) {
    const grav = GRAVITY * (f.action?.lightGrav ? 0.45 : 1);
    if (!stick) f.vy += grav * dt;
    if (!f.onGround && f.axis < 0 && f.action == null) {
      /* fastfall handled via input in caller by boosting vy */
    }
    f.y += f.vy * dt;
    f.x += f.vx * dt;
    if (f.suctionT > 0) {
      const dx = f.suctionX - f.x;
      f.vx += clamp(dx, -1, 1) * 1700 * dt;
    }
    if (f.hitstun > 0) f.vx *= Math.pow(0.18, dt);
    const wasAir = !f.onGround;
    if (f.y >= GROUND) {
      if (wasAir && f.vy > 280) {
        f.squash = 0.12;
        this.burst(f.x, GROUND, "#e7d3a1", 6, 80);
      }
      f.y = GROUND;
      if (f.vy > 0) f.vy = 0;
      f.onGround = true;
      f.coyote = 0.1;
      if (f.launched && f.hitstun <= 0 && f.knockT <= 0) this.landLaunch(f, null);
    } else {
      f.onGround = false;
      f.coyote = Math.max(0, f.coyote - dt);
    }
    if (f.y < 120) {
      f.y = 120;
      f.vy = Math.max(0, f.vy);
    }
    f.x = clamp(f.x, WALL, WORLD_W - WALL);
    if ((f.state === "dash" || f.action?.id === "dash") && f.ghostT <= 0) {
      f.ghostT = 0.03;
      this.ghosts.push({
        x: f.x,
        y: f.y,
        facing: f.facing,
        id: f.id,
        kit: f.kit,
        life: 0.18,
        skin: f.skin,
        cloth: f.cloth,
        hair: f.hair,
        trim: f.trim,
        visualDy: f.visualDy,
      });
    }
    f.ghostT = Math.max(0, f.ghostT - dt);
  }

  landLaunch(f, input) {
    if (!f.launched) return;
    if (!f.onGround) return;
    f.launched = false;
    const tech = input ? input.dash || f.dashBuf > 0 : f.dashBuf > 0;
    if (tech) {
      f.hitstun = 0;
      f.knockT = 0;
      f.invuln = 0.26;
      f.vx = -f.facing * 360;
      f.dashBuf = 0;
      this.float(f.x, f.y - 120, f.id === "hikaru" ? "PREMOVED" : "CASTLED", "#f3e6d0", true);
      play("whoosh");
      return;
    }
    f.hitstun = 0;
    f.knockT = 0.72;
    f.vx *= 0.25;
    f.pose = "down";
  }

  syncPose(f) {
    if (f.dead || f.knockT > 0) f.pose = "down";
    else if (f.hitstun > 0) f.pose = "hurt";
    else if (f.counterT > 0) f.pose = "counter";
    else if (f.action) f.pose = f.action.pose || "punch";
    else if (f.blocking || f.blockT > 0) f.pose = "block";
    else if (!f.onGround) f.pose = "air";
    else if (Math.abs(f.vx) > 40) f.pose = "walk";
    else if (f.lockT > 0) f.pose = "calc";
    else f.pose = "idle";
  }

  separate() {
    const [a, b] = this.fighters;
    if (!a || !b) return;
    const solid = (f) => !f.dead && f.hitstun <= 0 && f.knockT <= 0 && !f.launched && !f.action?.intangible && f.invuln <= 0;
    if (!solid(a) || !solid(b)) return;
    const minDist = a.dummy || b.dummy ? 70 : 46;
    const dx = a.x - b.x;
    if (Math.abs(dx) >= minDist) return;
    const push = (minDist - Math.abs(dx)) / 2;
    const s = dx === 0 ? 1 : Math.sign(dx);
    a.x = clamp(a.x + s * push, WALL, WORLD_W - WALL);
    b.x = clamp(b.x - s * push, WALL, WORLD_W - WALL);
  }

  tryDash(f, dir) {
    if ((f.cds.dash || 0) > 0) return false;
    if (!f.onGround && !f.airDash) return false;
    const d = dir === 0 ? f.facing : dir > 0 ? 1 : -1;
    f.facing = d;
    f.vx = d * (f.id === "hikaru" ? 980 : 860);
    f.cds.dash = f.id === "hikaru" ? 0.62 : 0.92;
    if (!f.onGround) {
      f.airDash = false;
      f.vy = Math.min(f.vy, -40);
    }
    f.invuln = f.id === "hikaru" ? 0.14 : 0.1;
    f.action = {
      id: "dash",
      t: 0,
      dur: 0.18,
      pose: "dash",
      stickGround: false,
      intangible: true,
      hits: [],
    };
    play("whoosh");
    this.float(f.x, f.y - 110, f.id === "levy" ? "O-O" : "PREMOVE", f.accent, false);
    return true;
  }

  tryTaunt(f) {
    if ((f.cds.taunt || 0) > 0 || !this.isFree(f)) return;
    f.cds.taunt = 2.2;
    const line = pick(f.id === "levy" ? LEVY_TAUNTS : HIKARU_TAUNTS);
    this.say(f, line, 2);
    play("taunt");
    f.action = { id: "taunt", t: 0, dur: 0.55, pose: "taunt", hits: [], stickGround: true };
  }

  say(f, line, priority = 1) {
    const text = typeof line === "string" ? line : line.text;
    const mood = typeof line === "string" ? "default" : line.mood || "default";
    f.speech = { text, life: Math.min(3.4, 1.35 + text.length * 0.028) };
    speakLine(f.id === "king" ? "king" : f.id, text, mood, priority);
  }

  tryM1(f, opp) {
    if (f.dummy) return;
    const chain = f.m1T > 0;
    const max = f.id === "hikaru" && f.kit === "base" ? 5 : 4;
    const index = chain ? f.m1 % max : 0;
    const last = index === max - 1;
    const fast = f.id === "hikaru";
    const startup = (fast ? 0.05 : 0.07) * (f.kit === "vessel" ? 0.9 : 1);
    const active = 0.06;
    const recovery = last ? 0.28 : fast ? 0.12 : 0.16;
    const notes =
      f.id === "levy"
        ? ["Nf3", "Bc4", "O-O", "Re1+"]
        : f.kit === "vessel"
          ? ["Rxg7", "Rxf7", "Qh7+", "Qf7#"]
          : ["e4", "c5", "Nf3", "d6", "d4"];
    const dmgs = f.kit === "vessel" ? [5, 5, 6, 11] : fast ? [3.2, 3.2, 3.4, 3.6, 8] : [4.2, 4.2, 5, 9];
    f.facing = opp.x < f.x ? -1 : 1;
    f.action = {
      id: "m1",
      t: 0,
      dur: startup + active + recovery,
      startup,
      cancelAt: startup + active,
      cancel: !last,
      pose: last ? "kick" : "punch",
      lunge: last ? 80 : fast ? 280 : 220,
      stickGround: true,
      hits: [
        {
          at: startup,
          done: false,
          dmg: dmgs[index],
          stun: last ? 0.22 : fast ? 0.2 : 0.26,
          kb: last ? 360 : 70,
          lift: last ? -430 : 0,
          launch: last,
          hb: { ox: 24, oy: 96, w: last ? 78 : 62, h: 40 },
          popup: notes[index] || "check",
          hitstop: last ? 0.07 : 0.04,
          poise: 12,
          brilliant: last,
        },
      ],
    };
    f.m1 = index + 1;
    f.connected = false;
    play("whoosh");
  }

  startAir(f) {
    f.action = {
      id: "air",
      t: 0,
      dur: 0.38,
      pose: "kick",
      hits: [
        {
          at: 0.08,
          done: false,
          dmg: 7,
          stun: 0.28,
          kb: 80,
          lift: -280,
          launch: true,
          hb: { ox: 20, oy: 70, w: 66, h: 48 },
          popup: "Nxe5",
          hitstop: 0.05,
        },
      ],
    };
    f.vx = f.facing * 160;
  }

  startSlam(f) {
    f.vy = 980;
    f.action = {
      id: "slam",
      t: 0,
      dur: 0.55,
      pose: "slam",
      hits: [
        {
          at: 0.12,
          done: false,
          dmg: 11,
          stun: 0.48,
          kb: 40,
          lift: -520,
          launch: true,
          guardBreak: true,
          hb: { ox: -30, oy: 36, w: 110, h: 44 },
          popup: "BACK RANK",
          banner: ["BACK RANK", "you never castled"],
          hitstop: 0.08,
          poise: 40,
        },
      ],
    };
  }

  trySkill(f, opp, index) {
    if (f.dummy || !this.canStart(f)) return false;
    if (f.id === "levy") return this.levySkill(f, opp, index);
    if (f.kit === "vessel") return this.vesselSkill(f, opp, index);
    return this.hikaruSkill(f, opp, index);
  }

  canStart(f) {
    if (f.dead || f.hitstun > 0 || f.knockT > 0 || f.lockT > 0) return false;
    if (f.counterT > 0) return false;
    if (f.action && !(f.action.cancel && f.connected && f.action.t > f.action.cancelAt)) return false;
    return true;
  }

  levySkill(f, opp, index) {
    if (index === 0) {
      if ((f.cds.attract || 0) > 0) return false;
      f.cds.attract = 6.5;
      f.action = { id: "attract", t: 0, dur: 0.35, pose: "cast", hits: [], lunge: 0 };
      this.projectiles.push({
        kind: "knight",
        x: f.x + f.facing * 40,
        y: f.y - 86,
        vx: f.facing * 720,
        vy: -80,
        life: 0.48,
        r: 18,
        owner: f,
        color: "#79c7ff",
        grav: 220,
        hit: false,
        pop: "Knight hanging!",
      });
      this.float(f.x, f.y - 150, "ATTRACTION SACRIFICE", "#79c7ff", true);
      play("whoosh");
      return true;
    }
    if (index === 1) {
      if ((f.cds.rook || 0) > 0) return false;
      f.cds.rook = 7.5;
      f.facing = opp.x < f.x ? -1 : 1;
      f.action = {
        id: "rook",
        t: 0,
        dur: 0.48,
        pose: "cast",
        hits: [
          {
            at: 0.28,
            done: false,
            dmg: 14,
            stun: 0.42,
            kb: 560,
            lift: -180,
            launch: true,
            bypass: true,
            hb: { ox: 30, oy: 100, w: 150, h: 70 },
            popup: "Rxe1+",
            banner: ["THE ROOK.", "it was behind the bishop"],
            hitstop: 0.09,
            poise: 50,
          },
        ],
      };
      play("whoosh");
      return true;
    }
    if (index === 2) {
      if ((f.cds.scholar || 0) > 0) return false;
      f.cds.scholar = 10;
      f.facing = opp.x < f.x ? -1 : 1;
      const notes = [
        ["1. e4", 4],
        ["2. Qh5", 4],
        ["3. Bc4", 5],
        ["4. Qxf7", 9],
      ];
      f.action = {
        id: "scholar",
        t: 0,
        dur: 0.92,
        pose: "rush",
        stick: true,
        stickGround: true,
        poiseOn: 28,
        hits: notes.map((n, i) => ({
          at: 0.1 + i * 0.18,
          done: false,
          dmg: n[1],
          stun: i === 3 ? 0.4 : 0.28,
          kb: i === 3 ? 420 : 40,
          lift: i === 3 ? -380 : 0,
          launch: i === 3,
          hb: { ox: 20, oy: 96, w: 70, h: 46 },
          popup: n[0],
          hitstop: i === 3 ? 0.08 : 0.035,
          brilliant: i === 3,
          poise: 16,
        })),
      };
      this.bannerSet("SCHOLAR'S MATE", "how to win at chess in four moves", "#79c7ff", 5, 0.9);
      this.chatBurst([
        ["scholarsMate", "SCHOLARS MATE LMAOO"],
        ["accuracy12", "in 2026??"],
        ["londonEnjoyer", "he did the video"],
      ]);
      return true;
    }
    if (index === 3) {
      if ((f.cds.passant || 0) > 0) return false;
      f.cds.passant = 5.6;
      f.facing = opp.x < f.x ? -1 : 1;
      f.action = {
        id: "passant",
        t: 0,
        dur: 0.26,
        pose: "kick",
        intangible: true,
        noGrav: true,
        speed: 1100,
        hits: [
          {
            at: 0.12,
            done: false,
            dmg: 12,
            stun: 0.38,
            kb: 300,
            lift: -80,
            bypass: true,
            hb: { ox: -20, oy: 100, w: 90, h: 60 },
            popup: "dxe6 e.p.",
            banner: ["GOOGLE EN PASSANT", "holy hell"],
            hitstop: 0.08,
            poise: 30,
          },
        ],
      };
      f.invuln = 0.2;
      play("passant");
      return true;
    }
    return false;
  }

  hikaruSkill(f, opp, index) {
    if (index === 0) {
      if ((f.cds.swindle || 0) > 0) return false;
      f.cds.swindle = 6.2;
      f.facing = opp.x < f.x ? -1 : 1;
      f.action = {
        id: "swindle",
        t: 0,
        dur: 0.42,
        pose: "punch",
        lunge: 200,
        stickGround: true,
        hits: [
          {
            at: 0.08,
            done: false,
            dmg: 7,
            stun: 0.32,
            kb: 40,
            hb: { ox: 24, oy: 96, w: 64, h: 40 },
            popup: "it's winning",
            hitstop: 0.04,
          },
        ],
        follow: { at: 0.4, dmg: 10, bypass: true, popup: "WAIT. THE SWINDLE." },
      };
      return true;
    }
    if (index === 1) {
      if ((f.cds.fork || 0) > 0) return false;
      f.cds.fork = 7;
      f.facing = opp.x < f.x ? -1 : 1;
      f.vy = -460;
      f.onGround = false;
      f.action = {
        id: "fork",
        t: 0,
        dur: 0.55,
        pose: "kick",
        lightGrav: true,
        hits: [
          {
            at: 0.12,
            done: false,
            dmg: 6,
            stun: 0.26,
            kb: 30,
            hb: { ox: 10, oy: 80, w: 80, h: 70 },
            popup: "N fork",
            hitstop: 0.04,
          },
          {
            at: 0.28,
            done: false,
            dmg: 9,
            stun: 0.4,
            kb: 340,
            lift: -300,
            launch: true,
            hb: { ox: 16, oy: 90, w: 84, h: 64 },
            popup: "king AND rook",
            banner: ["FORK", "king and rook. both."],
            hitstop: 0.07,
          },
        ],
      };
      return true;
    }
    if (index === 2) {
      if ((f.cds.scramble || 0) > 0) return false;
      f.cds.scramble = 9.5;
      f.facing = opp.x < f.x ? -1 : 1;
      const notes = ["a4", "h4", "a5", "h5", "Ra6", "Rh6", "a6", "FLAG"];
      f.action = {
        id: "scramble",
        t: 0,
        dur: 0.95,
        pose: "rush",
        stick: true,
        stickGround: true,
        poiseOn: 18,
        hits: notes.map((n, i) => ({
          at: 0.06 + i * 0.1,
          done: false,
          dmg: i === notes.length - 1 ? 6 : 2.1,
          stun: i === notes.length - 1 ? 0.45 : 0.22,
          kb: i === notes.length - 1 ? 300 : 24,
          lift: i === notes.length - 1 ? -260 : 0,
          launch: i === notes.length - 1,
          hb: { ox: 18, oy: 94, w: 64, h: 42 },
          popup: n,
          hitstop: 0.028,
          slow: i === notes.length - 1,
        })),
      };
      this.bannerSet("TIME SCRAMBLE", "rook pawns. your clock is the tactic.", "#e6c15a", 5, 0.85);
      return true;
    }
    if (index === 3) {
      if ((f.cds.zwischen || 0) > 0) return false;
      f.cds.zwischen = 7.5;
      f.counterT = 0.42;
      f.action = null;
      f.pose = "counter";
      this.float(f.x, f.y - 140, "ZWISCHENZUG", "#e6c15a", true);
      play("counter");
      return true;
    }
    return false;
  }

  vesselSkill(f, opp, index) {
    if (index === 0) {
      if ((f.cds.file || 0) > 0) return false;
      f.cds.file = 1.7;
      f.facing = opp.x < f.x ? -1 : 1;
      f.action = { id: "file", t: 0, dur: 0.28, pose: "cast", hits: [] };
      this.projectiles.push({
        kind: "slash",
        x: f.x + f.facing * 50,
        y: f.y - 84,
        vx: f.facing * 980,
        vy: 0,
        life: 0.32,
        r: 26,
        w: 70,
        h: 36,
        owner: f,
        color: "#7ef0ff",
        dmg: 12,
        kb: 420,
        lift: -120,
        stun: 0.34,
        bypass: true,
        popup: "Open file",
        hit: false,
      });
      return true;
    }
    if (index === 1) {
      if ((f.cds.rank || 0) > 0) return false;
      f.cds.rank = 2.1;
      f.facing = opp.x < f.x ? -1 : 1;
      const bonus = opp.hp < opp.maxHp * 0.45;
      f.action = {
        id: "rank",
        t: 0,
        dur: 0.48,
        pose: "rush",
        stick: true,
        stickGround: true,
        hits: [0, 1, 2, 3].map((i) => ({
          at: 0.06 + i * 0.09,
          done: false,
          dmg: (bonus ? 4.5 : 3.4) + (i === 3 ? 4 : 0),
          stun: i === 3 ? 0.4 : 0.24,
          kb: i === 3 ? 260 : 20,
          lift: i === 3 ? -200 : 0,
          launch: i === 3,
          bypass: true,
          hb: { ox: 10, oy: 96, w: 78, h: 50 },
          popup: i === 3 ? (bonus ? "seventh. it's mate anyway" : "Rxa7") : "rank",
          hitstop: 0.03,
        })),
      };
      if (bonus) this.bannerSet("SEVENTH RANK", "the king is already low. it's mate anyway.", "#ff3355", 6, 0.8);
      return true;
    }
    if (index === 2) {
      if ((f.cds.mate || 0) > 0) return false;
      f.cds.mate = 3.4;
      f.facing = opp.x < f.x ? -1 : 1;
      f.action = {
        id: "mate",
        t: 0,
        dur: 0.62,
        pose: "cast",
        hits: [
          {
            at: 0.36,
            done: false,
            dmg: 16,
            stun: 0.45,
            kb: 480,
            lift: -160,
            launch: true,
            bypass: true,
            guardBreak: true,
            hb: { ox: 20, oy: 108, w: 360, h: 48 },
            popup: "Qh7#",
            banner: ["MATE IN ONE", "stockfish says this is the move"],
            hitstop: 0.1,
            poise: 60,
          },
        ],
      };
      return true;
    }
    if (index === 3) {
      if ((f.cds.engine || 0) > 0) return false;
      f.cds.engine = 4.6;
      f.facing = opp.x < f.x ? -1 : 1;
      f.action = {
        id: "engine",
        t: 0,
        dur: 0.7,
        pose: "cast",
        poiseOn: 40,
        hits: [
          {
            at: 0.42,
            done: false,
            dmg: 18,
            stun: 0.5,
            kb: 640,
            lift: -80,
            launch: true,
            bypass: true,
            guardBreak: true,
            hb: { ox: -800, oy: 100, w: 1700, h: 36 },
            popup: "THE ENGINE LINE",
            banner: ["THE ENGINE LINE", "jump it. or don't."],
            hitstop: 0.11,
            poise: 70,
          },
        ],
      };
      return true;
    }
    return false;
  }

  trySpecial(f, opp) {
    if (f.dummy || !this.canStart(f)) return false;
    if (f.id === "levy") return this.doubleCheck(f, opp);
    if (f.kit === "vessel") return this.smotheredMate(f, opp);
    return this.brilliantSacrifice(f, opp);
  }

  doubleCheck(f, opp) {
    if ((f.cds.double || 0) > 0) return false;
    f.cds.double = 8;
    f.facing = opp.x < f.x ? -1 : 1;
    f.action = {
      id: "double",
      t: 0,
      dur: 0.64,
      pose: "kick",
      lunge: 420,
      stickGround: true,
      hits: [
        {
          at: 0.1,
          done: false,
          dmg: 7,
          stun: 0.3,
          kb: 36,
          hb: { ox: 22, oy: 100, w: 78, h: 52 },
          popup: "check, the bishop",
          hitstop: 0.045,
          poise: 18,
        },
        {
          at: 0.34,
          done: false,
          dmg: 13,
          stun: 0.5,
          kb: 500,
          lift: -440,
          launch: true,
          bypass: true,
          guardBreak: true,
          hb: { ox: 26, oy: 108, w: 92, h: 64 },
          popup: "CHECK. BOTH.",
          banner: ["DOUBLE CHECK", "you can't block both. the king has to move."],
          hitstop: 0.09,
          poise: 40,
          brilliant: true,
        },
      ],
    };
    this.chatBurst([
      ["rookBeliever", "DOUBLE CHECK"],
      ["londonEnjoyer", "the king has to move"],
      ["touchMoveMod", "you cant block both"],
    ]);
    play("whoosh");
    return true;
  }

  brilliantSacrifice(f, opp) {
    if ((f.cds.sacrifice || 0) > 0) return false;
    f.cds.sacrifice = 8.2;
    f.facing = opp.x < f.x ? -1 : 1;
    f.action = {
      id: "sacrifice",
      t: 0,
      dur: 0.52,
      pose: "punch",
      lunge: 260,
      stickGround: true,
      hits: [
        {
          at: 0.22,
          done: false,
          dmg: 14,
          stun: 0.5,
          kb: 380,
          lift: -480,
          launch: true,
          bypass: true,
          guardBreak: true,
          autoBrilliant: true,
          hb: { ox: 18, oy: 102, w: 86, h: 58 },
          popup: "Qxh7!!",
          banner: ["BRILLIANT SACRIFICE", "he hung the queen on purpose"],
          hitstop: 0.1,
          poise: 36,
        },
      ],
    };
    this.say(f, { text: "I hung it. On purpose. I knew that.", mood: "flat" }, 2);
    this.chatBurst([
      ["hangingQueen", "HE SACRIFICED"],
      ["accuracy12", "AND ITS BRILLIANT"],
    ]);
    play("whoosh");
    return true;
  }

  smotheredMate(f, opp) {
    if ((f.cds.smother || 0) > 0) return false;
    f.cds.smother = 3.3;
    f.facing = opp.x < f.x ? -1 : 1;
    f.action = {
      id: "smother",
      t: 0,
      dur: 0.5,
      pose: "kick",
      stick: true,
      stickGround: true,
      hits: [
        {
          at: 0.16,
          done: false,
          dmg: 16,
          stun: 0.55,
          kb: 220,
          lift: -240,
          launch: true,
          bypass: true,
          guardBreak: true,
          hb: { ox: 8, oy: 110, w: 78, h: 86 },
          popup: "Nxf7#",
          banner: ["SMOTHERED MATE", "his own pieces took the squares"],
          hitstop: 0.1,
          poise: 44,
        },
      ],
    };
    this.chatLine("tablebase", "smothered. the knight hops in.");
    play("heavy");
    return true;
  }

  tryUlt(f, opp) {
    if (f.dummy) return false;
    if (f.kit === "vessel") return this.cashout(f, opp);
    if (f.meter < 100 || !this.canStart(f)) return false;
    if (opp.action?.id === "ultwind") {
      this.domainClash(f, opp);
      return true;
    }
    f.meter = 0;
    f.action = {
      id: "ultwind",
      t: 0,
      dur: f.id === "levy" ? 0.55 : 0.5,
      pose: "ult",
      poiseOn: 90,
      stickGround: true,
      hits: [],
      ult: f.id,
    };
    play("ult");
    if (f.id === "levy") {
      this.bannerSet("DOMAIN EXPANSION", "unlimited analysis", "#c084fc", 10, 1.35);
      this.say(f, { text: "Alright. So. In this position, every defense loses.", mood: "teach" }, 3);
      this.chatBurst([
        ["londonEnjoyer", "HI GUYS"],
        ["enPassantFan", "DOMAIN??"],
        ["scholarsMate", "HOW TO WIN AT CHESS"],
      ]);
    } else {
      this.bannerSet("THE VESSEL", "stockfish has entered the game", "#7ef0ff", 10, 1.35);
      this.say(f, { text: "Chat. Engine's in. I'm not tilted.", mood: "hype" }, 3);
      this.chatBurst([
        ["tablebase", "STOCKFISH??"],
        ["notTilted", "HES NOT TILTED"],
        ["premoveDemon", "CLIP THAT"],
      ]);
    }
    this.flash = 0.45;
    this.flashColor = f.id === "levy" ? "#c084fc" : "#7ef0ff";
    this.shake = Math.max(this.shake, 0.7);
    return true;
  }

  cashout(f, opp) {
    if (f.formT < 0.7 || f.tablebaseUsed || !this.canStart(f)) return false;
    f.tablebaseUsed = true;
    f.action = {
      id: "tablebase",
      t: 0,
      dur: 0.85,
      pose: "ult",
      poiseOn: 70,
      stickGround: true,
      hits: [
        {
          at: 0.25,
          done: false,
          dmg: 8,
          stun: 0.7,
          kb: 80,
          lift: -40,
          bypass: true,
          guardBreak: true,
          hb: { ox: -200, oy: 120, w: 420, h: 110 },
          popup: "KQvK",
          hitstop: 0.06,
        },
        {
          at: 0.45,
          done: false,
          dmg: 8,
          stun: 0.7,
          kb: 80,
          lift: -40,
          bypass: true,
          guardBreak: true,
          hb: { ox: -200, oy: 120, w: 420, h: 110 },
          popup: "tablebase",
          hitstop: 0.06,
        },
        {
          at: 0.68,
          done: false,
          dmg: 12,
          stun: 0.7,
          kb: 520,
          lift: -360,
          launch: true,
          bypass: true,
          guardBreak: true,
          hb: { ox: -220, oy: 130, w: 460, h: 130 },
          popup: "FORCED MATE",
          banner: ["TABLEBASE", "there is no defense"],
          hitstop: 0.12,
        },
      ],
    };
    this.bannerSet("TABLEBASE", "forced mate. there is no defense.", "#ff3355", 10, 1.2);
    this.endVessel(f, true);
    return true;
  }

  endVessel(f, cashing) {
    if (f.kit !== "vessel" && !cashing) return;
    f.kit = "base";
    if (!cashing) {
      f.formT = 0;
      this.float(f.x, f.y - 150, "engine offline", "#7ef0ff", false);
    } else {
      f.formT = 0;
    }
  }

  domainClash(a, b) {
    a.action = null;
    b.action = null;
    a.meter = Math.max(a.meter, 50);
    b.meter = Math.max(b.meter, 50);
    a.vx = (a.x < b.x ? -1 : 1) * 420;
    b.vx = -a.vx;
    a.hitstun = 0.35;
    b.hitstun = 0.35;
    this.bannerSet("DOMAIN CLASH", "both engines exploded. it's equal. it's not.", "#f3e6d0", 10, 1.2);
    this.chatBurst([
      ["tablebase", "DOMAIN CLASH"],
      ["accuracy12", "both of you blundered"],
    ]);
    play("heavy");
  }

  releaseUlt(f, opp) {
    if (f.id === "levy") {
      opp.lockT = Math.max(opp.lockT, 1.05);
      opp.action = null;
      if (opp.poise < 50) opp.vx = 0;
      this.say(
        opp,
        opp.id === "levy"
          ? { text: "Oh no. There are too many lines.", mood: "panic" }
          : { text: "Wait. Wait wait. Too many lines.", mood: "tilt" },
        3
      );
      const ticks = 6;
      for (let i = 0; i < ticks; i++) {
        this.projectiles.push({
          kind: "arrow",
          x: opp.x + (i - 2.5) * 18,
          y: 180,
          vx: 0,
          vy: 0,
          life: 0.55 + i * 0.12,
          delay: i * 0.12,
          r: 10,
          owner: f,
          color: "#c084fc",
          dmg: 3.4,
          kb: 20,
          lift: 0,
          stun: 0.16,
          bypass: true,
          popup: i === ticks - 1 ? "!!" : "line",
          hit: false,
          mine: true,
        });
      }
      this.beams.push({
        x: f.x,
        y: f.y - 90,
        dir: f.facing,
        life: 0.45,
        max: 0.45,
        color: "#c084fc",
        delay: 0.78,
        owner: f,
        dmg: 14,
        done: false,
      });
      this.arrows.push({ life: 1.15, x: opp.x, y: opp.y });
      f.action = { id: "recover", t: 0, dur: 0.45, pose: "cast", hits: [], stickGround: true };
    } else {
      f.kit = "vessel";
      f.formT = 12;
      f.tablebaseUsed = false;
      f.pinCharges = 0;
      this.float(f.x, f.y - 160, "STOCKFISH ONLINE", "#7ef0ff", true);
      f.action = { id: "recover", t: 0, dur: 0.25, pose: "ult", hits: [], stickGround: true };
      this.burst(f.x, f.y - 70, "#7ef0ff", 18, 220);
    }
  }

  stepAction(f, opp, dt) {
    const a = f.action;
    if (!a) return;
    a.t += dt;
    if (a.poiseOn) f.poise = a.poiseOn;
    else f.poise = 0;
    if (a.lunge && a.t < (a.startup || 0.1)) f.vx = f.facing * a.lunge;
    else if (a.stickGround && !a.stick) f.vx *= Math.pow(0.02, dt);
    if (a.stick && opp && !opp.dead) {
      f.vx = 0;
      const desired = opp.x - f.facing * 58;
      const dx = desired - f.x;
      if (Math.sign(dx) === f.facing || Math.abs(dx) < 80) {
        f.x += clamp(dx, -540 * dt, 540 * dt);
      }
    }
    if (a.id === "passant") {
      f.vx = 0;
      f.vy = 0;
      f.x += f.facing * 1100 * dt;
      f.visualDy = -Math.sin(Math.min(1, a.t / a.dur) * Math.PI) * 48;
      f.invuln = Math.max(f.invuln, 0.04);
    }
    if (a.id === "dash") {
      f.invuln = Math.max(f.invuln, 0.02);
    }
    if (a.noGrav) f.vy = 0;
    for (const hit of a.hits) {
      if (hit.done) continue;
      if (a.t >= hit.at) {
        hit.done = true;
        this.strike(f, opp, hit);
      }
    }
    if (a.follow && !a.follow.done && a.t >= a.follow.at) {
      a.follow.done = true;
      this.strike(f, opp, {
        dmg: a.follow.dmg,
        stun: 0.42,
        kb: 220,
        lift: -360,
        launch: true,
        bypass: true,
        hb: { ox: 20, oy: 96, w: 70, h: 48 },
        popup: a.follow.popup,
        banner: ["SWINDLE", "the second hit is the one you resigned into"],
        hitstop: 0.08,
        fromGhost: true,
      });
    }
    if (a.id === "ultwind" && a.t >= a.dur - dt) {
      this.releaseUlt(f, opp);
      return;
    }
    if (a.id === "mate" && a.t > 0.3 && a.t < 0.5) {
      this.beams.push({
        x: f.x + f.facing * 30,
        y: f.y - 88,
        dir: f.facing,
        life: 0.08,
        max: 0.12,
        color: "#ff5a6a",
        delay: 0,
        owner: f,
        dmg: 0,
        done: true,
        visual: true,
      });
    }
    if (a.t >= a.dur) {
      f.poise = 0;
      f.action = null;
    }
  }

  strike(atk, def, spec) {
    if (!def || def.dead) return;
    const hb = spec.hb || { ox: 24, oy: 90, w: 60, h: 40 };
    const rect = spec.wide
      ? { x: WALL, y: atk.y - hb.oy, w: WORLD_W, h: hb.h }
      : hitRect(atk, hb);
    if (spec.hb && spec.hb.w > 1000) {
      rect.x = atk.facing === 1 ? atk.x + spec.hb.ox : atk.x - spec.hb.ox - spec.hb.w;
    }
    if (!overlap(rect, hurtbox(def))) return;
    const result = this.applyHit(atk, def, spec);
    if (result === "hit" || result === "block" || result === "armor") {
      atk.connected = true;
      atk.m1T = 0.48;
      if (spec.brilliant) {
        atk.brilliantT = 0.18;
        atk.brilliantTarget = def;
      }
      if (spec.autoBrilliant && (result === "hit" || result === "armor")) {
        atk.brilliantT = 0.2;
        this.doBrilliant(atk, def);
      }
    }
  }

  applyHit(atk, def, spec) {
    if (!def || def.dead || def.id === atk.id) return false;
    if (def.invuln > 0 && !spec.pierceInvuln) return false;
    if (def.counterT > 0 && spec.counterable !== false && !spec.fromGhost) {
      this.doCounter(def, atk);
      return "counter";
    }
    const bypass = !!(spec.bypass || spec.guardBreak);
    if (!bypass && def.pinCharges > 0 && def.id === "levy" && def.kit !== "vessel") {
      def.pinCharges = 0;
      def.pinCd = PIN_CD;
      this.bannerSet("ILLEGAL MOVE", "the piece is defended", "#79c7ff", 7, 0.85);
      this.float(def.x, def.y - 120, "DEFENDED", "#79c7ff", true);
      this.burst(def.x, def.y - 70, "#79c7ff", 14, 180);
      def.meter = clamp(def.meter + 8, 0, 100);
      play("illegal");
      this.chatBurst([
        ["touchMoveMod", "illegal move"],
        ["rookBeliever", "IT WAS DEFENDED"],
      ]);
      this.shake = Math.max(this.shake, 0.25);
      return "pinned";
    }
    const blocking = (def.blocking || def.blockT > 0) && def.onGround && !def.launched;
    if (blocking && !spec.guardBreak) {
      const chip = (spec.dmg || 0) * 0.18;
      def.hp = Math.max(0, def.hp - chip);
      def.blockT = Math.max(def.blockT, spec.blockstun || 0.2);
      def.vx = Math.sign(def.x - atk.x) * 90;
      this.float(def.x, def.y - 110, "FORTRESS", "#f3e6d0", false);
      this.burst(def.x - def.facing * 20, def.y - 70, "#f3e6d0", 5, 80);
      play("block");
      def.meter = clamp(def.meter + 3, 0, 100);
      if (def.hp <= 0) this.finish(def, atk);
      return "block";
    }
    if (def.poise > 0 && (spec.poise || 10) < def.poise && !spec.guardBreak) {
      this.deal(atk, def, (spec.dmg || 0) * 0.75, spec);
      this.float(def.x, def.y - 100, "armor", def.accent, false);
      return "armor";
    }
    def.action = null;
    def.counterT = 0;
    def.poise = 0;
    def.blocking = false;
    atk.connected = true;
    atk.m1T = Math.max(atk.m1T, 0.4);
    this.deal(atk, def, spec.dmg || 0, spec);
    def.hitstun = Math.max(def.hitstun, spec.stun || 0.2);
    const dir = Math.sign(def.x - atk.x) || atk.facing;
    def.vx = dir * (spec.kb || 80);
    if (spec.lift) def.vy = spec.lift;
    if (spec.launch) {
      def.launched = true;
      def.onGround = false;
    }
    if (spec.slow) {
      def.slowT = Math.max(def.slowT, 2);
      def.clock = Math.max(0, def.clock - 12);
      this.float(def.x, def.y - 150, "FLAGGING", "#ff5a6a", true);
    }
    if (spec.banner) this.bannerSet(spec.banner[0], spec.banner[1], atk.accent, 6, 0.95);
    if (spec.popup) this.float(def.x + dir * 10, def.y - 80 - Math.random() * 30, spec.popup, "#f3e6d0", !!spec.banner);
    this.hitstop = Math.max(this.hitstop, spec.hitstop || 0.045);
    this.shake = Math.max(this.shake, Math.min(0.8, (spec.dmg || 5) / 28));
    this.burst((atk.x + def.x) / 2, def.y - 70, spec.guardBreak ? "#ff5a6a" : atk.accent, 10, 160);
    this.particles.push({
      kind: "square",
      x: def.x,
      y: GROUND,
      life: 0.25,
      max: 0.25,
      color: spec.brilliant ? "#3ddc77" : "#e23b3b",
    });
    play(spec.dmg > 12 ? "heavy" : "hit");
    if (spec.dmg >= 11 && def.hurtBark <= 0 && !def.dummy) {
      def.hurtBark = 1.4;
      this.say(def, pick(def.id === "levy" ? LEVY_HURT : def.id === "hikaru" ? HIKARU_HURT : ["I resign."]));
    }
    if (spec.popup === "dxe6 e.p.") {
      this.chatBurst([
        ["enPassantFan", "EN PASSANT"],
        ["googleIt", "HOLY HELL"],
        ["touchMoveMod", "IT'S FORCED"],
        ["accuracy12", "google it"],
      ]);
    }
    return "hit";
  }

  deal(atk, def, raw, spec) {
    const scale = Math.max(0.42, 1 - def.combo * 0.055);
    const dmg = raw * scale;
    def.hp = Math.max(0, def.hp - dmg);
    def.combo += 1;
    atk.meter = clamp(atk.meter + 5.5 + dmg * 0.22, 0, 100);
    def.meter = clamp(def.meter + 2.2 + dmg * 0.12, 0, 100);
    this.float(def.x, def.y - 130, dmg.toFixed(0), "#fff", false);
    if (def.combo >= 3) {
      this.comboWho = atk.team;
      this.comboLife = 0.9;
      this.comboText = comboName(def.combo);
    }
    if (def.hp <= 0) this.finish(def, atk);
    if (spec?.launch) def.launched = true;
  }

  doCounter(def, atk) {
    def.counterT = 0;
    atk.action = null;
    atk.poise = 0;
    def.cds.zwischen = Math.max(0, (def.cds.zwischen || 0) - 2);
    this.bannerSet("ZWISCHENZUG", "he's not tilted", "#e6c15a", 8, 0.9);
    this.say(def, { text: "I'm not tilted. I'm not.", mood: "tilt" }, 2);
    this.chatBurst([
      ["notTilted", "IM NOT TILTED"],
      ["premoveDemon", "IN-BETWEEN MOVE"],
    ]);
    play("counter");
    def.x = atk.x - atk.facing * 68;
    def.x = clamp(def.x, WALL, WORLD_W - WALL);
    def.facing = atk.x < def.x ? -1 : 1;
    def.invuln = 0.12;
    this.applyHit(def, atk, {
      dmg: 15,
      stun: 0.62,
      kb: 460,
      lift: -280,
      launch: true,
      bypass: true,
      guardBreak: true,
      hb: { ox: 10, oy: 100, w: 80, h: 70 },
      popup: "zwischenzug!",
      hitstop: 0.1,
      fromGhost: true,
      counterable: false,
      pierceInvuln: true,
    });
  }

  doBrilliant(atk, def) {
    if (!def || atk.brilliantCd > 0 || atk.brilliantT <= 0) return;
    atk.brilliantT = 0;
    atk.brilliantCd = 2.6;
    const scale = Math.max(0.5, 1 - def.combo * 0.04);
    const dmg = 8 * scale;
    if (!def.dead) {
      def.hp = Math.max(0, def.hp - dmg);
      def.combo += 1;
    }
    atk.meter = clamp(atk.meter + 16, 0, 100);
    this.bannerSet("BRILLIANT!!", "two exclamation marks. he meant it.", "#3ddc77", 8, 1);
    this.float(def.x, def.y - 160, "!!", "#3ddc77", true);
    this.particles.push({ kind: "square", x: def.x, y: GROUND, life: 0.45, max: 0.45, color: "#3ddc77" });
    this.burst(def.x, def.y - 70, "#3ddc77", 16, 200);
    this.slowT = Math.max(this.slowT, 0.28);
    this.hitstop = Math.max(this.hitstop, 0.06);
    play("brilliant");
    this.chatBurst([
      ["accuracy12", "BRILLIANT"],
      ["googleIt", "TWO EXCLAMATIONS"],
    ]);
    if (def.hp <= 0) this.finish(def, atk);
  }

  finish(def, atk) {
    if (def.dummy) {
      def.hp = 0;
      def.knockT = 1.15;
      def.launched = false;
      def.vx = 0;
      this.say(def, "I resign.");
      this.bannerSet("HE RESIGNED", "psych. never resign.", "#f3e6d0", 6, 1);
      this.chatLine("hangingQueen", "he resigned. coward. (he stood back up)");
      setTimeout(() => {
        if (!def.dummy) return;
        def.hp = def.maxHp;
        def.knockT = 0;
        def.dead = false;
        def.hitstun = 0;
        this.say(def, "Actually, never resign.");
      }, 1100);
      return;
    }
    if (this.phase === "ko") return;
    def.hp = 0;
    def.dead = true;
    def.launched = true;
    def.vy = Math.min(def.vy, -280);
    def.action = null;
    this.phase = "ko";
    this.koT = 0;
    this.winner = atk;
    this.loser = def;
    this.slowT = 1.15;
    const key = `${atk.id}:${def.id}`;
    const pool = KO_LINES[key] || KO_LINES[`${atk.id}:${atk.id}`] || [{ text: "And that is checkmate.", mood: "mate" }];
    const line = pick(pool);
    this.koLine = typeof line === "string" ? line : line.text;
    this.say(atk, line, 4);
    this.koTitle = atk.id === "hikaru" ? "FLAGGED" : "CHECKMATE";
    this.bannerSet(this.koTitle, this.koLine, "#f3e6d0", 10, 2.4);
    play("ko");
    this.shake = 1;
  }

  updateProjectiles(dt) {
    for (const p of this.projectiles) {
      p.life -= dt;
      if (p.delay && p.delay > 0) {
        p.delay -= dt;
        continue;
      }
      p.vy = (p.vy || 0) + (p.grav || 0) * dt;
      p.x += p.vx * dt;
      p.y += (p.vy || 0) * dt;
      if (p.hit || p.life <= 0) continue;
      const owner = p.owner;
      const def = this.foe(owner);
      if (!def) continue;
      if (p.kind === "arrow") {
        p.hit = true;
        this.applyHit(owner, def, {
          dmg: p.dmg || 3.4,
          stun: p.stun || 0.16,
          kb: p.kb || 20,
          lift: 0,
          bypass: true,
          popup: p.popup,
          hitstop: 0.03,
          counterable: false,
        });
        this.burst(def.x, def.y - 88, p.color || "#c084fc", 6, 90);
        continue;
      }
      const box =
        p.kind === "slash"
          ? { x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h }
          : { x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 };
      if (!overlap(box, hurtbox(def))) continue;
      p.hit = true;
      p.life = Math.min(p.life, 0.05);
      if (p.kind === "knight") this.onKnight(owner, def, p);
      else {
        this.applyHit(owner, def, {
          dmg: p.dmg || 8,
          stun: p.stun || 0.3,
          kb: p.kb || 280,
          lift: p.lift || -60,
          launch: (p.lift || 0) < 0,
          bypass: !!p.bypass,
          popup: p.popup,
          hitstop: 0.06,
          counterable: true,
        });
        this.burst(p.x, p.y, p.color || "#fff", 8, 120);
      }
    }
    // knight expire pull
    for (const p of this.projectiles) {
      if (p.kind === "knight" && !p.hit && p.life <= 0 && !p.expired) {
        p.expired = true;
        const owner = p.owner;
        const def = this.foe(owner);
        if (def && Math.abs(def.x - p.x) < 220) this.onKnight(owner, def, p);
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0 || (p.kind === "knight" && !p.expired));
    this.projectiles = this.projectiles.filter((p) => p.life > -0.05);
  }

  onKnight(owner, def, p) {
    p.hit = true;
    def.suctionT = 0.42;
    def.suctionX = owner.x + owner.facing * 70;
    this.applyHit(owner, def, {
      dmg: 7,
      stun: 0.28,
      kb: 40,
      lift: -20,
      hb: { ox: -400, oy: 500, w: 2000, h: 900 },
      popup: "he took the knight",
      banner: ["HE TOOK", "attraction sacrifice. classic."],
      hitstop: 0.06,
      counterable: true,
    });
    this.burst(p.x, p.y, "#79c7ff", 12, 140);
  }

  updateBeams(dt) {
    for (const b of this.beams) {
      b.life -= dt;
      if (b.delay > 0) {
        b.delay -= dt;
        continue;
      }
      if (!b.done && !b.visual && b.owner) {
        b.done = true;
        const def = this.foe(b.owner);
        const rect = {
          x: b.dir === 1 ? b.x : b.x - 760,
          y: b.y - 30,
          w: 760,
          h: 70,
        };
        if (def && overlap(rect, hurtbox(def))) {
          this.applyHit(b.owner, def, {
            dmg: b.dmg,
            stun: 0.55,
            kb: 620,
            lift: -300,
            launch: true,
            bypass: true,
            guardBreak: true,
            hb: { ox: -400, oy: 500, w: 2400, h: 900 },
            popup: "BRILLIANT",
            banner: ["BRILLIANT!!", "how to win at chess. the last step."],
            hitstop: 0.12,
            brilliant: true,
          });
          this.slowT = Math.max(this.slowT, 0.35);
          play("brilliant");
        } else if (def) {
          this.float(b.owner.x, b.owner.y - 140, "MISSED WIN", "#ff5a6a", true);
          this.chatLine("accuracy12", "missed win. painful.");
        }
      }
    }
    this.beams = this.beams.filter((b) => b.life > 0);
    for (const a of this.arrows) a.life -= dt;
    this.arrows = this.arrows.filter((a) => a.life > 0);
  }

  updateVfx(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += (p.vx || 0) * dt;
      p.y += (p.vy || 0) * dt;
      p.vy = (p.vy || 0) + (p.grav || 0) * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0).slice(-180);
    for (const f of this.floats) {
      f.life -= dt;
      f.y += (f.vy || -30) * dt;
    }
    this.floats = this.floats.filter((f) => f.life > 0).slice(-30);
    for (const g of this.ghosts) g.life -= dt;
    this.ghosts = this.ghosts.filter((g) => g.life > 0).slice(-20);
    if (this.banner) {
      this.banner.life -= dt;
      if (this.banner.life <= 0) this.banner = this.bannerQ.shift() || null;
    }
    for (const c of this.chat) c.life -= dt;
    this.chat = this.chat.filter((c) => c.life > 0).slice(-8);
  }

  updateCamera(dt) {
    if (this.fighters.length < 2) return;
    const mid = (this.fighters[0].x + this.fighters[1].x) / 2;
    const target = clamp(mid - 640, 0, WORLD_W - 1280);
    this.camX += (target - this.camX) * Math.min(1, dt * 4);
  }

  burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random());
      this.particles.push({
        kind: Math.random() < 0.35 ? "piece" : "spark",
        piece: ["pawn", "knight", "bishop", "rook"][(Math.random() * 4) | 0],
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 40,
        grav: 700,
        life: 0.35 + Math.random() * 0.3,
        max: 0.6,
        color,
        size: 3 + Math.random() * 4,
      });
    }
  }

  float(x, y, text, color, big) {
    this.floats.push({ x, y, text, color, life: big ? 1.05 : 0.75, max: big ? 1.05 : 0.75, vy: -36, big });
  }

  bannerSet(title, sub, color, pri, life) {
    const b = { title, sub, color, pri, life, max: life };
    if (this.banner && this.banner.life > 0.25 && this.banner.pri > pri) this.bannerQ.push(b);
    else this.banner = b;
  }

  chatLine(user, text) {
    this.chat.push({ user, text, life: 6.5 });
    if (this.chat.length > 8) this.chat.shift();
  }

  chatBurst(lines) {
    for (const [user, text] of lines) this.chatLine(user, text);
  }
}

function comboName(n) {
  if (n >= 12) return "HOW IS THIS NOT A BRILLIANT";
  if (n >= 10) return "TOUCH MOVE THIS";
  if (n >= 8) return "STOCKFISH IS TAKING NOTES";
  if (n >= 6) return "HE'S STILL CALCULATING";
  if (n >= 5) return "HE CALCULATED THIS";
  if (n >= 4) return "FORCED LINE";
  return `${n}-MOVE LINE`;
}
