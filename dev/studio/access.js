"use strict";
// Reuse the studio's existing developer session. Firestore authorizes every read.
const key = "AIzaSyB_jg9qNOJSX16NBcIVnrDk5Aiz6YlHGOM";
const session = "yt-dev-refresh";
const panel = document.getElementById("report");
const notice = document.getElementById("notice");
const refresh = document.getElementById("refresh");
let pending = false;
let timer;
async function load() {
 if (pending) return;
 clearTimeout(timer);
 pending = true;
 refresh.disabled = true;
 try {
  const token = sessionStorage.getItem(session);
  if (!token) { location.replace("/dev/#studio"); return; }
  const res = await fetch("https://securetoken.googleapis.com/v1/token?key=" + key, {
   method: "POST", cache: "no-store", redirect: "error",
   body: new URLSearchParams({grant_type: "refresh_token", refresh_token: token})
  });
  if (!res.ok) {
   if (res.status === 400 || res.status === 401) {
    sessionStorage.removeItem(session);
    location.replace("/dev/#studio");
   }
   throw Error();
  }
  const auth = await res.json();
  if (!auth.id_token || sessionStorage.getItem(session) !== token) throw Error();
  if (auth.refresh_token) sessionStorage.setItem(session,auth.refresh_token);
  const response = await fetch("https://firestore.googleapis.com/v1/projects/yarntoss-login/databases/(default)/documents/studioReports/current", {
   headers:{Authorization:"Bearer " + auth.id_token}, cache:"no-store", redirect:"error"
  });
  if (response.status === 403) {
   panel.replaceChildren();
   notice.textContent = "This account does not have studio developer access.";
   return;
  }
  if (!response.ok) throw Error();
  const data = JSON.parse((await response.json()).fields.snapshot.stringValue);
  if (!sessionStorage.getItem(session) || data.schema !== 1) throw Error();
  const pane = document.createElement("div");
  window.StudioOverview(pane,data,null,true);
  panel.replaceChildren(pane);
  notice.textContent = "";
  timer = setTimeout(load,21600000);
 } catch {
  panel.replaceChildren();
  notice.textContent = "Report unavailable. Check the connection and reload, or sign in again.";
 } finally {
  pending = false;
  refresh.disabled = false;
 }
}
refresh.onclick=load;
document.getElementById("signout").onclick=()=>{
 panel.replaceChildren();
 for (const name of Object.keys(sessionStorage)) if (/^(ia|yt|bk|sh|cg|ll)-dev-|^dev-/.test(name)) sessionStorage.removeItem(name);
 location.replace("/dev/");
};
window.addEventListener("pagehide",()=>{clearTimeout(timer);panel.replaceChildren()});
window.addEventListener("pageshow",e=>{if(e.persisted)load()});
load();
