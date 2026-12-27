/* Salle de synthèse. Une salle active par client ; le MJ fixe le départ commun. */
import { esc, setting, absUrl, img, relationOf, userActor, uid } from "./data.js";
import { broadcast, onBroadcast } from "./engine.js";
import { bindSounds, Voice } from "./audio.js";

const REL = {
  group: { cls: "group", key: "embGroup", label: "Groupe" },
  friend: { cls: "friend", key: "embFriend", label: "Ami" },
  other: { cls: "other", key: "embComm", label: "Communauté" }
};

export function medal(m, { small = false, host = false } = {}) {
  const u = game.users.get(m.user);
  if (!u) return "";
  const r = REL[m.rel] || REL.other;
  const av = u.avatar || userActor(u)?.img || "icons/svg/mystery-man.svg";
  const e = document.body.classList.contains("gm-img") && img(r.key);
  const pending = m.status === "pending";
  return `<div class="gm-medal ${r.cls}${small ? " sm" : ""}${pending ? " pending" : ""}" data-u="${esc(u.id)}" style="--uc:${esc(u.color?.css ?? u.color ?? "#9fd2ff")}" title="${esc(u.name)} · ${r.label}">
    <div class="ring"><img src="${esc(av)}" alt=""></div>${e ? `<img class="rel" src="${esc(absUrl(e))}" alt="">` : ""}
    <span class="nm">${esc(u.name)}</span>${host && pending ? `<div class="ok">
      <button data-la="accept" data-u="${esc(u.id)}" title="Accepter ${esc(u.name)}">✓</button>
      <button data-la="refuse" data-u="${esc(u.id)}" title="Refuser ${esc(u.name)}">×</button></div>` : ""}</div>`;
}

/** Astrolabe commun à la salle et au portail. Pas de canevas ni de boucle de rendu. */
export const astrolabe = `<svg class="gr-orbit" aria-hidden="true" viewBox="-110 -110 220 220" fill="none" stroke="currentColor">
  <circle r="99" stroke-width=".4"/><circle r="94" stroke-width="3" stroke-dasharray=".6 3.5"/>
  <circle r="89" stroke-width=".6"/><path stroke-width=".35" d="M0 -88 88 0 0 88 -88 0Z M62 -62 62 62 -62 62 -62 -62Z"/>
  <circle r="62" stroke-width=".5"/><circle r="58" stroke-width="2" stroke-dasharray=".4 2.4"/>
  <path fill="currentColor" stroke="none" d="M0 -110 3 -99 0 -88 -3 -99Z M0 110 3 99 0 88 -3 99Z M110 0 99 -3 88 0 99 3Z M-110 0 -99 -3 -88 0 -99 3Z"/>
  <path fill="currentColor" stroke="none" d="M62 50 64 60 74 62 64 64 62 74 60 64 50 62 60 60Z M-62 -50 -64 -60 -74 -62 -64 -64 -62 -74 -60 -64 -50 -62 -60 -60Z"/>
</svg>`;

const invites = new Map();
const dismiss = id => invites.get(id)?.();
const timeNow = () => game.time.serverTime ?? Date.now();

export class Lobby {
  static current = null;

  static host({ banner, actor, n }) {
    if (Lobby.current?.isHost) return Promise.resolve(null);
    Lobby.current?.close(false);
    const st = {
      lid: uid(), host: game.user.id, actorId: actor.id, actorName: actor.name, actorImg: actor.img,
      banner: { id: banner.id, name: banner.name, color: banner.color, color2: banner.color2, tag: banner.tag },
      n, members: [], timeout: Number(setting("lobbyTimeout")) || 0, t0: timeNow()
    };
    return new Promise(resolve => {
      const room = new Lobby(st, true);
      room.resolve = resolve;
      Lobby.current = room;
      room.open();
      broadcast("lobby-open", room.pub());
    });
  }

  constructor(st, isHost) {
    this.st = st;
    this.isHost = isHost;
    this.v = new Voice();
  }

  pub() { return { ...this.st, members: this.members.map(m => ({ ...m })) }; }
  get members() { return this.st.members; }

  open() {
    const { banner, actorName, actorImg, n, timeout } = this.st;
    const el = this.el = document.createElement("section");
    el.id = "gm-room";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Salle de synthèse");
    el.tabIndex = -1;
    const owner = game.users.get(this.st.host)?.name;
    el.innerHTML = `<div class="gr-room-card">
      <header class="gr-strip"><span>✦ &nbsp; Salle de synthèse</span><span class="gr-number">×${esc(n)}</span></header>
      <div class="gr-intro">
        <div class="gr-clock">${astrolabe}<b class="gr-seconds">${timeout ? "…" : "✦"}</b></div>
        <div class="gr-info">
          <div class="gr-eyebrow">${esc(banner.tag || "Synthèse")}</div>
          <h2>${esc(banner.name)}</h2>
          <div class="gr-person">${actorImg ? `<img src="${esc(actorImg)}" alt="">` : ""}<span>${esc(actorName)}${!this.isHost ? ` · ${esc(owner)}` : ""}</span></div>
          <p class="gr-wait" role="status">${this.isHost ? (timeout ? "Lancement automatique à la fin du décompte." : "Lance la synthèse quand tu es prêt.") : "En attente du lancement…"}</p>
        </div>
      </div>
      <div class="gr-audience"><span class="gr-eyebrow">Spectateurs <span class="gr-count"></span></span><div class="gr-people"></div></div>
      <footer class="gr-buttons">${this.isHost ? '<button data-la="cancel">Annuler</button><button class="gr-main" data-la="go">Lancer la synthèse</button>' : '<button data-la="leave">Quitter la salle</button>'}</footer>
    </div>`;
    this.prevFocus = document.activeElement;
    bindSounds(el);
    document.body.appendChild(el);
    el.focus({ preventScroll: true });
    el.addEventListener("click", ev => {
      const b = ev.target.closest("[data-la]");
      if (b && !b.disabled && ev.detail < 2) this.act(b.dataset.la, b);
    });
    this.key = ev => {
      if (document.getElementById("gm-scene") || document.getElementById("gm-reveal")) return;
      if (ev.key === "Escape") {
        ev.stopPropagation();
        ev.preventDefault();
        if (!ev.repeat && !this.launched) this.close(false);
      } else if (ev.key === "Tab") {
        const buttons = [...el.querySelectorAll("button:enabled")];
        const idx = buttons.indexOf(document.activeElement);
        ev.preventDefault();
        const next = idx < 0 && ev.shiftKey ? buttons.length - 1 : (idx + buttons.length + (ev.shiftKey ? -1 : 1)) % buttons.length;
        buttons[next]?.focus();
      } else if (["Enter", " "].includes(ev.key) && (ev.repeat || !el.contains(ev.target))) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    };
    document.addEventListener("keydown", this.key, true);
    this.renderMedals();
    if (timeout) this.tick();
    if (setting("sceneMode") === "classic") this.v.startMusic("lobbyBgm", 0.45, { fadeIn: 1.5 });
  }

  renderMedals() {
    if (!this.el) return;
    const list = this.members.filter(m => this.isHost || m.status === "in");
    this.el.querySelector(".gr-people").innerHTML = list.map(m => medal(m, { host: this.isHost })).join("")
      || '<span class="gr-empty">Aucun spectateur pour le moment.</span>';
    const admitted = this.members.filter(m => m.status === "in").length;
    const pending = list.length - admitted;
    this.el.querySelector(".gr-count").textContent = admitted + (pending ? ` · ${pending} en attente` : "");
    if (!this.isHost) {
      this.el.querySelector(".gr-wait").textContent = this.members.some(m => m.user === game.user.id && m.status === "pending")
        ? "En attente de l’accord du lanceur…" : "En attente du lancement…";
    }
  }

  tick() {
    if (!this.el || this.launched) return;
    const left = this.st.t0 + this.st.timeout * 1000 - timeNow();
    const sec = Math.max(0, Math.ceil(left / 1000));
    this.el.querySelector(".gr-seconds").textContent = sec + " s";
    if (sec > 0) {
      if (sec <= 3) this.v.play("countTick", { vol: 0.6 });
      this.timer = setTimeout(() => this.tick(), Math.max(25, left - (sec - 1) * 1000 + 5));
    } else if (this.isHost) this.launch();
  }

  act(a, el) {
    if (this.launched) return;
    if (a === "cancel" || a === "leave") return this.close(false);
    if (!this.isHost) return;
    if (a === "go") return this.launch();
    const m = this.members.find(x => x.user === el.dataset.u && x.status === "pending");
    if (!m) return;
    if (a === "accept") m.status = "in";
    if (a === "refuse") {
      this.st.members = this.members.filter(x => x !== m);
      broadcast("lobby-reject", { lid: this.st.lid, user: m.user });
    }
    this.sync();
  }

  sync() {
    this.renderMedals();
    if (this.isHost) broadcast("lobby-state", this.pub());
  }

  launch() {
    if (this.launched || !this.el || !this.isHost) return;
    this.launched = true;
    clearTimeout(this.timer);
    this.v.play("countGo", { vol: 0.7 });
    this.el.querySelectorAll("button").forEach(b => b.disabled = true);
    this.el.querySelector('[data-la="go"]').textContent = "Synthèse en cours…";
    this.el.querySelector(".gr-wait").textContent = "En attente du résultat du MJ…";
    const members = this.members.filter(m => m.status === "in").map(({ user, rel }) => ({ user, rel }));
    this.resolve({ lid: this.st.lid, members });
  }

  close(success = true) {
    if (!this.el) return;
    clearTimeout(this.timer);
    this.v.stopMusic(0.3);
    this.v.stopFx();
    document.removeEventListener("keydown", this.key, true);
    this.el.remove();
    this.el = null;
    if (Lobby.current === this) Lobby.current = null;
    if (!this.launched && this.isHost) this.resolve(null);
    if (!success && !this.isHost) this.onLeave?.();
    if (!success || (this.isHost && !this.launched)) {
      if (this.isHost) broadcast("lobby-close", { lid: this.st.lid });
      else broadcast("lobby-leave", { lid: this.st.lid, user: game.user.id });
    }
    if (!document.getElementById("gm-reveal") && !document.getElementById("gm-scene")) this.prevFocus?.focus?.({ preventScroll: true });
  }
}

onBroadcast("lobby-open", (st, from) => {
  const mode = setting("watch");
  const busy = () => Lobby.current || document.getElementById("gm-reveal") || document.getElementById("gm-scene");
  if (mode === "never" || !st?.lid || st.host !== from || from === game.user.id || !game.users.get(from)?.active
      || !st.banner || ![1, 10].includes(st.n) || invites.has(st.lid) || busy()) return;
  const join = () => {
    dismiss(st.lid);
    if (busy() || !game.users.get(from)?.active) return;
    const room = new Lobby({ ...st, members: [] }, false);
    Lobby.current = room;
    room.open();
    broadcast("lobby-join", { lid: st.lid, user: game.user.id });
  };
  if (mode === "always") return join();
  const box = document.getElementById("gm-invites") || Object.assign(document.body.appendChild(document.createElement("div")), { id: "gm-invites" });
  const el = document.createElement("div");
  el.className = "gm-invite";
  el.dataset.lid = st.lid;
  el.dataset.host = from;
  el.innerHTML = `<div><b>${esc(game.users.get(from).name)}</b> prépare une synthèse ×${st.n}<small>${esc(st.banner.name)}</small></div>
    <button data-w>Rejoindre</button><button data-x title="Ignorer">×</button>`;
  bindSounds(el);
  box.appendChild(el);
  const timer = setTimeout(() => dismiss(st.lid), Math.max(1000, (Number(st.timeout) || 30) * 1000));
  const kill = () => { clearTimeout(timer); el.remove(); invites.delete(st.lid); };
  invites.set(st.lid, kill);
  el.querySelector("[data-w]").onclick = join;
  el.querySelector("[data-x]").onclick = kill;
});

onBroadcast("lobby-join", ({ lid, user }, from) => {
  const L = Lobby.current;
  if (!L?.isHost || L.st.lid !== lid || from !== user || !game.users.get(user)?.active || L.members.some(m => m.user === user)) return;
  const mode = setting("lobbyAccept");
  const rel = relationOf(game.actors.get(L.st.actorId), userActor(game.users.get(user)));
  if (L.launched || mode === "solo" || (mode === "friends" && rel === "other")) return broadcast("lobby-reject", { lid, user });
  L.members.push({ user, rel, status: mode === "manual" ? "pending" : "in" });
  L.v.play("lobbyJoin", { vol: 0.5 });
  L.sync();
});

function removeMember(L, user) {
  if (!L?.isHost || L.launched || !L.members.some(m => m.user === user)) return;
  L.st.members = L.members.filter(m => m.user !== user);
  L.v.play("lobbyLeave", { vol: 0.5 });
  L.sync();
}
onBroadcast("lobby-leave", ({ lid, user }, from) => {
  const L = Lobby.current;
  if (L?.st.lid === lid && user === from) removeMember(L, user);
});
onBroadcast("lobby-state", (st, from) => {
  const L = Lobby.current;
  if (!L || L.isHost || from !== L.st.host || L.st.lid !== st.lid || !Array.isArray(st.members)) return;
  if (st.members.filter(m => m.status === "in").length > L.members.filter(m => m.status === "in").length) L.v.play("lobbyJoin", { vol: 0.45 });
  L.st.members = st.members;
  L.renderMedals();
});
onBroadcast("lobby-reject", ({ lid, user }, from) => {
  const L = Lobby.current;
  if (user !== game.user.id || !L || from !== L.st.host || L.st.lid !== lid) return;
  L.close();
  ui.notifications.info("Tu n’as pas pu rejoindre cette synthèse.");
});
onBroadcast("lobby-close", ({ lid }, from) => {
  dismiss(lid);
  const L = Lobby.current;
  if (!L || L.isHost || L.st.lid !== lid || from !== L.st.host) return;
  L.close();
  ui.notifications.info("La synthèse a été annulée.");
});
onBroadcast("show", show => { if (show?.lid) dismiss(show.lid); });

Hooks.on("userConnected", (user, connected) => {
  if (connected) return;
  const L = Lobby.current;
  for (const invite of document.querySelectorAll(".gm-invite[data-host]")) if (invite.dataset.host === user.id) dismiss(invite.dataset.lid);
  if (!L) return;
  if (L.isHost) removeMember(L, user.id);
  else if (L.st.host === user.id) L.close();
});
