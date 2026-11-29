import { Chiptune } from "./chiptune.js";

import { PHARMACY_TRACK } from "./score.js";
const hasScore = mode => mode === "outbound" || mode === "return" || mode === "pharmacy";

export class Sound {
  constructor(effectsOn = true, musicOn = true) {
    this.effectsOn = effectsOn;
    this.musicOn = musicOn;
    this.ctx = null;
    this.score = null;
    this.mode = "title";
    this.night = 0;
    this.startBar = 0;
  }
  unlock(){
    if (!this.effectsOn && !this.musicOn) return;
    try {
      if(!this.ctx){
        const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;
        this.ctx=new Context();
        this.effects=this.ctx.createGain();
        this.effects.gain.value=this.effectsOn ? .34 : 0;
        this.effects.connect(this.ctx.destination);
        this.ctx.onstatechange=() => { if (this.ctx.state !== "running") this.score?.pause(); };
      }
      if(this.ctx.state==="suspended" || this.ctx.state==="interrupted")this.ctx.resume().catch(()=>{});
    }catch{}
  }
  setEffects(on) {
    this.effectsOn = on;
    if (on) this.unlock();
    if (this.effects) this.effects.gain.setTargetAtTime(on ? .34 : 0, this.ctx.currentTime, .012);
  }
  setMusic(on) {
    this.musicOn = on;
    if (on) this.unlock();
    else this.score?.pause();
  }
  setScene(mode, night) {
    if (mode === "parking" || mode === "departing") mode = "outbound";
    if (mode === "arriving" || mode === "detourTurn") mode = "return";
    if (mode === "shelf") mode = "pharmacy";
    if (mode === this.mode && night === this.night) return;
    if (!hasScore(mode)) this.score?.pause();
    else if (this.mode !== "paused") {
      this.startBar = mode === "return" ? 8 : 0;
      this.score?.reset(this.startBar);
    }
    this.mode = mode;
    this.night = night;
  }
  music(heat) {
    if (!this.musicOn || this.ctx?.state !== "running" || !hasScore(this.mode)) return;
    if (!this.score) {
      this.score = new Chiptune(this.ctx);
      this.score.reset(this.startBar);
    }
    this.score.update(this.night, heat, this.mode === "pharmacy" ? PHARMACY_TRACK : undefined);
  }
  tone(hz,end,len,type="square",vol=.15,delay=0){
    if(!this.effectsOn || !this.ctx || this.ctx.state!=="running")return;
    const start=this.ctx.currentTime+delay;
    const osc=this.ctx.createOscillator(),amp=this.ctx.createGain();
    osc.type=type;osc.frequency.setValueAtTime(hz,start);osc.frequency.exponentialRampToValueAtTime(Math.max(1,end),start+len);
    amp.gain.setValueAtTime(.0001,start);amp.gain.exponentialRampToValueAtTime(Math.max(.001,vol),start+.008);amp.gain.exponentialRampToValueAtTime(.0001,start+len);
    osc.connect(amp);amp.connect(this.effects);osc.start(start);osc.stop(start+len+.02);
    osc.onended=()=>{osc.disconnect();amp.disconnect();};
  }
  play(id){
    if (!this.effectsOn || this.ctx?.state !== "running") return;
    if (id === "boom" || id === "horn" || id === "spin") this.score?.duck();
    if(id==="start"||id==="buy"||id==="win"||id==="arrive"){
      const line=id==="win"?[392,494,587,784,988]:id==="buy"?[523,659,784]:id==="arrive"?[262,392,523]:[165,220,330];
      line.forEach((f,i)=>this.tone(f,f,.18,"square",.13,i*.075));
    }else if(id==="call"){
      for (const at of [0,.27]) {
        this.tone(660,660,.065,"triangle",.22,at);
        this.tone(880,880,.10,"square",.09,at+.07);
      }
    }else if(id==="horn"||id==="spin"){
      this.tone(242,174,.30,"sawtooth",.20);this.tone(310,228,.27,"square",.105);
      if(id==="spin")this.tone(640,82,.38,"triangle",.23,.09);
    }else if(id==="tag"){
      this.tone(1010,680,.045,"square",.09);this.tone(430,360,.06,"triangle",.1,.025);
    }else if(id==="toss"){
      this.tone(280,460,.09,"triangle",.11);
    }else if(id==="bear"){
      this.tone(116,42,.30,"sawtooth",.19);this.tone(73,38,.25,"triangle",.2);
    }else if(id==="shot"){
      this.tone(550,119,.075,"square",.13);
    }else if(id==="ping"){
      this.tone(840,390,.095,"triangle",.17);
    }else if(id==="boom"){
      this.tone(112,26,.46,"sawtooth",.37);
      this.tone(68,23,.54,"sine",.41);
      this.tone(430,47,.19,"triangle",.25,.04);
    }else if(id==="cash"){
      this.tone(740,740,.10,"square",.13);this.tone(1110,1110,.15,"triangle",.26,.06);
    }else if(id==="bash"){
      this.tone(187,49,.17,"sawtooth",.23);
    }else if(id==="siren"){
      this.tone(440,670,.23,"triangle",.18);this.tone(670,380,.25,"triangle",.16,.22);
    }else if(id==="hit"||id==="lose"){
      this.tone(id==="lose"?155:95,38,id==="lose"?.48:.21,"sawtooth",.25);
    }else if(id==="oops"||id==="dodge")this.tone(id==="oops"?280:470,id==="oops"?120:670,.15,"triangle",.19);
  }
}
