(()=>{var dy=Object.defineProperty;var py=(n,t)=>{for(var e in t)dy(n,e,{get:t[e],enumerable:!0})};var my={EMAIL_EXISTS:"This email already has an account. Log in instead.",INVALID_EMAIL:"Please check the email address.",MISSING_EMAIL:"Please type your email.",MISSING_PASSWORD:"Please type your password.",WEAK_PASSWORD:"Use a password with at least 6 characters.",EMAIL_NOT_FOUND:"Wrong email or password.",INVALID_PASSWORD:"Wrong email or password.",INVALID_LOGIN_CREDENTIALS:"Wrong email or password.",USER_DISABLED:"This account is blocked.",TOO_MANY_ATTEMPTS_TRY_LATER:"Too many tries. Please wait a little and try again.",QUOTA_EXCEEDED:"Too many people right now. Please try again later.",offline:"No internet. Check your connection and try again.",login:"Please log in again.",verify:"Please confirm your email first.",other:"This campus was played on another device."},ei=class extends Error{constructor(t){super(my[t]||"Something went wrong. Please try again."),this.code=t}},Qm=n=>{let t=5381;for(let e=0;e<n.length;e++)t=t*33^n.charCodeAt(e);return(t>>>0)+":"+n.length},Lc=class{constructor(t,e,i=(...r)=>fetch(...r),s=Date.now){Object.assign(this,{cfg:t,store:e,get:i,clock:s,id:null,queue:Promise.resolve()}),this.ready=!!(t.apiKey&&t.projectId);try{this.user=JSON.parse(e.getItem("daffodil-rumble-account"))}catch{}this.user||=null,this.device=e.getItem("daffodil-rumble-device"),this.device||e.setItem("daffodil-rumble-device",this.device=Math.random().toString(36).slice(2)+s().toString(36))}keep(){this.user?this.store.setItem("daffodil-rumble-account",JSON.stringify(this.user)):this.store.removeItem("daffodil-rumble-account")}async ask(t,e){let i;try{i=await this.get(t,{...e,...e.keepalive?{}:{signal:AbortSignal.timeout(15e3)}})}catch{throw new ei("offline")}let s=await i.json().catch(()=>({}));if(i.ok)return s;let r=s.error||{},a=new ei(String(r.message||"").split(" ")[0]);throw a.status=r.status||i.status,a.http=i.status,a}auth(t,e){return this.ask(`${this.cfg.auth||"https://identitytoolkit.googleapis.com"}/v1/accounts:${t}?key=${this.cfg.apiKey}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(e)})}enter(t,e){this.id={token:t.idToken,end:this.clock()+(t.expiresIn-120)*1e3};let i=this.user?.uid===t.localId;return this.user={...i?this.user:{},uid:t.localId,email:t.email,name:e||(i?this.user.name:t.displayName||""),refresh:t.refreshToken,stale:!1},this.keep(),i}async signUp(t,e,i){this.enter(await this.auth("signUp",{email:e,password:i,returnSecureToken:!0}),t),this.user.ok=!1,this.keep(),await this.confirm().catch(()=>{})}async confirm(){await this.auth("sendOobCode",{requestType:"VERIFY_EMAIL",idToken:await this.token()}),this.user.mailed=this.clock(),this.keep()}async check(){let t=this.user;if(!t)return!1;if(t.ok)return!0;let e=await this.auth("lookup",{idToken:await this.token()});return this.user!==t||!e.users?.[0]?.emailVerified?!1:(this.id=null,await this.token(),t.ok=!0,this.keep(),!0)}async cancel(){await this.queue,await this.auth("delete",{idToken:await this.token()}),this.user=this.id=null,this.keep()}async signIn(t,e){let i=this.enter(await this.auth("signInWithPassword",{email:t,password:e,returnSecureToken:!0}));return await this.check(),i}async reset(t){try{await this.auth("sendOobCode",{requestType:"PASSWORD_RESET",email:t})}catch(e){if(e.code!=="EMAIL_NOT_FOUND")throw e}}async token(){if(!this.user||this.user.stale)throw new ei("login");if(this.id?.end>this.clock())return this.id.token;try{let t=await this.ask(`${this.cfg.token||"https://securetoken.googleapis.com"}/v1/token?key=${this.cfg.apiKey}`,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:`grant_type=refresh_token&refresh_token=${encodeURIComponent(this.user.refresh)}`});return this.id={token:t.id_token,end:this.clock()+(t.expires_in-120)*1e3},this.user.refresh=t.refresh_token,this.keep(),t.id_token}catch(t){throw["TOKEN_EXPIRED","USER_DISABLED","USER_NOT_FOUND","INVALID_REFRESH_TOKEN"].includes(t.code)?(this.user.stale=!0,this.keep(),new ei("login")):t}}get isOwner(){return!!this.user&&!!this.cfg.owner&&this.user.uid===this.cfg.owner}async db(t,e,i){let s=await this.token();return this.ask(`${this.cfg.db||"https://firestore.googleapis.com"}/v1/projects/${this.cfg.projectId}/databases/(default)/documents${e}`,{method:t,headers:{Authorization:`Bearer ${s}`,...i?{"Content-Type":"application/json"}:{}},body:i&&JSON.stringify(i)})}async post(t){let e=this.user,i=JSON.stringify(t);if(!e?.ok||e.card===i)return!1;let s=t.flowers*100+t.build*10,r=o=>({integerValue:String(o)}),a=e.score===s?e.scoreAt:await this.since(s);return await this.db("PATCH",`/board/${e.uid}`,{fields:{name:{stringValue:t.name},score:r(s),rank:{doubleValue:s+1-a/1e13},flowers:r(t.flowers),build:r(t.build),ab4:r(t.ab4)}}),Object.assign(e,{card:i,score:s,scoreAt:a}),this.keep(),this.top=null,!0}async since(t){if(this.user.score===void 0)try{let e=this.row(await this.db("GET",`/board/${this.user.uid}`));if(e.score===t)return Math.round((t+1-e.rank)*1e13)}catch(e){if(e.http!==404)throw e}return this.clock()}async unpost(){await this.db("DELETE",`/board/${this.user.uid}`),delete this.user.card,this.keep(),this.top=null}row(t){let e=t.fields,i=s=>+(e[s]?.integerValue??e[s]?.doubleValue??0);return{uid:t.name.split("/").pop(),name:e.name?.stringValue||"",score:i("score"),rank:i("rank"),flowers:i("flowers"),ab4:i("ab4")}}async board(){if(this.top&&this.clock()-this.top.at<3e5)return this.top;let t=this.cfg.owner,e=async l=>{try{return this.row(await this.db("GET",`/board/${l}`))}catch(c){if(c.http===404)return null;throw c}},[i,s,r]=await Promise.all([this.db("POST",":runQuery",{structuredQuery:{from:[{collectionId:"board"}],orderBy:[{field:{fieldPath:"rank"},direction:"DESCENDING"}],limit:26}}),t?e(t):null,this.isOwner?null:e(this.user.uid)]),a=i.filter(l=>l.document).map(l=>this.row(l.document)).filter(l=>l.uid!==t).slice(0,25).map((l,c)=>({...l,place:c+1})),o=r&&a.find(l=>l.uid===r.uid);if(r&&!o){let l=await this.db("POST",":runAggregationQuery",{structuredAggregationQuery:{structuredQuery:{from:[{collectionId:"board"}],where:{fieldFilter:{field:{fieldPath:"rank"},op:"GREATER_THAN",value:{doubleValue:r.rank}}}},aggregations:[{alias:"n",count:{}}]}});o={...r,place:+l[0].result.aggregateFields.n.integerValue+1-(s&&s.rank>r.rank?1:0)}}return this.top={at:this.clock(),rows:a,owner:s,me:o}}async block(t){await this.db("PATCH",`/blocked/${t}`,{fields:{at:{integerValue:String(this.clock())}}}),await this.db("DELETE",`/board/${t}`),this.top=null}async doc(t,e="",i,s){let r=await this.token();return this.ask(`${this.cfg.db||"https://firestore.googleapis.com"}/v1/projects/${this.cfg.projectId}/databases/(default)/documents/saves/${this.user.uid}${e}`,{method:t,keepalive:s,headers:{Authorization:`Bearer ${r}`,...i?{"Content-Type":"application/json"}:{}},body:i&&JSON.stringify(i)})}async load(){if(!this.user?.ok)throw new ei(this.user?"verify":"login");try{let t=await this.doc("GET"),e=t.fields||{};return{data:e.data?.stringValue||"",name:e.name?.stringValue||"",device:e.device?.stringValue,at:+e.at?.integerValue||0,time:t.updateTime}}catch(t){if(t.http===404)return null;throw t}}isNew(t){return!!this.user&&this.user.sum!==Qm(t)}took(t){Object.assign(this.user,{seen:t.time,sum:Qm(t.data),name:t.name||this.user.name,saved:this.clock()}),this.keep()}push(t,e={}){let i=this.queue.then(()=>this.write(t,e));return this.queue=i.catch(()=>{}),i}async write(t,{force:e,keepalive:i}={}){if(!this.user?.ok)throw new ei(this.user?"verify":"login");let s=this.user,r={fields:{name:{stringValue:s.name||""},data:{stringValue:t},device:{stringValue:this.device},at:{integerValue:String(this.clock())}}},a=l=>this.doc("PATCH",l,r,i&&t.length<5e4),o;try{o=await a(e?"":s.seen?`?currentDocument.updateTime=${encodeURIComponent(s.seen)}`:"?currentDocument.exists=false")}catch(l){if(!["FAILED_PRECONDITION","ALREADY_EXISTS","NOT_FOUND","ABORTED"].includes(l.status))throw l;let c=await this.load();if(c&&!(s.seen&&c.device===this.device))throw new ei("other");o=await a(c?`?currentDocument.updateTime=${encodeURIComponent(c.time)}`:"?currentDocument.exists=false")}this.user===s&&this.took({data:t,time:o.updateTime})}signOut(){this.user=this.id=null,this.keep(),this.store.removeItem("daffodil-rumble-device")}async remove(t){await this.signIn(this.user.email,t),await this.queue,await this.doc("DELETE"),await this.db("DELETE",`/board/${this.user.uid}`),await this.auth("delete",{idToken:await this.token()}),this.signOut()}};var t0={apiKey:"AIzaSyDk4rGi60qLzpfOPjRr4dc7VssOnJjWfSE",projectId:"vaffodil-rumble",owner:"XK3zpfoVC3hnnaP2YSy6ATRUhT63"};var In=n=>String(n).replace(/[&<>"']/g,t=>`&#${t.charCodeAt(0)};`),Dc="daffodil-rumble-guest",gy={name:["Your name in the game","text","nickname",'maxlength="20"'],email:["Email","email","username",'inputmode="email" autocapitalize="none" spellcheck="false"'],newpass:["Password, 6 letters or more","password","new-password",'minlength="6"'],pass:["Password","password","current-password",""]};function e0(n,t){let e=document.querySelector("#account"),i=null,s=!1,r="",a=null,o=null,l=!1,c="",h=!1,f={},u=(N,H,X="")=>`<button type="button" class="slant sh ${X}" data-go="${N}" ${s?"disabled":""}>${H}</button>`,d=(N,H)=>`<button type="button" class="alink" data-go="${N}" ${s?"disabled":""}>${H}</button>`,p=(N,H)=>`<form><div class="fields">${N.map(X=>{let[K,ot,Et,Zt]=gy[X];return`<label>${K}<input name="${X}" type="${ot}" autocomplete="${Et}" ${Zt} value="${ot==="password"?"":In(f[X]||"")}" required></label>`}).join("")}</div><p class="err" role="alert">${In(r)}</p><button class="slant sh" ${s?"disabled":""}>${s?"Please wait":H}</button></form>`,y=N=>{let H=Math.round((Date.now()-N)/6e4);return H<2?"just now":H<60?`${H} minutes ago`:H<2880?`${Math.round(H/60)} hours ago`:`${Math.round(H/1440)} days ago`},g={start:()=>["Welcome",`<p>Make a free account. Your campus is saved online, and you can open it on any phone or computer.</p>${u("signup","Create account")}${u("login","Log in","blue")}${d("guest","Play without an account")}`],signup:()=>["Create account",p(["name","email","newpass"],"Create account")+d("login","I already have an account")],login:()=>["Log in",p(["email","pass"],"Log in")+`<div class="alinks">${d("reset","I forgot my password")}${d("signup","Create account")}</div>`],reset:()=>["New password",`<p>Type your email. We send you a link to choose a new password.</p>${p(["email"],"Send the link")}${d("login","Back to log in")}`],sent:()=>["Check your email",`<p>If ${In(f.email)} has an account, a link is on its way.</p><p class="spam"><b>Check your Spam folder!</b> The email often lands there. Press \u201CNot spam\u201D, then open the link.</p>${u("login","Back to log in")}`],me:()=>["My account",`<p class="combo">${In(n.user.name||t.name()||"Student")}${n.isOwner?' <span class="own">Owner</span>':""}</p><p class="dim">${In(n.user.email)}</p><p>${n.user.ok?n.user.saved?`Saved online ${y(n.user.saved)}.`:"Not saved online yet.":"Confirm your email to save online."}</p><p class="err" role="alert">${In(r)}</p>${n.user.ok?u("save",s?"Please wait":"Save now"):u("confirm","Confirm email")}${u("logout","Log out","blue")}${d("delete","Delete my account")}`],confirm:()=>["Confirm your email",`<p>${n.user.mailed?"We sent an email to":"The email could not be sent to"}</p><p class="combo">${In(n.user.email)}</p>${n.user.mailed?'<p class="spam"><b>Check your Spam folder!</b> The email often lands there. Press \u201CNot spam\u201D, then open the link.</p>':""}<p>After that your campus is saved online.</p><p class="err" role="alert">${In(r)}</p><div class="alinks">${u("check",s?"Please wait":"I opened the link")}${u("later","Play now","blue")}</div><div class="alinks">${d("resend","Send the email again")}${d("wrong","Wrong email address")}</div>`],board:()=>{let N=n.top,H=(X,K)=>`<li class="${K||""} ${X.uid===n.user.uid?"mine":""}"><i>${K==="boss"?"Owner":X.place}</i><b>${In(X.name)}</b><span>AB4 level ${X.ab4}</span><span>${X.flowers} vaffodils</span><em>${X.score.toLocaleString("en")}</em>${n.isOwner&&!K?`<button type="button" class="alink" data-go="block:${X.uid}">${c===X.uid?"Sure?":"Remove"}</button>`:""}</li>`;return["Leaderboard",`${N?`<ol class="rows">${N.owner?H(N.owner,"boss"):""}${N.rows.map(X=>H(X)).join("")}${N.me&&N.me.place>25?H(N.me,"far"):""}</ol>${N.rows.length?"":"<p>No students yet. Be the first!</p>"}`:r?"":"<p>Loading</p>"}<p class="err" role="alert">${In(r)}</p><p class="dim">100 points for a vaffodil, 10 for every building level.</p>${n.isOwner?"":n.user.ok?d("hideme",t.hidden()?"Show me on the leaderboard":"Hide me from the leaderboard"):u("confirm","Confirm email to join")}`]},choose:()=>["Which campus?",`<p>You have two different campuses. Choose the one to keep. The other one will be deleted.</p><div class="pair"><button class="pickc" data-go="theirs" ${s?"disabled":""}><b>In your account</b>${In(t.info(a.data))}<small>Saved ${y(a.at)}</small></button><button class="pickc" data-go="mine" ${s?"disabled":""}><b>On this device</b>${In(t.info(t.read()))}<small>Open now</small></button></div><p class="err" role="alert">${In(r)}</p>`],hello:()=>{let N=t.heroes();return["Your campus",`<form class="hello"><label class="hname">Your name in the game<input name="name" type="text" autocomplete="nickname" maxlength="20" value="${In(f.name||"")}" required></label>${N.length?`<p>SHADMAN leads your campus. Choose one hero to join him.</p><div class="picks">${N.map((H,X)=>`<label class="hpick"><input type="radio" name="hero" value="${H.id}" ${(f.hero||N[0].id)===H.id?"checked":""}><img src="${H.img}" alt=""><b>${H.name}</b><span>${H.about}</span><small>${H.perk}</small></label>`).join("")}</div>`:""}<p class="err" role="alert">${In(r)}</p><button class="slant sh">Start</button></form>`]},name:()=>["Your name",`<p>This name is shown on your campus.</p>${p(["name"],"Save name")}`],leave:()=>["Log out?",`<p>Your last changes are not saved online. If you log out now, you lose them.</p><p class="err" role="alert">${In(r)}</p>${u("save","Try to save again")}${u("drop","Log out anyway","blue")}`],delete:()=>["Delete account",`<p>This deletes your account and the campus saved online. It cannot be undone. Type your password to continue.</p>${p(["pass"],"Delete my account")}${d("me","Keep my account")}`]};function x(){if(e.hidden=!i,e.className=i||"",document.documentElement.classList.toggle("acct",!!i),!i)return void(e.innerHTML="");let[N,H]=g[i]();e.innerHTML=t.frame(N,H,!["start","choose","hello"].includes(i))}function b(N){i=N,f.name||=t.name(),r="",x(),(N!=="hello"||matchMedia("(pointer:fine)").matches)&&e.querySelector("input")?.focus()}function T(){if(i==="choose"||i==="hello"||s)return;if(o&&!n.user&&i!=="start")return b("start");i=null,x();let H=o;o=null,H?.()}let v=N=>{i=null,s=!1,x();let H=o;o=null,H?.(),N&&t.toast(N)};async function w(N){if(!s){s=!0,r="",x();try{await N()}catch(H){H instanceof ei||console.error(H),r=H instanceof ei?H.message:new ei().message}s=!1,i&&x()}}function _(N){n.took(N),t.adopt(N.data)}async function m(N,H){let X=await n.load(),K=t.read();if(!X?.data)return await n.push(K,{force:!0}),v(H);if(X.data===K)return n.took(X),v(H);if(N&&n.user.seen&&(X.time===n.user.seen||X.device===n.device))return n.isNew(K)&&await n.push(K),v(H);if(t.started()&&(!N||n.isNew(K)))return a=X,s=!1,b("choose");_(X)}let M={hello:async N=>{n.user&&(n.user.name=N.name.trim(),n.keep()),t.start(N.name.trim(),N.hero),v(`Welcome, ${N.name.trim()}!`)},name:async N=>{let H=N.name.trim();n.user&&(n.user.name=H,n.keep()),t.setName(H),v(`Welcome, ${H}!`)},signup:async N=>{await n.signUp(N.name.trim(),N.email.trim(),N.newpass),t.setName(N.name.trim()),b("confirm")},login:async N=>{let H=await n.signIn(N.email.trim(),N.pass);if(!n.user.ok)return b("confirm");await m(H,"You are logged in.")},reset:async N=>{await n.reset(N.email.trim()),b("sent")},delete:async N=>{await n.remove(N.pass),v("Your account is deleted. This campus stays on this device only."),t.store.setItem(Dc,1)}},I=()=>{i=null,n.signOut(),t.store.removeItem(Dc),t.adopt(null)},R="Email confirmed. Your campus is saved online.";async function D(){if(!(i!=="confirm"||s||document.hidden))try{await n.check()&&i==="confirm"&&!s&&await w(()=>m(!!n.user.seen,R))}catch{}}setInterval(D,6e3),document.addEventListener("visibilitychange",D);let O=async()=>{if(n.user?.ok&&!t.hidden()&&t.card().name)try{await n.post(t.card())}catch(N){if(N.http!==403)throw N}},L=()=>(b("board"),w(async()=>{await O(),await n.board()})),B={hideme:()=>w(async()=>{t.hidden()?(t.hide(!1),await O()):(await n.unpost(),t.hide(!0)),await n.board()}),check:()=>w(async()=>{if(!await n.check()){r="Not confirmed yet. Open the link in the email first.";return}await m(!!n.user.seen,R)}),later:()=>v("Your campus is saved on this device until you confirm your email."),resend:()=>w(async()=>{let N=Math.ceil((n.user.mailed+6e4-Date.now())/1e3);if(N>0){r=`Please wait ${N} seconds before the next email.`;return}await n.confirm(),r="We sent the email again."}),wrong:()=>w(async()=>{f.email="",await n.cancel(),b("signup")}),guest(){t.store.setItem(Dc,1),v()},theirs:()=>w(async()=>_(a)),mine:()=>w(async()=>{await n.push(t.read(),{force:!0}),l=!1,v("This campus is now in your account.")}),save:()=>w(async()=>{await W(),b("me")}),logout:()=>w(async()=>{try{n.isNew(t.read())&&await W(),I()}catch(N){i!=="choose"&&(s=!1,b("leave"),r=N.message)}}),drop:I};async function W(N){try{await n.push(t.read(),N)}catch(H){throw H.code==="other"&&(l=!0,a=await n.load(),i&&(s=!1,b("choose"))),H}}e.addEventListener("click",N=>{let H=N.target.closest('[data-go],[data-do="close"]');if(H){if(N.stopPropagation(),H.dataset.do)return T();if(H.dataset.go.startsWith("block:")){let X=H.dataset.go.slice(6);return c!==X?(c=X,x()):(c="",w(async()=>{await n.block(X),await n.board()}))}B[H.dataset.go]?B[H.dataset.go]():b(H.dataset.go)}}),e.addEventListener("submit",N=>{N.preventDefault();let H=Object.fromEntries(new FormData(N.target)),X=M[i];if(f={...f,hero:H.hero??f.hero,name:H.name??f.name,email:H.email??f.email},H.name!==void 0&&!H.name.trim())return r="Please type your name.",x();w(()=>X(H))}),addEventListener("keydown",N=>{i&&(N.stopImmediatePropagation(),N.key==="Escape"&&T())},!0);async function $(N){if(!(!n.ready||!n.user||n.user.stale||i||h||l))try{if(n.user.ok)n.isNew(t.read())&&await W(N),document.hidden||await O();else{if(document.hidden||!await n.check()||i)return;await m(!!n.user.seen,R)}}catch{}}return setInterval(()=>{if(l&&!i&&a&&t.idle())return b("choose");$()},45e3),document.addEventListener("visibilitychange",()=>{document.hidden&&$({keepalive:!0})}),{ranks(){if(!n.ready)return t.toast("The leaderboard opens when online accounts are connected.");if(!n.user||n.user.stale)return t.toast("Log in to see the leaderboard."),b(n.user?"login":"start");L()},get user(){return n.user},open(){if(!n.ready)return t.toast("Online accounts are not connected yet.");b(n.user?n.user.stale?"login":"me":"start")},rename(){f.name=t.name(),b("name")},quiet:$,async begin(N){let H=()=>{if(!t.needs())return N();o=N,b("hello")};if(!n.ready)return H();if(!n.user)return t.store.getItem(Dc)?H():(o=H,b("start"));if(H(),n.user.stale)return t.toast("Please log in again in Settings to save online.");h=!0;try{await n.check()?await m(!0):t.toast("Open the link in our email to save your campus online.")}catch(X){X.code==="login"&&t.toast("Please log in again in Settings to save online.")}h=!1}}}var Lr=(n,t,e={})=>({name:"Senior",hp:1.45,dmg:1.3,rate:.85,marker:"lanyard",need:n,cost:t,...e}),_e={student_m:{name:"Male Student",cost:20,space:1,time:2,unlock:1,weight:"light",layer:"ground",size:.3,altitude:0,tags:["student"],brain:"fighter",attack:"melee",hits:["ground"],hp:48,dmg:8,rate:.8,range:.7,speed:2.5,sight:3.2,tiers:[{name:"Junior"},Lr(1,600)],about:"Punches and shoves"},student_f:{name:"Female Student",cost:40,space:1,time:4,unlock:1,weight:"light",layer:"ground",size:.3,altitude:0,tags:["student","ranged"],brain:"fighter",attack:"throw",items:["pencil","pen","notebook","eraser"],hits:["ground","air"],hp:30,dmg:10,rate:.8,range:3.8,speed:2.3,sight:4.6,tiers:[{name:"Junior"},Lr(1,800)],about:"Throws pens and notebooks"},associate:{name:"Student Associate",cost:80,space:2,time:6,unlock:2,weight:"light",layer:"ground",size:.32,altitude:0,ribbon:"red",tags:["support"],brain:"associate",attack:"melee",hits:["ground"],hp:120,dmg:10,rate:.8,range:.8,speed:2.5,sight:3.4,slow:{mul:.6,time:2},aura:{range:2.6,armour:.8},tiers:[{name:"Associate"},Lr(2,1500,{name:"Lead"})],about:"Slows enemies, protects students"},cr:{name:"CR",cost:130,space:3,time:8,unlock:2,weight:"light",layer:"ground",size:.32,altitude:0,tags:["leader"],brain:"cr",attack:"melee",hits:["ground"],hp:170,dmg:12,rate:.8,range:.8,speed:2.4,sight:3,aura:{range:3,haste:1.2},rage:{below:.3,chance:.5,dash:2.1,giveUp:5,cling:4,shield:.6,heal:.25,stunRange:2.3,stun:1.2,help:5},tiers:[{name:"CR"},Lr(2,1800,{name:"Head CR"})],about:"Leads students, may run to a teacher when badly hurt"},robot:{name:"Lab Robot",cost:180,space:5,time:10,unlock:3,weight:"heavy",layer:"ground",size:.55,altitude:0,tags:["lab"],brain:"robot",attack:"melee",hits:["ground"],hp:520,dmg:13,rate:.8,range:.8,speed:1.6,sight:1.3,prefers:"def",wallDmg:2.5,taunt:2.2,steady:!0,tiers:[{name:"Mk 1"},Lr(3,3e3,{name:"Mk 2",marker:"gold"})],about:"Heavy. Breaks walls and defences"},ta:{name:"Teaching Assistant",cost:120,space:2,time:8,unlock:3,weight:"light",layer:"ground",size:.32,altitude:0,ribbon:"purple",tags:["support","ranged"],brain:"ta",attack:"throw",items:["chalk"],hits:["ground","air"],hp:70,dmg:7,rate:1,range:3.4,speed:2.3,sight:4.2,quiz:{every:7,range:4.6,area:1.9,stun:.7,silence:2.5},repair:{range:3.2,share:.035},tiers:[{name:"TA"},Lr(3,2200,{name:"Senior TA"})],about:"Pop quiz silences. Repairs lab units"},drone:{name:"Drone",cost:160,space:4,time:9,unlock:4,weight:"heavy",layer:"air",size:.4,altitude:1.7,tags:["lab","ranged"],brain:"drone",attack:"zap",hits:["ground","air"],hp:130,dmg:24,rate:.8,range:1.3,speed:2.6,sight:7,payload:{every:5.5,area:1.3,stun:.5,emp:1.6,mark:4},tiers:[{name:"Mk 1"},Lr(4,3500,{name:"Mk 2",marker:"gold"})],about:"Flies. Hunts throwers, drops EMP"},captain:{name:"Captain",cost:0,space:0,time:0,hero:!0,weight:"light",layer:"ground",size:.32,altitude:0,tags:["leader"],brain:"fighter",attack:"melee",hits:["ground"],hp:420,dmg:21,rate:.8,range:.9,speed:2.4,sight:3.2,tiers:[{name:"Captain"}],about:"Joins every raid"},shadman:{name:"SHADMAN",cost:0,space:0,time:0,hero:!0,weight:"light",layer:"ground",size:.36,altitude:0,tags:["leader"],brain:"shadman",attack:"melee",hits:["ground"],hp:760,dmg:26,color:"#ffc42e",perk:"Guards your campus in every drill",rate:.7,range:.95,speed:2.7,sight:3.6,slam:{every:5,area:2.3,dmg:48,stun:.8},tiers:[{name:"Hero"}],about:"The campus hero. Slams the ground with lightning"},antor:{name:"ANTOR",cost:0,space:0,time:0,hero:!0,weight:"light",layer:"ground",altitude:0,tags:["leader"],brain:"hero",attack:"melee",hits:["ground"],size:.33,hp:430,dmg:18,rate:.75,range:.95,speed:2.6,sight:3.4,color:"#22d3b8",skill:{kind:"hack",every:7,range:7,time:4.5},buy:{price:800,res:"ideas",need:1},perk:"Building work 10% faster",tiers:[{name:"Hero"}],about:"Switches off a defence"},mishal:{name:"MISHAL",cost:0,space:0,time:0,hero:!0,weight:"light",layer:"ground",altitude:0,tags:["leader"],brain:"hero",attack:"melee",hits:["ground"],size:.33,hp:480,dmg:20,rate:.7,range:.95,speed:2.8,sight:3.4,color:"#ff8a1f",skill:{kind:"kick",every:5.5,range:6,dmg:110},buy:{price:1200,res:"cha",need:1},perk:"Makes 10% more cha and ideas",tiers:[{name:"Hero"}],about:"Kicks a burning football"},sohan:{name:"SOHAN",cost:0,space:0,time:0,hero:!0,weight:"light",layer:"ground",altitude:0,tags:["leader"],brain:"hero",attack:"melee",hits:["ground"],size:.4,hp:980,dmg:24,rate:.9,range:.95,speed:2.3,sight:3.4,color:"#4a9bff",skill:{kind:"shield",every:9,range:3.4,share:.4,time:4},buy:{price:1800,res:"ideas",need:2},perk:"10 more beds",tiers:[{name:"Hero"}],about:"Shields everyone close by"},mysha:{name:"MYSHA",cost:0,space:0,time:0,hero:!0,weight:"light",layer:"ground",altitude:0,tags:["leader"],brain:"hero",attack:"melee",hits:["ground"],size:.32,hp:420,dmg:16,rate:.75,range:.95,speed:2.5,sight:3.4,color:"#ff6fb5",skill:{kind:"heal",every:5,range:3.6,share:.2},buy:{price:2200,res:"cha",need:2},perk:"Recruits arrive 20% faster",tiers:[{name:"Hero"}],about:"Heals everyone close by"},protoy:{name:"PROTOY",cost:0,space:0,time:0,hero:!0,weight:"light",layer:"ground",altitude:0,tags:["leader"],brain:"hero",attack:"melee",hits:["ground"],size:.33,hp:520,dmg:28,rate:.6,range:.95,speed:3,sight:3.4,color:"#b77bff",skill:{kind:"bolt",every:4.5,range:4.8,dmg:55,jumps:5,reach:2.8},buy:{price:3500,res:"ideas",need:3},perk:"Raids pay 15% more",tiers:[{name:"Hero"}],about:"Lightning jumps between enemies"},danish:{name:"DANISH",cost:0,space:0,time:0,hero:!0,pet:!0,weight:"light",layer:"ground",size:.36,altitude:0,tags:["animal"],brain:"shadman",attack:"melee",hits:["ground"],hp:300,dmg:13,color:"#ffb066",rate:.9,range:.95,speed:3.1,sight:3.4,slam:{every:6.5,area:1.7,dmg:24,stun:.5,fx:"stomp"},tiers:Array.from({length:10},(n,t)=>({name:`Level ${t+1}`,hp:1+t*.18,dmg:1+t*.15})),about:"The campus deer. Charges in and stomps"},faculty:{name:"Faculty",cost:0,space:0,time:0,neutral:!0,weight:"light",layer:"ground",size:.34,altitude:0,tags:["faculty"],brain:"faculty",attack:"none",hits:[],hp:1,dmg:0,rate:1,range:0,speed:1.9,sight:12,pacify:{warn:.8,area:2.7,push:1.5,detention:.9,disrupt:1.6,silence:2,every:6,helpEvery:2.2,homeEvery:3.5,raidEvery:5},tiers:[{name:"Faculty"}],about:"Breaks up fights"}};for(let n in _e){let t=_e[n];t.air=t.layer==="air"}var Ju=1.25;function Dr(n,t=1,e=1){let i=_e[n],s=i.tiers[Math.min(t,i.tiers.length)-1];return{hp:Math.round(i.hp*(s.hp||1)*e),dmg:i.dmg*(s.dmg||1)*e,rate:i.rate*(s.rate||1),name:s.name,marker:s.marker}}var Yo=3,xy=["shadman","antor","mishal","sohan","mysha","protoy"],yy={"shadman,antor,mysha":{name:"Smart couple",skill:.75},"shadman,mishal,mysha":{name:"Dream match",dmg:1.25},"shadman,sohan,mysha":{name:"Safe hands",hp:1.3},"shadman,mysha,protoy":{name:"Love storm",fast:1.2},"shadman,antor,mishal":{name:"Open goal",dmg:1.2},"shadman,antor,sohan":{name:"Iron plan",hp:1.25},"shadman,antor,protoy":{name:"Fast fingers",skill:.75},"shadman,mishal,sohan":{name:"Front line",squad:1.15},"shadman,mishal,protoy":{name:"Full speed",fast:1.25},"shadman,sohan,protoy":{name:"Thunder wall",hp:1.25},"antor,mishal,sohan":{name:"Back benchers",squad:1.15},"antor,mishal,protoy":{name:"Night before the exam",skill:.7},"antor,sohan,protoy":{name:"Lab partners",hp:1.2},"mishal,sohan,protoy":{name:"Final match",dmg:1.25}},Nc=n=>yy[xy.filter(t=>n.includes(t)).join()]||null,n0=n=>n.dmg?`Heroes hit ${Math.round(n.dmg*100-100)}% harder`:n.hp?`Heroes have ${Math.round(n.hp*100-100)}% more health`:n.skill?`Hero skills come back ${Math.round(100-n.skill*100)}% sooner`:n.fast?`Everyone moves ${Math.round(n.fast*100-100)}% faster`:`Your whole squad hits ${Math.round(n.squad*100-100)}% harder`;function Uc(n,t){if(n.includes(t))return n.filter(s=>s!==t&&!(t==="shadman"&&s==="mysha"));let e=t==="mysha"&&!n.includes("shadman")?["shadman",...n]:[...n],i=()=>{let s=t==="mysha"?a=>a==="shadman":a=>a==="shadman"||a==="mysha",r=e.findLastIndex(a=>!s(a));return r>=0?r:e.length-1};for(;e.length>=Yo;)e.splice(i(),1);return[...e,t]}var Ms={charge:26,area:6.5,dmg:95,house:300,stun:2.4,heal:.5},Aa=Object.keys(_e).filter(n=>_e[n].buy),er={max:_e.danish.tiers.length,cost:n=>Math.round(150*Math.pow(1.65,n-2)/10)*10,time:n=>[30,120,480,1200,2700,5400,10800,18e3,28800][n-2]},i0=n=>_e[n].tiers.length,s0=n=>!_e[n].hero&&!_e[n].neutral;function Fc(n,{club:t=5,heavy:e=.3,support:i=.2}={}){let s={},r=c=>_e[c].unlock<=t,a=(c,h)=>{let f=r(c)?Math.floor(h/_e[c].space):0;f>0&&(s[c]=(s[c]||0)+f,n-=f*_e[c].space)},o=n*e,l=n*i;return a("drone",o*.35),a("robot",o-(s.drone||0)*_e.drone.space),a("cr",l*.4),a("associate",l*.35),a("ta",l*.3),a("student_f",n*.45),a("student_m",n),s}function r0(n,t){let e={};for(let i of["student_m","student_f","associate","ta","cr","robot","drone"])for(;(e[i]||0)<Math.min(n[i]||0,i.startsWith("student")?6:1)&&t>=_e[i].space;)e[i]=(e[i]||0)+1,t-=_e[i].space;return e}var Ut={GRID:40,MAX_LEVEL:5,BUILDERS:2,BATTLE_SECONDS:180,buildings:{ab4:{name:"AB4 Knowledge Tower",w:5,d:5,hp:3200,cost:450,res:"ideas",time:10,count:[1,1,1,1,1],tab:"campus",crew:{n:[3,4,4,5,6],dmg:8,cd:1.8,range:10,items:["pencil","book","pen","notebook"],bag:{every:5,dmg:16,area:1.7,stun:.9}},about:"The heart of campus. The best throwers stand on the top floor. They throw pencils and books, and heavy school bags that knock raiders dizzy. Its level limits every other building."},ab1:{name:"AB1",w:4,d:3,hp:380,cost:150,res:"cha",time:6,count:[1,2,2,3,3],tab:"campus",makes:"ideas",rate:30,crew:{n:[2,2,3,3,4],dmg:3,cd:1.9,range:6,items:["eraser","pencil","paper"]},about:"Classes here produce ideas. Students on the roof throw erasers and paper balls at raiders."},food:{name:"Food court",w:3,d:3,hp:300,cost:150,res:"ideas",time:6,count:[1,2,2,3,3],tab:"campus",makes:"cha",rate:30,about:"Serves cha, used to recruit your squad."},store:{name:"Engineering",w:4,d:3,hp:500,cost:200,res:"ideas",time:8,count:[1,1,2,2,3],tab:"campus",about:"Raises how many ideas and how much cha you can hold."},hall:{name:"Scholar Garden",w:3,d:3,hp:380,cost:200,res:"ideas",time:8,count:[1,2,2,3,3],tab:"campus",beds:[15,5],crew:{per:8,dmg:3,cd:2,range:6,items:["pillow","sandal"]},about:"Kunus Khan student housing. More beds mean more students on the roof, throwing pillows and sandals."},club:{name:"Auditorium",w:4,d:3,hp:420,cost:250,res:"ideas",time:10,count:[1,1,1,1,1],tab:"campus",about:"Your squad gathers here. Upgrades unlock new members."},lab:{name:"AB3 labs",w:5,d:2,hp:380,cost:300,res:"ideas",time:12,count:[1,1,1,1,1],tab:"campus",crew:{n:[2,2,3,3,4],dmg:3,cd:1.9,range:6,items:["chalk","eraser"]},about:"Research that makes the whole squad 15% stronger per level. Lab students throw chalk from the roof."},cafe:{name:"Green Garden",w:4,d:3,hp:360,cost:300,res:"ideas",time:10,count:[0,1,1,1,1],tab:"campus",makes:"cha",rate:45,about:"The leaning glass cafe. Serves more cha than a food court."},rasg:{name:"Bousonara Garden",w:3,d:3,hp:400,cost:350,res:"ideas",time:12,count:[0,0,1,1,1],tab:"campus",beds:[10,4],crew:{per:8,dmg:3,cd:2,range:6,items:["pillow","sandal"]},about:"The second hostel. Extra beds, and more students to throw pillows and sandals."},gym:{name:"Gym",w:4,d:3,hp:420,cost:300,res:"ideas",time:10,count:[0,1,1,1,1],tab:"campus",about:"Trains your squad faster."},hyper:{name:"Hypermarket",w:3,d:2,hp:300,cost:250,res:"ideas",time:8,count:[1,1,1,1,1],tab:"campus",about:"Cheaper supplies, so recruits cost less."},innov:{name:"Innovation Lab",w:4,d:2,hp:340,cost:350,res:"ideas",time:12,count:[0,1,1,1,1],tab:"campus",about:"New tools help your builders finish sooner."},busyard:{name:"Bus yard",w:4,d:3,hp:380,cost:300,res:"ideas",time:10,count:[0,1,1,1,1],tab:"campus",about:"Brings extra students to every raid for free."},civil:{name:"Civil Lab",w:3,d:2,hp:420,cost:400,res:"ideas",time:12,count:[0,0,1,1,1],tab:"campus",about:"Stronger concrete for every building and wall."},gate:{name:"Main gate",w:7,d:2,hp:700,cost:300,res:"ideas",time:10,count:[1,1,1,1,1],tab:"defence",crew:{gun:!0,n:[2,2,2,2,2],who:["guard"],dmg:12,cd:1.8,range:6.5,air:!1,items:["sandal"],says:n=>`${n} guards throw sandals`},about:"Two guards stand here and throw sandals at raiders on foot."},sprinkler:{name:"Chatro Tower",w:2,d:2,hp:380,cost:200,res:"ideas",time:8,count:[1,2,3,4,5],tab:"defence",crew:{gun:!0,n:[2,2,3,3,3],dmg:9,cd:1.3,range:6.5,wet:1.2,items:["balloon"],bag:{every:5,dmg:9,area:1.6,wet:2.5,item:"bucket"},says:n=>`${n} students throw water balloons`},about:"Students stand on top and throw water balloons, then a whole bucket. Wet raiders walk slowly. Hits ground and air."},bowler:{name:"Fuchka cart",w:2,d:2,hp:420,cost:350,res:"ideas",time:12,count:[0,1,2,2,3],tab:"defence",crew:{gun:!0,n:[2,2,2,2,2],who:["vendor","s1"],dmg:12,cd:2,range:8,min:1.5,splash:1.3,air:!1,items:["fuchka"],says:n=>`${n} people throw spicy fuchka`},about:"The fuchka mama and a helper throw spicy fuchka that bursts over a whole group. Cannot hit drones."},projector:{name:"Cricket nets",w:2,d:2,hp:480,cost:700,res:"ideas",time:20,count:[0,0,1,2,3],tab:"defence",crew:{gun:!0,n:[1,1,1,1,1],who:["batsman"],bat:!0,dmg:42,cd:1.5,range:8.5,dazzle:.9,items:["cricket"],says:()=>"The batsman hits hard cricket balls"},about:"The best batsman on campus hits sixes at one raider, who sees stars for a moment. Hits ground and air."},wall:{name:"Brick wall",w:1,d:1,hp:220,cost:15,res:"ideas",time:0,count:[30,60,90,120,150],tab:"defence",about:"A low brick wall. Pieces join up by themselves. Slows down raiders on foot."},field:{name:"Football ground",w:6,d:4,cost:400,res:"cha",time:10,count:[1,1,1,1,1],tab:"extras",extra:!0,about:"Two student teams play football here all day."},court:{name:"Basketball court",w:5,d:3,cost:300,res:"cha",time:8,count:[1,1,1,1,1],tab:"extras",extra:!0,about:"Three against three, with real hoops."},garden:{name:"Bonomaya",w:3,d:3,cost:250,res:"cha",time:6,count:[1,1,2,2,2],tab:"extras",extra:!0,about:"Picnic tables under the red canopy."},pool:{name:"Swimming pool",w:4,d:2,cost:600,res:"cha",time:12,count:[0,1,1,1,1],tab:"extras",extra:!0,solid:!0,about:"A cool break between classes."},deerpark:{name:"Deer park",w:5,d:4,cost:400,res:"cha",time:10,count:[1,1,1,1,1],tab:"extras",extra:!0,about:"Home of the campus deer. Train DANISH here for your raids."},golf:{name:"Golf course",w:4,d:4,cost:900,res:"cha",time:15,count:[0,0,1,1,1],tab:"extras",extra:!0,about:"A quiet green beside the tower."},minar:{name:"Shaheed Minar",w:3,d:2,cost:200,res:"cha",time:8,count:[1,1,1,1,1],tab:"extras",extra:!0,solid:!0,about:"In memory of the language martyrs. It is never attacked."},plane:{name:"The Aeroplane",w:2,d:2,cost:350,res:"cha",time:8,count:[0,1,1,1,1],tab:"extras",extra:!0,solid:!0,about:"The red and yellow plane near the canal."},umbrella:{name:"Umbrella road",w:5,d:1,cost:250,res:"cha",time:6,count:[0,1,1,1,1],tab:"extras",extra:!0,about:"Shade in every colour."}},troops:_e,RALLY:8,drills:[18,34,50,64,88].map((n,t)=>Fc(n,{club:t+1,heavy:t<2?0:.3,support:t?.2:0})),rivals:["Practice Field","Riverside Tutorial","Lakeview College","Hilltop Polytechnic","Old Mill Institute","Banyan Academy","Harbour Tech","Krishnachura Campus","Northgate Institute","Monsoon Polytechnic","Skyline Academy","The Grand Faculty"]};for(let n in Ut.buildings){let t=Ut.buildings[n];t.crew?.gun&&(t.def=t.crew)}var Xt={hp:(n,t)=>Math.round(Ut.buildings[n].hp*(1+.3*(t-1))),dmgMul:n=>1+.25*(n-1),troopMul:n=>1+.15*(n-1),cost:(n,t)=>Math.round(Ut.buildings[n].cost*Math.pow(n==="wall"?2:2.3,t-1)/5)*5,time:(n,t)=>Math.round(Ut.buildings[n].time*[1,3,9,240,1440][t-1]*(n==="ab4"&&t>3?4:1)),rate:(n,t)=>Ut.buildings[n].rate*Math.pow(1.6,t-1),holds:(n,t)=>Math.round(Xt.rate(n,t)*40),cap:n=>n.reduce((t,e)=>t+(e.type==="store"&&e.lvl?2500*Math.pow(1.8,e.lvl-1):0),2e3)|0,space:n=>n.reduce((t,e)=>t+(e.lvl?Xt.beds(e.type,e.lvl):0),0),beds:(n,t)=>{let e=Ut.buildings[n].beds;return e?e[0]+e[1]*t:0},crew:(n,t)=>{let e=Ut.buildings[n].crew;return!e||!t?0:e.per?Math.floor(Xt.beds(n,t)/e.per):e.n[t-1]},fastTrain:n=>1-.08*n,cheapTrain:n=>1-.04*n,fastBuild:n=>1-.06*n,busStudents:n=>2*n,tough:n=>1+.04*n,perk:(n,t)=>({gym:`Recruits arrive ${8*t}% faster`,hyper:`Recruits cost ${4*t}% less`,innov:`Building work is ${6*t}% faster`,busyard:`${2*t} free students join every raid`,civil:`Every building and wall is ${4*t}% stronger`})[n],loot:n=>Math.round(250*Math.pow(1.38,n-1)/10)*10,maxLevel:n=>Ut.buildings[n].extra?1:Ut.MAX_LEVEL};var Ce=(n,t)=>Math.hypot(n.x-t.x,n.y-t.y),Jo=n=>n&&n.hp>0;function l0(n,t,e){if(t.cd-=e,t.stunT>n.t)return n.setState(t,"stunned");by[t.d.brain](n,t,e)}var Ku=(n,t)=>n.units.filter(e=>e.side!==2&&e.side!==t.side&&e.hp>0),Oc=(n,t,e,i)=>{let s=null,r=i;for(let a of n.units){if(a===t||a.side!==t.side||a.hp<=0||!e(a))continue;let o=Ce(a,t);o<r&&(r=o,s=a)}return s};function vy(n,t){let e=t.side===0&&n.focus?.hp>0,i=e?Math.min(t.d.sight,1.2):t.side===1?Math.max(3.4,t.d.sight):t.d.sight,s=null,r=1e9;for(let a of n.units){if(a.side===2||a.side===t.side||a.hp<=0||!t.d.hits.includes(a.d.layer)||t.skip===a.id&&t.skipT>n.t)continue;let o=Ce(t,a);if(o>i||t.side===1&&Ce(a,t.home)>(t.alert?14:8))continue;let l=o-(a.d.taunt&&o<4?a.d.taunt:0);t.type==="drone"&&a.d.tags.includes("ranged")&&(l-=5),l<r&&(r=l,s=a)}return s}function Ko(n,t,e,i="move"){t.look>n.t||(t.look=n.t+.32+t.id%5*.03,t.foe=vy(n,t));let s=t.foe;return Jo(s)?Ce(t,s)<=t.d.range+s.d.size?(n.setState(t,i==="move"?"attack":i),n.hitUnit(t,s),!0):n.chase(t,s,e)?(n.setState(t,i),!0):(t.skip=s.id,t.skipT=n.t+2,t.foe=null,!1):!1}var a0=["look","phone","stretch","look","wave",""],Nr=(n,t)=>{let e=Math.sin(n.id*12.99+t*78.23)*43758.5;return e-Math.floor(e)};function _y(n,t,e){if(!(t.hear>n.t)){t.hear=n.t+.4+Nr(t,1)*.2;let i=null,s=13;for(let r of n.b)if(r.hp>0&&n.t-(r.hit??-9)<1.3){let a=Math.hypot(r.cx-t.home.x,r.cy-t.home.y);a<s&&(s=a,i=r)}i?(t.alert||(t.reactT=n.t+.35+Nr(t,2)*.9,t.yaw=Math.atan2(i.cx-t.x,i.cy-t.y),t.act="point",n.cryT>n.t||(n.cryT=n.t+2.5,n.emit("alarm",{x:t.x,y:t.y}))),t.alert=i,t.alertT=n.t+2.5):t.alertT>n.t||(t.alert=null)}if(t.alert){if(t.reactT>n.t)return n.setState(t,"idle");t.act="";let i=null,s=5;for(let r of n.units)if(r.side===0&&r.hp>0&&t.d.hits.includes(r.d.layer)){let a=n.gap(r,t.alert);a<s&&(s=a,i=r)}if(i&&n.walkTo(t,i,e,{reach:Math.max(.8,t.d.range*.8),cap:34}))return n.setState(t,"move")}if(t.restT>n.t)return n.setState(t,"idle");if(t.act="",!t.way||Ce(t,t.way)<.6||t.wayT<n.t){let i=t.way;t.leg=(t.leg||0)+1;let s=Nr(t,t.leg)*6.28,r=1+Nr(t,t.leg+.5)*2.4;t.way=n.freeNear(t.home.x+Math.cos(s)*r,t.home.y+Math.sin(s)*r)||t.home,t.wayT=n.t+7,t.restT=n.t+(i?1.4:.2)+Nr(t,t.leg+.2)*3.2,t.act=a0[Nr(t,t.leg+.7)*a0.length|0];let a=Oc(n,t,o=>!o.d.air&&o.type!=="robot"&&o.restT>n.t,1.8);return a&&(t.yaw=Math.atan2(a.x-t.x,a.y-t.y),a.yaw=Math.atan2(t.x-a.x,t.y-a.y),t.act="chat",a.act="listen",a.restT=t.restT),n.setState(t,"idle")}n.walkTo(t,t.way,e,{reach:.5,speed:.42+Nr(t,3)*.2})||(t.way=null),n.setState(t,"patrol")}function jo(n,t,e,i){if(t.side===1&&!t.d.air&&!n.opts.calm)return _y(n,t,e);if(t.side===1){Ce(t,t.home)>.8&&n.walkTo(t,t.home,e,{reach:.5})?n.setState(t,"move"):n.setState(t,t.d.air?"patrol":"idle");return}if((!t.target||t.target.hp<=0)&&(t.target=n.pick(t),t.path=null),!t.target)return n.setState(t,"idle");n.siege(t,t.target,e)?n.setState(t,i||"attack"):n.setState(t,i||"move")}var Zo=(n,t,e)=>{Ko(n,t,e)||jo(n,t,e)},by={fighter:Zo,hero(n,t,e){let i=t.d.skill;t.skillT??=n.t+.6,t.skillT<=n.t&&!(t.silT>n.t)&&(n.skill(t,i)?(t.skillT=n.t+i.every*t.wait,t.castAt=n.t):t.skillT=n.t+.4);let s=t.type==="mysha"&&n.pair?.[0];if(s&&s!==t&&s.side===t.side&&Ce(t,s)>2.6&&n.walkTo(t,s,e,{reach:1.5,speed:1.25}))return n.setState(t,"escort");Zo(n,t,e)},shadman(n,t,e){let i=t.d.slam;!(t.slamT>n.t)&&!(t.silT>n.t)&&(Ku(n,t).some(s=>!s.d.air&&Ce(s,t)<=i.area*.75)||t.side===0&&n.b.some(s=>s.hp>0&&n.gap(t,s)<=t.d.range))&&(t.slamT=n.t+i.every*t.wait,t.slamAt=n.t,n.slam(t,i)),Zo(n,t,e)},associate(n,t,e){if(!Ko(n,t,e)){if(t.seek>n.t||(t.seek=n.t+.5,t.ward=Oc(n,t,i=>i.d.tags.includes("student"),8)),Jo(t.ward)&&Ce(t,t.ward)>1.8&&n.walkTo(t,t.ward,e,{reach:1.2}))return n.setState(t,"escort");jo(n,t,e)}},ta(n,t,e){let i=t.d.quiz,s=t.d.repair;if(!(t.quizT>n.t)&&!(t.silT>n.t)){let r=null,a=0,o=Ku(n,t).filter(c=>Ce(c,t)<=i.range);for(let c of o){let h=o.filter(f=>Ce(f,c)<=i.area).length;h>a&&(a=h,r=c)}let l=t.side===0&&n.b.filter(c=>c.def&&c.hp>0&&!(c.silT>n.t)&&n.gap(t,c)<=i.range).sort((c,h)=>n.gap(t,c)-n.gap(t,h))[0];l&&a<2?(t.quizT=n.t+i.every,n.quiz(t,l.cx,l.cy,l)):r&&(t.quizT=n.t+i.every,n.quiz(t,r.x,r.y))}if(t.fixT>n.t||(t.fixT=n.t+1,n.repair(t,s)),!Ko(n,t,e)){if(t.seek>n.t||(t.seek=n.t+.5,t.ward=Oc(n,t,r=>r.d.tags.includes("lab")&&!r.d.air,9)||Oc(n,t,r=>r.type!=="ta",9)),Jo(t.ward)&&Ce(t,t.ward)>2.6&&n.walkTo(t,t.ward,e,{reach:1.8}))return n.setState(t,"support");jo(n,t,e)}},cr(n,t,e){let i=t.d.rage;if(!t.raged&&t.hp<t.max*i.below){if(t.raged=!0,n.luck()>=i.chance)return n.emit("brave",{x:t.x,y:t.y,id:t.id}),Zo(n,t,e);t.rageAt=n.t,t.teacher=n.units.filter(s=>s.type==="faculty").sort((s,r)=>Ce(s,t)-Ce(r,t))[0]||null,t.teacher&&(t.teacher.call=t),t.path=null,n.emit("rage",{x:t.x,y:t.y,id:t.id}),n.setState(t,"rage")}if(t.state==="rage"||t.state==="stunned"&&t.rageAt&&!t.clingT){let s=t.teacher,r=n.t-t.rageAt>(s?i.giveUp:.8);return s&&Ce(t,s)<=.95?o0(n,t,s):r?o0(n,t,null):(s&&n.walkTo(t,s,e,{reach:.7,speed:i.dash,cap:60}),n.setState(t,"rage"))}if(t.clingT){if(t.clingT>n.t)return n.setState(t,"cling");t.clingT=0,t.hp=Math.min(t.max,t.hp+t.max*i.heal),t.teacher?.held===t&&(t.teacher.held=null),n.setState(t,"idle")}Zo(n,t,e)},faculty(n,t,e){let i=t.d.pacify;if(t.held&&(!Jo(t.held)||t.held.state!=="cling")&&(t.held=null),t.warnT){if(t.warnT>n.t)return n.setState(t,"warn");t.warnT=0,t.nextT=n.t+(t.help?.until>n.t?i.helpEvery:t.spot.helping===1?n.opts.home?i.homeEvery:i.raidEvery:i.every),n.setState(t,"pacify"),n.pacify(t,t.spot.x,t.spot.y,t.help?.until>n.t?t.help.side:t.spot.helping??-1);return}let s=r=>{t.spot={x:r.x,y:r.y,helping:r.helping},t.warnT=n.t+i.warn,t.yaw=Math.atan2(r.x-t.x,r.y-t.y),n.setState(t,"warn"),n.emit("warn",{x:t.x,y:t.y,yaw:t.yaw,r:i.area,time:i.warn})};if(t.help?.until>n.t){if(t.nextT>n.t)return n.setState(t,"intervene");let a=n.units.filter(o=>o.side!==2&&o.side!==t.help.side).concat(t.help.side===0?n.b.filter(o=>o.def&&o.hp>0).map(o=>({x:o.cx,y:o.cy})):[]).filter(o=>Ce(o,t)<7).sort((o,l)=>Ce(o,t)-Ce(l,t))[0];if(a&&Ce(a,t)<=2.2)return s(a);if(a&&!t.held&&n.walkTo(t,a,e,{reach:1.8,keys:!0})||t.held)return n.setState(t,"intervene")}if(Jo(t.call)&&t.call.state==="rage")return Ce(t,t.call)>.8&&n.walkTo(t,t.call,e,{reach:.6,keys:!0}),n.setState(t,"intervene");if(t.call=null,t.seek>n.t||(t.seek=n.t+.5,t.fight=t.nextT>n.t?null:My(n,t)),t.fight){if(Ce(t,t.fight)<=1.7){s(t.fight),t.fight=null;return}if(n.walkTo(t,t.fight,e,{reach:1.4,keys:!0,speed:n.opts.home?1.45:1}))return n.setState(t,"intervene");t.fight=null}if(t.nextT>n.t){let r=null,a=3.4;for(let o of n.units)if(o.side===0&&o.hp>0&&!o.d.air&&n.t-(o.busy??-9)<1.5){let l=Ce(o,t);l<a&&(a=l,r=o)}if(r)return t.yaw=Math.atan2(r.x-t.x,r.y-t.y),n.setState(t,"warn")}if(!t.way||Ce(t,t.way)<.7||t.wayT<n.t){t.leg=(t.leg||0)+1;let r=t.id*1.7+t.leg*2.1;t.way=n.freeNear(t.home.x+Math.cos(r)*3.5,t.home.y+Math.sin(r)*3.5)||t.home,t.wayT=n.t+6}n.walkTo(t,t.way,e,{reach:.5,keys:!0,speed:.55}),n.setState(t,"patrol")},robot(n,t,e){Ko(n,t,e)||jo(n,t,e,"siege")},drone(n,t,e){let i=t.d.payload;if(t.disT>n.t)return n.setState(t,"stunned");if(Ko(n,t,e,"strike")){Ce(t,t.foe)<2&&!(t.dropT>n.t)&&!(t.silT>n.t)&&(t.dropT=n.t+i.every,n.payload(t,t.foe.x,t.foe.y));return}if(t.side===1&&Ce(t,t.home)<3){let r=n.t*.7+t.id;return n.fly(t,t.home.x+Math.cos(r)*2,t.home.y+Math.sin(r)*2,e,.5),n.setState(t,"patrol")}jo(n,t,e,t.side?"patrol":"strike");let s=t.target;s&&s.hp>0&&t.side===0&&n.gap(t,s)<=t.d.range&&!(t.dropT>n.t)&&(t.dropT=n.t+i.every,n.payload(t,s.cx,s.cy,s))}};function o0(n,t,e){let i=t.d.rage;t.clingT=n.t+i.cling,t.shield=t.max*i.shield,t.shieldT=t.clingT,t.path=null,t.teacher=e;for(let s of Ku(n,t))Ce(s,t)<=i.stunRange&&n.stun(s,i.stun);e&&(e.held=t,e.call=null,e.help={side:t.side,until:n.t+i.help},e.nextT=n.t,t.yaw=Math.atan2(e.x-t.x,e.y-t.y)),n.emit("appeal",{x:t.x,y:t.y,r:i.stunRange,teacher:!!e,id:t.id}),n.setState(t,"cling")}function My(n,t){let e=null,i=t.d.sight,s=n.units.filter(r=>r.side!==2&&r.hp>0&&!r.d.air);for(let r of s)if(r.side===0){for(let a of s)if(a.side===1&&Ce(r,a)<2.2){let o={x:(r.x+a.x)/2,y:(r.y+a.y)/2},l=Ce(o,t);l<i&&(i=l,e=o)}}if(!n.opts.calm||n.opts.home){for(let r of s)if(r.side===0&&n.t-(r.busy??-9)<1){let a=Ce(r,t);a<i&&(i=a,e={x:r.x,y:r.y,helping:1})}}return e}var ju={},c0=(n,t)=>((ju[n]||=new Set).add(t),()=>ju[n].delete(t)),ni=(n,t)=>{for(let e of ju[n]||[])e(t)};function ws(n){return()=>{n|=0,n=n+1831565813|0;let t=Math.imul(n^n>>>15,1|n);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296}}function h0(n){let t=ws(n*7919),e=Math.min(5,Math.ceil(n/2.4)),i=[],s=(Ut.GRID-34)/2,r=(d,p,y)=>i.push({type:d,x:p+s,y:y+s,lvl:e}),a=d=>{for(let p=d.length-1;p>0;p--){let y=t()*(p+1)|0;[d[p],d[y]]=[d[y],d[p]]}return d};r("ab4",14,14);let o=[],l=[];for(let d of[4,9,14,20,25])for(let p of[4,9,14,20,25])d===14&&p===14||n>2&&d===14&&p===4||(d>4&&d<25&&p>4&&p<25?o:l).push([d,p]);a(o),a(l);let c=[],h=["ab1","food","hall"],f=(d,p)=>{for(let y=0;y<p;y++)c.push(d)};f("sprinkler",Math.min(5,1+(n/2.5|0))),f("bowler",Math.min(3,n/3|0)),f("projector",Math.min(3,n/4|0)),n>1&&h.push("store","club"),n>2&&r("lab",14,5),n>4&&h.push("ab1","food"),n>7&&h.push("hall","store"),a(c).forEach((d,p)=>{let y=(p%3===2?l:o).pop();r(d,y[0]+1,y[1]+1)}),h.forEach(d=>{let p=o.length&&t()<.5?o.pop():l.pop();r(d,p[0],p[1])});let u=a([[-1,4],[-1,9],[-1,19],[-1,25],[30,4],[30,9],[30,19],[30,25]]);if(["gym","hyper","busyard","innov"].slice(0,Math.max(0,n-3)/2|0).forEach(d=>r(d,...u.pop())),n>1)for(let d=8;d<=24;d++)for(let[p,y]of[[d,8],[d,24],[8,d],[24,d]])n<5&&d>13&&d<19||i.some(g=>g.type==="wall"&&g.x===p+s&&g.y===y+s)||r("wall",p,y);return i}var f0=n=>({tough:1+.14*Math.max(0,n-4),guards:Fc(Math.round(2+n*2.6),{club:n<3?1:n<5?2:n<7?3:5,heavy:n<5?0:.3,support:n<3?0:.3}),faculty:n<2?0:n<7?1:n<11?2:3,guardLvl:Math.min(5,Math.ceil(n/2.4)),guardTiers:n>7?2:1,seed:n}),Ra=class{constructor(t,e,i,s={}){this.G=Ut.GRID,this.t=0,this.over=!1,this.events=[],this.units=[],this.balls=[],this.opts=s,this.luck=s.luck||ws(77),this.army={...e},this.troopLvl=i,this.version=0,this.nextId=1,this.focus=null,this.rallyUntil=0,this.rallied=!1;let r=(s.tough||1)*Xt.tough(Math.max(0,...t.filter(a=>a.type==="civil").map(a=>a.lvl)));this.b=t.filter(a=>a.lvl>0&&!Ut.buildings[a.type].extra).map((a,o)=>{let l=Ut.buildings[a.type],c=Math.round(Xt.hp(a.type,a.lvl)*r);return{i:o,type:a.type,x:a.x,y:a.y,lvl:a.lvl,w:l.w,d:l.d,hp:c,max:c,cx:a.x+l.w/2,cy:a.y+l.d/2,cd:0,def:l.def,...s.noCrew?{def:null}:{},...l.crew&&!s.noCrew?{def:{air:!0,min:0,...l.crew},crew:Xt.crew(a.type,a.lvl),smart:(s.smart?.[a.type]||1)*(s.tough||1)}:{}}}),this.grid=new Int16Array(this.G*this.G).fill(-1),this.scenery=t.filter(a=>a.lvl>0&&Ut.buildings[a.type].solid).map(a=>({x:a.x,y:a.y,w:Ut.buildings[a.type].w,d:Ut.buildings[a.type].d}));for(let a of this.scenery)for(let o=a.x;o<a.x+a.w;o++)for(let l=a.y;l<a.y+a.d;l++)this.grid[l*this.G+o]=-2;for(let a of this.b)for(let o=a.x;o<a.x+a.w;o++)for(let l=a.y;l<a.y+a.d;l++)this.grid[l*this.G+o]=a.i;this.total=this.b.filter(a=>a.type!=="wall").length,this.station(s)}station({guards:t={},guardTiers:e=1,faculty:i=0,seed:s=1}){let r=this.b.find(l=>l.type==="ab4")||{cx:this.G/2,cy:this.G/2},a=ws(s*131+7);Object.entries(t).flatMap(([l,c])=>Array(c).fill(l)).concat(Array(i).fill("faculty")).forEach((l,c)=>{let h=c*2.4+a(),f=4.5+a()*4,u=this.freeNear(r.cx+Math.cos(h)*f,r.cy+Math.sin(h)*f);u&&this.spawn(l,{side:l==="faculty"?2:1,...u,tier:e[l]||+e||1})})}get percent(){return Math.floor(100*this.b.filter(t=>t.type!=="wall"&&t.hp<=0).length/this.total)}get flowers(){let t=this.percent;return(t>=50)+(t===100)+(this.b.some(e=>e.type==="ab4"&&e.hp<=0)?1:0)}get left(){return Object.values(this.army).reduce((t,e)=>t+e,0)}get raiders(){return this.units.filter(t=>t.side===0)}emit(t,e){this.events.push({k:t,...e}),ni("unit:ability",{battle:this,ability:t,...e})}setState(t,e){if(t.state===e)return;let i=t.state;t.state=e,ni("unit:state",{battle:this,unit:t,from:i,to:e})}cell(t,e){return t>=0&&e>=0&&t<this.G&&e<this.G?this.grid[(e|0)*this.G+(t|0)]:-3}freeNear(t,e){for(let i=0;i<7;i+=.5)for(let s=0;s<(i?12:1);s++){let r=s*Math.PI/6,a=Math.floor(t+Math.cos(r)*i)+.5,o=Math.floor(e+Math.sin(r)*i)+.5;if(this.cell(a,o)===-1)return{x:a,y:o}}return null}canDeploy(t,e){return!(t>=0&&e>=0&&t<this.G&&e<this.G)||this.scenery.some(i=>t>i.x-.3&&e>i.y-.3&&t<i.x+i.w+.3&&e<i.y+i.d+.3)?!1:!this.b.some(i=>i.hp>0&&t>i.x-1&&e>i.y-1&&t<i.x+i.w+1&&e<i.y+i.d+1)}spawn(t,{side:e=0,x:i,y:s,tier:r=1,lvl:a}={}){let o=Dr(t,r,Xt.troopMul(a??(e===1?this.opts.guardLvl||1:this.troopLvl))),l=e===(this.opts.home?1:0)&&this.opts.combo||{},c=_e[t].hero;o.hp=Math.round(o.hp*(c&&l.hp||1)),o.dmg*=(c?l.dmg:l.squad)||1;let h={id:this.nextId++,type:t,side:e,tier:r,d:_e[t],x:i,y:s,home:{x:i,y:s},hp:o.hp,max:o.hp,dmg:o.dmg,rate:o.rate,wait:c&&l.skill||1,fast:l.fast||1,cd:0,state:"idle",target:null,foe:null,path:null,yaw:0,stunT:0,silT:0,slowT:0,markT:0,disT:0,hasteT:0,guardT:0,safeT:0,shield:0,shieldT:0};return this.units.push(h),this.events.push({k:"deploy",x:i,y:s,side:e}),ni("unit:spawn",{battle:this,unit:h}),h}deploy(t,e,i){return this.over||!this.army[t]||!this.canDeploy(e,i)?!1:(this.army[t]--,this.spawn(t,{x:e,y:i,tier:this.opts.tiers?.[t]||1}),!0)}gap(t,e){return Math.hypot(Math.max(e.x-t.x,0,t.x-e.x-e.w),Math.max(e.y-t.y,0,t.y-e.y-e.d))}order(t){if(this.over||!t||t.hp<=0)return!1;this.focus=t;for(let e of this.units)e.side===0&&(e.target=null);return!0}rally(){return this.rallied||!this.units.some(t=>t.d.hero)?!1:(this.rallied=!0,this.rallyUntil=this.t+Ut.RALLY,!0)}get boost(){return this.t<this.rallyUntil?1.5:1}pick(t){if(this.focus&&this.focus.hp>0)return this.focus;let e=null,i=1e9,s=a=>a.def?.gun,r=t.d.prefers==="def"&&this.b.some(a=>s(a)&&a.hp>0);for(let a of this.b){if(a.hp<=0||a.type==="wall"||r&&!s(a))continue;let o=this.gap(t,a);o<i&&(i=o,e=a)}return e}search(t,e,{own:i=-9,smash:s=!1,keys:r=!1,cap:a=1e9}={}){let o=this.G,l=o*o,c=new Float32Array(l).fill(1e9),h=new Int16Array(l).fill(-1),f=new Uint8Array(l),u=Math.max(0,Math.min(o-1,t.x|0)),d=Math.max(0,Math.min(o-1,t.y|0)),p=d*o+u,y=w=>w===-1||w===i||s&&w>=0||r&&w>=0&&this.b[w].type==="wall",g=[[0,p]];c[p]=0;let x=-1,b=w=>{let _=g.push(w)-1;for(;_;){let m=_-1>>1;if(g[m][0]<=w[0])break;g[_]=g[m],_=m}g[_]=w},T=()=>{let w=g[0],_=g.pop();if(g.length){let m=0;for(;;){let M=2*m+1;if(M>=g.length||(M+1<g.length&&g[M+1][0]<g[M][0]&&M++,g[M][0]>=_[0]))break;g[m]=g[M],m=M}g[m]=_}return w};for(;g.length;){let w=T()[1];if(f[w])continue;if(f[w]=1,c[w]>a)break;let _=w%o,m=w/o|0;if(e(w,_+.5,m+.5)){x=w;break}for(let M=-1;M<2;M++)for(let I=-1;I<2;I++){if(!M&&!I)continue;let R=_+M,D=m+I;if(R<0||D<0||R>=o||D>=o)continue;let O=D*o+R,L=this.grid[O];if(!y(L)||M&&I&&(this.grid[m*o+R]!==-1||this.grid[D*o+_]!==-1))continue;let B=c[w]+(M&&I?1.42:1)+(s&&L>=0&&L!==i?9:0);B<c[O]&&(c[O]=B,h[O]=w,b([B,O]))}}if(x<0)return null;let v=[];for(let w=x;w>=0&&w!==p;w=h[w])v.push(w);return v.reverse()}ways(t,e){this.wayV!==this.version&&(this.wayV=this.version,this.wayMaps=new Map);let i=t.i+"|"+e,s=this.wayMaps.get(i);if(s)return s;let r=this.G,a=r*r,o=new Float32Array(a).fill(1e9),l=new Uint8Array(a),c=[[]];s=new Int16Array(a).fill(-2);let h=(f,u)=>{let d=f*4|0;(c[d]||=[]).push(u)};for(let f=0;f<a;f++)(this.grid[f]===t.i||this.grid[f]===-1&&this.gap({x:f%r+.5,y:(f/r|0)+.5},t)<=e)&&(o[f]=0,s[f]=-1,h(0,f));for(let f=0;f<c.length;f++){let u=c[f];if(u)for(let d=0;d<u.length;d++){let p=u[d];if(l[p])continue;l[p]=1;let y=p%r,g=p/r|0,x=this.grid[p],b=x>=0&&x!==t.i?9:0;for(let T=-1;T<2;T++)for(let v=-1;v<2;v++){if(!T&&!v)continue;let w=y+T,_=g+v;if(w<0||_<0||w>=r||_>=r)continue;let m=_*r+w;if(this.grid[m]===-2||T&&v&&(this.grid[g*r+w]!==-1||this.grid[_*r+y]!==-1))continue;let M=o[p]+(T&&v?1.42:1)+b;M<o[m]&&(o[m]=M,s[m]=p,h(M,m))}}}return this.wayMaps.set(i,s),s}route(t,e){let i=this.G,s=this.ways(e,t.d.range),r=[],a=Math.max(0,Math.min(i-1,t.y|0))*i+Math.max(0,Math.min(i-1,t.x|0));if(s[a]===-2)return[];for(;(a=s[a])>=0;)r.push(a);return r}clear(t,e,i,s){let r=Math.hypot(i-t,s-e)||1,a=Math.ceil(r/.4),o=-(s-e)/r*.22,l=(i-t)/r*.22;for(let c=1;c<=a;c++){let h=t+(i-t)*c/a,f=e+(s-e)*c/a;if(this.cell(h+o,f+l)!==-1||this.cell(h-o,f-l)!==-1)return!1}return!0}speed(t){return t.d.speed*t.fast*(t.side===0&&this.boost>1?1.3:1)*(t.slowT>this.t?.6:1)*(t.disT>this.t?.4:1)}fly(t,e,i,s,r=1){let a=e-t.x,o=i-t.y,l=Math.hypot(a,o)||1,c=Math.min(l,this.speed(t)*r*s);t.x+=a/l*c,t.y+=o/l*c,c>.001&&(t.yaw=Math.atan2(a,o))}follow(t,e,i,s,r){for(;t.path.length;){let l=t.path[0],c=l%this.G+.5,h=(l/this.G|0)+.5;if(this.grid[l]>=0&&!r||Math.hypot(c-t.x,h-t.y)>.12)break;t.path.shift()}for(let l=0;l<2&&t.path.length>1;l++){let c=t.path[1];if(this.grid[t.path[0]]>=0||!this.clear(t.x,t.y,c%this.G+.5,(c/this.G|0)+.5))break;t.path.shift()}if(!t.path.length)return s&&this.fly(t,s.x,s.y,e,i),null;let a=t.path[0],o=this.grid[a];return o>=0&&!r&&this.gap(t,this.b[o])<=Math.max(.7,Math.min(t.d.range,1.5))?this.b[o]:(this.fly(t,a%this.G+.5,(a/this.G|0)+.5,e,i),null)}walkTo(t,e,i,{reach:s=.6,keys:r=!1,speed:a=1,cap:o=40}={}){if(t.d.air)return this.fly(t,e.x,e.y,i,a),!0;if(Math.hypot(e.x-t.x,e.y-t.y)<=s)return!0;if(!t.path||t.goal!=="walk"||t.ver!==this.version||this.t>=t.replan&&Math.hypot(e.x-t.gx,e.y-t.gy)>.8){if(t.goal==="walk"&&this.t<t.noway)return!1;let c=Math.max(s,.75);if(t.path=this.search(t,(h,f,u)=>Math.hypot(f-e.x,u-e.y)<=c,{keys:r,cap:o}),t.goal="walk",t.ver=this.version,t.gx=e.x,t.gy=e.y,t.replan=this.t+.4,!t.path)return t.noway=this.t+1,!1}return this.follow(t,i,a,this.cell(e.x,e.y)===-1?e:null,r),!0}chase(t,e,i){return this.walkTo(t,e,i,{reach:Math.max(.4,t.d.range*.9),cap:t.d.sight+6})}siege(t,e,i){if(this.gap(t,e)<=t.d.range)return this.strike(t,e),!0;if(t.d.air)return this.fly(t,e.cx,e.cy,i),!1;(!t.path||t.goal!==e||t.ver!==this.version)&&(t.path=this.route(t,e),t.goal=e,t.ver=this.version);let s=this.follow(t,i,1,{x:e.cx,y:e.cy});return s&&this.strike(t,s),!!s}power(t){return t.dmg*(t.side===0?this.boost:1)}ready(t){return t.busy=this.t,t.cd>0||t.silT>this.t||t.disT>this.t?!1:(t.cd=t.rate/(t.hasteT>this.t?1.2:1),t.shots=(t.shots||0)+1,!0)}item(t){return t.d.items?.[(t.id+(t.shots||0))%t.d.items.length]}strike(t,e){t.yaw=Math.atan2(e.cx-t.x,e.cy-t.y),this.ready(t)&&(this.hurt(e,this.power(t)*(e.type==="wall"&&t.d.wallDmg||1)*(e.markT>this.t?Ju:1)),this.events.push({k:t.d.attack==="throw"?"throw":"hit",x:t.x,y:t.y,tx:e.cx,ty:e.cy,air:t.d.air,type:t.type,item:this.item(t),i:e.i}))}hitUnit(t,e){t.yaw=Math.atan2(e.x-t.x,e.y-t.y),this.ready(t)&&(this.hurtUnit(e,this.power(t)),t.d.slow&&(e.slowT=this.t+t.d.slow.time),e.d.air&&t.d.attack==="throw"&&(e.disT=Math.max(e.disT,this.t+.35)),this.events.push({k:t.d.attack==="throw"?"throw":"hit",x:t.x,y:t.y,tx:e.x,ty:e.y,air:t.d.air,tair:e.d.air,type:t.type,item:this.item(t),unit:1}))}hurt(t,e){if(!(t.hp<=0)&&(t.hp-=e,t.hit=this.t,t.hp<=0)){for(let i=0;i<this.grid.length;i++)this.grid[i]===t.i&&(this.grid[i]=-1);this.version++,this.events.push({k:"fall",x:t.cx,y:t.cy,w:t.w,d:t.d,i:t.i,type:t.type}),ni("building:fall",{battle:this,building:t})}}hurtUnit(t,e){if(!(t.hp<=0||t.side===2)){if(e*=(t.markT>this.t?Ju:1)*(t.guardT>this.t?.8:1),t.shield>0&&t.shieldT>this.t){let i=Math.min(t.shield,e);t.shield-=i,e-=i}t.hp-=e,t.hitT=this.t,t.hp<=0&&(this.events.push({k:"out",x:t.x,y:t.y,air:t.d.air,unit:t}),ni("unit:out",{battle:this,unit:t}))}}stun(t,e,i=!1){return t.side===2||t.hp<=0||t.d.steady&&!i||t.safeT>this.t?!1:(t.stunT=this.t+e,t.safeT=t.stunT+2,!0)}toss(t,e){let i=t.def,s=[];for(let a of this.units)if(a.side===0&&a.hp>0&&(i.air||!a.d.air)){let o=Math.hypot(a.x-t.cx,a.y-t.cy);o<=i.range&&o>=i.min&&s.push([o-(a.d.taunt||0),a])}if(s.sort((a,o)=>a[0]-o[0]),t.busy=s.length>0,t.hands||=Array.from({length:t.crew},(a,o)=>({cd:o*i.cd/t.crew,n:o,to:null})),t.bagT??=1.5,t.bagT-=e,t.silT>this.t)return;let r=Xt.dmgMul(t.lvl)*t.smart;t.hands.forEach((a,o)=>{if(a.cd-=e,a.to=s.length?s[o%Math.min(3,s.length)][1]:null,a.cd>0||!a.to||a.to.hp<=0)return;a.cd=i.cd*(.9+a.n*7%5*.05),a.n++,a.at=this.t;let l=a.to,c=i.bag&&t.bagT<=0&&!l.d.air,h=c?i.bag.item||"bag":i.items[a.n%i.items.length],f=c?i.bag:i.splash?{dmg:i.dmg,area:i.splash}:null;c&&(t.bagT=i.bag.every),f?this.balls.push({x:l.x,y:l.y,t:this.t+.75,dmg:f.dmg*r,r:f.area,stun:f.stun,wet:f.wet,item:h}):(this.hurtUnit(l,i.dmg*r),i.wet&&this.soak(l,i.wet),i.dazzle&&this.stun(l,i.dazzle)),this.events.push({k:"toss",i:t.i,s:o,tx:l.x,ty:l.y,air:l.d.air,item:h,bag:!!f})})}soak(t,e){t.slowT=Math.max(t.slowT,this.t+e)}get pair(){let t=this.opts.home?1:0,e=r=>this.units.find(a=>a.type===r&&a.side===t&&a.hp>0),i=e("shadman"),s=e("mysha");return i&&s?[i,s]:null}ultimate(){let t=this.pair;if(!t||this.over||!(this.ult>=1))return!1;this.ult=0;let[e,i]=t,s=(e.x+i.x)/2,r=(e.y+i.y)/2,a=e.dmg/e.d.dmg,o=[],l=[];e.ultAt=i.ultAt=this.t;for(let c of this.units)c.side===2||c.hp<=0||Math.hypot(c.x-s,c.y-r)>Ms.area||(c.side===e.side?(c.hp=Math.min(c.max,c.hp+c.max*Ms.heal),c.stunT=0,l.push([c.x,c.y])):(o.push([c.x,c.y]),c.safeT=0,this.stun(c,Ms.stun,!0),this.hurtUnit(c,Ms.dmg*a)));if(!e.side)for(let c of this.b)c.hp>0&&this.gap({x:s,y:r},c)<=Ms.area*.75&&(o.push([c.cx,c.cy]),this.hurt(c,Ms.house*a));return this.emit("ultimate",{x:s,y:r,r:Ms.area,hit:o,healed:l,pair:[[e.x,e.y],[i.x,i.y]]}),!0}skill(t,e){let i=this.power(t)/t.d.dmg,s=d=>Math.hypot(d.x-t.x,d.y-t.y),r=this.units.filter(d=>d.side!==2&&d.side!==t.side&&d.hp>0&&s(d)<=e.range),a=this.units.filter(d=>d.side===t.side&&d.hp>0&&s(d)<=e.range),o=d=>(this.emit("skill",{kind:e.kind,x:t.x,y:t.y,r:e.range,...d}),!0),l=(d,p=e.range)=>t.side?null:this.b.filter(y=>y.hp>0&&d(y)&&this.gap(t,y)<=p).sort((y,g)=>this.gap(t,y)-this.gap(t,g))[0];if(e.kind==="hack"){let d=l(p=>p.def&&!(p.silT>this.t));return d?(d.silT=this.t+e.time,o({i:d.i,to:[d.cx,d.cy]})):!1}if(e.kind==="kick"){let d=this.focus?.hp>0&&!t.side&&this.gap(t,this.focus)<=e.range?this.focus:l(y=>y.def)||l(y=>y.type!=="wall"),p=d?null:r[0];return!d&&!p?!1:(d?this.hurt(d,e.dmg*i):this.hurtUnit(p,e.dmg*i),t.yaw=Math.atan2((d?d.cx:p.x)-t.x,(d?d.cy:p.y)-t.y),o({to:d?[d.cx,d.cy]:[p.x,p.y]}))}if(e.kind==="shield"){if(!r.length&&!l(d=>1,2.5))return!1;for(let d of a)d.shield=Math.max(d.shieldT>this.t?d.shield:0,Math.min(d.max*e.share,400)),d.shieldT=this.t+e.time;return o({hit:a.map(d=>[d.x,d.y])})}if(e.kind==="heal"){let d=a.filter(p=>p.hp<p.max*.85);if(!d.length)return!1;for(let p of d)p.hp=Math.min(p.max,p.hp+Math.min(p.max*e.share,250));return o({hit:d.map(p=>[p.x,p.y])})}let c=r.sort((d,p)=>s(d)-s(p))[0];if(!c){let d=l(p=>p.type!=="wall",3);return d?(this.hurt(d,e.dmg*i*1.4),o({hit:[[d.cx,d.cy]]})):!1}let h=[],f=new Set,u=e.dmg*i;for(;c&&h.length<e.jumps;){f.add(c),h.push([c.x,c.y]),this.hurtUnit(c,u),this.stun(c,.4),u*=.85;let d=c;c=null;let p=e.reach;for(let y of this.units)if(y.side!==2&&y.side!==t.side&&y.hp>0&&!f.has(y)){let g=Math.hypot(y.x-d.x,y.y-d.y);g<p&&(p=g,c=y)}}return o({hit:h})}slam(t,e){let i=[],s=e.dmg*t.dmg/t.d.dmg*(t.side===0?this.boost:1);for(let r of this.units)r.side!==2&&r.side!==t.side&&r.hp>0&&!r.d.air&&Math.hypot(r.x-t.x,r.y-t.y)<=e.area&&(this.hurtUnit(r,s),this.stun(r,e.stun),i.push([r.x,.8,r.y]));if(t.side===0)for(let r of this.b)r.hp>0&&this.gap(t,r)<=e.area*.6&&(this.hurt(r,s),i.push([Math.max(r.x,Math.min(r.x+r.w,t.x)),.6,Math.max(r.y,Math.min(r.y+r.d,t.y))]));this.emit(e.fx||"slam",{x:t.x,y:t.y,r:e.area,hit:i})}push(t,e,i,s){if(t.d.steady||t.d.air||t.side===2)return;let r=Math.atan2(t.y-i,t.x-e)||t.id;for(let a=0;a<s;a+=.25){let o=t.x+Math.cos(r)*.25,l=t.y+Math.sin(r)*.25;if(this.cell(o,l)!==-1)break;t.x=o,t.y=l}t.path=null}pacify(t,e,i,s){let r=t.d.pacify;for(let a of this.units)a.side===2||a.side===s||Math.hypot(a.x-e,a.y-i)>r.area||(this.push(a,e,i,r.push),a.d.air?a.disT=this.t+r.disrupt:this.stun(a,r.detention));if(s===0)for(let a of this.b)a.def&&a.hp>0&&this.gap({x:e,y:i},a)<=r.area&&(a.silT=this.t+r.silence);this.emit("pacify",{x:e,y:i,r:r.area,helping:s})}quiz(t,e,i,s){let r=t.d.quiz;for(let a of this.units)a.side!==2&&a.side!==t.side&&a.hp>0&&Math.hypot(a.x-e,a.y-i)<=r.area&&(this.stun(a,r.stun),a.silT=this.t+r.silence);s&&(s.silT=this.t+r.silence),this.emit("quiz",{x:e,y:i,r:r.area,fx:t.x,fy:t.y})}repair(t,e){let i=0;for(let s of this.units)s.side===t.side&&s.hp>0&&s.hp<s.max&&s.d.tags.includes("lab")&&Math.hypot(s.x-t.x,s.y-t.y)<=e.range&&(s.hp=Math.min(s.max,s.hp+s.max*e.share),i=1,this.events.push({k:"repair",x:s.x,y:s.y,air:s.d.air}));if(t.side===1)for(let s of this.b)(s.type==="lab"||s.type==="innov")&&s.hp>0&&s.hp<s.max&&this.gap(t,s)<=e.range&&(s.hp=Math.min(s.max,s.hp+s.max*.015),i=1);return i}payload(t,e,i,s){let r=t.d.payload;for(let a of this.units)a.side!==2&&a.side!==t.side&&a.hp>0&&Math.hypot(a.x-e,a.y-i)<=r.area&&(this.stun(a,a.d.tags.includes("lab")?r.emp:r.stun,!0),a.markT=this.t+r.mark);s&&(s.markT=this.t+r.mark),this.emit("emp",{x:e,y:i,r:r.area,fx:t.x,fy:t.y})}spread(){let t=this.units,e=t.length;for(let i=0;i<e;i++){let s=t[i];if(!(s.hp<=0))for(let r=i+1;r<e;r++){let a=t[r],o=(s.d.size+a.d.size)*.95,l=a.x-s.x,c=a.y-s.y;if(l>o||l<-o||c>o||c<-o||a.hp<=0||s.d.air!==a.d.air)continue;let h=Math.hypot(l,c);if(h>=o)continue;let f=h>.01?1/h:0,u=s.id*2.4+a.id,d=f?l*f:Math.cos(u),p=f?c*f:Math.sin(u),y=(o-h)*.22,g=s.d.steady&&!a.d.steady?.2:1,x=a.d.steady&&!s.d.steady?.2:1;this.nudge(s,-d*y*g,-p*y*g),this.nudge(a,d*y*x,p*y*x)}}}nudge(t,e,i){if(t.state==="cling"||t.held)return;let s=t.x+e,r=t.y+i;(t.d.air?s>0&&r>0&&s<this.G&&r<this.G:this.cell(s,r)===-1)&&(t.x=s,t.y=r)}auras(){for(let t of this.units){let e=t.d.aura;if(!(!e||t.hp<=0||t.stunT>this.t||t.state==="rage"))for(let i of this.units)i!==t&&i.side===t.side&&i.d.tags.includes("student")&&Math.hypot(i.x-t.x,i.y-t.y)<=e.range&&(e.haste&&(i.hasteT=this.t+.4),e.armour&&(i.guardT=this.t+.4))}}step(t){if(!this.over){this.t+=t,this.auraT>this.t||(this.auraT=this.t+.25,this.auras());for(let e of this.units)e.hp>0&&l0(this,e,t);this.spread();{let e=this.pair;e&&e.some(i=>this.t-(i.busy??-9)<2.5)&&(this.ult=Math.min(1,(this.ult||0)+t/Ms.charge))}for(let e of this.b)!e.def||e.hp<=0||this.toss(e,t);this.balls=this.balls.filter(e=>{if(e.t>this.t)return!0;for(let i of this.units)i.side===0&&!i.d.air&&Math.hypot(i.x-e.x,i.y-e.y)<=e.r&&(this.hurtUnit(i,e.dmg),e.stun&&this.stun(i,e.stun),e.wet&&this.soak(i,e.wet));return this.events.push({k:"splash",x:e.x,y:e.y,r:e.r,item:e.item}),!1}),this.units=this.units.filter(e=>e.hp>0),(this.percent===100||this.t>=Ut.BATTLE_SECONDS||!this.left&&!this.units.some(e=>e.side===0))&&(this.over=!0)}}};var wu={};py(wu,{GLASS:()=>pu,KIND:()=>X1,SCALE:()=>am,SOLID:()=>ca,actor:()=>cc,beam:()=>nS,bolt:()=>fa,boom:()=>ha,bounce:()=>Ro,buildingAt:()=>fc,buildings:()=>Tn,burst:()=>En,cam:()=>Yt,camera:()=>Yi,clampCam:()=>No,classroom:()=>cm,clearBuildings:()=>lc,clearZones:()=>fm,drawBall:()=>rm,drawPerson:()=>jn,dropBus:()=>pm,flash:()=>im,groundAt:()=>Zi,knock:()=>lm,linkWalls:()=>_u,night:()=>nm,paintRoads:()=>xu,placeCamera:()=>Mu,project:()=>xn,puff:()=>$e,reduced:()=>ac,refreshShadows:()=>_r,render:()=>gm,renderer:()=>dn,resize:()=>mm,roadTiles:()=>qi,scene:()=>jt,setBuilding:()=>Ao,showAim:()=>hc,showArrows:()=>Lo,showGhost:()=>Po,showPad:()=>Io,showRange:()=>br,soft:()=>je,stats:()=>xr,throwItem:()=>Do,thumb:()=>oS,topple:()=>sm,warm:()=>om,zone:()=>Ze});var Q0=0,zd=1,tg=2;var Wr=1,eg=2,lo=3,hr=0,gn=1,Zn=2,$r=0,co=1,Xr=2,kd=3,Bd=4,nf=5;var qr=100,ng=101,ig=102,sg=103,rg=104,ag=200,sf=201,og=202,lg=203,Hd=204,Ol=205,cg=206,hg=207,fg=208,ug=209,dg=210,pg=211,mg=212,gg=213,xg=214,gh=0,xh=1,yh=2,$a=3,vh=4,_h=5,bh=6,Mh=7,Gd=0,yg=1,vg=2,hs=0,Vd=1,Wd=2,$d=3,Xd=4,qd=5,Yd=6,ho=7;var Zd=300,Fs=301,fr=302,zl=303,kl=304,Xa=1e3,ss=1001,wh=1002,qe=1003,rf=1004;var Jd=1005;var kn=1006,_g=1007;var Yr=1008;var Jn=1009,Kd=1010,jd=1011,fo=1012,af=1013,Gi=1014,Vn=1015,Vi=1016,of=1017,lf=1018,Zr=1020,Qd=35902,tp=35899,ep=1021,np=1022,Wi=1023,as=1026,fs=1027,cf=1028,hf=1029,ur=1030,ff=1031;var uf=1033,Bl=33776,Hl=33777,Gl=33778,Vl=33779,df=35840,pf=35841,mf=35842,gf=35843,xf=36196,yf=37492,vf=37496,_f=37488,bf=37489,Wl=37490,Mf=37491,wf=37808,Sf=37809,Tf=37810,Ef=37811,Af=37812,Rf=37813,Cf=37814,If=37815,Pf=37816,Lf=37817,Df=37818,Nf=37819,Uf=37820,Ff=37821,Of=36492,zf=36494,kf=36495,Bf=36283,Hf=36284,$l=36285,Gf=36286;var cl=2300,Sh=2301,ph=2302,Ad=2303,Rd=2400,Cd=2401,Id=2402;var bg=3200;var Vf=0,Mg=1,Os="",Mn="srgb",hl="srgb-linear",fl="linear",Te="srgb";var mh=7680;var wg=519,Sg=512,Tg=513,Eg=514,ip=515,Ag=516,Rg=517,sp=518,rp=519,Cg=35044,Xl=35048;var ap="300 es",wi=2e3,qa=2001;function wy(n){for(let t=n.length-1;t>=0;--t)if(n[t]>=65535)return!0;return!1}var Sy={Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array};typeof Float16Array<"u"&&(Sy.Float16Array=Float16Array);function Ty(n){return ArrayBuffer.isView(n)&&!(n instanceof DataView)}function ul(n){return document.createElementNS("http://www.w3.org/1999/xhtml",n)}function Ig(){let n=ul("canvas");return n.style.display="block",n}var u0={},Ya=null;function op(...n){let t="THREE."+n.shift();Ya?Ya("log",t,...n):console.log(t,...n)}function Pg(n){let t=n[0];if(typeof t=="string"&&t.startsWith("TSL:")){let e=n[1];e&&e.isStackTrace?n[0]+=" "+e.getLocation():n[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return n}function Bt(...n){n=Pg(n);let t="THREE."+n.shift();if(Ya)Ya("warn",t,...n);else{let e=n[0];e&&e.isStackTrace?console.warn(e.getError(t)):console.warn(t,...n)}}function Ht(...n){n=Pg(n);let t="THREE."+n.shift();if(Ya)Ya("error",t,...n);else{let e=n[0];e&&e.isStackTrace?console.error(e.getError(t)):console.error(t,...n)}}function rs(...n){let t=n.join(" ");t in u0||(u0[t]=!0,Bt(...n))}function Lg(n,t,e){return new Promise(function(i,s){function r(){switch(n.clientWaitSync(t,n.SYNC_FLUSH_COMMANDS_BIT,0)){case n.WAIT_FAILED:s();break;case n.TIMEOUT_EXPIRED:setTimeout(r,e);break;default:i()}}setTimeout(r,e)})}var Dg={[gh]:gh,[yh]:bh,[vh]:vh,[$a]:_h,[xh]:xh,[bh]:yh,[Mh]:Mh,[_h]:$a},os=class{addEventListener(t,e){this._listeners===void 0&&(this._listeners={});let i=this._listeners;i[t]===void 0&&(i[t]=[]),i[t].indexOf(e)===-1&&i[t].push(e)}hasEventListener(t,e){let i=this._listeners;return i===void 0?!1:i[t]!==void 0&&i[t].indexOf(e)!==-1}removeEventListener(t,e){let i=this._listeners;if(i===void 0)return;let s=i[t];if(s!==void 0){let r=s.indexOf(e);r!==-1&&s.splice(r,1)}}dispatchEvent(t){let e=this._listeners;if(e===void 0)return;let i=e[t.type];if(i!==void 0){t.target=this;let s=i.slice(0);for(let r=0,a=s.length;r<a;r++)s[r].call(this,t);t.target=null}}},Pn=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];var Qu=Math.PI/180,Th=180/Math.PI;function uo(){let n=Math.random()*4294967295|0,t=Math.random()*4294967295|0,e=Math.random()*4294967295|0,i=Math.random()*4294967295|0;return(Pn[n&255]+Pn[n>>8&255]+Pn[n>>16&255]+Pn[n>>24&255]+"-"+Pn[t&255]+Pn[t>>8&255]+"-"+Pn[t>>16&15|64]+Pn[t>>24&255]+"-"+Pn[e&63|128]+Pn[e>>8&255]+"-"+Pn[e>>16&255]+Pn[e>>24&255]+Pn[i&255]+Pn[i>>8&255]+Pn[i>>16&255]+Pn[i>>24&255]).toLowerCase()}function le(n,t,e){return Math.max(t,Math.min(e,n))}function Ey(n,t){return(n%t+t)%t}function td(n,t,e){return(1-e)*n+e*t}function Wf(n){return Math.pow(2,Math.floor(Math.log2(n)))}function lp(n){switch(n.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function Ay(n,t){if(t.constructor===Float32Array||typeof Float16Array<"u"&&t.constructor===Float16Array)return n;let e=lp(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(n/e,-1)}function Ry(n,t){if(t.constructor===Float32Array||typeof Float16Array<"u"&&t.constructor===Float16Array)return n;let e=lp(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(n*e)}var xt=class{static{this.prototype.isVector2=!0}constructor(t=0,e=0){this.x=t,this.y=e}get width(){return this.x}set width(t){this.x=t}get height(){return this.y}set height(t){this.y=t}set(t,e){return this.x=t,this.y=e,this}setScalar(t){return this.x=t,this.y=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;default:throw new Error("THREE.Vector2: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y)}copy(t){return this.x=t.x,this.y=t.y,this}add(t){return this.x+=t.x,this.y+=t.y,this}addScalar(t){return this.x+=t,this.y+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this}subScalar(t){return this.x-=t,this.y-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this}multiply(t){return this.x*=t.x,this.y*=t.y,this}multiplyScalar(t){return this.x*=t,this.y*=t,this}divide(t){return this.x/=t.x,this.y/=t.y,this}divideScalar(t){return this.multiplyScalar(1/t)}applyMatrix3(t){let e=this.x,i=this.y,s=t.elements;return this.x=s[0]*e+s[3]*i+s[6],this.y=s[1]*e+s[4]*i+s[7],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this}clamp(t,e){return this.x=le(this.x,t.x,e.x),this.y=le(this.y,t.y,e.y),this}clampScalar(t,e){return this.x=le(this.x,t,e),this.y=le(this.y,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(le(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(t){return this.x*t.x+this.y*t.y}cross(t){return this.x*t.y-this.y*t.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let i=this.dot(t)/e;return Math.acos(le(i,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,i=this.y-t.y;return e*e+i*i}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this}equals(t){return t.x===this.x&&t.y===this.y}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this}rotateAround(t,e){let i=Math.cos(e),s=Math.sin(e),r=this.x-t.x,a=this.y-t.y;return this.x=r*i-a*s+t.x,this.y=r*s+a*i+t.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},qn=class{constructor(t=0,e=0,i=0,s=1){this.isQuaternion=!0,this._x=t,this._y=e,this._z=i,this._w=s}static slerpFlat(t,e,i,s,r,a,o){let l=i[s+0],c=i[s+1],h=i[s+2],f=i[s+3],u=r[a+0],d=r[a+1],p=r[a+2],y=r[a+3];if(f!==y||l!==u||c!==d||h!==p){let g=l*u+c*d+h*p+f*y;g<0&&(u=-u,d=-d,p=-p,y=-y,g=-g);let x=1-o;if(g<.9995){let b=Math.acos(g),T=Math.sin(b);x=Math.sin(x*b)/T,o=Math.sin(o*b)/T,l=l*x+u*o,c=c*x+d*o,h=h*x+p*o,f=f*x+y*o}else{l=l*x+u*o,c=c*x+d*o,h=h*x+p*o,f=f*x+y*o;let b=1/Math.sqrt(l*l+c*c+h*h+f*f);l*=b,c*=b,h*=b,f*=b}}t[e]=l,t[e+1]=c,t[e+2]=h,t[e+3]=f}static multiplyQuaternionsFlat(t,e,i,s,r,a){let o=i[s],l=i[s+1],c=i[s+2],h=i[s+3],f=r[a],u=r[a+1],d=r[a+2],p=r[a+3];return t[e]=o*p+h*f+l*d-c*u,t[e+1]=l*p+h*u+c*f-o*d,t[e+2]=c*p+h*d+o*u-l*f,t[e+3]=h*p-o*f-l*u-c*d,t}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get w(){return this._w}set w(t){this._w=t,this._onChangeCallback()}set(t,e,i,s){return this._x=t,this._y=e,this._z=i,this._w=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(t){return this._x=t.x,this._y=t.y,this._z=t.z,this._w=t.w,this._onChangeCallback(),this}setFromEuler(t,e=!0){let i=t._x,s=t._y,r=t._z,a=t._order,o=Math.cos,l=Math.sin,c=o(i/2),h=o(s/2),f=o(r/2),u=l(i/2),d=l(s/2),p=l(r/2);switch(a){case"XYZ":this._x=u*h*f+c*d*p,this._y=c*d*f-u*h*p,this._z=c*h*p+u*d*f,this._w=c*h*f-u*d*p;break;case"YXZ":this._x=u*h*f+c*d*p,this._y=c*d*f-u*h*p,this._z=c*h*p-u*d*f,this._w=c*h*f+u*d*p;break;case"ZXY":this._x=u*h*f-c*d*p,this._y=c*d*f+u*h*p,this._z=c*h*p+u*d*f,this._w=c*h*f-u*d*p;break;case"ZYX":this._x=u*h*f-c*d*p,this._y=c*d*f+u*h*p,this._z=c*h*p-u*d*f,this._w=c*h*f+u*d*p;break;case"YZX":this._x=u*h*f+c*d*p,this._y=c*d*f+u*h*p,this._z=c*h*p-u*d*f,this._w=c*h*f-u*d*p;break;case"XZY":this._x=u*h*f-c*d*p,this._y=c*d*f-u*h*p,this._z=c*h*p+u*d*f,this._w=c*h*f+u*d*p;break;default:Bt("Quaternion: .setFromEuler() encountered an unknown order: "+a)}return e===!0&&this._onChangeCallback(),this}setFromAxisAngle(t,e){let i=e/2,s=Math.sin(i);return this._x=t.x*s,this._y=t.y*s,this._z=t.z*s,this._w=Math.cos(i),this._onChangeCallback(),this}setFromRotationMatrix(t){let e=t.elements,i=e[0],s=e[4],r=e[8],a=e[1],o=e[5],l=e[9],c=e[2],h=e[6],f=e[10],u=i+o+f;if(u>0){let d=.5/Math.sqrt(u+1);this._w=.25/d,this._x=(h-l)*d,this._y=(r-c)*d,this._z=(a-s)*d}else if(i>o&&i>f){let d=2*Math.sqrt(1+i-o-f);this._w=(h-l)/d,this._x=.25*d,this._y=(s+a)/d,this._z=(r+c)/d}else if(o>f){let d=2*Math.sqrt(1+o-i-f);this._w=(r-c)/d,this._x=(s+a)/d,this._y=.25*d,this._z=(l+h)/d}else{let d=2*Math.sqrt(1+f-i-o);this._w=(a-s)/d,this._x=(r+c)/d,this._y=(l+h)/d,this._z=.25*d}return this._onChangeCallback(),this}setFromUnitVectors(t,e){let i=t.dot(e)+1;return i<1e-8?(i=0,Math.abs(t.x)>Math.abs(t.z)?(this._x=-t.y,this._y=t.x,this._z=0,this._w=i):(this._x=0,this._y=-t.z,this._z=t.y,this._w=i)):(this._x=t.y*e.z-t.z*e.y,this._y=t.z*e.x-t.x*e.z,this._z=t.x*e.y-t.y*e.x,this._w=i),this.normalize()}angleTo(t){return 2*Math.acos(Math.abs(le(this.dot(t),-1,1)))}rotateTowards(t,e){let i=this.angleTo(t);if(i===0)return this;let s=Math.min(1,e/i);return this.slerp(t,s),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(t){return this._x*t._x+this._y*t._y+this._z*t._z+this._w*t._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let t=this.length();return t===0?(this._x=0,this._y=0,this._z=0,this._w=1):(t=1/t,this._x=this._x*t,this._y=this._y*t,this._z=this._z*t,this._w=this._w*t),this._onChangeCallback(),this}multiply(t){return this.multiplyQuaternions(this,t)}premultiply(t){return this.multiplyQuaternions(t,this)}multiplyQuaternions(t,e){let i=t._x,s=t._y,r=t._z,a=t._w,o=e._x,l=e._y,c=e._z,h=e._w;return this._x=i*h+a*o+s*c-r*l,this._y=s*h+a*l+r*o-i*c,this._z=r*h+a*c+i*l-s*o,this._w=a*h-i*o-s*l-r*c,this._onChangeCallback(),this}slerp(t,e){let i=t._x,s=t._y,r=t._z,a=t._w,o=this.dot(t);o<0&&(i=-i,s=-s,r=-r,a=-a,o=-o);let l=1-e;if(o<.9995){let c=Math.acos(o),h=Math.sin(c);l=Math.sin(l*c)/h,e=Math.sin(e*c)/h,this._x=this._x*l+i*e,this._y=this._y*l+s*e,this._z=this._z*l+r*e,this._w=this._w*l+a*e,this._onChangeCallback()}else this._x=this._x*l+i*e,this._y=this._y*l+s*e,this._z=this._z*l+r*e,this._w=this._w*l+a*e,this.normalize();return this}slerpQuaternions(t,e,i){return this.copy(t).slerp(e,i)}random(){let t=2*Math.PI*Math.random(),e=2*Math.PI*Math.random(),i=Math.random(),s=Math.sqrt(1-i),r=Math.sqrt(i);return this.set(s*Math.sin(t),s*Math.cos(t),r*Math.sin(e),r*Math.cos(e))}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._w===this._w}fromArray(t,e=0){return this._x=t[e],this._y=t[e+1],this._z=t[e+2],this._w=t[e+3],this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._w,t}fromBufferAttribute(t,e){return this._x=t.getX(e),this._y=t.getY(e),this._z=t.getZ(e),this._w=t.getW(e),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},z=class{static{this.prototype.isVector3=!0}constructor(t=0,e=0,i=0){this.x=t,this.y=e,this.z=i}set(t,e,i){return i===void 0&&(i=this.z),this.x=t,this.y=e,this.z=i,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;default:throw new Error("THREE.Vector3: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this}multiplyVectors(t,e){return this.x=t.x*e.x,this.y=t.y*e.y,this.z=t.z*e.z,this}applyEuler(t){return this.applyQuaternion(d0.setFromEuler(t))}applyAxisAngle(t,e){return this.applyQuaternion(d0.setFromAxisAngle(t,e))}applyMatrix3(t){let e=this.x,i=this.y,s=this.z,r=t.elements;return this.x=r[0]*e+r[3]*i+r[6]*s,this.y=r[1]*e+r[4]*i+r[7]*s,this.z=r[2]*e+r[5]*i+r[8]*s,this}applyNormalMatrix(t){return this.applyMatrix3(t).normalize()}applyMatrix4(t){let e=this.x,i=this.y,s=this.z,r=t.elements,a=1/(r[3]*e+r[7]*i+r[11]*s+r[15]);return this.x=(r[0]*e+r[4]*i+r[8]*s+r[12])*a,this.y=(r[1]*e+r[5]*i+r[9]*s+r[13])*a,this.z=(r[2]*e+r[6]*i+r[10]*s+r[14])*a,this}applyQuaternion(t){let e=this.x,i=this.y,s=this.z,r=t.x,a=t.y,o=t.z,l=t.w,c=2*(a*s-o*i),h=2*(o*e-r*s),f=2*(r*i-a*e);return this.x=e+l*c+a*f-o*h,this.y=i+l*h+o*c-r*f,this.z=s+l*f+r*h-a*c,this}project(t){return this.applyMatrix4(t.matrixWorldInverse).applyMatrix4(t.projectionMatrix)}unproject(t){return this.applyMatrix4(t.projectionMatrixInverse).applyMatrix4(t.matrixWorld)}transformDirection(t){let e=this.x,i=this.y,s=this.z,r=t.elements;return this.x=r[0]*e+r[4]*i+r[8]*s,this.y=r[1]*e+r[5]*i+r[9]*s,this.z=r[2]*e+r[6]*i+r[10]*s,this.normalize()}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this}divideScalar(t){return this.multiplyScalar(1/t)}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this}clamp(t,e){return this.x=le(this.x,t.x,e.x),this.y=le(this.y,t.y,e.y),this.z=le(this.z,t.z,e.z),this}clampScalar(t,e){return this.x=le(this.x,t,e),this.y=le(this.y,t,e),this.z=le(this.z,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(le(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this.z=t.z+(e.z-t.z)*i,this}cross(t){return this.crossVectors(this,t)}crossVectors(t,e){let i=t.x,s=t.y,r=t.z,a=e.x,o=e.y,l=e.z;return this.x=s*l-r*o,this.y=r*a-i*l,this.z=i*o-s*a,this}projectOnVector(t){let e=t.lengthSq();if(e===0)return this.set(0,0,0);let i=t.dot(this)/e;return this.copy(t).multiplyScalar(i)}projectOnPlane(t){return ed.copy(this).projectOnVector(t),this.sub(ed)}reflect(t){return this.sub(ed.copy(t).multiplyScalar(2*this.dot(t)))}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let i=this.dot(t)/e;return Math.acos(le(i,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,i=this.y-t.y,s=this.z-t.z;return e*e+i*i+s*s}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)+Math.abs(this.z-t.z)}setFromSpherical(t){return this.setFromSphericalCoords(t.radius,t.phi,t.theta)}setFromSphericalCoords(t,e,i){let s=Math.sin(e)*t;return this.x=s*Math.sin(i),this.y=Math.cos(e)*t,this.z=s*Math.cos(i),this}setFromCylindrical(t){return this.setFromCylindricalCoords(t.radius,t.theta,t.y)}setFromCylindricalCoords(t,e,i){return this.x=t*Math.sin(e),this.y=i,this.z=t*Math.cos(e),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this}setFromMatrixScale(t){let e=this.setFromMatrixColumn(t,0).length(),i=this.setFromMatrixColumn(t,1).length(),s=this.setFromMatrixColumn(t,2).length();return this.x=e,this.y=i,this.z=s,this}setFromMatrixColumn(t,e){return this.fromArray(t.elements,e*4)}setFromMatrix3Column(t,e){return this.fromArray(t.elements,e*3)}setFromEuler(t){return this.x=t._x,this.y=t._y,this.z=t._z,this}setFromColor(t){return this.x=t.r,this.y=t.g,this.z=t.b,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let t=Math.random()*Math.PI*2,e=Math.random()*2-1,i=Math.sqrt(1-e*e);return this.x=i*Math.cos(t),this.y=e,this.z=i*Math.sin(t),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},ed=new z,d0=new qn,Jt=class{static{this.prototype.isMatrix3=!0}constructor(t,e,i,s,r,a,o,l,c){this.elements=[1,0,0,0,1,0,0,0,1],t!==void 0&&this.set(t,e,i,s,r,a,o,l,c)}set(t,e,i,s,r,a,o,l,c){let h=this.elements;return h[0]=t,h[1]=s,h[2]=o,h[3]=e,h[4]=r,h[5]=l,h[6]=i,h[7]=a,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(t){let e=this.elements,i=t.elements;return e[0]=i[0],e[1]=i[1],e[2]=i[2],e[3]=i[3],e[4]=i[4],e[5]=i[5],e[6]=i[6],e[7]=i[7],e[8]=i[8],this}extractBasis(t,e,i){return t.setFromMatrix3Column(this,0),e.setFromMatrix3Column(this,1),i.setFromMatrix3Column(this,2),this}setFromMatrix4(t){let e=t.elements;return this.set(e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]),this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let i=t.elements,s=e.elements,r=this.elements,a=i[0],o=i[3],l=i[6],c=i[1],h=i[4],f=i[7],u=i[2],d=i[5],p=i[8],y=s[0],g=s[3],x=s[6],b=s[1],T=s[4],v=s[7],w=s[2],_=s[5],m=s[8];return r[0]=a*y+o*b+l*w,r[3]=a*g+o*T+l*_,r[6]=a*x+o*v+l*m,r[1]=c*y+h*b+f*w,r[4]=c*g+h*T+f*_,r[7]=c*x+h*v+f*m,r[2]=u*y+d*b+p*w,r[5]=u*g+d*T+p*_,r[8]=u*x+d*v+p*m,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[3]*=t,e[6]*=t,e[1]*=t,e[4]*=t,e[7]*=t,e[2]*=t,e[5]*=t,e[8]*=t,this}determinant(){let t=this.elements,e=t[0],i=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8];return e*a*h-e*o*c-i*r*h+i*o*l+s*r*c-s*a*l}invert(){let t=this.elements,e=t[0],i=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],f=h*a-o*c,u=o*l-h*r,d=c*r-a*l,p=e*f+i*u+s*d;if(p===0)return this.set(0,0,0,0,0,0,0,0,0);let y=1/p;return t[0]=f*y,t[1]=(s*c-h*i)*y,t[2]=(o*i-s*a)*y,t[3]=u*y,t[4]=(h*e-s*l)*y,t[5]=(s*r-o*e)*y,t[6]=d*y,t[7]=(i*l-c*e)*y,t[8]=(a*e-i*r)*y,this}transpose(){let t,e=this.elements;return t=e[1],e[1]=e[3],e[3]=t,t=e[2],e[2]=e[6],e[6]=t,t=e[5],e[5]=e[7],e[7]=t,this}getNormalMatrix(t){return this.setFromMatrix4(t).invert().transpose()}transposeIntoArray(t){let e=this.elements;return t[0]=e[0],t[1]=e[3],t[2]=e[6],t[3]=e[1],t[4]=e[4],t[5]=e[7],t[6]=e[2],t[7]=e[5],t[8]=e[8],this}setUvTransform(t,e,i,s,r,a,o){let l=Math.cos(r),c=Math.sin(r);return this.set(i*l,i*c,-i*(l*a+c*o)+a+t,-s*c,s*l,-s*(-c*a+l*o)+o+e,0,0,1),this}scale(t,e){return rs("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(nd.makeScale(t,e)),this}rotate(t){return rs("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(nd.makeRotation(-t)),this}translate(t,e){return rs("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(nd.makeTranslation(t,e)),this}makeTranslation(t,e){return t.isVector2?this.set(1,0,t.x,0,1,t.y,0,0,1):this.set(1,0,t,0,1,e,0,0,1),this}makeRotation(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,-i,0,i,e,0,0,0,1),this}makeScale(t,e){return this.set(t,0,0,0,e,0,0,0,1),this}equals(t){let e=this.elements,i=t.elements;for(let s=0;s<9;s++)if(e[s]!==i[s])return!1;return!0}fromArray(t,e=0){for(let i=0;i<9;i++)this.elements[i]=t[i+e];return this}toArray(t=[],e=0){let i=this.elements;return t[e]=i[0],t[e+1]=i[1],t[e+2]=i[2],t[e+3]=i[3],t[e+4]=i[4],t[e+5]=i[5],t[e+6]=i[6],t[e+7]=i[7],t[e+8]=i[8],t}clone(){return new this.constructor().fromArray(this.elements)}},nd=new Jt,p0=new Jt().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),m0=new Jt().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function Cy(){let n={enabled:!0,workingColorSpace:hl,spaces:{},convert:function(s,r,a){return this.enabled===!1||r===a||!r||!a||(this.spaces[r].transfer===Te&&(s.r=Cs(s.r),s.g=Cs(s.g),s.b=Cs(s.b)),this.spaces[r].primaries!==this.spaces[a].primaries&&(s.applyMatrix3(this.spaces[r].toXYZ),s.applyMatrix3(this.spaces[a].fromXYZ)),this.spaces[a].transfer===Te&&(s.r=Va(s.r),s.g=Va(s.g),s.b=Va(s.b))),s},workingToColorSpace:function(s,r){return this.convert(s,this.workingColorSpace,r)},colorSpaceToWorking:function(s,r){return this.convert(s,r,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){return s===Os?fl:this.spaces[s].transfer},getToneMappingMode:function(s){return this.spaces[s].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(s,r=this.workingColorSpace){return s.fromArray(this.spaces[r].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,r,a){return s.copy(this.spaces[a].fromXYZ).multiply(this.spaces[r].toXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace}},t=[.64,.33,.3,.6,.15,.06],e=[.2126,.7152,.0722],i=[.3127,.329];return n.define({[hl]:{primaries:t,whitePoint:i,transfer:fl,toXYZ:p0,fromXYZ:m0,luminanceCoefficients:e,workingColorSpaceConfig:{unpackColorSpace:Mn},outputColorSpaceConfig:{drawingBufferColorSpace:Mn}},[Mn]:{primaries:t,whitePoint:i,transfer:Te,toXYZ:p0,fromXYZ:m0,luminanceCoefficients:e,outputColorSpaceConfig:{drawingBufferColorSpace:Mn}}}),n}var me=Cy();function Cs(n){return n<.04045?n*.0773993808:Math.pow(n*.9478672986+.0521327014,2.4)}function Va(n){return n<.0031308?n*12.92:1.055*Math.pow(n,.41666)-.055}var Ca,Eh=class{static getDataURL(t,e="image/png"){if(/^data:/i.test(t.src)||typeof HTMLCanvasElement>"u")return t.src;let i;if(t instanceof HTMLCanvasElement)i=t;else{Ca===void 0&&(Ca=ul("canvas")),Ca.width=t.width,Ca.height=t.height;let s=Ca.getContext("2d");t instanceof ImageData?s.putImageData(t,0,0):s.drawImage(t,0,0,t.width,t.height),i=Ca}return i.toDataURL(e)}static sRGBToLinear(t){if(typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap){let e=ul("canvas");e.width=t.width,e.height=t.height;let i=e.getContext("2d");i.drawImage(t,0,0,t.width,t.height);let s=i.getImageData(0,0,t.width,t.height),r=s.data;for(let a=0;a<r.length;a++)r[a]=Cs(r[a]/255)*255;return i.putImageData(s,0,0),e}else if(t.data){let e=t.data.slice(0);for(let i=0;i<e.length;i++)e instanceof Uint8Array||e instanceof Uint8ClampedArray?e[i]=Math.floor(Cs(e[i]/255)*255):e[i]=Cs(e[i]);return{data:e,width:t.width,height:t.height}}else return Bt("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),t}},Iy=0,Za=class{constructor(t=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:Iy++}),this.uuid=uo(),this.data=t,this.dataReady=!0,this.version=0}getSize(t){let e=this.data;return typeof HTMLVideoElement<"u"&&e instanceof HTMLVideoElement?t.set(e.videoWidth,e.videoHeight,0):typeof VideoFrame<"u"&&e instanceof VideoFrame?t.set(e.displayWidth,e.displayHeight,0):e!==null?t.set(e.width||0,e.height||0,e.depth||0):t.set(0,0,0),t}set needsUpdate(t){t===!0&&this.version++}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.images[this.uuid]!==void 0)return t.images[this.uuid];let i={uuid:this.uuid,url:""},s=this.data;if(s!==null){let r;if(Array.isArray(s)){r=[];for(let a=0,o=s.length;a<o;a++)s[a].isDataTexture?r.push(id(s[a].image)):r.push(id(s[a]))}else r=id(s);i.url=r}return e||(t.images[this.uuid]=i),i}};function id(n){return typeof HTMLImageElement<"u"&&n instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&n instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&n instanceof ImageBitmap?Eh.getDataURL(n):n.data?{data:Array.from(n.data),width:n.width,height:n.height,type:n.data.constructor.name}:(Bt("Texture: Unable to serialize Texture."),{})}var Py=0,sd=new z,Bn=class n extends os{constructor(t=n.DEFAULT_IMAGE,e=n.DEFAULT_MAPPING,i=ss,s=ss,r=kn,a=Yr,o=Wi,l=Jn,c=n.DEFAULT_ANISOTROPY,h=Os){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:Py++}),this.uuid=uo(),this.name="",this.source=new Za(t),this.mipmaps=[],this.mapping=e,this.channel=0,this.wrapS=i,this.wrapT=s,this.magFilter=r,this.minFilter=a,this.anisotropy=c,this.format=o,this.internalFormat=null,this.type=l,this.offset=new xt(0,0),this.repeat=new xt(1,1),this.center=new xt(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Jt,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(sd).x}get height(){return this.source.getSize(sd).y}get depth(){return this.source.getSize(sd).z}get image(){return this.source.data}set image(t){this.source.data=t}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(t){return this.name=t.name,this.source=t.source,this.mipmaps=t.mipmaps.slice(0),this.mapping=t.mapping,this.channel=t.channel,this.wrapS=t.wrapS,this.wrapT=t.wrapT,this.magFilter=t.magFilter,this.minFilter=t.minFilter,this.anisotropy=t.anisotropy,this.format=t.format,this.internalFormat=t.internalFormat,this.type=t.type,this.normalized=t.normalized,this.offset.copy(t.offset),this.repeat.copy(t.repeat),this.center.copy(t.center),this.rotation=t.rotation,this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrix.copy(t.matrix),this.generateMipmaps=t.generateMipmaps,this.mipmapsAutoUpdate=t.mipmapsAutoUpdate,this.premultiplyAlpha=t.premultiplyAlpha,this.flipY=t.flipY,this.unpackAlignment=t.unpackAlignment,this.colorSpace=t.colorSpace,this.renderTarget=t.renderTarget,this.isRenderTargetTexture=t.isRenderTargetTexture,this.isPMREMTexture=t.isPMREMTexture,this.isArrayTexture=t.isArrayTexture,this.userData=JSON.parse(JSON.stringify(t.userData)),this.needsUpdate=!0,this}setValues(t){for(let e in t){let i=t[e];if(i===void 0){Bt(`Texture.setValues(): parameter '${e}' has value of undefined.`);continue}let s=this[e];if(s===void 0){Bt(`Texture.setValues(): property '${e}' does not exist.`);continue}s&&i&&s.isVector2&&i.isVector2||s&&i&&s.isVector3&&i.isVector3||s&&i&&s.isMatrix3&&i.isMatrix3?s.copy(i):this[e]=i}}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.textures[this.uuid]!==void 0)return t.textures[this.uuid];let i={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(t).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(i.userData=this.userData),e||(t.textures[this.uuid]=i),i}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(t){if(this.mapping!==Zd)return t;if(t.applyMatrix3(this.matrix),t.x<0||t.x>1)switch(this.wrapS){case Xa:t.x=t.x-Math.floor(t.x);break;case ss:t.x=t.x<0?0:1;break;case wh:Math.abs(Math.floor(t.x)%2)===1?t.x=Math.ceil(t.x)-t.x:t.x=t.x-Math.floor(t.x);break}if(t.y<0||t.y>1)switch(this.wrapT){case Xa:t.y=t.y-Math.floor(t.y);break;case ss:t.y=t.y<0?0:1;break;case wh:Math.abs(Math.floor(t.y)%2)===1?t.y=Math.ceil(t.y)-t.y:t.y=t.y-Math.floor(t.y);break}return this.flipY&&(t.y=1-t.y),t}set needsUpdate(t){t===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(t){t===!0&&this.pmremVersion++}};Bn.DEFAULT_IMAGE=null;Bn.DEFAULT_MAPPING=Zd;Bn.DEFAULT_ANISOTROPY=1;var Le=class{static{this.prototype.isVector4=!0}constructor(t=0,e=0,i=0,s=1){this.x=t,this.y=e,this.z=i,this.w=s}get width(){return this.z}set width(t){this.z=t}get height(){return this.w}set height(t){this.w=t}set(t,e,i,s){return this.x=t,this.y=e,this.z=i,this.w=s,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this.w=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setW(t){return this.w=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;case 3:this.w=e;break;default:throw new Error("THREE.Vector4: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this.w=t.w!==void 0?t.w:1,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this.w+=t.w,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this.w+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this.w=t.w+e.w,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this.w+=t.w*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this.w-=t.w,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this.w-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this.w=t.w-e.w,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this.w*=t.w,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this.w*=t,this}applyMatrix4(t){let e=this.x,i=this.y,s=this.z,r=this.w,a=t.elements;return this.x=a[0]*e+a[4]*i+a[8]*s+a[12]*r,this.y=a[1]*e+a[5]*i+a[9]*s+a[13]*r,this.z=a[2]*e+a[6]*i+a[10]*s+a[14]*r,this.w=a[3]*e+a[7]*i+a[11]*s+a[15]*r,this}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this.w/=t.w,this}divideScalar(t){return this.multiplyScalar(1/t)}setAxisAngleFromQuaternion(t){let e=le(t.w,-1,1);this.w=2*Math.acos(e);let i=Math.sqrt(1-e*e);return i<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=t.x/i,this.y=t.y/i,this.z=t.z/i),this}setAxisAngleFromRotationMatrix(t){let e,i,s,r,l=t.elements,c=l[0],h=l[4],f=l[8],u=l[1],d=l[5],p=l[9],y=l[2],g=l[6],x=l[10];if(Math.abs(h-u)<.01&&Math.abs(f-y)<.01&&Math.abs(p-g)<.01){if(Math.abs(h+u)<.1&&Math.abs(f+y)<.1&&Math.abs(p+g)<.1&&Math.abs(c+d+x-3)<.1)return this.set(1,0,0,0),this;e=Math.PI;let T=(c+1)/2,v=(d+1)/2,w=(x+1)/2,_=(h+u)/4,m=(f+y)/4,M=(p+g)/4;return T>v&&T>w?T<.01?(i=0,s=.707106781,r=.707106781):(i=Math.sqrt(T),s=_/i,r=m/i):v>w?v<.01?(i=.707106781,s=0,r=.707106781):(s=Math.sqrt(v),i=_/s,r=M/s):w<.01?(i=.707106781,s=.707106781,r=0):(r=Math.sqrt(w),i=m/r,s=M/r),this.set(i,s,r,e),this}let b=Math.sqrt((g-p)*(g-p)+(f-y)*(f-y)+(u-h)*(u-h));return Math.abs(b)<.001&&(b=1),this.x=(g-p)/b,this.y=(f-y)/b,this.z=(u-h)/b,this.w=Math.acos((c+d+x-1)/2),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this.w=e[15],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this.w=Math.min(this.w,t.w),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this.w=Math.max(this.w,t.w),this}clamp(t,e){return this.x=le(this.x,t.x,e.x),this.y=le(this.y,t.y,e.y),this.z=le(this.z,t.z,e.z),this.w=le(this.w,t.w,e.w),this}clampScalar(t,e){return this.x=le(this.x,t,e),this.y=le(this.y,t,e),this.z=le(this.z,t,e),this.w=le(this.w,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(le(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z+this.w*t.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this.w+=(t.w-this.w)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this.z=t.z+(e.z-t.z)*i,this.w=t.w+(e.w-t.w)*i,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z&&t.w===this.w}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this.w=t[e+3],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t[e+3]=this.w,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this.w=t.getW(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},Ah=class extends os{constructor(t=1,e=1,i={}){super(),i=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:kn,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},i),this.isRenderTarget=!0,this.width=t,this.height=e,this.depth=i.depth,this.scissor=new Le(0,0,t,e),this.scissorTest=!1,this.viewport=new Le(0,0,t,e),this.textures=[];let s=i.count;for(let r=0;r<s;r++)this.textures[r]=new Bn({width:t,height:e,depth:i.depth}),this.textures[r].isRenderTargetTexture=!0,this.textures[r].renderTarget=this;this._setTextureOptions(i),this.depthBuffer=i.depthBuffer,this.stencilBuffer=i.stencilBuffer,this.resolveColorBuffer=i.resolveColorBuffer,this.resolveDepthBuffer=i.resolveDepthBuffer,this.resolveStencilBuffer=i.resolveStencilBuffer,this.storeMultisampledColorBuffer=i.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=i.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=i.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=i.depthTexture,this.samples=i.samples,this.multiview=i.multiview,this.useArrayDepthTexture=i.useArrayDepthTexture}_setTextureOptions(t={}){let e={minFilter:kn,generateMipmaps:!1,flipY:!1,internalFormat:null};t.mapping!==void 0&&(e.mapping=t.mapping),t.wrapS!==void 0&&(e.wrapS=t.wrapS),t.wrapT!==void 0&&(e.wrapT=t.wrapT),t.wrapR!==void 0&&(e.wrapR=t.wrapR),t.magFilter!==void 0&&(e.magFilter=t.magFilter),t.minFilter!==void 0&&(e.minFilter=t.minFilter),t.format!==void 0&&(e.format=t.format),t.type!==void 0&&(e.type=t.type),t.anisotropy!==void 0&&(e.anisotropy=t.anisotropy),t.colorSpace!==void 0&&(e.colorSpace=t.colorSpace),t.flipY!==void 0&&(e.flipY=t.flipY),t.generateMipmaps!==void 0&&(e.generateMipmaps=t.generateMipmaps),t.mipmapsAutoUpdate!==void 0&&(e.mipmapsAutoUpdate=t.mipmapsAutoUpdate),t.internalFormat!==void 0&&(e.internalFormat=t.internalFormat);for(let i=0;i<this.textures.length;i++)this.textures[i].setValues(e)}get texture(){return this.textures[0]}set texture(t){this.textures[0]=t}set depthTexture(t){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),t!==null&&t.renderTarget===null&&(t.renderTarget=this),this._depthTexture=t}get depthTexture(){return this._depthTexture}setSize(t,e,i=1){if(this.width!==t||this.height!==e||this.depth!==i){this.width=t,this.height=e,this.depth=i;for(let r=0,a=this.textures.length;r<a;r++){let o=this.textures[r],l=o.images?o.images[0]:o.image;l.width=t,l.height=e,l.depth=i,o.isData3DTexture!==!0&&(o.isArrayTexture=l.depth>1)}let s=this._depthTexture;this.textures.length===0&&s!==null&&s.renderTarget===this&&(s.image.width=t,s.image.height=e,s.image.depth=i),this.dispose()}this.viewport.set(0,0,t,e),this.scissor.set(0,0,t,e)}clone(){return new this.constructor().copy(this)}copy(t){this.width=t.width,this.height=t.height,this.depth=t.depth,this.scissor.copy(t.scissor),this.scissorTest=t.scissorTest,this.viewport.copy(t.viewport),this.textures.length=0;for(let e=0,i=t.textures.length;e<i;e++){this.textures[e]=t.textures[e].clone(),this.textures[e].isRenderTargetTexture=!0,this.textures[e].renderTarget=this;let s=Object.assign({},t.textures[e].image);this.textures[e].source=new Za(s)}if(this.depthBuffer=t.depthBuffer,this.stencilBuffer=t.stencilBuffer,this.resolveColorBuffer=t.resolveColorBuffer,this.resolveDepthBuffer=t.resolveDepthBuffer,this.resolveStencilBuffer=t.resolveStencilBuffer,this.storeMultisampledColorBuffer=t.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=t.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=t.storeMultisampledStencilBuffer,t.depthTexture!==null)if(t.depthTexture.renderTarget===t){let e=t.depthTexture.clone();e.renderTarget=null,this.depthTexture=e}else this.depthTexture=t.depthTexture;else this.depthTexture=null;return this.samples=t.samples,this.multiview=t.multiview,this.useArrayDepthTexture=t.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}},ai=class extends Ah{constructor(t=1,e=1,i={}){super(t,e,i),this.isWebGLRenderTarget=!0}},dl=class extends Bn{constructor(t=null,e=1,i=1,s=1){super(null),this.isDataArrayTexture=!0,this.image={data:t,width:e,height:i,depth:s},this.magFilter=qe,this.minFilter=qe,this.wrapR=ss,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}addLayerUpdate(t){this.layerUpdates.add(t)}clearLayerUpdates(){this.layerUpdates.clear()}};var Rh=class extends Bn{constructor(t=null,e=1,i=1,s=1){super(null),this.isData3DTexture=!0,this.image={data:t,width:e,height:i,depth:s},this.magFilter=qe,this.minFilter=qe,this.wrapR=ss,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}};var fe=class n{static{this.prototype.isMatrix4=!0}constructor(t,e,i,s,r,a,o,l,c,h,f,u,d,p,y,g){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],t!==void 0&&this.set(t,e,i,s,r,a,o,l,c,h,f,u,d,p,y,g)}set(t,e,i,s,r,a,o,l,c,h,f,u,d,p,y,g){let x=this.elements;return x[0]=t,x[4]=e,x[8]=i,x[12]=s,x[1]=r,x[5]=a,x[9]=o,x[13]=l,x[2]=c,x[6]=h,x[10]=f,x[14]=u,x[3]=d,x[7]=p,x[11]=y,x[15]=g,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new n().fromArray(this.elements)}copy(t){let e=this.elements,i=t.elements;return e[0]=i[0],e[1]=i[1],e[2]=i[2],e[3]=i[3],e[4]=i[4],e[5]=i[5],e[6]=i[6],e[7]=i[7],e[8]=i[8],e[9]=i[9],e[10]=i[10],e[11]=i[11],e[12]=i[12],e[13]=i[13],e[14]=i[14],e[15]=i[15],this}copyPosition(t){let e=this.elements,i=t.elements;return e[12]=i[12],e[13]=i[13],e[14]=i[14],this}setFromMatrix3(t){let e=t.elements;return this.set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1),this}extractBasis(t,e,i){return this.determinantAffine()===0?(t.set(1,0,0),e.set(0,1,0),i.set(0,0,1),this):(t.setFromMatrixColumn(this,0),e.setFromMatrixColumn(this,1),i.setFromMatrixColumn(this,2),this)}makeBasis(t,e,i){return this.set(t.x,e.x,i.x,0,t.y,e.y,i.y,0,t.z,e.z,i.z,0,0,0,0,1),this}extractRotation(t){if(t.determinantAffine()===0)return this.identity();let e=this.elements,i=t.elements,s=1/Ia.setFromMatrixColumn(t,0).length(),r=1/Ia.setFromMatrixColumn(t,1).length(),a=1/Ia.setFromMatrixColumn(t,2).length();return e[0]=i[0]*s,e[1]=i[1]*s,e[2]=i[2]*s,e[3]=0,e[4]=i[4]*r,e[5]=i[5]*r,e[6]=i[6]*r,e[7]=0,e[8]=i[8]*a,e[9]=i[9]*a,e[10]=i[10]*a,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromEuler(t){let e=this.elements,i=t.x,s=t.y,r=t.z,a=Math.cos(i),o=Math.sin(i),l=Math.cos(s),c=Math.sin(s),h=Math.cos(r),f=Math.sin(r);if(t.order==="XYZ"){let u=a*h,d=a*f,p=o*h,y=o*f;e[0]=l*h,e[4]=-l*f,e[8]=c,e[1]=d+p*c,e[5]=u-y*c,e[9]=-o*l,e[2]=y-u*c,e[6]=p+d*c,e[10]=a*l}else if(t.order==="YXZ"){let u=l*h,d=l*f,p=c*h,y=c*f;e[0]=u+y*o,e[4]=p*o-d,e[8]=a*c,e[1]=a*f,e[5]=a*h,e[9]=-o,e[2]=d*o-p,e[6]=y+u*o,e[10]=a*l}else if(t.order==="ZXY"){let u=l*h,d=l*f,p=c*h,y=c*f;e[0]=u-y*o,e[4]=-a*f,e[8]=p+d*o,e[1]=d+p*o,e[5]=a*h,e[9]=y-u*o,e[2]=-a*c,e[6]=o,e[10]=a*l}else if(t.order==="ZYX"){let u=a*h,d=a*f,p=o*h,y=o*f;e[0]=l*h,e[4]=p*c-d,e[8]=u*c+y,e[1]=l*f,e[5]=y*c+u,e[9]=d*c-p,e[2]=-c,e[6]=o*l,e[10]=a*l}else if(t.order==="YZX"){let u=a*l,d=a*c,p=o*l,y=o*c;e[0]=l*h,e[4]=y-u*f,e[8]=p*f+d,e[1]=f,e[5]=a*h,e[9]=-o*h,e[2]=-c*h,e[6]=d*f+p,e[10]=u-y*f}else if(t.order==="XZY"){let u=a*l,d=a*c,p=o*l,y=o*c;e[0]=l*h,e[4]=-f,e[8]=c*h,e[1]=u*f+y,e[5]=a*h,e[9]=d*f-p,e[2]=p*f-d,e[6]=o*h,e[10]=y*f+u}return e[3]=0,e[7]=0,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromQuaternion(t){return this.compose(Ly,t,Dy)}lookAt(t,e,i){let s=this.elements;return ii.subVectors(t,e),ii.lengthSq()===0&&(ii.z=1),ii.normalize(),nr.crossVectors(i,ii),nr.lengthSq()===0&&(Math.abs(i.z)===1?ii.x+=1e-4:ii.z+=1e-4,ii.normalize(),nr.crossVectors(i,ii)),nr.normalize(),zc.crossVectors(ii,nr),s[0]=nr.x,s[4]=zc.x,s[8]=ii.x,s[1]=nr.y,s[5]=zc.y,s[9]=ii.y,s[2]=nr.z,s[6]=zc.z,s[10]=ii.z,this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let i=t.elements,s=e.elements,r=this.elements,a=i[0],o=i[4],l=i[8],c=i[12],h=i[1],f=i[5],u=i[9],d=i[13],p=i[2],y=i[6],g=i[10],x=i[14],b=i[3],T=i[7],v=i[11],w=i[15],_=s[0],m=s[4],M=s[8],I=s[12],R=s[1],D=s[5],O=s[9],L=s[13],B=s[2],W=s[6],$=s[10],N=s[14],H=s[3],X=s[7],K=s[11],ot=s[15];return r[0]=a*_+o*R+l*B+c*H,r[4]=a*m+o*D+l*W+c*X,r[8]=a*M+o*O+l*$+c*K,r[12]=a*I+o*L+l*N+c*ot,r[1]=h*_+f*R+u*B+d*H,r[5]=h*m+f*D+u*W+d*X,r[9]=h*M+f*O+u*$+d*K,r[13]=h*I+f*L+u*N+d*ot,r[2]=p*_+y*R+g*B+x*H,r[6]=p*m+y*D+g*W+x*X,r[10]=p*M+y*O+g*$+x*K,r[14]=p*I+y*L+g*N+x*ot,r[3]=b*_+T*R+v*B+w*H,r[7]=b*m+T*D+v*W+w*X,r[11]=b*M+T*O+v*$+w*K,r[15]=b*I+T*L+v*N+w*ot,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[4]*=t,e[8]*=t,e[12]*=t,e[1]*=t,e[5]*=t,e[9]*=t,e[13]*=t,e[2]*=t,e[6]*=t,e[10]*=t,e[14]*=t,e[3]*=t,e[7]*=t,e[11]*=t,e[15]*=t,this}determinant(){let t=this.elements,e=t[0],i=t[4],s=t[8],r=t[12],a=t[1],o=t[5],l=t[9],c=t[13],h=t[2],f=t[6],u=t[10],d=t[14],p=t[3],y=t[7],g=t[11],x=t[15],b=l*d-c*u,T=o*d-c*f,v=o*u-l*f,w=a*d-c*h,_=a*u-l*h,m=a*f-o*h;return e*(y*b-g*T+x*v)-i*(p*b-g*w+x*_)+s*(p*T-y*w+x*m)-r*(p*v-y*_+g*m)}determinantAffine(){let t=this.elements,e=t[0],i=t[4],s=t[8],r=t[1],a=t[5],o=t[9],l=t[2],c=t[6],h=t[10];return e*(a*h-o*c)-i*(r*h-o*l)+s*(r*c-a*l)}transpose(){let t=this.elements,e;return e=t[1],t[1]=t[4],t[4]=e,e=t[2],t[2]=t[8],t[8]=e,e=t[6],t[6]=t[9],t[9]=e,e=t[3],t[3]=t[12],t[12]=e,e=t[7],t[7]=t[13],t[13]=e,e=t[11],t[11]=t[14],t[14]=e,this}setPosition(t,e,i){let s=this.elements;return t.isVector3?(s[12]=t.x,s[13]=t.y,s[14]=t.z):(s[12]=t,s[13]=e,s[14]=i),this}invert(){let t=this.elements,e=t[0],i=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],f=t[9],u=t[10],d=t[11],p=t[12],y=t[13],g=t[14],x=t[15],b=e*o-i*a,T=e*l-s*a,v=e*c-r*a,w=i*l-s*o,_=i*c-r*o,m=s*c-r*l,M=h*y-f*p,I=h*g-u*p,R=h*x-d*p,D=f*g-u*y,O=f*x-d*y,L=u*x-d*g,B=b*L-T*O+v*D+w*R-_*I+m*M;if(B===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let W=1/B;return t[0]=(o*L-l*O+c*D)*W,t[1]=(s*O-i*L-r*D)*W,t[2]=(y*m-g*_+x*w)*W,t[3]=(u*_-f*m-d*w)*W,t[4]=(l*R-a*L-c*I)*W,t[5]=(e*L-s*R+r*I)*W,t[6]=(g*v-p*m-x*T)*W,t[7]=(h*m-u*v+d*T)*W,t[8]=(a*O-o*R+c*M)*W,t[9]=(i*R-e*O-r*M)*W,t[10]=(p*_-y*v+x*b)*W,t[11]=(f*v-h*_-d*b)*W,t[12]=(o*I-a*D-l*M)*W,t[13]=(e*D-i*I+s*M)*W,t[14]=(y*T-p*w-g*b)*W,t[15]=(h*w-f*T+u*b)*W,this}scale(t){let e=this.elements,i=t.x,s=t.y,r=t.z;return e[0]*=i,e[4]*=s,e[8]*=r,e[1]*=i,e[5]*=s,e[9]*=r,e[2]*=i,e[6]*=s,e[10]*=r,e[3]*=i,e[7]*=s,e[11]*=r,this}getMaxScaleOnAxis(){let t=this.elements,e=t[0]*t[0]+t[1]*t[1]+t[2]*t[2],i=t[4]*t[4]+t[5]*t[5]+t[6]*t[6],s=t[8]*t[8]+t[9]*t[9]+t[10]*t[10];return Math.sqrt(Math.max(e,i,s))}makeTranslation(t,e,i){return t.isVector3?this.set(1,0,0,t.x,0,1,0,t.y,0,0,1,t.z,0,0,0,1):this.set(1,0,0,t,0,1,0,e,0,0,1,i,0,0,0,1),this}makeRotationX(t){let e=Math.cos(t),i=Math.sin(t);return this.set(1,0,0,0,0,e,-i,0,0,i,e,0,0,0,0,1),this}makeRotationY(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,0,i,0,0,1,0,0,-i,0,e,0,0,0,0,1),this}makeRotationZ(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,-i,0,0,i,e,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(t,e){let i=Math.cos(e),s=Math.sin(e),r=1-i,a=t.x,o=t.y,l=t.z,c=r*a,h=r*o;return this.set(c*a+i,c*o-s*l,c*l+s*o,0,c*o+s*l,h*o+i,h*l-s*a,0,c*l-s*o,h*l+s*a,r*l*l+i,0,0,0,0,1),this}makeScale(t,e,i){return this.set(t,0,0,0,0,e,0,0,0,0,i,0,0,0,0,1),this}makeShear(t,e,i,s,r,a){return this.set(1,i,r,0,t,1,a,0,e,s,1,0,0,0,0,1),this}compose(t,e,i){let s=this.elements,r=e._x,a=e._y,o=e._z,l=e._w,c=r+r,h=a+a,f=o+o,u=r*c,d=r*h,p=r*f,y=a*h,g=a*f,x=o*f,b=l*c,T=l*h,v=l*f,w=i.x,_=i.y,m=i.z;return s[0]=(1-(y+x))*w,s[1]=(d+v)*w,s[2]=(p-T)*w,s[3]=0,s[4]=(d-v)*_,s[5]=(1-(u+x))*_,s[6]=(g+b)*_,s[7]=0,s[8]=(p+T)*m,s[9]=(g-b)*m,s[10]=(1-(u+y))*m,s[11]=0,s[12]=t.x,s[13]=t.y,s[14]=t.z,s[15]=1,this}decompose(t,e,i){let s=this.elements;t.x=s[12],t.y=s[13],t.z=s[14];let r=this.determinantAffine();if(r===0)return i.set(1,1,1),e.identity(),this;let a=Ia.set(s[0],s[1],s[2]).length(),o=Ia.set(s[4],s[5],s[6]).length(),l=Ia.set(s[8],s[9],s[10]).length();r<0&&(a=-a),Oi.copy(this);let c=1/a,h=1/o,f=1/l;return Oi.elements[0]*=c,Oi.elements[1]*=c,Oi.elements[2]*=c,Oi.elements[4]*=h,Oi.elements[5]*=h,Oi.elements[6]*=h,Oi.elements[8]*=f,Oi.elements[9]*=f,Oi.elements[10]*=f,e.setFromRotationMatrix(Oi),i.x=a,i.y=o,i.z=l,this}makePerspective(t,e,i,s,r,a,o=wi,l=!1){let c=this.elements,h=2*r/(e-t),f=2*r/(i-s),u=(e+t)/(e-t),d=(i+s)/(i-s),p,y;if(l)p=r/(a-r),y=a*r/(a-r);else if(o===wi)p=-(a+r)/(a-r),y=-2*a*r/(a-r);else if(o===qa)p=-a/(a-r),y=-a*r/(a-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=u,c[12]=0,c[1]=0,c[5]=f,c[9]=d,c[13]=0,c[2]=0,c[6]=0,c[10]=p,c[14]=y,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(t,e,i,s,r,a,o=wi,l=!1){let c=this.elements,h=2/(e-t),f=2/(i-s),u=-(e+t)/(e-t),d=-(i+s)/(i-s),p,y;if(l)p=1/(a-r),y=a/(a-r);else if(o===wi)p=-2/(a-r),y=-(a+r)/(a-r);else if(o===qa)p=-1/(a-r),y=-r/(a-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=0,c[12]=u,c[1]=0,c[5]=f,c[9]=0,c[13]=d,c[2]=0,c[6]=0,c[10]=p,c[14]=y,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(t){let e=this.elements,i=t.elements;for(let s=0;s<16;s++)if(e[s]!==i[s])return!1;return!0}fromArray(t,e=0){for(let i=0;i<16;i++)this.elements[i]=t[i+e];return this}toArray(t=[],e=0){let i=this.elements;return t[e]=i[0],t[e+1]=i[1],t[e+2]=i[2],t[e+3]=i[3],t[e+4]=i[4],t[e+5]=i[5],t[e+6]=i[6],t[e+7]=i[7],t[e+8]=i[8],t[e+9]=i[9],t[e+10]=i[10],t[e+11]=i[11],t[e+12]=i[12],t[e+13]=i[13],t[e+14]=i[14],t[e+15]=i[15],t}},Ia=new z,Oi=new fe,Ly=new z(0,0,0),Dy=new z(1,1,1),nr=new z,zc=new z,ii=new z,g0=new fe,x0=new qn,Yn=class n{constructor(t=0,e=0,i=0,s=n.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=e,this._z=i,this._order=s}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get order(){return this._order}set order(t){this._order=t,this._onChangeCallback()}set(t,e,i,s=this._order){return this._x=t,this._y=e,this._z=i,this._order=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(t){return this._x=t._x,this._y=t._y,this._z=t._z,this._order=t._order,this._onChangeCallback(),this}setFromRotationMatrix(t,e=this._order,i=!0){let s=t.elements,r=s[0],a=s[4],o=s[8],l=s[1],c=s[5],h=s[9],f=s[2],u=s[6],d=s[10];switch(e){case"XYZ":this._y=Math.asin(le(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-h,d),this._z=Math.atan2(-a,r)):(this._x=Math.atan2(u,c),this._z=0);break;case"YXZ":this._x=Math.asin(-le(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(o,d),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-f,r),this._z=0);break;case"ZXY":this._x=Math.asin(le(u,-1,1)),Math.abs(u)<.9999999?(this._y=Math.atan2(-f,d),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-le(f,-1,1)),Math.abs(f)<.9999999?(this._x=Math.atan2(u,d),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-a,c));break;case"YZX":this._z=Math.asin(le(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-f,r)):(this._x=0,this._y=Math.atan2(o,d));break;case"XZY":this._z=Math.asin(-le(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(u,c),this._y=Math.atan2(o,r)):(this._x=Math.atan2(-h,d),this._y=0);break;default:Bt("Euler: .setFromRotationMatrix() encountered an unknown order: "+e)}return this._order=e,i===!0&&this._onChangeCallback(),this}setFromQuaternion(t,e,i){return g0.makeRotationFromQuaternion(t),this.setFromRotationMatrix(g0,e,i)}setFromVector3(t,e=this._order){return this.set(t.x,t.y,t.z,e)}reorder(t){return x0.setFromEuler(this),this.setFromQuaternion(x0,t)}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._order===this._order}fromArray(t){return this._x=t[0],this._y=t[1],this._z=t[2],t[3]!==void 0&&(this._order=t[3]),this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._order,t}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Yn.DEFAULT_ORDER="XYZ";var Ja=class{constructor(){this.mask=1}set(t){this.mask=(1<<t|0)>>>0}enable(t){this.mask|=1<<t|0}enableAll(){this.mask=-1}toggle(t){this.mask^=1<<t|0}disable(t){this.mask&=~(1<<t|0)}disableAll(){this.mask=0}test(t){return(this.mask&t.mask)!==0}isEnabled(t){return(this.mask&(1<<t|0))!==0}},Ny=0,y0=new z,Pa=new qn,Ss=new fe,kc=new z,Qo=new z,Uy=new z,Fy=new qn,v0=new z(1,0,0),_0=new z(0,1,0),b0=new z(0,0,1),M0={type:"added"},Oy={type:"removed"},La={type:"childadded",child:null},rd={type:"childremoved",child:null},ad=!0,od=!0,Hn=class n extends os{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:Ny++}),this.uuid=uo(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=n.DEFAULT_UP.clone();let t=new z,e=new Yn,i=new qn,s=new z(1,1,1);function r(){i.setFromEuler(e,!1)}function a(){e.setFromQuaternion(i,void 0,!1)}e._onChange(r),i._onChange(a),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:e},quaternion:{configurable:!0,enumerable:!0,value:i},scale:{configurable:!0,enumerable:!0,value:s},modelViewMatrix:{value:new fe},normalMatrix:{value:new Jt}}),this.matrix=new fe,this.matrixWorld=new fe,this.matrixAutoUpdate=ad,this.matrixWorldAutoUpdate=od,this.matrixWorldNeedsUpdate=!1,this.layers=new Ja,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(t){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(t),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(t){return this.quaternion.premultiply(t),this}setRotationFromAxisAngle(t,e){this.quaternion.setFromAxisAngle(t,e)}setRotationFromEuler(t){this.quaternion.setFromEuler(t,!0)}setRotationFromMatrix(t){this.quaternion.setFromRotationMatrix(t)}setRotationFromQuaternion(t){this.quaternion.copy(t)}rotateOnAxis(t,e){return Pa.setFromAxisAngle(t,e),this.quaternion.multiply(Pa),this}rotateOnWorldAxis(t,e){return Pa.setFromAxisAngle(t,e),this.quaternion.premultiply(Pa),this}rotateX(t){return this.rotateOnAxis(v0,t)}rotateY(t){return this.rotateOnAxis(_0,t)}rotateZ(t){return this.rotateOnAxis(b0,t)}translateOnAxis(t,e){return y0.copy(t).applyQuaternion(this.quaternion),this.position.add(y0.multiplyScalar(e)),this}translateX(t){return this.translateOnAxis(v0,t)}translateY(t){return this.translateOnAxis(_0,t)}translateZ(t){return this.translateOnAxis(b0,t)}localToWorld(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(this.matrixWorld)}worldToLocal(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(Ss.copy(this.matrixWorld).invert())}lookAt(t,e,i){t.isVector3?kc.copy(t):kc.set(t,e,i);let s=this.parent;this.updateWorldMatrix(!0,!1),Qo.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?Ss.lookAt(Qo,kc,this.up):Ss.lookAt(kc,Qo,this.up),this.quaternion.setFromRotationMatrix(Ss),s&&(Ss.extractRotation(s.matrixWorld),Pa.setFromRotationMatrix(Ss),this.quaternion.premultiply(Pa.invert()))}add(t){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return t===this?(Ht("Object3D.add: object can't be added as a child of itself.",t),this):(t&&t.isObject3D?(t.removeFromParent(),t.parent=this,this.children.push(t),t.dispatchEvent(M0),La.child=t,this.dispatchEvent(La),La.child=null):Ht("Object3D.add: object not an instance of THREE.Object3D.",t),this)}remove(t){if(arguments.length>1){for(let i=0;i<arguments.length;i++)this.remove(arguments[i]);return this}let e=this.children.indexOf(t);return e!==-1&&(t.parent=null,this.children.splice(e,1),t.dispatchEvent(Oy),rd.child=t,this.dispatchEvent(rd),rd.child=null),this}removeFromParent(){let t=this.parent;return t!==null&&t.remove(this),this}clear(){return this.remove(...this.children)}attach(t){return this.updateWorldMatrix(!0,!1),Ss.copy(this.matrixWorld).invert(),t.parent!==null&&(t.parent.updateWorldMatrix(!0,!1),Ss.multiply(t.parent.matrixWorld)),t.applyMatrix4(Ss),t.removeFromParent(),t.parent=this,this.children.push(t),t.updateWorldMatrix(!1,!0),t.dispatchEvent(M0),La.child=t,this.dispatchEvent(La),La.child=null,this}getObjectById(t){return this.getObjectByProperty("id",t)}getObjectByName(t){return this.getObjectByProperty("name",t)}getObjectByProperty(t,e){if(this[t]===e)return this;for(let i=0,s=this.children.length;i<s;i++){let a=this.children[i].getObjectByProperty(t,e);if(a!==void 0)return a}}getObjectsByProperty(t,e,i=[]){this[t]===e&&i.push(this);let s=this.children;for(let r=0,a=s.length;r<a;r++)s[r].getObjectsByProperty(t,e,i);return i}getWorldPosition(t){return this.updateWorldMatrix(!0,!1),t.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Qo,t,Uy),t}getWorldScale(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Qo,Fy,t),t}getWorldDirection(t){this.updateWorldMatrix(!0,!1);let e=this.matrixWorld.elements;return t.set(e[8],e[9],e[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(t){t(this);let e=this.children;for(let i=0,s=e.length;i<s;i++)e[i].traverse(t)}traverseVisible(t){if(this.visible===!1)return;t(this);let e=this.children;for(let i=0,s=e.length;i<s;i++)e[i].traverseVisible(t)}traverseAncestors(t){let e=this.parent;e!==null&&(t(e),e.traverseAncestors(t))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let t=this.pivot;if(t!==null){let e=t.x,i=t.y,s=t.z,r=this.matrix.elements;r[12]+=e-r[0]*e-r[4]*i-r[8]*s,r[13]+=i-r[1]*e-r[5]*i-r[9]*s,r[14]+=s-r[2]*e-r[6]*i-r[10]*s}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(t){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||t)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,t=!0);let e=this.children;for(let i=0,s=e.length;i<s;i++)e[i].updateMatrixWorld(t)}updateWorldMatrix(t,e,i=!1){let s=this.parent;if(t===!0&&s!==null&&s.updateWorldMatrix(!0,!1)===!0&&(i=!0),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||i)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,i=!0),e===!0){let r=this.children;for(let a=0,o=r.length;a<o;a++)r[a].updateWorldMatrix(!1,!0,i)}return i}toJSON(t){let e=t===void 0||typeof t=="string",i={};e&&(t={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},i.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let s={};s.uuid=this.uuid,s.type=this.type,s.name=this.name,s.castShadow=this.castShadow,s.receiveShadow=this.receiveShadow,s.visible=this.visible,s.frustumCulled=this.frustumCulled,s.renderOrder=this.renderOrder,s.static=this.static,s.matrixAutoUpdate=this.matrixAutoUpdate,s.matrixWorldAutoUpdate=this.matrixWorldAutoUpdate,Object.keys(this.userData).length>0&&(s.userData=this.userData),s.layers=this.layers.mask,s.matrix=this.matrix.toArray(),s.up=this.up.toArray(),this.pivot!==null&&(s.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(s.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(s.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isMesh&&(s.count=this.count),this.isInstancedMesh&&(s.type="InstancedMesh",s.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(s.instanceColor=this.instanceColor.toJSON()),this.morphTexture!==null&&(s.morphTexture=this.morphTexture.toJSON(t))),this.isBatchedMesh&&(s.type="BatchedMesh",s.perObjectFrustumCulled=this.perObjectFrustumCulled,s.sortObjects=this.sortObjects,s.drawRanges=this._drawRanges,s.reservedRanges=this._reservedRanges,s.geometryInfo=this._geometryInfo.map(o=>({...o,boundingBox:o.boundingBox?o.boundingBox.toJSON():void 0,boundingSphere:o.boundingSphere?o.boundingSphere.toJSON():void 0})),s.instanceInfo=this._instanceInfo.map(o=>({...o})),s.availableInstanceIds=this._availableInstanceIds.slice(),s.availableGeometryIds=this._availableGeometryIds.slice(),s.nextIndexStart=this._nextIndexStart,s.nextVertexStart=this._nextVertexStart,s.geometryCount=this._geometryCount,s.maxInstanceCount=this._maxInstanceCount,s.maxVertexCount=this._maxVertexCount,s.maxIndexCount=this._maxIndexCount,s.geometryInitialized=this._geometryInitialized,s.matricesTexture=this._matricesTexture.toJSON(t),s.indirectTexture=this._indirectTexture.toJSON(t),this._colorsTexture!==null&&(s.colorsTexture=this._colorsTexture.toJSON(t)),this.boundingSphere!==null&&(s.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(s.boundingBox=this.boundingBox.toJSON()));function r(o,l){return o[l.uuid]===void 0&&(o[l.uuid]=l.toJSON(t)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?s.background=this.background.toJSON():this.background.isTexture&&(s.background=this.background.toJSON(t).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(s.environment=this.environment.toJSON(t).uuid);else if(this.isMesh||this.isLine||this.isPoints){s.geometry=r(t.geometries,this.geometry);let o=this.geometry.parameters;if(o!==void 0&&o.shapes!==void 0){let l=o.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let f=l[c];r(t.shapes,f)}else r(t.shapes,l)}}if(this.isSkinnedMesh&&(s.bindMode=this.bindMode,s.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(t.skeletons,this.skeleton),s.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let o=[];for(let l=0,c=this.material.length;l<c;l++)o.push(r(t.materials,this.material[l]));s.material=o}else s.material=r(t.materials,this.material);if(this.children.length>0){s.children=[];for(let o=0;o<this.children.length;o++)s.children.push(this.children[o].toJSON(t).object)}if(this.animations.length>0){s.animations=[];for(let o=0;o<this.animations.length;o++){let l=this.animations[o];s.animations.push(r(t.animations,l))}}if(e){let o=a(t.geometries),l=a(t.materials),c=a(t.textures),h=a(t.images),f=a(t.shapes),u=a(t.skeletons),d=a(t.animations),p=a(t.nodes);o.length>0&&(i.geometries=o),l.length>0&&(i.materials=l),c.length>0&&(i.textures=c),h.length>0&&(i.images=h),f.length>0&&(i.shapes=f),u.length>0&&(i.skeletons=u),d.length>0&&(i.animations=d),p.length>0&&(i.nodes=p)}return i.object=s,i;function a(o){let l=[];for(let c in o){let h=o[c];delete h.metadata,l.push(h)}return l}}clone(t){return new this.constructor().copy(this,t)}copy(t,e=!0){if(this.name=t.name,this.up.copy(t.up),this.position.copy(t.position),this.rotation.order=t.rotation.order,this.quaternion.copy(t.quaternion),this.scale.copy(t.scale),this.pivot=t.pivot!==null?t.pivot.clone():null,this.matrix.copy(t.matrix),this.matrixWorld.copy(t.matrixWorld),this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrixWorldAutoUpdate=t.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=t.matrixWorldNeedsUpdate,this.layers.mask=t.layers.mask,this.visible=t.visible,this.castShadow=t.castShadow,this.receiveShadow=t.receiveShadow,this.frustumCulled=t.frustumCulled,this.renderOrder=t.renderOrder,this.static=t.static,this.animations=t.animations.slice(),this.userData=JSON.parse(JSON.stringify(t.userData)),e===!0)for(let i=0;i<t.children.length;i++){let s=t.children[i];this.add(s.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}static get DEFAULT_MATRIX_AUTO_UPDATE(){return rs('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),ad}static set DEFAULT_MATRIX_AUTO_UPDATE(t){rs('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),ad=t}static get DEFAULT_MATRIX_WORLD_AUTO_UPDATE(){return rs('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),od}static set DEFAULT_MATRIX_WORLD_AUTO_UPDATE(t){rs('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),od=t}};Hn.DEFAULT_UP=new z(0,1,0);var Hi=class extends Hn{constructor(){super(),this.isGroup=!0,this.type="Group"}},zy={type:"move"},Ka=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new Hi,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new Hi,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new z,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new z),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new Hi,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new z,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new z,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(t){return this._targetRay!==null&&this._targetRay.dispatchEvent(t),this._grip!==null&&this._grip.dispatchEvent(t),this._hand!==null&&this._hand.dispatchEvent(t),this}connect(t){if(t&&t.hand){let e=this._hand;if(e)for(let i of t.hand.values())this._getHandJoint(e,i)}return this.dispatchEvent({type:"connected",data:t}),this}disconnect(t){return this.dispatchEvent({type:"disconnected",data:t}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(t,e,i){let s=null,r=null,a=null,o=this._targetRay,l=this._grip,c=this._hand;if(t&&e.session.visibilityState!=="visible-blurred"){if(c&&t.hand){a=!0;for(let y of t.hand.values()){let g=e.getJointPose(y,i),x=this._getHandJoint(c,y);g!==null&&(x.matrix.fromArray(g.transform.matrix),x.matrix.decompose(x.position,x.quaternion,x.scale),x.matrixWorldNeedsUpdate=!0,x.jointRadius=g.radius),x.visible=g!==null}let h=c.joints["index-finger-tip"],f=c.joints["thumb-tip"],u=h.position.distanceTo(f.position),d=.02,p=.005;c.inputState.pinching&&u>d+p?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:t.handedness,target:this})):!c.inputState.pinching&&u<=d-p&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:t.handedness,target:this}))}else l!==null&&t.gripSpace&&(r=e.getPose(t.gripSpace,i),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.quaternion,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:t,target:this})));o!==null&&(s=e.getPose(t.targetRaySpace,i),s===null&&r!==null&&(s=r),s!==null&&(o.matrix.fromArray(s.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.matrixWorldNeedsUpdate=!0,s.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(s.linearVelocity)):o.hasLinearVelocity=!1,s.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(s.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(zy)))}return o!==null&&(o.visible=s!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(t,e){if(t.joints[e.jointName]===void 0){let i=new Hi;i.matrixAutoUpdate=!1,i.visible=!1,t.joints[e.jointName]=i,t.add(i)}return t.joints[e.jointName]}},Ng={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},zi={h:0,s:0,l:0},Ur={h:0,s:0,l:0};function ld(n,t,e){return e<0&&(e+=1),e>1&&(e-=1),e<1/6?n+(t-n)*6*e:e<1/2?t:e<2/3?n+(t-n)*6*(2/3-e):n}var Ft=class{constructor(t,e,i){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(t,e,i)}set(t,e,i){if(e===void 0&&i===void 0){let s=t;s&&s.isColor?this.copy(s):typeof s=="number"?this.setHex(s):typeof s=="string"&&this.setStyle(s)}else this.setRGB(t,e,i);return this}setScalar(t){return this.r=t,this.g=t,this.b=t,this}setHex(t,e=Mn){return t=Math.floor(t),this.r=(t>>16&255)/255,this.g=(t>>8&255)/255,this.b=(t&255)/255,me.colorSpaceToWorking(this,e),this}setRGB(t,e,i,s=me.workingColorSpace){return this.r=t,this.g=e,this.b=i,me.colorSpaceToWorking(this,s),this}setHSL(t,e,i,s=me.workingColorSpace){if(t=Ey(t,1),e=le(e,0,1),i=le(i,0,1),e===0)this.r=this.g=this.b=i;else{let r=i<=.5?i*(1+e):i+e-i*e,a=2*i-r;this.r=ld(a,r,t+1/3),this.g=ld(a,r,t),this.b=ld(a,r,t-1/3)}return me.colorSpaceToWorking(this,s),this}setStyle(t,e=Mn){function i(r){r!==void 0&&parseFloat(r)<1&&Bt("Color: Alpha component of "+t+" will be ignored.")}let s;if(s=/^(\w+)\(([^\)]*)\)/.exec(t)){let r,a=s[1],o=s[2];switch(a){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return i(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,e);if(r=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return i(r[4]),this.setRGB(Math.min(100,parseFloat(r[1]))/100,Math.min(100,parseFloat(r[2]))/100,Math.min(100,parseFloat(r[3]))/100,e);break;case"hsl":case"hsla":if(r=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return i(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,e);break;default:Bt("Color: Unknown color model "+t)}}else if(s=/^\#([A-Fa-f\d]+)$/.exec(t)){let r=s[1],a=r.length;if(a===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,e);if(a===6)return this.setHex(parseInt(r,16),e);Bt("Color: Invalid hex color "+t)}else if(t&&t.length>0)return this.setColorName(t,e);return this}setColorName(t,e=Mn){let i=Ng[t.toLowerCase()];return i!==void 0?this.setHex(i,e):Bt("Color: Unknown color "+t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(t){return this.r=t.r,this.g=t.g,this.b=t.b,this}copySRGBToLinear(t){return this.r=Cs(t.r),this.g=Cs(t.g),this.b=Cs(t.b),this}copyLinearToSRGB(t){return this.r=Va(t.r),this.g=Va(t.g),this.b=Va(t.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(t=Mn){return me.workingToColorSpace(Ln.copy(this),t),Math.round(le(Ln.r*255,0,255))*65536+Math.round(le(Ln.g*255,0,255))*256+Math.round(le(Ln.b*255,0,255))}getHexString(t=Mn){return("000000"+this.getHex(t).toString(16)).slice(-6)}getHSL(t,e=me.workingColorSpace){me.workingToColorSpace(Ln.copy(this),e);let i=Ln.r,s=Ln.g,r=Ln.b,a=Math.max(i,s,r),o=Math.min(i,s,r),l,c,h=(o+a)/2;if(o===a)l=0,c=0;else{let f=a-o;switch(c=h<=.5?f/(a+o):f/(2-a-o),a){case i:l=(s-r)/f+(s<r?6:0);break;case s:l=(r-i)/f+2;break;case r:l=(i-s)/f+4;break}l/=6}return t.h=l,t.s=c,t.l=h,t}getRGB(t,e=me.workingColorSpace){return me.workingToColorSpace(Ln.copy(this),e),t.r=Ln.r,t.g=Ln.g,t.b=Ln.b,t}getStyle(t=Mn){me.workingToColorSpace(Ln.copy(this),t);let e=Ln.r,i=Ln.g,s=Ln.b;return t!==Mn?`color(${t} ${e.toFixed(3)} ${i.toFixed(3)} ${s.toFixed(3)})`:`rgb(${Math.round(e*255)},${Math.round(i*255)},${Math.round(s*255)})`}offsetHSL(t,e,i){return this.getHSL(zi),this.setHSL(zi.h+t,zi.s+e,zi.l+i)}add(t){return this.r+=t.r,this.g+=t.g,this.b+=t.b,this}addColors(t,e){return this.r=t.r+e.r,this.g=t.g+e.g,this.b=t.b+e.b,this}addScalar(t){return this.r+=t,this.g+=t,this.b+=t,this}sub(t){return this.r=Math.max(0,this.r-t.r),this.g=Math.max(0,this.g-t.g),this.b=Math.max(0,this.b-t.b),this}multiply(t){return this.r*=t.r,this.g*=t.g,this.b*=t.b,this}multiplyScalar(t){return this.r*=t,this.g*=t,this.b*=t,this}lerp(t,e){return this.r+=(t.r-this.r)*e,this.g+=(t.g-this.g)*e,this.b+=(t.b-this.b)*e,this}lerpColors(t,e,i){return this.r=t.r+(e.r-t.r)*i,this.g=t.g+(e.g-t.g)*i,this.b=t.b+(e.b-t.b)*i,this}lerpHSL(t,e){this.getHSL(zi),t.getHSL(Ur),zi.s===0&&(zi.h=Ur.h),Ur.s===0&&(Ur.h=zi.h);let i=td(zi.h,Ur.h,e),s=td(zi.s,Ur.s,e),r=td(zi.l,Ur.l,e);return this.setHSL(i,s,r),this}setFromVector3(t){return this.r=t.x,this.g=t.y,this.b=t.z,this}applyMatrix3(t){let e=this.r,i=this.g,s=this.b,r=t.elements;return this.r=r[0]*e+r[3]*i+r[6]*s,this.g=r[1]*e+r[4]*i+r[7]*s,this.b=r[2]*e+r[5]*i+r[8]*s,this}equals(t){return t.r===this.r&&t.g===this.g&&t.b===this.b}fromArray(t,e=0){return this.r=t[e],this.g=t[e+1],this.b=t[e+2],this}toArray(t=[],e=0){return t[e]=this.r,t[e+1]=this.g,t[e+2]=this.b,t}fromBufferAttribute(t,e){return this.r=t.getX(e),this.g=t.getY(e),this.b=t.getZ(e),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},Ln=new Ft;Ft.NAMES=Ng;var pl=class n{constructor(t,e=1,i=1e3){this.isFog=!0,this.name="",this.color=new Ft(t),this.near=e,this.far=i}clone(){return new n(this.color,this.near,this.far)}toJSON(){return{type:"Fog",name:this.name,color:this.color.getHex(),near:this.near,far:this.far}}},Br=class extends Hn{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Yn,this.environmentIntensity=1,this.environmentRotation=new Yn,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(t,e){return super.copy(t,e),this.background=t.background!==null?t.background.clone():null,this.environment=t.environment!==null?t.environment.clone():null,this.fog=t.fog!==null?t.fog.clone():null,this.backgroundBlurriness=t.backgroundBlurriness,this.backgroundIntensity=t.backgroundIntensity,this.backgroundRotation.copy(t.backgroundRotation),this.environmentIntensity=t.environmentIntensity,this.environmentRotation.copy(t.environmentRotation),this.overrideMaterial=t.overrideMaterial!==null?t.overrideMaterial.clone():null,this.matrixAutoUpdate=t.matrixAutoUpdate,this}toJSON(t){let e=super.toJSON(t);return this.fog!==null&&(e.object.fog=this.fog.toJSON()),e.object.backgroundBlurriness=this.backgroundBlurriness,e.object.backgroundIntensity=this.backgroundIntensity,e.object.backgroundRotation=this.backgroundRotation.toArray(),e.object.environmentIntensity=this.environmentIntensity,e.object.environmentRotation=this.environmentRotation.toArray(),e}},ki=new z,Ts=new z,cd=new z,Es=new z,Da=new z,Na=new z,w0=new z,hd=new z,fd=new z,ud=new z,dd=new Le,pd=new Le,md=new Le,ml=class n{constructor(t=new z,e=new z,i=new z){this.a=t,this.b=e,this.c=i}static getNormal(t,e,i,s){s.subVectors(i,e),ki.subVectors(t,e),s.cross(ki);let r=s.lengthSq();return r>0?s.multiplyScalar(1/Math.sqrt(r)):s.set(0,0,0)}static getBarycoord(t,e,i,s,r){ki.subVectors(s,e),Ts.subVectors(i,e),cd.subVectors(t,e);let a=ki.dot(ki),o=ki.dot(Ts),l=ki.dot(cd),c=Ts.dot(Ts),h=Ts.dot(cd),f=a*c-o*o;if(f===0)return r.set(0,0,0),null;let u=1/f,d=(c*l-o*h)*u,p=(a*h-o*l)*u;return r.set(1-d-p,p,d)}static containsPoint(t,e,i,s){return this.getBarycoord(t,e,i,s,Es)===null?!1:Es.x>=0&&Es.y>=0&&Es.x+Es.y<=1}static getInterpolation(t,e,i,s,r,a,o,l){return this.getBarycoord(t,e,i,s,Es)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,Es.x),l.addScaledVector(a,Es.y),l.addScaledVector(o,Es.z),l)}static getInterpolatedAttribute(t,e,i,s,r,a){return dd.setScalar(0),pd.setScalar(0),md.setScalar(0),dd.fromBufferAttribute(t,e),pd.fromBufferAttribute(t,i),md.fromBufferAttribute(t,s),a.setScalar(0),a.addScaledVector(dd,r.x),a.addScaledVector(pd,r.y),a.addScaledVector(md,r.z),a}static isFrontFacing(t,e,i,s){return ki.subVectors(i,e),Ts.subVectors(t,e),ki.cross(Ts).dot(s)<0}set(t,e,i){return this.a.copy(t),this.b.copy(e),this.c.copy(i),this}setFromPointsAndIndices(t,e,i,s){return this.a.copy(t[e]),this.b.copy(t[i]),this.c.copy(t[s]),this}setFromAttributeAndIndices(t,e,i,s){return this.a.fromBufferAttribute(t,e),this.b.fromBufferAttribute(t,i),this.c.fromBufferAttribute(t,s),this}clone(){return new this.constructor().copy(this)}copy(t){return this.a.copy(t.a),this.b.copy(t.b),this.c.copy(t.c),this}getArea(){return ki.subVectors(this.c,this.b),Ts.subVectors(this.a,this.b),ki.cross(Ts).length()*.5}getMidpoint(t){return t.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return n.getNormal(this.a,this.b,this.c,t)}getPlane(t){return t.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,e){return n.getBarycoord(t,this.a,this.b,this.c,e)}getInterpolation(t,e,i,s,r){return n.getInterpolation(t,this.a,this.b,this.c,e,i,s,r)}containsPoint(t){return n.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return n.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(t){return t.intersectsTriangle(this)}closestPointToPoint(t,e){let i=this.a,s=this.b,r=this.c,a,o;Da.subVectors(s,i),Na.subVectors(r,i),hd.subVectors(t,i);let l=Da.dot(hd),c=Na.dot(hd);if(l<=0&&c<=0)return e.copy(i);fd.subVectors(t,s);let h=Da.dot(fd),f=Na.dot(fd);if(h>=0&&f<=h)return e.copy(s);let u=l*f-h*c;if(u<=0&&l>=0&&h<=0&&l-h>0)return a=l/(l-h),e.copy(i).addScaledVector(Da,a);ud.subVectors(t,r);let d=Da.dot(ud),p=Na.dot(ud);if(p>=0&&d<=p)return e.copy(r);let y=d*c-l*p;if(y<=0&&c>=0&&p<=0)return o=c/(c-p),e.copy(i).addScaledVector(Na,o);let g=h*p-d*f;if(g<=0&&f-h>=0&&d-p>=0)return w0.subVectors(r,s),o=(f-h)/(f-h+(d-p)),e.copy(s).addScaledVector(w0,o);let x=1/(g+y+u);return a=y*x,o=u*x,e.copy(i).addScaledVector(Da,a).addScaledVector(Na,o)}equals(t){return t.a.equals(this.a)&&t.b.equals(this.b)&&t.c.equals(this.c)}},Si=class{constructor(t=new z(1/0,1/0,1/0),e=new z(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=t,this.max=e}set(t,e){return this.min.copy(t),this.max.copy(e),this}setFromArray(t){this.makeEmpty();for(let e=0,i=t.length;e<i;e+=3)this.expandByPoint(Bi.fromArray(t,e));return this}setFromBufferAttribute(t){this.makeEmpty();for(let e=0,i=t.count;e<i;e++)this.expandByPoint(Bi.fromBufferAttribute(t,e));return this}setFromPoints(t){this.makeEmpty();for(let e=0,i=t.length;e<i;e++)this.expandByPoint(t[e]);return this}setFromCenterAndSize(t,e){let i=Bi.copy(e).multiplyScalar(.5);return this.min.copy(t).sub(i),this.max.copy(t).add(i),this}setFromObject(t,e=!1){return this.makeEmpty(),this.expandByObject(t,e)}clone(){return new this.constructor().copy(this)}copy(t){return this.min.copy(t.min),this.max.copy(t.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(t){return this.isEmpty()?t.set(0,0,0):t.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(t){return this.isEmpty()?t.set(0,0,0):t.subVectors(this.max,this.min)}expandByPoint(t){return this.min.min(t),this.max.max(t),this}expandByVector(t){return this.min.sub(t),this.max.add(t),this}expandByScalar(t){return this.min.addScalar(-t),this.max.addScalar(t),this}expandByObject(t,e=!1){t.updateWorldMatrix(!1,!1);let i=t.geometry;if(i!==void 0){let r=i.getAttribute("position");if(e===!0&&r!==void 0&&t.isInstancedMesh!==!0&&t.isBatchedMesh!==!0)for(let a=0,o=r.count;a<o;a++)t.isMesh===!0?t.getVertexPosition(a,Bi):Bi.fromBufferAttribute(r,a),Bi.applyMatrix4(t.matrixWorld),this.expandByPoint(Bi);else t.boundingBox!==void 0?(t.boundingBox===null&&t.computeBoundingBox(),Bc.copy(t.boundingBox)):(i.boundingBox===null&&i.computeBoundingBox(),Bc.copy(i.boundingBox)),Bc.applyMatrix4(t.matrixWorld),this.union(Bc)}let s=t.children;for(let r=0,a=s.length;r<a;r++)this.expandByObject(s[r],e);return this}containsPoint(t){return t.x>=this.min.x&&t.x<=this.max.x&&t.y>=this.min.y&&t.y<=this.max.y&&t.z>=this.min.z&&t.z<=this.max.z}containsBox(t){return this.min.x<=t.min.x&&t.max.x<=this.max.x&&this.min.y<=t.min.y&&t.max.y<=this.max.y&&this.min.z<=t.min.z&&t.max.z<=this.max.z}getParameter(t,e){return e.set((t.x-this.min.x)/(this.max.x-this.min.x),(t.y-this.min.y)/(this.max.y-this.min.y),(t.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(t){return t.max.x>=this.min.x&&t.min.x<=this.max.x&&t.max.y>=this.min.y&&t.min.y<=this.max.y&&t.max.z>=this.min.z&&t.min.z<=this.max.z}intersectsSphere(t){return t.isEmpty()?!1:(this.clampPoint(t.center,Bi),Bi.distanceToSquared(t.center)<=t.radius*t.radius)}intersectsPlane(t){let e,i;return t.normal.x>0?(e=t.normal.x*this.min.x,i=t.normal.x*this.max.x):(e=t.normal.x*this.max.x,i=t.normal.x*this.min.x),t.normal.y>0?(e+=t.normal.y*this.min.y,i+=t.normal.y*this.max.y):(e+=t.normal.y*this.max.y,i+=t.normal.y*this.min.y),t.normal.z>0?(e+=t.normal.z*this.min.z,i+=t.normal.z*this.max.z):(e+=t.normal.z*this.max.z,i+=t.normal.z*this.min.z),e<=-t.constant&&i>=-t.constant}intersectsTriangle(t){if(this.isEmpty()||(this.getCenter(tl),Hc.subVectors(this.max,tl),Ua.subVectors(t.a,tl),Fa.subVectors(t.b,tl),Oa.subVectors(t.c,tl),!gd(ky,Ua,Fa,Oa,Hc)))return!1;ir.subVectors(Fa,Ua),sr.subVectors(Oa,Fa),Fr.subVectors(Ua,Oa);let e=[0,-ir.z,ir.y,0,-sr.z,sr.y,0,-Fr.z,Fr.y,ir.z,0,-ir.x,sr.z,0,-sr.x,Fr.z,0,-Fr.x,-ir.y,ir.x,0,-sr.y,sr.x,0,-Fr.y,Fr.x,0];return gd(e,Ua,Fa,Oa,Hc)?(Gc.crossVectors(ir,sr),e=[Gc.x,Gc.y,Gc.z],gd(e,Ua,Fa,Oa,Hc)):!1}clampPoint(t,e){return e.copy(t).clamp(this.min,this.max)}distanceToPoint(t){return this.clampPoint(t,Bi).distanceTo(t)}getBoundingSphere(t){return this.isEmpty()?t.makeEmpty():(this.getCenter(t.center),t.radius=this.getSize(Bi).length()*.5),t}intersect(t){return this.min.max(t.min),this.max.min(t.max),this.isEmpty()&&this.makeEmpty(),this}union(t){return this.min.min(t.min),this.max.max(t.max),this}applyMatrix4(t){return this.isEmpty()?this:(As[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(t),As[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(t),As[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(t),As[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(t),As[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(t),As[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(t),As[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(t),As[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(t),this.setFromPoints(As),this)}translate(t){return this.min.add(t),this.max.add(t),this}equals(t){return t.min.equals(this.min)&&t.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(t){return this.min.fromArray(t.min),this.max.fromArray(t.max),this}},As=[new z,new z,new z,new z,new z,new z,new z,new z],Bi=new z,Bc=new Si,Ua=new z,Fa=new z,Oa=new z,ir=new z,sr=new z,Fr=new z,tl=new z,Hc=new z,Gc=new z,Or=new z,ky=[1,0,0,0,1,0,0,0,1];function gd(n,t,e,i,s){for(let r=0,a=n.length-3;r<=a;r+=3){Or.fromArray(n,r);let o=s.x*Math.abs(Or.x)+s.y*Math.abs(Or.y)+s.z*Math.abs(Or.z),l=t.dot(Or),c=e.dot(Or),h=i.dot(Or);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>o)return!1}return!0}var nn=new z,Vc=new xt,By=0,ln=class extends os{constructor(t,e,i=!1){if(super(),Array.isArray(t))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:By++}),this.name="",this.array=t,this.itemSize=e,this.count=t!==void 0?t.length/e:0,this.normalized=i,this.usage=Cg,this.updateRanges=[],this.gpuType=Vn,this.version=0,this._normalizationScale=t!==void 0?lp(t):void 0}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.name=t.name,this.array=new t.array.constructor(t.array),this.itemSize=t.itemSize,this.count=t.count,this.normalized=t.normalized,this.usage=t.usage,this.gpuType=t.gpuType,this._normalizationScale=t._normalizationScale,this}copyAt(t,e,i){t*=this.itemSize,i*=e.itemSize;for(let s=0,r=this.itemSize;s<r;s++)this.array[t+s]=e.array[i+s];return this}copyArray(t){return this.array.set(t),this}applyMatrix3(t){if(this.itemSize===2)for(let e=0,i=this.count;e<i;e++)Vc.fromBufferAttribute(this,e),Vc.applyMatrix3(t),this.setXY(e,Vc.x,Vc.y);else if(this.itemSize===3)for(let e=0,i=this.count;e<i;e++)nn.fromBufferAttribute(this,e),nn.applyMatrix3(t),this.setXYZ(e,nn.x,nn.y,nn.z);return this}applyMatrix4(t){for(let e=0,i=this.count;e<i;e++)nn.fromBufferAttribute(this,e),nn.applyMatrix4(t),this.setXYZ(e,nn.x,nn.y,nn.z);return this}applyNormalMatrix(t){for(let e=0,i=this.count;e<i;e++)nn.fromBufferAttribute(this,e),nn.applyNormalMatrix(t),this.setXYZ(e,nn.x,nn.y,nn.z);return this}transformDirection(t){for(let e=0,i=this.count;e<i;e++)nn.fromBufferAttribute(this,e),nn.transformDirection(t),this.setXYZ(e,nn.x,nn.y,nn.z);return this}set(t,e=0){return this.array.set(t,e),this}getComponent(t,e){let i=this.array[t*this.itemSize+e];return this.normalized&&(i=this._denormalize(i)),i}setComponent(t,e,i){return this.normalized&&(i=this._normalize(i)),this.array[t*this.itemSize+e]=i,this}getX(t){let e=this.array[t*this.itemSize];return this.normalized&&(e=this._denormalize(e)),e}setX(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize]=e,this}getY(t){let e=this.array[t*this.itemSize+1];return this.normalized&&(e=this._denormalize(e)),e}setY(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+1]=e,this}getZ(t){let e=this.array[t*this.itemSize+2];return this.normalized&&(e=this._denormalize(e)),e}setZ(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+2]=e,this}getW(t){let e=this.array[t*this.itemSize+3];return this.normalized&&(e=this._denormalize(e)),e}setW(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+3]=e,this}setXY(t,e,i){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i)),this.array[t+0]=e,this.array[t+1]=i,this}setXYZ(t,e,i,s){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i),s=this._normalize(s)),this.array[t+0]=e,this.array[t+1]=i,this.array[t+2]=s,this}setXYZW(t,e,i,s,r){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i),s=this._normalize(s),r=this._normalize(r)),this.array[t+0]=e,this.array[t+1]=i,this.array[t+2]=s,this.array[t+3]=r,this}onUpload(t){return this.onUploadCallback=t,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let t={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return t.name=this.name,t.usage=this.usage,t.gpuType=this.gpuType,t}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(t){let e=this._normalizationScale;return e!==void 0?Math.max(t/e,-1):Ay(t,this.array)}_normalize(t){let e=this._normalizationScale;return e!==void 0?Math.round(t*e):Ry(t,this.array)}};var ja=class extends ln{constructor(t,e,i){super(new Uint16Array(t),e,i)}};var Qa=class extends ln{constructor(t,e,i){super(new Uint32Array(t),e,i)}};var Qt=class extends ln{constructor(t,e,i){super(new Float32Array(t),e,i)}},Hy=new Si,el=new z,xd=new z,Is=class{constructor(t=new z,e=-1){this.isSphere=!0,this.center=t,this.radius=e}set(t,e){return this.center.copy(t),this.radius=e,this}setFromPoints(t,e){let i=this.center;e!==void 0?i.copy(e):Hy.setFromPoints(t).getCenter(i);let s=0;for(let r=0,a=t.length;r<a;r++)s=Math.max(s,i.distanceToSquared(t[r]));return this.radius=Math.sqrt(s),this}copy(t){return this.center.copy(t.center),this.radius=t.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(t){return this.radius>=0&&t.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(t){return t.distanceTo(this.center)-this.radius}intersectsSphere(t){if(this.isEmpty()||t.isEmpty())return!1;let e=this.radius+t.radius;return t.center.distanceToSquared(this.center)<=e*e}intersectsBox(t){return t.intersectsSphere(this)}intersectsPlane(t){return Math.abs(t.distanceToPoint(this.center))<=this.radius}clampPoint(t,e){let i=this.center.distanceToSquared(t);return e.copy(t),i>this.radius*this.radius&&(e.sub(this.center).normalize(),e.multiplyScalar(this.radius).add(this.center)),e}getBoundingBox(t){return this.isEmpty()?(t.makeEmpty(),t):(t.set(this.center,this.center),t.expandByScalar(this.radius),t)}applyMatrix4(t){return this.center.applyMatrix4(t),this.radius=this.radius*t.getMaxScaleOnAxis(),this}translate(t){return this.center.add(t),this}expandByPoint(t){if(this.isEmpty())return this.center.copy(t),this.radius=0,this;el.subVectors(t,this.center);let e=el.lengthSq();if(e>this.radius*this.radius){let i=Math.sqrt(e),s=(i-this.radius)*.5;this.center.addScaledVector(el,s/i),this.radius+=s}return this}union(t){return t.isEmpty()?this:this.isEmpty()?(this.copy(t),this):(this.center.equals(t.center)===!0?this.radius=Math.max(this.radius,t.radius):(xd.subVectors(t.center,this.center).setLength(t.radius),this.expandByPoint(el.copy(t.center).add(xd)),this.expandByPoint(el.copy(t.center).sub(xd))),this)}equals(t){return t.center.equals(this.center)&&t.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(t){return this.radius=t.radius,this.center.fromArray(t.center),this}},Gy=0,Mi=new fe,yd=new Hn,za=new z,si=new Si,nl=new Si,ns=new z,Wc=new z,$c=new z,We=class n extends os{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:Gy++}),this.uuid=uo(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(t){return Array.isArray(t)?this.index=new(wy(t)?Qa:ja)(t,1):this.index=t,this}setIndirect(t,e=0){return this.indirect=t,this.indirectOffset=e,this}getIndirect(){return this.indirect}getAttribute(t){return this.attributes[t]}setAttribute(t,e){return this.attributes[t]=e,this}deleteAttribute(t){return delete this.attributes[t],this}hasAttribute(t){return this.attributes[t]!==void 0}addGroup(t,e,i=0){this.groups.push({start:t,count:e,materialIndex:i})}clearGroups(){this.groups=[]}setDrawRange(t,e){this.drawRange.start=t,this.drawRange.count=e}applyMatrix4(t){let e=this.attributes.position;e!==void 0&&(e.applyMatrix4(t),e.needsUpdate=!0);let i=this.attributes.normal;if(i!==void 0){let r=new Jt().getNormalMatrix(t);i.applyNormalMatrix(r),i.needsUpdate=!0}let s=this.attributes.tangent;return s!==void 0&&(s.transformDirection(t),s.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(t){return Mi.makeRotationFromQuaternion(t),this.applyMatrix4(Mi),this}rotateX(t){return Mi.makeRotationX(t),this.applyMatrix4(Mi),this}rotateY(t){return Mi.makeRotationY(t),this.applyMatrix4(Mi),this}rotateZ(t){return Mi.makeRotationZ(t),this.applyMatrix4(Mi),this}translate(t,e,i){return Mi.makeTranslation(t,e,i),this.applyMatrix4(Mi),this}scale(t,e,i){return Mi.makeScale(t,e,i),this.applyMatrix4(Mi),this}lookAt(t){return yd.lookAt(t),yd.updateMatrix(),this.applyMatrix4(yd.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(za).negate(),this.translate(za.x,za.y,za.z),this}setFromPoints(t){let e=this.getAttribute("position");if(e===void 0){let i=[];for(let s=0,r=t.length;s<r;s++){let a=t[s];i.push(a.x,a.y,a.z||0)}this.setAttribute("position",new Qt(i,3))}else{let i=Math.min(t.length,e.count);for(let s=0;s<i;s++){let r=t[s];e.setXYZ(s,r.x,r.y,r.z||0)}t.length>e.count&&Bt("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),e.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new Si);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){Ht("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new z(-1/0,-1/0,-1/0),new z(1/0,1/0,1/0));return}if(t!==void 0){if(this.boundingBox.setFromBufferAttribute(t),e)for(let i=0,s=e.length;i<s;i++){let r=e[i];si.setFromBufferAttribute(r),this.morphTargetsRelative?(Wc.addVectors(this.boundingBox.min,si.min),$c.addVectors(this.boundingBox.max,si.max),this.boundingBox.expandByPoint(Wc),this.boundingBox.expandByPoint($c)):(this.boundingBox.expandByPoint(si.min),this.boundingBox.expandByPoint(si.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&Ht('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new Is);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){Ht("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new z,1/0);return}if(t){let i=this.boundingSphere.center;if(si.setFromBufferAttribute(t),e)for(let r=0,a=e.length;r<a;r++){let o=e[r];nl.setFromBufferAttribute(o),this.morphTargetsRelative?(Wc.addVectors(si.min,nl.min),$c.addVectors(si.max,nl.max),si.expandByPoint(Wc),si.expandByPoint($c)):(si.expandByPoint(nl.min),si.expandByPoint(nl.max))}si.getCenter(i);let s=0;for(let r=0,a=t.count;r<a;r++)ns.fromBufferAttribute(t,r),s=Math.max(s,i.distanceToSquared(ns));if(e)for(let r=0,a=e.length;r<a;r++){let o=e[r],l=this.morphTargetsRelative;for(let c=0,h=o.count;c<h;c++)ns.fromBufferAttribute(o,c),l&&(za.fromBufferAttribute(t,c),ns.add(za)),s=Math.max(s,i.distanceToSquared(ns))}this.boundingSphere.radius=Math.sqrt(s),isNaN(this.boundingSphere.radius)&&Ht('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let t=this.index,e=this.attributes;if(t===null||e.position===void 0||e.normal===void 0||e.uv===void 0){Ht("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let i=e.position,s=e.normal,r=e.uv,a=this.getAttribute("tangent");(a===void 0||a.count!==i.count)&&(a=new ln(new Float32Array(4*i.count),4),this.setAttribute("tangent",a));let o=[],l=[],c=new Uint8Array(i.count);for(let I=0;I<i.count;I++)o[I]=new z,l[I]=new z;let h=new z,f=new z,u=new z,d=new xt,p=new xt,y=new xt,g=new z,x=new z;function b(I,R,D){c[I]=c[R]=c[D]=1,h.fromBufferAttribute(i,I),f.fromBufferAttribute(i,R),u.fromBufferAttribute(i,D),d.fromBufferAttribute(r,I),p.fromBufferAttribute(r,R),y.fromBufferAttribute(r,D),f.sub(h),u.sub(h),p.sub(d),y.sub(d);let O=1/(p.x*y.y-y.x*p.y);isFinite(O)&&(g.copy(f).multiplyScalar(y.y).addScaledVector(u,-p.y).multiplyScalar(O),x.copy(u).multiplyScalar(p.x).addScaledVector(f,-y.x).multiplyScalar(O),o[I].add(g),o[R].add(g),o[D].add(g),l[I].add(x),l[R].add(x),l[D].add(x))}let T=this.groups;T.length===0&&(T=[{start:0,count:t.count}]);for(let I=0,R=T.length;I<R;++I){let D=T[I],O=D.start,L=D.count;for(let B=O,W=Math.min(t.count,O+L);B<W;B+=3)b(t.getX(B+0),t.getX(B+1),t.getX(B+2))}let v=new z,w=new z,_=new z,m=new z;function M(I){_.fromBufferAttribute(s,I),m.copy(_);let R=o[I];v.copy(R),v.sub(_.multiplyScalar(_.dot(R))).normalize(),v.lengthSq()===0&&(Math.abs(m.x)<.9?v.set(1,0,0):v.set(0,1,0),v.crossVectors(m,v).normalize()),w.crossVectors(m,R);let O=w.dot(l[I])<0?-1:1;a.setXYZW(I,v.x,v.y,v.z,O)}for(let I=0,R=i.count;I<R;++I)c[I]&&M(I);this._transformed=!0}computeVertexNormals(){let t=this.index,e=this.getAttribute("position");if(e!==void 0){let i=this.getAttribute("normal");if(i===void 0||i.count!==e.count)i=new ln(new Float32Array(e.count*3),3),this.setAttribute("normal",i);else for(let u=0,d=i.count;u<d;u++)i.setXYZ(u,0,0,0);let s=new z,r=new z,a=new z,o=new z,l=new z,c=new z,h=new z,f=new z;if(t)for(let u=0,d=t.count;u<d;u+=3){let p=t.getX(u+0),y=t.getX(u+1),g=t.getX(u+2);s.fromBufferAttribute(e,p),r.fromBufferAttribute(e,y),a.fromBufferAttribute(e,g),h.subVectors(a,r),f.subVectors(s,r),h.cross(f),o.fromBufferAttribute(i,p),l.fromBufferAttribute(i,y),c.fromBufferAttribute(i,g),o.add(h),l.add(h),c.add(h),i.setXYZ(p,o.x,o.y,o.z),i.setXYZ(y,l.x,l.y,l.z),i.setXYZ(g,c.x,c.y,c.z)}else for(let u=0,d=e.count;u<d;u+=3)s.fromBufferAttribute(e,u+0),r.fromBufferAttribute(e,u+1),a.fromBufferAttribute(e,u+2),h.subVectors(a,r),f.subVectors(s,r),h.cross(f),i.setXYZ(u+0,h.x,h.y,h.z),i.setXYZ(u+1,h.x,h.y,h.z),i.setXYZ(u+2,h.x,h.y,h.z);this.normalizeNormals(),i.needsUpdate=!0}}normalizeNormals(){let t=this.attributes.normal;for(let e=0,i=t.count;e<i;e++)ns.fromBufferAttribute(t,e),ns.normalize(),t.setXYZ(e,ns.x,ns.y,ns.z)}toNonIndexed(){function t(o,l){let c=o.array,h=o.itemSize,f=o.normalized,u=new c.constructor(l.length*h),d=0,p=0;for(let y=0,g=l.length;y<g;y++){o.isInterleavedBufferAttribute?d=l[y]*o.data.stride+o.offset:d=l[y]*h;for(let x=0;x<h;x++)u[p++]=c[d++]}return new ln(u,h,f)}if(this.index===null)return Bt("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let e=new n,i=this.index.array,s=this.attributes;for(let o in s){let l=s[o],c=t(l,i);e.setAttribute(o,c)}let r=this.morphAttributes;for(let o in r){let l=[],c=r[o];for(let h=0,f=c.length;h<f;h++){let u=c[h],d=t(u,i);l.push(d)}e.morphAttributes[o]=l}e.morphTargetsRelative=this.morphTargetsRelative;let a=this.groups;for(let o=0,l=a.length;o<l;o++){let c=a[o];e.addGroup(c.start,c.count,c.materialIndex)}return e}toJSON(){let t={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(t.uuid=this.uuid,t.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,t.name=this.name,Object.keys(this.userData).length>0&&(t.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(t[c]=l[c]);return t}t.data={attributes:{}};let e=this.index;e!==null&&(t.data.index={type:e.array.constructor.name,array:Array.prototype.slice.call(e.array)});let i=this.attributes;for(let l in i){let c=i[l];t.data.attributes[l]=c.toJSON(t.data)}let s={},r=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let f=0,u=c.length;f<u;f++){let d=c[f];h.push(d.toJSON(t.data))}h.length>0&&(s[l]=h,r=!0)}r&&(t.data.morphAttributes=s,t.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(t.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(t.data.boundingSphere=o.toJSON()),t}clone(){return new this.constructor().copy(this)}copy(t){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let e={};this.name=t.name;let i=t.index;i!==null&&this.setIndex(i.clone());let s=t.attributes;for(let c in s){let h=s[c];this.setAttribute(c,h.clone(e))}let r=t.morphAttributes;for(let c in r){let h=[],f=r[c];for(let u=0,d=f.length;u<d;u++)h.push(f[u].clone(e));this.morphAttributes[c]=h}this.morphTargetsRelative=t.morphTargetsRelative;let a=t.groups;for(let c=0,h=a.length;c<h;c++){let f=a[c];this.addGroup(f.start,f.count,f.materialIndex)}let o=t.boundingBox;o!==null&&(this.boundingBox=o.clone());let l=t.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=t.drawRange.start,this.drawRange.count=t.drawRange.count,this.userData=t.userData,this._transformed=t._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}};var vd=new z,Vy=new z,Wy=new Jt,ri=class{constructor(t=new z(1,0,0),e=0){this.isPlane=!0,this.normal=t,this.constant=e}set(t,e){return this.normal.copy(t),this.constant=e,this}setComponents(t,e,i,s){return this.normal.set(t,e,i),this.constant=s,this}setFromNormalAndCoplanarPoint(t,e){return this.normal.copy(t),this.constant=-e.dot(this.normal),this}setFromCoplanarPoints(t,e,i){let s=vd.subVectors(i,e).cross(Vy.subVectors(t,e)).normalize();return this.setFromNormalAndCoplanarPoint(s,t),this}copy(t){return this.normal.copy(t.normal),this.constant=t.constant,this}normalize(){let t=1/this.normal.length();return this.normal.multiplyScalar(t),this.constant*=t,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(t){return this.normal.dot(t)+this.constant}distanceToSphere(t){return this.distanceToPoint(t.center)-t.radius}projectPoint(t,e){return e.copy(t).addScaledVector(this.normal,-this.distanceToPoint(t))}intersectLine(t,e,i=!0){let s=t.delta(vd),r=this.normal.dot(s);if(r===0)return this.distanceToPoint(t.start)===0?e.copy(t.start):null;let a=-(t.start.dot(this.normal)+this.constant)/r;return i===!0&&(a<0||a>1)?null:e.copy(t.start).addScaledVector(s,a)}intersectsLine(t){let e=this.distanceToPoint(t.start),i=this.distanceToPoint(t.end);return e<0&&i>0||i<0&&e>0}intersectsBox(t){return t.intersectsPlane(this)}intersectsSphere(t){return t.intersectsPlane(this)}coplanarPoint(t){return t.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(t,e){let i=e||Wy.getNormalMatrix(t),s=this.coplanarPoint(vd).applyMatrix4(t),r=this.normal.applyMatrix3(i).normalize();return this.constant=-s.dot(r),this}translate(t){return this.constant-=t.dot(this.normal),this}equals(t){return t.normal.equals(this.normal)&&t.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(t){return this.normal.fromArray(t.normal),this.constant=t.constant,this}},$y=0,Ps=class extends os{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:$y++}),this.uuid=uo(),this.name="",this.type="Material",this.blending=co,this.side=hr,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=Hd,this.blendDst=Ol,this.blendEquation=qr,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Ft(0,0,0),this.blendAlpha=0,this.depthFunc=$a,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=wg,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=mh,this.stencilZFail=mh,this.stencilZPass=mh,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(t){this._alphaTest>0!=t>0&&this.version++,this._alphaTest=t}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(t){if(t!==void 0)for(let e in t){let i=t[e];if(i===void 0){Bt(`Material: parameter '${e}' has value of undefined.`);continue}let s=this[e];if(s===void 0){Bt(`Material: '${e}' is not a property of THREE.${this.type}.`);continue}s&&s.isColor?s.set(i):s&&s.isVector2&&i&&i.isVector2||s&&s.isEuler&&i&&i.isEuler||s&&s.isVector3&&i&&i.isVector3?s.copy(i):this[e]=i}}toJSON(t){let e=t===void 0||typeof t=="string";e&&(t={textures:{},images:{}});let i={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};i.uuid=this.uuid,i.type=this.type,i.blending=this.blending,i.side=this.side,i.shadowSide=this.shadowSide,i.vertexColors=this.vertexColors,i.opacity=this.opacity,i.transparent=this.transparent,i.blendSrc=this.blendSrc,i.blendDst=this.blendDst,i.blendEquation=this.blendEquation,i.blendSrcAlpha=this.blendSrcAlpha,i.blendDstAlpha=this.blendDstAlpha,i.blendEquationAlpha=this.blendEquationAlpha,i.blendColor=this.blendColor.getHex(),i.blendAlpha=this.blendAlpha,i.depthFunc=this.depthFunc,i.depthTest=this.depthTest,i.depthWrite=this.depthWrite,i.colorWrite=this.colorWrite,i.clipIntersection=this.clipIntersection,i.clipShadows=this.clipShadows,i.stencilWriteMask=this.stencilWriteMask,i.stencilFunc=this.stencilFunc,i.stencilRef=this.stencilRef,i.stencilFuncMask=this.stencilFuncMask,i.stencilFail=this.stencilFail,i.stencilZFail=this.stencilZFail,i.stencilZPass=this.stencilZPass,i.stencilWrite=this.stencilWrite,i.polygonOffset=this.polygonOffset,i.polygonOffsetFactor=this.polygonOffsetFactor,i.polygonOffsetUnits=this.polygonOffsetUnits,i.dithering=this.dithering,i.alphaTest=this.alphaTest,i.alphaHash=this.alphaHash,i.alphaToCoverage=this.alphaToCoverage,i.premultipliedAlpha=this.premultipliedAlpha,i.forceSinglePass=this.forceSinglePass,i.allowOverride=this.allowOverride,i.visible=this.visible,i.toneMapped=this.toneMapped,i.name=this.name,this.color&&this.color.isColor&&(i.color=this.color.getHex()),this.roughness!==void 0&&(i.roughness=this.roughness),this.metalness!==void 0&&(i.metalness=this.metalness),this.sheen!==void 0&&(i.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(i.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(i.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(i.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(i.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(i.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(i.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(i.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(i.shininess=this.shininess),this.clearcoat!==void 0&&(i.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(i.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(i.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(i.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(t).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(i.clearcoatMap=this.clearcoatMap.toJSON(t).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(i.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(t).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(i.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(t).uuid,i.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(i.sheenColorMap=this.sheenColorMap.toJSON(t).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(i.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(t).uuid),this.dispersion!==void 0&&(i.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(i.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(i.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(i.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(i.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(i.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(i.iridescenceMap=this.iridescenceMap.toJSON(t).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(i.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(t).uuid),this.anisotropy!==void 0&&(i.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(i.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(i.anisotropyMap=this.anisotropyMap.toJSON(t).uuid),this.map&&this.map.isTexture&&(i.map=this.map.toJSON(t).uuid),this.matcap&&this.matcap.isTexture&&(i.matcap=this.matcap.toJSON(t).uuid),this.alphaMap&&this.alphaMap.isTexture&&(i.alphaMap=this.alphaMap.toJSON(t).uuid),this.lightMap&&this.lightMap.isTexture&&(i.lightMap=this.lightMap.toJSON(t).uuid,i.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(i.aoMap=this.aoMap.toJSON(t).uuid,i.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(i.bumpMap=this.bumpMap.toJSON(t).uuid,i.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(i.normalMap=this.normalMap.toJSON(t).uuid,i.normalMapType=this.normalMapType,i.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(i.displacementMap=this.displacementMap.toJSON(t).uuid,i.displacementScale=this.displacementScale,i.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(i.roughnessMap=this.roughnessMap.toJSON(t).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(i.metalnessMap=this.metalnessMap.toJSON(t).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(i.emissiveMap=this.emissiveMap.toJSON(t).uuid),this.specularMap&&this.specularMap.isTexture&&(i.specularMap=this.specularMap.toJSON(t).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(i.specularIntensityMap=this.specularIntensityMap.toJSON(t).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(i.specularColorMap=this.specularColorMap.toJSON(t).uuid),this.envMap&&this.envMap.isTexture&&(i.envMap=this.envMap.toJSON(t).uuid,this.combine!==void 0&&(i.combine=this.combine)),this.envMapRotation!==void 0&&(i.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(i.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(i.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(i.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(i.gradientMap=this.gradientMap.toJSON(t).uuid),this.transmission!==void 0&&(i.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(i.transmissionMap=this.transmissionMap.toJSON(t).uuid),this.thickness!==void 0&&(i.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(i.thicknessMap=this.thicknessMap.toJSON(t).uuid),this.attenuationDistance!==void 0&&(i.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(i.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(i.size=this.size),this.sizeAttenuation!==void 0&&(i.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(i.clippingPlanes=this.clippingPlanes.map(r=>r.toJSON())),this.rotation!==void 0&&(i.rotation=this.rotation),this.depthPacking!==void 0&&(i.depthPacking=this.depthPacking),this.linewidth!==void 0&&(i.linewidth=this.linewidth),this.linecap!==void 0&&(i.linecap=this.linecap),this.linejoin!==void 0&&(i.linejoin=this.linejoin),this.dashSize!==void 0&&(i.dashSize=this.dashSize),this.gapSize!==void 0&&(i.gapSize=this.gapSize),this.scale!==void 0&&(i.scale=this.scale),this.wireframe!==void 0&&(i.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(i.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(i.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(i.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(i.flatShading=this.flatShading),this.fog!==void 0&&(i.fog=this.fog),Object.keys(this.userData).length>0&&(i.userData=this.userData);function s(r){let a=[];for(let o in r){let l=r[o];delete l.metadata,a.push(l)}return a}if(e){let r=s(t.textures),a=s(t.images);r.length>0&&(i.textures=r),a.length>0&&(i.images=a)}return i}fromJSON(t,e){if(t.uuid!==void 0&&(this.uuid=t.uuid),t.name!==void 0&&(this.name=t.name),t.color!==void 0&&this.color!==void 0&&this.color.setHex(t.color),t.roughness!==void 0&&(this.roughness=t.roughness),t.metalness!==void 0&&(this.metalness=t.metalness),t.sheen!==void 0&&(this.sheen=t.sheen),t.sheenColor!==void 0&&(this.sheenColor=new Ft().setHex(t.sheenColor)),t.sheenRoughness!==void 0&&(this.sheenRoughness=t.sheenRoughness),t.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(t.emissive),t.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(t.specular),t.specularIntensity!==void 0&&(this.specularIntensity=t.specularIntensity),t.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(t.specularColor),t.shininess!==void 0&&(this.shininess=t.shininess),t.clearcoat!==void 0&&(this.clearcoat=t.clearcoat),t.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=t.clearcoatRoughness),t.diffuseRoughness!==void 0&&(this.diffuseRoughness=t.diffuseRoughness),t.dispersion!==void 0&&(this.dispersion=t.dispersion),t.retroreflectivity!==void 0&&(this.retroreflectivity=t.retroreflectivity),t.iridescence!==void 0&&(this.iridescence=t.iridescence),t.iridescenceIOR!==void 0&&(this.iridescenceIOR=t.iridescenceIOR),t.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessMinimum),t.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=t.iridescenceThicknessMaximum),t.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=t.iridescenceThicknessRange[1]),t.transmission!==void 0&&(this.transmission=t.transmission),t.thickness!==void 0&&(this.thickness=t.thickness),t.attenuationDistance!==void 0&&(this.attenuationDistance=t.attenuationDistance===null?1/0:t.attenuationDistance),t.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(t.attenuationColor),t.anisotropy!==void 0&&(this.anisotropy=t.anisotropy),t.anisotropyRotation!==void 0&&(this.anisotropyRotation=t.anisotropyRotation),t.fog!==void 0&&(this.fog=t.fog),t.flatShading!==void 0&&(this.flatShading=t.flatShading),t.blending!==void 0&&(this.blending=t.blending),t.combine!==void 0&&(this.combine=t.combine),t.side!==void 0&&(this.side=t.side),t.shadowSide!==void 0&&(this.shadowSide=t.shadowSide),t.opacity!==void 0&&(this.opacity=t.opacity),t.transparent!==void 0&&(this.transparent=t.transparent),t.alphaTest!==void 0&&(this.alphaTest=t.alphaTest),t.alphaHash!==void 0&&(this.alphaHash=t.alphaHash),t.depthFunc!==void 0&&(this.depthFunc=t.depthFunc),t.depthTest!==void 0&&(this.depthTest=t.depthTest),t.depthWrite!==void 0&&(this.depthWrite=t.depthWrite),t.colorWrite!==void 0&&(this.colorWrite=t.colorWrite),t.clippingPlanes!==void 0&&(this.clippingPlanes=t.clippingPlanes.map(i=>new ri().fromJSON(i))),t.clipIntersection!==void 0&&(this.clipIntersection=t.clipIntersection),t.clipShadows!==void 0&&(this.clipShadows=t.clipShadows),t.depthPacking!==void 0&&(this.depthPacking=t.depthPacking),t.blendSrc!==void 0&&(this.blendSrc=t.blendSrc),t.blendDst!==void 0&&(this.blendDst=t.blendDst),t.blendEquation!==void 0&&(this.blendEquation=t.blendEquation),t.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=t.blendSrcAlpha),t.blendDstAlpha!==void 0&&(this.blendDstAlpha=t.blendDstAlpha),t.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=t.blendEquationAlpha),t.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(t.blendColor),t.blendAlpha!==void 0&&(this.blendAlpha=t.blendAlpha),t.stencilWriteMask!==void 0&&(this.stencilWriteMask=t.stencilWriteMask),t.stencilFunc!==void 0&&(this.stencilFunc=t.stencilFunc),t.stencilRef!==void 0&&(this.stencilRef=t.stencilRef),t.stencilFuncMask!==void 0&&(this.stencilFuncMask=t.stencilFuncMask),t.stencilFail!==void 0&&(this.stencilFail=t.stencilFail),t.stencilZFail!==void 0&&(this.stencilZFail=t.stencilZFail),t.stencilZPass!==void 0&&(this.stencilZPass=t.stencilZPass),t.stencilWrite!==void 0&&(this.stencilWrite=t.stencilWrite),t.wireframe!==void 0&&(this.wireframe=t.wireframe),t.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=t.wireframeLinewidth),t.wireframeLinecap!==void 0&&(this.wireframeLinecap=t.wireframeLinecap),t.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=t.wireframeLinejoin),t.rotation!==void 0&&(this.rotation=t.rotation),t.linewidth!==void 0&&(this.linewidth=t.linewidth),t.linecap!==void 0&&(this.linecap=t.linecap),t.linejoin!==void 0&&(this.linejoin=t.linejoin),t.dashSize!==void 0&&(this.dashSize=t.dashSize),t.gapSize!==void 0&&(this.gapSize=t.gapSize),t.scale!==void 0&&(this.scale=t.scale),t.polygonOffset!==void 0&&(this.polygonOffset=t.polygonOffset),t.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=t.polygonOffsetFactor),t.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=t.polygonOffsetUnits),t.dithering!==void 0&&(this.dithering=t.dithering),t.alphaToCoverage!==void 0&&(this.alphaToCoverage=t.alphaToCoverage),t.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=t.premultipliedAlpha),t.forceSinglePass!==void 0&&(this.forceSinglePass=t.forceSinglePass),t.allowOverride!==void 0&&(this.allowOverride=t.allowOverride),t.visible!==void 0&&(this.visible=t.visible),t.toneMapped!==void 0&&(this.toneMapped=t.toneMapped),t.userData!==void 0&&(this.userData=t.userData),t.vertexColors!==void 0&&(typeof t.vertexColors=="number"?this.vertexColors=t.vertexColors>0:this.vertexColors=t.vertexColors),t.size!==void 0&&(this.size=t.size),t.sizeAttenuation!==void 0&&(this.sizeAttenuation=t.sizeAttenuation),t.map!==void 0&&(this.map=e[t.map]||null),t.matcap!==void 0&&(this.matcap=e[t.matcap]||null),t.alphaMap!==void 0&&(this.alphaMap=e[t.alphaMap]||null),t.bumpMap!==void 0&&(this.bumpMap=e[t.bumpMap]||null),t.bumpScale!==void 0&&(this.bumpScale=t.bumpScale),t.normalMap!==void 0&&(this.normalMap=e[t.normalMap]||null),t.normalMapType!==void 0&&(this.normalMapType=t.normalMapType),t.normalScale!==void 0){let i=t.normalScale;Array.isArray(i)===!1&&(i=[i,i]),this.normalScale=new xt().fromArray(i)}return t.displacementMap!==void 0&&(this.displacementMap=e[t.displacementMap]||null),t.displacementScale!==void 0&&(this.displacementScale=t.displacementScale),t.displacementBias!==void 0&&(this.displacementBias=t.displacementBias),t.roughnessMap!==void 0&&(this.roughnessMap=e[t.roughnessMap]||null),t.metalnessMap!==void 0&&(this.metalnessMap=e[t.metalnessMap]||null),t.emissiveMap!==void 0&&(this.emissiveMap=e[t.emissiveMap]||null),t.emissiveIntensity!==void 0&&(this.emissiveIntensity=t.emissiveIntensity),t.specularMap!==void 0&&(this.specularMap=e[t.specularMap]||null),t.specularIntensityMap!==void 0&&(this.specularIntensityMap=e[t.specularIntensityMap]||null),t.specularColorMap!==void 0&&(this.specularColorMap=e[t.specularColorMap]||null),t.envMap!==void 0&&(this.envMap=e[t.envMap]||null),t.envMapRotation!==void 0&&this.envMapRotation.fromArray(t.envMapRotation),t.envMapIntensity!==void 0&&(this.envMapIntensity=t.envMapIntensity),t.reflectivity!==void 0&&(this.reflectivity=t.reflectivity),t.refractionRatio!==void 0&&(this.refractionRatio=t.refractionRatio),t.lightMap!==void 0&&(this.lightMap=e[t.lightMap]||null),t.lightMapIntensity!==void 0&&(this.lightMapIntensity=t.lightMapIntensity),t.aoMap!==void 0&&(this.aoMap=e[t.aoMap]||null),t.aoMapIntensity!==void 0&&(this.aoMapIntensity=t.aoMapIntensity),t.gradientMap!==void 0&&(this.gradientMap=e[t.gradientMap]||null),t.clearcoatMap!==void 0&&(this.clearcoatMap=e[t.clearcoatMap]||null),t.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=e[t.clearcoatRoughnessMap]||null),t.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=e[t.clearcoatNormalMap]||null),t.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new xt().fromArray(t.clearcoatNormalScale)),t.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=e[t.diffuseRoughnessMap]||null),t.iridescenceMap!==void 0&&(this.iridescenceMap=e[t.iridescenceMap]||null),t.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=e[t.iridescenceThicknessMap]||null),t.transmissionMap!==void 0&&(this.transmissionMap=e[t.transmissionMap]||null),t.thicknessMap!==void 0&&(this.thicknessMap=e[t.thicknessMap]||null),t.anisotropyMap!==void 0&&(this.anisotropyMap=e[t.anisotropyMap]||null),t.sheenColorMap!==void 0&&(this.sheenColorMap=e[t.sheenColorMap]||null),t.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=e[t.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(t){this.name=t.name,this.blending=t.blending,this.side=t.side,this.vertexColors=t.vertexColors,this.opacity=t.opacity,this.transparent=t.transparent,this.blendSrc=t.blendSrc,this.blendDst=t.blendDst,this.blendEquation=t.blendEquation,this.blendSrcAlpha=t.blendSrcAlpha,this.blendDstAlpha=t.blendDstAlpha,this.blendEquationAlpha=t.blendEquationAlpha,this.blendColor.copy(t.blendColor),this.blendAlpha=t.blendAlpha,this.depthFunc=t.depthFunc,this.depthTest=t.depthTest,this.depthWrite=t.depthWrite,this.stencilWriteMask=t.stencilWriteMask,this.stencilFunc=t.stencilFunc,this.stencilRef=t.stencilRef,this.stencilFuncMask=t.stencilFuncMask,this.stencilFail=t.stencilFail,this.stencilZFail=t.stencilZFail,this.stencilZPass=t.stencilZPass,this.stencilWrite=t.stencilWrite;let e=t.clippingPlanes,i=null;if(e!==null){let s=e.length;i=new Array(s);for(let r=0;r!==s;++r)i[r]=e[r].clone()}return this.clippingPlanes=i,this.clipIntersection=t.clipIntersection,this.clipShadows=t.clipShadows,this.shadowSide=t.shadowSide,this.colorWrite=t.colorWrite,this.precision=t.precision,this.polygonOffset=t.polygonOffset,this.polygonOffsetFactor=t.polygonOffsetFactor,this.polygonOffsetUnits=t.polygonOffsetUnits,this.dithering=t.dithering,this.alphaTest=t.alphaTest,this.alphaHash=t.alphaHash,this.alphaToCoverage=t.alphaToCoverage,this.premultipliedAlpha=t.premultipliedAlpha,this.forceSinglePass=t.forceSinglePass,this.allowOverride=t.allowOverride,this.visible=t.visible,this.toneMapped=t.toneMapped,this.userData=JSON.parse(JSON.stringify(t.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(t){t===!0&&this.version++}};var Rs=new z,_d=new z,Xc=new z,qc=new z,to=class{constructor(t=new z,e=new z(0,0,-1)){this.origin=t,this.direction=e}set(t,e){return this.origin.copy(t),this.direction.copy(e),this}copy(t){return this.origin.copy(t.origin),this.direction.copy(t.direction),this}at(t,e){return e.copy(this.origin).addScaledVector(this.direction,t)}lookAt(t){return this.direction.copy(t).sub(this.origin).normalize(),this}recast(t){return this.origin.copy(this.at(t,Rs)),this}closestPointToPoint(t,e){e.subVectors(t,this.origin);let i=e.dot(this.direction);return i<0?e.copy(this.origin):e.copy(this.origin).addScaledVector(this.direction,i)}distanceToPoint(t){return Math.sqrt(this.distanceSqToPoint(t))}distanceSqToPoint(t){let e=Rs.subVectors(t,this.origin).dot(this.direction);return e<0?this.origin.distanceToSquared(t):(Rs.copy(this.origin).addScaledVector(this.direction,e),Rs.distanceToSquared(t))}distanceSqToSegment(t,e,i,s){_d.copy(t).add(e).multiplyScalar(.5),Xc.copy(e).sub(t).normalize(),qc.copy(this.origin).sub(_d);let r=t.distanceTo(e)*.5,a=-this.direction.dot(Xc),o=qc.dot(this.direction),l=-qc.dot(Xc),c=qc.lengthSq(),h=Math.abs(1-a*a),f,u,d,p;if(h>0)if(f=a*l-o,u=a*o-l,p=r*h,f>=0)if(u>=-p)if(u<=p){let y=1/h;f*=y,u*=y,d=f*(f+a*u+2*o)+u*(a*f+u+2*l)+c}else u=r,f=Math.max(0,-(a*u+o)),d=-f*f+u*(u+2*l)+c;else u=-r,f=Math.max(0,-(a*u+o)),d=-f*f+u*(u+2*l)+c;else u<=-p?(f=Math.max(0,-(-a*r+o)),u=f>0?-r:Math.min(Math.max(-r,-l),r),d=-f*f+u*(u+2*l)+c):u<=p?(f=0,u=Math.min(Math.max(-r,-l),r),d=u*(u+2*l)+c):(f=Math.max(0,-(a*r+o)),u=f>0?r:Math.min(Math.max(-r,-l),r),d=-f*f+u*(u+2*l)+c);else u=a>0?-r:r,f=Math.max(0,-(a*u+o)),d=-f*f+u*(u+2*l)+c;return i&&i.copy(this.origin).addScaledVector(this.direction,f),s&&s.copy(_d).addScaledVector(Xc,u),d}intersectSphere(t,e){if(t.radius<0)return null;Rs.subVectors(t.center,this.origin);let i=Rs.dot(this.direction),s=Rs.dot(Rs)-i*i,r=t.radius*t.radius;if(s>r)return null;let a=Math.sqrt(r-s),o=i-a,l=i+a;return l<0?null:o<0?this.at(l,e):this.at(o,e)}intersectsSphere(t){return t.radius<0?!1:this.distanceSqToPoint(t.center)<=t.radius*t.radius}distanceToPlane(t){let e=t.normal.dot(this.direction);if(e===0)return t.distanceToPoint(this.origin)===0?0:null;let i=-(this.origin.dot(t.normal)+t.constant)/e;return i>=0?i:null}intersectPlane(t,e){let i=this.distanceToPlane(t);return i===null?null:this.at(i,e)}intersectsPlane(t){let e=t.distanceToPoint(this.origin);return e===0||t.normal.dot(this.direction)*e<0}intersectBox(t,e){let i,s,r,a,o,l,c=1/this.direction.x,h=1/this.direction.y,f=1/this.direction.z,u=this.origin;return c>=0?(i=(t.min.x-u.x)*c,s=(t.max.x-u.x)*c):(i=(t.max.x-u.x)*c,s=(t.min.x-u.x)*c),h>=0?(r=(t.min.y-u.y)*h,a=(t.max.y-u.y)*h):(r=(t.max.y-u.y)*h,a=(t.min.y-u.y)*h),i>a||r>s||((r>i||isNaN(i))&&(i=r),(a<s||isNaN(s))&&(s=a),f>=0?(o=(t.min.z-u.z)*f,l=(t.max.z-u.z)*f):(o=(t.max.z-u.z)*f,l=(t.min.z-u.z)*f),i>l||o>s)||((o>i||i!==i)&&(i=o),(l<s||s!==s)&&(s=l),s<0)?null:this.at(i>=0?i:s,e)}intersectsBox(t){return this.intersectBox(t,Rs)!==null}intersectTriangle(t,e,i,s,r){let a=this.origin,o=this.direction,l=o.x,c=o.y,h=o.z,f=t.x-a.x,u=t.y-a.y,d=t.z-a.z,p=e.x-a.x,y=e.y-a.y,g=e.z-a.z,x=i.x-a.x,b=i.y-a.y,T=i.z-a.z,v=Math.abs(l),w=Math.abs(c),_=Math.abs(h),m,M,I,R,D,O,L,B,W,$,N,H;if(v>=w&&v>=_?(I=l,O=f,W=p,H=x,l>=0?(m=c,M=h,R=u,D=d,L=y,B=g,$=b,N=T):(m=h,M=c,R=d,D=u,L=g,B=y,$=T,N=b)):w>=_?(I=c,O=u,W=y,H=b,c>=0?(m=h,M=l,R=d,D=f,L=g,B=p,$=T,N=x):(m=l,M=h,R=f,D=d,L=p,B=g,$=x,N=T)):(I=h,O=d,W=g,H=T,h>=0?(m=l,M=c,R=f,D=u,L=p,B=y,$=x,N=b):(m=c,M=l,R=u,D=f,L=y,B=p,$=b,N=x)),I===0)return null;let X=m/I,K=M/I,ot=1/I,Et=R-X*O,Zt=D-K*O,G=L-X*W,it=B-K*W,yt=$-X*H,Rt=N-K*H,_t=yt*it-Rt*G,ne=Et*Rt-Zt*yt,tn=G*Zt-it*Et;if(s){if(_t<0||ne<0||tn<0)return null}else if((_t<0||ne<0||tn<0)&&(_t>0||ne>0||tn>0))return null;let Vt=_t+ne+tn;if(Vt===0)return null;let Re=ot*(_t*O+ne*W+tn*H);return(Vt>0?Re<0:Re>0)?null:this.at(Re/Vt,r)}applyMatrix4(t){return this.origin.applyMatrix4(t),this.direction.transformDirection(t),this}equals(t){return t.origin.equals(this.origin)&&t.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},cn=class extends Ps{constructor(t){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new Ft(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Yn,this.combine=Gd,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.fog=t.fog,this}},S0=new fe,zr=new to,Yc=new Is,T0=new z,Zc=new z,Jc=new z,Kc=new z,E0=new z,A0=new z,R0=new z,jc=new xt,Qc=new xt,th=new xt,bd=new Le,eh=new Le,C0=new z,nh=new z,ie=class extends Hn{constructor(t=new We,e=new cn){super(),this.isMesh=!0,this.type="Mesh",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this.count=t.count,this}updateMorphTargets(){let e=this.geometry.morphAttributes,i=Object.keys(e);if(i.length>0){let s=e[i[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){let o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}getVertexPosition(t,e){return this.getVertexAttribute("position",t,e)}getVertexAttribute(t,e,i){let s=this.geometry,r=s.attributes[t],a=s.morphAttributes[t],o=s.morphTargetsRelative;i.fromBufferAttribute(r,e);let l=this.morphTargetInfluences;if(a&&l){eh.setScalar(0);for(let c=0,h=a.length;c<h;c++){let f=l[c];f!==0&&(bd.fromBufferAttribute(a[c],e),o?eh.addScaledVector(bd,f):eh.addScaledVector(bd.sub(i),f))}i.add(eh)}return i}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let i=this.geometry,s=this.material,r=this.matrixWorld;s!==void 0&&(i.boundingSphere===null&&i.computeBoundingSphere(),Yc.copy(i.boundingSphere),Yc.applyMatrix4(r),zr.copy(t.ray).recast(t.near),!(Yc.containsPoint(zr.origin)===!1&&(zr.intersectSphere(Yc,T0)===null||zr.origin.distanceToSquared(T0)>(t.far-t.near)**2))&&(S0.copy(r).invert(),zr.copy(t.ray).applyMatrix4(S0),!(i.boundingBox!==null&&zr.intersectsBox(i.boundingBox)===!1)&&this._computeIntersections(t,e,zr)))}_computeIntersections(t,e,i){let s,r=this.geometry,a=this.material,o=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,f=r.attributes.normal,u=r.groups,d=r.drawRange;if(o!==null)if(Array.isArray(a))for(let p=0,y=u.length;p<y;p++){let g=u[p],x=a[g.materialIndex],b=Math.max(g.start,d.start),T=Math.min(o.count,Math.min(g.start+g.count,d.start+d.count));for(let v=b,w=T;v<w;v+=3){let _=o.getX(v),m=o.getX(v+1),M=o.getX(v+2);s=ih(this,x,t,i,c,h,f,_,m,M),s&&(s.faceIndex=Math.floor(v/3),s.face.materialIndex=g.materialIndex,e.push(s))}}else{let p=Math.max(0,d.start),y=Math.min(o.count,d.start+d.count);for(let g=p,x=y;g<x;g+=3){let b=o.getX(g),T=o.getX(g+1),v=o.getX(g+2);s=ih(this,a,t,i,c,h,f,b,T,v),s&&(s.faceIndex=Math.floor(g/3),e.push(s))}}else if(l!==void 0)if(Array.isArray(a))for(let p=0,y=u.length;p<y;p++){let g=u[p],x=a[g.materialIndex],b=Math.max(g.start,d.start),T=Math.min(l.count,Math.min(g.start+g.count,d.start+d.count));for(let v=b,w=T;v<w;v+=3){let _=v,m=v+1,M=v+2;s=ih(this,x,t,i,c,h,f,_,m,M),s&&(s.faceIndex=Math.floor(v/3),s.face.materialIndex=g.materialIndex,e.push(s))}}else{let p=Math.max(0,d.start),y=Math.min(l.count,d.start+d.count);for(let g=p,x=y;g<x;g+=3){let b=g,T=g+1,v=g+2;s=ih(this,a,t,i,c,h,f,b,T,v),s&&(s.faceIndex=Math.floor(g/3),e.push(s))}}}};function Xy(n,t,e,i,s,r,a,o){let l;if(t.side===gn?l=i.intersectTriangle(a,r,s,!0,o):l=i.intersectTriangle(s,r,a,t.side===hr,o),l===null)return null;nh.copy(o),nh.applyMatrix4(n.matrixWorld);let c=e.ray.origin.distanceTo(nh);return c<e.near||c>e.far?null:{distance:c,point:nh.clone(),object:n}}function ih(n,t,e,i,s,r,a,o,l,c){n.getVertexAttribute("position",o,Zc),n.getVertexAttribute("position",l,Jc),n.getVertexAttribute("position",c,Kc);let h=Xy(n,t,e,i,Zc,Jc,Kc,C0);if(h){let f=new z;ml.getBarycoord(C0,Zc,Jc,Kc,f),s&&(n.getVertexAttribute("uv",o,jc),n.getVertexAttribute("uv",l,Qc),n.getVertexAttribute("uv",c,th),h.uv=new xt().addScaledVector(jc,f.x).addScaledVector(Qc,f.y).addScaledVector(th,f.z)),r&&(n.getVertexAttribute("uv1",o,jc),n.getVertexAttribute("uv1",l,Qc),n.getVertexAttribute("uv1",c,th),h.uv1=new xt().addScaledVector(jc,f.x).addScaledVector(Qc,f.y).addScaledVector(th,f.z)),a&&(n.getVertexAttribute("normal",o,E0),n.getVertexAttribute("normal",l,A0),n.getVertexAttribute("normal",c,R0),h.normal=new z().addScaledVector(E0,f.x).addScaledVector(A0,f.y).addScaledVector(R0,f.z),h.normal.dot(i.direction)>0&&h.normal.multiplyScalar(-1));let u={a:o,b:l,c,normal:new z,materialIndex:0};ml.getNormal(Zc,Jc,Kc,u.normal),h.face=u,h.barycoord=f}return h}var gl=class extends Bn{constructor(t=null,e=1,i=1,s,r,a,o,l,c=qe,h=qe,f,u){super(null,a,o,l,c,h,s,r,f,u),this.isDataTexture=!0,this.image={data:t,width:e,height:i},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var ls=class extends ln{constructor(t,e,i,s=1){super(t,e,i),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=s}copy(t){return super.copy(t),this.meshPerAttribute=t.meshPerAttribute,this}toJSON(){let t=super.toJSON();return t.meshPerAttribute=this.meshPerAttribute,t.isInstancedBufferAttribute=!0,t}},ka=new fe,I0=new fe,sh=[],P0=new Si,qy=new fe,il=new ie,sl=new Is,Ti=class extends ie{constructor(t,e,i){super(t,e),this.isInstancedMesh=!0,this.instanceMatrix=new ls(new Float32Array(i*16),16),this.instanceColor=null,this.morphTexture=null,this.previousMorphTexture=null,this.count=i,this.boundingBox=null,this.boundingSphere=null;for(let s=0;s<i;s++)this.setMatrixAt(s,qy)}computeBoundingBox(){let t=this.geometry,e=this.count;this.boundingBox===null&&(this.boundingBox=new Si),t.boundingBox===null&&t.computeBoundingBox(),this.boundingBox.makeEmpty();for(let i=0;i<e;i++)this.getMatrixAt(i,ka),P0.copy(t.boundingBox).applyMatrix4(ka),this.boundingBox.union(P0)}computeBoundingSphere(){let t=this.geometry,e=this.count;this.boundingSphere===null&&(this.boundingSphere=new Is),t.boundingSphere===null&&t.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let i=0;i<e;i++)this.getMatrixAt(i,ka),sl.copy(t.boundingSphere).applyMatrix4(ka),this.boundingSphere.union(sl)}copy(t,e){return super.copy(t,e),this.instanceMatrix.copy(t.instanceMatrix),this.morphTexture=t.morphTexture!==null?t.morphTexture.clone():null,this.instanceColor=t.instanceColor!==null?t.instanceColor.clone():null,this.count=t.count,this.boundingBox=t.boundingBox!==null?t.boundingBox.clone():null,this.boundingSphere=t.boundingSphere!==null?t.boundingSphere.clone():null,this}getColorAt(t,e){return this.instanceColor===null?e.setRGB(1,1,1):e.fromArray(this.instanceColor.array,t*3)}getMatrixAt(t,e){return e.fromArray(this.instanceMatrix.array,t*16)}getMorphAt(t,e){let i=e.morphTargetInfluences,s=this.morphTexture.source.data.data,r=i.length+1,a=t*r+1;for(let o=0;o<i.length;o++)i[o]=s[a+o]}raycast(t,e){let i=this.matrixWorld,s=this.count;if(il.geometry=this.geometry,il.material=this.material,il.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),sl.copy(this.boundingSphere),sl.applyMatrix4(i),t.ray.intersectsSphere(sl)!==!1))for(let r=0;r<s;r++){this.getMatrixAt(r,ka),I0.multiplyMatrices(i,ka),il.matrixWorld=I0,il.raycast(t,sh);for(let a=0,o=sh.length;a<o;a++){let l=sh[a];l.instanceId=r,l.object=this,e.push(l)}sh.length=0}}setColorAt(t,e){return this.instanceColor===null&&(this.instanceColor=new ls(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),e.toArray(this.instanceColor.array,t*3),this}setMatrixAt(t,e){return e.toArray(this.instanceMatrix.array,t*16),this}setMorphAt(t,e){let i=e.morphTargetInfluences,s=i.length+1;this.morphTexture===null&&(this.morphTexture=new gl(new Float32Array(s*this.count),s,this.count,cf,Vn));let r=this.morphTexture.source.data.data,a=0;for(let c=0;c<i.length;c++)a+=i[c];let o=this.geometry.morphTargetsRelative?1:1-a,l=s*t;return r[l]=o,r.set(i,l+1),this}updateMorphTargets(){}dispose(){super.dispose(),this.instanceMatrix.dispose(),this.instanceColor!==null&&this.instanceColor.dispose(),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null),this.previousMorphTexture!==null&&(this.previousMorphTexture.dispose(),this.previousMorphTexture=null)}},kr=new Is,Yy=new xt(.5,.5),rh=new z,ar=class{constructor(t=new ri,e=new ri,i=new ri,s=new ri,r=new ri,a=new ri){this.planes=[t,e,i,s,r,a]}set(t,e,i,s,r,a){let o=this.planes;return o[0].copy(t),o[1].copy(e),o[2].copy(i),o[3].copy(s),o[4].copy(r),o[5].copy(a),this}copy(t){let e=this.planes;for(let i=0;i<6;i++)e[i].copy(t.planes[i]);return this}setFromProjectionMatrix(t,e=wi,i=!1){let s=this.planes,r=t.elements,a=r[0],o=r[1],l=r[2],c=r[3],h=r[4],f=r[5],u=r[6],d=r[7],p=r[8],y=r[9],g=r[10],x=r[11],b=r[12],T=r[13],v=r[14],w=r[15];if(s[0].setComponents(c-a,d-h,x-p,w-b).normalize(),s[1].setComponents(c+a,d+h,x+p,w+b).normalize(),s[2].setComponents(c+o,d+f,x+y,w+T).normalize(),s[3].setComponents(c-o,d-f,x-y,w-T).normalize(),i)s[4].setComponents(l,u,g,v).normalize(),s[5].setComponents(c-l,d-u,x-g,w-v).normalize();else if(s[4].setComponents(c-l,d-u,x-g,w-v).normalize(),e===wi)s[5].setComponents(c+l,d+u,x+g,w+v).normalize();else if(e===qa)s[5].setComponents(l,u,g,v).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+e);return this}intersectsObject(t){if(t.boundingSphere!==void 0)t.boundingSphere===null&&t.computeBoundingSphere(),kr.copy(t.boundingSphere).applyMatrix4(t.matrixWorld);else{let e=t.geometry;e.boundingSphere===null&&e.computeBoundingSphere(),kr.copy(e.boundingSphere).applyMatrix4(t.matrixWorld)}return this.intersectsSphere(kr)}intersectsSprite(t){kr.center.set(0,0,0);let e=Yy.distanceTo(t.center);return kr.radius=.7071067811865476+e,kr.applyMatrix4(t.matrixWorld),this.intersectsSphere(kr)}intersectsSphere(t){let e=this.planes,i=t.center,s=-t.radius;for(let r=0;r<6;r++)if(e[r].distanceToPoint(i)<s)return!1;return!0}intersectsBox(t){let e=this.planes;for(let i=0;i<6;i++){let s=e[i];if(rh.x=s.normal.x>0?t.max.x:t.min.x,rh.y=s.normal.y>0?t.max.y:t.min.y,rh.z=s.normal.z>0?t.max.z:t.min.z,s.distanceToPoint(rh)<0)return!1}return!0}containsPoint(t){let e=this.planes;for(let i=0;i<6;i++)if(e[i].distanceToPoint(t)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},L0=new fe,Ch=class n{constructor(){this.coordinateSystem=wi,this._frustums=[],this._count=0}setFromArrayCamera(t){let e=t.cameras,i=this._frustums;for(let s=0;s<e.length;s++){let r=e[s];L0.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),i[s]===void 0&&(i[s]=new ar),i[s].setFromProjectionMatrix(L0,r.coordinateSystem,r.reversedDepth)}return this._count=e.length,this}getFrustum(t){return this._frustums[t]}intersectsObject(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsObject(t))return!0;return!1}intersectsSprite(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsSprite(t))return!0;return!1}intersectsSphere(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsSphere(t))return!0;return!1}intersectsBox(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsBox(t))return!0;return!1}containsPoint(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].containsPoint(t))return!0;return!1}copy(t){this.coordinateSystem=t.coordinateSystem;let e=this._frustums,i=t._frustums;for(let s=0;s<t._count;s++)e[s]===void 0&&(e[s]=new ar),e[s].copy(i[s]);return this._count=t._count,this}clone(){return new n().copy(this)}};var xl=class extends Ps{constructor(t){super(),this.isLineBasicMaterial=!0,this.type="LineBasicMaterial",this.color=new Ft(16777215),this.map=null,this.linewidth=1,this.linecap="round",this.linejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.linewidth=t.linewidth,this.linecap=t.linecap,this.linejoin=t.linejoin,this.fog=t.fog,this}},Ih=new z,Ph=new z,D0=new fe,rl=new to,ah=new Is,Md=new z,N0=new z,Lh=class extends Hn{constructor(t=new We,e=new xl){super(),this.isLine=!0,this.type="Line",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}computeLineDistances(){let t=this.geometry;if(t.index===null){let e=t.attributes.position,i=[0];for(let s=1,r=e.count;s<r;s++)Ih.fromBufferAttribute(e,s-1),Ph.fromBufferAttribute(e,s),i[s]=i[s-1],i[s]+=Ih.distanceTo(Ph);t.setAttribute("lineDistance",new Qt(i,1))}else Bt("Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let i=this.geometry,s=this.matrixWorld,r=t.params.Line.threshold,a=i.drawRange;if(i.boundingSphere===null&&i.computeBoundingSphere(),ah.copy(i.boundingSphere),ah.applyMatrix4(s),ah.radius+=r,t.ray.intersectsSphere(ah)===!1)return;D0.copy(s).invert(),rl.copy(t.ray).applyMatrix4(D0);let o=r/s.getMaxScaleOnAxis(),l=o*o,c=this.isLineSegments?2:1,h=i.index,u=i.attributes.position;if(h!==null){let d=Math.max(0,a.start),p=Math.min(h.count,a.start+a.count);for(let y=d,g=p-1;y<g;y+=c){let x=h.getX(y),b=h.getX(y+1),T=oh(this,t,rl,l,x,b,y);T&&e.push(T)}if(this.isLineLoop){let y=h.getX(p-1),g=h.getX(d),x=oh(this,t,rl,l,y,g,p-1);x&&e.push(x)}}else{let d=Math.max(0,a.start),p=Math.min(u.count,a.start+a.count);for(let y=d,g=p-1;y<g;y+=c){let x=oh(this,t,rl,l,y,y+1,y);x&&e.push(x)}if(this.isLineLoop){let y=oh(this,t,rl,l,p-1,d,p-1);y&&e.push(y)}}}updateMorphTargets(){let e=this.geometry.morphAttributes,i=Object.keys(e);if(i.length>0){let s=e[i[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){let o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}};function oh(n,t,e,i,s,r,a){let o=n.geometry.attributes.position;if(Ih.fromBufferAttribute(o,s),Ph.fromBufferAttribute(o,r),e.distanceSqToSegment(Ih,Ph,Md,N0)>i)return;Md.applyMatrix4(n.matrixWorld);let c=t.ray.origin.distanceTo(Md);if(!(c<t.near||c>t.far))return{distance:c,point:N0.clone().applyMatrix4(n.matrixWorld),index:a,face:null,faceIndex:null,barycoord:null,object:n}}var U0=new z,F0=new z,Dh=class extends Lh{constructor(t,e){super(t,e),this.isLineSegments=!0,this.type="LineSegments"}computeLineDistances(){let t=this.geometry;if(t.index===null){let e=t.attributes.position,i=[];for(let s=0,r=e.count;s<r;s+=2)U0.fromBufferAttribute(e,s),F0.fromBufferAttribute(e,s+1),i[s]=s===0?0:i[s-1],i[s+1]=i[s]+U0.distanceTo(F0);t.setAttribute("lineDistance",new Qt(i,1))}else Bt("LineSegments.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}};var yl=class extends Bn{constructor(t=[],e=Fs,i,s,r,a,o,l,c,h){super(t,e,i,s,r,a,o,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(t){this.image=t}},Ls=class extends Bn{constructor(t,e,i,s,r,a,o,l,c){super(t,e,i,s,r,a,o,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}};var Ds=class extends Bn{constructor(t,e,i=Gi,s,r,a,o=qe,l=qe,c,h=as,f=1){if(h!==as&&h!==fs)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let u={width:t,height:e,depth:f};super(u,s,r,a,o,l,h,i,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(t){return super.copy(t),this.source=new Za(Object.assign({},t.image)),this.compareFunction=t.compareFunction,this}toJSON(t){let e=super.toJSON(t);return e.compareFunction=this.compareFunction,e}},vl=class extends Ds{constructor(t,e=Gi,i=Fs,s,r,a=qe,o=qe,l,c=as){let h={width:t,height:t,depth:1},f=[h,h,h,h,h,h];super(t,t,e,i,s,r,a,o,l,c),this.image=f,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(t){this.image=t}},_l=class extends Bn{constructor(t=null){super(),this.sourceTexture=t,this.isExternalTexture=!0}copy(t){return super.copy(t),this.sourceTexture=t.sourceTexture,this}},Ns=class n extends We{constructor(t=1,e=1,i=1,s=1,r=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:t,height:e,depth:i,widthSegments:s,heightSegments:r,depthSegments:a};let o=this;s=Math.floor(s),r=Math.floor(r),a=Math.floor(a);let l=[],c=[],h=[],f=[],u=0,d=0;p("z","y","x",-1,-1,i,e,t,a,r,0),p("z","y","x",1,-1,i,e,-t,a,r,1),p("x","z","y",1,1,t,i,e,s,a,2),p("x","z","y",1,-1,t,i,-e,s,a,3),p("x","y","z",1,-1,t,e,i,s,r,4),p("x","y","z",-1,-1,t,e,-i,s,r,5),this.setIndex(l),this.setAttribute("position",new Qt(c,3)),this.setAttribute("normal",new Qt(h,3)),this.setAttribute("uv",new Qt(f,2));function p(y,g,x,b,T,v,w,_,m,M,I){let R=v/m,D=w/M,O=v/2,L=w/2,B=_/2,W=m+1,$=M+1,N=0,H=0,X=new z;for(let K=0;K<$;K++){let ot=K*D-L;for(let Et=0;Et<W;Et++){let Zt=Et*R-O;X[y]=Zt*b,X[g]=ot*T,X[x]=B,c.push(X.x,X.y,X.z),X[y]=0,X[g]=0,X[x]=_>0?1:-1,h.push(X.x,X.y,X.z),f.push(Et/m),f.push(1-K/M),N+=1}}for(let K=0;K<M;K++)for(let ot=0;ot<m;ot++){let Et=u+ot+W*K,Zt=u+ot+W*(K+1),G=u+(ot+1)+W*(K+1),it=u+(ot+1)+W*K;l.push(Et,Zt,it),l.push(Zt,G,it),H+=6}o.addGroup(d,H,I),d+=H,u+=N}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new n(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}},cs=class n extends We{constructor(t=1,e=1,i=4,s=8,r=1){super(),this.type="CapsuleGeometry",this.parameters={radius:t,height:e,capSegments:i,radialSegments:s,heightSegments:r},e=Math.max(0,e),i=Math.max(1,Math.floor(i)),s=Math.max(3,Math.floor(s)),r=Math.max(1,Math.floor(r));let a=[],o=[],l=[],c=[],h=e/2,f=Math.PI/2*t,u=e,d=2*f+u,p=i*2+r,y=s+1,g=new z,x=new z;for(let b=0;b<=p;b++){let T=0,v=0,w=0,_=0;if(b<=i){let I=b/i,R=I*Math.PI/2;v=-h-t*Math.cos(R),w=t*Math.sin(R),_=-t*Math.cos(R),T=I*f}else if(b<=i+r){let I=(b-i)/r;v=-h+I*e,w=t,_=0,T=f+I*u}else{let I=(b-i-r)/i,R=I*Math.PI/2;v=h+t*Math.sin(R),w=t*Math.cos(R),_=t*Math.sin(R),T=f+u+I*f}let m=Math.max(0,Math.min(1,T/d)),M=0;b===0?M=-.5/s:b===p&&(M=.5/s);for(let I=0;I<=s;I++){let R=I/s,D=R*Math.PI*2,O=Math.sin(D),L=Math.cos(D);x.x=-w*L,x.y=v,x.z=w*O,o.push(x.x,x.y,x.z),g.set(-w*L,_,w*O),g.normalize(),l.push(g.x,g.y,g.z),c.push(R+M,m)}if(b>0){let I=(b-1)*y;for(let R=0;R<s;R++){let D=I+R,O=I+R+1,L=b*y+R,B=b*y+R+1;a.push(D,O,L),a.push(O,B,L)}}}this.setIndex(a),this.setAttribute("position",new Qt(o,3)),this.setAttribute("normal",new Qt(l,3)),this.setAttribute("uv",new Qt(c,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new n(t.radius,t.height,t.capSegments,t.radialSegments,t.heightSegments)}},Us=class n extends We{constructor(t=1,e=32,i=0,s=Math.PI*2){super(),this.type="CircleGeometry",this.parameters={radius:t,segments:e,thetaStart:i,thetaLength:s},e=Math.max(3,e);let r=[],a=[],o=[],l=[],c=new z,h=new xt;a.push(0,0,0),o.push(0,0,1),l.push(.5,.5);for(let f=0,u=3;f<=e;f++,u+=3){let d=i+f/e*s;c.x=t*Math.cos(d),c.y=t*Math.sin(d),a.push(c.x,c.y,c.z),o.push(0,0,1),h.x=(a[u]/t+1)/2,h.y=(a[u+1]/t+1)/2,l.push(h.x,h.y)}for(let f=1;f<=e;f++)r.push(f,f+1,0);this.setIndex(r),this.setAttribute("position",new Qt(a,3)),this.setAttribute("normal",new Qt(o,3)),this.setAttribute("uv",new Qt(l,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new n(t.radius,t.segments,t.thetaStart,t.thetaLength)}},wn=class n extends We{constructor(t=1,e=1,i=1,s=32,r=1,a=!1,o=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:t,radiusBottom:e,height:i,radialSegments:s,heightSegments:r,openEnded:a,thetaStart:o,thetaLength:l};let c=this;s=Math.floor(s),r=Math.floor(r);let h=[],f=[],u=[],d=[],p=0,y=[],g=i/2,x=0;b(),a===!1&&(t>0&&T(!0),e>0&&T(!1)),this.setIndex(h),this.setAttribute("position",new Qt(f,3)),this.setAttribute("normal",new Qt(u,3)),this.setAttribute("uv",new Qt(d,2));function b(){let v=new z,w=new z,_=0,m=(e-t)/i;for(let M=0;M<=r;M++){let I=[],R=M/r,D=R*(e-t)+t;for(let O=0;O<=s;O++){let L=O/s,B=L*l+o,W=Math.sin(B),$=Math.cos(B);w.x=D*W,w.y=-R*i+g,w.z=D*$,f.push(w.x,w.y,w.z),v.set(W,m,$).normalize(),u.push(v.x,v.y,v.z),d.push(L,1-R),I.push(p++)}y.push(I)}for(let M=0;M<s;M++)for(let I=0;I<r;I++){let R=y[I][M],D=y[I+1][M],O=y[I+1][M+1],L=y[I][M+1];(t>0||I!==0)&&(h.push(R,D,L),_+=3),(e>0||I!==r-1)&&(h.push(D,O,L),_+=3)}c.addGroup(x,_,0),x+=_}function T(v){let w=p,_=new xt,m=new z,M=0,I=v===!0?t:e,R=v===!0?1:-1;for(let O=1;O<=s;O++)f.push(0,g*R,0),u.push(0,R,0),d.push(.5,.5),p++;let D=p;for(let O=0;O<=s;O++){let B=O/s*l+o,W=Math.cos(B),$=Math.sin(B);m.x=I*$,m.y=g*R,m.z=I*W,f.push(m.x,m.y,m.z),u.push(0,R,0),_.x=W*.5+.5,_.y=$*.5*R+.5,d.push(_.x,_.y),p++}for(let O=0;O<s;O++){let L=w+O,B=D+O;v===!0?h.push(B,B+1,L):h.push(B+1,B,L),M+=3}c.addGroup(x,M,v===!0?1:2),x+=M}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new n(t.radiusTop,t.radiusBottom,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},eo=class n extends wn{constructor(t=1,e=1,i=32,s=1,r=!1,a=0,o=Math.PI*2){super(0,t,e,i,s,r,a,o),this.type="ConeGeometry",this.parameters={radius:t,height:e,radialSegments:i,heightSegments:s,openEnded:r,thetaStart:a,thetaLength:o}}static fromJSON(t){return new n(t.radius,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},Nh=class n extends We{constructor(t=[],e=[],i=1,s=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:t,indices:e,radius:i,detail:s};let r=[],a=[];o(s),c(i),h(),this.setAttribute("position",new Qt(r,3)),this.setAttribute("normal",new Qt(r.slice(),3)),this.setAttribute("uv",new Qt(a,2)),s===0?this.computeVertexNormals():this.normalizeNormals();function o(b){let T=new z,v=new z,w=new z;for(let _=0;_<e.length;_+=3)d(e[_+0],T),d(e[_+1],v),d(e[_+2],w),l(T,v,w,b)}function l(b,T,v,w){let _=w+1,m=[];for(let M=0;M<=_;M++){m[M]=[];let I=b.clone().lerp(v,M/_),R=T.clone().lerp(v,M/_),D=_-M;for(let O=0;O<=D;O++)O===0&&M===_?m[M][O]=I:m[M][O]=I.clone().lerp(R,O/D)}for(let M=0;M<_;M++)for(let I=0;I<2*(_-M)-1;I++){let R=Math.floor(I/2);I%2===0?(u(m[M][R+1]),u(m[M+1][R]),u(m[M][R])):(u(m[M][R+1]),u(m[M+1][R+1]),u(m[M+1][R]))}}function c(b){let T=new z;for(let v=0;v<r.length;v+=3)T.x=r[v+0],T.y=r[v+1],T.z=r[v+2],T.normalize().multiplyScalar(b),r[v+0]=T.x,r[v+1]=T.y,r[v+2]=T.z}function h(){let b=new z;for(let T=0;T<r.length;T+=3){b.x=r[T+0],b.y=r[T+1],b.z=r[T+2];let v=g(b)/2/Math.PI+.5,w=x(b)/Math.PI+.5;a.push(v,1-w)}p(),f()}function f(){for(let b=0;b<a.length;b+=6){let T=a[b+0],v=a[b+2],w=a[b+4],_=Math.max(T,v,w),m=Math.min(T,v,w);_>.9&&m<.1&&(T<.2&&(a[b+0]+=1),v<.2&&(a[b+2]+=1),w<.2&&(a[b+4]+=1))}}function u(b){r.push(b.x,b.y,b.z)}function d(b,T){let v=b*3;T.x=t[v+0],T.y=t[v+1],T.z=t[v+2]}function p(){let b=new z,T=new z,v=new z,w=new z,_=new xt,m=new xt,M=new xt;for(let I=0,R=0;I<r.length;I+=9,R+=6){b.set(r[I+0],r[I+1],r[I+2]),T.set(r[I+3],r[I+4],r[I+5]),v.set(r[I+6],r[I+7],r[I+8]),_.set(a[R+0],a[R+1]),m.set(a[R+2],a[R+3]),M.set(a[R+4],a[R+5]),w.copy(b).add(T).add(v).divideScalar(3);let D=g(w);y(_,R+0,b,D),y(m,R+2,T,D),y(M,R+4,v,D)}}function y(b,T,v,w){w<0&&b.x===1&&(a[T]=b.x-1),v.x===0&&v.z===0&&(a[T]=w/2/Math.PI+.5)}function g(b){return Math.atan2(b.z,-b.x)}function x(b){return Math.atan2(-b.y,Math.sqrt(b.x*b.x+b.z*b.z))}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new n(t.vertices,t.indices,t.radius,t.detail)}};var oi=class{constructor(){this.type="Curve",this.arcLengthDivisions=200,this.needsUpdate=!1,this.cacheArcLengths=null}getPoint(){Bt("Curve: .getPoint() not implemented.")}getPointAt(t,e){let i=this.getUtoTmapping(t);return this.getPoint(i,e)}getPoints(t=5){let e=[];for(let i=0;i<=t;i++)e.push(this.getPoint(i/t));return e}getSpacedPoints(t=5){let e=[];for(let i=0;i<=t;i++)e.push(this.getPointAt(i/t));return e}getLength(){let t=this.getLengths();return t[t.length-1]}getLengths(t=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===t+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let e=[],i,s=this.getPoint(0),r=0;e.push(0);for(let a=1;a<=t;a++)i=this.getPoint(a/t),r+=i.distanceTo(s),e.push(r),s=i;return this.cacheArcLengths=e,e}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(t,e=null){let i=this.getLengths(),s=0,r=i.length,a;e?a=e:a=t*i[r-1];let o=0,l=r-1,c;for(;o<=l;)if(s=Math.floor(o+(l-o)/2),c=i[s]-a,c<0)o=s+1;else if(c>0)l=s-1;else{l=s;break}if(s=l,i[s]===a)return s/(r-1);let h=i[s],u=i[s+1]-h,d=(a-h)/u;return(s+d)/(r-1)}getTangent(t,e){let s=t-1e-4,r=t+1e-4;s<0&&(s=0),r>1&&(r=1);let a=this.getPoint(s),o=this.getPoint(r),l=e||(a.isVector2?new xt:new z);return l.copy(o).sub(a).normalize(),l}getTangentAt(t,e){let i=this.getUtoTmapping(t);return this.getTangent(i,e)}computeFrenetFrames(t,e=!1){let i=new z,s=[],r=[],a=[],o=new z,l=new fe;for(let d=0;d<=t;d++){let p=d/t;s[d]=this.getTangentAt(p,new z)}r[0]=new z,a[0]=new z;let c=Number.MAX_VALUE,h=Math.abs(s[0].x),f=Math.abs(s[0].y),u=Math.abs(s[0].z);h<=c&&(c=h,i.set(1,0,0)),f<=c&&(c=f,i.set(0,1,0)),u<=c&&i.set(0,0,1),o.crossVectors(s[0],i).normalize(),r[0].crossVectors(s[0],o),a[0].crossVectors(s[0],r[0]);for(let d=1;d<=t;d++){if(r[d]=r[d-1].clone(),a[d]=a[d-1].clone(),o.crossVectors(s[d-1],s[d]),o.length()>Number.EPSILON){o.normalize();let p=Math.acos(le(s[d-1].dot(s[d]),-1,1));r[d].applyMatrix4(l.makeRotationAxis(o,p))}a[d].crossVectors(s[d],r[d])}if(e===!0){let d=Math.acos(le(r[0].dot(r[t]),-1,1));d/=t,s[0].dot(o.crossVectors(r[0],r[t]))>0&&(d=-d);for(let p=1;p<=t;p++)r[p].applyMatrix4(l.makeRotationAxis(s[p],d*p)),a[p].crossVectors(s[p],r[p])}return{tangents:s,normals:r,binormals:a}}clone(){return new this.constructor().copy(this)}copy(t){return this.arcLengthDivisions=t.arcLengthDivisions,this.cacheArcLengths=null,this}toJSON(){let t={metadata:{version:4.7,type:"Curve",generator:"Curve.toJSON"}};return t.arcLengthDivisions=this.arcLengthDivisions,t.type=this.type,t}fromJSON(t){return this.arcLengthDivisions=t.arcLengthDivisions,this.cacheArcLengths=null,this}},no=class extends oi{constructor(t=0,e=0,i=1,s=1,r=0,a=Math.PI*2,o=!1,l=0){super(),this.isEllipseCurve=!0,this.type="EllipseCurve",this.aX=t,this.aY=e,this.xRadius=i,this.yRadius=s,this.aStartAngle=r,this.aEndAngle=a,this.aClockwise=o,this.aRotation=l}getPoint(t,e=new xt){let i=e,s=Math.PI*2,r=this.aEndAngle-this.aStartAngle,a=Math.abs(r)<Number.EPSILON;for(;r<0;)r+=s;for(;r>s;)r-=s;r<Number.EPSILON&&(a?r=0:r=s),this.aClockwise===!0&&!a&&(r===s?r=-s:r=r-s);let o=this.aStartAngle+t*r,l=this.aX+this.xRadius*Math.cos(o),c=this.aY+this.yRadius*Math.sin(o);if(this.aRotation!==0){let h=Math.cos(this.aRotation),f=Math.sin(this.aRotation),u=l-this.aX,d=c-this.aY;l=u*h-d*f+this.aX,c=u*f+d*h+this.aY}return i.set(l,c)}copy(t){return super.copy(t),this.aX=t.aX,this.aY=t.aY,this.xRadius=t.xRadius,this.yRadius=t.yRadius,this.aStartAngle=t.aStartAngle,this.aEndAngle=t.aEndAngle,this.aClockwise=t.aClockwise,this.aRotation=t.aRotation,this}toJSON(){let t=super.toJSON();return t.aX=this.aX,t.aY=this.aY,t.xRadius=this.xRadius,t.yRadius=this.yRadius,t.aStartAngle=this.aStartAngle,t.aEndAngle=this.aEndAngle,t.aClockwise=this.aClockwise,t.aRotation=this.aRotation,t}fromJSON(t){return super.fromJSON(t),this.aX=t.aX,this.aY=t.aY,this.xRadius=t.xRadius,this.yRadius=t.yRadius,this.aStartAngle=t.aStartAngle,this.aEndAngle=t.aEndAngle,this.aClockwise=t.aClockwise,this.aRotation=t.aRotation,this}},Uh=class extends no{constructor(t,e,i,s,r,a){super(t,e,i,i,s,r,a),this.isArcCurve=!0,this.type="ArcCurve"}};function cp(){let n=0,t=0,e=0,i=0;function s(r,a,o,l){n=r,t=o,e=-3*r+3*a-2*o-l,i=2*r-2*a+o+l}return{initCatmullRom:function(r,a,o,l,c){s(a,o,c*(o-r),c*(l-a))},initNonuniformCatmullRom:function(r,a,o,l,c,h,f){let u=(a-r)/c-(o-r)/(c+h)+(o-a)/h,d=(o-a)/h-(l-a)/(h+f)+(l-o)/f;u*=h,d*=h,s(a,o,u,d)},calc:function(r){let a=r*r,o=a*r;return n+t*r+e*a+i*o}}}var O0=new z,z0=new z,wd=new cp,Sd=new cp,Td=new cp,Fh=class extends oi{constructor(t=[],e=!1,i="centripetal",s=.5){super(),this.isCatmullRomCurve3=!0,this.type="CatmullRomCurve3",this.points=t,this.closed=e,this.curveType=i,this.tension=s}getPoint(t,e=new z){let i=e,s=this.points,r=s.length,a=(r-(this.closed?0:1))*t,o=Math.floor(a),l=a-o;this.closed?o+=o>0?0:(Math.floor(Math.abs(o)/r)+1)*r:l===0&&o===r-1&&(o=r-2,l=1);let c,h;this.closed||o>0?c=s[(o-1)%r]:(z0.subVectors(s[0],s[1]).add(s[0]),c=z0);let f=s[o%r],u=s[(o+1)%r];if(this.closed||o+2<r?h=s[(o+2)%r]:(O0.subVectors(s[r-1],s[r-2]).add(s[r-1]),h=O0),this.curveType==="centripetal"||this.curveType==="chordal"){let d=this.curveType==="chordal"?.5:.25,p=Math.pow(c.distanceToSquared(f),d),y=Math.pow(f.distanceToSquared(u),d),g=Math.pow(u.distanceToSquared(h),d);y<1e-4&&(y=1),p<1e-4&&(p=y),g<1e-4&&(g=y),wd.initNonuniformCatmullRom(c.x,f.x,u.x,h.x,p,y,g),Sd.initNonuniformCatmullRom(c.y,f.y,u.y,h.y,p,y,g),Td.initNonuniformCatmullRom(c.z,f.z,u.z,h.z,p,y,g)}else this.curveType==="catmullrom"&&(wd.initCatmullRom(c.x,f.x,u.x,h.x,this.tension),Sd.initCatmullRom(c.y,f.y,u.y,h.y,this.tension),Td.initCatmullRom(c.z,f.z,u.z,h.z,this.tension));return i.set(wd.calc(l),Sd.calc(l),Td.calc(l)),i}copy(t){super.copy(t),this.points=[];for(let e=0,i=t.points.length;e<i;e++){let s=t.points[e];this.points.push(s.clone())}return this.closed=t.closed,this.curveType=t.curveType,this.tension=t.tension,this}toJSON(){let t=super.toJSON();t.points=[];for(let e=0,i=this.points.length;e<i;e++){let s=this.points[e];t.points.push(s.toArray())}return t.closed=this.closed,t.curveType=this.curveType,t.tension=this.tension,t}fromJSON(t){super.fromJSON(t),this.points=[];for(let e=0,i=t.points.length;e<i;e++){let s=t.points[e];this.points.push(new z().fromArray(s))}return this.closed=t.closed,this.curveType=t.curveType,this.tension=t.tension,this}};function k0(n,t,e,i,s){let r=(i-t)*.5,a=(s-e)*.5,o=n*n,l=n*o;return(2*e-2*i+r+a)*l+(-3*e+3*i-2*r-a)*o+r*n+e}function Zy(n,t){let e=1-n;return e*e*t}function Jy(n,t){return 2*(1-n)*n*t}function Ky(n,t){return n*n*t}function ol(n,t,e,i){return Zy(n,t)+Jy(n,e)+Ky(n,i)}function jy(n,t){let e=1-n;return e*e*e*t}function Qy(n,t){let e=1-n;return 3*e*e*n*t}function tv(n,t){return 3*(1-n)*n*n*t}function ev(n,t){return n*n*n*t}function ll(n,t,e,i,s){return jy(n,t)+Qy(n,e)+tv(n,i)+ev(n,s)}var bl=class extends oi{constructor(t=new xt,e=new xt,i=new xt,s=new xt){super(),this.isCubicBezierCurve=!0,this.type="CubicBezierCurve",this.v0=t,this.v1=e,this.v2=i,this.v3=s}getPoint(t,e=new xt){let i=e,s=this.v0,r=this.v1,a=this.v2,o=this.v3;return i.set(ll(t,s.x,r.x,a.x,o.x),ll(t,s.y,r.y,a.y,o.y)),i}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this.v3.copy(t.v3),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t.v3=this.v3.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this.v3.fromArray(t.v3),this}},Oh=class extends oi{constructor(t=new z,e=new z,i=new z,s=new z){super(),this.isCubicBezierCurve3=!0,this.type="CubicBezierCurve3",this.v0=t,this.v1=e,this.v2=i,this.v3=s}getPoint(t,e=new z){let i=e,s=this.v0,r=this.v1,a=this.v2,o=this.v3;return i.set(ll(t,s.x,r.x,a.x,o.x),ll(t,s.y,r.y,a.y,o.y),ll(t,s.z,r.z,a.z,o.z)),i}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this.v3.copy(t.v3),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t.v3=this.v3.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this.v3.fromArray(t.v3),this}},Ml=class extends oi{constructor(t=new xt,e=new xt){super(),this.isLineCurve=!0,this.type="LineCurve",this.v1=t,this.v2=e}getPoint(t,e=new xt){let i=e;return t===1?i.copy(this.v2):(i.copy(this.v2).sub(this.v1),i.multiplyScalar(t).add(this.v1)),i}getPointAt(t,e){return this.getPoint(t,e)}getTangent(t,e=new xt){return e.subVectors(this.v2,this.v1).normalize()}getTangentAt(t,e){return this.getTangent(t,e)}copy(t){return super.copy(t),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},zh=class extends oi{constructor(t=new z,e=new z){super(),this.isLineCurve3=!0,this.type="LineCurve3",this.v1=t,this.v2=e}getPoint(t,e=new z){let i=e;return t===1?i.copy(this.v2):(i.copy(this.v2).sub(this.v1),i.multiplyScalar(t).add(this.v1)),i}getPointAt(t,e){return this.getPoint(t,e)}getTangent(t,e=new z){return e.subVectors(this.v2,this.v1).normalize()}getTangentAt(t,e){return this.getTangent(t,e)}copy(t){return super.copy(t),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},wl=class extends oi{constructor(t=new xt,e=new xt,i=new xt){super(),this.isQuadraticBezierCurve=!0,this.type="QuadraticBezierCurve",this.v0=t,this.v1=e,this.v2=i}getPoint(t,e=new xt){let i=e,s=this.v0,r=this.v1,a=this.v2;return i.set(ol(t,s.x,r.x,a.x),ol(t,s.y,r.y,a.y)),i}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},kh=class extends oi{constructor(t=new z,e=new z,i=new z){super(),this.isQuadraticBezierCurve3=!0,this.type="QuadraticBezierCurve3",this.v0=t,this.v1=e,this.v2=i}getPoint(t,e=new z){let i=e,s=this.v0,r=this.v1,a=this.v2;return i.set(ol(t,s.x,r.x,a.x),ol(t,s.y,r.y,a.y),ol(t,s.z,r.z,a.z)),i}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},Sl=class extends oi{constructor(t=[]){super(),this.isSplineCurve=!0,this.type="SplineCurve",this.points=t}getPoint(t,e=new xt){let i=e,s=this.points,r=(s.length-1)*t,a=Math.floor(r),o=r-a,l=s[a===0?a:a-1],c=s[a],h=s[a>s.length-2?s.length-1:a+1],f=s[a>s.length-3?s.length-1:a+2];return i.set(k0(o,l.x,c.x,h.x,f.x),k0(o,l.y,c.y,h.y,f.y)),i}copy(t){super.copy(t),this.points=[];for(let e=0,i=t.points.length;e<i;e++){let s=t.points[e];this.points.push(s.clone())}return this}toJSON(){let t=super.toJSON();t.points=[];for(let e=0,i=this.points.length;e<i;e++){let s=this.points[e];t.points.push(s.toArray())}return t}fromJSON(t){super.fromJSON(t),this.points=[];for(let e=0,i=t.points.length;e<i;e++){let s=t.points[e];this.points.push(new xt().fromArray(s))}return this}},B0=Object.freeze({__proto__:null,ArcCurve:Uh,CatmullRomCurve3:Fh,CubicBezierCurve:bl,CubicBezierCurve3:Oh,EllipseCurve:no,LineCurve:Ml,LineCurve3:zh,QuadraticBezierCurve:wl,QuadraticBezierCurve3:kh,SplineCurve:Sl}),Bh=class extends oi{constructor(){super(),this.type="CurvePath",this.curves=[],this.autoClose=!1,this.cacheLengths=null}add(t){this.curves.push(t)}closePath(){let t=this.curves[0].getPoint(0),e=this.curves[this.curves.length-1].getPoint(1);if(!t.equals(e)){let i=t.isVector2===!0?"LineCurve":"LineCurve3";this.curves.push(new B0[i](e,t))}return this}getPoint(t,e){let i=t*this.getLength(),s=this.getCurveLengths(),r=0;for(;r<s.length;){if(s[r]>=i){let a=s[r]-i,o=this.curves[r],l=o.getLength(),c=l===0?0:1-a/l;return o.getPointAt(c,e)}r++}return null}getLength(){let t=this.getCurveLengths();return t[t.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let t=[],e=0;for(let i=0,s=this.curves.length;i<s;i++)e+=this.curves[i].getLength(),t.push(e);return this.cacheLengths=t,t}getSpacedPoints(t=40){let e=[];for(let i=0;i<=t;i++)e.push(this.getPoint(i/t));return this.autoClose&&e.push(e[0]),e}getPoints(t=12){let e=[],i;for(let s=0,r=this.curves;s<r.length;s++){let a=r[s],o=a.isEllipseCurve?t*2:a.isLineCurve||a.isLineCurve3?1:a.isSplineCurve?t*a.points.length:t,l=a.getPoints(o);for(let c=0;c<l.length;c++){let h=l[c];i&&i.equals(h)||(e.push(h),i=h)}}return this.autoClose&&e.length>1&&!e[e.length-1].equals(e[0])&&e.push(e[0]),e}copy(t){super.copy(t),this.curves=[];for(let e=0,i=t.curves.length;e<i;e++){let s=t.curves[e];this.curves.push(s.clone())}return this.autoClose=t.autoClose,this.cacheLengths=null,this}toJSON(){let t=super.toJSON();t.autoClose=this.autoClose,t.curves=[];for(let e=0,i=this.curves.length;e<i;e++){let s=this.curves[e];t.curves.push(s.toJSON())}return t}fromJSON(t){super.fromJSON(t),this.autoClose=t.autoClose,this.curves=[];for(let e=0,i=t.curves.length;e<i;e++){let s=t.curves[e];this.curves.push(new B0[s.type]().fromJSON(s))}return this.cacheLengths=null,this}},Tl=class extends Bh{constructor(t){super(),this.type="Path",this.currentPoint=new xt,t&&this.setFromPoints(t)}setFromPoints(t){this.moveTo(t[0].x,t[0].y);for(let e=1,i=t.length;e<i;e++)this.lineTo(t[e].x,t[e].y);return this}moveTo(t,e){return this.currentPoint.set(t,e),this}lineTo(t,e){let i=new Ml(this.currentPoint.clone(),new xt(t,e));return this.curves.push(i),this.currentPoint.set(t,e),this}quadraticCurveTo(t,e,i,s){let r=new wl(this.currentPoint.clone(),new xt(t,e),new xt(i,s));return this.curves.push(r),this.currentPoint.set(i,s),this}bezierCurveTo(t,e,i,s,r,a){let o=new bl(this.currentPoint.clone(),new xt(t,e),new xt(i,s),new xt(r,a));return this.curves.push(o),this.currentPoint.set(r,a),this}splineThru(t){let e=[this.currentPoint.clone()].concat(t),i=new Sl(e);return this.curves.push(i),this.currentPoint.copy(t[t.length-1]),this}arc(t,e,i,s,r,a){let o=this.currentPoint.x,l=this.currentPoint.y;return this.absarc(t+o,e+l,i,s,r,a),this}absarc(t,e,i,s,r,a){return this.absellipse(t,e,i,i,s,r,a),this}ellipse(t,e,i,s,r,a,o,l){let c=this.currentPoint.x,h=this.currentPoint.y;return this.absellipse(t+c,e+h,i,s,r,a,o,l),this}absellipse(t,e,i,s,r,a,o,l){let c=new no(t,e,i,s,r,a,o,l);if(this.curves.length>0){let f=c.getPoint(0);f.equals(this.currentPoint)||this.lineTo(f.x,f.y)}this.curves.push(c);let h=c.getPoint(1);return this.currentPoint.copy(h),this}copy(t){return super.copy(t),this.currentPoint.copy(t.currentPoint),this}toJSON(){let t=super.toJSON();return t.currentPoint=this.currentPoint.toArray(),t}fromJSON(t){return super.fromJSON(t),this.currentPoint.fromArray(t.currentPoint),this}},Hr=class extends Tl{constructor(t){super(t),this.uuid=uo(),this.type="Shape",this.holes=[]}getPointsHoles(t){let e=[];for(let i=0,s=this.holes.length;i<s;i++)e[i]=this.holes[i].getPoints(t);return e}extractPoints(t){return{shape:this.getPoints(t),holes:this.getPointsHoles(t)}}copy(t){super.copy(t),this.holes=[];for(let e=0,i=t.holes.length;e<i;e++){let s=t.holes[e];this.holes.push(s.clone())}return this}toJSON(){let t=super.toJSON();t.uuid=this.uuid,t.holes=[];for(let e=0,i=this.holes.length;e<i;e++){let s=this.holes[e];t.holes.push(s.toJSON())}return t}fromJSON(t){super.fromJSON(t),this.uuid=t.uuid,this.holes=[];for(let e=0,i=t.holes.length;e<i;e++){let s=t.holes[e];this.holes.push(new Tl().fromJSON(s))}return this}};function nv(n,t,e=2){let i=t&&t.length,s=i?t[0]*e:n.length,r=Ug(n,0,s,e,!0),a=[];if(!r||r.next===r.prev)return a;let o,l,c;if(i&&(r=ov(n,t,r,e)),n.length>80*e){o=n[0],l=n[1];let h=o,f=l;for(let u=e;u<s;u+=e){let d=n[u],p=n[u+1];d<o&&(o=d),p<l&&(l=p),d>h&&(h=d),p>f&&(f=p)}c=Math.max(h-o,f-l),c=c!==0?32767/c:0}return El(r,a,e,o,l,c,0),a}function Ug(n,t,e,i,s){let r;if(s===yv(n,t,e,i)>0)for(let a=t;a<e;a+=i)r=H0(a/i|0,n[a],n[a+1],r);else for(let a=e-i;a>=t;a-=i)r=H0(a/i|0,n[a],n[a+1],r);return r&&io(r,r.next)&&(Rl(r),r=r.next),r}function Gr(n,t){if(!n)return n;t||(t=n);let e=n,i;do if(i=!1,!e.steiner&&(io(e,e.next)||Xe(e.prev,e,e.next)===0)){if(Rl(e),e=t=e.prev,e===e.next)break;i=!0}else e=e.next;while(i||e!==t);return t}function El(n,t,e,i,s,r,a){if(!n)return;!a&&r&&uv(n,i,s,r);let o=n;for(;n.prev!==n.next;){let l=n.prev,c=n.next;if(r?sv(n,i,s,r):iv(n)){t.push(l.i,n.i,c.i),Rl(n),n=c.next,o=c.next;continue}if(n=c,n===o){a?a===1?(n=rv(Gr(n),t),El(n,t,e,i,s,r,2)):a===2&&av(n,t,e,i,s,r):El(Gr(n),t,e,i,s,r,1);break}}}function iv(n){let t=n.prev,e=n,i=n.next;if(Xe(t,e,i)>=0)return!1;let s=t.x,r=e.x,a=i.x,o=t.y,l=e.y,c=i.y,h=Math.min(s,r,a),f=Math.min(o,l,c),u=Math.max(s,r,a),d=Math.max(o,l,c),p=i.next;for(;p!==t;){if(p.x>=h&&p.x<=u&&p.y>=f&&p.y<=d&&al(s,o,r,l,a,c,p.x,p.y)&&Xe(p.prev,p,p.next)>=0)return!1;p=p.next}return!0}function sv(n,t,e,i){let s=n.prev,r=n,a=n.next;if(Xe(s,r,a)>=0)return!1;let o=s.x,l=r.x,c=a.x,h=s.y,f=r.y,u=a.y,d=Math.min(o,l,c),p=Math.min(h,f,u),y=Math.max(o,l,c),g=Math.max(h,f,u),x=Pd(d,p,t,e,i),b=Pd(y,g,t,e,i),T=n.prevZ,v=n.nextZ;for(;T&&T.z>=x&&v&&v.z<=b;){if(T.x>=d&&T.x<=y&&T.y>=p&&T.y<=g&&T!==s&&T!==a&&al(o,h,l,f,c,u,T.x,T.y)&&Xe(T.prev,T,T.next)>=0||(T=T.prevZ,v.x>=d&&v.x<=y&&v.y>=p&&v.y<=g&&v!==s&&v!==a&&al(o,h,l,f,c,u,v.x,v.y)&&Xe(v.prev,v,v.next)>=0))return!1;v=v.nextZ}for(;T&&T.z>=x;){if(T.x>=d&&T.x<=y&&T.y>=p&&T.y<=g&&T!==s&&T!==a&&al(o,h,l,f,c,u,T.x,T.y)&&Xe(T.prev,T,T.next)>=0)return!1;T=T.prevZ}for(;v&&v.z<=b;){if(v.x>=d&&v.x<=y&&v.y>=p&&v.y<=g&&v!==s&&v!==a&&al(o,h,l,f,c,u,v.x,v.y)&&Xe(v.prev,v,v.next)>=0)return!1;v=v.nextZ}return!0}function rv(n,t){let e=n;do{let i=e.prev,s=e.next.next;!io(i,s)&&Og(i,e,e.next,s)&&Al(i,s)&&Al(s,i)&&(t.push(i.i,e.i,s.i),Rl(e),Rl(e.next),e=n=s),e=e.next}while(e!==n);return Gr(e)}function av(n,t,e,i,s,r){let a=n;do{let o=a.next.next;for(;o!==a.prev;){if(a.i!==o.i&&mv(a,o)){let l=zg(a,o);a=Gr(a,a.next),l=Gr(l,l.next),El(a,t,e,i,s,r,0),El(l,t,e,i,s,r,0);return}o=o.next}a=a.next}while(a!==n)}function ov(n,t,e,i){let s=[];for(let r=0,a=t.length;r<a;r++){let o=t[r]*i,l=r<a-1?t[r+1]*i:n.length,c=Ug(n,o,l,i,!1);c===c.next&&(c.steiner=!0),s.push(pv(c))}s.sort(lv);for(let r=0;r<s.length;r++)e=cv(s[r],e);return e}function lv(n,t){let e=n.x-t.x;if(e===0&&(e=n.y-t.y,e===0)){let i=(n.next.y-n.y)/(n.next.x-n.x),s=(t.next.y-t.y)/(t.next.x-t.x);e=i-s}return e}function cv(n,t){let e=hv(n,t);if(!e)return t;let i=zg(e,n);return Gr(i,i.next),Gr(e,e.next)}function hv(n,t){let e=t,i=n.x,s=n.y,r=-1/0,a;if(io(n,e))return e;do{if(io(n,e.next))return e.next;if(s<=e.y&&s>=e.next.y&&e.next.y!==e.y){let f=e.x+(s-e.y)*(e.next.x-e.x)/(e.next.y-e.y);if(f<=i&&f>r&&(r=f,a=e.x<e.next.x?e:e.next,f===i))return a}e=e.next}while(e!==t);if(!a)return null;let o=a,l=a.x,c=a.y,h=1/0;e=a;do{if(i>=e.x&&e.x>=l&&i!==e.x&&Fg(s<c?i:r,s,l,c,s<c?r:i,s,e.x,e.y)){let f=Math.abs(s-e.y)/(i-e.x);Al(e,n)&&(f<h||f===h&&(e.x>a.x||e.x===a.x&&fv(a,e)))&&(a=e,h=f)}e=e.next}while(e!==o);return a}function fv(n,t){return Xe(n.prev,n,t.prev)<0&&Xe(t.next,n,n.next)<0}function uv(n,t,e,i){let s=n;do s.z===0&&(s.z=Pd(s.x,s.y,t,e,i)),s.prevZ=s.prev,s.nextZ=s.next,s=s.next;while(s!==n);s.prevZ.nextZ=null,s.prevZ=null,dv(s)}function dv(n){let t,e=1;do{let i=n,s;n=null;let r=null;for(t=0;i;){t++;let a=i,o=0;for(let c=0;c<e&&(o++,a=a.nextZ,!!a);c++);let l=e;for(;o>0||l>0&&a;)o!==0&&(l===0||!a||i.z<=a.z)?(s=i,i=i.nextZ,o--):(s=a,a=a.nextZ,l--),r?r.nextZ=s:n=s,s.prevZ=r,r=s;i=a}r.nextZ=null,e*=2}while(t>1);return n}function Pd(n,t,e,i,s){return n=(n-e)*s|0,t=(t-i)*s|0,n=(n|n<<8)&16711935,n=(n|n<<4)&252645135,n=(n|n<<2)&858993459,n=(n|n<<1)&1431655765,t=(t|t<<8)&16711935,t=(t|t<<4)&252645135,t=(t|t<<2)&858993459,t=(t|t<<1)&1431655765,n|t<<1}function pv(n){let t=n,e=n;do(t.x<e.x||t.x===e.x&&t.y<e.y)&&(e=t),t=t.next;while(t!==n);return e}function Fg(n,t,e,i,s,r,a,o){return(s-a)*(t-o)>=(n-a)*(r-o)&&(n-a)*(i-o)>=(e-a)*(t-o)&&(e-a)*(r-o)>=(s-a)*(i-o)}function al(n,t,e,i,s,r,a,o){return!(n===a&&t===o)&&Fg(n,t,e,i,s,r,a,o)}function mv(n,t){return n.next.i!==t.i&&n.prev.i!==t.i&&!gv(n,t)&&(Al(n,t)&&Al(t,n)&&xv(n,t)&&(Xe(n.prev,n,t.prev)||Xe(n,t.prev,t))||io(n,t)&&Xe(n.prev,n,n.next)>0&&Xe(t.prev,t,t.next)>0)}function Xe(n,t,e){return(t.y-n.y)*(e.x-t.x)-(t.x-n.x)*(e.y-t.y)}function io(n,t){return n.x===t.x&&n.y===t.y}function Og(n,t,e,i){let s=ch(Xe(n,t,e)),r=ch(Xe(n,t,i)),a=ch(Xe(e,i,n)),o=ch(Xe(e,i,t));return!!(s!==r&&a!==o||s===0&&lh(n,e,t)||r===0&&lh(n,i,t)||a===0&&lh(e,n,i)||o===0&&lh(e,t,i))}function lh(n,t,e){return t.x<=Math.max(n.x,e.x)&&t.x>=Math.min(n.x,e.x)&&t.y<=Math.max(n.y,e.y)&&t.y>=Math.min(n.y,e.y)}function ch(n){return n>0?1:n<0?-1:0}function gv(n,t){let e=n;do{if(e.i!==n.i&&e.next.i!==n.i&&e.i!==t.i&&e.next.i!==t.i&&Og(e,e.next,n,t))return!0;e=e.next}while(e!==n);return!1}function Al(n,t){return Xe(n.prev,n,n.next)<0?Xe(n,t,n.next)>=0&&Xe(n,n.prev,t)>=0:Xe(n,t,n.prev)<0||Xe(n,n.next,t)<0}function xv(n,t){let e=n,i=!1,s=(n.x+t.x)/2,r=(n.y+t.y)/2;do e.y>r!=e.next.y>r&&e.next.y!==e.y&&s<(e.next.x-e.x)*(r-e.y)/(e.next.y-e.y)+e.x&&(i=!i),e=e.next;while(e!==n);return i}function zg(n,t){let e=Ld(n.i,n.x,n.y),i=Ld(t.i,t.x,t.y),s=n.next,r=t.prev;return n.next=t,t.prev=n,e.next=s,s.prev=e,i.next=e,e.prev=i,r.next=i,i.prev=r,i}function H0(n,t,e,i){let s=Ld(n,t,e);return i?(s.next=i.next,s.prev=i,i.next.prev=s,i.next=s):(s.prev=s,s.next=s),s}function Rl(n){n.next.prev=n.prev,n.prev.next=n.next,n.prevZ&&(n.prevZ.nextZ=n.nextZ),n.nextZ&&(n.nextZ.prevZ=n.prevZ)}function Ld(n,t,e){return{i:n,x:t,y:e,prev:null,next:null,z:0,prevZ:null,nextZ:null,steiner:!1}}function yv(n,t,e,i){let s=0;for(let r=t,a=e-i;r<e;r+=i)s+=(n[a]-n[r])*(n[r+1]+n[a+1]),a=r;return s}var Dd=class{static triangulate(t,e,i=2){return nv(t,e,i)}},Wa=class n{static area(t){let e=t.length,i=0;for(let s=e-1,r=0;r<e;s=r++)i+=t[s].x*t[r].y-t[r].x*t[s].y;return i*.5}static isClockWise(t){return n.area(t)<0}static triangulateShape(t,e){let i=[],s=[],r=[];G0(t),V0(i,t);let a=t.length;e.forEach(G0);for(let l=0;l<e.length;l++)s.push(a),a+=e[l].length,V0(i,e[l]);let o=Dd.triangulate(i,s);for(let l=0;l<o.length;l+=3)r.push(o.slice(l,l+3));return r}};function G0(n){let t=n.length;t>2&&n[t-1].equals(n[0])&&n.pop()}function V0(n,t){for(let e=0;e<t.length;e++)n.push(t[e].x),n.push(t[e].y)}var Vr=class n extends Nh{constructor(t=1,e=0){let i=(1+Math.sqrt(5))/2,s=[-1,i,0,1,i,0,-1,-i,0,1,-i,0,0,-1,i,0,1,i,0,-1,-i,0,1,-i,i,0,-1,i,0,1,-i,0,-1,-i,0,1],r=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];super(s,r,t,e),this.type="IcosahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new n(t.radius,t.detail)}},Cl=class n extends We{constructor(t=[new xt(0,-.5),new xt(.5,0),new xt(0,.5)],e=12,i=0,s=Math.PI*2){super(),this.type="LatheGeometry",this.parameters={points:t,segments:e,phiStart:i,phiLength:s},e=Math.floor(e),s=le(s,0,Math.PI*2);let r=[],a=[],o=[],l=[],c=[],h=1/e,f=new z,u=new xt,d=new z,p=new z,y=new z,g=0,x=0;for(let b=0;b<=t.length-1;b++)switch(b){case 0:g=t[b+1].x-t[b].x,x=t[b+1].y-t[b].y,d.x=x*1,d.y=-g,d.z=x*0,y.copy(d),d.normalize(),l.push(d.x,d.y,d.z);break;case t.length-1:y.normalize(),l.push(y.x,y.y,y.z);break;default:g=t[b+1].x-t[b].x,x=t[b+1].y-t[b].y,d.x=x*1,d.y=-g,d.z=x*0,p.copy(d),d.x+=y.x,d.y+=y.y,d.z+=y.z,d.normalize(),l.push(d.x,d.y,d.z),y.copy(p)}for(let b=0;b<=e;b++){let T=i+b*h*s,v=Math.sin(T),w=Math.cos(T);for(let _=0;_<=t.length-1;_++){f.x=t[_].x*v,f.y=t[_].y,f.z=t[_].x*w,a.push(f.x,f.y,f.z),u.x=b/e,u.y=_/(t.length-1),o.push(u.x,u.y);let m=l[3*_+0]*v,M=l[3*_+1],I=l[3*_+0]*w;c.push(m,M,I)}}for(let b=0;b<e;b++)for(let T=0;T<t.length-1;T++){let v=T+b*t.length,w=v,_=v+t.length,m=v+t.length+1,M=v+1;r.push(w,_,M),r.push(m,M,_)}this.setIndex(r),this.setAttribute("position",new Qt(a,3)),this.setAttribute("uv",new Qt(o,2)),this.setAttribute("normal",new Qt(c,3))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new n(t.points,t.segments,t.phiStart,t.phiLength)}};var li=class n extends We{constructor(t=1,e=1,i=1,s=1){super(),this.type="PlaneGeometry",this.parameters={width:t,height:e,widthSegments:i,heightSegments:s};let r=t/2,a=e/2,o=Math.floor(i),l=Math.floor(s),c=o+1,h=l+1,f=t/o,u=e/l,d=[],p=[],y=[],g=[];for(let x=0;x<h;x++){let b=x*u-a;for(let T=0;T<c;T++){let v=T*f-r;p.push(v,-b,0),y.push(0,0,1),g.push(T/o),g.push(1-x/l)}}for(let x=0;x<l;x++)for(let b=0;b<o;b++){let T=b+c*x,v=b+c*(x+1),w=b+1+c*(x+1),_=b+1+c*x;d.push(T,v,_),d.push(v,w,_)}this.setIndex(d),this.setAttribute("position",new Qt(p,3)),this.setAttribute("normal",new Qt(y,3)),this.setAttribute("uv",new Qt(g,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new n(t.width,t.height,t.widthSegments,t.heightSegments)}},Ei=class n extends We{constructor(t=.5,e=1,i=32,s=1,r=0,a=Math.PI*2){super(),this.type="RingGeometry",this.parameters={innerRadius:t,outerRadius:e,thetaSegments:i,phiSegments:s,thetaStart:r,thetaLength:a},i=Math.max(3,i),s=Math.max(1,s);let o=[],l=[],c=[],h=[],f=t,u=(e-t)/s,d=new z,p=new xt;for(let y=0;y<=s;y++){for(let g=0;g<=i;g++){let x=r+g/i*a;d.x=f*Math.cos(x),d.y=f*Math.sin(x),l.push(d.x,d.y,d.z),c.push(0,0,1),p.x=(d.x/e+1)/2,p.y=(d.y/e+1)/2,h.push(p.x,p.y)}f+=u}for(let y=0;y<s;y++){let g=y*(i+1);for(let x=0;x<i;x++){let b=x+g,T=b,v=b+i+1,w=b+i+2,_=b+1;o.push(T,v,_),o.push(v,w,_)}}this.setIndex(o),this.setAttribute("position",new Qt(l,3)),this.setAttribute("normal",new Qt(c,3)),this.setAttribute("uv",new Qt(h,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new n(t.innerRadius,t.outerRadius,t.thetaSegments,t.phiSegments,t.thetaStart,t.thetaLength)}},so=class n extends We{constructor(t=new Hr([new xt(0,.5),new xt(-.5,-.5),new xt(.5,-.5)]),e=12){super(),this.type="ShapeGeometry",this.parameters={shapes:t,curveSegments:e};let i=[],s=[],r=[],a=[],o=0,l=0;if(Array.isArray(t)===!1)c(t);else for(let h=0;h<t.length;h++)c(t[h]),this.addGroup(o,l,h),o+=l,l=0;this.setIndex(i),this.setAttribute("position",new Qt(s,3)),this.setAttribute("normal",new Qt(r,3)),this.setAttribute("uv",new Qt(a,2));function c(h){let f=s.length/3,u=h.extractPoints(e),d=u.shape,p=u.holes;Wa.isClockWise(d)===!1&&(d=d.reverse());for(let g=0,x=p.length;g<x;g++){let b=p[g];Wa.isClockWise(b)===!0&&(p[g]=b.reverse())}let y=Wa.triangulateShape(d,p);for(let g=0,x=p.length;g<x;g++){let b=p[g];d=d.concat(b)}for(let g=0,x=d.length;g<x;g++){let b=d[g];s.push(b.x,b.y,0),r.push(0,0,1),a.push(b.x,b.y)}for(let g=0,x=y.length;g<x;g++){let b=y[g],T=b[0]+f,v=b[1]+f,w=b[2]+f;i.push(T,v,w),l+=3}}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}toJSON(){let t=super.toJSON(),e=this.parameters.shapes;return vv(e,t)}static fromJSON(t,e){let i=[];for(let s=0,r=t.shapes.length;s<r;s++){let a=e[t.shapes[s]];i.push(a)}return new n(i,t.curveSegments)}};function vv(n,t){if(t.shapes=[],Array.isArray(n))for(let e=0,i=n.length;e<i;e++){let s=n[e];t.shapes.push(s.uuid)}else t.shapes.push(n.uuid);return t}var ze=class n extends We{constructor(t=1,e=32,i=16,s=0,r=Math.PI*2,a=0,o=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:t,widthSegments:e,heightSegments:i,phiStart:s,phiLength:r,thetaStart:a,thetaLength:o},e=Math.max(3,Math.floor(e)),i=Math.max(2,Math.floor(i));let l=Math.min(a+o,Math.PI),c=0,h=[],f=new z,u=new z,d=[],p=[],y=[],g=[];for(let x=0;x<=i;x++){let b=[],T=x/i,v=a+T*o,w=t*Math.cos(v),_=Math.sqrt(t*t-w*w),m=0;x===0&&a===0?m=.5/e:x===i&&l===Math.PI&&(m=-.5/e);for(let M=0;M<=e;M++){let I=M/e,R=s+I*r;f.x=-_*Math.cos(R),f.y=w,f.z=_*Math.sin(R),p.push(f.x,f.y,f.z),u.copy(f).normalize(),y.push(u.x,u.y,u.z),g.push(I+m,1-T),b.push(c++)}h.push(b)}for(let x=0;x<i;x++)for(let b=0;b<e;b++){let T=h[x][b+1],v=h[x][b],w=h[x+1][b],_=h[x+1][b+1];(x!==0||a>0)&&d.push(T,v,_),(x!==i-1||l<Math.PI)&&d.push(v,w,_)}this.setIndex(d),this.setAttribute("position",new Qt(p,3)),this.setAttribute("normal",new Qt(y,3)),this.setAttribute("uv",new Qt(g,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new n(t.radius,t.widthSegments,t.heightSegments,t.phiStart,t.phiLength,t.thetaStart,t.thetaLength)}};var Sn=class n extends We{constructor(t=1,e=.4,i=12,s=48,r=Math.PI*2,a=0,o=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:t,tube:e,radialSegments:i,tubularSegments:s,arc:r,thetaStart:a,thetaLength:o},i=Math.floor(i),s=Math.floor(s);let l=[],c=[],h=[],f=[],u=new z,d=new z,p=new z;for(let y=0;y<=i;y++){let g=a+y/i*o;for(let x=0;x<=s;x++){let b=x/s*r;d.x=(t+e*Math.cos(g))*Math.cos(b),d.y=(t+e*Math.cos(g))*Math.sin(b),d.z=e*Math.sin(g),c.push(d.x,d.y,d.z),u.x=t*Math.cos(b),u.y=t*Math.sin(b),p.subVectors(d,u).normalize(),h.push(p.x,p.y,p.z),f.push(x/s),f.push(y/i)}}for(let y=1;y<=i;y++)for(let g=1;g<=s;g++){let x=(s+1)*y+g-1,b=(s+1)*(y-1)+g-1,T=(s+1)*(y-1)+g,v=(s+1)*y+g;l.push(x,b,v),l.push(b,T,v)}this.setIndex(l),this.setAttribute("position",new Qt(c,3)),this.setAttribute("normal",new Qt(h,3)),this.setAttribute("uv",new Qt(f,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new n(t.radius,t.tube,t.radialSegments,t.tubularSegments,t.arc,t.thetaStart,t.thetaLength)}};function Jr(n){let t={};for(let e in n){t[e]={};for(let i in n[e]){let s=n[e][i];if(W0(s))s.isRenderTargetTexture?(Bt("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),t[e][i]=null):t[e][i]=s.clone();else if(Array.isArray(s))if(W0(s[0])){let r=[];for(let a=0,o=s.length;a<o;a++)r[a]=s[a].clone();t[e][i]=r}else t[e][i]=s.slice();else t[e][i]=s}}return t}function Nn(n){let t={};for(let e=0;e<n.length;e++){let i=Jr(n[e]);for(let s in i)t[s]=i[s]}return t}function W0(n){return n&&(n.isColor||n.isMatrix3||n.isMatrix4||n.isVector2||n.isVector3||n.isVector4||n.isTexture||n.isQuaternion)}function _v(n){let t=[];for(let e=0;e<n.length;e++)t.push(n[e].clone());return t}function hp(n){let t=n.getRenderTarget();return t===null?n.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:me.workingColorSpace}var kg={clone:Jr,merge:Nn},bv=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,Mv=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,ci=class extends Ps{constructor(t){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=bv,this.fragmentShader=Mv,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,t!==void 0&&this.setValues(t)}copy(t){return super.copy(t),this.fragmentShader=t.fragmentShader,this.vertexShader=t.vertexShader,this.uniforms=Jr(t.uniforms),this.uniformsGroups=_v(t.uniformsGroups),this.defines=Object.assign({},t.defines),this.linewidth=t.linewidth,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.fog=t.fog,this.lights=t.lights,this.clipping=t.clipping,this.extensions=Object.assign({},t.extensions),this.glslVersion=t.glslVersion,this.defaultAttributeValues=Object.assign({},t.defaultAttributeValues),this.index0AttributeName=t.index0AttributeName,this.uniformsNeedUpdate=t.uniformsNeedUpdate,this}toJSON(t){let e=super.toJSON(t);e.glslVersion=this.glslVersion,e.uniforms={};for(let s in this.uniforms){let a=this.uniforms[s].value;a&&a.isTexture?e.uniforms[s]={type:"t",value:a.toJSON(t).uuid}:a&&a.isColor?e.uniforms[s]={type:"c",value:a.getHex()}:a&&a.isVector2?e.uniforms[s]={type:"v2",value:a.toArray()}:a&&a.isVector3?e.uniforms[s]={type:"v3",value:a.toArray()}:a&&a.isVector4?e.uniforms[s]={type:"v4",value:a.toArray()}:a&&a.isMatrix3?e.uniforms[s]={type:"m3",value:a.toArray()}:a&&a.isMatrix4?e.uniforms[s]={type:"m4",value:a.toArray()}:e.uniforms[s]={value:a}}Object.keys(this.defines).length>0&&(e.defines=this.defines),e.vertexShader=this.vertexShader,e.fragmentShader=this.fragmentShader,e.lights=this.lights,e.clipping=this.clipping;let i={};for(let s in this.extensions)this.extensions[s]===!0&&(i[s]=!0);return Object.keys(i).length>0&&(e.extensions=i),e}fromJSON(t,e){if(super.fromJSON(t,e),t.uniforms!==void 0)for(let i in t.uniforms){let s=t.uniforms[i];switch(this.uniforms[i]={},s.type){case"t":this.uniforms[i].value=e[s.value]||null;break;case"c":this.uniforms[i].value=new Ft().setHex(s.value);break;case"v2":this.uniforms[i].value=new xt().fromArray(s.value);break;case"v3":this.uniforms[i].value=new z().fromArray(s.value);break;case"v4":this.uniforms[i].value=new Le().fromArray(s.value);break;case"m3":this.uniforms[i].value=new Jt().fromArray(s.value);break;case"m4":this.uniforms[i].value=new fe().fromArray(s.value);break;default:this.uniforms[i].value=s.value}}if(t.defines!==void 0&&(this.defines=t.defines),t.vertexShader!==void 0&&(this.vertexShader=t.vertexShader),t.fragmentShader!==void 0&&(this.fragmentShader=t.fragmentShader),t.glslVersion!==void 0&&(this.glslVersion=t.glslVersion),t.extensions!==void 0)for(let i in t.extensions)this.extensions[i]=t.extensions[i];return t.lights!==void 0&&(this.lights=t.lights),t.clipping!==void 0&&(this.clipping=t.clipping),this}},Hh=class extends ci{constructor(t){super(t),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}},Gn=class extends Ps{constructor(t){super(),this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new Ft(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Ft(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Vf,this.normalScale=new xt(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Yn,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.defines={STANDARD:""},this.color.copy(t.color),this.roughness=t.roughness,this.metalness=t.metalness,this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.emissive.copy(t.emissive),this.emissiveMap=t.emissiveMap,this.emissiveIntensity=t.emissiveIntensity,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.roughnessMap=t.roughnessMap,this.metalnessMap=t.metalnessMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.envMapIntensity=t.envMapIntensity,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.flatShading=t.flatShading,this.fog=t.fog,this}};var Gh=class extends Ps{constructor(t){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=bg,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(t)}copy(t){return super.copy(t),this.depthPacking=t.depthPacking,this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this}},Vh=class extends Ps{constructor(t){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(t)}copy(t){return super.copy(t),this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this}};function Ba(n,t){return!n||n.constructor===t?n:typeof t.BYTES_PER_ELEMENT=="number"?new t(n):Array.prototype.slice.call(n)}function hh(n){return n!==void 0&&n.inTangents!==void 0&&n.outTangents!==void 0}var or=class{constructor(t,e,i,s){this.parameterPositions=t,this._cachedIndex=0,this.resultBuffer=s!==void 0?s:new e.constructor(i),this.sampleValues=e,this.valueSize=i,this.settings=null,this.DefaultSettings_={}}evaluate(t){let e=this.parameterPositions,i=this._cachedIndex,s=e[i],r=e[i-1];n:{t:{let a;e:{i:if(!(t<s)){for(let o=i+2;;){if(s===void 0){if(t<r)break i;return i=e.length,this._cachedIndex=i,this.copySampleValue_(i-1)}if(i===o)break;if(r=s,s=e[++i],t<s)break t}a=e.length;break e}if(!(t>=r)){let o=e[1];t<o&&(i=2,r=o);for(let l=i-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===l)break;if(s=r,r=e[--i-1],t>=r)break t}a=i,i=0;break e}break n}for(;i<a;){let o=i+a>>>1;t<e[o]?a=o:i=o+1}if(s=e[i],r=e[i-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(s===void 0)return i=e.length,this._cachedIndex=i,this.copySampleValue_(i-1)}this._cachedIndex=i,this.intervalChanged_(i,r,s)}return this.interpolate_(i,r,t,s)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(t){let e=this.resultBuffer,i=this.sampleValues,s=this.valueSize,r=t*s;for(let a=0;a!==s;++a)e[a]=i[r+a];return e}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},Wh=class extends or{constructor(t,e,i,s){super(t,e,i,s),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:Rd,endingEnd:Rd}}intervalChanged_(t,e,i){let s=this.parameterPositions,r=t-2,a=t+1,o=s[r],l=s[a];if(o===void 0)switch(this.getSettings_().endingStart){case Cd:r=t,o=2*e-i;break;case Id:r=s.length-2,o=e+s[r]-s[r+1];break;default:r=t,o=i}if(l===void 0)switch(this.getSettings_().endingEnd){case Cd:a=t,l=2*i-e;break;case Id:a=1,l=i+s[1]-s[0];break;default:a=t-1,l=e}let c=(i-e)*.5,h=this.valueSize;this._weightPrev=c/(e-o),this._weightNext=c/(l-i),this._offsetPrev=r*h,this._offsetNext=a*h}interpolate_(t,e,i,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=this._offsetPrev,f=this._offsetNext,u=this._weightPrev,d=this._weightNext,p=(i-e)/(s-e),y=p*p,g=y*p,x=-u*g+2*u*y-u*p,b=(1+u)*g+(-1.5-2*u)*y+(-.5+u)*p+1,T=(-1-d)*g+(1.5+d)*y+.5*p,v=d*g-d*y;for(let w=0;w!==o;++w)r[w]=x*a[h+w]+b*a[c+w]+T*a[l+w]+v*a[f+w];return r}},$h=class extends or{constructor(t,e,i,s){super(t,e,i,s)}interpolate_(t,e,i,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=(i-e)/(s-e),f=1-h;for(let u=0;u!==o;++u)r[u]=a[c+u]*f+a[l+u]*h;return r}},Xh=class extends or{constructor(t,e,i,s){super(t,e,i,s)}interpolate_(t){return this.copySampleValue_(t-1)}},qh=class extends or{interpolate_(t,e,i,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=this.inTangents,f=this.outTangents;if(!h||!f){let p=(i-e)/(s-e),y=1-p;for(let g=0;g!==o;++g)r[g]=a[c+g]*y+a[l+g]*p;return r}let u=o*2,d=t-1;for(let p=0;p!==o;++p){let y=a[c+p],g=a[l+p],x=d*u+p*2,b=f[x],T=f[x+1],v=t*u+p*2,w=h[v],_=h[v+1],m=Sv(i,e,b,w,s);r[p]=Bg(m,y,T,_,g)}return r}};function Bg(n,t,e,i,s){let r=1-n;return r*r*r*t+3*r*r*n*e+3*r*n*n*i+n*n*n*s}function wv(n,t,e,i,s){let r=1-n;return 3*r*r*(e-t)+6*r*n*(i-e)+3*n*n*(s-i)}function Sv(n,t,e,i,s){let r=(n-t)/(s-t);for(let a=0;a<8;a++){let o=Bg(r,t,e,i,s)-n;if(Math.abs(o)<1e-10)break;let l=wv(r,t,e,i,s);if(Math.abs(l)<1e-10)break;r=Math.max(0,Math.min(1,r-o/l))}return r}var hi=class{constructor(t,e,i,s){if(t===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(e===void 0||e.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+t);this.name=t,this.times=Ba(e,this.TimeBufferType),this.values=Ba(i,this.ValueBufferType),this.setInterpolation(s||this.DefaultInterpolation)}static toJSON(t){let e=t.constructor,i;if(e.toJSON!==this.toJSON)i=e.toJSON(t);else{i={name:t.name,times:Ba(t.times,Array),values:Ba(t.values,Array)};let s=t.getInterpolation();s!==t.DefaultInterpolation&&(i.interpolation=s),hh(t.settings)&&(i.settings={inTangents:Ba(t.settings.inTangents,Array),outTangents:Ba(t.settings.outTangents,Array)})}return i.type=t.ValueTypeName,i}InterpolantFactoryMethodDiscrete(t){return new Xh(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodLinear(t){return new $h(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodSmooth(t){return new Wh(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodBezier(t){let e=new qh(this.times,this.values,this.getValueSize(),t);return this.settings&&(e.inTangents=this.settings.inTangents,e.outTangents=this.settings.outTangents),e}setInterpolation(t){let e;switch(t){case cl:e=this.InterpolantFactoryMethodDiscrete;break;case Sh:e=this.InterpolantFactoryMethodLinear;break;case ph:e=this.InterpolantFactoryMethodSmooth;break;case Ad:e=this.InterpolantFactoryMethodBezier;break}if(e===void 0){let i="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(t!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(i);return Bt("KeyframeTrack:",i),this}return this.createInterpolant=e,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return cl;case this.InterpolantFactoryMethodLinear:return Sh;case this.InterpolantFactoryMethodSmooth:return ph;case this.InterpolantFactoryMethodBezier:return Ad}}getValueSize(){return this.values.length/this.times.length}shift(t){if(t!==0){let e=this.times;for(let i=0,s=e.length;i!==s;++i)e[i]+=t;hh(this.settings)&&($0(this.settings.inTangents,t),$0(this.settings.outTangents,t))}return this}scale(t){if(t!==1){let e=this.times;for(let i=0,s=e.length;i!==s;++i)e[i]*=t;hh(this.settings)&&(X0(this.settings.inTangents,t),X0(this.settings.outTangents,t))}return this}trim(t,e){let i=this.times,s=i.length,r=0,a=s-1;for(;r!==s&&i[r]<t;)++r;for(;a!==-1&&i[a]>e;)--a;if(++a,r!==0||a!==s){r>=a&&(a=Math.max(a,1),r=a-1);let o=this.getValueSize();this.times=i.slice(r,a),this.values=this.values.slice(r*o,a*o)}return this}validate(){let t=!0,e=this.getValueSize();e-Math.floor(e)!==0&&(Ht("KeyframeTrack: Invalid value size in track.",this),t=!1);let i=this.times,s=this.values,r=i.length;r===0&&(Ht("KeyframeTrack: Track is empty.",this),t=!1);let a=null;for(let o=0;o!==r;o++){let l=i[o];if(typeof l=="number"&&isNaN(l)){Ht("KeyframeTrack: Time is not a valid number.",this,o,l),t=!1;break}if(a!==null&&a>l){Ht("KeyframeTrack: Out of order keys.",this,o,l,a),t=!1;break}a=l}if(s!==void 0&&Ty(s))for(let o=0,l=s.length;o!==l;++o){let c=s[o];if(isNaN(c)){Ht("KeyframeTrack: Value is not a valid number.",this,o,c),t=!1;break}}return t}optimize(){let t=this.times.slice(),e=this.values.slice(),i=this.getValueSize(),s=this.getInterpolation()===ph,r=t.length-1,a=1;for(let o=1;o<r;++o){let l=!1,c=t[o],h=t[o+1];if(c!==h&&(o!==1||c!==t[0]))if(s)l=!0;else{let f=o*i,u=f-i,d=f+i;for(let p=0;p!==i;++p){let y=e[f+p];if(y!==e[u+p]||y!==e[d+p]){l=!0;break}}}if(l){if(o!==a){t[a]=t[o];let f=o*i,u=a*i;for(let d=0;d!==i;++d)e[u+d]=e[f+d]}++a}}if(r>0){t[a]=t[r];for(let o=r*i,l=a*i,c=0;c!==i;++c)e[l+c]=e[o+c];++a}return a!==t.length?(this.times=t.slice(0,a),this.values=e.slice(0,a*i)):(this.times=t,this.values=e),this}clone(){let t=this.times.slice(),e=this.values.slice(),i=this.constructor,s=new i(this.name,t,e);return s.createInterpolant=this.createInterpolant,hh(this.settings)&&(s.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),s}};function $0(n,t){for(let e=0,i=n.length;e!==i;e+=2)n[e]+=t}function X0(n,t){for(let e=0,i=n.length;e!==i;e+=2)n[e]*=t}hi.prototype.ValueTypeName="";hi.prototype.TimeBufferType=Float32Array;hi.prototype.ValueBufferType=Float32Array;hi.prototype.DefaultInterpolation=Sh;var lr=class extends hi{constructor(t,e,i){super(t,e,i)}};lr.prototype.ValueTypeName="bool";lr.prototype.ValueBufferType=Array;lr.prototype.DefaultInterpolation=cl;lr.prototype.InterpolantFactoryMethodLinear=void 0;lr.prototype.InterpolantFactoryMethodSmooth=void 0;var Yh=class extends hi{constructor(t,e,i,s){super(t,e,i,s)}};Yh.prototype.ValueTypeName="color";var Zh=class extends hi{constructor(t,e,i,s){super(t,e,i,s)}};Zh.prototype.ValueTypeName="number";var Jh=class extends or{constructor(t,e,i,s){super(t,e,i,s)}interpolate_(t,e,i,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=(i-e)/(s-e),c=t*o;for(let h=c+o;c!==h;c+=4)qn.slerpFlat(r,0,a,c-o,a,c,l);return r}},Il=class extends hi{constructor(t,e,i,s){super(t,e,i,s)}InterpolantFactoryMethodLinear(t){return new Jh(this.times,this.values,this.getValueSize(),t)}};Il.prototype.ValueTypeName="quaternion";Il.prototype.InterpolantFactoryMethodSmooth=void 0;var cr=class extends hi{constructor(t,e,i){super(t,e,i)}};cr.prototype.ValueTypeName="string";cr.prototype.ValueBufferType=Array;cr.prototype.DefaultInterpolation=cl;cr.prototype.InterpolantFactoryMethodLinear=void 0;cr.prototype.InterpolantFactoryMethodSmooth=void 0;var Kh=class extends hi{constructor(t,e,i,s){super(t,e,i,s)}};Kh.prototype.ValueTypeName="vector";var jh=class{constructor(t,e,i){let s=this,r=!1,a=0,o=0,l,c=[];this.onStart=void 0,this.onLoad=t,this.onProgress=e,this.onError=i,this._abortController=null,this.itemStart=function(h){o++,r===!1&&s.onStart!==void 0&&s.onStart(h,a,o),r=!0},this.itemEnd=function(h){a++,s.onProgress!==void 0&&s.onProgress(h,a,o),a===o&&(r=!1,s.onLoad!==void 0&&s.onLoad())},this.itemError=function(h){s.onError!==void 0&&s.onError(h)},this.resolveURL=function(h){return h=h.normalize("NFC"),l?l(h):h},this.setURLModifier=function(h){return l=h,this},this.addHandler=function(h,f){return c.push(h,f),this},this.removeHandler=function(h){let f=c.indexOf(h);return f!==-1&&c.splice(f,2),this},this.getHandler=function(h){for(let f=0,u=c.length;f<u;f+=2){let d=c[f],p=c[f+1];if(d.global&&(d.lastIndex=0),d.test(h))return p}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},Hg=new jh,Qh=class{constructor(t){this.manager=t!==void 0?t:Hg,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(t,e){let i=this;return new Promise(function(s,r){i.load(t,s,e,r)})}parse(){}setCrossOrigin(t){return this.crossOrigin=t,this}setWithCredentials(t){return this.withCredentials=t,this}setPath(t){return this.path=t,this}setResourcePath(t){return this.resourcePath=t,this}setRequestHeader(t){return this.requestHeader=t,this}setPriority(t){return this.priority=t,this}setCache(t){return this.cache=t,this}abort(){return this}};Qh.DEFAULT_MATERIAL_NAME="__DEFAULT";var Pl=class extends Hn{static registerNode(t){this.prototype._lightNode=t}constructor(t,e=1){super(),this.isLight=!0,this.type="Light",this.color=new Ft(t),this.intensity=e}copy(t,e){return super.copy(t,e),this.color.copy(t.color),this.intensity=t.intensity,this}toJSON(t){let e=super.toJSON(t);return e.object.color=this.color.getHex(),e.object.intensity=this.intensity,e}},ro=class extends Pl{constructor(t,e,i){super(t,i),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(Hn.DEFAULT_UP),this.updateMatrix(),this.groundColor=new Ft(e)}copy(t,e){return super.copy(t,e),this.groundColor.copy(t.groundColor),this}toJSON(t){let e=super.toJSON(t);return e.object.groundColor=this.groundColor.getHex(),e}},Ed=new fe,q0=new z,Y0=new z,tf=class{constructor(t){this.camera=t,this.intensity=1,this.bias=0,this.biasNode=null,this.filterNode=null,this.shadowNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new xt(512,512),this.mapType=Jn,this.map=null,this.mapPass=null,this.matrix=new fe,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new ar,this._frameExtents=new xt(1,1),this._viewportCount=1,this._viewports=[new Le(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(t){let e=this.camera;q0.setFromMatrixPosition(t.matrixWorld),e.position.copy(q0),Y0.setFromMatrixPosition(t.target.matrixWorld),e.lookAt(Y0),e.updateMatrixWorld(),this._updateMatrix(e,this.matrix,this._frustum)}_updateMatrix(t,e,i,s){Ed.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),i.setFromProjectionMatrix(Ed,t.coordinateSystem,t.reversedDepth);let r=this._frameExtents,a=s?s.z/r.x:1,o=s?s.w/r.y:1,l=s?s.x/r.x:0,c=s?s.y/r.y:0;t.coordinateSystem===qa||t.reversedDepth?e.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,1,0,0,0,0,1):e.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,.5,.5,0,0,0,1),e.multiply(Ed)}getViewport(t){return this._viewports[t]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(t){return this.camera=t.camera.clone(),this.intensity=t.intensity,this.bias=t.bias,this.radius=t.radius,this.autoUpdate=t.autoUpdate,this.needsUpdate=t.needsUpdate,this.normalBias=t.normalBias,this.blurSamples=t.blurSamples,this.mapSize.copy(t.mapSize),this.mapType=t.mapType,this.biasNode=t.biasNode,this.filterNode=t.filterNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let t={};return t.intensity=this.intensity,t.bias=this.bias,t.normalBias=this.normalBias,t.radius=this.radius,t.autoUpdate=this.autoUpdate,t.blurSamples=this.blurSamples,t.mapSize=this.mapSize.toArray(),t.mapType=this.mapType,t.camera=this.camera.toJSON(!1).object,delete t.camera.matrix,t}},fh=new z,uh=new qn,is=new z,Ll=class extends Hn{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new fe,this.projectionMatrix=new fe,this.projectionMatrixInverse=new fe,this.coordinateSystem=wi,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(t,e){return super.copy(t,e),this.matrixWorldInverse.copy(t.matrixWorldInverse),this.projectionMatrix.copy(t.projectionMatrix),this.projectionMatrixInverse.copy(t.projectionMatrixInverse),this.coordinateSystem=t.coordinateSystem,this}getWorldDirection(t){return super.getWorldDirection(t).negate()}updateMatrixWorld(t){super.updateMatrixWorld(t),this.matrixWorld.decompose(fh,uh,is),is.x===1&&is.y===1&&is.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(fh,uh,is.set(1,1,1)).invert()}updateWorldMatrix(t,e,i=!1){let s=super.updateWorldMatrix(t,e,i);return this.matrixWorld.decompose(fh,uh,is),is.x===1&&is.y===1&&is.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(fh,uh,is.set(1,1,1)).invert(),s}clone(){return new this.constructor().copy(this)}},rr=new z,Z0=new xt,J0=new xt,Dn=class extends Ll{constructor(t=50,e=1,i=.1,s=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=t,this.zoom=1,this.near=i,this.far=s,this.focus=10,this.aspect=e,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.fov=t.fov,this.zoom=t.zoom,this.near=t.near,this.far=t.far,this.focus=t.focus,this.aspect=t.aspect,this.view=t.view===null?null:Object.assign({},t.view),this.filmGauge=t.filmGauge,this.filmOffset=t.filmOffset,this}setFocalLength(t){let e=.5*this.getFilmHeight()/t;this.fov=Th*2*Math.atan(e),this.updateProjectionMatrix()}getFocalLength(){let t=Math.tan(Qu*.5*this.fov);return .5*this.getFilmHeight()/t}getEffectiveFOV(){return Th*2*Math.atan(Math.tan(Qu*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(t,e,i){rr.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),e.set(rr.x,rr.y).multiplyScalar(-t/rr.z),rr.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),i.set(rr.x,rr.y).multiplyScalar(-t/rr.z)}getViewSize(t,e){return this.getViewBounds(t,Z0,J0),e.subVectors(J0,Z0)}setViewOffset(t,e,i,s,r,a){this.aspect=t/e,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=i,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=this.near,e=t*Math.tan(Qu*.5*this.fov)/this.zoom,i=2*e,s=this.aspect*i,r=-.5*s,a=this.view;if(this.view!==null&&this.view.enabled){let l=a.fullWidth,c=a.fullHeight;r+=a.offsetX*s/l,e-=a.offsetY*i/c,s*=a.width/l,i*=a.height/c}let o=this.filmOffset;o!==0&&(r+=t*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+s,e,e-i,t,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.fov=this.fov,e.object.zoom=this.zoom,e.object.near=this.near,e.object.far=this.far,e.object.focus=this.focus,e.object.aspect=this.aspect,this.view!==null&&(e.object.view=Object.assign({},this.view)),e.object.filmGauge=this.filmGauge,e.object.filmOffset=this.filmOffset,e}};var Dl=class extends Ll{constructor(t=-1,e=1,i=1,s=-1,r=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=t,this.right=e,this.top=i,this.bottom=s,this.near=r,this.far=a,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.left=t.left,this.right=t.right,this.top=t.top,this.bottom=t.bottom,this.near=t.near,this.far=t.far,this.zoom=t.zoom,this.view=t.view===null?null:Object.assign({},t.view),this}setViewOffset(t,e,i,s,r,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=i,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=(this.right-this.left)/(2*this.zoom),e=(this.top-this.bottom)/(2*this.zoom),i=(this.right+this.left)/2,s=(this.top+this.bottom)/2,r=i-t,a=i+t,o=s+e,l=s-e;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,a=r+c*this.view.width,o-=h*this.view.offsetY,l=o-h*this.view.height}this.projectionMatrix.makeOrthographic(r,a,o,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.zoom=this.zoom,e.object.left=this.left,e.object.right=this.right,e.object.top=this.top,e.object.bottom=this.bottom,e.object.near=this.near,e.object.far=this.far,this.view!==null&&(e.object.view=Object.assign({},this.view)),e}},Nd=class extends tf{constructor(){super(new Dl(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},ao=class extends Pl{constructor(t,e){super(t,e),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(Hn.DEFAULT_UP),this.updateMatrix(),this.target=new Hn,this.shadow=new Nd}dispose(){super.dispose(),this.shadow.dispose()}copy(t,e){return super.copy(t,e),this.target=t.target.clone(),this.shadow=t.shadow.clone(),this}toJSON(t){let e=super.toJSON(t);return e.object.shadow=this.shadow.toJSON(),e.object.target=this.target.uuid,e}};var Nl=class extends We{constructor(){super(),this.isInstancedBufferGeometry=!0,this.type="InstancedBufferGeometry",this.instanceCount=1/0}copy(t){return super.copy(t),this.instanceCount=t.instanceCount,this}toJSON(){let t=super.toJSON();return t.instanceCount=this.instanceCount,t.isInstancedBufferGeometry=!0,t}};var Ha=-90,Ga=1,oo=class extends Hn{constructor(t,e,i){super(),this.type="CubeCamera",this.renderTarget=i,this.coordinateSystem=null,this.activeMipmapLevel=0;let s=new Dn(Ha,Ga,t,e);s.layers=this.layers,this.add(s);let r=new Dn(Ha,Ga,t,e);r.layers=this.layers,this.add(r);let a=new Dn(Ha,Ga,t,e);a.layers=this.layers,this.add(a);let o=new Dn(Ha,Ga,t,e);o.layers=this.layers,this.add(o);let l=new Dn(Ha,Ga,t,e);l.layers=this.layers,this.add(l);let c=new Dn(Ha,Ga,t,e);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let t=this.coordinateSystem,e=this.children.concat(),[i,s,r,a,o,l]=e;for(let c of e)this.remove(c);if(t===wi)i.up.set(0,1,0),i.lookAt(1,0,0),s.up.set(0,1,0),s.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(t===qa)i.up.set(0,-1,0),i.lookAt(-1,0,0),s.up.set(0,-1,0),s.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+t);for(let c of e)this.add(c),c.updateMatrixWorld()}update(t,e){this.parent===null&&this.updateMatrixWorld();let{renderTarget:i,activeMipmapLevel:s}=this;this.coordinateSystem!==t.coordinateSystem&&(this.coordinateSystem=t.coordinateSystem,this.updateCoordinateSystem());let[r,a,o,l,c,h]=this.children,f=t.getRenderTarget(),u=t.getActiveCubeFace(),d=t.getActiveMipmapLevel(),p=t.xr.enabled;t.xr.enabled=!1;let y=i.texture.mipmapsAutoUpdate;i.texture.mipmapsAutoUpdate=!1;let g=!1;t.isWebGLRenderer===!0?g=t.state.buffers.depth.getReversed():g=t.reversedDepthBuffer,t.setRenderTarget(i,0,s),g&&t.autoClear===!1&&t.clearDepth(),t.render(e,r),t.setRenderTarget(i,1,s),g&&t.autoClear===!1&&t.clearDepth(),t.render(e,a),t.setRenderTarget(i,2,s),g&&t.autoClear===!1&&t.clearDepth(),t.render(e,o),t.setRenderTarget(i,3,s),g&&t.autoClear===!1&&t.clearDepth(),t.render(e,l),t.setRenderTarget(i,4,s),g&&t.autoClear===!1&&t.clearDepth(),t.render(e,c),i.texture.mipmapsAutoUpdate=y,t.setRenderTarget(i,5,s),g&&t.autoClear===!1&&t.clearDepth(),t.render(e,h),t.setRenderTarget(f,u,d),t.xr.enabled=p,i.texture.needsPMREMUpdate=!0}},ef=class extends Dn{constructor(t=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=t,this.perCameraFrustumCulled=!1}};var fp="\\[\\]\\.:\\/",Tv=new RegExp("["+fp+"]","g"),up="[^"+fp+"]",Ev="[^"+fp.replace("\\.","")+"]",Av=/((?:WC+[\/:])*)/.source.replace("WC",up),Rv=/(WCOD+)?/.source.replace("WCOD",Ev),Cv=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",up),Iv=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",up),Pv=new RegExp("^"+Av+Rv+Cv+Iv+"$"),Lv=["material","materials","bones","map"],dh=["__proto__","constructor","prototype"],Ud=class{constructor(t,e,i){let s=i||Oe.parseTrackName(e);this._targetGroup=t,this._bindings=t.subscribe_(e,s)}getValue(t,e){this.bind();let i=this._targetGroup.nCachedObjects_,s=this._bindings[i];s!==void 0&&s.getValue(t,e)}setValue(t,e){let i=this._bindings;for(let s=this._targetGroup.nCachedObjects_,r=i.length;s!==r;++s)i[s].setValue(t,e)}bind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,i=t.length;e!==i;++e)t[e].bind()}unbind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,i=t.length;e!==i;++e)t[e].unbind()}},Oe=class n{constructor(t,e,i){this.path=e,this.parsedPath=i||n.parseTrackName(e),this.node=n.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,e,i){return t&&t.isAnimationObjectGroup?new n.Composite(t,e,i):new n(t,e,i)}static sanitizeNodeName(t){return t.replace(/\s/g,"_").replace(Tv,"")}static parseTrackName(t){let e=Pv.exec(t);if(e===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+t);let i={nodeName:e[2],objectName:e[3],objectIndex:e[4],propertyName:e[5],propertyIndex:e[6]},s=i.nodeName&&i.nodeName.lastIndexOf(".");if(s!==void 0&&s!==-1){let r=i.nodeName.substring(s+1);Lv.indexOf(r)!==-1&&(i.nodeName=i.nodeName.substring(0,s),i.objectName=r)}if(i.propertyName===null||i.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+t);return i}static findNode(t,e){if(e===void 0||e===""||e==="."||e===-1||e===t.name||e===t.uuid)return t;if(t.skeleton){let i=t.skeleton.getBoneByName(e);if(i!==void 0)return i}if(t.children){let i=function(r){for(let a=0;a<r.length;a++){let o=r[a];if(o.name===e||o.uuid===e)return o;let l=i(o.children);if(l)return l}return null},s=i(t.children);if(s)return s}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(t,e){t[e]=this.targetObject[this.propertyName]}_getValue_array(t,e){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)t[e++]=i[s]}_getValue_arrayElement(t,e){t[e]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(t,e){this.resolvedProperty.toArray(t,e)}_setValue_direct(t,e){this.targetObject[this.propertyName]=t[e]}_setValue_direct_setNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(t,e){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)i[s]=t[e++]}_setValue_array_setNeedsUpdate(t,e){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)i[s]=t[e++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(t,e){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)i[s]=t[e++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(t,e){this.resolvedProperty[this.propertyIndex]=t[e]}_setValue_arrayElement_setNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(t,e){this.resolvedProperty.fromArray(t,e)}_setValue_fromArray_setNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(t,e){this.bind(),this.getValue(t,e)}_setValue_unbound(t,e){this.bind(),this.setValue(t,e)}bind(){let t=this.node,e=this.parsedPath,i=e.objectName,s=e.propertyName,r=e.propertyIndex;if(t||(t=n.findNode(this.rootNode,e.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){Bt("PropertyBinding: No target node found for track: "+this.path+".");return}if(dh.includes(i)||dh.includes(e.objectIndex)||dh.includes(s)||dh.includes(r)){Ht("PropertyBinding: Can not bind to unsafe property for track: "+this.path+".");return}if(i){let c=e.objectIndex;switch(i){case"materials":if(!t.material){Ht("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.materials){Ht("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}t=t.material.materials;break;case"bones":if(!t.skeleton){Ht("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}t=t.skeleton.bones;for(let h=0;h<t.length;h++)if(t[h].name===c){c=h;break}break;case"map":if("map"in t){t=t.map;break}if(!t.material){Ht("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.map){Ht("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}t=t.material.map;break;default:if(t[i]===void 0){Ht("PropertyBinding: Can not bind to objectName of node undefined.",this);return}t=t[i]}if(c!==void 0){if(t[c]===void 0){Ht("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,t);return}t=t[c]}}let a=t[s];if(a===void 0){let c=e.nodeName;Ht("PropertyBinding: Trying to update property for track: "+c+"."+s+" but it wasn't found.",t);return}let o=this.Versioning.None;this.targetObject=t,t.isMaterial===!0?o=this.Versioning.NeedsUpdate:t.isObject3D===!0&&(o=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(r!==void 0){if(s==="morphTargetInfluences"){if(!t.geometry){Ht("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!t.geometry.morphAttributes){Ht("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}t.morphTargetDictionary[r]!==void 0&&(r=t.morphTargetDictionary[r])}if(a[r]===void 0){Ht("PropertyBinding: Trying to update property index for track: "+this.path+" but it wasn't found.",t);return}l=this.BindingType.ArrayElement,this.resolvedProperty=a,this.propertyIndex=r}else a.fromArray!==void 0&&a.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=a):Array.isArray(a)?(l=this.BindingType.EntireArray,this.resolvedProperty=a):this.propertyName=s;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][o]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};Oe.Composite=Ud;Oe.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};Oe.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};Oe.prototype.GetterByBindingType=[Oe.prototype._getValue_direct,Oe.prototype._getValue_array,Oe.prototype._getValue_arrayElement,Oe.prototype._getValue_toArray];Oe.prototype.SetterByBindingTypeAndVersioning=[[Oe.prototype._setValue_direct,Oe.prototype._setValue_direct_setNeedsUpdate,Oe.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[Oe.prototype._setValue_array,Oe.prototype._setValue_array_setNeedsUpdate,Oe.prototype._setValue_array_setMatrixWorldNeedsUpdate],[Oe.prototype._setValue_arrayElement,Oe.prototype._setValue_arrayElement_setNeedsUpdate,Oe.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[Oe.prototype._setValue_fromArray,Oe.prototype._setValue_fromArray_setNeedsUpdate,Oe.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var e3=new Float32Array(1);var K0=new fe,Ul=class{constructor(t,e,i=0,s=1/0){this.ray=new to(t,e),this.near=i,this.far=s,this.camera=null,this.layers=new Ja,this.params={Mesh:{},Line:{threshold:1},LOD:{},Points:{threshold:1},Sprite:{}}}set(t,e){this.ray.set(t,e)}setFromCamera(t,e){e.isPerspectiveCamera?(this.ray.origin.setFromMatrixPosition(e.matrixWorld),this.ray.direction.set(t.x,t.y,.5).unproject(e).sub(this.ray.origin).normalize(),this.camera=e):e.isOrthographicCamera?(this.ray.origin.set(t.x,t.y,e.projectionMatrix.elements[14]).unproject(e),this.ray.direction.set(0,0,-1).transformDirection(e.matrixWorld),this.camera=e):Ht("Raycaster: Unsupported camera type: "+e.type)}setFromXRController(t){return K0.identity().extractRotation(t.matrixWorld),this.ray.origin.setFromMatrixPosition(t.matrixWorld),this.ray.direction.set(0,0,-1).applyMatrix4(K0),this}intersectObject(t,e=!0,i=[]){return Fd(t,this,i,e),i.sort(j0),i}intersectObjects(t,e=!0,i=[]){for(let s=0,r=t.length;s<r;s++)Fd(t[s],this,i,e);return i.sort(j0),i}};function j0(n,t){return n.distance-t.distance}function Fd(n,t,e,i){let s=!0;if(n.layers.test(t.layers)&&n.raycast(t,e)===!1&&(s=!1),s===!0&&i===!0){let r=n.children;for(let a=0,o=r.length;a<o;a++)Fd(r[a],t,e,!0)}}var Od=class{static{this.prototype.isMatrix2=!0}constructor(t,e,i,s){this.elements=[1,0,0,1],t!==void 0&&this.set(t,e,i,s)}identity(){return this.set(1,0,0,1),this}fromArray(t,e=0){for(let i=0;i<4;i++)this.elements[i]=t[i+e];return this}set(t,e,i,s){let r=this.elements;return r[0]=t,r[2]=e,r[1]=i,r[3]=s,this}};var Fl=class extends Dh{constructor(t=10,e=10,i=4473924,s=8947848){i=new Ft(i),s=new Ft(s);let r=e/2,a=t/e,o=t/2,l=[],c=[];for(let u=0,d=0,p=-o;u<=e;u++,p+=a){l.push(-o,0,p,o,0,p),l.push(p,0,-o,p,0,o);let y=u===r?i:s;y.toArray(c,d),d+=3,y.toArray(c,d),d+=3,y.toArray(c,d),d+=3,y.toArray(c,d),d+=3}let h=new We;h.setAttribute("position",new Qt(l,3)),h.setAttribute("color",new Qt(c,3));let f=new xl({vertexColors:!0,toneMapped:!1});super(h,f),this.type="GridHelper"}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose()}};function dp(n,t,e,i){let s=Dv(i);switch(e){case ep:return n*t;case cf:return n*t/s.components*s.byteLength;case hf:return n*t/s.components*s.byteLength;case ur:return n*t*2/s.components*s.byteLength;case ff:return n*t*2/s.components*s.byteLength;case np:return n*t*3/s.components*s.byteLength;case Wi:return n*t*4/s.components*s.byteLength;case uf:return n*t*4/s.components*s.byteLength;case Bl:case Hl:return Math.floor((n+3)/4)*Math.floor((t+3)/4)*8;case Gl:case Vl:return Math.floor((n+3)/4)*Math.floor((t+3)/4)*16;case pf:case gf:return Math.max(n,16)*Math.max(t,8)/4;case df:case mf:return Math.max(n,8)*Math.max(t,8)/2;case xf:case yf:case _f:case bf:return Math.floor((n+3)/4)*Math.floor((t+3)/4)*8;case vf:case Wl:case Mf:return Math.floor((n+3)/4)*Math.floor((t+3)/4)*16;case wf:return Math.floor((n+3)/4)*Math.floor((t+3)/4)*16;case Sf:return Math.floor((n+4)/5)*Math.floor((t+3)/4)*16;case Tf:return Math.floor((n+4)/5)*Math.floor((t+4)/5)*16;case Ef:return Math.floor((n+5)/6)*Math.floor((t+4)/5)*16;case Af:return Math.floor((n+5)/6)*Math.floor((t+5)/6)*16;case Rf:return Math.floor((n+7)/8)*Math.floor((t+4)/5)*16;case Cf:return Math.floor((n+7)/8)*Math.floor((t+5)/6)*16;case If:return Math.floor((n+7)/8)*Math.floor((t+7)/8)*16;case Pf:return Math.floor((n+9)/10)*Math.floor((t+4)/5)*16;case Lf:return Math.floor((n+9)/10)*Math.floor((t+5)/6)*16;case Df:return Math.floor((n+9)/10)*Math.floor((t+7)/8)*16;case Nf:return Math.floor((n+9)/10)*Math.floor((t+9)/10)*16;case Uf:return Math.floor((n+11)/12)*Math.floor((t+9)/10)*16;case Ff:return Math.floor((n+11)/12)*Math.floor((t+11)/12)*16;case Of:case zf:case kf:return Math.ceil(n/4)*Math.ceil(t/4)*16;case Bf:case Hf:return Math.ceil(n/4)*Math.ceil(t/4)*8;case $l:case Gf:return Math.ceil(n/4)*Math.ceil(t/4)*16}throw new Error(`Unable to determine texture byte length for ${e} format.`)}function Dv(n){switch(n){case Jn:case Kd:return{byteLength:1,components:1};case fo:case jd:case Vi:return{byteLength:2,components:1};case of:case lf:return{byteLength:2,components:4};case Gi:case af:case Vn:return{byteLength:4,components:1};case Qd:case tp:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${n}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"188"}}));typeof window<"u"&&(window.__THREE__?Bt("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="188");function c1(){let n=null,t=!1,e=null,i=null;function s(r,a){i=n.requestAnimationFrame(s),e(r,a)}return{start:function(){t!==!0&&e!==null&&n!==null&&(i=n.requestAnimationFrame(s),t=!0)},stop:function(){n!==null&&n.cancelAnimationFrame(i),t=!1},setAnimationLoop:function(r){e=r},setContext:function(r){n=r}}}function Hv(n){let t=new WeakMap;function e(l,c){let h=l.array,f=l.usage,u=h.byteLength,d=n.createBuffer();n.bindBuffer(c,d),n.bufferData(c,h,f),l.onUploadCallback();let p;if(h instanceof Float32Array)p=n.FLOAT;else if(typeof Float16Array<"u"&&h instanceof Float16Array)p=n.HALF_FLOAT;else if(h instanceof Uint16Array)p=n.UNSIGNED_SHORT;else if(h instanceof Int16Array)p=n.SHORT;else if(h instanceof Uint32Array)p=n.UNSIGNED_INT;else if(h instanceof Int32Array)p=n.INT;else if(h instanceof Int8Array)p=n.BYTE;else if(h instanceof Uint8Array)p=n.UNSIGNED_BYTE;else if(h instanceof Uint8ClampedArray)p=n.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+h);return{buffer:d,type:p,bytesPerElement:h.BYTES_PER_ELEMENT,version:l.version,size:u}}function i(l,c,h){let f=c.array,u=c.updateRanges;if(n.bindBuffer(h,l),u.length===0)n.bufferSubData(h,0,f);else{u.sort(s);let d=0;for(let p=1;p<u.length;p++){let y=u[d],g=u[p];g.start<=y.start+y.count+1?y.count=Math.max(y.count,g.start+g.count-y.start):(++d,u[d]=g)}u.length=d+1;for(let p=0,y=u.length;p<y;p++){let g=u[p];n.bufferSubData(h,g.start*f.BYTES_PER_ELEMENT,f,g.start,g.count)}c.clearUpdateRanges()}c.onUploadCallback()}function s(l,c){return l.start-c.start}function r(l){return l.isInterleavedBufferAttribute&&(l=l.data),t.get(l)}function a(l){l.isInterleavedBufferAttribute&&(l=l.data);let c=t.get(l);c&&(n.deleteBuffer(c.buffer),t.delete(l))}function o(l,c){if(l.isInterleavedBufferAttribute&&(l=l.data),l.isGLBufferAttribute){let f=t.get(l);(!f||f.version<l.version)&&t.set(l,{buffer:l.buffer,type:l.type,bytesPerElement:l.elementSize,version:l.version});return}let h=t.get(l);if(h===void 0)t.set(l,e(l,c));else if(h.version<l.version){if(h.size!==l.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");i(h.buffer,l,c),h.version=l.version}}return{get:r,remove:a,update:o}}var Gv=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,Vv=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,Wv=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,$v=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Xv=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,qv=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,Yv=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	#if defined( STANDARD )
		reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion( ambientOcclusion, material.diffuseContribution );
	#else
		reflectedLight.indirectDiffuse *= ambientOcclusion;
	#endif
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= computeSpecularOcclusion( saturate( dot( geometryClearcoatNormal, geometryViewDir ) ), ambientOcclusion, material.clearcoatRoughness );
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		float specularOcclusion = computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
		reflectedLight.indirectSpecular *= computeMultiBounceOcclusion( specularOcclusion, material.specularColorBlended );
	#endif
#endif`,Zv=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,Jv=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,Kv=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,jv=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,Qv=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,t_=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,e_=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,n_=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,i_=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,s_=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,r_=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,a_=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,o_=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,l_=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,c_=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,h_=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,f_=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,u_=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,d_=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,p_=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,m_=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,g_=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,x_="gl_FragColor = linearToOutputTexel( gl_FragColor );",y_=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,v_=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,__=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,b_=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,M_=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,w_=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,S_=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,T_=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,E_=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,A_=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,R_=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( textureLod( gradientMap, coord, 0.0 ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,C_=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,I_=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,P_=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,L_=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
	vec3 getHemisphereLightRadiance( const in HemisphereLight hemiLight, const in vec3 radianceVec, const in float roughness ) {
		float alpha = pow2( roughness );
		float t = 2.0 * alpha / ( 1.0 + alpha );
		float dotRL = dot( radianceVec, hemiLight.direction );
		float pixelHalfWidth = 0.5 * length( vec2( dFdx( dotRL ), dFdy( dotRL ) ) );
		float lobeWidth2 = pow2( t ) * ( 1.0 - pow2( dotRL ) );
		float upper = sqrt( pow2( dotRL + pixelHalfWidth ) + lobeWidth2 );
		float lower = sqrt( pow2( dotRL - pixelHalfWidth ) + lobeWidth2 );
		float hemiSpecularWeight = saturate( dotRL / max( upper + lower, 2e-4 ) + 0.5 );
		return mix( hemiLight.groundColor, hemiLight.skyColor, hemiSpecularWeight ) * RECIPROCAL_PI;
	}
#endif
vec3 getIndirectLightRadiance( const in vec3 lookupVec, const in vec3 lookupNormal, const in float roughness ) {
	vec3 radiance = getAmbientLightIrradiance( ambientLightColor ) * RECIPROCAL_PI;
	#if ( NUM_HEMI_LIGHTS > 0 )
		vec3 radianceVec = normalize( mix( lookupVec, lookupNormal, pow4( roughness ) ) );
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			radiance += getHemisphereLightRadiance( hemisphereLights[ i ], radianceVec, roughness );
		}
		#pragma unroll_loop_end
	#endif
	return radiance;
}
#include <lightprobes_pars_fragment>`,D_=`#ifdef USE_ANISOTROPY
	vec3 getAnisotropyBentNormal( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
		vec3 bentNormal = cross( bitangent, viewDir );
		bentNormal = normalize( cross( bentNormal, bitangent ) );
		return normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
	}
#endif
#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				return getIBLRadiance( viewDir, getAnisotropyBentNormal( viewDir, normal, roughness, bitangent, anisotropy ), roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					return getIBLRetroRadiance( viewDir, getAnisotropyBentNormal( viewDir, normal, roughness, bitangent, anisotropy ), roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,N_=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,U_=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,F_=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,O_=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,z_=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,k_=`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = textureLod( dfgLUT, vec2( roughness, dotNV ), 0.0 ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = textureLod( ltc_1, uv, 0.0 );
		vec4 t2 = textureLod( ltc_2, uv, 0.0 );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = textureLod( ltc_1, uvClearcoat, 0.0 );
			vec4 t2Clearcoat = textureLod( ltc_2, uvClearcoat, 0.0 );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 indirectSpecular = radiance * ( singleScattering + multiScattering );
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}
vec3 computeMultiBounceOcclusion( const in float visibility, const in vec3 albedo ) {
	vec3 a = 2.0404 * albedo - 0.3324;
	vec3 b = - 4.7951 * albedo + 0.6417;
	vec3 c = 2.7552 * albedo + 0.6903;
	return max( vec3( visibility ), ( ( visibility * a + b ) * visibility + c ) * visibility );
}`,B_=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = textureLod( dfgLUT, vec2( material.roughness, dotNVms ), 0.0 ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal ) * probesIntensity[ i ];
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 radianceNormal = getAnisotropyBentNormal( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 radianceNormal = geometryNormal;
	#endif
	vec3 radiance = getIndirectLightRadiance( reflect( - geometryViewDir, radianceNormal ), radianceNormal, material.roughness );
	#ifdef USE_RETROREFLECTION
		radiance = mix( radiance, getIndirectLightRadiance( geometryViewDir, radianceNormal, material.roughness ), saturate( material.retroreflectivity ) );
	#endif
	vec3 clearcoatRadiance = vec3( 0.0 );
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIndirectLightRadiance( reflect( - geometryViewDir, geometryClearcoatNormal ), geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,H_=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			irradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,G_=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,V_=`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
uniform float probesIntensity[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5 * step( 1.5, probesResolution );
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ), 0.0 );
	vec4 s1 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s2 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s3 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s4 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s5 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s6 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,W_=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,$_=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,X_=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,q_=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,Y_=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,Z_=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,J_=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,K_=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,j_=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,Q_=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,tb=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,eb=`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,nb=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,ib=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,sb=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,rb=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,ab=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,ob=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,lb=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,cb=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,hb=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,fb=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,ub=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,db=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,pb=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,mb=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,gb=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,xb=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,yb=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,vb=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,_b=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,bb=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,Mb=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,wb=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = textureLod( shadowMap, shadowCoord.xy, 0.0 ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = textureLod( shadowMap, shadowCoord.xy, 0.0 ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureLod( shadowMap, bd3D, 0.0 ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,Sb=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,Tb=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,Eb=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,Ab=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,Rb=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,Cb=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,Ib=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,Pb=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,Lb=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,Db=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,Nb=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,Ub=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,Fb=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,Ob=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,zb=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,kb=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,Bb=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,Hb=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,Gb=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Vb=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Wb=`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
#ifndef ENVMAP_TYPE_PMREM
vec3 cubeDirection( int axis, float side, vec2 uv ) {
	vec3 d = vec3( 2.0 * uv - 1.0, side );
	return axis == 0 ? d.zxy : axis == 1 ? d.yzx : d;
}
vec4 sampleBlurred( vec3 direction ) {
	vec3 a = abs( direction );
	int axis = a.x > a.z && a.x > a.y ? 0 : a.z > a.y ? 2 : 1;
	vec3 d = direction / max( max( a.x, a.y ), a.z );
	float side = d[ axis ];
	vec2 uv = 0.5 * ( axis == 0 ? d.yz : axis == 1 ? d.zx : d.xy ) + 0.5;
	float size = float( textureSize( envMap, 0 ).x );
	vec2 p = uv * size - 0.5;
	vec2 i = floor( p );
	vec2 f = p - i;
	vec2 s1 = ( 1.0 + f * ( 3.0 + f * ( 3.0 - 2.0 * f ) ) ) / 6.0;
	vec2 s0 = 1.0 - s1;
	vec2 q = 1.0 - f;
	vec2 t0 = ( i + 0.5 - q * q * q / ( 6.0 * s0 ) ) / size;
	vec2 t1 = ( i + 1.5 + f * f * f / ( 6.0 * s1 ) ) / size;
	return mix(
		mix( textureCube( envMap, cubeDirection( axis, side, t0 ) ), textureCube( envMap, cubeDirection( axis, side, vec2( t1.x, t0.y ) ) ), s1.x ),
		mix( textureCube( envMap, cubeDirection( axis, side, vec2( t0.x, t1.y ) ) ), textureCube( envMap, cubeDirection( axis, side, t1 ) ), s1.x ),
		s1.y
	);
}
#endif
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec3 direction = backgroundRotation * vWorldDirection;
		vec4 texColor;
		if ( backgroundBlurriness > 0.0 ) {
			texColor = sampleBlurred( direction );
		} else {
			texColor = textureCube( envMap, direction );
		}
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,$b=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Xb=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,qb=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,Yb=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,Zb=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,Jb=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,Kb=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,jb=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Qb=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,tM=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,eM=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,nM=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,iM=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,sM=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,rM=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,aM=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,oM=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,lM=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,cM=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,hM=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,fM=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,uM=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,dM=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,pM=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,mM=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,gM=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,xM=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,yM=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,vM=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,_M=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,oe={alphahash_fragment:Gv,alphahash_pars_fragment:Vv,alphamap_fragment:Wv,alphamap_pars_fragment:$v,alphatest_fragment:Xv,alphatest_pars_fragment:qv,aomap_fragment:Yv,aomap_pars_fragment:Zv,batching_pars_vertex:Jv,batching_vertex:Kv,begin_vertex:jv,beginnormal_vertex:Qv,bsdfs:t_,iridescence_fragment:e_,bumpmap_pars_fragment:n_,clipping_planes_fragment:i_,clipping_planes_pars_fragment:s_,clipping_planes_pars_vertex:r_,clipping_planes_vertex:a_,color_fragment:o_,color_pars_fragment:l_,color_pars_vertex:c_,color_vertex:h_,common:f_,defaultnormal_vertex:u_,displacementmap_pars_vertex:d_,displacementmap_vertex:p_,emissivemap_fragment:m_,emissivemap_pars_fragment:g_,colorspace_fragment:x_,colorspace_pars_fragment:y_,envmap_fragment:v_,envmap_common_pars_fragment:__,envmap_pars_fragment:b_,envmap_pars_vertex:M_,envmap_physical_pars_fragment:D_,envmap_vertex:w_,fog_vertex:S_,fog_pars_vertex:T_,fog_fragment:E_,fog_pars_fragment:A_,gradientmap_pars_fragment:R_,lightmap_pars_fragment:C_,lights_lambert_fragment:I_,lights_lambert_pars_fragment:P_,lights_pars_begin:L_,lights_toon_fragment:N_,lights_toon_pars_fragment:U_,lights_phong_fragment:F_,lights_phong_pars_fragment:O_,lights_physical_fragment:z_,lights_physical_pars_fragment:k_,lights_fragment_begin:B_,lights_fragment_maps:H_,lights_fragment_end:G_,lightprobes_pars_fragment:V_,logdepthbuf_fragment:W_,logdepthbuf_pars_fragment:$_,logdepthbuf_pars_vertex:X_,logdepthbuf_vertex:q_,map_fragment:Y_,map_pars_fragment:Z_,map_particle_fragment:J_,map_particle_pars_fragment:K_,metalnessmap_fragment:j_,metalnessmap_pars_fragment:Q_,morphinstance_vertex:tb,morphcolor_vertex:eb,morphnormal_vertex:nb,morphtarget_pars_vertex:ib,morphtarget_vertex:sb,normal_fragment_begin:rb,normal_fragment_maps:ab,normal_pars_fragment:ob,normal_pars_vertex:lb,normal_vertex:cb,normalmap_pars_fragment:hb,clearcoat_normal_fragment_begin:fb,clearcoat_normal_fragment_maps:ub,clearcoat_pars_fragment:db,iridescence_pars_fragment:pb,opaque_fragment:mb,packing:gb,premultiplied_alpha_fragment:xb,project_vertex:yb,dithering_fragment:vb,dithering_pars_fragment:_b,roughnessmap_fragment:bb,roughnessmap_pars_fragment:Mb,shadowmap_pars_fragment:wb,shadowmap_pars_vertex:Sb,shadowmap_vertex:Tb,shadowmask_pars_fragment:Eb,skinbase_vertex:Ab,skinning_pars_vertex:Rb,skinning_vertex:Cb,skinnormal_vertex:Ib,specularmap_fragment:Pb,specularmap_pars_fragment:Lb,tonemapping_fragment:Db,tonemapping_pars_fragment:Nb,transmission_fragment:Ub,transmission_pars_fragment:Fb,uv_pars_fragment:Ob,uv_pars_vertex:zb,uv_vertex:kb,worldpos_vertex:Bb,background_vert:Hb,background_frag:Gb,backgroundCube_vert:Vb,backgroundCube_frag:Wb,cube_vert:$b,cube_frag:Xb,depth_vert:qb,depth_frag:Yb,distance_vert:Zb,distance_frag:Jb,equirect_vert:Kb,equirect_frag:jb,linedashed_vert:Qb,linedashed_frag:tM,meshbasic_vert:eM,meshbasic_frag:nM,meshlambert_vert:iM,meshlambert_frag:sM,meshmatcap_vert:rM,meshmatcap_frag:aM,meshnormal_vert:oM,meshnormal_frag:lM,meshphong_vert:cM,meshphong_frag:hM,meshphysical_vert:fM,meshphysical_frag:uM,meshtoon_vert:dM,meshtoon_frag:pM,points_vert:mM,points_frag:gM,shadow_vert:xM,shadow_frag:yM,sprite_vert:vM,sprite_frag:_M},Zl=class extends ai{constructor(t=1,e={}){super(t,t,e),this.isWebGLCubeRenderTarget=!0;let i={width:t,height:t,depth:1},s=[i,i,i,i,i,i];this.texture=new yl(s),this._setTextureOptions(e),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(t,e){this.texture.type=e.type,this.texture.colorSpace=e.colorSpace,this.texture.generateMipmaps=e.generateMipmaps,this.texture.minFilter=e.minFilter,this.texture.magFilter=e.magFilter;let i={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},s=new Ns(5,5,5),r=new ci({name:"CubemapFromEquirect",uniforms:Jr(i.uniforms),vertexShader:i.vertexShader,fragmentShader:i.fragmentShader,side:gn,blending:$r});r.uniforms.tEquirect.value=e;let a=new ie(s,r),o=e.minFilter;return e.minFilter===Yr&&(e.minFilter=kn),new oo(1,10,this).update(t,a),e.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(t,e=!0,i=!0,s=!0){let r=t.getRenderTarget();for(let a=0;a<6;a++)t.setRenderTarget(this,a),t.clear(e,i,s);t.setRenderTarget(r)}},qf=class{constructor(t,e){this._renderer=t,this._name=e,this._cubeCamera=new oo(1,10,null),this._boxMesh=new ie(new Ns(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null}fromTexture(t,e){let i;return t.mapping===Fs||t.mapping===fr?(this._cubemapMaterial===null&&(this._cubemapMaterial=Vg(this._name)),i=this._cubemapMaterial,i.uniforms.flipEnvMap.value=t.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=Gg(this._name)),i=this._equirectMaterial),i.uniforms.envMap.value=t,this.render(e,0,i),e}render(t,e,i){let s=this._boxMesh,r=this._cubeCamera;s.material=i,r.renderTarget=t,r.activeMipmapLevel=e;let a=t.width>>e;t.viewport.set(0,0,a,a),r.update(this._renderer,s),t.viewport.set(0,0,t.width,t.height)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=Vg(this._name),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=Gg(this._name),this._compileMaterial(this._equirectMaterial))}dispose(){this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._boxMesh.geometry.dispose()}_compileMaterial(t){this._boxMesh.material=t,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}};function Yf(n,t,e){return new Zl(n,{minFilter:Yr,generateMipmaps:t,type:Vi,colorSpace:hl,depthBuffer:e})}function go(n,t,e){return new ci({name:n,uniforms:t,vertexShader:oe.cube_vert,fragmentShader:e,side:gn,blending:$r,depthTest:!1,depthWrite:!1})}function Gg(n){return go(n+"EquirectangularToCubemap",{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function Vg(n){return go(n+"CubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureLod( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ), 0.0 ).rgb, 1.0 );

		}
	`)}var bM=256,Wg=256,MM=512,gp=class{constructor(t){this._cubeMapGenerator=new qf(t,"BackgroundBlur"),this._sourceTarget=null,this._blurMaterial=null}fromTexture(t,e,i=null){let s=e*9-1,r=(s<0?Math.max(s+1,0):Math.pow(2,s))/64,a=Math.min(Math.max(Wf(6/r),16),bM),o=Math.min(2*a,Wg),l=2/o,c=2/a,h=Math.max(Math.sqrt(Math.max(r*r-c*c/3-l*l/6,0)),.25*c);i!==null&&i.width!==a&&(i.dispose(),i=null),i===null&&(i=Yf(a,!1,!1),i.texture.minFilter=kn);let f=this._getSourceTarget(t);this._blurMaterial===null&&(this._blurMaterial=wM());let u=this._blurMaterial.uniforms;return u.envMap.value=f.texture,u.falloff.value=-.5/(h*h),u.level.value=Math.log2(f.width/o),u.sourceSize.value=o,u.radius.value=a>16?Math.ceil(4*h/l):0,this._cubeMapGenerator.render(i,0,this._blurMaterial),i}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._cubeMapGenerator.dispose()}_getSourceTarget(t){let e=t.image,s=t.mapping===Fs||t.mapping===fr?e[0].width||e[0].image.width:e.width/8,r=Math.min(Math.max(Wf(s),Wg),MM);return this._sourceTarget!==null&&this._sourceTarget.width!==r&&(this._sourceTarget.dispose(),this._sourceTarget=null),this._sourceTarget===null&&(this._sourceTarget=Yf(r,!0,!1)),this._cubeMapGenerator.fromTexture(t,this._sourceTarget),this._sourceTarget}};function wM(){return go("BackgroundBlur",{envMap:{value:null},falloff:{value:0},level:{value:0},sourceSize:{value:0},radius:{value:0}},`

		#include <common>

		uniform samplerCube envMap;
		uniform float falloff;
		uniform float level;
		uniform int sourceSize;
		uniform int radius;

		varying vec3 vWorldDirection;

		// The texels of a cube map get smaller towards the edges of a face.
		// Taps read a coarser level there, so that they do not skip texels.
		vec3 sampleSource( vec3 tap ) {

			vec3 a = abs( tap );

			float m = max( a.x, max( a.y, a.z ) );

			return textureLod( envMap, tap, m < 1.0 ? level - 2.0 * log2( m ) : level ).rgb;

		}

		void main() {

			vec3 direction = normalize( vWorldDirection );
			float spacing = 2.0 / float( sourceSize );
			vec3 color = vec3( 0.0 );
			float weightSum = 0.0;

			if ( radius > 0 ) {

				vec3 up = abs( direction.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
				vec3 tangent = normalize( cross( up, direction ) );
				vec3 bitangent = cross( direction, tangent );

				// Weight tangent-plane taps by angular Gaussian and solid angle.
				// Uniform bounds prevent loop unrolling.
				int radius2 = radius * radius;

				for ( int i = - radius; i <= radius; i ++ ) {

					int jMax = int( sqrt( float( radius2 - i * i ) + 0.5 ) );
					float ox = float( i ) * spacing;
					vec3 row = direction + ox * tangent;

					for ( int j = 0; j <= jMax; j ++ ) {

						float oy = float( j ) * spacing;
						float r2 = ox * ox + oy * oy;
						float theta = atan( sqrt( r2 ) );
						float invR = inversesqrt( 1.0 + r2 );
						float weight = exp( falloff * theta * theta ) * invR * invR * invR;
						vec3 dy = oy * bitangent;

						color += weight * sampleSource( row + dy );
						weightSum += weight;

						// Mirrored taps share Gaussian and solid angle weights.
						if ( j > 0 ) {

							color += weight * sampleSource( row - dy );
							weightSum += weight;

						}

					}

				}

			} else {

				// Wide blurs pair every texel of the source with its antipode.
				for ( int axis = 0; axis < 3; axis ++ ) {

					for ( int y = 0; y < sourceSize; y ++ ) {

						for ( int x = 0; x < sourceSize; x ++ ) {

							vec2 st = ( vec2( float( x ), float( y ) ) + 0.5 ) * spacing - 1.0;

							vec3 d = axis == 0 ? vec3( 1.0, st ) : axis == 1 ? vec3( st.x, 1.0, st.y ) : vec3( st, 1.0 );
							float r2 = dot( d, d );
							float solidAngle = inversesqrt( r2 * r2 * r2 );
							float theta = acos( clamp( dot( direction, d * inversesqrt( r2 ) ), - 1.0, 1.0 ) );
							float weight = exp( falloff * theta * theta ) * solidAngle;

							color += weight * textureLod( envMap, d, level ).rgb;
							weightSum += weight;

							theta = PI - theta;
							weight = exp( falloff * theta * theta ) * solidAngle;

							color += weight * textureLod( envMap, - d, level ).rgb;
							weightSum += weight;

						}

					}

				}

			}

			gl_FragColor = vec4( color / weightSum, 1.0 );

		}
	`)}var wt={common:{diffuse:{value:new Ft(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Jt},alphaMap:{value:null},alphaMapTransform:{value:new Jt},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Jt}},envmap:{envMap:{value:null},envMapRotation:{value:new Jt},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Jt}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Jt}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Jt},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Jt},normalScale:{value:new xt(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Jt},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Jt}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Jt}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Jt}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Ft(16777215)}},lights:{ambientLightColor:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]},probesIntensity:{value:[]}},points:{diffuse:{value:new Ft(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Jt},alphaTest:{value:0},uvTransform:{value:new Jt}},sprite:{diffuse:{value:new Ft(16777215)},opacity:{value:1},center:{value:new xt(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Jt},alphaMap:{value:null},alphaMapTransform:{value:new Jt},alphaTest:{value:0}}},ds={basic:{uniforms:Nn([wt.common,wt.specularmap,wt.envmap,wt.aomap,wt.lightmap,wt.fog]),vertexShader:oe.meshbasic_vert,fragmentShader:oe.meshbasic_frag},lambert:{uniforms:Nn([wt.common,wt.specularmap,wt.envmap,wt.aomap,wt.lightmap,wt.emissivemap,wt.bumpmap,wt.normalmap,wt.displacementmap,wt.fog,wt.lights,{emissive:{value:new Ft(0)},envMapIntensity:{value:1}}]),vertexShader:oe.meshlambert_vert,fragmentShader:oe.meshlambert_frag},phong:{uniforms:Nn([wt.common,wt.specularmap,wt.envmap,wt.aomap,wt.lightmap,wt.emissivemap,wt.bumpmap,wt.normalmap,wt.displacementmap,wt.fog,wt.lights,{emissive:{value:new Ft(0)},specular:{value:new Ft(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:oe.meshphong_vert,fragmentShader:oe.meshphong_frag},standard:{uniforms:Nn([wt.common,wt.envmap,wt.aomap,wt.lightmap,wt.emissivemap,wt.bumpmap,wt.normalmap,wt.displacementmap,wt.roughnessmap,wt.metalnessmap,wt.fog,wt.lights,{emissive:{value:new Ft(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:oe.meshphysical_vert,fragmentShader:oe.meshphysical_frag},toon:{uniforms:Nn([wt.common,wt.aomap,wt.lightmap,wt.emissivemap,wt.bumpmap,wt.normalmap,wt.displacementmap,wt.gradientmap,wt.fog,wt.lights,{emissive:{value:new Ft(0)}}]),vertexShader:oe.meshtoon_vert,fragmentShader:oe.meshtoon_frag},matcap:{uniforms:Nn([wt.common,wt.bumpmap,wt.normalmap,wt.displacementmap,wt.fog,{matcap:{value:null}}]),vertexShader:oe.meshmatcap_vert,fragmentShader:oe.meshmatcap_frag},points:{uniforms:Nn([wt.points,wt.fog]),vertexShader:oe.points_vert,fragmentShader:oe.points_frag},dashed:{uniforms:Nn([wt.common,wt.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:oe.linedashed_vert,fragmentShader:oe.linedashed_frag},depth:{uniforms:Nn([wt.common,wt.displacementmap]),vertexShader:oe.depth_vert,fragmentShader:oe.depth_frag},normal:{uniforms:Nn([wt.common,wt.bumpmap,wt.normalmap,wt.displacementmap,{opacity:{value:1}}]),vertexShader:oe.meshnormal_vert,fragmentShader:oe.meshnormal_frag},sprite:{uniforms:Nn([wt.sprite,wt.fog]),vertexShader:oe.sprite_vert,fragmentShader:oe.sprite_frag},background:{uniforms:{uvTransform:{value:new Jt},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:oe.background_vert,fragmentShader:oe.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Jt}},vertexShader:oe.backgroundCube_vert,fragmentShader:oe.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:oe.cube_vert,fragmentShader:oe.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:oe.equirect_vert,fragmentShader:oe.equirect_frag},distance:{uniforms:Nn([wt.common,wt.displacementmap,{referencePosition:{value:new z},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:oe.distance_vert,fragmentShader:oe.distance_frag},shadow:{uniforms:Nn([wt.lights,wt.fog,{color:{value:new Ft(0)},opacity:{value:1}}]),vertexShader:oe.shadow_vert,fragmentShader:oe.shadow_frag}};ds.physical={uniforms:Nn([ds.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Jt},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Jt},clearcoatNormalScale:{value:new xt(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Jt},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new Jt},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Jt},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Jt},sheen:{value:0},sheenColor:{value:new Ft(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Jt},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Jt},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Jt},transmissionSamplerSize:{value:new xt},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Jt},attenuationDistance:{value:0},attenuationColor:{value:new Ft(0)},specularColor:{value:new Ft(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Jt},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Jt},anisotropyVector:{value:new xt},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Jt}}]),vertexShader:oe.meshphysical_vert,fragmentShader:oe.meshphysical_frag};var $f={r:0,b:0,g:0},SM=new fe,h1=new Jt;h1.set(-1,0,0,0,1,0,0,0,1);function TM(n,t,e,i,s,r){let a=new Ft(0),o=s===!0?0:1,l,c,h=null,f=0,u=null,d=new WeakMap,p=null;function y(w){let _=w.isScene===!0?w.background:null;if(_&&_.isTexture){let m=_.mapping;(m===Fs||m===fr||m===zl||m===kl)&&w.backgroundBlurriness>0&&_.isPMREMTexture===!1?_=g(w):_=t.get(_)}return _}function g(w){let _=w.background,m=d.get(w);m===void 0&&(m={texture:null,version:0,blurriness:0,renderTarget:null,onTextureDispose:function(){m.texture.removeEventListener("dispose",m.onTextureDispose),m.texture=null,m.renderTarget.dispose(),m.renderTarget=null}},d.set(w,m));let M=w.backgroundBlurriness;if(m.texture!==_||m.version!==_.pmremVersion||m.blurriness!==M){let I=_.image;if(!(I&&(_.isCubeTexture===!0?I.length===6&&I.includes(void 0)===!1:I.height>0)))return null;p===null&&(p=new gp(n)),m.renderTarget=p.fromTexture(_,M,m.renderTarget),m.texture!==_&&(m.texture!==null&&m.texture.removeEventListener("dispose",m.onTextureDispose),_.addEventListener("dispose",m.onTextureDispose),m.texture=_),m.version=_.pmremVersion,m.blurriness=M}return m.renderTarget.texture}function x(w){let _=!1,m=y(w);m===null?T(a,o):m&&m.isColor&&(T(m,1),_=!0);let M=n.xr.getEnvironmentBlendMode();M==="additive"?e.buffers.color.setClear(0,0,0,1,r):M==="alpha-blend"&&e.buffers.color.setClear(0,0,0,0,r),(n.autoClear||_)&&(e.buffers.depth.setTest(!0),e.buffers.depth.setMask(!0),e.buffers.color.setMask(!0),n.clear(n.autoClearColor,n.autoClearDepth,n.autoClearStencil))}function b(w,_){let m=y(_);m&&m.isCubeTexture?(c===void 0&&(c=new ie(new Ns(1,1,1),new ci({name:"BackgroundCubeMaterial",uniforms:Jr(ds.backgroundCube.uniforms),vertexShader:ds.backgroundCube.vertexShader,fragmentShader:ds.backgroundCube.fragmentShader,side:gn,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(M,I,R){this.matrixWorld.copyPosition(R.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),i.update(c)),c.material.uniforms.envMap.value=m,c.material.uniforms.backgroundBlurriness.value=_.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=_.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(SM.makeRotationFromEuler(_.backgroundRotation)).transpose(),m.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(h1),c.material.toneMapped=me.getTransfer(m.colorSpace)!==Te,(h!==m||f!==m.version||u!==n.toneMapping)&&(c.material.needsUpdate=!0,h=m,f=m.version,u=n.toneMapping),c.layers.enableAll(),w.unshift(c,c.geometry,c.material,0,0,null)):m&&m.isTexture&&(l===void 0&&(l=new ie(new li(2,2),new ci({name:"BackgroundMaterial",uniforms:Jr(ds.background.uniforms),vertexShader:ds.background.vertexShader,fragmentShader:ds.background.fragmentShader,side:hr,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),i.update(l)),l.material.uniforms.t2D.value=m,l.material.uniforms.backgroundIntensity.value=_.backgroundIntensity,l.material.toneMapped=me.getTransfer(m.colorSpace)!==Te,m.matrixAutoUpdate===!0&&m.updateMatrix(),l.material.uniforms.uvTransform.value.copy(m.matrix),(h!==m||f!==m.version||u!==n.toneMapping)&&(l.material.needsUpdate=!0,h=m,f=m.version,u=n.toneMapping),l.layers.enableAll(),w.unshift(l,l.geometry,l.material,0,0,null))}function T(w,_){w.getRGB($f,hp(n)),e.buffers.color.setClear($f.r,$f.g,$f.b,_,r)}function v(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),d=new WeakMap,p!==null&&(p.dispose(),p=null)}return{getClearColor:function(){return a},setClearColor:function(w,_=1){a.set(w),o=_,T(a,o)},getClearAlpha:function(){return o},setClearAlpha:function(w){o=w,T(a,o)},render:x,addToRenderList:b,dispose:v}}function EM(n,t){let e=n.getParameter(n.MAX_VERTEX_ATTRIBS),i={},s=u(null),r=s,a=!1;function o(D,O,L,B,W){let $=!1,N=f(D,B,L,O);r!==N&&(r=N,c(r.object)),$=d(D,B,L,W),$&&p(D,B,L,W),W!==null&&t.update(W,n.ELEMENT_ARRAY_BUFFER),($||a)&&(a=!1,v(D,O,L,B),W!==null&&n.bindBuffer(n.ELEMENT_ARRAY_BUFFER,t.get(W).buffer))}function l(){return n.createVertexArray()}function c(D){return n.bindVertexArray(D)}function h(D){return n.deleteVertexArray(D)}function f(D,O,L,B){let W=B.wireframe===!0,$=i[O.id];$===void 0&&($={},i[O.id]=$);let N=D.isInstancedMesh===!0?D.id:0,H=$[N];H===void 0&&(H={},$[N]=H);let X=H[L.id];X===void 0&&(X={},H[L.id]=X);let K=X[W];return K===void 0&&(K=u(l()),X[W]=K),K}function u(D){let O=[],L=[],B=[];for(let W=0;W<e;W++)O[W]=0,L[W]=0,B[W]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:O,enabledAttributes:L,attributeDivisors:B,object:D,attributes:{},index:null}}function d(D,O,L,B){let W=r.attributes,$=O.attributes,N=0,H=L.getAttributes();for(let X in H)if(H[X].location>=0){let ot=W[X],Et=$[X];if(Et===void 0&&(X==="instanceMatrix"&&D.instanceMatrix&&(Et=D.instanceMatrix),X==="instanceColor"&&D.instanceColor&&(Et=D.instanceColor)),ot===void 0||ot.attribute!==Et||Et&&ot.data!==Et.data)return!0;N++}return r.attributesNum!==N||r.index!==B}function p(D,O,L,B){let W={},$=O.attributes,N=0,H=L.getAttributes();for(let X in H)if(H[X].location>=0){let ot=$[X];ot===void 0&&(X==="instanceMatrix"&&D.instanceMatrix&&(ot=D.instanceMatrix),X==="instanceColor"&&D.instanceColor&&(ot=D.instanceColor));let Et={};Et.attribute=ot,ot&&ot.data&&(Et.data=ot.data),W[X]=Et,N++}r.attributes=W,r.attributesNum=N,r.index=B}function y(){let D=r.newAttributes;for(let O=0,L=D.length;O<L;O++)D[O]=0}function g(D){x(D,0)}function x(D,O){let L=r.newAttributes,B=r.enabledAttributes,W=r.attributeDivisors;L[D]=1,B[D]===0&&(n.enableVertexAttribArray(D),B[D]=1),W[D]!==O&&(n.vertexAttribDivisor(D,O),W[D]=O)}function b(){let D=r.newAttributes,O=r.enabledAttributes;for(let L=0,B=O.length;L<B;L++)O[L]!==D[L]&&(n.disableVertexAttribArray(L),O[L]=0)}function T(D,O,L,B,W,$,N){N===!0?n.vertexAttribIPointer(D,O,L,W,$):n.vertexAttribPointer(D,O,L,B,W,$)}function v(D,O,L,B){y();let W=B.attributes,$=L.getAttributes(),N=O.defaultAttributeValues;for(let H in $){let X=$[H];if(X.location>=0){let K=W[H];if(K===void 0&&(H==="instanceMatrix"&&D.instanceMatrix&&(K=D.instanceMatrix),H==="instanceColor"&&D.instanceColor&&(K=D.instanceColor)),K!==void 0){let ot=K.normalized,Et=K.itemSize,Zt=t.get(K);if(Zt===void 0)continue;let G=Zt.buffer,it=Zt.type,yt=Zt.bytesPerElement,Rt=it===n.INT||it===n.UNSIGNED_INT||K.gpuType===af;if(K.isInterleavedBufferAttribute){let _t=K.data,ne=_t.isInterleavedBuffer===!0?_t.stride:_t.itemSize,tn=K.offset;if(_t.isInstancedInterleavedBuffer||_t.isInstancedBufferAttribute){for(let Vt=0;Vt<X.locationSize;Vt++)x(X.location+Vt,_t.meshPerAttribute);D.isInstancedMesh!==!0&&B._maxInstanceCount===void 0&&(B._maxInstanceCount=_t.meshPerAttribute*_t.count)}else for(let Vt=0;Vt<X.locationSize;Vt++)g(X.location+Vt);n.bindBuffer(n.ARRAY_BUFFER,G);for(let Vt=0;Vt<X.locationSize;Vt++)T(X.location+Vt,Et/X.locationSize,it,ot,ne*yt,(tn+Et/X.locationSize*Vt)*yt,Rt)}else{if(K.isInstancedBufferAttribute){for(let _t=0;_t<X.locationSize;_t++)x(X.location+_t,K.meshPerAttribute);D.isInstancedMesh!==!0&&B._maxInstanceCount===void 0&&(B._maxInstanceCount=K.meshPerAttribute*K.count)}else for(let _t=0;_t<X.locationSize;_t++)g(X.location+_t);n.bindBuffer(n.ARRAY_BUFFER,G);for(let _t=0;_t<X.locationSize;_t++)T(X.location+_t,Et/X.locationSize,it,ot,Et*yt,Et/X.locationSize*_t*yt,Rt)}}else if(N!==void 0){let ot=N[H];if(ot!==void 0)switch(ot.length){case 2:n.vertexAttrib2fv(X.location,ot);break;case 3:n.vertexAttrib3fv(X.location,ot);break;case 4:n.vertexAttrib4fv(X.location,ot);break;default:n.vertexAttrib1fv(X.location,ot)}}}}b()}function w(){I();for(let D in i){let O=i[D];for(let L in O){let B=O[L];for(let W in B){let $=B[W];for(let N in $)h($[N].object),delete $[N];delete B[W]}}delete i[D]}}function _(D){if(i[D.id]===void 0)return;let O=i[D.id];for(let L in O){let B=O[L];for(let W in B){let $=B[W];for(let N in $)h($[N].object),delete $[N];delete B[W]}}delete i[D.id]}function m(D){for(let O in i){let L=i[O];for(let B in L){let W=L[B];if(W[D.id]===void 0)continue;let $=W[D.id];for(let N in $)h($[N].object),delete $[N];delete W[D.id]}}}function M(D){for(let O in i){let L=i[O],B=D.isInstancedMesh===!0?D.id:0,W=L[B];if(W!==void 0){for(let $ in W){let N=W[$];for(let H in N)h(N[H].object),delete N[H];delete W[$]}delete L[B],Object.keys(L).length===0&&delete i[O]}}}function I(){R(),a=!0,r!==s&&(r=s,c(r.object))}function R(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:o,reset:I,resetDefaultState:R,dispose:w,releaseStatesOfGeometry:_,releaseStatesOfObject:M,releaseStatesOfProgram:m,initAttributes:y,enableAttribute:g,disableUnusedAttributes:b}}function AM(n,t,e){let i;function s(l){i=l}function r(l,c){n.drawArrays(i,l,c),e.update(c,i,1)}function a(l,c,h){h!==0&&(n.drawArraysInstanced(i,l,c,h),e.update(c,i,h))}function o(l,c,h){if(h===0)return;t.get("WEBGL_multi_draw").multiDrawArraysWEBGL(i,l,0,c,0,h);let u=0;for(let d=0;d<h;d++)u+=c[d];e.update(u,i,1)}this.setMode=s,this.render=r,this.renderInstances=a,this.renderMultiDraw=o}function RM(n,t,e,i){let s;function r(){if(s!==void 0)return s;if(t.has("EXT_texture_filter_anisotropic")===!0){let m=t.get("EXT_texture_filter_anisotropic");s=n.getParameter(m.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function a(m){return!(m!==Wi&&i.convert(m)!==n.getParameter(n.IMPLEMENTATION_COLOR_READ_FORMAT))}function o(m){let M=m===Vi&&(t.has("EXT_color_buffer_half_float")||t.has("EXT_color_buffer_float"));return!(m!==Jn&&m!==Vn&&!M&&i.convert(m)!==n.getParameter(n.IMPLEMENTATION_COLOR_READ_TYPE))}function l(m){if(m==="highp"){if(n.getShaderPrecisionFormat(n.VERTEX_SHADER,n.HIGH_FLOAT).precision>0&&n.getShaderPrecisionFormat(n.FRAGMENT_SHADER,n.HIGH_FLOAT).precision>0)return"highp";m="mediump"}return m==="mediump"&&n.getShaderPrecisionFormat(n.VERTEX_SHADER,n.MEDIUM_FLOAT).precision>0&&n.getShaderPrecisionFormat(n.FRAGMENT_SHADER,n.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=e.precision!==void 0?e.precision:"highp",h=l(c);h!==c&&(Bt("WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);let f=e.reversedDepthBuffer===!0&&t.has("EXT_clip_control"),u=e.logarithmicDepthBuffer===!0&&f===!1;e.reversedDepthBuffer===!0&&f===!1&&Bt("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer."),e.logarithmicDepthBuffer===!0&&f===!0&&Bt("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");let d=n.getParameter(n.MAX_TEXTURE_IMAGE_UNITS),p=n.getParameter(n.MAX_VERTEX_TEXTURE_IMAGE_UNITS),y=n.getParameter(n.MAX_TEXTURE_SIZE),g=n.getParameter(n.MAX_CUBE_MAP_TEXTURE_SIZE),x=n.getParameter(n.MAX_VERTEX_ATTRIBS),b=n.getParameter(n.MAX_VERTEX_UNIFORM_VECTORS),T=n.getParameter(n.MAX_VARYING_VECTORS),v=n.getParameter(n.MAX_FRAGMENT_UNIFORM_VECTORS),w=n.getParameter(n.MAX_SAMPLES),_=n.getParameter(n.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:a,textureTypeReadable:o,precision:c,logarithmicDepthBuffer:u,reversedDepthBuffer:f,maxTextures:d,maxVertexTextures:p,maxTextureSize:y,maxCubemapSize:g,maxAttributes:x,maxVertexUniforms:b,maxVaryings:T,maxFragmentUniforms:v,maxSamples:w,samples:_}}function CM(n){let t=this,e=null,i=0,s=!1,r=!1,a=new ri,o=new Jt,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(f,u){let d=f.length!==0||u||i!==0||s;return s=u,i=f.length,d},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(f,u){e=h(f,u,0)},this.setState=function(f,u,d){let p=f.clippingPlanes,y=f.clipIntersection,g=f.clipShadows,x=n.get(f);if(!s||p===null||p.length===0||r&&!g)r?h(null):c();else{let b=r?0:i,T=b*4,v=x.clippingState||null;l.value=v,v=h(p,u,T,d);for(let w=0;w!==T;++w)v[w]=e[w];x.clippingState=v,this.numIntersection=y?this.numPlanes:0,this.numPlanes+=b}};function c(){l.value!==e&&(l.value=e,l.needsUpdate=i>0),t.numPlanes=i,t.numIntersection=0}function h(f,u,d,p){let y=f!==null?f.length:0,g=null;if(y!==0){if(g=l.value,p!==!0||g===null){let x=d+y*4,b=u.matrixWorldInverse;o.getNormalMatrix(b),(g===null||g.length<x)&&(g=new Float32Array(x));for(let T=0,v=d;T!==y;++T,v+=4)a.copy(f[T]).applyMatrix4(b,o),a.normal.toArray(g,v),g[v+3]=a.constant}l.value=g,l.needsUpdate=!0}return t.numPlanes=y,t.numIntersection=0,g}}var $g=256,IM=3,PM=20,f1=256,u1=16,LM=3,DM=new z,NM=new Ft,mo=class n{constructor(t){this._renderer=t,this._cubeSize=0,this._sourceTarget=null,this._cubeMapGenerator=new qf(t,"PMREM"),this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(t,e=0,i=.1,s=100,r={}){let{size:a=256,position:o=DM}=r,l=this._renderer;this._setSize(a);let c=this._allocateTarget(),h=this._getSourceTarget(!0);e>0&&(h.texture.mipmapsAutoUpdate=!1);let f=l.autoClear,u=l.autoClearColor,d=l.autoClearDepth,p=l.autoClearStencil,y=t.background;l.autoClear=!0,l.autoClearColor=!0,l.autoClearDepth=!0,l.autoClearStencil=!0,y===null&&(t.background=l.getClearColor(NM));let g=new oo(i,s,h);return g.position.copy(o),g.update(l,t),l.autoClear=f,l.autoClearColor=u,l.autoClearDepth=d,l.autoClearStencil=p,t.background=y,e>0&&(h.texture.mipmapsAutoUpdate=!0,this._blur(c,e)),this._applyPMREM(c),c}fromEquirectangular(t,e=null){return this._fromTexture(t,e)}fromCubemap(t,e=null){return this._fromTexture(t,e)}compileCubemapShader(){this._cubeMapGenerator.compileCubemapShader()}compileEquirectangularShader(){this._cubeMapGenerator.compileEquirectangularShader()}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._cubeMapGenerator.dispose()}static lodToRoughness(t,e){return e>0?1-Math.sqrt(1-t/e):0}_setSize(t){this._cubeSize=Math.max($g,Wf(t))}_fromTexture(t,e){t.mapping===Fs||t.mapping===fr?this._setSize(t.image.length===0?$g:t.image[0].width||t.image[0].image.width):this._setSize(t.image.width/4);let i=e||this._allocateTarget();return this._cubeMapGenerator.fromTexture(t,this._getSourceTarget()),this._applyPMREM(i),i}_allocateTarget(){let t=this._cubeSize,e=Yf(t,!1,!1),i=Math.log2(t)-IM;for(let s=0;s<=i;s++)e.texture.mipmaps.push({width:t>>s,height:t>>s});return e.texture.name="PMREM",e.texture.isPMREMTexture=!0,e}_getSourceTarget(t=!1){let e=this._cubeSize,i=this._sourceTarget;return(i===null||i.width!==e||t&&i.depthBuffer===!1)&&(i!==null&&i.dispose(),this._sourceTarget=Yf(e,!0,t)),this._sourceTarget}_applyPMREM(t){this._ggxMaterial===null&&(this._ggxMaterial=UM(),this._integrationMaterial=FM());let e=this._cubeSize,i=t.texture.mipmaps.length-1,s=this._ggxMaterial.uniforms;s.envMap.value=this._sourceTarget.texture;let r=this._integrationMaterial.uniforms;r.envMap.value=this._sourceTarget.texture,r.sourceLod.value=Math.log2(e/u1);for(let a=0;a<=i;a++){let o=n.lodToRoughness(a,i);if(a>i-LM)r.roughness.value=o,this._cubeMapGenerator.render(t,a,this._integrationMaterial);else{let l=o>0?Math.log2(e)+.5*Math.log2(6/(f1*Math.pow(o,4)))+.5:0;s.roughness.value=o,s.lodBias.value=l,this._cubeMapGenerator.render(t,a,this._ggxMaterial)}}}_blur(t,e){this._blurMaterial===null&&(this._blurMaterial=OM());let i=this._blurMaterial,s=i.uniforms,r=this._sourceTarget;s.sigma.value=Math.min(e,Math.PI)/Math.SQRT2,s.envMap.value=r.texture,this._cubeMapGenerator.render(t,0,i),s.envMap.value=t.texture,this._cubeMapGenerator.render(r,0,i)}};function UM(){return go("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${f1}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function FM(){return go("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:u1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function OM(){return go("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${PM}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`)}function zM(n){let t=new WeakMap,e=new WeakMap,i=null;function s(u,d=!1){return u==null?null:d?a(u):r(u)}function r(u){if(u&&u.isTexture){let d=u.mapping;if(d===zl||d===kl)if(t.has(u)){let p=t.get(u).texture;return o(p,u.mapping)}else{let p=u.image;if(p&&p.height>0){let y=new Zl(p.height);return y.fromEquirectangularTexture(n,u),t.set(u,y),u.addEventListener("dispose",c),o(y.texture,u.mapping)}else return null}}return u}function a(u){if(u&&u.isTexture&&u.isPMREMTexture!==!0){let d=u.mapping,p=d===zl||d===kl,y=d===Fs||d===fr;if(p||y){let g=e.get(u),x=g!==void 0?g.texture.pmremVersion:0;if(u.isRenderTargetTexture&&u.pmremVersion!==x)return i===null&&(i=new mo(n)),g=p?i.fromEquirectangular(u,g):i.fromCubemap(u,g),g.texture.pmremVersion=u.pmremVersion,e.set(u,g),g.texture;if(g!==void 0)return g.texture;{let b=u.image;return p&&b&&b.height>0||y&&b&&l(b)?(i===null&&(i=new mo(n)),g=p?i.fromEquirectangular(u):i.fromCubemap(u),g.texture.pmremVersion=u.pmremVersion,e.set(u,g),u.addEventListener("dispose",h),g.texture):null}}}return u}function o(u,d){return d===zl?u.mapping=Fs:d===kl&&(u.mapping=fr),u}function l(u){let d=0,p=6;for(let y=0;y<p;y++)u[y]!==void 0&&d++;return d===p}function c(u){let d=u.target;d.removeEventListener("dispose",c);let p=t.get(d);p!==void 0&&(t.delete(d),p.dispose())}function h(u){let d=u.target;d.removeEventListener("dispose",h);let p=e.get(d);p!==void 0&&(e.delete(d),p.dispose())}function f(){t=new WeakMap,e=new WeakMap,i!==null&&(i.dispose(),i=null)}return{get:s,dispose:f}}function kM(n){let t={};function e(i){if(t[i]!==void 0)return t[i];let s=n.getExtension(i);return t[i]=s,s}return{has:function(i){return e(i)!==null},init:function(){e("EXT_color_buffer_float"),e("WEBGL_clip_cull_distance"),e("OES_texture_float_linear"),e("EXT_color_buffer_half_float"),e("WEBGL_multisampled_render_to_texture"),e("WEBGL_render_shared_exponent")},get:function(i){let s=e(i);return s===null&&rs("WebGLRenderer: "+i+" extension not supported."),s}}}function BM(n,t,e,i){let s={},r=new WeakMap,a=new FinalizationRegistry(p=>delete s[p]);function o(p){l(p.target)}function l(p){p.index!==null&&t.remove(p.index);for(let g in p.attributes)t.remove(p.attributes[g]);p.removeEventListener("dispose",o),delete s[p.id],a.unregister(p);let y=r.get(p);y&&(t.remove(y),r.delete(p)),i.releaseStatesOfGeometry(p),p.isInstancedBufferGeometry===!0&&delete p._maxInstanceCount,e.memory.geometries--}function c(p,y){return s[y.id]!==void 0||(y.addEventListener("dispose",o),s[y.id]=new WeakRef(y),a.register(y,y.id,y),e.memory.geometries++),y}function h(p){let y=p.attributes;for(let g in y)t.update(y[g],n.ARRAY_BUFFER)}function f(p){let y=p.index,g=p.attributes.position,x=0;if(g===void 0)return;let b=y!==null?y.count:g.count-1,T=g.count>=65535?Qa:ja,v=new T(Math.ceil(b/3)*6,1),w=v.array;if(y!==null){let m=y.array;x=y.version;for(let M=0,I=0;M<b;M+=3){let R=m[M+0],D=m[M+1],O=m[M+2];w[I++]=R,w[I++]=D,w[I++]=D,w[I++]=O,w[I++]=O,w[I++]=R}}else{x=g.version;for(let m=0,M=0;m<b;m+=3){let I=m+0,R=m+1,D=m+2;w[M++]=I,w[M++]=R,w[M++]=R,w[M++]=D,w[M++]=D,w[M++]=I}}v.version=x;let _=r.get(p);_&&t.remove(_),r.set(p,v)}function u(p){let y=r.get(p);if(y){let g=p.index;g!==null&&y.version<g.version&&f(p)}else f(p);return r.get(p)}function d(){for(let p in s){let y=s[p].deref();y!==void 0&&l(y)}}return{get:c,update:h,getWireframeAttribute:u,dispose:d}}function HM(n,t,e){let i;function s(f){i=f}let r,a;function o(f){r=f.type,a=f.bytesPerElement}function l(f,u){n.drawElements(i,u,r,f*a),e.update(u,i,1)}function c(f,u,d){d!==0&&(n.drawElementsInstanced(i,u,r,f*a,d),e.update(u,i,d))}function h(f,u,d){if(d===0)return;t.get("WEBGL_multi_draw").multiDrawElementsWEBGL(i,u,0,r,f,0,d);let y=0;for(let g=0;g<d;g++)y+=u[g];e.update(y,i,1)}this.setMode=s,this.setIndex=o,this.render=l,this.renderInstances=c,this.renderMultiDraw=h}function GM(n){let t={geometries:0,textures:0},e={frame:0,calls:0,triangles:0,points:0,lines:0};function i(r,a,o){switch(e.calls++,a){case n.TRIANGLES:e.triangles+=o*(r/3);break;case n.LINES:e.lines+=o*(r/2);break;case n.LINE_STRIP:e.lines+=o*(r-1);break;case n.LINE_LOOP:e.lines+=o*r;break;case n.POINTS:e.points+=o*r;break;default:Ht("WebGLInfo: Unknown draw mode:",a);break}}function s(){e.calls=0,e.triangles=0,e.points=0,e.lines=0}return{memory:t,render:e,programs:null,autoReset:!0,reset:s,update:i}}function VM(n,t,e){let i=new WeakMap,s=new Le;function r(a,o,l){let c=a.morphTargetInfluences,h=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,f=h!==void 0?h.length:0,u=i.get(o);if(u===void 0||u.count!==f){let I=function(){m.dispose(),i.delete(o),o.removeEventListener("dispose",I)};u!==void 0&&u.texture.dispose();let d=o.morphAttributes.position!==void 0,p=o.morphAttributes.normal!==void 0,y=o.morphAttributes.color!==void 0,g=o.morphAttributes.position||[],x=o.morphAttributes.normal||[],b=o.morphAttributes.color||[],T=0;d===!0&&(T=1),p===!0&&(T=2),y===!0&&(T=3);let v=o.attributes.position.count*T,w=1;v>t.maxTextureSize&&(w=Math.ceil(v/t.maxTextureSize),v=t.maxTextureSize);let _=new Float32Array(v*w*4*f),m=new dl(_,v,w,f);m.type=Vn,m.needsUpdate=!0;let M=T*4;for(let R=0;R<f;R++){let D=g[R],O=x[R],L=b[R],B=v*w*4*R;for(let W=0;W<D.count;W++){let $=W*M;d===!0&&(s.fromBufferAttribute(D,W),_[B+$+0]=s.x,_[B+$+1]=s.y,_[B+$+2]=s.z,_[B+$+3]=0),p===!0&&(s.fromBufferAttribute(O,W),_[B+$+4]=s.x,_[B+$+5]=s.y,_[B+$+6]=s.z,_[B+$+7]=0),y===!0&&(s.fromBufferAttribute(L,W),_[B+$+8]=s.x,_[B+$+9]=s.y,_[B+$+10]=s.z,_[B+$+11]=L.itemSize===4?s.w:1)}}u={count:f,texture:m,size:new xt(v,w)},i.set(o,u),o.addEventListener("dispose",I)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)l.getUniforms().setValue(n,"morphTexture",a.morphTexture,e);else{let d=0;for(let y=0;y<c.length;y++)d+=c[y];let p=o.morphTargetsRelative?1:1-d;l.getUniforms().setValue(n,"morphTargetBaseInfluence",p),l.getUniforms().setValue(n,"morphTargetInfluences",c)}l.getUniforms().setValue(n,"morphTargetsTexture",u.texture,e),l.getUniforms().setValue(n,"morphTargetsTextureSize",u.size)}return{update:r}}function WM(n,t,e,i,s){let r=new WeakMap;function a(c){let h=s.render.frame,f=c.geometry,u=t.get(c,f);if(r.get(u)!==h&&(t.update(u),r.set(u,h)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),r.get(c)!==h&&(e.update(c.instanceMatrix,n.ARRAY_BUFFER),c.instanceColor!==null&&e.update(c.instanceColor,n.ARRAY_BUFFER),r.set(c,h))),c.isSkinnedMesh){let d=c.skeleton;r.get(d)!==h&&(d.update(),r.set(d,h))}return u}function o(){r=new WeakMap}function l(c){let h=c.target;h.removeEventListener("dispose",l),i.releaseStatesOfObject(h),e.remove(h.instanceMatrix),h.instanceColor!==null&&e.remove(h.instanceColor)}return{update:a,dispose:o}}var $M={[Vd]:"LINEAR_TONE_MAPPING",[Wd]:"REINHARD_TONE_MAPPING",[$d]:"CINEON_TONE_MAPPING",[Xd]:"ACES_FILMIC_TONE_MAPPING",[Yd]:"AGX_TONE_MAPPING",[ho]:"NEUTRAL_TONE_MAPPING",[qd]:"CUSTOM_TONE_MAPPING"};function XM(n,t,e,i,s,r){let a=new ai(t,e,{type:n,depthBuffer:s,stencilBuffer:r,samples:i?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),o=null,l=null,c=null,h=new We;h.setAttribute("position",new Qt([-1,3,0,-1,-1,0,3,-1,0],3)),h.setAttribute("uv",new Qt([0,2,0,0,2,0],2));let f=new Hh({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),u=new ie(h,f),d=new Dl(-1,1,1,-1,0,1),p=null,y=null,g=!1,x,b=null,T=[],v=!1,w=performance.now();this.setSize=function(_,m){a.setSize(_,m),o!==null&&o.setSize(_,m),l!==null&&l.setSize(_,m);for(let M=0;M<T.length;M++){let I=T[M];I.setSize&&I.setSize(_,m)}},this.setEffects=function(_){T=_,v=T.length>0&&T[0].isRenderPass===!0;let m=a.width,M=a.height;T.length>0&&o===null&&(o=new ai(m,M,{type:Vi,depthBuffer:!1,stencilBuffer:!1}),l=new ai(m,M,{type:Vi,depthBuffer:!1,stencilBuffer:!1}));let I=s===!0&&T.some(R=>R.needsDepthTexture===!0);I!==(a.depthTexture!==null)&&(I===!0&&c===null&&(c=new Ds(m,M),r===!0&&(c.format=fs,c.type=Zr)),a.dispose(),a.depthTexture=I?c:null,a.resolveDepthBuffer=I,a.storeMultisampledDepthBuffer=I);for(let R=0;R<T.length;R++){let D=T[R];D.setSize&&D.setSize(m,M),I&&D.needsDepthTexture===!0&&D.setDepthTexture&&D.setDepthTexture(c)}},this.begin=function(_,m){if(g||_.toneMapping===hs&&T.length===0)return!1;if(b=m,m!==null){let M=m.width,I=m.height;(a.width!==M||a.height!==I)&&this.setSize(M,I)}return v===!1&&_.setRenderTarget(a),x=_.toneMapping,_.toneMapping=hs,!0},this.hasRenderPass=function(){return v},this.end=function(_){_.toneMapping=x,g=!0;let m=performance.now(),M=(m-w)/1e3;w=m;let I=a,R=o;for(let D=0;D<T.length;D++){let O=T[D];O.enabled!==!1&&(O.render(_,R,I,M),O.needsSwap!==!1&&(I=R,R=R===o?l:o))}if(p!==_.outputColorSpace||y!==_.toneMapping){p=_.outputColorSpace,y=_.toneMapping,f.defines={},me.getTransfer(p)===Te&&(f.defines.SRGB_TRANSFER="");let D=$M[y];D&&(f.defines[D]=""),f.needsUpdate=!0}f.uniforms.tDiffuse.value=I.texture,_.setRenderTarget(b),_.render(u,d),b=null,g=!1},this.isCompositing=function(){return g},this.dispose=function(){a.dispose(),o!==null&&o.dispose(),l!==null&&l.dispose(),c!==null&&c.dispose(),h.dispose(),f.dispose()}}var d1=new Bn,p1=new Ds(1,1),m1=new vl(1),g1=new dl,x1=new Rh,y1=new yl,Xg=[],qg=[],Yg=new Float32Array(16),Zg=new Float32Array(9),Jg=new Float32Array(4);function xo(n,t,e){let i=n[0];if(i<=0||i>0)return n;let s=t*e,r=Xg[s];if(r===void 0&&(r=new Float32Array(s),Xg[s]=r),t!==0){i.toArray(r,0);for(let a=1,o=0;a!==t;++a)o+=e,n[a].toArray(r,o)}return r}function hn(n,t){if(n.length!==t.length)return!1;for(let e=0,i=n.length;e<i;e++)if(n[e]!==t[e])return!1;return!0}function fn(n,t){for(let e=0,i=t.length;e<i;e++)n[e]=t[e]}function Zf(n,t){let e=qg[t];e===void 0&&(e=new Int32Array(t),qg[t]=e);for(let i=0;i!==t;++i)e[i]=n.allocateTextureUnit();return e}function qM(n,t){let e=this.cache;e[0]!==t&&(n.uniform1f(this.addr,t),e[0]=t)}function YM(n,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(n.uniform2f(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(hn(e,t))return;n.uniform2fv(this.addr,t),fn(e,t)}}function ZM(n,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(n.uniform3f(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else if(t.r!==void 0)(e[0]!==t.r||e[1]!==t.g||e[2]!==t.b)&&(n.uniform3f(this.addr,t.r,t.g,t.b),e[0]=t.r,e[1]=t.g,e[2]=t.b);else{if(hn(e,t))return;n.uniform3fv(this.addr,t),fn(e,t)}}function JM(n,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(n.uniform4f(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(hn(e,t))return;n.uniform4fv(this.addr,t),fn(e,t)}}function KM(n,t){let e=this.cache,i=t.elements;if(i===void 0){if(hn(e,t))return;n.uniformMatrix2fv(this.addr,!1,t),fn(e,t)}else{if(hn(e,i))return;Jg.set(i),n.uniformMatrix2fv(this.addr,!1,Jg),fn(e,i)}}function jM(n,t){let e=this.cache,i=t.elements;if(i===void 0){if(hn(e,t))return;n.uniformMatrix3fv(this.addr,!1,t),fn(e,t)}else{if(hn(e,i))return;Zg.set(i),n.uniformMatrix3fv(this.addr,!1,Zg),fn(e,i)}}function QM(n,t){let e=this.cache,i=t.elements;if(i===void 0){if(hn(e,t))return;n.uniformMatrix4fv(this.addr,!1,t),fn(e,t)}else{if(hn(e,i))return;Yg.set(i),n.uniformMatrix4fv(this.addr,!1,Yg),fn(e,i)}}function t2(n,t){let e=this.cache;t=Number(t),e[0]!==t&&(n.uniform1i(this.addr,t),e[0]=t)}function e2(n,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(n.uniform2i(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(hn(e,t))return;n.uniform2iv(this.addr,t),fn(e,t)}}function n2(n,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(n.uniform3i(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(hn(e,t))return;n.uniform3iv(this.addr,t),fn(e,t)}}function i2(n,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(n.uniform4i(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(hn(e,t))return;n.uniform4iv(this.addr,t),fn(e,t)}}function s2(n,t){let e=this.cache;e[0]!==t&&(n.uniform1ui(this.addr,t),e[0]=t)}function r2(n,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(n.uniform2ui(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(hn(e,t))return;n.uniform2uiv(this.addr,t),fn(e,t)}}function a2(n,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(n.uniform3ui(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(hn(e,t))return;n.uniform3uiv(this.addr,t),fn(e,t)}}function o2(n,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(n.uniform4ui(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(hn(e,t))return;n.uniform4uiv(this.addr,t),fn(e,t)}}function Jf(n){return n.version===0&&(n.compareFunction=rp,n.needsUpdate=!0),n}function l2(n,t,e){let i=this.cache,s=e.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s);let r;this.type===n.SAMPLER_2D_SHADOW?r=Jf(p1):r=d1,e.setTexture2D(t||r,s)}function c2(n,t,e){let i=this.cache,s=e.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s),e.setTexture3D(t||x1,s)}function h2(n,t,e){let i=this.cache,s=e.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s);let r;this.type===n.SAMPLER_CUBE_SHADOW?r=Jf(m1):r=y1,e.setTextureCube(t||r,s)}function f2(n,t,e){let i=this.cache,s=e.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s),e.setTexture2DArray(t||g1,s)}function u2(n){switch(n){case 5126:return qM;case 35664:return YM;case 35665:return ZM;case 35666:return JM;case 35674:return KM;case 35675:return jM;case 35676:return QM;case 5124:case 35670:return t2;case 35667:case 35671:return e2;case 35668:case 35672:return n2;case 35669:case 35673:return i2;case 5125:return s2;case 36294:return r2;case 36295:return a2;case 36296:return o2;case 35678:case 36198:case 36298:case 36306:case 35682:return l2;case 35679:case 36299:case 36307:return c2;case 35680:case 36300:case 36308:case 36293:return h2;case 36289:case 36303:case 36311:case 36292:return f2}}function d2(n,t){n.uniform1fv(this.addr,t)}function p2(n,t){let e=xo(t,this.size,2);n.uniform2fv(this.addr,e)}function m2(n,t){let e=xo(t,this.size,3);n.uniform3fv(this.addr,e)}function g2(n,t){let e=xo(t,this.size,4);n.uniform4fv(this.addr,e)}function x2(n,t){let e=xo(t,this.size,4);n.uniformMatrix2fv(this.addr,!1,e)}function y2(n,t){let e=xo(t,this.size,9);n.uniformMatrix3fv(this.addr,!1,e)}function v2(n,t){let e=xo(t,this.size,16);n.uniformMatrix4fv(this.addr,!1,e)}function _2(n,t){n.uniform1iv(this.addr,t)}function b2(n,t){n.uniform2iv(this.addr,t)}function M2(n,t){n.uniform3iv(this.addr,t)}function w2(n,t){n.uniform4iv(this.addr,t)}function S2(n,t){n.uniform1uiv(this.addr,t)}function T2(n,t){n.uniform2uiv(this.addr,t)}function E2(n,t){n.uniform3uiv(this.addr,t)}function A2(n,t){n.uniform4uiv(this.addr,t)}function R2(n,t,e){let i=this.cache,s=t.length,r=Zf(e,s);hn(i,r)||(n.uniform1iv(this.addr,r),fn(i,r));let a;this.type===n.SAMPLER_2D_SHADOW?a=Jf(p1):a=d1;for(let o=0;o!==s;++o)e.setTexture2D(t[o]||a,r[o])}function C2(n,t,e){let i=this.cache,s=t.length,r=Zf(e,s);hn(i,r)||(n.uniform1iv(this.addr,r),fn(i,r));for(let a=0;a!==s;++a)e.setTexture3D(t[a]||x1,r[a])}function I2(n,t,e){let i=this.cache,s=t.length,r=Zf(e,s);hn(i,r)||(n.uniform1iv(this.addr,r),fn(i,r));let a;this.type===n.SAMPLER_CUBE_SHADOW?a=Jf(m1):a=y1;for(let o=0;o!==s;++o)e.setTextureCube(t[o]||a,r[o])}function P2(n,t,e){let i=this.cache,s=t.length,r=Zf(e,s);hn(i,r)||(n.uniform1iv(this.addr,r),fn(i,r));for(let a=0;a!==s;++a)e.setTexture2DArray(t[a]||g1,r[a])}function L2(n){switch(n){case 5126:return d2;case 35664:return p2;case 35665:return m2;case 35666:return g2;case 35674:return x2;case 35675:return y2;case 35676:return v2;case 5124:case 35670:return _2;case 35667:case 35671:return b2;case 35668:case 35672:return M2;case 35669:case 35673:return w2;case 5125:return S2;case 36294:return T2;case 36295:return E2;case 36296:return A2;case 35678:case 36198:case 36298:case 36306:case 35682:return R2;case 35679:case 36299:case 36307:return C2;case 35680:case 36300:case 36308:case 36293:return I2;case 36289:case 36303:case 36311:case 36292:return P2}}var xp=class{constructor(t,e,i){this.id=t,this.addr=i,this.cache=[],this.type=e.type,this.setValue=u2(e.type)}},yp=class{constructor(t,e,i){this.id=t,this.addr=i,this.cache=[],this.type=e.type,this.size=e.size,this.setValue=L2(e.type)}},vp=class{constructor(t){this.id=t,this.seq=[],this.map={}}setValue(t,e,i){let s=this.seq;for(let r=0,a=s.length;r!==a;++r){let o=s[r];o.setValue(t,e[o.id],i)}}},pp=/(\w+)(\])?(\[|\.)?/g;function Kg(n,t){n.seq.push(t),n.map[t.id]=t}function D2(n,t,e){let i=n.name,s=i.length;for(pp.lastIndex=0;;){let r=pp.exec(i),a=pp.lastIndex,o=r[1],l=r[2]==="]",c=r[3];if(l&&(o=o|0),c===void 0||c==="["&&a+2===s){Kg(e,c===void 0?new xp(o,n,t):new yp(o,n,t));break}else{let f=e.map[o];f===void 0&&(f=new vp(o),Kg(e,f)),e=f}}}var po=class{constructor(t,e){this.seq=[],this.map={};let i=t.getProgramParameter(e,t.ACTIVE_UNIFORMS);for(let a=0;a<i;++a){let o=t.getActiveUniform(e,a),l=t.getUniformLocation(e,o.name);D2(o,l,this)}let s=[],r=[];for(let a of this.seq)a.type===t.SAMPLER_2D_SHADOW||a.type===t.SAMPLER_CUBE_SHADOW||a.type===t.SAMPLER_2D_ARRAY_SHADOW?s.push(a):r.push(a);s.length>0&&(this.seq=s.concat(r))}setValue(t,e,i,s){let r=this.map[e];r!==void 0&&r.setValue(t,i,s)}setOptional(t,e,i){let s=e[i];s!==void 0&&this.setValue(t,i,s)}static upload(t,e,i,s){for(let r=0,a=e.length;r!==a;++r){let o=e[r],l=i[o.id];l.needsUpdate!==!1&&o.setValue(t,l.value,s)}}static seqWithValue(t,e){let i=[];for(let s=0,r=t.length;s!==r;++s){let a=t[s];a.id in e&&i.push(a)}return i}};function jg(n,t,e){let i=n.createShader(t);return n.shaderSource(i,e),n.compileShader(i),i}var N2=37297,U2=0;function F2(n,t){let e=n.split(`
`),i=[],s=Math.max(t-6,0),r=Math.min(t+6,e.length);for(let a=s;a<r;a++){let o=a+1;i.push(`${o===t?">":" "} ${o}: ${e[a]}`)}return i.join(`
`)}var Qg=new Jt;function O2(n){me._getMatrix(Qg,me.workingColorSpace,n);let t=`mat3( ${Qg.elements.map(e=>e.toFixed(4))} )`;switch(me.getTransfer(n)){case fl:return[t,"LinearTransferOETF"];case Te:return[t,"sRGBTransferOETF"];default:return Bt("WebGLProgram: Unsupported color space: ",n),[t,"LinearTransferOETF"]}}function t1(n,t,e){let i=n.getShaderParameter(t,n.COMPILE_STATUS),r=(n.getShaderInfoLog(t)||"").trim();if(i&&r==="")return"";let a=/ERROR: 0:(\d+)/.exec(r);if(a){let o=parseInt(a[1]);return e.toUpperCase()+`

`+r+`

`+F2(n.getShaderSource(t),o)}else return r}function z2(n,t){let e=O2(t);return[`vec4 ${n}( vec4 value ) {`,`	return ${e[1]}( vec4( ${e[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}var k2={[Vd]:"Linear",[Wd]:"Reinhard",[$d]:"Cineon",[Xd]:"ACESFilmic",[Yd]:"AgX",[ho]:"Neutral",[qd]:"Custom"};function B2(n,t){let e=k2[t];return e===void 0?(Bt("WebGLProgram: Unsupported toneMapping:",t),"vec3 "+n+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+n+"( vec3 color ) { return "+e+"ToneMapping( color ); }"}var Xf=new z;function H2(){me.getLuminanceCoefficients(Xf);let n=Xf.x.toFixed(4),t=Xf.y.toFixed(4),e=Xf.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${n}, ${t}, ${e} );`,"	return dot( weights, rgb );","}"].join(`
`)}function G2(n){return[n.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",n.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(Yl).join(`
`)}function V2(n){let t=[];for(let e in n){let i=n[e];i!==!1&&t.push("#define "+e+" "+i)}return t.join(`
`)}function W2(n,t){let e={},i=n.getProgramParameter(t,n.ACTIVE_ATTRIBUTES);for(let s=0;s<i;s++){let r=n.getActiveAttrib(t,s),a=r.name,o=1;r.type===n.FLOAT_MAT2&&(o=2),r.type===n.FLOAT_MAT3&&(o=3),r.type===n.FLOAT_MAT4&&(o=4),e[a]={type:r.type,location:n.getAttribLocation(t,a),locationSize:o}}return e}function Yl(n){return n!==""}function e1(n,t){let e=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return n.replace(/NUM_SUN_LIGHTS/g,t.numSunLights).replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,e).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,t.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,t.numLightProbeGrids)}function n1(n,t){return n.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}var $2=/^[ \t]*#include +<([\w\d./]+)>/gm;function _p(n){return n.replace($2,X2)}function X2(n,t){let e=oe[t];if(e===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+t+">");return _p(e)}var q2=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function i1(n){return n.replace(q2,Y2)}function Y2(n,t,e,i){let s="";for(let r=parseInt(t);r<parseInt(e);r++)s+=i.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function s1(n){let t=`precision ${n.precision} float;
	precision ${n.precision} int;
	precision ${n.precision} sampler2D;
	precision ${n.precision} samplerCube;
	precision ${n.precision} sampler3D;
	precision ${n.precision} sampler2DArray;
	precision ${n.precision} sampler2DShadow;
	precision ${n.precision} samplerCubeShadow;
	precision ${n.precision} sampler2DArrayShadow;
	precision ${n.precision} isampler2D;
	precision ${n.precision} isampler3D;
	precision ${n.precision} isamplerCube;
	precision ${n.precision} isampler2DArray;
	precision ${n.precision} usampler2D;
	precision ${n.precision} usampler3D;
	precision ${n.precision} usamplerCube;
	precision ${n.precision} usampler2DArray;
	`;return n.precision==="highp"?t+=`
#define HIGH_PRECISION`:n.precision==="mediump"?t+=`
#define MEDIUM_PRECISION`:n.precision==="lowp"&&(t+=`
#define LOW_PRECISION`),t}var Z2={[Wr]:"SHADOWMAP_TYPE_PCF",[lo]:"SHADOWMAP_TYPE_VSM"};function J2(n){return Z2[n.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var K2={[fr]:"ENVMAP_MODE_REFRACTION"};function j2(n){return n.envMap===!1?"ENVMAP_MODE_REFLECTION":K2[n.envMapMode]||"ENVMAP_MODE_REFLECTION"}var Q2={[Gd]:"ENVMAP_BLENDING_MULTIPLY",[yg]:"ENVMAP_BLENDING_MIX",[vg]:"ENVMAP_BLENDING_ADD"};function tw(n){return n.envMap===!1?"ENVMAP_BLENDING_NONE":Q2[n.combine]||"ENVMAP_BLENDING_NONE"}function ew(n,t,e,i){let s=n.getContext(),r=e.defines,a=e.vertexShader,o=e.fragmentShader,l=J2(e),c=e.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",h=j2(e),f=tw(e),u=G2(e),d=V2(r),p=s.createProgram(),y,g,x=e.glslVersion?"#version "+e.glslVersion+`
`:"";e.isRawShaderMaterial?(y=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,d].filter(Yl).join(`
`),y.length>0&&(y+=`
`),g=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,d].filter(Yl).join(`
`),g.length>0&&(g+=`
`)):(y=[s1(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,d,e.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",e.batching?"#define USE_BATCHING":"",e.batchingColor?"#define USE_BATCHING_COLOR":"",e.instancing?"#define USE_INSTANCING":"",e.instancingColor?"#define USE_INSTANCING_COLOR":"",e.instancingMorph?"#define USE_INSTANCING_MORPH":"",e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.map?"#define USE_MAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+h:"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.displacementMap?"#define USE_DISPLACEMENTMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.mapUv?"#define MAP_UV "+e.mapUv:"",e.alphaMapUv?"#define ALPHAMAP_UV "+e.alphaMapUv:"",e.lightMapUv?"#define LIGHTMAP_UV "+e.lightMapUv:"",e.aoMapUv?"#define AOMAP_UV "+e.aoMapUv:"",e.emissiveMapUv?"#define EMISSIVEMAP_UV "+e.emissiveMapUv:"",e.bumpMapUv?"#define BUMPMAP_UV "+e.bumpMapUv:"",e.normalMapUv?"#define NORMALMAP_UV "+e.normalMapUv:"",e.displacementMapUv?"#define DISPLACEMENTMAP_UV "+e.displacementMapUv:"",e.metalnessMapUv?"#define METALNESSMAP_UV "+e.metalnessMapUv:"",e.roughnessMapUv?"#define ROUGHNESSMAP_UV "+e.roughnessMapUv:"",e.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+e.anisotropyMapUv:"",e.clearcoatMapUv?"#define CLEARCOATMAP_UV "+e.clearcoatMapUv:"",e.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+e.clearcoatNormalMapUv:"",e.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+e.clearcoatRoughnessMapUv:"",e.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+e.diffuseRoughnessMapUv:"",e.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+e.iridescenceMapUv:"",e.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+e.iridescenceThicknessMapUv:"",e.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+e.sheenColorMapUv:"",e.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+e.sheenRoughnessMapUv:"",e.specularMapUv?"#define SPECULARMAP_UV "+e.specularMapUv:"",e.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+e.specularColorMapUv:"",e.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+e.specularIntensityMapUv:"",e.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+e.transmissionMapUv:"",e.thicknessMapUv?"#define THICKNESSMAP_UV "+e.thicknessMapUv:"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexNormals?"#define HAS_NORMAL":"",e.vertexColors?"#define USE_COLOR":"",e.vertexAlphas?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.flatShading?"#define FLAT_SHADED":"",e.skinning?"#define USE_SKINNING":"",e.morphTargets?"#define USE_MORPHTARGETS":"",e.morphNormals&&e.flatShading===!1?"#define USE_MORPHNORMALS":"",e.morphColors?"#define USE_MORPHCOLORS":"",e.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+e.morphTextureStride:"",e.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+e.morphTargetsCount:"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.sizeAttenuation?"#define USE_SIZEATTENUATION":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(Yl).join(`
`),g=[s1(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,d,e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",e.map?"#define USE_MAP":"",e.matcap?"#define USE_MATCAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+c:"",e.envMap?"#define "+h:"",e.envMap?"#define "+f:"",e.envMapPMREM?"#define ENVMAP_MAX_LOD "+e.envMapMaxLod+".0":"",e.envMapPMREM?"#define ENVMAP_SIZE "+e.envMapSize+".0":"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoat?"#define USE_CLEARCOAT":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",e.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",e.dispersion?"#define USE_DISPERSION":"",e.retroreflection?"#define USE_RETROREFLECTION":"",e.iridescence?"#define USE_IRIDESCENCE":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaTest?"#define USE_ALPHATEST":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.sheen?"#define USE_SHEEN":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexColors||e.instancingColor?"#define USE_COLOR":"",e.vertexAlphas||e.batchingColor?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.gradientMap?"#define USE_GRADIENTMAP":"",e.flatShading?"#define FLAT_SHADED":"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",e.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",e.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",e.toneMapping!==hs?"#define TONE_MAPPING":"",e.toneMapping!==hs?oe.tonemapping_pars_fragment:"",e.toneMapping!==hs?B2("toneMapping",e.toneMapping):"",e.dithering?"#define DITHERING":"",e.opaque?"#define OPAQUE":"",oe.colorspace_pars_fragment,z2("linearToOutputTexel",e.outputColorSpace),H2(),e.useDepthPacking?"#define DEPTH_PACKING "+e.depthPacking:"",`
`].filter(Yl).join(`
`)),a=_p(a),a=e1(a,e),a=n1(a,e),o=_p(o),o=e1(o,e),o=n1(o,e),a=i1(a),o=i1(o),e.isRawShaderMaterial!==!0&&(x=`#version 300 es
`,y=[u,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+y,g=["#define varying in",e.glslVersion===ap?"":"layout(location = 0) out highp vec4 pc_fragColor;",e.glslVersion===ap?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+g);let b=x+y+a,T=x+g+o,v=jg(s,s.VERTEX_SHADER,b),w=jg(s,s.FRAGMENT_SHADER,T);s.attachShader(p,v),s.attachShader(p,w),e.index0AttributeName!==void 0?s.bindAttribLocation(p,0,e.index0AttributeName):e.hasPositionAttribute===!0&&s.bindAttribLocation(p,0,"position"),s.linkProgram(p);function _(R){if(n.debug.checkShaderErrors){let D=s.getProgramInfoLog(p)||"",O=s.getShaderInfoLog(v)||"",L=s.getShaderInfoLog(w)||"",B=D.trim(),W=O.trim(),$=L.trim(),N=!0,H=!0;if(s.getProgramParameter(p,s.LINK_STATUS)===!1)if(N=!1,typeof n.debug.onShaderError=="function")n.debug.onShaderError(s,p,v,w);else{let X=t1(s,v,"vertex"),K=t1(s,w,"fragment");Ht("WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(p,s.VALIDATE_STATUS)+`

Material Name: `+R.name+`
Material Type: `+R.type+`

Program Info Log: `+B+`
`+X+`
`+K)}else B!==""?Bt("WebGLProgram: Program Info Log:",B):(W===""||$==="")&&(H=!1);H&&(R.diagnostics={runnable:N,programLog:B,vertexShader:{log:W,prefix:y},fragmentShader:{log:$,prefix:g}})}s.deleteShader(v),s.deleteShader(w),m=new po(s,p),M=W2(s,p)}let m;this.getUniforms=function(){return m===void 0&&_(this),m};let M;this.getAttributes=function(){return M===void 0&&_(this),M};let I=e.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return I===!1&&(I=s.getProgramParameter(p,N2)),I},this.destroy=function(){i.releaseStatesOfProgram(this),s.deleteProgram(p),this.program=void 0},this.type=e.shaderType,this.name=e.shaderName,this.id=U2++,this.cacheKey=t,this.usedTimes=1,this.program=p,this.vertexShader=v,this.fragmentShader=w,this}var nw=0,bp=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(t,e,i){let s=this._getShaderCacheForMaterial(t);return s.has(e)===!1&&(s.add(e),e.usedTimes++),s.has(i)===!1&&(s.add(i),i.usedTimes++),this}remove(t){let e=this.materialCache.get(t);for(let i of e)i.usedTimes--,i.usedTimes===0&&this.shaderCache.delete(i.code);return this.materialCache.delete(t),this}getVertexShaderStage(t){return this._getShaderStage(t.vertexShader)}getFragmentShaderStage(t){return this._getShaderStage(t.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(t){let e=this.materialCache,i=e.get(t);return i===void 0&&(i=new Set,e.set(t,i)),i}_getShaderStage(t){let e=this.shaderCache,i=e.get(t);return i===void 0&&(i=new Mp(t),e.set(t,i)),i}},Mp=class{constructor(t){this.id=nw++,this.code=t,this.usedTimes=0}};function iw(n){return n===ur||n===Wl||n===$l}function sw(n,t,e,i,s,r){let a=new Ja,o=new bp,l=new Set,c=[],h=new Map,f=i.logarithmicDepthBuffer,u={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function d(m){return l.add(m),m===0?"uv":`uv${m}`}function p(m,M,I,R,D,O){let L=R.fog,B=D.geometry,W=m.isMeshStandardMaterial||m.isMeshLambertMaterial||m.isMeshPhongMaterial?R.environment:null,$=m.isMeshStandardMaterial||m.isMeshLambertMaterial&&!m.envMap||m.isMeshPhongMaterial&&!m.envMap,N=t.get(m.envMap||W,$),H=u[m.type],X=i.precision;m.precision!==null&&(X=i.getMaxPrecision(m.precision),X!==m.precision&&Bt("WebGLProgram.getParameters:",m.precision,"not supported, using",X,"instead."));let K=B.morphAttributes.position||B.morphAttributes.normal||B.morphAttributes.color,ot=K!==void 0?K.length:0,Et=0;B.morphAttributes.position!==void 0&&(Et=1),B.morphAttributes.normal!==void 0&&(Et=2),B.morphAttributes.color!==void 0&&(Et=3);let Zt,G,it,yt;if(H){let Mt=ds[H];Zt=Mt.vertexShader,G=Mt.fragmentShader}else{Zt=m.vertexShader,G=m.fragmentShader;let Mt=o.getVertexShaderStage(m),ae=o.getFragmentShaderStage(m);o.update(m,Mt,ae),it=Mt.id,yt=ae.id}let Rt=n.getRenderTarget(),_t=n.state.buffers.depth.getReversed(),ne=D.isInstancedMesh===!0,tn=D.isBatchedMesh===!0,Vt=!!m.map,Re=!!m.matcap,Be=!!N,de=Be&&N.isPMREMTexture===!0,_n=!!m.aoMap,Je=!!m.lightMap,yi=!!m.bumpMap&&m.wireframe===!1,He=!!m.normalMap,Ni=!!m.displacementMap,bn=!!m.emissiveMap,ti=!!m.metalnessMap,vi=!!m.roughnessMap,_i=m.anisotropy>0,V=m.clearcoat>0,bi=m.diffuseRoughness>0,Ge=m.dispersion>0,Ve=m.retroreflectivity>0,dt=m.iridescence>0,an=m.sheen>0,Wt=m.transmission>0,Kt=_i&&!!m.anisotropyMap,P=V&&!!m.clearcoatMap,E=V&&!!m.clearcoatNormalMap,q=V&&!!m.clearcoatRoughnessMap,st=bi&&!!m.diffuseRoughnessMap,et=dt&&!!m.iridescenceMap,ft=dt&&!!m.iridescenceThicknessMap,pt=an&&!!m.sheenColorMap,Q=an&&!!m.sheenRoughnessMap,tt=!!m.specularMap,ut=!!m.specularColorMap,Ct=!!m.specularIntensityMap,U=Wt&&!!m.transmissionMap,j=Wt&&!!m.thicknessMap,rt=!!m.gradientMap,ht=!!m.alphaMap,vt=m.alphaTest>0,bt=!!m.alphaHash,$t=!!m.extensions,at=hs;m.toneMapped&&(Rt===null||Rt.isXRRenderTarget===!0)&&(at=n.toneMapping);let re=de?N.isCompressedCubeTexture?N.image[0].mipmaps:N.mipmaps:null,Dt={shaderID:H,shaderType:m.type,shaderName:m.name,vertexShader:Zt,fragmentShader:G,defines:m.defines,customVertexShaderID:it,customFragmentShaderID:yt,isRawShaderMaterial:m.isRawShaderMaterial===!0,glslVersion:m.glslVersion,precision:X,batching:tn,batchingColor:tn&&D._colorsTexture!==null,instancing:ne,instancingColor:ne&&D.instanceColor!==null,instancingMorph:ne&&D.morphTexture!==null,outputColorSpace:Rt===null?n.outputColorSpace:Rt.isXRRenderTarget===!0?Rt.texture.colorSpace:me.workingColorSpace,alphaToCoverage:!!m.alphaToCoverage,map:Vt,matcap:Re,envMap:Be,envMapMode:Be&&N.mapping,envMapPMREM:de,envMapMaxLod:de?re.length-1:null,envMapSize:de?re[0].width:null,aoMap:_n,lightMap:Je,bumpMap:yi,normalMap:He,displacementMap:Ni,emissiveMap:bn,normalMapObjectSpace:He&&m.normalMapType===Mg,normalMapTangentSpace:He&&m.normalMapType===Vf,packedNormalMap:He&&m.normalMapType===Vf&&iw(m.normalMap.format),metalnessMap:ti,roughnessMap:vi,anisotropy:_i,anisotropyMap:Kt,clearcoat:V,clearcoatMap:P,clearcoatNormalMap:E,clearcoatRoughnessMap:q,diffuseRoughness:bi,diffuseRoughnessMap:st,dispersion:Ge,retroreflection:Ve,iridescence:dt,iridescenceMap:et,iridescenceThicknessMap:ft,sheen:an,sheenColorMap:pt,sheenRoughnessMap:Q,specularMap:tt,specularColorMap:ut,specularIntensityMap:Ct,transmission:Wt,transmissionMap:U,thicknessMap:j,gradientMap:rt,opaque:m.transparent===!1&&m.blending===co&&m.alphaToCoverage===!1,alphaMap:ht,alphaTest:vt,alphaHash:bt,combine:m.combine,mapUv:Vt&&d(m.map.channel),aoMapUv:_n&&d(m.aoMap.channel),lightMapUv:Je&&d(m.lightMap.channel),bumpMapUv:yi&&d(m.bumpMap.channel),normalMapUv:He&&d(m.normalMap.channel),displacementMapUv:Ni&&d(m.displacementMap.channel),emissiveMapUv:bn&&d(m.emissiveMap.channel),metalnessMapUv:ti&&d(m.metalnessMap.channel),roughnessMapUv:vi&&d(m.roughnessMap.channel),anisotropyMapUv:Kt&&d(m.anisotropyMap.channel),clearcoatMapUv:P&&d(m.clearcoatMap.channel),clearcoatNormalMapUv:E&&d(m.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:q&&d(m.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:st&&d(m.diffuseRoughnessMap.channel),iridescenceMapUv:et&&d(m.iridescenceMap.channel),iridescenceThicknessMapUv:ft&&d(m.iridescenceThicknessMap.channel),sheenColorMapUv:pt&&d(m.sheenColorMap.channel),sheenRoughnessMapUv:Q&&d(m.sheenRoughnessMap.channel),specularMapUv:tt&&d(m.specularMap.channel),specularColorMapUv:ut&&d(m.specularColorMap.channel),specularIntensityMapUv:Ct&&d(m.specularIntensityMap.channel),transmissionMapUv:U&&d(m.transmissionMap.channel),thicknessMapUv:j&&d(m.thicknessMap.channel),alphaMapUv:ht&&d(m.alphaMap.channel),vertexTangents:!!B.attributes.tangent&&(He||_i),vertexNormals:!!B.attributes.normal,vertexColors:m.vertexColors,vertexAlphas:m.vertexColors===!0&&!!B.attributes.color&&B.attributes.color.itemSize===4,pointsUvs:D.isPoints===!0&&!!B.attributes.uv&&(Vt||ht),fog:!!L,useFog:m.fog===!0,fogExp2:!!L&&L.isFogExp2,flatShading:m.wireframe===!1&&(m.flatShading===!0||B.attributes.normal===void 0&&He===!1&&(m.isMeshLambertMaterial||m.isMeshPhongMaterial||m.isMeshStandardMaterial||m.isMeshPhysicalMaterial)),sizeAttenuation:m.sizeAttenuation===!0,logarithmicDepthBuffer:f,reversedDepthBuffer:_t,skinning:D.isSkinnedMesh===!0,hasPositionAttribute:B.attributes.position!==void 0,morphTargets:B.morphAttributes.position!==void 0,morphNormals:B.morphAttributes.normal!==void 0,morphColors:B.morphAttributes.color!==void 0,morphTargetsCount:ot,morphTextureStride:Et,numSunLights:M.sun.length,numDirLights:M.directional.length,numPointLights:M.point.length,numSpotLights:M.spot.length,numSpotLightMaps:M.spotLightMap.length,numRectAreaLights:M.rectArea.length,numHemiLights:M.hemi.length,numSunLightShadows:M.sunShadowMap.length,numDirLightShadows:M.directionalShadowMap.length,numPointLightShadows:M.pointShadowMap.length,numSpotLightShadows:M.spotShadowMap.length,numSpotLightShadowsWithMaps:M.numSpotLightShadowsWithMaps,numLightProbeGrids:O.filter(Mt=>Mt.texture!==null).length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:m.dithering,shadowMapEnabled:n.shadowMap.enabled&&I.length>0,shadowMapType:n.shadowMap.type,toneMapping:at,decodeVideoTexture:Vt&&m.map.isVideoTexture===!0&&me.getTransfer(m.map.colorSpace)===Te,decodeVideoTextureEmissive:bn&&m.emissiveMap.isVideoTexture===!0&&me.getTransfer(m.emissiveMap.colorSpace)===Te,premultipliedAlpha:m.premultipliedAlpha,doubleSided:m.side===Zn,flipSided:m.side===gn,useDepthPacking:m.depthPacking>=0,depthPacking:m.depthPacking||0,index0AttributeName:m.index0AttributeName,extensionClipCullDistance:$t&&m.extensions.clipCullDistance===!0&&e.has("WEBGL_clip_cull_distance"),extensionMultiDraw:($t&&m.extensions.multiDraw===!0||tn)&&e.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:e.has("KHR_parallel_shader_compile"),customProgramCacheKey:m.customProgramCacheKey()};return Dt.vertexUv1s=l.has(1),Dt.vertexUv2s=l.has(2),Dt.vertexUv3s=l.has(3),l.clear(),Dt}function y(m){let M=[];if(m.shaderID?M.push(m.shaderID):(M.push(m.customVertexShaderID),M.push(m.customFragmentShaderID)),m.defines!==void 0)for(let I in m.defines)M.push(I),M.push(m.defines[I]);return m.isRawShaderMaterial===!1&&(g(M,m),x(M,m)),M.push(m.customProgramCacheKey),M.join()}function g(m,M){m.push(M.precision),m.push(M.outputColorSpace),m.push(M.envMapMode),m.push(M.envMapPMREM),m.push(M.envMapMaxLod),m.push(M.envMapSize),m.push(M.mapUv),m.push(M.alphaMapUv),m.push(M.lightMapUv),m.push(M.aoMapUv),m.push(M.bumpMapUv),m.push(M.normalMapUv),m.push(M.displacementMapUv),m.push(M.emissiveMapUv),m.push(M.metalnessMapUv),m.push(M.roughnessMapUv),m.push(M.anisotropyMapUv),m.push(M.clearcoatMapUv),m.push(M.clearcoatNormalMapUv),m.push(M.clearcoatRoughnessMapUv),m.push(M.diffuseRoughnessMapUv),m.push(M.iridescenceMapUv),m.push(M.iridescenceThicknessMapUv),m.push(M.sheenColorMapUv),m.push(M.sheenRoughnessMapUv),m.push(M.specularMapUv),m.push(M.specularColorMapUv),m.push(M.specularIntensityMapUv),m.push(M.transmissionMapUv),m.push(M.thicknessMapUv),m.push(M.combine),m.push(M.fogExp2),m.push(M.sizeAttenuation),m.push(M.morphTargetsCount),m.push(M.numSunLights),m.push(M.numDirLights),m.push(M.numPointLights),m.push(M.numSpotLights),m.push(M.numSpotLightMaps),m.push(M.numHemiLights),m.push(M.numRectAreaLights),m.push(M.numSunLightShadows),m.push(M.numDirLightShadows),m.push(M.numPointLightShadows),m.push(M.numSpotLightShadows),m.push(M.numSpotLightShadowsWithMaps),m.push(M.numLightProbeGrids),m.push(M.shadowMapType),m.push(M.toneMapping),m.push(M.numClippingPlanes),m.push(M.numClipIntersection),m.push(M.depthPacking)}function x(m,M){a.disableAll(),M.instancing&&a.enable(0),M.instancingColor&&a.enable(1),M.instancingMorph&&a.enable(2),M.matcap&&a.enable(3),M.envMap&&a.enable(4),M.normalMapObjectSpace&&a.enable(5),M.normalMapTangentSpace&&a.enable(6),M.clearcoat&&a.enable(7),M.iridescence&&a.enable(8),M.alphaTest&&a.enable(9),M.vertexColors&&a.enable(10),M.vertexAlphas&&a.enable(11),M.vertexUv1s&&a.enable(12),M.vertexUv2s&&a.enable(13),M.vertexUv3s&&a.enable(14),M.vertexTangents&&a.enable(15),M.anisotropy&&a.enable(16),M.alphaHash&&a.enable(17),M.batching&&a.enable(18),M.dispersion&&a.enable(19),M.retroreflection&&a.enable(24),M.diffuseRoughness&&a.enable(25),M.batchingColor&&a.enable(20),M.gradientMap&&a.enable(21),M.packedNormalMap&&a.enable(22),M.vertexNormals&&a.enable(23),m.push(a.mask),a.disableAll(),M.fog&&a.enable(0),M.useFog&&a.enable(1),M.flatShading&&a.enable(2),M.logarithmicDepthBuffer&&a.enable(3),M.reversedDepthBuffer&&a.enable(4),M.skinning&&a.enable(5),M.morphTargets&&a.enable(6),M.morphNormals&&a.enable(7),M.morphColors&&a.enable(8),M.premultipliedAlpha&&a.enable(9),M.shadowMapEnabled&&a.enable(10),M.doubleSided&&a.enable(11),M.flipSided&&a.enable(12),M.useDepthPacking&&a.enable(13),M.dithering&&a.enable(14),M.transmission&&a.enable(15),M.sheen&&a.enable(16),M.opaque&&a.enable(17),M.pointsUvs&&a.enable(18),M.decodeVideoTexture&&a.enable(19),M.decodeVideoTextureEmissive&&a.enable(20),M.alphaToCoverage&&a.enable(21),M.numLightProbeGrids>0&&a.enable(22),M.hasPositionAttribute&&a.enable(23),m.push(a.mask)}function b(m){let M=u[m.type],I;if(M){let R=ds[M];I=kg.clone(R.uniforms)}else I=m.uniforms;return I}function T(m,M){let I=h.get(M);return I!==void 0?++I.usedTimes:(I=new ew(n,M,m,s),c.push(I),h.set(M,I)),I}function v(m){if(--m.usedTimes===0){let M=c.indexOf(m);c[M]=c[c.length-1],c.pop(),h.delete(m.cacheKey),m.destroy()}}function w(m){o.remove(m)}function _(){o.dispose()}return{getParameters:p,getProgramCacheKey:y,getUniforms:b,acquireProgram:T,releaseProgram:v,releaseShaderCache:w,programs:c,dispose:_}}function rw(){let n=new WeakMap;function t(a){return n.has(a)}function e(a){let o=n.get(a);return o===void 0&&(o={},n.set(a,o)),o}function i(a){n.delete(a)}function s(a,o,l){n.get(a)[o]=l}function r(){n=new WeakMap}return{has:t,get:e,remove:i,update:s,dispose:r}}function aw(n,t){return n.groupOrder!==t.groupOrder?n.groupOrder-t.groupOrder:n.renderOrder!==t.renderOrder?n.renderOrder-t.renderOrder:n.material.id!==t.material.id?n.material.id-t.material.id:n.materialVariant!==t.materialVariant?n.materialVariant-t.materialVariant:n.z!==t.z?n.z-t.z:n.id-t.id}function r1(n,t){return n.groupOrder!==t.groupOrder?n.groupOrder-t.groupOrder:n.renderOrder!==t.renderOrder?n.renderOrder-t.renderOrder:n.z!==t.z?t.z-n.z:n.id-t.id}function a1(){let n=[],t=0,e=[],i=[],s=[];function r(){t=0,e.length=0,i.length=0,s.length=0}function a(u){let d=0;return u.isInstancedMesh&&(d+=2),u.isSkinnedMesh&&(d+=1),d}function o(u,d,p,y,g,x){let b=n[t];return b===void 0?(b={id:u.id,object:u,geometry:d,material:p,materialVariant:a(u),groupOrder:y,renderOrder:u.renderOrder,z:g,group:x},n[t]=b):(b.id=u.id,b.object=u,b.geometry=d,b.material=p,b.materialVariant=a(u),b.groupOrder=y,b.renderOrder=u.renderOrder,b.z=g,b.group=x),t++,b}function l(u,d,p,y,g,x,b){b.reversedDepth===!0&&(g=-g);let T=o(u,d,p,y,g,x);p.transmission>0?i.push(T):p.transparent===!0?s.push(T):e.push(T)}function c(u,d,p,y,g,x){let b=o(u,d,p,y,g,x);p.transmission>0?i.unshift(b):p.transparent===!0?s.unshift(b):e.unshift(b)}function h(u,d){e.length>1&&e.sort(u||aw),i.length>1&&i.sort(d||r1),s.length>1&&s.sort(d||r1)}function f(){for(let u=t,d=n.length;u<d;u++){let p=n[u];if(p.id===null)break;p.id=null,p.object=null,p.geometry=null,p.material=null,p.group=null}}return{opaque:e,transmissive:i,transparent:s,init:r,push:l,unshift:c,finish:f,sort:h}}function ow(){let n=new WeakMap;function t(i,s){let r=n.get(i),a;return r===void 0?(a=new a1,n.set(i,[a])):s>=r.length?(a=new a1,r.push(a)):a=r[s],a}function e(){n=new WeakMap}return{get:t,dispose:e}}function lw(){let n={};return{get:function(t){if(n[t.id]!==void 0)return n[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={direction:new z,color:new Ft};break;case"SpotLight":e={position:new z,direction:new z,color:new Ft,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":e={position:new z,color:new Ft,distance:0,decay:0};break;case"HemisphereLight":e={direction:new z,skyColor:new Ft,groundColor:new Ft};break;case"RectAreaLight":e={color:new Ft,position:new z,halfWidth:new z,halfHeight:new z};break}return n[t.id]=e,e}}}function cw(){let n={};return{get:function(t){if(n[t.id]!==void 0)return n[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new xt};break;case"SpotLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new xt};break;case"PointLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new xt,shadowCameraNear:1,shadowCameraFar:1e3};break}return n[t.id]=e,e}}}var hw=0;function fw(n,t){return(t.castShadow?2:0)-(n.castShadow?2:0)+(t.map?1:0)-(n.map?1:0)}function uw(n){let t=new lw,e=cw(),i={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1},ambient:[0,0,0],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0},s=new z,r=new fe,a=new fe;function o(c){let h=0,f=0,u=0,d=0,p=0,y=0,g=0,x=0,b=0,T=0,v=0,w=0,_=0,m=0,M=0,I=0;c.sort(fw);for(let D=0,O=c.length;D<O;D++){let L=c[D],B=L.color,W=L.intensity,$=L.distance,N=null;if(L.shadow&&L.shadow.map&&(L.shadow.map.texture.format===ur?N=L.shadow.map.texture:N=L.shadow.map.depthTexture||L.shadow.map.texture),L.isAmbientLight)h+=B.r*W,f+=B.g*W,u+=B.b*W;else if(L.isSunLight){let H=t.get(L);if(H.color.copy(L.color).multiplyScalar(L.intensity),L.castShadow){let X=L.shadow,K=e.get(L);K.shadowIntensity=X.intensity,K.shadowBias=X.bias,K.shadowNormalBias=X.normalBias,K.shadowRadius=X.radius,K.shadowMapSize.copy(X.mapSize).multiply(X.getFrameExtents()),i.sunShadow[p]=K,i.sunShadowMap[p]=N;let ot=X.getViewportCount();for(let Et=0;Et<ot;Et++)i.sunShadowMatrix[y+Et]=X.getMatrix(Et),i.sunShadowCascade[y+Et]=X._cascadeData[Et];y+=ot,p++}i.sun[d]=H,d++}else if(L.isDirectionalLight){let H=t.get(L);if(H.color.copy(L.color).multiplyScalar(L.intensity),L.castShadow){let X=L.shadow,K=e.get(L);K.shadowIntensity=X.intensity,K.shadowBias=X.bias,K.shadowNormalBias=X.normalBias,K.shadowRadius=X.radius,K.shadowMapSize=X.mapSize,i.directionalShadow[g]=K,i.directionalShadowMap[g]=N,i.directionalShadowMatrix[g]=L.shadow.matrix,w++}i.directional[g]=H,g++}else if(L.isSpotLight){let H=t.get(L);H.position.setFromMatrixPosition(L.matrixWorld),H.color.copy(B).multiplyScalar(W),H.distance=$,H.coneCos=Math.cos(L.angle),H.penumbraCos=Math.cos(L.angle*(1-L.penumbra)),H.decay=L.decay,i.spot[b]=H;let X=L.shadow;if(L.map&&(i.spotLightMap[M]=L.map,M++,X.updateMatrices(L),L.castShadow&&I++),i.spotLightMatrix[b]=X.matrix,L.castShadow){let K=e.get(L);K.shadowIntensity=X.intensity,K.shadowBias=X.bias,K.shadowNormalBias=X.normalBias,K.shadowRadius=X.radius,K.shadowMapSize=X.mapSize,i.spotShadow[b]=K,i.spotShadowMap[b]=N,m++}b++}else if(L.isRectAreaLight){let H=t.get(L);H.color.copy(B).multiplyScalar(W),H.halfWidth.set(L.width*.5,0,0),H.halfHeight.set(0,L.height*.5,0),i.rectArea[T]=H,T++}else if(L.isPointLight){let H=t.get(L);if(H.color.copy(L.color).multiplyScalar(L.intensity),H.distance=L.distance,H.decay=L.decay,L.castShadow){let X=L.shadow,K=e.get(L);K.shadowIntensity=X.intensity,K.shadowBias=X.bias,K.shadowNormalBias=X.normalBias,K.shadowRadius=X.radius,K.shadowMapSize=X.mapSize,K.shadowCameraNear=X.camera.near,K.shadowCameraFar=X.camera.far,i.pointShadow[x]=K,i.pointShadowMap[x]=N,i.pointShadowMatrix[x]=L.shadow.matrix,_++}i.point[x]=H,x++}else if(L.isHemisphereLight){let H=t.get(L);H.skyColor.copy(L.color).multiplyScalar(W),H.groundColor.copy(L.groundColor).multiplyScalar(W),i.hemi[v]=H,v++}}T>0&&(n.has("OES_texture_float_linear")===!0?(i.rectAreaLTC1=wt.LTC_FLOAT_1,i.rectAreaLTC2=wt.LTC_FLOAT_2):(i.rectAreaLTC1=wt.LTC_HALF_1,i.rectAreaLTC2=wt.LTC_HALF_2)),i.ambient[0]=h,i.ambient[1]=f,i.ambient[2]=u;let R=i.hash;(R.sunLength!==d||R.directionalLength!==g||R.pointLength!==x||R.spotLength!==b||R.rectAreaLength!==T||R.hemiLength!==v||R.numSunShadows!==p||R.numDirectionalShadows!==w||R.numPointShadows!==_||R.numSpotShadows!==m||R.numSpotMaps!==M)&&(i.sun.length=d,i.directional.length=g,i.spot.length=b,i.rectArea.length=T,i.point.length=x,i.hemi.length=v,i.sunShadow.length=p,i.sunShadowMap.length=p,i.sunShadowMatrix.length=y,i.sunShadowCascade.length=y,i.directionalShadow.length=w,i.directionalShadowMap.length=w,i.directionalShadowMatrix.length=w,i.pointShadow.length=_,i.pointShadowMap.length=_,i.pointShadowMatrix.length=_,i.spotShadow.length=m,i.spotShadowMap.length=m,i.spotLightMatrix.length=m+M-I,i.spotLightMap.length=M,i.numSpotLightShadowsWithMaps=I,R.sunLength=d,R.directionalLength=g,R.pointLength=x,R.spotLength=b,R.rectAreaLength=T,R.hemiLength=v,R.numSunShadows=p,R.numDirectionalShadows=w,R.numPointShadows=_,R.numSpotShadows=m,R.numSpotMaps=M,i.version=hw++)}function l(c,h){let f=0,u=0,d=0,p=0,y=0,g=0,x=h.matrixWorldInverse;for(let b=0,T=c.length;b<T;b++){let v=c[b];if(v.isSunLight){let w=i.sun[f];w.direction.setFromMatrixPosition(v.matrixWorld),w.direction.transformDirection(x),f++}else if(v.isDirectionalLight){let w=i.directional[u];w.direction.setFromMatrixPosition(v.matrixWorld),s.setFromMatrixPosition(v.target.matrixWorld),w.direction.sub(s),w.direction.transformDirection(x),u++}else if(v.isSpotLight){let w=i.spot[p];w.position.setFromMatrixPosition(v.matrixWorld),w.position.applyMatrix4(x),w.direction.setFromMatrixPosition(v.matrixWorld),s.setFromMatrixPosition(v.target.matrixWorld),w.direction.sub(s),w.direction.transformDirection(x),p++}else if(v.isRectAreaLight){let w=i.rectArea[y];w.position.setFromMatrixPosition(v.matrixWorld),w.position.applyMatrix4(x),a.identity(),r.copy(v.matrixWorld),r.premultiply(x),a.extractRotation(r),w.halfWidth.set(v.width*.5,0,0),w.halfHeight.set(0,v.height*.5,0),w.halfWidth.applyMatrix4(a),w.halfHeight.applyMatrix4(a),y++}else if(v.isPointLight){let w=i.point[d];w.position.setFromMatrixPosition(v.matrixWorld),w.position.applyMatrix4(x),d++}else if(v.isHemisphereLight){let w=i.hemi[g];w.direction.setFromMatrixPosition(v.matrixWorld),w.direction.transformDirection(x),g++}}}return{setup:o,setupView:l,state:i}}function o1(n){let t=new uw(n),e=[],i=[],s=[];function r(f){h.camera=f,e.length=0,i.length=0,s.length=0}function a(f){f.isLightProbeGrid?s.push(f):e.push(f)}function o(f){i.push(f)}function l(){t.setup(e),s.sort((f,u)=>f.priority-u.priority||f.id-u.id)}function c(f){t.setupView(e,f)}let h={lightsArray:e,shadowsArray:i,lightProbeGridArray:s,camera:null,lights:t,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:h,setupLights:l,setupLightsView:c,pushLight:a,pushShadow:o}}function dw(n){let t=new WeakMap;function e(s,r=0){let a=t.get(s),o;return a===void 0?(o=new o1(n),t.set(s,[o])):r>=a.length?(o=new o1(n),a.push(o)):o=a[r],o}function i(){t=new WeakMap}return{get:e,dispose:i}}var pw=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,mw=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = textureLod( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution, 0.0 ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = textureLod( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution, 0.0 ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,gw=[new z(1,0,0),new z(-1,0,0),new z(0,1,0),new z(0,-1,0),new z(0,0,1),new z(0,0,-1)],xw=[new z(0,-1,0),new z(0,-1,0),new z(0,0,1),new z(0,0,-1),new z(0,-1,0),new z(0,-1,0)],l1=new fe,ql=new z,mp=new z;function yw(n,t,e){let i=new ar,s=new xt,r=new xt,a=new Le,o=new Gh,l=new Vh,c={},h=e.maxTextureSize,f={[hr]:gn,[gn]:hr,[Zn]:Zn},u=new ci({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new xt},radius:{value:4}},vertexShader:pw,fragmentShader:mw}),d=u.clone();d.defines.HORIZONTAL_PASS=1;let p=new We;p.setAttribute("position",new ln(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let y=new ie(p,u),g=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=Wr;let x=this.type;this.render=function(_,m,M){if(g.enabled===!1||g.autoUpdate===!1&&g.needsUpdate===!1||_.length===0)return;this.type===eg&&(Bt("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=Wr);let I=n.getRenderTarget(),R=n.getActiveCubeFace(),D=n.getActiveMipmapLevel(),O=n.state;O.setBlending($r),O.buffers.depth.getReversed()===!0?O.buffers.color.setClear(0,0,0,0):O.buffers.color.setClear(1,1,1,1),O.buffers.depth.setTest(!0),O.setScissorTest(!1);let L=x!==this.type;L&&m.traverse(function(B){B.material&&(Array.isArray(B.material)?B.material.forEach(W=>W.needsUpdate=!0):B.material.needsUpdate=!0)});for(let B=0,W=_.length;B<W;B++){let $=_[B],N=$.shadow;if(N===void 0){Bt("WebGLShadowMap:",$,"has no shadow.");continue}if(N.autoUpdate===!1&&N.needsUpdate===!1)continue;s.copy(N.mapSize);let H=N.getFrameExtents();s.multiply(H),r.copy(N.mapSize),(s.x>h||s.y>h)&&(s.x>h&&(r.x=Math.floor(h/H.x),s.x=r.x*H.x,N.mapSize.x=r.x),s.y>h&&(r.y=Math.floor(h/H.y),s.y=r.y*H.y,N.mapSize.y=r.y));let X=n.state.buffers.depth.getReversed();if(N.camera._reversedDepth=X,N.map===null||L===!0){if(N.map!==null&&(N.map.depthTexture!==null&&(N.map.depthTexture.dispose(),N.map.depthTexture=null),N.map.dispose()),this.type===lo){if($.isPointLight){Bt("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}N.map=new ai(s.x,s.y,{format:ur,type:Vi,minFilter:kn,magFilter:kn,generateMipmaps:!1}),N.map.texture.name=$.name+".shadowMap",N.map.depthTexture=new Ds(s.x,s.y,Vn),N.map.depthTexture.name=$.name+".shadowMapDepth",N.map.depthTexture.format=as,N.map.depthTexture.compareFunction=null,N.map.depthTexture.minFilter=qe,N.map.depthTexture.magFilter=qe}else $.isPointLight?(N.map=new Zl(s.x),N.map.depthTexture=new vl(s.x,Gi)):(N.map=new ai(s.x,s.y),N.map.depthTexture=new Ds(s.x,s.y,Gi)),N.map.depthTexture.name=$.name+".shadowMap",N.map.depthTexture.format=as,this.type===Wr?(N.map.depthTexture.compareFunction=X?sp:ip,N.map.depthTexture.minFilter=kn,N.map.depthTexture.magFilter=kn):(N.map.depthTexture.compareFunction=null,N.map.depthTexture.minFilter=qe,N.map.depthTexture.magFilter=qe);N.camera.updateProjectionMatrix()}N.map.isWebGLCubeRenderTarget!==!0&&(N.map.width!==s.x||N.map.height!==s.y)&&N.map.setSize(s.x,s.y);let K=N.map.isWebGLCubeRenderTarget?6:N.getViewportCount();$.isPointLight!==!0&&N.updateMatrices($,M);let ot=(N.camera.layers.mask&4294967294)!==0?N.camera.layers:M.layers;for(let Et=0;Et<K;Et++){let Zt=N.getCamera(Et);if($.isPointLight){let G=N.camera,it=N.matrix,yt=$.distance||G.far;yt!==G.far&&(G.far=yt,G.updateProjectionMatrix()),ql.setFromMatrixPosition($.matrixWorld),G.position.copy(ql),mp.copy(G.position),mp.add(gw[Et]),G.up.copy(xw[Et]),G.lookAt(mp),G.updateMatrixWorld(),it.makeTranslation(-ql.x,-ql.y,-ql.z),l1.multiplyMatrices(G.projectionMatrix,G.matrixWorldInverse),N._frustum.setFromProjectionMatrix(l1,G.coordinateSystem,G.reversedDepth)}if(N.map.isWebGLCubeRenderTarget)n.setRenderTarget(N.map,Et),n.clear();else{Et===0&&(n.setRenderTarget(N.map),n.clear());let G=N.getViewport(Et);a.set(r.x*G.x,r.y*G.y,r.x*G.z,r.y*G.w),O.viewport(a)}i=N.getFrustum(Et),v(m,M,Zt,$,ot,this.type)}N.isPointLightShadow!==!0&&this.type===lo&&b(N,M),N.needsUpdate=!1}x=this.type,g.needsUpdate=!1,n.setRenderTarget(I,R,D)};function b(_,m){let M=t.update(y);u.defines.VSM_SAMPLES!==_.blurSamples&&(u.defines.VSM_SAMPLES=_.blurSamples,d.defines.VSM_SAMPLES=_.blurSamples,u.needsUpdate=!0,d.needsUpdate=!0),_.mapPass===null?_.mapPass=new ai(s.x,s.y,{format:ur,type:Vi}):(_.mapPass.width!==_.map.width||_.mapPass.height!==_.map.height)&&_.mapPass.setSize(_.map.width,_.map.height),u.uniforms.shadow_pass.value=_.map.depthTexture,u.uniforms.resolution.value.set(_.map.width,_.map.height),u.uniforms.radius.value=_.radius,n.setRenderTarget(_.mapPass),n.clear(),n.renderBufferDirect(m,null,M,u,y,null),d.uniforms.shadow_pass.value=_.mapPass.texture,d.uniforms.resolution.value.set(_.map.width,_.map.height),d.uniforms.radius.value=_.radius,n.setRenderTarget(_.map),n.clear(),n.renderBufferDirect(m,null,M,d,y,null)}function T(_,m,M,I){let R=null,D=M.isPointLight===!0?_.customDistanceMaterial:_.customDepthMaterial;if(D!==void 0)R=D;else if(R=M.isPointLight===!0?l:o,n.localClippingEnabled&&m.clipShadows===!0&&Array.isArray(m.clippingPlanes)&&m.clippingPlanes.length!==0||m.displacementMap&&m.displacementScale!==0||m.alphaMap&&m.alphaTest>0||m.map&&m.alphaTest>0||m.alphaToCoverage===!0){let O=R.uuid,L=m.uuid,B=c[O];B===void 0&&(B={},c[O]=B);let W=B[L];W===void 0&&(W=R.clone(),B[L]=W,m.addEventListener("dispose",w)),R=W}if(R.visible=m.visible,R.wireframe=m.wireframe,I===lo?R.side=m.shadowSide!==null?m.shadowSide:m.side:R.side=m.shadowSide!==null?m.shadowSide:f[m.side],R.alphaMap=m.alphaMap,R.alphaTest=m.alphaToCoverage===!0?.5:m.alphaTest,R.map=m.map,R.clipShadows=m.clipShadows,R.clippingPlanes=m.clippingPlanes,R.clipIntersection=m.clipIntersection,R.displacementMap=m.displacementMap,R.displacementScale=m.displacementScale,R.displacementBias=m.displacementBias,R.wireframeLinewidth=m.wireframeLinewidth,R.linewidth=m.linewidth,M.isPointLight===!0&&R.isMeshDistanceMaterial===!0){let O=n.properties.get(R);O.light=M}return R}function v(_,m,M,I,R,D){if(_.visible===!1)return;if(_.layers.test(R)&&(_.isMesh||_.isLine||_.isPoints)&&(_.castShadow||_.receiveShadow&&D===lo)&&(!_.frustumCulled||_.intersectsFrustum(i))){_.modelViewMatrix.multiplyMatrices(M.matrixWorldInverse,_.matrixWorld);let B=t.update(_),W=_.material;if(Array.isArray(W)){let $=B.groups;for(let N=0,H=$.length;N<H;N++){let X=$[N],K=W[X.materialIndex];if(K&&K.visible){let ot=T(_,K,I,D);_.onBeforeShadow(n,_,m,M,B,ot,X),n.renderBufferDirect(M,null,B,ot,_,X),_.onAfterShadow(n,_,m,M,B,ot,X)}}}else if(W.visible){let $=T(_,W,I,D);_.onBeforeShadow(n,_,m,M,B,$,null),n.renderBufferDirect(M,null,B,$,_,null),_.onAfterShadow(n,_,m,M,B,$,null)}}let L=_.children;for(let B=0,W=L.length;B<W;B++)v(L[B],m,M,I,R,D)}function w(_){_.target.removeEventListener("dispose",w);for(let M in c){let I=c[M],R=_.target.uuid;R in I&&(I[R].dispose(),delete I[R])}}}function vw(n,t){function e(){let U=!1,j=new Le,rt=null,ht=new Le(0,0,0,0);return{setMask:function(vt){rt!==vt&&!U&&(n.colorMask(vt,vt,vt,vt),rt=vt)},setLocked:function(vt){U=vt},setClear:function(vt,bt,$t,at,re){re===!0&&(vt*=at,bt*=at,$t*=at),j.set(vt,bt,$t,at),ht.equals(j)===!1&&(n.clearColor(vt,bt,$t,at),ht.copy(j))},reset:function(){U=!1,rt=null,ht.set(-1,0,0,0)}}}function i(){let U=!1,j=!1,rt=null,ht=null,vt=null;return{setReversed:function(bt){if(j!==bt){let $t=t.get("EXT_clip_control");bt?$t.clipControlEXT($t.LOWER_LEFT_EXT,$t.ZERO_TO_ONE_EXT):$t.clipControlEXT($t.LOWER_LEFT_EXT,$t.NEGATIVE_ONE_TO_ONE_EXT),j=bt;let at=vt;vt=null,this.setClear(at)}},getReversed:function(){return j},setTest:function(bt){bt?_t(n.DEPTH_TEST):ne(n.DEPTH_TEST)},setMask:function(bt){rt!==bt&&!U&&(n.depthMask(bt),rt=bt)},setFunc:function(bt){if(j&&(bt=Dg[bt]),ht!==bt){switch(bt){case gh:n.depthFunc(n.NEVER);break;case xh:n.depthFunc(n.ALWAYS);break;case yh:n.depthFunc(n.LESS);break;case $a:n.depthFunc(n.LEQUAL);break;case vh:n.depthFunc(n.EQUAL);break;case _h:n.depthFunc(n.GEQUAL);break;case bh:n.depthFunc(n.GREATER);break;case Mh:n.depthFunc(n.NOTEQUAL);break;default:n.depthFunc(n.LEQUAL)}ht=bt}},setLocked:function(bt){U=bt},setClear:function(bt){vt!==bt&&(vt=bt,j&&(bt=1-bt),n.clearDepth(bt))},reset:function(){U=!1,rt=null,ht=null,vt=null,j=!1}}}function s(){let U=!1,j=null,rt=null,ht=null,vt=null,bt=null,$t=null,at=null,re=null;return{setTest:function(Dt){U||(Dt?_t(n.STENCIL_TEST):ne(n.STENCIL_TEST))},setMask:function(Dt){j!==Dt&&!U&&(n.stencilMask(Dt),j=Dt)},setFunc:function(Dt,Mt,ae){(rt!==Dt||ht!==Mt||vt!==ae)&&(n.stencilFunc(Dt,Mt,ae),rt=Dt,ht=Mt,vt=ae)},setOp:function(Dt,Mt,ae){(bt!==Dt||$t!==Mt||at!==ae)&&(n.stencilOp(Dt,Mt,ae),bt=Dt,$t=Mt,at=ae)},setLocked:function(Dt){U=Dt},setClear:function(Dt){re!==Dt&&(n.clearStencil(Dt),re=Dt)},reset:function(){U=!1,j=null,rt=null,ht=null,vt=null,bt=null,$t=null,at=null,re=null}}}let r=new e,a=new i,o=new s,l={},c=new WeakMap,h={},f={},u={},d=new WeakMap,p=[],y=null,g=!1,x=null,b=null,T=null,v=null,w=null,_=null,m=null,M=new Ft(0,0,0),I=0,R=!1,D=null,O=null,L=null,B=null,W=null,$=n.getParameter(n.MAX_COMBINED_TEXTURE_IMAGE_UNITS),N=!1,H=0,X=n.getParameter(n.VERSION);X.indexOf("WebGL")!==-1?(H=parseFloat(/^WebGL (\d)/.exec(X)[1]),N=H>=1):X.indexOf("OpenGL ES")!==-1&&(H=parseFloat(/^OpenGL ES (\d)/.exec(X)[1]),N=H>=2);let K=null,ot={},Et=n.getParameter(n.SCISSOR_BOX),Zt=n.getParameter(n.VIEWPORT),G=new Le().fromArray(Et),it=new Le().fromArray(Zt);function yt(U,j,rt,ht){let vt=new Uint8Array(4),bt=n.createTexture();n.bindTexture(U,bt),n.texParameteri(U,n.TEXTURE_MIN_FILTER,n.NEAREST),n.texParameteri(U,n.TEXTURE_MAG_FILTER,n.NEAREST);for(let $t=0;$t<rt;$t++)U===n.TEXTURE_3D||U===n.TEXTURE_2D_ARRAY?n.texImage3D(j,0,n.RGBA,1,1,ht,0,n.RGBA,n.UNSIGNED_BYTE,vt):n.texImage2D(j+$t,0,n.RGBA,1,1,0,n.RGBA,n.UNSIGNED_BYTE,vt);return bt}let Rt={};Rt[n.TEXTURE_2D]=yt(n.TEXTURE_2D,n.TEXTURE_2D,1),Rt[n.TEXTURE_CUBE_MAP]=yt(n.TEXTURE_CUBE_MAP,n.TEXTURE_CUBE_MAP_POSITIVE_X,6),Rt[n.TEXTURE_2D_ARRAY]=yt(n.TEXTURE_2D_ARRAY,n.TEXTURE_2D_ARRAY,1,1),Rt[n.TEXTURE_3D]=yt(n.TEXTURE_3D,n.TEXTURE_3D,1,1),r.setClear(0,0,0,1),a.setClear(1),o.setClear(0),_t(n.DEPTH_TEST),a.setFunc($a),He(!1),Ni(zd),_t(n.CULL_FACE),Je($r);function _t(U){h[U]!==!0&&(n.enable(U),h[U]=!0)}function ne(U){h[U]!==!1&&(n.disable(U),h[U]=!1)}function tn(U,j){return U===n.FRAMEBUFFER?u[n.DRAW_FRAMEBUFFER]===j&&u[n.READ_FRAMEBUFFER]===j?!1:(n.bindFramebuffer(n.FRAMEBUFFER,j),u[n.DRAW_FRAMEBUFFER]=j,u[n.READ_FRAMEBUFFER]=j,!0):u[U]===j?!1:(n.bindFramebuffer(U,j),u[U]=j,!0)}function Vt(U){return U===n.FRAMEBUFFER&&(U=n.DRAW_FRAMEBUFFER),u[U]||null}function Re(U,j){let rt=p,ht=!1;if(U){rt=d.get(j),rt===void 0&&(rt=[],d.set(j,rt));let vt=U.textures;if(rt.length!==vt.length||rt[0]!==n.COLOR_ATTACHMENT0){for(let bt=0,$t=vt.length;bt<$t;bt++)rt[bt]=n.COLOR_ATTACHMENT0+bt;rt.length=vt.length,ht=!0}}else rt[0]!==n.BACK&&(rt[0]=n.BACK,ht=!0);ht&&n.drawBuffers(rt)}function Be(U){return y!==U?(n.useProgram(U),y=U,!0):!1}let de={[qr]:n.FUNC_ADD,[ng]:n.FUNC_SUBTRACT,[ig]:n.FUNC_REVERSE_SUBTRACT};de[sg]=n.MIN,de[rg]=n.MAX;let _n={[ag]:n.ZERO,[sf]:n.ONE,[og]:n.SRC_COLOR,[Hd]:n.SRC_ALPHA,[dg]:n.SRC_ALPHA_SATURATE,[fg]:n.DST_COLOR,[cg]:n.DST_ALPHA,[lg]:n.ONE_MINUS_SRC_COLOR,[Ol]:n.ONE_MINUS_SRC_ALPHA,[ug]:n.ONE_MINUS_DST_COLOR,[hg]:n.ONE_MINUS_DST_ALPHA,[pg]:n.CONSTANT_COLOR,[mg]:n.ONE_MINUS_CONSTANT_COLOR,[gg]:n.CONSTANT_ALPHA,[xg]:n.ONE_MINUS_CONSTANT_ALPHA};function Je(U,j,rt,ht,vt,bt,$t,at,re,Dt){if(U===$r){g===!0&&(ne(n.BLEND),g=!1);return}if(g===!1&&(_t(n.BLEND),g=!0),U!==nf){if(U!==x||Dt!==R){if((b!==qr||w!==qr)&&(n.blendEquation(n.FUNC_ADD),b=qr,w=qr),Dt)switch(U){case co:n.blendFuncSeparate(n.ONE,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA);break;case Xr:n.blendFunc(n.ONE,n.ONE);break;case kd:n.blendFuncSeparate(n.ZERO,n.ONE_MINUS_SRC_COLOR,n.ZERO,n.ONE);break;case Bd:n.blendFuncSeparate(n.DST_COLOR,n.ONE_MINUS_SRC_ALPHA,n.ZERO,n.ONE);break;default:Ht("WebGLState: Invalid blending: ",U);break}else switch(U){case co:n.blendFuncSeparate(n.SRC_ALPHA,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA);break;case Xr:n.blendFuncSeparate(n.SRC_ALPHA,n.ONE,n.ONE,n.ONE);break;case kd:Ht("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case Bd:Ht("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:Ht("WebGLState: Invalid blending: ",U);break}T=null,v=null,_=null,m=null,M.set(0,0,0),I=0,x=U,R=Dt}return}vt=vt||j,bt=bt||rt,$t=$t||ht,(j!==b||vt!==w)&&(n.blendEquationSeparate(de[j],de[vt]),b=j,w=vt),(rt!==T||ht!==v||bt!==_||$t!==m)&&(n.blendFuncSeparate(_n[rt],_n[ht],_n[bt],_n[$t]),T=rt,v=ht,_=bt,m=$t),(at.equals(M)===!1||re!==I)&&(n.blendColor(at.r,at.g,at.b,re),M.copy(at),I=re),x=U,R=!1}function yi(U,j){U.side===Zn?ne(n.CULL_FACE):_t(n.CULL_FACE);let rt=U.side===gn;j&&(rt=!rt),He(rt),U.blending===co&&U.transparent===!1?Je($r):Je(U.blending,U.blendEquation,U.blendSrc,U.blendDst,U.blendEquationAlpha,U.blendSrcAlpha,U.blendDstAlpha,U.blendColor,U.blendAlpha,U.premultipliedAlpha),a.setFunc(U.depthFunc),a.setTest(U.depthTest),a.setMask(U.depthWrite),r.setMask(U.colorWrite);let ht=U.stencilWrite;o.setTest(ht),ht&&(o.setMask(U.stencilWriteMask),o.setFunc(U.stencilFunc,U.stencilRef,U.stencilFuncMask),o.setOp(U.stencilFail,U.stencilZFail,U.stencilZPass)),ti(U.polygonOffset,U.polygonOffsetFactor,U.polygonOffsetUnits),U.alphaToCoverage===!0?_t(n.SAMPLE_ALPHA_TO_COVERAGE):ne(n.SAMPLE_ALPHA_TO_COVERAGE)}function He(U){D!==U&&(U?n.frontFace(n.CW):n.frontFace(n.CCW),D=U)}function Ni(U){U!==Q0?(_t(n.CULL_FACE),U!==O&&(U===zd?n.cullFace(n.BACK):U===tg?n.cullFace(n.FRONT):n.cullFace(n.FRONT_AND_BACK))):ne(n.CULL_FACE),O=U}function bn(U){U!==L&&(N&&n.lineWidth(U),L=U)}function ti(U,j,rt){U?(_t(n.POLYGON_OFFSET_FILL),(B!==j||W!==rt)&&(B=j,W=rt,a.getReversed()&&(j=-j,rt=-rt),n.polygonOffset(j,rt))):ne(n.POLYGON_OFFSET_FILL)}function vi(U){U?_t(n.SCISSOR_TEST):ne(n.SCISSOR_TEST)}function _i(U){U===void 0&&(U=n.TEXTURE0+$-1),K!==U&&(n.activeTexture(U),K=U)}function V(U,j,rt){rt===void 0&&(K===null?rt=n.TEXTURE0+$-1:rt=K);let ht=ot[rt];ht===void 0&&(ht={type:void 0,texture:void 0},ot[rt]=ht),(ht.type!==U||ht.texture!==j)&&(K!==rt&&(n.activeTexture(rt),K=rt),n.bindTexture(U,j||Rt[U]),ht.type=U,ht.texture=j)}function bi(){let U=ot[K];U!==void 0&&U.type!==void 0&&(n.bindTexture(U.type,null),U.type=void 0,U.texture=void 0)}function Ge(){try{n.compressedTexImage2D(...arguments)}catch(U){Ht("WebGLState:",U)}}function Ve(){try{n.compressedTexImage3D(...arguments)}catch(U){Ht("WebGLState:",U)}}function dt(){try{n.texSubImage2D(...arguments)}catch(U){Ht("WebGLState:",U)}}function an(){try{n.texSubImage3D(...arguments)}catch(U){Ht("WebGLState:",U)}}function Wt(){try{n.compressedTexSubImage2D(...arguments)}catch(U){Ht("WebGLState:",U)}}function Kt(){try{n.compressedTexSubImage3D(...arguments)}catch(U){Ht("WebGLState:",U)}}function P(){try{n.texStorage2D(...arguments)}catch(U){Ht("WebGLState:",U)}}function E(){try{n.texStorage3D(...arguments)}catch(U){Ht("WebGLState:",U)}}function q(){try{n.texImage2D(...arguments)}catch(U){Ht("WebGLState:",U)}}function st(){try{n.texImage3D(...arguments)}catch(U){Ht("WebGLState:",U)}}function et(U){return f[U]!==void 0?f[U]:n.getParameter(U)}function ft(U,j){f[U]!==j&&(n.pixelStorei(U,j),f[U]=j)}function pt(U){G.equals(U)===!1&&(n.scissor(U.x,U.y,U.z,U.w),G.copy(U))}function Q(U){it.equals(U)===!1&&(n.viewport(U.x,U.y,U.z,U.w),it.copy(U))}function tt(U,j){let rt=c.get(j);rt===void 0&&(rt=new WeakMap,c.set(j,rt));let ht=rt.get(U);ht===void 0&&(ht=n.getUniformBlockIndex(j,U.name),n.uniformBlockBinding(j,ht,ht),rt.set(U,ht))}function ut(U,j,rt){let vt=c.get(j).get(U);l[vt]!==rt&&(n.bindBufferBase(n.UNIFORM_BUFFER,vt,rt),l[vt]=rt)}function Ct(){n.disable(n.BLEND),n.disable(n.CULL_FACE),n.disable(n.DEPTH_TEST),n.disable(n.POLYGON_OFFSET_FILL),n.disable(n.SCISSOR_TEST),n.disable(n.STENCIL_TEST),n.disable(n.SAMPLE_ALPHA_TO_COVERAGE),n.blendEquation(n.FUNC_ADD),n.blendFunc(n.ONE,n.ZERO),n.blendFuncSeparate(n.ONE,n.ZERO,n.ONE,n.ZERO),n.blendColor(0,0,0,0),n.colorMask(!0,!0,!0,!0),n.clearColor(0,0,0,0),n.depthMask(!0),n.depthFunc(n.LESS),a.setReversed(!1),n.clearDepth(1),n.stencilMask(4294967295),n.stencilFunc(n.ALWAYS,0,4294967295),n.stencilOp(n.KEEP,n.KEEP,n.KEEP),n.clearStencil(0),n.cullFace(n.BACK),n.frontFace(n.CCW),n.polygonOffset(0,0),n.activeTexture(n.TEXTURE0),n.bindFramebuffer(n.FRAMEBUFFER,null),n.bindFramebuffer(n.DRAW_FRAMEBUFFER,null),n.bindFramebuffer(n.READ_FRAMEBUFFER,null),n.useProgram(null),n.lineWidth(1),n.scissor(0,0,n.canvas.width,n.canvas.height),n.viewport(0,0,n.canvas.width,n.canvas.height),n.pixelStorei(n.PACK_ALIGNMENT,4),n.pixelStorei(n.UNPACK_ALIGNMENT,4),n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,!1),n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,n.BROWSER_DEFAULT_WEBGL),n.pixelStorei(n.PACK_ROW_LENGTH,0),n.pixelStorei(n.PACK_SKIP_PIXELS,0),n.pixelStorei(n.PACK_SKIP_ROWS,0),n.pixelStorei(n.UNPACK_ROW_LENGTH,0),n.pixelStorei(n.UNPACK_IMAGE_HEIGHT,0),n.pixelStorei(n.UNPACK_SKIP_PIXELS,0),n.pixelStorei(n.UNPACK_SKIP_ROWS,0),n.pixelStorei(n.UNPACK_SKIP_IMAGES,0),h={},f={},K=null,ot={},u={},l={},d=new WeakMap,p=[],y=null,g=!1,x=null,b=null,T=null,v=null,w=null,_=null,m=null,M=new Ft(0,0,0),I=0,R=!1,D=null,O=null,L=null,B=null,W=null,G.set(0,0,n.canvas.width,n.canvas.height),it.set(0,0,n.canvas.width,n.canvas.height),r.reset(),a.reset(),o.reset()}return{buffers:{color:r,depth:a,stencil:o},enable:_t,disable:ne,bindFramebuffer:tn,getBoundFramebuffer:Vt,drawBuffers:Re,useProgram:Be,setBlending:Je,setMaterial:yi,setFlipSided:He,setCullFace:Ni,setLineWidth:bn,setPolygonOffset:ti,setScissorTest:vi,activeTexture:_i,bindTexture:V,unbindTexture:bi,compressedTexImage2D:Ge,compressedTexImage3D:Ve,texImage2D:q,texImage3D:st,pixelStorei:ft,getParameter:et,updateUBOMapping:tt,uniformBlockBinding:ut,texStorage2D:P,texStorage3D:E,texSubImage2D:dt,texSubImage3D:an,compressedTexSubImage2D:Wt,compressedTexSubImage3D:Kt,scissor:pt,viewport:Q,reset:Ct}}function _w(n,t,e,i,s,r,a){let o=t.has("WEBGL_multisampled_render_to_texture")?t.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new xt,h=new WeakMap,f=new Set,u,d=new WeakMap,p=new Set,y=new FinalizationRegistry(P=>p.delete(P)),g=!1;try{g=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function x(P,E){return g?new OffscreenCanvas(P,E):ul("canvas")}function b(P,E,q){let st=1,et=Kt(P);if((et.width>q||et.height>q)&&(st=q/Math.max(et.width,et.height)),st<1)if(typeof HTMLImageElement<"u"&&P instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&P instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&P instanceof ImageBitmap||typeof VideoFrame<"u"&&P instanceof VideoFrame){let ft=Math.floor(st*et.width),pt=Math.floor(st*et.height);u===void 0&&(u=x(ft,pt));let Q=E?x(ft,pt):u;return Q.width=ft,Q.height=pt,Q.getContext("2d").drawImage(P,0,0,ft,pt),Bt("WebGLRenderer: Texture has been resized from ("+et.width+"x"+et.height+") to ("+ft+"x"+pt+")."),Q}else return"data"in P&&Bt("WebGLRenderer: Image in DataTexture is too big ("+et.width+"x"+et.height+")."),P;return P}function T(P){return P.type===Vn&&(t.has("OES_texture_float_linear")===!1||t.has("EXT_color_buffer_float")===!1)?!1:P.generateMipmaps}function v(P){n.generateMipmap(P)}function w(P){return P.isWebGLCubeRenderTarget?n.TEXTURE_CUBE_MAP:P.isWebGL3DRenderTarget?n.TEXTURE_3D:P.isWebGLArrayRenderTarget||P.isCompressedArrayTexture?n.TEXTURE_2D_ARRAY:n.TEXTURE_2D}function _(P,E,q,st,et,ft=!1){if(P!==null){if(n[P]!==void 0)return n[P];Bt("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+P+"'")}let pt;st&&(pt=t.get("EXT_texture_norm16"),pt||Bt("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let Q=E;if(E===n.RED&&(q===n.FLOAT&&(Q=n.R32F),q===n.HALF_FLOAT&&(Q=n.R16F),q===n.UNSIGNED_BYTE&&(Q=n.R8),q===n.UNSIGNED_SHORT&&pt&&(Q=pt.R16_EXT),q===n.SHORT&&pt&&(Q=pt.R16_SNORM_EXT)),E===n.RED_INTEGER&&(q===n.UNSIGNED_BYTE&&(Q=n.R8UI),q===n.UNSIGNED_SHORT&&(Q=n.R16UI),q===n.UNSIGNED_INT&&(Q=n.R32UI),q===n.BYTE&&(Q=n.R8I),q===n.SHORT&&(Q=n.R16I),q===n.INT&&(Q=n.R32I)),E===n.RG&&(q===n.FLOAT&&(Q=n.RG32F),q===n.HALF_FLOAT&&(Q=n.RG16F),q===n.UNSIGNED_BYTE&&(Q=n.RG8),q===n.UNSIGNED_SHORT&&pt&&(Q=pt.RG16_EXT),q===n.SHORT&&pt&&(Q=pt.RG16_SNORM_EXT)),E===n.RG_INTEGER&&(q===n.UNSIGNED_BYTE&&(Q=n.RG8UI),q===n.UNSIGNED_SHORT&&(Q=n.RG16UI),q===n.UNSIGNED_INT&&(Q=n.RG32UI),q===n.BYTE&&(Q=n.RG8I),q===n.SHORT&&(Q=n.RG16I),q===n.INT&&(Q=n.RG32I)),E===n.RGB_INTEGER&&(q===n.UNSIGNED_BYTE&&(Q=n.RGB8UI),q===n.UNSIGNED_SHORT&&(Q=n.RGB16UI),q===n.UNSIGNED_INT&&(Q=n.RGB32UI),q===n.BYTE&&(Q=n.RGB8I),q===n.SHORT&&(Q=n.RGB16I),q===n.INT&&(Q=n.RGB32I)),E===n.RGBA_INTEGER&&(q===n.UNSIGNED_BYTE&&(Q=n.RGBA8UI),q===n.UNSIGNED_SHORT&&(Q=n.RGBA16UI),q===n.UNSIGNED_INT&&(Q=n.RGBA32UI),q===n.BYTE&&(Q=n.RGBA8I),q===n.SHORT&&(Q=n.RGBA16I),q===n.INT&&(Q=n.RGBA32I)),E===n.RGB&&(q===n.UNSIGNED_SHORT&&pt&&(Q=pt.RGB16_EXT),q===n.SHORT&&pt&&(Q=pt.RGB16_SNORM_EXT),q===n.UNSIGNED_INT_5_9_9_9_REV&&(Q=n.RGB9_E5),q===n.UNSIGNED_INT_10F_11F_11F_REV&&(Q=n.R11F_G11F_B10F)),E===n.RGBA){let tt=ft?fl:me.getTransfer(et);q===n.FLOAT&&(Q=n.RGBA32F),q===n.HALF_FLOAT&&(Q=n.RGBA16F),q===n.UNSIGNED_BYTE&&(Q=tt===Te?n.SRGB8_ALPHA8:n.RGBA8),q===n.UNSIGNED_SHORT&&pt&&(Q=pt.RGBA16_EXT),q===n.SHORT&&pt&&(Q=pt.RGBA16_SNORM_EXT),q===n.UNSIGNED_SHORT_4_4_4_4&&(Q=n.RGBA4),q===n.UNSIGNED_SHORT_5_5_5_1&&(Q=n.RGB5_A1)}return(Q===n.R16F||Q===n.R32F||Q===n.RG16F||Q===n.RG32F||Q===n.RGBA16F||Q===n.RGBA32F)&&t.get("EXT_color_buffer_float"),Q}function m(P,E){let q;return P?E===null||E===Gi||E===Zr?q=n.DEPTH24_STENCIL8:E===Vn?q=n.DEPTH32F_STENCIL8:E===fo&&(q=n.DEPTH24_STENCIL8,Bt("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):E===null||E===Gi||E===Zr?q=n.DEPTH_COMPONENT24:E===Vn?q=n.DEPTH_COMPONENT32F:E===fo&&(q=n.DEPTH_COMPONENT16),q}function M(P,E){return T(P)===!0||P.isFramebufferTexture&&P.minFilter!==qe&&P.minFilter!==kn?Math.log2(Math.max(E.width,E.height))+1:P.mipmaps.length>0?P.mipmaps.length:P.isCompressedTexture&&Array.isArray(P.image)?E.mipmaps.length:1}function I(P){let E=new WeakRef(P);i.get(P).__ref=E,p.add(E),y.register(P,E,E)}function R(P){let E=i.get(P).__ref;E!==void 0&&(p.delete(E),y.unregister(E))}function D(P){L(P.target)}function O(P){B(P.target)}function L(P){P.removeEventListener("dispose",D),R(P),$(P),P.isVideoTexture&&h.delete(P),P.isHTMLTexture&&f.delete(P)}function B(P){P.removeEventListener("dispose",O),R(P),H(P)}function W(){for(let P of p){let E=P.deref();E!==void 0&&(E.isRenderTarget===!0?B(E):L(E))}p.clear(),f.clear()}function $(P){let E=i.get(P);if(E.__webglInit===void 0)return;let q=P.source,st=d.get(q);if(st){let et=st[E.__cacheKey];et.usedTimes--,et.usedTimes===0&&N(P),Object.keys(st).length===0&&d.delete(q)}i.remove(P)}function N(P){let E=i.get(P);n.deleteTexture(E.__webglTexture);let q=P.source,st=d.get(q);delete st[E.__cacheKey],a.memory.textures--}function H(P){let E=i.get(P);E.__depthDisposeCallback&&E.__depthDisposeCallback();let q=P.depthTexture;if(q&&q.renderTarget===P&&L(q),P.isWebGLCubeRenderTarget)for(let et=0;et<6;et++){if(Array.isArray(E.__webglFramebuffer[et]))for(let ft=0;ft<E.__webglFramebuffer[et].length;ft++)n.deleteFramebuffer(E.__webglFramebuffer[et][ft]);else n.deleteFramebuffer(E.__webglFramebuffer[et]);E.__webglDepthbuffer&&n.deleteRenderbuffer(E.__webglDepthbuffer[et])}else{if(Array.isArray(E.__webglFramebuffer))for(let et=0;et<E.__webglFramebuffer.length;et++)n.deleteFramebuffer(E.__webglFramebuffer[et]);else n.deleteFramebuffer(E.__webglFramebuffer);if(E.__webglDepthbuffer&&n.deleteRenderbuffer(E.__webglDepthbuffer),E.__webglMultisampledFramebuffer&&n.deleteFramebuffer(E.__webglMultisampledFramebuffer),E.__webglColorRenderbuffer)for(let et=0;et<E.__webglColorRenderbuffer.length;et++)E.__webglColorRenderbuffer[et]&&n.deleteRenderbuffer(E.__webglColorRenderbuffer[et]);E.__webglDepthRenderbuffer&&n.deleteRenderbuffer(E.__webglDepthRenderbuffer)}let st=P.textures;for(let et=0,ft=st.length;et<ft;et++){let pt=i.get(st[et]);pt.__webglTexture&&(n.deleteTexture(pt.__webglTexture),a.memory.textures--),i.remove(st[et])}i.remove(P)}let X=0;function K(){X=0}function ot(){return X}function Et(P){X=P}function Zt(){let P=X;return P>=s.maxTextures&&Bt("WebGLTextures: Trying to use "+(P+1)+" texture units while this GPU supports only "+s.maxTextures),X+=1,P}function G(P){let E=[];return E.push(P.wrapS),E.push(P.wrapT),E.push(P.wrapR||0),E.push(P.magFilter),E.push(P.minFilter),E.push(P.anisotropy),E.push(P.internalFormat),E.push(P.format),E.push(P.type),E.push(P.generateMipmaps),E.push(P.mipmapsAutoUpdate),E.push(P.premultiplyAlpha),E.push(P.flipY),E.push(P.unpackAlignment),E.push(P.colorSpace),E.join()}function it(P,E){let q=i.get(P);if(P.isVideoTexture&&an(P),P.isRenderTargetTexture===!1&&P.isExternalTexture!==!0&&P.version>0&&q.__version!==P.version){let st=P.image;if(st===null)Bt("WebGLRenderer: Texture marked for update but no image data found.");else if(st.complete===!1)Bt("WebGLRenderer: Texture marked for update but image is incomplete");else{Je(q,P,E);return}}else P.isExternalTexture&&(q.__webglTexture=P.sourceTexture?P.sourceTexture:null);e.bindTexture(n.TEXTURE_2D,q.__webglTexture,n.TEXTURE0+E)}function yt(P,E){let q=i.get(P);if(P.isRenderTargetTexture===!1&&P.version>0&&q.__version!==P.version){Je(q,P,E);return}else P.isExternalTexture&&(q.__webglTexture=P.sourceTexture?P.sourceTexture:null);e.bindTexture(n.TEXTURE_2D_ARRAY,q.__webglTexture,n.TEXTURE0+E)}function Rt(P,E){let q=i.get(P);if(P.isRenderTargetTexture===!1&&P.version>0&&q.__version!==P.version){Je(q,P,E);return}e.bindTexture(n.TEXTURE_3D,q.__webglTexture,n.TEXTURE0+E)}function _t(P,E){let q=i.get(P);if(P.version>0&&q.__version!==P.version){yi(q,P,E);return}e.bindTexture(n.TEXTURE_CUBE_MAP,q.__webglTexture,n.TEXTURE0+E)}let ne={[Xa]:n.REPEAT,[ss]:n.CLAMP_TO_EDGE,[wh]:n.MIRRORED_REPEAT},tn={[qe]:n.NEAREST,[rf]:n.NEAREST_MIPMAP_NEAREST,[Jd]:n.NEAREST_MIPMAP_LINEAR,[kn]:n.LINEAR,[_g]:n.LINEAR_MIPMAP_NEAREST,[Yr]:n.LINEAR_MIPMAP_LINEAR},Vt={[Sg]:n.NEVER,[rp]:n.ALWAYS,[Tg]:n.LESS,[ip]:n.LEQUAL,[Eg]:n.EQUAL,[sp]:n.GEQUAL,[Ag]:n.GREATER,[Rg]:n.NOTEQUAL};function Re(P,E){let q=E.magFilter,st=E.minFilter;if(E.type===Vn&&E.format!==as&&E.format!==fs&&t.has("OES_texture_float_linear")===!1&&((q!==qe||st!==qe&&st!==rf)&&rs("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device. Falling back to nearest filtering."),q=qe,st=st!==qe&&st!==kn&&E.mipmaps.length>0?rf:qe),n.texParameteri(P,n.TEXTURE_WRAP_S,ne[E.wrapS]),n.texParameteri(P,n.TEXTURE_WRAP_T,ne[E.wrapT]),(P===n.TEXTURE_3D||P===n.TEXTURE_2D_ARRAY)&&n.texParameteri(P,n.TEXTURE_WRAP_R,ne[E.wrapR]),n.texParameteri(P,n.TEXTURE_MAG_FILTER,tn[q]),n.texParameteri(P,n.TEXTURE_MIN_FILTER,tn[st]),E.compareFunction&&(n.texParameteri(P,n.TEXTURE_COMPARE_MODE,n.COMPARE_REF_TO_TEXTURE),n.texParameteri(P,n.TEXTURE_COMPARE_FUNC,Vt[E.compareFunction])),t.has("EXT_texture_filter_anisotropic")===!0){if(E.magFilter===qe||E.minFilter!==Jd&&E.minFilter!==Yr||E.type===Vn&&t.has("OES_texture_float_linear")===!1)return;if(E.anisotropy>1||i.get(E).__currentAnisotropy){let et=t.get("EXT_texture_filter_anisotropic");n.texParameterf(P,et.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(E.anisotropy,s.getMaxAnisotropy())),i.get(E).__currentAnisotropy=E.anisotropy}}}function Be(P,E){let q=!1;P.__webglInit===void 0&&(P.__webglInit=!0,E.addEventListener("dispose",D),I(E));let st=E.source,et=d.get(st);et===void 0&&(et={},d.set(st,et));let ft=G(E);if(ft!==P.__cacheKey){et[ft]===void 0&&(et[ft]={texture:n.createTexture(),usedTimes:0},a.memory.textures++,q=!0),et[ft].usedTimes++;let pt=et[P.__cacheKey];pt!==void 0&&(et[P.__cacheKey].usedTimes--,pt.usedTimes===0&&N(E)),P.__cacheKey=ft,P.__webglTexture=et[ft].texture}return q}function de(P,E,q){return Math.floor(Math.floor(P/q)/E)}function _n(P,E,q,st){let ft=P.updateRanges;if(ft.length===0)e.texSubImage2D(n.TEXTURE_2D,0,0,0,E.width,E.height,q,st,E.data);else{ft.sort((Ct,U)=>Ct.start-U.start);let pt=0;for(let Ct=1;Ct<ft.length;Ct++){let U=ft[pt],j=ft[Ct],rt=U.start+U.count,ht=de(j.start,E.width,4),vt=de(U.start,E.width,4);j.start<=rt+1&&ht===vt&&de(j.start+j.count-1,E.width,4)===ht?U.count=Math.max(U.count,j.start+j.count-U.start):(++pt,ft[pt]=j)}ft.length=pt+1;let Q=e.getParameter(n.UNPACK_ROW_LENGTH),tt=e.getParameter(n.UNPACK_SKIP_PIXELS),ut=e.getParameter(n.UNPACK_SKIP_ROWS);e.pixelStorei(n.UNPACK_ROW_LENGTH,E.width);for(let Ct=0,U=ft.length;Ct<U;Ct++){let j=ft[Ct],rt=Math.floor(j.start/4),ht=Math.ceil(j.count/4),vt=rt%E.width,bt=Math.floor(rt/E.width),$t=ht,at=1;e.pixelStorei(n.UNPACK_SKIP_PIXELS,vt),e.pixelStorei(n.UNPACK_SKIP_ROWS,bt),e.texSubImage2D(n.TEXTURE_2D,0,vt,bt,$t,at,q,st,E.data)}P.clearUpdateRanges(),e.pixelStorei(n.UNPACK_ROW_LENGTH,Q),e.pixelStorei(n.UNPACK_SKIP_PIXELS,tt),e.pixelStorei(n.UNPACK_SKIP_ROWS,ut)}}function Je(P,E,q){let st=n.TEXTURE_2D;(E.isDataArrayTexture||E.isCompressedArrayTexture)&&(st=n.TEXTURE_2D_ARRAY),E.isData3DTexture&&(st=n.TEXTURE_3D);let et=Be(P,E),ft=E.source;e.bindTexture(st,P.__webglTexture,n.TEXTURE0+q);let pt=i.get(ft);if(ft.version!==pt.__version||et===!0){if(e.activeTexture(n.TEXTURE0+q),(typeof ImageBitmap<"u"&&E.image instanceof ImageBitmap)===!1){let at=me.getPrimaries(me.workingColorSpace),re=E.colorSpace===Os?null:me.getPrimaries(E.colorSpace),Dt=E.colorSpace===Os||at===re?n.NONE:n.BROWSER_DEFAULT_WEBGL;e.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,E.flipY),e.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,E.premultiplyAlpha),e.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,Dt)}e.pixelStorei(n.UNPACK_ALIGNMENT,E.unpackAlignment);let tt=b(E.image,!1,s.maxTextureSize);tt=Wt(E,tt);let ut=r.convert(E.format,E.colorSpace),Ct=r.convert(E.type),U=_(E.internalFormat,ut,Ct,E.normalized,E.colorSpace,E.isVideoTexture);Re(st,E);let j,rt=E.mipmaps,ht=E.isVideoTexture!==!0,vt=pt.__version===void 0||et===!0,bt=ft.dataReady,$t=M(E,tt);if(E.isDepthTexture)U=m(E.format===fs,E.type),vt&&(ht?e.texStorage2D(n.TEXTURE_2D,1,U,tt.width,tt.height):e.texImage2D(n.TEXTURE_2D,0,U,tt.width,tt.height,0,ut,Ct,null));else if(E.isDataTexture)if(rt.length>0){ht&&vt&&e.texStorage2D(n.TEXTURE_2D,$t,U,rt[0].width,rt[0].height);for(let at=0,re=rt.length;at<re;at++)j=rt[at],ht?bt&&e.texSubImage2D(n.TEXTURE_2D,at,0,0,j.width,j.height,ut,Ct,j.data):e.texImage2D(n.TEXTURE_2D,at,U,j.width,j.height,0,ut,Ct,j.data);E.generateMipmaps=!1}else ht?(vt&&e.texStorage2D(n.TEXTURE_2D,$t,U,tt.width,tt.height),bt&&_n(E,tt,ut,Ct)):e.texImage2D(n.TEXTURE_2D,0,U,tt.width,tt.height,0,ut,Ct,tt.data);else if(E.isCompressedTexture)if(E.isCompressedArrayTexture){ht&&vt&&e.texStorage3D(n.TEXTURE_2D_ARRAY,$t,U,rt[0].width,rt[0].height,tt.depth);for(let at=0,re=rt.length;at<re;at++)if(j=rt[at],E.format!==Wi)if(ut!==null)if(ht){if(bt)if(E.layerUpdates.size>0){let Dt=dp(j.width,j.height,E.format,E.type);for(let Mt of E.layerUpdates){let ae=j.data.subarray(Mt*Dt/j.data.BYTES_PER_ELEMENT,(Mt+1)*Dt/j.data.BYTES_PER_ELEMENT);e.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY,at,0,0,Mt,j.width,j.height,1,ut,ae)}}else e.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY,at,0,0,0,j.width,j.height,tt.depth,ut,j.data)}else e.compressedTexImage3D(n.TEXTURE_2D_ARRAY,at,U,j.width,j.height,tt.depth,0,j.data,0,0);else Bt("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else ht?bt&&e.texSubImage3D(n.TEXTURE_2D_ARRAY,at,0,0,0,j.width,j.height,tt.depth,ut,Ct,j.data):e.texImage3D(n.TEXTURE_2D_ARRAY,at,U,j.width,j.height,tt.depth,0,ut,Ct,j.data);E.layerUpdates.size>0&&E.clearLayerUpdates()}else{ht&&vt&&e.texStorage2D(n.TEXTURE_2D,$t,U,rt[0].width,rt[0].height);for(let at=0,re=rt.length;at<re;at++)j=rt[at],E.format!==Wi?ut!==null?ht?bt&&e.compressedTexSubImage2D(n.TEXTURE_2D,at,0,0,j.width,j.height,ut,j.data):e.compressedTexImage2D(n.TEXTURE_2D,at,U,j.width,j.height,0,j.data):Bt("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):ht?bt&&e.texSubImage2D(n.TEXTURE_2D,at,0,0,j.width,j.height,ut,Ct,j.data):e.texImage2D(n.TEXTURE_2D,at,U,j.width,j.height,0,ut,Ct,j.data)}else if(E.isDataArrayTexture)if(ht){if(vt&&e.texStorage3D(n.TEXTURE_2D_ARRAY,$t,U,tt.width,tt.height,tt.depth),bt)if(E.layerUpdates.size>0){let at=dp(tt.width,tt.height,E.format,E.type);for(let re of E.layerUpdates){let Dt=tt.data.subarray(re*at/tt.data.BYTES_PER_ELEMENT,(re+1)*at/tt.data.BYTES_PER_ELEMENT);e.texSubImage3D(n.TEXTURE_2D_ARRAY,0,0,0,re,tt.width,tt.height,1,ut,Ct,Dt)}E.clearLayerUpdates()}else e.texSubImage3D(n.TEXTURE_2D_ARRAY,0,0,0,0,tt.width,tt.height,tt.depth,ut,Ct,tt.data)}else e.texImage3D(n.TEXTURE_2D_ARRAY,0,U,tt.width,tt.height,tt.depth,0,ut,Ct,tt.data);else if(E.isData3DTexture)ht?(vt&&e.texStorage3D(n.TEXTURE_3D,$t,U,tt.width,tt.height,tt.depth),bt&&e.texSubImage3D(n.TEXTURE_3D,0,0,0,0,tt.width,tt.height,tt.depth,ut,Ct,tt.data)):e.texImage3D(n.TEXTURE_3D,0,U,tt.width,tt.height,tt.depth,0,ut,Ct,tt.data);else if(E.isFramebufferTexture){if(vt)if(ht)e.texStorage2D(n.TEXTURE_2D,$t,U,tt.width,tt.height);else{let at=tt.width,re=tt.height;for(let Dt=0;Dt<$t;Dt++)e.texImage2D(n.TEXTURE_2D,Dt,U,at,re,0,ut,Ct,null),at>>=1,re>>=1}}else if(E.isHTMLTexture){if(typeof n.texElementSubImage2D=="function"){let at=n.canvas;if(at.getAttribute("content")!=="drawable"&&at.setAttribute("content","drawable"),tt.hasAttribute("drawable")||tt.setAttribute("drawable",""),tt.parentNode!==at){at.appendChild(tt),f.add(E),at.onpaint=ae=>{let en=ae.changedElements;for(let Ui of f)en.includes(Ui.image)&&(Ui.needsUpdate=!0)},at.requestPaint();return}let re;try{re=at.getElementImageDefaultSize(tt)}catch(ae){if(ae.name!=="InvalidStateError")throw ae;at.requestPaint();return}let Dt=Math.ceil(re.width),Mt=Math.ceil(re.height);if(Dt===0||Mt===0)return;(vt||P.__width!==Dt||P.__height!==Mt)&&(e.texImage2D(n.TEXTURE_2D,0,n.RGBA8,Dt,Mt,0,n.RGBA,n.UNSIGNED_BYTE,null),P.__width=Dt,P.__height=Mt),n.texElementSubImage2D(n.TEXTURE_2D,0,0,0,tt,{width:Dt,height:Mt}),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_MIN_FILTER,n.LINEAR),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_S,n.CLAMP_TO_EDGE),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_T,n.CLAMP_TO_EDGE)}}else if(rt.length>0){if(ht&&vt){let at=Kt(rt[0]);e.texStorage2D(n.TEXTURE_2D,$t,U,at.width,at.height)}for(let at=0,re=rt.length;at<re;at++)j=rt[at],ht?bt&&e.texSubImage2D(n.TEXTURE_2D,at,0,0,ut,Ct,j):e.texImage2D(n.TEXTURE_2D,at,U,ut,Ct,j);E.generateMipmaps=!1}else if(ht){if(vt){let at=Kt(tt);e.texStorage2D(n.TEXTURE_2D,$t,U,at.width,at.height)}bt&&e.texSubImage2D(n.TEXTURE_2D,0,0,0,ut,Ct,tt)}else e.texImage2D(n.TEXTURE_2D,0,U,ut,Ct,tt);T(E)&&E.mipmapsAutoUpdate===!0&&v(st),pt.__version=ft.version,E.onUpdate&&E.onUpdate(E)}P.__version=E.version}function yi(P,E,q){if(E.image.length!==6)return;let st=Be(P,E),et=E.source;e.bindTexture(n.TEXTURE_CUBE_MAP,P.__webglTexture,n.TEXTURE0+q);let ft=i.get(et);if(et.version!==ft.__version||st===!0){e.activeTexture(n.TEXTURE0+q);let pt=me.getPrimaries(me.workingColorSpace),Q=E.colorSpace===Os?null:me.getPrimaries(E.colorSpace),tt=E.colorSpace===Os||pt===Q?n.NONE:n.BROWSER_DEFAULT_WEBGL;e.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,E.flipY),e.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,E.premultiplyAlpha),e.pixelStorei(n.UNPACK_ALIGNMENT,E.unpackAlignment),e.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,tt);let ut=E.isCompressedTexture||E.image[0].isCompressedTexture,Ct=E.image[0]&&E.image[0].isDataTexture,U=[];for(let Mt=0;Mt<6;Mt++)!ut&&!Ct?U[Mt]=b(E.image[Mt],!0,s.maxCubemapSize):U[Mt]=Ct?E.image[Mt].image:E.image[Mt],U[Mt]=Wt(E,U[Mt]);let j=U[0],rt=r.convert(E.format,E.colorSpace),ht=r.convert(E.type),vt=_(E.internalFormat,rt,ht,E.normalized,E.colorSpace),bt=E.isVideoTexture!==!0,$t=ft.__version===void 0||st===!0,at=et.dataReady,re=M(E,j);Re(n.TEXTURE_CUBE_MAP,E);let Dt;if(E.isDepthTexture){if(vt=m(E.format===fs,E.type),$t)if(bt)e.texStorage2D(n.TEXTURE_CUBE_MAP,1,vt,j.width,j.height);else for(let Mt=0;Mt<6;Mt++)e.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,vt,j.width,j.height,0,rt,ht,null)}else if(ut){bt&&$t&&e.texStorage2D(n.TEXTURE_CUBE_MAP,re,vt,j.width,j.height);for(let Mt=0;Mt<6;Mt++){Dt=U[Mt].mipmaps;for(let ae=0;ae<Dt.length;ae++){let en=Dt[ae];E.format!==Wi?rt!==null?bt?at&&e.compressedTexSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,ae,0,0,en.width,en.height,rt,en.data):e.compressedTexImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,ae,vt,en.width,en.height,0,en.data):Bt("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):bt?at&&e.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,ae,0,0,en.width,en.height,rt,ht,en.data):e.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,ae,vt,en.width,en.height,0,rt,ht,en.data)}}}else{if(Dt=E.mipmaps,bt&&$t){Dt.length>0&&re++;let Mt=Kt(U[0]);e.texStorage2D(n.TEXTURE_CUBE_MAP,re,vt,Mt.width,Mt.height)}for(let Mt=0;Mt<6;Mt++)if(Ct){bt?at&&e.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,0,0,U[Mt].width,U[Mt].height,rt,ht,U[Mt].data):e.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,vt,U[Mt].width,U[Mt].height,0,rt,ht,U[Mt].data);for(let ae=0;ae<Dt.length;ae++){let Ui=Dt[ae].image[Mt].image;bt?at&&e.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,ae+1,0,0,Ui.width,Ui.height,rt,ht,Ui.data):e.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,ae+1,vt,Ui.width,Ui.height,0,rt,ht,Ui.data)}}else{bt?at&&e.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,0,0,rt,ht,U[Mt]):e.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,vt,rt,ht,U[Mt]);for(let ae=0;ae<Dt.length;ae++){let en=Dt[ae];bt?at&&e.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,ae+1,0,0,rt,ht,en.image[Mt]):e.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,ae+1,vt,rt,ht,en.image[Mt])}}}T(E)&&E.mipmapsAutoUpdate===!0&&v(n.TEXTURE_CUBE_MAP),ft.__version=et.version,E.onUpdate&&E.onUpdate(E)}P.__version=E.version}function He(P,E,q,st,et,ft){let pt=r.convert(q.format,q.colorSpace),Q=r.convert(q.type),tt=_(q.internalFormat,pt,Q,q.normalized,q.colorSpace),ut=i.get(E),Ct=i.get(q);if(Ct.__renderTarget=E,!ut.__hasExternalTextures){let U=Math.max(1,E.width>>ft),j=Math.max(1,E.height>>ft);et===n.TEXTURE_3D||et===n.TEXTURE_2D_ARRAY?e.texImage3D(et,ft,tt,U,j,E.depth,0,pt,Q,null):e.texImage2D(et,ft,tt,U,j,0,pt,Q,null)}e.bindFramebuffer(n.FRAMEBUFFER,P),dt(E)?o.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,st,et,Ct.__webglTexture,0,Ve(E)):(et===n.TEXTURE_2D||et>=n.TEXTURE_CUBE_MAP_POSITIVE_X&&et<=n.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&n.framebufferTexture2D(n.FRAMEBUFFER,st,et,Ct.__webglTexture,ft),e.bindFramebuffer(n.FRAMEBUFFER,null)}function Ni(P,E,q){if(n.bindRenderbuffer(n.RENDERBUFFER,P),E.depthBuffer){let st=E.depthTexture,et=st&&st.isDepthTexture?st.type:null,ft=m(E.stencilBuffer,et),pt=E.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;dt(E)?o.renderbufferStorageMultisampleEXT(n.RENDERBUFFER,Ve(E),ft,E.width,E.height):q?n.renderbufferStorageMultisample(n.RENDERBUFFER,Ve(E),ft,E.width,E.height):n.renderbufferStorage(n.RENDERBUFFER,ft,E.width,E.height),n.framebufferRenderbuffer(n.FRAMEBUFFER,pt,n.RENDERBUFFER,P)}else{let st=E.textures;for(let et=0;et<st.length;et++){let ft=st[et],pt=r.convert(ft.format,ft.colorSpace),Q=r.convert(ft.type),tt=_(ft.internalFormat,pt,Q,ft.normalized,ft.colorSpace);dt(E)?o.renderbufferStorageMultisampleEXT(n.RENDERBUFFER,Ve(E),tt,E.width,E.height):q?n.renderbufferStorageMultisample(n.RENDERBUFFER,Ve(E),tt,E.width,E.height):n.renderbufferStorage(n.RENDERBUFFER,tt,E.width,E.height)}}n.bindRenderbuffer(n.RENDERBUFFER,null)}function bn(P,E,q){let st=E.isWebGLCubeRenderTarget===!0;if(e.bindFramebuffer(n.FRAMEBUFFER,P),!(E.depthTexture&&E.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let et=i.get(E.depthTexture);et.__renderTarget=E;let ft=st?E.depthTexture.image[0]:E.depthTexture.image;(!et.__webglTexture||ft.width!==E.width||ft.height!==E.height)&&(ft.width=E.width,ft.height=E.height,E.depthTexture.needsUpdate=!0),st?_t(E.depthTexture,0):it(E.depthTexture,0);let pt=et.__webglTexture,Q=Ve(E),tt=st?n.TEXTURE_CUBE_MAP_POSITIVE_X+q:n.TEXTURE_2D,ut=E.depthTexture.format===fs?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;if(E.depthTexture.format===as)dt(E)?o.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,ut,tt,pt,0,Q):n.framebufferTexture2D(n.FRAMEBUFFER,ut,tt,pt,0);else if(E.depthTexture.format===fs)dt(E)?o.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,ut,tt,pt,0,Q):n.framebufferTexture2D(n.FRAMEBUFFER,ut,tt,pt,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function ti(P){let E=i.get(P),q=P.isWebGLCubeRenderTarget===!0;if(E.__boundDepthTexture!==P.depthTexture){let st=P.depthTexture;if(E.__depthDisposeCallback&&E.__depthDisposeCallback(),st){let et=()=>{delete E.__boundDepthTexture,delete E.__depthDisposeCallback,st.removeEventListener("dispose",et)};st.addEventListener("dispose",et),E.__depthDisposeCallback=et}E.__boundDepthTexture=st}if(P.depthTexture&&!E.__autoAllocateDepthBuffer)if(q)for(let st=0;st<6;st++)bn(E.__webglFramebuffer[st],P,st);else P.texture.mipmaps.length>0?bn(E.__webglFramebuffer[0],P,0):bn(E.__webglFramebuffer,P,0);else if(q){E.__webglDepthbuffer=[];for(let st=0;st<6;st++)if(e.bindFramebuffer(n.FRAMEBUFFER,E.__webglFramebuffer[st]),E.__webglDepthbuffer[st]===void 0)E.__webglDepthbuffer[st]=n.createRenderbuffer(),Ni(E.__webglDepthbuffer[st],P,!1);else{let et=P.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,ft=E.__webglDepthbuffer[st];n.bindRenderbuffer(n.RENDERBUFFER,ft),n.framebufferRenderbuffer(n.FRAMEBUFFER,et,n.RENDERBUFFER,ft)}}else if(P.texture.mipmaps.length>0?e.bindFramebuffer(n.FRAMEBUFFER,E.__webglFramebuffer[0]):e.bindFramebuffer(n.FRAMEBUFFER,E.__webglFramebuffer),E.__webglDepthbuffer===void 0)E.__webglDepthbuffer=n.createRenderbuffer(),Ni(E.__webglDepthbuffer,P,!1);else{let et=P.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,ft=E.__webglDepthbuffer;n.bindRenderbuffer(n.RENDERBUFFER,ft),n.framebufferRenderbuffer(n.FRAMEBUFFER,et,n.RENDERBUFFER,ft)}e.bindFramebuffer(n.FRAMEBUFFER,null)}function vi(P,E,q){let st=i.get(P);E!==void 0&&He(st.__webglFramebuffer,P,P.texture,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,0),q!==void 0&&ti(P)}function _i(P){let E=P.texture,q=i.get(P),st=i.get(E);P.addEventListener("dispose",O),I(P);let et=P.textures,ft=P.isWebGLCubeRenderTarget===!0,pt=et.length>1;if(pt||(st.__webglTexture===void 0&&(st.__webglTexture=n.createTexture()),st.__version=E.version,a.memory.textures++),ft){q.__webglFramebuffer=[];for(let Q=0;Q<6;Q++)if(E.mipmaps.length>0){q.__webglFramebuffer[Q]=[];for(let tt=0;tt<E.mipmaps.length;tt++)q.__webglFramebuffer[Q][tt]=n.createFramebuffer()}else q.__webglFramebuffer[Q]=n.createFramebuffer()}else{if(E.mipmaps.length>0){q.__webglFramebuffer=[];for(let Q=0;Q<E.mipmaps.length;Q++)q.__webglFramebuffer[Q]=n.createFramebuffer()}else q.__webglFramebuffer=n.createFramebuffer();if(pt)for(let Q=0,tt=et.length;Q<tt;Q++){let ut=i.get(et[Q]);ut.__webglTexture===void 0&&(ut.__webglTexture=n.createTexture(),a.memory.textures++)}if(P.samples>0&&dt(P)===!1){q.__webglMultisampledFramebuffer=n.createFramebuffer(),q.__webglColorRenderbuffer=[],e.bindFramebuffer(n.FRAMEBUFFER,q.__webglMultisampledFramebuffer);for(let Q=0;Q<et.length;Q++){let tt=et[Q];q.__webglColorRenderbuffer[Q]=n.createRenderbuffer(),n.bindRenderbuffer(n.RENDERBUFFER,q.__webglColorRenderbuffer[Q]);let ut=r.convert(tt.format,tt.colorSpace),Ct=r.convert(tt.type),U=_(tt.internalFormat,ut,Ct,tt.normalized,tt.colorSpace,P.isXRRenderTarget===!0),j=Ve(P);n.renderbufferStorageMultisample(n.RENDERBUFFER,j,U,P.width,P.height),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+Q,n.RENDERBUFFER,q.__webglColorRenderbuffer[Q])}n.bindRenderbuffer(n.RENDERBUFFER,null),P.depthBuffer&&(q.__webglDepthRenderbuffer=n.createRenderbuffer(),Ni(q.__webglDepthRenderbuffer,P,!0)),e.bindFramebuffer(n.FRAMEBUFFER,null)}}if(ft){e.bindTexture(n.TEXTURE_CUBE_MAP,st.__webglTexture),Re(n.TEXTURE_CUBE_MAP,E);for(let Q=0;Q<6;Q++)if(E.mipmaps.length>0)for(let tt=0;tt<E.mipmaps.length;tt++)He(q.__webglFramebuffer[Q][tt],P,E,n.COLOR_ATTACHMENT0,n.TEXTURE_CUBE_MAP_POSITIVE_X+Q,tt);else He(q.__webglFramebuffer[Q],P,E,n.COLOR_ATTACHMENT0,n.TEXTURE_CUBE_MAP_POSITIVE_X+Q,0);T(E)?v(n.TEXTURE_CUBE_MAP):E.mipmaps.length>0&&n.texParameteri(n.TEXTURE_CUBE_MAP,n.TEXTURE_MAX_LEVEL,E.mipmaps.length-1),e.unbindTexture()}else if(pt){for(let Q=0,tt=et.length;Q<tt;Q++){let ut=et[Q],Ct=i.get(ut),U=n.TEXTURE_2D;(P.isWebGL3DRenderTarget||P.isWebGLArrayRenderTarget)&&(U=P.isWebGL3DRenderTarget?n.TEXTURE_3D:n.TEXTURE_2D_ARRAY),e.bindTexture(U,Ct.__webglTexture),Re(U,ut),He(q.__webglFramebuffer,P,ut,n.COLOR_ATTACHMENT0+Q,U,0),T(ut)&&v(U)}e.unbindTexture()}else{let Q=n.TEXTURE_2D;if((P.isWebGL3DRenderTarget||P.isWebGLArrayRenderTarget)&&(Q=P.isWebGL3DRenderTarget?n.TEXTURE_3D:n.TEXTURE_2D_ARRAY),e.bindTexture(Q,st.__webglTexture),Re(Q,E),E.mipmaps.length>0)for(let tt=0;tt<E.mipmaps.length;tt++)He(q.__webglFramebuffer[tt],P,E,n.COLOR_ATTACHMENT0,Q,tt);else He(q.__webglFramebuffer,P,E,n.COLOR_ATTACHMENT0,Q,0);T(E)?v(Q):E.mipmaps.length>0&&n.texParameteri(Q,n.TEXTURE_MAX_LEVEL,E.mipmaps.length-1),e.unbindTexture()}P.depthBuffer&&ti(P)}function V(P){let E=P.textures;for(let q=0,st=E.length;q<st;q++){let et=E[q];if(T(et)&&et.mipmapsAutoUpdate===!0){let ft=w(P),pt=i.get(et).__webglTexture;e.bindTexture(ft,pt),v(ft),e.unbindTexture()}}}let bi=[];function Ge(P){if(P.samples>0){if(dt(P)===!1){let E=P.textures,q=P.width,st=P.height,et=n.COLOR_BUFFER_BIT,ft=P.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,pt=i.get(P),Q=E.length>1;if(Q)for(let ut=0;ut<E.length;ut++)e.bindFramebuffer(n.FRAMEBUFFER,pt.__webglMultisampledFramebuffer),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+ut,n.RENDERBUFFER,null),e.bindFramebuffer(n.FRAMEBUFFER,pt.__webglFramebuffer),n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0+ut,n.TEXTURE_2D,null,0);e.bindFramebuffer(n.READ_FRAMEBUFFER,pt.__webglMultisampledFramebuffer),P.texture.mipmaps.length>0?e.bindFramebuffer(n.DRAW_FRAMEBUFFER,pt.__webglFramebuffer[0]):e.bindFramebuffer(n.DRAW_FRAMEBUFFER,pt.__webglFramebuffer);for(let ut=0;ut<E.length;ut++){if(P.resolveDepthBuffer&&(P.depthBuffer&&(et|=n.DEPTH_BUFFER_BIT),P.stencilBuffer&&P.resolveStencilBuffer&&(et|=n.STENCIL_BUFFER_BIT)),Q){n.framebufferRenderbuffer(n.READ_FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.RENDERBUFFER,pt.__webglColorRenderbuffer[ut]);let Ct=i.get(E[ut]).__webglTexture;n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,Ct,0)}n.blitFramebuffer(0,0,q,st,0,0,q,st,et,n.NEAREST),l===!0&&(bi.length=0,bi.push(n.COLOR_ATTACHMENT0+ut),P.depthBuffer&&P.storeMultisampledDepthBuffer===!1&&bi.push(ft),n.invalidateFramebuffer(n.READ_FRAMEBUFFER,bi))}if(e.bindFramebuffer(n.READ_FRAMEBUFFER,null),e.bindFramebuffer(n.DRAW_FRAMEBUFFER,null),Q)for(let ut=0;ut<E.length;ut++){e.bindFramebuffer(n.FRAMEBUFFER,pt.__webglMultisampledFramebuffer),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+ut,n.RENDERBUFFER,pt.__webglColorRenderbuffer[ut]);let Ct=i.get(E[ut]).__webglTexture;e.bindFramebuffer(n.FRAMEBUFFER,pt.__webglFramebuffer),n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0+ut,n.TEXTURE_2D,Ct,0)}e.bindFramebuffer(n.DRAW_FRAMEBUFFER,pt.__webglMultisampledFramebuffer)}else if(P.depthBuffer&&P.storeMultisampledDepthBuffer===!1&&l){let E=P.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;n.invalidateFramebuffer(n.DRAW_FRAMEBUFFER,[E])}}}function Ve(P){return Math.min(s.maxSamples,P.samples)}function dt(P){let E=i.get(P);return P.samples>0&&t.has("WEBGL_multisampled_render_to_texture")===!0&&E.__useRenderToTexture!==!1}function an(P){let E=a.render.frame;h.get(P)!==E&&(h.set(P,E),P.update())}function Wt(P,E){let q=P.colorSpace,st=P.format,et=P.type;return P.isCompressedTexture===!0||P.isVideoTexture===!0||q!==hl&&q!==Os&&(me.getTransfer(q)===Te?(st!==Wi||et!==Jn)&&Bt("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):Ht("WebGLTextures: Unsupported texture color space:",q)),E}function Kt(P){return typeof HTMLImageElement<"u"&&P instanceof HTMLImageElement?(c.width=P.naturalWidth||P.width,c.height=P.naturalHeight||P.height):typeof VideoFrame<"u"&&P instanceof VideoFrame?(c.width=P.displayWidth,c.height=P.displayHeight):(c.width=P.width,c.height=P.height),c}this.allocateTextureUnit=Zt,this.resetTextureUnits=K,this.getTextureUnits=ot,this.setTextureUnits=Et,this.setTexture2D=it,this.setTexture2DArray=yt,this.setTexture3D=Rt,this.setTextureCube=_t,this.rebindTextures=vi,this.setupRenderTarget=_i,this.updateRenderTargetMipmap=V,this.updateMultisampleRenderTarget=Ge,this.setupDepthRenderbuffer=ti,this.setupFrameBufferTexture=He,this.useMultisampledRTT=dt,this.dispose=W}function bw(n,t){function e(i,s=Os){let r,a=me.getTransfer(s);if(i===Jn)return n.UNSIGNED_BYTE;if(i===of)return n.UNSIGNED_SHORT_4_4_4_4;if(i===lf)return n.UNSIGNED_SHORT_5_5_5_1;if(i===Qd)return n.UNSIGNED_INT_5_9_9_9_REV;if(i===tp)return n.UNSIGNED_INT_10F_11F_11F_REV;if(i===Kd)return n.BYTE;if(i===jd)return n.SHORT;if(i===fo)return n.UNSIGNED_SHORT;if(i===af)return n.INT;if(i===Gi)return n.UNSIGNED_INT;if(i===Vn)return n.FLOAT;if(i===Vi)return n.HALF_FLOAT;if(i===ep)return n.ALPHA;if(i===np)return n.RGB;if(i===Wi)return n.RGBA;if(i===as)return n.DEPTH_COMPONENT;if(i===fs)return n.DEPTH_STENCIL;if(i===cf)return n.RED;if(i===hf)return n.RED_INTEGER;if(i===ur)return n.RG;if(i===ff)return n.RG_INTEGER;if(i===uf)return n.RGBA_INTEGER;if(i===Bl||i===Hl||i===Gl||i===Vl)if(a===Te)if(r=t.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(i===Bl)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(i===Hl)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(i===Gl)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(i===Vl)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=t.get("WEBGL_compressed_texture_s3tc"),r!==null){if(i===Bl)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(i===Hl)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(i===Gl)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(i===Vl)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(i===df||i===pf||i===mf||i===gf)if(r=t.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(i===df)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(i===pf)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(i===mf)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(i===gf)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(i===xf||i===yf||i===vf||i===_f||i===bf||i===Wl||i===Mf)if(r=t.get("WEBGL_compressed_texture_etc"),r!==null){if(i===xf||i===yf)return a===Te?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(i===vf)return a===Te?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(i===_f)return r.COMPRESSED_R11_EAC;if(i===bf)return r.COMPRESSED_SIGNED_R11_EAC;if(i===Wl)return r.COMPRESSED_RG11_EAC;if(i===Mf)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(i===wf||i===Sf||i===Tf||i===Ef||i===Af||i===Rf||i===Cf||i===If||i===Pf||i===Lf||i===Df||i===Nf||i===Uf||i===Ff)if(r=t.get("WEBGL_compressed_texture_astc"),r!==null){if(i===wf)return a===Te?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(i===Sf)return a===Te?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(i===Tf)return a===Te?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(i===Ef)return a===Te?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(i===Af)return a===Te?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(i===Rf)return a===Te?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(i===Cf)return a===Te?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(i===If)return a===Te?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(i===Pf)return a===Te?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(i===Lf)return a===Te?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(i===Df)return a===Te?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(i===Nf)return a===Te?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(i===Uf)return a===Te?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(i===Ff)return a===Te?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(i===Of||i===zf||i===kf)if(r=t.get("EXT_texture_compression_bptc"),r!==null){if(i===Of)return a===Te?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(i===zf)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(i===kf)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(i===Bf||i===Hf||i===$l||i===Gf)if(r=t.get("EXT_texture_compression_rgtc"),r!==null){if(i===Bf)return r.COMPRESSED_RED_RGTC1_EXT;if(i===Hf)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(i===$l)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(i===Gf)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return i===Zr?n.UNSIGNED_INT_24_8:n[i]!==void 0?n[i]:null}return{convert:e}}var Mw=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,ww=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,wp=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(t,e){if(this.texture===null){let i=new _l(t.texture);(t.depthNear!==e.depthNear||t.depthFar!==e.depthFar)&&(this.depthNear=t.depthNear,this.depthFar=t.depthFar),this.texture=i}}getMesh(t){if(this.texture!==null&&this.mesh===null){let e=t.cameras[0].viewport,i=new ci({vertexShader:Mw,fragmentShader:ww,uniforms:{depthColor:{value:this.texture},depthWidth:{value:e.z},depthHeight:{value:e.w}}});this.mesh=new ie(new li(20,20),i)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},Sp=class extends os{constructor(t,e){super();let i=this,s=null,r=1,a=null,o="local-floor",l=1,c=null,h=null,f=null,u=null,d=null,p=null,y=typeof XRWebGLBinding<"u",g=new wp,x={},b=e.getContextAttributes(),T=null,v=null,w=[],_=[],m=new xt,M=null,I=null,R=new Dn;R.viewport=new Le;let D=new Dn;D.viewport=new Le;let O=[R,D],L=new ef,B=null,W=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(G){let it=w[G];return it===void 0&&(it=new Ka,w[G]=it),it.getTargetRaySpace()},this.getControllerGrip=function(G){let it=w[G];return it===void 0&&(it=new Ka,w[G]=it),it.getGripSpace()},this.getHand=function(G){let it=w[G];return it===void 0&&(it=new Ka,w[G]=it),it.getHandSpace()};function $(G){let it=_.indexOf(G.inputSource);if(it===-1)return;let yt=w[it];yt!==void 0&&(yt.update(G.inputSource,G.frame,c||a),yt.dispatchEvent({type:G.type,data:G.inputSource}))}function N(){s.removeEventListener("select",$),s.removeEventListener("selectstart",$),s.removeEventListener("selectend",$),s.removeEventListener("squeeze",$),s.removeEventListener("squeezestart",$),s.removeEventListener("squeezeend",$),s.removeEventListener("end",N),s.removeEventListener("inputsourceschange",H);for(let G=0;G<w.length;G++){let it=_[G];it!==null&&(_[G]=null,w[G].disconnect(it))}B=null,W=null,g.reset();for(let G in x)delete x[G];if(t.setRenderTarget(T),d=null,u=null,f=null,s=null,v=null,Zt.stop(),i.isPresenting=!1,t.setPixelRatio(M),t.setSize(m.width,m.height,!1),I!==null){let G=I.camera;G.fov=I.fov,G.zoom=I.zoom,G.updateProjectionMatrix(),I=null}i.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(G){r=G,i.isPresenting===!0&&Bt("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(G){o=G,i.isPresenting===!0&&Bt("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(G){c=G},this.getBaseLayer=function(){return u!==null?u:d},this.getBinding=function(){return f===null&&y&&(f=new XRWebGLBinding(s,e)),f},this.getFrame=function(){return p},this.getSession=function(){return s},this.setSession=async function(G){if(s=G,s!==null){if(T=t.getRenderTarget(),s.addEventListener("select",$),s.addEventListener("selectstart",$),s.addEventListener("selectend",$),s.addEventListener("squeeze",$),s.addEventListener("squeezestart",$),s.addEventListener("squeezeend",$),s.addEventListener("end",N),s.addEventListener("inputsourceschange",H),b.xrCompatible!==!0&&await e.makeXRCompatible(),M=t.getPixelRatio(),t.getSize(m),y&&"createProjectionLayer"in XRWebGLBinding.prototype){let yt=null,Rt=null,_t=null;b.depth&&(_t=b.stencil?e.DEPTH24_STENCIL8:e.DEPTH_COMPONENT24,yt=b.stencil?fs:as,Rt=b.stencil?Zr:Gi);let ne={colorFormat:e.RGBA8,depthFormat:_t,scaleFactor:r};f=this.getBinding(),u=f.createProjectionLayer(ne),s.updateRenderState({layers:[u]}),t.setPixelRatio(1),t.setSize(u.textureWidth,u.textureHeight,!1),v=new ai(u.textureWidth,u.textureHeight,{format:Wi,type:Jn,depthTexture:new Ds(u.textureWidth,u.textureHeight,Rt,void 0,void 0,void 0,void 0,void 0,void 0,yt),stencilBuffer:b.stencil,colorSpace:t.outputColorSpace,samples:b.antialias?4:0,resolveDepthBuffer:u.ignoreDepthValues===!1,resolveStencilBuffer:u.ignoreDepthValues===!1,storeMultisampledDepthBuffer:u.ignoreDepthValues===!1,storeMultisampledStencilBuffer:u.ignoreDepthValues===!1})}else{let yt={antialias:b.antialias,alpha:!0,depth:b.depth,stencil:b.stencil,framebufferScaleFactor:r};d=new XRWebGLLayer(s,e,yt),s.updateRenderState({baseLayer:d}),t.setPixelRatio(1),t.setSize(d.framebufferWidth,d.framebufferHeight,!1),v=new ai(d.framebufferWidth,d.framebufferHeight,{format:Wi,type:Jn,colorSpace:t.outputColorSpace,stencilBuffer:b.stencil,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}v.isXRRenderTarget=!0,this.setFoveation(l),c=null,a=await s.requestReferenceSpace(o),Zt.setContext(s),Zt.start(),i.isPresenting=!0,i.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(s!==null)return s.environmentBlendMode},this.getDepthTexture=function(){return g.getDepthTexture()};function H(G){for(let it=0;it<G.removed.length;it++){let yt=G.removed[it],Rt=_.indexOf(yt);Rt>=0&&(_[Rt]=null,w[Rt].disconnect(yt))}for(let it=0;it<G.added.length;it++){let yt=G.added[it],Rt=_.indexOf(yt);if(Rt===-1){for(let ne=0;ne<w.length;ne++)if(ne>=_.length){_.push(yt),Rt=ne;break}else if(_[ne]===null){_[ne]=yt,Rt=ne;break}if(Rt===-1)break}let _t=w[Rt];_t&&_t.connect(yt)}}function X(G,it){it===null?G.matrixWorld.copy(G.matrix):G.matrixWorld.multiplyMatrices(it.matrixWorld,G.matrix),G.matrixWorldInverse.copy(G.matrixWorld).invert()}this.updateCamera=function(G){if(s===null)return;let it=G.near,yt=G.far;g.texture!==null&&(g.depthNear>0&&(it=g.depthNear),g.depthFar>0&&(yt=g.depthFar)),L.near=D.near=R.near=it,L.far=D.far=R.far=yt,(B!==L.near||W!==L.far)&&(s.updateRenderState({depthNear:L.near,depthFar:L.far}),B=L.near,W=L.far),L.layers.mask=G.layers.mask|6,R.layers.mask=L.layers.mask&-5,D.layers.mask=L.layers.mask&-3;let Rt=G.parent,_t=L.cameras;X(L,Rt);for(let ne=0;ne<_t.length;ne++)X(_t[ne],Rt);L.projectionMatrix.copy(R.projectionMatrix),L.projectionMatrixInverse.copy(R.projectionMatrixInverse),I===null&&G.isPerspectiveCamera&&(I={camera:G,fov:G.fov,zoom:G.zoom}),K(G,L,Rt)};function K(G,it,yt){yt===null?G.matrix.copy(it.matrixWorld):(G.matrix.copy(yt.matrixWorld),G.matrix.invert(),G.matrix.multiply(it.matrixWorld)),G.matrix.decompose(G.position,G.quaternion,G.scale),G.updateMatrixWorld(!0),G.projectionMatrix.copy(it.projectionMatrix),G.projectionMatrixInverse.copy(it.projectionMatrixInverse),G.isPerspectiveCamera&&(G.fov=Th*2*Math.atan(1/G.projectionMatrix.elements[5]),G.zoom=1)}this.getCamera=function(){return L},this.getFoveation=function(){if(!(u===null&&d===null))return l},this.setFoveation=function(G){l=G,u!==null&&(u.fixedFoveation=G),d!==null&&d.fixedFoveation!==void 0&&(d.fixedFoveation=G)},this.hasDepthSensing=function(){return g.texture!==null},this.getDepthSensingMesh=function(){return g.getMesh(L)},this.getCameraTexture=function(G){return x[G]};let ot=null;function Et(G,it){if(h=it.getViewerPose(c||a),p=it,h!==null){let yt=h.views;d!==null&&(t.setRenderTargetFramebuffer(v,d.framebuffer),t.setRenderTarget(v));let Rt=!1;yt.length!==L.cameras.length&&(L.cameras.length=0,Rt=!0);for(let Vt=0;Vt<yt.length;Vt++){let Re=yt[Vt],Be=null;if(d!==null)Be=d.getViewport(Re);else{let _n=f.getViewSubImage(u,Re);Be=_n.viewport,Vt===0&&(t.setRenderTargetTextures(v,_n.colorTexture,_n.depthStencilTexture),t.setRenderTarget(v))}let de=O[Vt];de===void 0&&(de=new Dn,de.layers.enable(Vt),de.viewport=new Le,O[Vt]=de),de.matrix.fromArray(Re.transform.matrix),de.matrix.decompose(de.position,de.quaternion,de.scale),de.projectionMatrix.fromArray(Re.projectionMatrix),de.projectionMatrixInverse.copy(de.projectionMatrix).invert(),de.viewport.set(Be.x,Be.y,Be.width,Be.height),Vt===0&&(L.matrix.copy(de.matrix),L.matrix.decompose(L.position,L.quaternion,L.scale)),Rt===!0&&L.cameras.push(de)}let _t=s.enabledFeatures;if(_t&&_t.includes("depth-sensing")&&s.depthUsage=="gpu-optimized"&&y){f=i.getBinding();let Vt=f.getDepthInformation(yt[0]);Vt&&Vt.isValid&&Vt.texture&&g.init(Vt,s.renderState)}if(_t&&_t.includes("camera-access")&&y){t.state.unbindTexture(),f=i.getBinding();for(let Vt=0;Vt<yt.length;Vt++){let Re=yt[Vt].camera;if(Re){let Be=x[Re];Be||(Be=new _l,x[Re]=Be);let de=f.getCameraImage(Re);Be.sourceTexture=de}}}}for(let yt=0;yt<w.length;yt++){let Rt=_[yt],_t=w[yt];Rt!==null&&_t!==void 0&&_t.update(Rt,it,c||a)}ot&&ot(G,it),it.detectedPlanes&&i.dispatchEvent({type:"planesdetected",data:it}),p=null}let Zt=new c1;Zt.setAnimationLoop(Et),this.setAnimationLoop=function(G){ot=G},this.dispose=function(){}}},Sw=new fe,v1=new Jt;v1.set(-1,0,0,0,1,0,0,0,1);function Tw(n,t){function e(g,x){g.matrixAutoUpdate===!0&&g.updateMatrix(),x.value.copy(g.matrix)}function i(g,x){x.color.getRGB(g.fogColor.value,hp(n)),x.isFog?(g.fogNear.value=x.near,g.fogFar.value=x.far):x.isFogExp2&&(g.fogDensity.value=x.density)}function s(g,x,b,T,v){x.isNodeMaterial?x.uniformsNeedUpdate=!1:x.isMeshBasicMaterial?r(g,x):x.isMeshLambertMaterial?(r(g,x),x.envMap&&(g.envMapIntensity.value=x.envMapIntensity)):x.isMeshToonMaterial?(r(g,x),f(g,x)):x.isMeshPhongMaterial?(r(g,x),h(g,x),x.envMap&&(g.envMapIntensity.value=x.envMapIntensity)):x.isMeshStandardMaterial?(r(g,x),u(g,x),x.isMeshPhysicalMaterial&&d(g,x,v)):x.isMeshMatcapMaterial?(r(g,x),p(g,x)):x.isMeshDepthMaterial?r(g,x):x.isMeshDistanceMaterial?(r(g,x),y(g,x)):x.isMeshNormalMaterial?r(g,x):x.isLineBasicMaterial?(a(g,x),x.isLineDashedMaterial&&o(g,x)):x.isPointsMaterial?l(g,x,b,T):x.isSpriteMaterial?c(g,x):x.isShadowMaterial?(g.color.value.copy(x.color),g.opacity.value=x.opacity):x.isShaderMaterial&&(x.uniformsNeedUpdate=!1)}function r(g,x){g.opacity.value=x.opacity,x.color&&g.diffuse.value.copy(x.color),x.emissive&&g.emissive.value.copy(x.emissive).multiplyScalar(x.emissiveIntensity),x.map&&(g.map.value=x.map,e(x.map,g.mapTransform)),x.alphaMap&&(g.alphaMap.value=x.alphaMap,e(x.alphaMap,g.alphaMapTransform)),x.bumpMap&&(g.bumpMap.value=x.bumpMap,e(x.bumpMap,g.bumpMapTransform),g.bumpScale.value=x.bumpScale,x.side===gn&&(g.bumpScale.value*=-1)),x.normalMap&&(g.normalMap.value=x.normalMap,e(x.normalMap,g.normalMapTransform),g.normalScale.value.copy(x.normalScale),x.side===gn&&g.normalScale.value.negate()),x.displacementMap&&(g.displacementMap.value=x.displacementMap,e(x.displacementMap,g.displacementMapTransform),g.displacementScale.value=x.displacementScale,g.displacementBias.value=x.displacementBias),x.emissiveMap&&(g.emissiveMap.value=x.emissiveMap,e(x.emissiveMap,g.emissiveMapTransform)),x.specularMap&&(g.specularMap.value=x.specularMap,e(x.specularMap,g.specularMapTransform)),x.alphaTest>0&&(g.alphaTest.value=x.alphaTest);let b=t.get(x),T=b.envMap,v=b.envMapRotation;T&&(g.envMap.value=T,g.envMapRotation.value.setFromMatrix4(Sw.makeRotationFromEuler(v)).transpose(),T.isCubeTexture&&T.isRenderTargetTexture===!1&&g.envMapRotation.value.premultiply(v1),g.reflectivity.value=x.reflectivity,g.ior.value=x.ior,g.refractionRatio.value=x.refractionRatio),x.lightMap&&(g.lightMap.value=x.lightMap,g.lightMapIntensity.value=x.lightMapIntensity,e(x.lightMap,g.lightMapTransform)),x.aoMap&&(g.aoMap.value=x.aoMap,g.aoMapIntensity.value=x.aoMapIntensity,e(x.aoMap,g.aoMapTransform))}function a(g,x){g.diffuse.value.copy(x.color),g.opacity.value=x.opacity,x.map&&(g.map.value=x.map,e(x.map,g.mapTransform))}function o(g,x){g.dashSize.value=x.dashSize,g.totalSize.value=x.dashSize+x.gapSize,g.scale.value=x.scale}function l(g,x,b,T){g.diffuse.value.copy(x.color),g.opacity.value=x.opacity,g.size.value=x.size*b,g.scale.value=T*.5,x.map&&(g.map.value=x.map,e(x.map,g.uvTransform)),x.alphaMap&&(g.alphaMap.value=x.alphaMap,e(x.alphaMap,g.alphaMapTransform)),x.alphaTest>0&&(g.alphaTest.value=x.alphaTest)}function c(g,x){g.diffuse.value.copy(x.color),g.opacity.value=x.opacity,g.rotation.value=x.rotation,x.map&&(g.map.value=x.map,e(x.map,g.mapTransform)),x.alphaMap&&(g.alphaMap.value=x.alphaMap,e(x.alphaMap,g.alphaMapTransform)),x.alphaTest>0&&(g.alphaTest.value=x.alphaTest)}function h(g,x){g.specular.value.copy(x.specular),g.shininess.value=Math.max(x.shininess,1e-4)}function f(g,x){x.gradientMap&&(g.gradientMap.value=x.gradientMap)}function u(g,x){g.metalness.value=x.metalness,x.metalnessMap&&(g.metalnessMap.value=x.metalnessMap,e(x.metalnessMap,g.metalnessMapTransform)),g.roughness.value=x.roughness,x.roughnessMap&&(g.roughnessMap.value=x.roughnessMap,e(x.roughnessMap,g.roughnessMapTransform)),x.envMap&&(g.envMapIntensity.value=x.envMapIntensity)}function d(g,x,b){g.ior.value=x.ior,x.diffuseRoughness>0&&(g.diffuseRoughness.value=x.diffuseRoughness,x.diffuseRoughnessMap&&(g.diffuseRoughnessMap.value=x.diffuseRoughnessMap,e(x.diffuseRoughnessMap,g.diffuseRoughnessMapTransform))),x.sheen>0&&(g.sheenColor.value.copy(x.sheenColor).multiplyScalar(x.sheen),g.sheenRoughness.value=x.sheenRoughness,x.sheenColorMap&&(g.sheenColorMap.value=x.sheenColorMap,e(x.sheenColorMap,g.sheenColorMapTransform)),x.sheenRoughnessMap&&(g.sheenRoughnessMap.value=x.sheenRoughnessMap,e(x.sheenRoughnessMap,g.sheenRoughnessMapTransform))),x.clearcoat>0&&(g.clearcoat.value=x.clearcoat,g.clearcoatRoughness.value=x.clearcoatRoughness,x.clearcoatMap&&(g.clearcoatMap.value=x.clearcoatMap,e(x.clearcoatMap,g.clearcoatMapTransform)),x.clearcoatRoughnessMap&&(g.clearcoatRoughnessMap.value=x.clearcoatRoughnessMap,e(x.clearcoatRoughnessMap,g.clearcoatRoughnessMapTransform)),x.clearcoatNormalMap&&(g.clearcoatNormalMap.value=x.clearcoatNormalMap,e(x.clearcoatNormalMap,g.clearcoatNormalMapTransform),g.clearcoatNormalScale.value.copy(x.clearcoatNormalScale),x.side===gn&&g.clearcoatNormalScale.value.negate())),x.dispersion>0&&(g.dispersion.value=x.dispersion),x.retroreflectivity>0&&(g.retroreflectivity.value=x.retroreflectivity),x.iridescence>0&&(g.iridescence.value=x.iridescence,g.iridescenceIOR.value=x.iridescenceIOR,g.iridescenceThicknessMinimum.value=x.iridescenceThicknessMinimum,g.iridescenceThicknessMaximum.value=x.iridescenceThicknessMaximum,x.iridescenceMap&&(g.iridescenceMap.value=x.iridescenceMap,e(x.iridescenceMap,g.iridescenceMapTransform)),x.iridescenceThicknessMap&&(g.iridescenceThicknessMap.value=x.iridescenceThicknessMap,e(x.iridescenceThicknessMap,g.iridescenceThicknessMapTransform))),x.transmission>0&&(g.transmission.value=x.transmission,g.transmissionSamplerMap.value=b.texture,g.transmissionSamplerSize.value.set(b.width,b.height),x.transmissionMap&&(g.transmissionMap.value=x.transmissionMap,e(x.transmissionMap,g.transmissionMapTransform)),g.thickness.value=x.thickness,x.thicknessMap&&(g.thicknessMap.value=x.thicknessMap,e(x.thicknessMap,g.thicknessMapTransform)),g.attenuationDistance.value=x.attenuationDistance,g.attenuationColor.value.copy(x.attenuationColor)),x.anisotropy>0&&(g.anisotropyVector.value.set(x.anisotropy*Math.cos(x.anisotropyRotation),x.anisotropy*Math.sin(x.anisotropyRotation)),x.anisotropyMap&&(g.anisotropyMap.value=x.anisotropyMap,e(x.anisotropyMap,g.anisotropyMapTransform))),g.specularIntensity.value=x.specularIntensity,g.specularColor.value.copy(x.specularColor),x.specularColorMap&&(g.specularColorMap.value=x.specularColorMap,e(x.specularColorMap,g.specularColorMapTransform)),x.specularIntensityMap&&(g.specularIntensityMap.value=x.specularIntensityMap,e(x.specularIntensityMap,g.specularIntensityMapTransform))}function p(g,x){x.matcap&&(g.matcap.value=x.matcap)}function y(g,x){let b=t.get(x).light;g.referencePosition.value.setFromMatrixPosition(b.matrixWorld),g.nearDistance.value=b.shadow.camera.near,g.farDistance.value=b.shadow.camera.far}return{refreshFogUniforms:i,refreshMaterialUniforms:s}}function Ew(n,t,e,i){let s={},r={};function a(b,T){let v=T.program;i.uniformBlockBinding(b,v,s[b.id])}function o(b,T){let v=s[b.id];v===void 0&&(p(b),v=l(b),s[b.id]=v,b.addEventListener("dispose",g));let w=T.program;i.updateUBOMapping(b,w);let _=t.render.frame;r[b.id]!==_&&(c(b),r[b.id]=_)}function l(b){let T=n.createBuffer(),v=b.__size,w=b.usage;return n.bindBuffer(n.UNIFORM_BUFFER,T),n.bufferData(n.UNIFORM_BUFFER,v,w),n.bindBuffer(n.UNIFORM_BUFFER,null),T}function c(b){let T=s[b.id],v=b.uniforms,w=b.__cache;n.bindBuffer(n.UNIFORM_BUFFER,T);for(let _=0,m=v.length;_<m;_++){let M=v[_];if(Array.isArray(M))for(let I=0,R=M.length;I<R;I++)h(M[I],_,I,w);else h(M,_,0,w)}n.bindBuffer(n.UNIFORM_BUFFER,null)}function h(b,T,v,w){if(u(b,T,v,w)===!0){let _=b.__offset,m=b.value;if(Array.isArray(m)){let M=0;for(let I=0;I<m.length;I++){let R=m[I],D=y(R,!0);f(R,b.__data,M),M+=D.storage/Float32Array.BYTES_PER_ELEMENT}}else f(m,b.__data,0);n.bufferSubData(n.UNIFORM_BUFFER,_,b.__data)}}function f(b,T,v){typeof b=="number"||typeof b=="boolean"?T[v]=b:b.isMatrix3?(T[v]=b.elements[0],T[v+1]=b.elements[1],T[v+2]=b.elements[2],T[v+3]=0,T[v+4]=b.elements[3],T[v+5]=b.elements[4],T[v+6]=b.elements[5],T[v+7]=0,T[v+8]=b.elements[6],T[v+9]=b.elements[7],T[v+10]=b.elements[8],T[v+11]=0):ArrayBuffer.isView(b)?T.set(b.subarray(0,T.length-v),v):b.toArray(T,v)}function u(b,T,v,w){let _=b.value,m=T+"_"+v;if(Array.isArray(_)){w[m]===void 0&&(w[m]=[]);let M=w[m],I=!1;for(let R=0;R<_.length;R++)d(_[R],M,R)===!0&&(I=!0);return I}return d(_,w,m)}function d(b,T,v){if(T[v]===void 0)return typeof b=="number"||typeof b=="boolean"?T[v]=b:ArrayBuffer.isView(b)?T[v]=b.slice():T[v]=b.clone(),!0;{let w=T[v];if(typeof b=="number"||typeof b=="boolean"){if(w!==b)return T[v]=b,!0}else{if(ArrayBuffer.isView(b))return!0;if(w.equals(b)===!1)return w.copy(b),!0}}return!1}function p(b){let T=b.uniforms,v=0,w=16;for(let m=0,M=T.length;m<M;m++){let I=Array.isArray(T[m])?T[m]:[T[m]];for(let R=0,D=I.length;R<D;R++){let O=I[R],L=Array.isArray(O.value)?O.value:[O.value],B=Array.isArray(T[m])||Array.isArray(O.value),W=v;for(let N=0,H=L.length;N<H;N++){let X=L[N],K=y(X,B),ot=v%w,Et=ot%K.boundary,Zt=ot+Et;v+=Et,Zt!==0&&w-Zt<K.storage&&(v+=w-Zt),N===0&&(W=v),v+=K.storage}let $=O.type==="int"?Int32Array:O.type==="uint"?Uint32Array:Float32Array;O.__data=new $((v-W)/Float32Array.BYTES_PER_ELEMENT),O.__offset=W}}let _=v%w;return _>0&&(v+=w-_),b.__size=v,b.__cache={},this}function y(b,T){let v={boundary:0,storage:0};return typeof b=="number"||typeof b=="boolean"?(v.boundary=4,v.storage=4):b.isVector2?(v.boundary=8,v.storage=8):b.isVector3||b.isColor?(v.boundary=16,v.storage=12):b.isVector4?(v.boundary=16,v.storage=16):b.isMatrix3?(v.boundary=16,v.storage=48):b.isMatrix4?(v.boundary=16,v.storage=64):b.isTexture?Bt("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(b)?(v.boundary=16,v.storage=b.byteLength):Bt("WebGLRenderer: Unsupported uniform value type.",b),T===!0&&(v.boundary=16,v.storage=Math.ceil(v.storage/16)*16),v}function g(b){let T=b.target;T.removeEventListener("dispose",g),n.deleteBuffer(s[T.id]),delete s[T.id],delete r[T.id]}function x(){for(let b in s)n.deleteBuffer(s[b]);s={},r={}}return{bind:a,update:o,dispose:x}}var Aw=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),us=null;function Rw(){return us===null&&(us=new gl(Aw,16,16,ur,Vi),us.name="DFG_LUT",us.minFilter=kn,us.magFilter=kn,us.wrapS=ss,us.wrapT=ss,us.generateMipmaps=!1,us.needsUpdate=!0),us}var Jl=class{constructor(t={}){let{canvas:e=Ig(),context:i=null,depth:s=!0,stencil:r=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:f=!1,reversedDepthBuffer:u=!1,outputBufferType:d=Jn}=t;this.isWebGLRenderer=!0;let p;if(i!==null){if(typeof WebGLRenderingContext<"u"&&i instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");p=i.getContextAttributes().alpha}else p=a;let y=d,g=new Set([uf,ff,hf]),x=new Set([Jn,Gi,fo,Zr,of,lf]),b=new Uint32Array(4),T=new Int32Array(4),v={textures:[],min:[],max:[],resolution:[],intensity:[]},w=null,_=null,m=[],M=[],I=null;this.domElement=e,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=hs,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let R=this,D=!1,O=null,L=null,B=null,W=null;this._outputColorSpace=Mn;let $=0,N=0,H=null,X=-1,K=null,ot=new Le,Et=new Le,Zt=null,G=new Ft(0),it=0,yt=e.width,Rt=e.height,_t=1,ne=null,tn=null,Vt=new Le(0,0,yt,Rt),Re=new Le(0,0,yt,Rt),Be=!1,de=new ar,_n=new Ch,Je=!1,yi=!1,He=new fe,Ni=new z,bn=new Le,ti={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},vi=!1;function _i(){return H===null?_t:1}let V=i;function bi(A,k){return e.getContext(A,k)}let Ge,Ve,dt,an,Wt,Kt,P,E,q,st,et,ft,pt,Q,tt,ut,Ct,U,j,rt,ht,vt,bt;try{let A={alpha:!0,depth:s,stencil:r,antialias:o,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:f};if("setAttribute"in e&&e.setAttribute("data-engine",`three.js r${"188"}`),e.addEventListener("webglcontextlost",re,!1),e.addEventListener("webglcontextrestored",Dt,!1),e.addEventListener("webglcontextcreationerror",Mt,!1),V===null){let k="webgl2";if(V=bi(k,A),V===null)throw bi(k)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}$t()}catch(A){throw e.removeEventListener("webglcontextlost",re,!1),e.removeEventListener("webglcontextrestored",Dt,!1),e.removeEventListener("webglcontextcreationerror",Mt,!1),Ht("WebGLRenderer: "+A.message),A}function $t(){Ge=new kM(V),Ge.init(),ht=new bw(V,Ge),Ve=new RM(V,Ge,t,ht),dt=new vw(V,Ge),Ve.reversedDepthBuffer&&u&&dt.buffers.depth.setReversed(!0),L=V.createFramebuffer(),B=V.createFramebuffer(),W=V.createFramebuffer(),an=new GM(V),Wt=new rw,Kt=new _w(V,Ge,dt,Wt,Ve,ht,an),P=new zM(R),E=new Hv(V),vt=new EM(V,E),q=new BM(V,E,an,vt),st=new WM(V,q,E,vt,an),U=new VM(V,Ve,Kt),tt=new CM(Wt),et=new sw(R,P,Ge,Ve,vt,tt),ft=new Tw(R,Wt),pt=new ow,Q=new dw(Ge),Ct=new TM(R,P,dt,st,p,l),ut=new yw(R,st,Ve),bt=new Ew(V,an,Ve,dt),j=new AM(V,Ge,an),rt=new HM(V,Ge,an),an.programs=et.programs,R.capabilities=Ve,R.extensions=Ge,R.properties=Wt,R.renderLists=pt,R.shadowMap=ut,R.state=dt,R.info=an}y!==Jn&&(I=new XM(y,e.width,e.height,o,s,r));let at=new Sp(R,V);this.xr=at,this.getContext=function(){return V},this.getContextAttributes=function(){return V.getContextAttributes()},this.forceContextLoss=function(){let A=Ge.get("WEBGL_lose_context");A&&A.loseContext()},this.forceContextRestore=function(){let A=Ge.get("WEBGL_lose_context");A&&A.restoreContext()},this.getPixelRatio=function(){return _t},this.setPixelRatio=function(A){A===void 0||A===_t||(_t=A,this.setSize(yt,Rt,!1))},this.getSize=function(A){return A.set(yt,Rt)},this.setSize=function(A,k,J=!0){if(at.isPresenting){Bt("WebGLRenderer: Can't change size while VR device is presenting.");return}yt=A,Rt=k,e.width=Math.floor(A*_t),e.height=Math.floor(k*_t),J===!0&&(e.style.width=A+"px",e.style.height=k+"px"),I!==null&&I.setSize(e.width,e.height),this.setViewport(0,0,A,k)},this.getDrawingBufferSize=function(A){return A.set(yt*_t,Rt*_t).floor()},this.setDrawingBufferSize=function(A,k,J){yt=A,Rt=k,_t=J,e.width=Math.floor(A*J),e.height=Math.floor(k*J),I!==null&&I.setSize(e.width,e.height),this.setViewport(0,0,A,k)},this.setEffects=function(A){if(y===Jn){Ht("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(A){for(let k=0;k<A.length;k++)if(A[k].isOutputPass===!0){Bt("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}I.setEffects(A||[])},this.getCurrentViewport=function(A){return A.copy(ot)},this.getViewport=function(A){return A.copy(Vt)},this.setViewport=function(A,k,J,Y){A.isVector4?Vt.set(A.x,A.y,A.z,A.w):Vt.set(A,k,J,Y),dt.viewport(ot.copy(Vt).multiplyScalar(_i()).round())},this.getScissor=function(A){return A.copy(Re)},this.setScissor=function(A,k,J,Y){A.isVector4?Re.set(A.x,A.y,A.z,A.w):Re.set(A,k,J,Y),dt.scissor(Et.copy(Re).multiplyScalar(_i()).round())},this.getScissorTest=function(){return Be},this.setScissorTest=function(A){dt.setScissorTest(Be=A)},this.setOpaqueSort=function(A){ne=A},this.setTransparentSort=function(A){tn=A},this.getClearColor=function(A){return A.copy(Ct.getClearColor())},this.setClearColor=function(){Ct.setClearColor(...arguments)},this.getClearAlpha=function(){return Ct.getClearAlpha()},this.setClearAlpha=function(){Ct.setClearAlpha(...arguments)},this.clear=function(A=!0,k=!0,J=!0){let Y=0;if(A){let Z=!1;if(H!==null){let mt=H.texture.format;Z=g.has(mt)}if(Z){let mt=H.texture.type,It=x.has(mt),gt=Ct.getClearColor(),St=Ct.getClearAlpha(),zt=gt.r,qt=gt.g,pe=gt.b;It?(b[0]=zt,b[1]=qt,b[2]=pe,b[3]=St,V.clearBufferuiv(V.COLOR,0,b)):(T[0]=zt,T[1]=qt,T[2]=pe,T[3]=St,V.clearBufferiv(V.COLOR,0,T))}else Y|=V.COLOR_BUFFER_BIT}k&&(Y|=V.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),J&&(Y|=V.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),Y!==0&&V.clear(Y)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(A){A.setRenderer(this),O=A},this.dispose=function(){e.removeEventListener("webglcontextlost",re,!1),e.removeEventListener("webglcontextrestored",Dt,!1),e.removeEventListener("webglcontextcreationerror",Mt,!1),I!==null&&I.dispose(),Ct.dispose(),pt.dispose(),Q.dispose(),Kt.dispose(),Wt.dispose(),P.dispose(),st.dispose(),q.dispose(),vt.dispose(),bt.dispose(),et.dispose(),at.dispose(),at.removeEventListener("sessionstart",Vm),at.removeEventListener("sessionend",Wm),Cr.stop()};function re(A){A.preventDefault(),op("WebGLRenderer: Context Lost."),D=!0}function Dt(){op("WebGLRenderer: Context Restored."),D=!1;let A=an.autoReset,k=ut.enabled,J=ut.autoUpdate,Y=ut.needsUpdate,Z=ut.type;$t(),an.autoReset=A,ut.enabled=k,ut.autoUpdate=J,ut.needsUpdate=Y,ut.type=Z}function Mt(A){Ht("WebGLRenderer: A WebGL context could not be created. Reason: ",A.statusMessage)}function ae(A){let k=A.target;k.removeEventListener("dispose",ae),en(k)}function en(A){Ui(A),Wt.remove(A)}function Ui(A){let k=Wt.get(A).programs;k!==void 0&&(k.forEach(function(J){et.releaseProgram(J)}),(A.isShaderMaterial||A.isNodeMaterial)&&et.releaseShaderCache(A))}this.renderBufferDirect=function(A,k,J,Y,Z,mt){k===null&&(k=ti);let It=Z.isMesh&&Z.matrixWorld.determinantAffine()<0,gt=hy(A,k,J,Y,Z);dt.setMaterial(Y,It);let St=J.index,zt=1;if(Y.wireframe===!0){if(St=q.getWireframeAttribute(J),St===void 0)return;zt=2}let qt=J.drawRange,pe=J.attributes.position,Lt=qt.start*zt,he=(qt.start+qt.count)*zt;mt!==null&&(Lt=Math.max(Lt,mt.start*zt),he=Math.min(he,(mt.start+mt.count)*zt)),St!==null?(Lt=Math.max(Lt,0),he=Math.min(he,St.count)):pe!=null&&(Lt=Math.max(Lt,0),he=Math.min(he,pe.count));let Ke=he-Lt;if(Ke<0||Ke===1/0)return;vt.setup(Z,Y,gt,J,St);let De,Pe=j;if(St!==null&&(De=E.get(St),Pe=rt,Pe.setIndex(De)),Z.isMesh)Y.wireframe===!0?(dt.setLineWidth(Y.wireframeLinewidth*_i()),Pe.setMode(V.LINES)):Pe.setMode(V.TRIANGLES);else if(Z.isLine){let Rn=Y.linewidth;Rn===void 0&&(Rn=1),dt.setLineWidth(Rn*_i()),Z.isLineSegments?Pe.setMode(V.LINES):Z.isLineLoop?Pe.setMode(V.LINE_LOOP):Pe.setMode(V.LINE_STRIP)}else Z.isPoints?Pe.setMode(V.POINTS):Z.isSprite&&Pe.setMode(V.TRIANGLES);if(Z.isBatchedMesh)if(Ge.get("WEBGL_multi_draw"))Pe.renderMultiDraw(Z._multiDrawStarts,Z._multiDrawCounts,Z._multiDrawCount);else{let Rn=Z._multiDrawStarts,Pt=Z._multiDrawCounts,zn=Z._multiDrawCount,Me=St?E.get(St).bytesPerElement:1,Ir=Wt.get(Y).currentProgram.getUniforms();for(let Cn=0;Cn<zn;Cn++)Ir.setValue(V,"_gl_DrawID",Cn),Pe.render(Rn[Cn]/Me,Pt[Cn])}else if(Z.isInstancedMesh)Pe.renderInstances(Lt,Ke,Z.count);else if(J.isInstancedBufferGeometry){let Rn=J._maxInstanceCount!==void 0?J._maxInstanceCount:1/0,Pt=Math.min(J.instanceCount,Rn);Pe.renderInstances(Lt,Ke,Pt)}else Pe.render(Lt,Ke)};function Gm(A,k,J,Y){O!==null&&A.isNodeMaterial&&O.setObject(Y,A),Je===!0&&tt.setState(A,J,!1),A.transparent===!0&&A.side===Zn&&A.forceSinglePass===!1?(A.side=gn,A.needsUpdate=!0,qo(A,k,Y),A.side=hr,A.needsUpdate=!0,qo(A,k,Y),A.side=Zn):qo(A,k,Y)}this.compile=function(A,k,J=null){J===null&&(J=A),O!==null&&O.renderStart(A,k,J),_=Q.get(J),_.init(k),M.push(_),J.traverseVisible(function(Z){Z.isLight&&Z.layers.test(k.layers)&&(_.pushLight(Z),Z.castShadow&&_.pushShadow(Z))}),A!==J&&A.traverseVisible(function(Z){Z.isLight&&Z.layers.test(k.layers)&&(_.pushLight(Z),Z.castShadow&&_.pushShadow(Z))}),_.setupLights(),O!==null&&O.updateLights(_.state.lightsArray),yi=this.localClippingEnabled,Je=tt.init(this.clippingPlanes,yi),Je===!0&&tt.setGlobalState(this.clippingPlanes,k),O!==null&&ut.render(_.state.shadowsArray,J,k);let Y=new Set;return A.traverse(function(Z){if(!(Z.isMesh||Z.isPoints||Z.isLine||Z.isSprite))return;let mt=Z.material;if(mt)if(Array.isArray(mt))for(let It=0;It<mt.length;It++){let gt=mt[It];Gm(gt,J,k,Z),Y.add(gt)}else Gm(mt,J,k,Z),Y.add(mt)}),_=M.pop(),O!==null&&O.renderEnd(),Y},this.compileAsync=function(A,k,J=null){let Y=this.compile(A,k,J);return new Promise(Z=>{function mt(){if(Y.forEach(function(It){let St=Wt.get(It).currentProgram;(St===void 0||St.isReady())&&Y.delete(It)}),Y.size===0){Z(A);return}setTimeout(mt,10)}Ge.get("KHR_parallel_shader_compile")!==null?mt():setTimeout(mt,10)})};let Yu=null;function ly(A){Yu&&Yu(A)}function Vm(){Cr.stop()}function Wm(){Cr.start()}let Cr=new c1;Cr.setAnimationLoop(ly),typeof self<"u"&&Cr.setContext(self),this.setAnimationLoop=function(A){Yu=A,at.setAnimationLoop(A),A===null?Cr.stop():Cr.start()},at.addEventListener("sessionstart",Vm),at.addEventListener("sessionend",Wm),this.render=function(A,k){if(k!==void 0&&k.isCamera!==!0){Ht("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(D===!0)return;O!==null&&O.renderStart(A,k);let J=at.enabled===!0&&at.isPresenting===!0,Y=I!==null&&(H===null||J)&&I.begin(R,H);if(A.matrixWorldAutoUpdate===!0&&A.updateMatrixWorld(),k.parent===null&&k.matrixWorldAutoUpdate===!0&&k.updateMatrixWorld(),at.enabled===!0&&at.isPresenting===!0&&(I===null||I.isCompositing()===!1)&&(at.cameraAutoUpdate===!0&&at.updateCamera(k),k=at.getCamera()),A.isScene===!0&&A.onBeforeRender(R,A,k,H),_=Q.get(A,M.length),_.init(k),_.state.textureUnits=Kt.getTextureUnits(),M.push(_),He.multiplyMatrices(k.projectionMatrix,k.matrixWorldInverse),k.isArrayCamera?_n.setFromArrayCamera(k):de.setFromProjectionMatrix(He,wi,k.reversedDepth),yi=this.localClippingEnabled,Je=tt.init(this.clippingPlanes,yi),w=pt.get(A,m.length),w.init(),m.push(w),this.info.render.frame++,at.enabled===!0&&at.isPresenting===!0){let It=R.xr.getDepthSensingMesh();It!==null&&Zu(It,k,-1/0,R.sortObjects)}Zu(A,k,0,R.sortObjects),w.finish(),O!==null&&O.updateLights(_.state.lightsArray),R.sortObjects===!0&&w.sort(ne,tn),vi=at.enabled===!1||at.isPresenting===!1||at.hasDepthSensing()===!1,vi&&Ct.addToRenderList(w,A),this.info.autoReset===!0&&this.info.reset(),Je===!0&&tt.beginShadows();let Z=_.state.shadowsArray;if(ut.render(Z,A,k),Je===!0&&tt.endShadows(),(Y&&I.hasRenderPass())===!1){let It=w.opaque,gt=w.transmissive;if(_.setupLights(),k.isArrayCamera){let St=k.cameras;if(gt.length>0)for(let zt=0,qt=St.length;zt<qt;zt++){let pe=St[zt];Xm(It,gt,A,pe)}vi&&Ct.render(A);for(let zt=0,qt=St.length;zt<qt;zt++){let pe=St[zt];$m(w,A,pe,pe.viewport)}}else gt.length>0&&Xm(It,gt,A,k),vi&&Ct.render(A),$m(w,A,k)}H!==null&&N===0&&(Kt.updateMultisampleRenderTarget(H),Kt.updateRenderTargetMipmap(H)),Y&&I.end(R),A.isScene===!0&&A.onAfterRender(R,A,k),vt.resetDefaultState(),X=-1,K=null,M.pop(),M.length>0?(_=M[M.length-1],Kt.setTextureUnits(_.state.textureUnits),Je===!0&&tt.setGlobalState(R.clippingPlanes,_.state.camera)):_=null,m.pop(),m.length>0?w=m[m.length-1]:w=null,O!==null&&O.renderEnd()};function Zu(A,k,J,Y){if(A.visible===!1)return;if(A.layers.test(k.layers)){if(A.isGroup)J=A.renderOrder;else if(A.isLOD)A.autoUpdate===!0&&A.update(k);else if(A.isLight)_.pushLight(A),A.castShadow&&_.pushShadow(A);else if(A.isSprite){let It=k.isArrayCamera?_n:de;if(!A.frustumCulled||A.intersectsFrustum(It)){Y&&bn.setFromMatrixPosition(A.matrixWorld).applyMatrix4(He);let gt=st.update(A),St=A.material;St.visible&&w.push(A,gt,St,J,bn.z,null,k)}}else if(A.isMesh||A.isLine||A.isPoints){let It=k.isArrayCamera?_n:de;if(!A.frustumCulled||A.intersectsFrustum(It)){let gt=st.update(A),St=A.material;if(Y&&(A.boundingSphere!==void 0?(A.boundingSphere===null&&A.computeBoundingSphere(),bn.copy(A.boundingSphere.center)):(gt.boundingSphere===null&&gt.computeBoundingSphere(),bn.copy(gt.boundingSphere.center)),bn.applyMatrix4(A.matrixWorld).applyMatrix4(He)),Array.isArray(St)){let zt=gt.groups;for(let qt=0,pe=zt.length;qt<pe;qt++){let Lt=zt[qt],he=St[Lt.materialIndex];he&&he.visible&&w.push(A,gt,he,J,bn.z,Lt,k)}}else St.visible&&w.push(A,gt,St,J,bn.z,null,k)}}}let mt=A.children;for(let It=0,gt=mt.length;It<gt;It++)Zu(mt[It],k,J,Y)}function $m(A,k,J,Y){let{opaque:Z,transmissive:mt,transparent:It}=A;_.setupLightsView(J),Je===!0&&tt.setGlobalState(R.clippingPlanes,J),Y&&dt.viewport(ot.copy(Y)),Z.length>0&&Ic(Z,k,J),mt.length>0&&Ic(mt,k,J),It.length>0&&Ic(It,k,J),dt.buffers.depth.setTest(!0),dt.buffers.depth.setMask(!0),dt.buffers.color.setMask(!0),dt.setPolygonOffset(!1)}function Xm(A,k,J,Y){if((J.isScene===!0?J.overrideMaterial:null)!==null)return;if(_.state.transmissionRenderTarget[Y.id]===void 0){let Lt=Ge.has("EXT_color_buffer_half_float")||Ge.has("EXT_color_buffer_float");_.state.transmissionRenderTarget[Y.id]=new ai(1,1,{generateMipmaps:!0,type:Lt?Vi:Jn,minFilter:Yr,samples:Math.max(4,Ve.samples),stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:me.workingColorSpace})}let mt=_.state.transmissionRenderTarget[Y.id],It=Y.viewport||ot;mt.setSize(It.z*R.transmissionResolutionScale,It.w*R.transmissionResolutionScale);let gt=R.getRenderTarget(),St=R.getActiveCubeFace(),zt=R.getActiveMipmapLevel();R.setRenderTarget(mt),R.getClearColor(G),it=R.getClearAlpha(),it<1&&R.setClearColor(16777215,.5),R.clear(),vi&&Ct.render(J);let qt=R.toneMapping;R.toneMapping=hs;let pe=Y.viewport;if(Y.viewport!==void 0&&(Y.viewport=void 0),_.setupLightsView(Y),Je===!0&&tt.setGlobalState(R.clippingPlanes,Y),Ic(A,J,Y),Kt.updateMultisampleRenderTarget(mt),Kt.updateRenderTargetMipmap(mt),Ge.has("WEBGL_multisampled_render_to_texture")===!1){let Lt=!1;for(let he=0,Ke=k.length;he<Ke;he++){let De=k[he],{object:Pe,geometry:Rn,material:Pt,group:zn}=De;if(Pt.side===Zn&&Pe.layers.test(Y.layers)){let Me=Pt.side;Pt.side=gn,Pt.needsUpdate=!0,qm(Pe,J,Y,Rn,Pt,zn),Pt.side=Me,Pt.needsUpdate=!0,Lt=!0}}Lt===!0&&(Kt.updateMultisampleRenderTarget(mt),Kt.updateRenderTargetMipmap(mt))}R.setRenderTarget(gt,St,zt),R.setClearColor(G,it),pe!==void 0&&(Y.viewport=pe),R.toneMapping=qt}function Ic(A,k,J){let Y=k.isScene===!0?k.overrideMaterial:null;for(let Z=0,mt=A.length;Z<mt;Z++){let It=A[Z],{object:gt,geometry:St,group:zt}=It,qt=It.material;qt.allowOverride===!0&&Y!==null&&(qt=Y),gt.layers.test(J.layers)&&qm(gt,k,J,St,qt,zt)}}function qm(A,k,J,Y,Z,mt){O!==null&&Z.isNodeMaterial&&O.setObject(A,Z),A.onBeforeRender(R,k,J,Y,Z,mt),A.modelViewMatrix.multiplyMatrices(J.matrixWorldInverse,A.matrixWorld),A.normalMatrix.getNormalMatrix(A.modelViewMatrix),Z.onBeforeRender(R,k,J,Y,A,mt),Z.transparent===!0&&Z.side===Zn&&Z.forceSinglePass===!1?(Z.side=gn,Z.needsUpdate=!0,R.renderBufferDirect(J,k,Y,Z,A,mt),Z.side=hr,Z.needsUpdate=!0,R.renderBufferDirect(J,k,Y,Z,A,mt),Z.side=Zn):R.renderBufferDirect(J,k,Y,Z,A,mt),A.onAfterRender(R,k,J,Y,Z,mt)}function Ym(A){let k=0;for(let J of A)J.texture!==null&&k++;return k}function qo(A,k,J){k.isScene!==!0&&(k=ti);let Y=Wt.get(A),Z=_.state.lights,mt=_.state.shadowsArray,It=Z.state.version,gt=et.getParameters(A,Z.state,mt,k,J,_.state.lightProbeGridArray),St=et.getProgramCacheKey(gt),zt=Y.programs;Y.environment=A.isMeshStandardMaterial||A.isMeshLambertMaterial||A.isMeshPhongMaterial?k.environment:null,Y.fog=k.fog;let qt=A.isMeshStandardMaterial||A.isMeshLambertMaterial&&!A.envMap||A.isMeshPhongMaterial&&!A.envMap;Y.envMap=P.get(A.envMap||Y.environment,qt),Y.envMapRotation=Y.environment!==null&&A.envMap===null?k.environmentRotation:A.envMapRotation,zt===void 0&&(A.addEventListener("dispose",ae),zt=new Map,Y.programs=zt,Y.programVariants=new Map);let pe=zt.get(St);if(pe!==void 0){if(Y.currentProgram===pe&&Y.lightsStateVersion===It)return Jm(A,gt),pe}else gt.uniforms=et.getUniforms(A),O!==null&&A.isNodeMaterial&&O.build(A,J,gt),A.onBeforeCompile(gt,R),pe=et.acquireProgram(gt,St),zt.set(St,pe),Y.uniforms=gt.uniforms;let Lt=Y.uniforms;return(!A.isShaderMaterial&&!A.isRawShaderMaterial||A.clipping===!0)&&(Lt.clippingPlanes=tt.uniform),Jm(A,gt),Y.needsLights=uy(A),Y.lightsStateVersion=It,Y.needsLights&&(Lt.ambientLightColor.value=Z.state.ambient,Lt.sunLights.value=Z.state.sun,Lt.sunLightShadows.value=Z.state.sunShadow,Lt.directionalLights.value=Z.state.directional,Lt.directionalLightShadows.value=Z.state.directionalShadow,Lt.spotLights.value=Z.state.spot,Lt.spotLightShadows.value=Z.state.spotShadow,Lt.rectAreaLights.value=Z.state.rectArea,Lt.ltc_1.value=Z.state.rectAreaLTC1,Lt.ltc_2.value=Z.state.rectAreaLTC2,Lt.pointLights.value=Z.state.point,Lt.pointLightShadows.value=Z.state.pointShadow,Lt.hemisphereLights.value=Z.state.hemi,Lt.sunShadowMatrix.value=Z.state.sunShadowMatrix,Lt.sunShadowCascade.value=Z.state.sunShadowCascade,Lt.directionalShadowMatrix.value=Z.state.directionalShadowMatrix,Lt.spotLightMatrix.value=Z.state.spotLightMatrix,Lt.spotLightMap.value=Z.state.spotLightMap,Lt.pointShadowMatrix.value=Z.state.pointShadowMatrix),Y.numLightProbeGrids=Ym(_.state.lightProbeGridArray),Y.currentProgram=pe,Y.uniformsList=null,pe}function cy(A,k,J,Y,Z){let mt=Wt.get(A),It=mt.currentProgram.id+","+Y+","+Z,gt=mt.programVariants.get(It);return gt===void 0?(gt=qo(A,k,J),mt.programVariants.set(It,gt)):(mt.currentProgram=gt,mt.uniformsList=null,mt.outputColorSpace=Y,mt.toneMapping=Z),gt}function Zm(A){if(A.uniformsList===null){let k=A.currentProgram.getUniforms();A.uniformsList=po.seqWithValue(k.seq,A.uniforms)}return A.uniformsList}function Jm(A,k){let J=Wt.get(A);J.outputColorSpace=k.outputColorSpace,J.batching=k.batching,J.batchingColor=k.batchingColor,J.instancing=k.instancing,J.instancingColor=k.instancingColor,J.instancingMorph=k.instancingMorph,J.skinning=k.skinning,J.morphTargets=k.morphTargets,J.morphNormals=k.morphNormals,J.morphColors=k.morphColors,J.morphTargetsCount=k.morphTargetsCount,J.numClippingPlanes=k.numClippingPlanes,J.numIntersection=k.numClipIntersection,J.vertexAlphas=k.vertexAlphas,J.vertexTangents=k.vertexTangents,J.toneMapping=k.toneMapping}function hy(A,k,J,Y,Z){k.isScene!==!0&&(k=ti),Kt.resetTextureUnits();let mt=k.fog,It=Y.isMeshStandardMaterial||Y.isMeshLambertMaterial||Y.isMeshPhongMaterial?k.environment:null,gt=H===null?R.outputColorSpace:H.isXRRenderTarget===!0?H.texture.colorSpace:me.workingColorSpace,St=Y.isMeshStandardMaterial||Y.isMeshLambertMaterial&&!Y.envMap||Y.isMeshPhongMaterial&&!Y.envMap,zt=P.get(Y.envMap||It,St),qt=Y.vertexColors===!0&&!!J.attributes.color&&J.attributes.color.itemSize===4,pe=!!J.attributes.tangent&&(!!Y.normalMap||Y.anisotropy>0),Lt=!!J.morphAttributes.position,he=!!J.morphAttributes.normal,Ke=!!J.morphAttributes.color,De=hs;Y.toneMapped&&(H===null||H.isXRRenderTarget===!0)&&(De=R.toneMapping);let Pe=J.morphAttributes.position||J.morphAttributes.normal||J.morphAttributes.color,Rn=Pe!==void 0?Pe.length:0,Pt=Wt.get(Y),zn=_.state.lights;if(Je===!0&&(yi===!0||A!==K)){let Fe=A===K&&Y.id===X;tt.setState(Y,A,Fe)}let Me=!1,Ir=!1;Y.version===Pt.__version?Pt.needsLights&&Pt.lightsStateVersion!==zn.state.version||Z.isBatchedMesh&&Pt.batching===!1||!Z.isBatchedMesh&&Pt.batching===!0||Z.isBatchedMesh&&Pt.batchingColor===!0&&Z._colorsTexture===null||Z.isBatchedMesh&&Pt.batchingColor===!1&&Z._colorsTexture!==null||Z.isInstancedMesh&&Pt.instancing===!1||!Z.isInstancedMesh&&Pt.instancing===!0||Z.isSkinnedMesh&&Pt.skinning===!1||!Z.isSkinnedMesh&&Pt.skinning===!0||Z.isInstancedMesh&&Pt.instancingColor===!0&&Z.instanceColor===null||Z.isInstancedMesh&&Pt.instancingColor===!1&&Z.instanceColor!==null||Z.isInstancedMesh&&Pt.instancingMorph===!0&&Z.morphTexture===null||Z.isInstancedMesh&&Pt.instancingMorph===!1&&Z.morphTexture!==null||Pt.envMap!==zt||Y.fog===!0&&Pt.fog!==mt||Pt.numClippingPlanes!==void 0&&(Pt.numClippingPlanes!==tt.numPlanes||Pt.numIntersection!==tt.numIntersection)||Pt.vertexAlphas!==qt||Pt.vertexTangents!==pe||Pt.morphTargets!==Lt||Pt.morphNormals!==he||Pt.morphColors!==Ke||Pt.morphTargetsCount!==Rn||Pt.numLightProbeGrids!==Ym(_.state.lightProbeGridArray)?Me=!0:(Pt.outputColorSpace!==gt||Pt.toneMapping!==De)&&(Ir=!0):(Me=!0,Pt.__version=Y.version);let Cn=Pt.currentProgram;(Me===!0||Ir===!0)&&(Cn=Ir===!0?cy(Y,k,Z,gt,De):qo(Y,k,Z),O&&Y.isNodeMaterial&&O.onUpdateProgram(Y,Cn,Pt));let Pc=!1,tr=!1,Pr=!1,ye=Cn.getUniforms(),mn=Pt.uniforms;if(dt.useProgram(Cn.program)&&(Pc=!0,tr=!0,Pr=!0),Y.id!==X&&(X=Y.id,tr=!0),Pc||K!==A){dt.buffers.depth.getReversed()&&A.reversedDepth!==!0&&(A._reversedDepth=!0,A.updateProjectionMatrix()),ye.setValue(V,"projectionMatrix",A.projectionMatrix),ye.setValue(V,"viewMatrix",A.matrixWorldInverse);let on=ye.map.cameraPosition;on!==void 0&&on.setValue(V,Ni.setFromMatrixPosition(A.matrixWorld)),Ve.logarithmicDepthBuffer&&ye.setValue(V,"logDepthBufFC",2/(Math.log(A.far+1)/Math.LN2)),(Y.isMeshPhongMaterial||Y.isMeshToonMaterial||Y.isMeshLambertMaterial||Y.isMeshBasicMaterial||Y.isMeshStandardMaterial||Y.isShaderMaterial)&&ye.setValue(V,"isOrthographic",A.isOrthographicCamera===!0),K!==A&&(K=A,tr=!0,Pr=!0)}if(Pt.needsLights&&(zn.state.sunShadowMap.length>0&&ye.setValue(V,"sunShadowMap",zn.state.sunShadowMap,Kt),zn.state.directionalShadowMap.length>0&&ye.setValue(V,"directionalShadowMap",zn.state.directionalShadowMap,Kt),zn.state.spotShadowMap.length>0&&ye.setValue(V,"spotShadowMap",zn.state.spotShadowMap,Kt),zn.state.pointShadowMap.length>0&&ye.setValue(V,"pointShadowMap",zn.state.pointShadowMap,Kt)),Z.isSkinnedMesh){ye.setOptional(V,Z,"bindMatrix"),ye.setOptional(V,Z,"bindMatrixInverse");let Fe=Z.skeleton;Fe&&(Fe.boneTexture===null&&Fe.computeBoneTexture(),ye.setValue(V,"boneTexture",Fe.boneTexture,Kt))}Z.isBatchedMesh&&(ye.setOptional(V,Z,"batchingTexture"),ye.setValue(V,"batchingTexture",Z._matricesTexture,Kt),ye.setOptional(V,Z,"batchingIdTexture"),ye.setValue(V,"batchingIdTexture",Z._indirectTexture,Kt),ye.setOptional(V,Z,"batchingColorTexture"),Z._colorsTexture!==null&&ye.setValue(V,"batchingColorTexture",Z._colorsTexture,Kt));let Fi=J.morphAttributes;if((Fi.position!==void 0||Fi.normal!==void 0||Fi.color!==void 0)&&U.update(Z,J,Cn),(tr||Pt.receiveShadow!==Z.receiveShadow)&&(Pt.receiveShadow=Z.receiveShadow,ye.setValue(V,"receiveShadow",Z.receiveShadow)),(Y.isMeshStandardMaterial||Y.isMeshLambertMaterial||Y.isMeshPhongMaterial)&&Y.envMap===null&&k.environment!==null&&(mn.envMapIntensity.value=k.environmentIntensity),mn.dfgLUT!==void 0&&(mn.dfgLUT.value=Rw()),tr){if(ye.setValue(V,"toneMappingExposure",R.toneMappingExposure),Pt.needsLights&&fy(mn,Pr),mt&&Y.fog===!0&&ft.refreshFogUniforms(mn,mt),ft.refreshMaterialUniforms(mn,Y,_t,Rt,_.state.transmissionRenderTarget[A.id]),Pt.needsLights&&Pt.numLightProbeGrids>0){let Fe=v,on=0;for(let es of _.state.lightProbeGridArray)es.texture!==null&&(Fe.textures[on]=es.texture,Fe.min[on]=es.boundingBox.min,Fe.max[on]=es.boundingBox.max,Fe.resolution[on]=es.resolution,Fe.intensity[on]=es.intensity,on++);for(let es in Fe)Fe[es].length=on;mn.probesSH.value=Fe.textures,mn.probesMin.value=Fe.min,mn.probesMax.value=Fe.max,mn.probesResolution.value=Fe.resolution,mn.probesIntensity.value=Fe.intensity}po.upload(V,Zm(Pt),mn,Kt)}if(Y.isShaderMaterial&&Y.uniformsNeedUpdate===!0&&(po.upload(V,Zm(Pt),mn,Kt),Y.uniformsNeedUpdate=!1),Y.isSpriteMaterial&&ye.setValue(V,"center",Z.center),ye.setValue(V,"modelViewMatrix",Z.modelViewMatrix),ye.setValue(V,"normalMatrix",Z.normalMatrix),ye.setValue(V,"modelMatrix",Z.matrixWorld),Y.uniformsGroups!==void 0){let Fe=Y.uniformsGroups;for(let on=0,es=Fe.length;on<es;on++){let jm=Fe[on];bt.update(jm,Cn),bt.bind(jm,Cn)}}return Cn}function fy(A,k){A.ambientLightColor.needsUpdate=k,A.sunLights.needsUpdate=k,A.sunLightShadows.needsUpdate=k,A.directionalLights.needsUpdate=k,A.directionalLightShadows.needsUpdate=k,A.pointLights.needsUpdate=k,A.pointLightShadows.needsUpdate=k,A.spotLights.needsUpdate=k,A.spotLightShadows.needsUpdate=k,A.rectAreaLights.needsUpdate=k,A.hemisphereLights.needsUpdate=k}function uy(A){return A.isMeshLambertMaterial||A.isMeshToonMaterial||A.isMeshPhongMaterial||A.isMeshStandardMaterial||A.isShadowMaterial||A.isShaderMaterial&&A.lights===!0}this.getActiveCubeFace=function(){return $},this.getActiveMipmapLevel=function(){return N},this.getRenderTarget=function(){return H},this.setRenderTargetTextures=function(A,k,J){let Y=Wt.get(A);Y.__autoAllocateDepthBuffer=A.resolveDepthBuffer===!1,Y.__autoAllocateDepthBuffer===!1&&(Y.__useRenderToTexture=!1),Wt.get(A.texture).__webglTexture=k,Wt.get(A.depthTexture).__webglTexture=Y.__autoAllocateDepthBuffer?void 0:J,Y.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(A,k){let J=Wt.get(A);J.__webglFramebuffer=k,J.__useDefaultFramebuffer=k===void 0},this.setRenderTarget=function(A,k=0,J=0){H=A,$=k,N=J;let Y=null,Z=!1,mt=!1;if(A){let gt=Wt.get(A);if(gt.__useDefaultFramebuffer!==void 0){dt.bindFramebuffer(V.FRAMEBUFFER,gt.__webglFramebuffer),ot.copy(A.viewport),Et.copy(A.scissor),Zt=A.scissorTest,dt.viewport(ot),dt.scissor(Et),dt.setScissorTest(Zt),X=-1;return}else if(gt.__webglFramebuffer===void 0)Kt.setupRenderTarget(A);else if(gt.__hasExternalTextures)Kt.rebindTextures(A,Wt.get(A.texture).__webglTexture,Wt.get(A.depthTexture).__webglTexture);else if(A.depthBuffer){let qt=A.depthTexture;if(gt.__boundDepthTexture!==qt){if(qt!==null&&Wt.has(qt)&&(A.width!==qt.image.width||A.height!==qt.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");Kt.setupDepthRenderbuffer(A)}}let St=A.texture;(St.isData3DTexture||St.isDataArrayTexture||St.isCompressedArrayTexture)&&(mt=!0);let zt=Wt.get(A).__webglFramebuffer;A.isWebGLCubeRenderTarget?(Array.isArray(zt[k])?Y=zt[k][J]:Y=zt[k],Z=!0):A.samples>0&&Kt.useMultisampledRTT(A)===!1?Y=Wt.get(A).__webglMultisampledFramebuffer:Array.isArray(zt)?Y=zt[J]:Y=zt,ot.copy(A.viewport),Et.copy(A.scissor),Zt=A.scissorTest}else ot.copy(Vt).multiplyScalar(_t).round(),Et.copy(Re).multiplyScalar(_t).round(),Zt=Be;if(J!==0&&(Y=L),dt.bindFramebuffer(V.FRAMEBUFFER,Y)&&dt.drawBuffers(A,Y),dt.viewport(ot),dt.scissor(Et),dt.setScissorTest(Zt),Z){let gt=Wt.get(A.texture);V.framebufferTexture2D(V.FRAMEBUFFER,V.COLOR_ATTACHMENT0,V.TEXTURE_CUBE_MAP_POSITIVE_X+k,gt.__webglTexture,J)}else if(mt){let gt=k;for(let St=0;St<A.textures.length;St++){let zt=Wt.get(A.textures[St]);V.framebufferTextureLayer(V.FRAMEBUFFER,V.COLOR_ATTACHMENT0+St,zt.__webglTexture,J,gt)}}else if(A!==null&&J!==0){let gt=Wt.get(A.texture);V.framebufferTexture2D(V.FRAMEBUFFER,V.COLOR_ATTACHMENT0,V.TEXTURE_2D,gt.__webglTexture,J)}X=-1};function Km(A){let k=Wt.get(A);return(k.__readFormat!==A.format||k.__readType!==A.type)&&(k.__readFormat=A.format,k.__readType=A.type,k.__formatReadable=Ve.textureFormatReadable(A.format),k.__typeReadable=Ve.textureTypeReadable(A.type)),k}this.readRenderTargetPixels=function(A,k,J,Y,Z,mt,It,gt=0){if(!(A&&A.isWebGLRenderTarget)){Ht("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let St=Wt.get(A).__webglFramebuffer;if(A.isWebGLCubeRenderTarget&&It!==void 0&&(St=St[It]),Array.isArray(St)&&(St=St[0]),St){let zt=dt.getBoundFramebuffer(V.READ_FRAMEBUFFER);dt.bindFramebuffer(V.READ_FRAMEBUFFER,St);try{let qt=A.textures[gt],pe=qt.format,Lt=qt.type;A.textures.length>1&&V.readBuffer(V.COLOR_ATTACHMENT0+gt);let he=Km(qt);if(he.__formatReadable===!1){Ht("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(he.__typeReadable===!1){Ht("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}k>=0&&k<=A.width-Y&&J>=0&&J<=A.height-Z&&V.readPixels(k,J,Y,Z,ht.convert(pe),ht.convert(Lt),mt)}finally{dt.bindFramebuffer(V.READ_FRAMEBUFFER,zt)}}},this.readRenderTargetPixelsAsync=async function(A,k,J,Y,Z,mt,It,gt=0){if(!(A&&A.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let St=Wt.get(A).__webglFramebuffer;if(A.isWebGLCubeRenderTarget&&It!==void 0&&(St=St[It]),Array.isArray(St)&&(St=St[0]),St)if(k>=0&&k<=A.width-Y&&J>=0&&J<=A.height-Z){let zt=dt.getBoundFramebuffer(V.READ_FRAMEBUFFER);dt.bindFramebuffer(V.READ_FRAMEBUFFER,St);let qt=A.textures[gt],pe=qt.format,Lt=qt.type;A.textures.length>1&&V.readBuffer(V.COLOR_ATTACHMENT0+gt);let he=Km(qt);if(he.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(he.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let Ke=V.createBuffer();V.bindBuffer(V.PIXEL_PACK_BUFFER,Ke),V.bufferData(V.PIXEL_PACK_BUFFER,mt.byteLength,V.STREAM_READ),V.readPixels(k,J,Y,Z,ht.convert(pe),ht.convert(Lt),0),V.bindBuffer(V.PIXEL_PACK_BUFFER,null),dt.bindFramebuffer(V.READ_FRAMEBUFFER,zt);let De=V.fenceSync(V.SYNC_GPU_COMMANDS_COMPLETE,0);return V.flush(),await Lg(V,De,4),V.bindBuffer(V.PIXEL_PACK_BUFFER,Ke),V.getBufferSubData(V.PIXEL_PACK_BUFFER,0,mt),V.bindBuffer(V.PIXEL_PACK_BUFFER,null),V.deleteBuffer(Ke),V.deleteSync(De),mt}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(A,k=null,J=0){let Y=Math.pow(2,-J),Z=Math.floor(A.image.width*Y),mt=Math.floor(A.image.height*Y),It=k!==null?k.x:0,gt=k!==null?k.y:0;Kt.setTexture2D(A,0),dt.activeTexture(V.TEXTURE0),V.copyTexSubImage2D(V.TEXTURE_2D,J,0,0,It,gt,Z,mt),dt.unbindTexture()},this.copyTextureToTexture=function(A,k,J=null,Y=null,Z=0,mt=0){let It,gt,St,zt,qt,pe,Lt,he,Ke,De=A.isCompressedTexture?A.mipmaps[mt]:A.image;if(J!==null)It=J.max.x-J.min.x,gt=J.max.y-J.min.y,St=J.isBox3?J.max.z-J.min.z:1,zt=J.min.x,qt=J.min.y,pe=J.isBox3?J.min.z:0;else{let ye=Math.pow(2,-Z);It=Math.floor(A.width*ye),gt=Math.floor(A.height*ye),A.isDataArrayTexture?St=De.depth:A.isData3DTexture?St=Math.floor(De.depth*ye):St=1,zt=0,qt=0,pe=0}Y!==null?(Lt=Y.x,he=Y.y,Ke=Y.z):(Lt=0,he=0,Ke=0);let Pe=ht.convert(k.format),Rn=ht.convert(k.type),Pt;k.isData3DTexture?(Kt.setTexture3D(k,0),Pt=V.TEXTURE_3D):k.isDataArrayTexture||k.isCompressedArrayTexture?(Kt.setTexture2DArray(k,0),Pt=V.TEXTURE_2D_ARRAY):(Kt.setTexture2D(k,0),Pt=V.TEXTURE_2D),dt.activeTexture(V.TEXTURE0),dt.pixelStorei(V.UNPACK_FLIP_Y_WEBGL,k.flipY),dt.pixelStorei(V.UNPACK_PREMULTIPLY_ALPHA_WEBGL,k.premultiplyAlpha),dt.pixelStorei(V.UNPACK_ALIGNMENT,k.unpackAlignment);let zn=dt.getParameter(V.UNPACK_ROW_LENGTH),Me=dt.getParameter(V.UNPACK_IMAGE_HEIGHT),Ir=dt.getParameter(V.UNPACK_SKIP_PIXELS),Cn=dt.getParameter(V.UNPACK_SKIP_ROWS),Pc=dt.getParameter(V.UNPACK_SKIP_IMAGES);dt.pixelStorei(V.UNPACK_ROW_LENGTH,De.width),dt.pixelStorei(V.UNPACK_IMAGE_HEIGHT,De.height),dt.pixelStorei(V.UNPACK_SKIP_PIXELS,zt),dt.pixelStorei(V.UNPACK_SKIP_ROWS,qt),dt.pixelStorei(V.UNPACK_SKIP_IMAGES,pe);let tr=A.isDataArrayTexture||A.isData3DTexture,Pr=k.isDataArrayTexture||k.isData3DTexture;if(A.isDepthTexture){let ye=Wt.get(A),mn=Wt.get(k),Fi=Wt.get(ye.__renderTarget),Fe=Wt.get(mn.__renderTarget);dt.bindFramebuffer(V.READ_FRAMEBUFFER,Fi.__webglFramebuffer),dt.bindFramebuffer(V.DRAW_FRAMEBUFFER,Fe.__webglFramebuffer);for(let on=0;on<St;on++)tr&&(V.framebufferTextureLayer(V.READ_FRAMEBUFFER,V.COLOR_ATTACHMENT0,Wt.get(A).__webglTexture,Z,pe+on),V.framebufferTextureLayer(V.DRAW_FRAMEBUFFER,V.COLOR_ATTACHMENT0,Wt.get(k).__webglTexture,mt,Ke+on)),V.blitFramebuffer(zt,qt,zt+It,qt+gt,Lt,he,Lt+It,he+gt,V.DEPTH_BUFFER_BIT,V.NEAREST);dt.bindFramebuffer(V.READ_FRAMEBUFFER,null),dt.bindFramebuffer(V.DRAW_FRAMEBUFFER,null)}else if(Z!==0||A.isRenderTargetTexture||Wt.has(A)){let ye=Wt.get(A),mn=Wt.get(k);dt.bindFramebuffer(V.READ_FRAMEBUFFER,B),dt.bindFramebuffer(V.DRAW_FRAMEBUFFER,W);for(let Fi=0;Fi<St;Fi++)tr?V.framebufferTextureLayer(V.READ_FRAMEBUFFER,V.COLOR_ATTACHMENT0,ye.__webglTexture,Z,pe+Fi):V.framebufferTexture2D(V.READ_FRAMEBUFFER,V.COLOR_ATTACHMENT0,V.TEXTURE_2D,ye.__webglTexture,Z),Pr?V.framebufferTextureLayer(V.DRAW_FRAMEBUFFER,V.COLOR_ATTACHMENT0,mn.__webglTexture,mt,Ke+Fi):V.framebufferTexture2D(V.DRAW_FRAMEBUFFER,V.COLOR_ATTACHMENT0,V.TEXTURE_2D,mn.__webglTexture,mt),Z!==0?V.blitFramebuffer(zt,qt,zt+It,qt+gt,Lt,he,Lt+It,he+gt,V.COLOR_BUFFER_BIT,V.NEAREST):Pr?V.copyTexSubImage3D(Pt,mt,Lt,he,Ke+Fi,zt,qt,It,gt):V.copyTexSubImage2D(Pt,mt,Lt,he,zt,qt,It,gt);dt.bindFramebuffer(V.READ_FRAMEBUFFER,null),dt.bindFramebuffer(V.DRAW_FRAMEBUFFER,null)}else Pr?A.isDataTexture||A.isData3DTexture?V.texSubImage3D(Pt,mt,Lt,he,Ke,It,gt,St,Pe,Rn,De.data):k.isCompressedArrayTexture?V.compressedTexSubImage3D(Pt,mt,Lt,he,Ke,De.width,De.height,St,Pe,De.data):V.texSubImage3D(Pt,mt,Lt,he,Ke,It,gt,St,Pe,Rn,De):A.isDataTexture?V.texSubImage2D(V.TEXTURE_2D,mt,Lt,he,It,gt,Pe,Rn,De.data):A.isCompressedTexture?V.compressedTexSubImage2D(V.TEXTURE_2D,mt,Lt,he,De.width,De.height,Pe,De.data):V.texSubImage2D(V.TEXTURE_2D,mt,Lt,he,It,gt,Pe,Rn,De);dt.pixelStorei(V.UNPACK_ROW_LENGTH,zn),dt.pixelStorei(V.UNPACK_IMAGE_HEIGHT,Me),dt.pixelStorei(V.UNPACK_SKIP_PIXELS,Ir),dt.pixelStorei(V.UNPACK_SKIP_ROWS,Cn),dt.pixelStorei(V.UNPACK_SKIP_IMAGES,Pc),mt===0&&k.generateMipmaps===!0&&k.mipmapsAutoUpdate===!0&&V.generateMipmap(Pt),dt.unbindTexture()},this.initRenderTarget=function(A){Wt.get(A).__webglFramebuffer===void 0&&Kt.setupRenderTarget(A)},this.initTexture=function(A){A.isCubeTexture?Kt.setTextureCube(A,0):A.isData3DTexture?Kt.setTexture3D(A,0):A.isDataArrayTexture||A.isCompressedArrayTexture?Kt.setTexture2DArray(A,0):Kt.setTexture2D(A,0),dt.unbindTexture()},this.resetState=function(){$=0,N=0,H=null,dt.reset(),vt.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return wi}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(t){this._outputColorSpace=t;let e=this.getContext();e.drawingBufferColorSpace=me._getDrawingBufferColorSpace(t),e.unpackColorSpace=me._getUnpackColorSpace()}};var S={y:0,pitch:1,roll:2,fwd:3,tx:4,ty:5,tz:6,hx:7,hy:8,hz:9,aLx:10,aLz:11,aRx:12,aRz:13,eL:14,eR:15,tL:16,tR:17,kL:18,kR:19,sq:20},Ap=21,C=new Float32Array(Ap),{sin:kt,cos:Kf,max:dr,min:Tp,abs:Kr,PI:Ep}=Math,jl=n=>dr(0,Tp(1,n)),Kl=n=>(n=jl(n),n*n*(3-2*n)),Wn=()=>({p:new Float32Array(Ap),ph:Math.random()*6,hurt:0,born:9,first:1,lean:0});var Ql=1,Rp=2,Cp=3;function b1(n,t){let{t:e,dt:i}=t,s=t.state||"",r=t.speed||0,a=Kl((r-.9)/1.3),o=r>.08;C.fill(0),C[S.sq]=1,n.ph+=r*i*(5.6-a*1.2)/(t.size||1);let l=kt(n.ph),c=Kf(n.ph),h=n.id||=Math.random()*9,f=y=>{let g=kt(h*91.7+y*37.3)*43758.5;return g-Math.floor(g)};if(o){let y=(.52+a*.42)*(.82+f(1)*.36);C[S.tL]=-l*y,C[S.tR]=l*y,C[S.kL]=.12+dr(0,c)*(.75+a*.75),C[S.kR]=.12+dr(0,-c)*(.75+a*.75),C[S.y]=Kr(c)*(.025+a*.05)-.02,C[S.tx]=.05+a*.24,C[S.ty]=l*(.12+a*.16),C[S.tz]=c*.04,C[S.hx]=-C[S.tx]*.7,C[S.hy]=-C[S.ty]*.8,C[S.aLx]=l*y*.95,C[S.aRx]=-l*y*.95,C[S.aLz]=-.12,C[S.aRz]=.12,C[S.eL]=-.3-a*1.05,C[S.eR]=-.3-a*1.05;let g=.7+f(2)*.6;C[S.aLx]*=g,C[S.aRx]*=1.35-g*.35,C[S.tx]+=(f(3)-.5)*.1,C[S.roll]=c*(.015+f(4)*.035)*(1-a),C[S.hy]+=kt(e*(.5+f(5)*.5)+h*3)*.5*(1-a),C[S.hz]=l*.05*f(6)}else{let y=kt(e*2.1+h),g=kt(e*.7+h*2);C[S.tx]=y*.02,C[S.tz]=g*.07,C[S.roll]=-g*.03,C[S.ty]=kt(e*.38+h)*.14,C[S.hx]=-y*.02,C[S.hy]=kt(e*.45+h*3)*.45,C[S.hz]=g*.05,C[S.aLz]=-.16-y*.03,C[S.aRz]=.16+y*.03,C[S.eL]=-.28,C[S.eR]=-.34,C[S.tL]=-.03,C[S.tR]=.03,C[S.kL]=.06,C[S.kR]=.06,C[S.y]=y*.006-.008}let u=o?13:9;if(t.hit>=0&&!s){let y=t.hit,g=y<.14?1:1-Kl((y-.14)/.22),x=Kl((y-.88)/.12),b=Kl((y-.5)/.34)*(1-x),T=dr(g,x),v=y>.45?1:0,w=((t.shots||0)+v)%2===0;if(u=30,C[S.tL]=-.42,C[S.tR]=.34,C[S.kL]=.5,C[S.kR]=.3,C[S.y]=-.045-b*.02,C[S.hy]=0,C[S.tx]=.14+T*.1-b*.1,t.kind===Rp)C[S.aLx]=C[S.aRx]=-1.1-b*1.7+T*.35,C[S.eL]=C[S.eR]=-.5-b*.5+T*.4,C[S.tx]=.05+T*.5-b*.28,C[S.fwd]=T*.14,C[S.kL]=C[S.kR]=.2+T*.35,C[S.y]=b*.05-T*.08;else if(t.kind===Cp)C[S.ty]=.95*b-T*.95,C[S.hy]=-C[S.ty]*.85,C[S.aRx]=-.75-b*.5-T*.75,C[S.aLx]=-.8-T*.6,C[S.aRz]=.15+b*.75-T*.6,C[S.aLz]=.35+b*.35,C[S.eR]=-.55-b*.7+T*.45,C[S.eL]=-1,C[S.tx]=.22+T*.06,C[S.tL]=-.45-T*.2,C[S.kL]=.55;else if(t.kind===Ql)C[S.aRx]=-.5-b*2.5-T*1.05,C[S.eR]=-.8-b*.9+T*.75,C[S.aRz]=.15,C[S.aLx]=-.3-b*1.1+T*.8,C[S.eL]=-.5,C[S.ty]=-b*.6+T*.5,C[S.hy]=-C[S.ty]*.9,C[S.fwd]=T*.06,C[S.tx]=-b*.16+T*.24;else{let _=w?"R":"L",m=w?"L":"R",M=w?1:-1;C[S["a"+m+"x"]]=-.75,C[S["e"+m]]=-1.85,C[S["a"+_+"x"]]=-.75+b*1.15-T*.85,C[S["e"+_]]=-1.85+T*1.8,C[S["a"+_+"z"]]=M*(.1+b*.3),C[S["a"+m+"z"]]=-M*.1,C[S.ty]=M*(T*.62-b*.45),C[S.hy]=-C[S.ty]*.9,C[S.fwd]=T*.17-b*.05}}if(s==="chat")C[S.aRx]=-.72+kt(e*3.1+h)*.32,C[S.aRz]=.28+kt(e*1.9+h)*.16,C[S.eR]=-1.15+kt(e*4.3+h)*.45,C[S.aLx]=-.35+kt(e*2.3+h*2)*.22,C[S.eL]=-.9,C[S.hx]=kt(e*3.7+h)*.09,C[S.hy]=kt(e*1.1+h)*.16,C[S.ty]=kt(e*1.5+h)*.12,u=9;else if(s==="listen")C[S.aLx]=-.72,C[S.aRx]=-.66,C[S.aLz]=.3,C[S.aRz]=-.3,C[S.eL]=-1.75,C[S.eR]=-1.65,C[S.hx]=dr(0,kt(e*1.6+h))*Kr(kt(e*6))*.2,C[S.hz]=kt(e*.8+h)*.12,C[S.hy]=0,u=7;else if(s==="laugh"){let y=Kr(kt(e*8.5+h));C[S.tx]=.1-y*.12,C[S.hx]=-.32+y*.14,C[S.y]=y*.025,C[S.aLx]=-.75,C[S.eL]=-1.8,C[S.aLz]=.2,C[S.aRx]=-.3,C[S.eR]=-.7,u=14}else if(s==="phone")C[S.aRx]=-.85,C[S.aRz]=-.1,C[S.eR]=-1.5+kt(e*9+h)*.05,C[S.hx]=.44,C[S.hy]=-.1,C[S.tx]=.05,u=7;else if(s==="photo")C[S.aRx]=-1.3,C[S.aRz]=-.12,C[S.eR]=-.75,C[S.aLx]=-1.2,C[S.aLz]=.3,C[S.eL]=-.95,C[S.hx]=.06,C[S.tx]=.1+kt(e*1.3+h)*.03,C[S.kL]=.22,C[S.kR]=.22,u=9;else if(s==="look"){let y=kt(e*.95+h*2);C[S.hy]=y*1.05,C[S.ty]=y*.3,C[S.hx]=-.06,C[S.aLz]=-.62,C[S.eL]=-1.35,C[S.aLx]=.28,u=6}else if(s==="wave")C[S.aRx]=-2.75,C[S.aRz]=.3+kt(e*9)*.3,C[S.eR]=-.3+kt(e*9)*.25,C[S.hx]=-.12,C[S.hz]=kt(e*2)*.1,C[S.y]+=Kr(kt(e*4.5))*.02,u=13;else if(s==="stretch"){let y=.5+.5*kt(e*1.4+h);C[S.aLx]=C[S.aRx]=-2.3-y*.7,C[S.aLz]=.15,C[S.aRz]=-.15,C[S.eL]=C[S.eR]=-.5+y*.35,C[S.tx]=-.05-y*.14,C[S.hx]=-.2*y,C[S.sq]=1+y*.025,u=6}else s==="point"?(C[S.aRx]=-1.5,C[S.eR]=-.05,C[S.aRz]=.1,C[S.tx]=.1,C[S.ty]=-.15,C[S.aLz]=-.4,u=20):s==="sad"&&(C[S.hx]=.5+kt(e*1.2+h)*.05,C[S.hy]=kt(e*1.7+h)*.2,C[S.tx]=.2,C[S.aLx]=C[S.aRx]=-.12,C[S.eL]=C[S.eR]=-.12,C[S.kL]=C[S.kR]=.14,C[S.y]=-.02,u=5);if(s==="panic")C[S.aLx]=-2.75+kt(e*19)*.4,C[S.aRx]=-2.75-kt(e*19)*.4,C[S.aLz]=-.35,C[S.aRz]=.35,C[S.eL]=C[S.eR]=-.35,C[S.hx]=-.25,C[S.hy]=kt(e*13)*.35,C[S.tx]=.12,u=18;else if(s==="cling"){let y=kt(e*11);C[S.y]=-.19,C[S.tL]=-.1,C[S.tR]=.02,C[S.kL]=1.55,C[S.kR]=1.5,C[S.tx]=.34+y*.05,C[S.hx]=-.62,C[S.hy]=kt(e*6)*.2,C[S.aLx]=-1.85+y*.1,C[S.aRx]=-1.85-y*.1,C[S.aLz]=.2,C[S.aRz]=-.2,C[S.eL]=C[S.eR]=-.15,u=12}else if(s==="warn")C[S.aRx]=-1.5,C[S.eR]=-.12+kt(e*13)*.16,C[S.aLz]=-.75,C[S.aLx]=.25,C[S.eL]=-1.5,C[S.tx]=.13,C[S.ty]=.22,C[S.hy]=-.2,C[S.tL]=-.22,C[S.tR]=.2,u=14;else if(s==="push")C[S.aLx]=C[S.aRx]=-1.55,C[S.aLz]=-.25,C[S.aRz]=.25,C[S.eL]=C[S.eR]=-.05,C[S.tx]=.22,C[S.tL]=-.5,C[S.tR]=.4,C[S.kL]=.5,u=26;else if(s==="daze")C[S.roll]=kt(e*5+h)*.09,C[S.pitch]=Kf(e*4.2+h)*.05,C[S.hx]=.28+Kf(e*5)*.22,C[S.hz]=kt(e*5)*.32,C[S.aLz]=-.18,C[S.aRz]=.18,C[S.aLx]=C[S.aRx]=-.1,C[S.eL]=C[S.eR]=-.12,C[S.tx]=.16,C[S.kL]=.32,C[S.kR]=.26,C[S.tL]=-.2,C[S.tR]=-.08,C[S.y]=-.03,u=10;else if(s==="zap"){let y=kt(e*71+h),g=kt(e*57+h*2);C[S.aLx]=-.5+y*.3,C[S.aRx]=-.5-g*.3,C[S.aLz]=-1.15,C[S.aRz]=1.15,C[S.eL]=C[S.eR]=-.7,C[S.tL]=-.25,C[S.tR]=.2,C[S.kL]=C[S.kR]=.35,C[S.tx]=-.12+y*.06,C[S.hx]=-.25,C[S.hz]=g*.18,C[S.y]=.03+Kr(y)*.05,u=34}else if(s==="castup")C[S.aLx]=C[S.aRx]=-2.8,C[S.aLz]=-.35,C[S.aRz]=.35,C[S.eL]=C[S.eR]=-.12,C[S.hx]=-.25,C[S.tx]=-.1,C[S.y]=.05,u=26;else if(s==="cast")C[S.aLx]=C[S.aRx]=-1.55,C[S.aLz]=.15,C[S.aRz]=-.15,C[S.eL]=C[S.eR]=0,C[S.tx]=.2,C[S.tL]=-.4,C[S.tR]=.4,C[S.kR]=.3,u=30;else if(s==="slam")C[S.aLx]=C[S.aRx]=-.95,C[S.aLz]=.2,C[S.aRz]=-.2,C[S.eL]=C[S.eR]=-.15,C[S.tx]=.75,C[S.hx]=-.35,C[S.tL]=-.8,C[S.tR]=.35,C[S.kL]=1.1,C[S.kR]=1,C[S.y]=-.13,u=34;else if(s==="kick")C[S.tR]=-1.15,C[S.kR]=.15,C[S.tL]=.18,C[S.kL]=.25,C[S.tx]=-.14,C[S.aLx]=-.9,C[S.aRx]=.8,C[S.aLz]=-.5,C[S.aRz]=.45,C[S.ty]=-.25,u=30;else if(s==="shoot")C[S.aLx]=-2.7,C[S.aRx]=-2.85,C[S.eL]=-.5,C[S.eR]=-.2,C[S.y]=.2,C[S.tL]=-.15,C[S.tR]=.12,C[S.kL]=.3,C[S.kR]=.3,C[S.hx]=-.3,C[S.tx]=-.05,u=13;else if(s==="chest")C[S.aLx]=C[S.aRx]=-1.45,C[S.eL]=C[S.eR]=-.1,C[S.tx]=.2,u=28;else if(s==="dribble")C[S.aRx]=-.55,C[S.aRz]=.3,C[S.eR]=-.75+kt(e*15)*.4,C[S.aLx]=-.5,C[S.aLz]=-.55,C[S.eL]=-.8,C[S.tx]+=.12,u=18;else if(s==="guard")C[S.aLx]=C[S.aRx]=-.9,C[S.aLz]=-1.1,C[S.aRz]=1.1,C[S.eL]=C[S.eR]=-.35,C[S.tx]=.14,C[S.y]-=.04,u=14;else if(s==="cheer"){let y=Kr(kt(e*6.2+h));C[S.y]=y*.3,C[S.aLx]=C[S.aRx]=-2.8+kt(e*12+h)*.25,C[S.aLz]=-.32,C[S.aRz]=.32,C[S.eL]=C[S.eR]=-.3,C[S.tL]=C[S.tR]=-.3*y,C[S.kL]=C[S.kR]=.6*y+.1,C[S.hx]=-.25,C[S.tx]=-.08,C[S.sq]=.94+y*.1,u=20}else(s==="desk"||s==="handup")&&(C[S.tL]=C[S.tR]=-1.5,C[S.kL]=C[S.kR]=1.5,C[S.y]=-.2,C[S.tx]=.12+kt(e*.6+h)*.04,C[S.hy]=kt(e*.5+h*3)*.3,C[S.hx]=kt(e*.4+h)*.16,C[S.aLx]=C[S.aRx]=-.75,C[S.eL]=-.95,C[S.eR]=-.95+kt(e*7+h)*.08*(kt(e*.5+h)>0),C[S.aLz]=.15,C[S.aRz]=-.15,s==="handup"&&(C[S.aRx]=-2.95,C[S.eR]=-.1,C[S.aRz]=kt(e*7)*.12,C[S.hx]=-.15),u=9);if(n.hurt>0){n.hurt-=i*4.5;let y=dr(0,n.hurt);C[S.tx]-=y*.45,C[S.hx]-=y*.3,C[S.fwd]-=y*.08,C[S.ty]+=y*.25,u=dr(u,24)}let d=n.p,p=n.first?1:1-Math.exp(-i*u);n.first=0;for(let y=0;y<Ap;y++)d[y]+=(C[y]-d[y])*p;if(n.born<.45){n.born+=i;let y=jl(n.born/.26),g=jl((n.born-.26)/.19);n.drop=(1-y*y)*2.1,d[S.sq]=y<1?1.1:1-kt(g*Ep)*.24}else n.drop=0;return n}function M1(n,t){let{t:e,dt:i}=t,s=n.p,r=1-Math.exp(-i*6),a=n.id||=Math.random()*9;return s[S.pitch]+=(Tp(.42,(t.speed||0)*.15)-s[S.pitch])*r,s[S.roll]+=(dr(-.5,Tp(.5,(t.turn||0)*-.16))-s[S.roll])*r,s[S.y]=kt(e*2.6+a)*.09,t.jam&&(s[S.roll]+=kt(e*31)*.08,s[S.pitch]+=Kf(e*27)*.06),n.hurt>0&&(n.hurt-=i*4.5,s[S.roll]+=n.hurt*.08),s[S.sq]=1,n.spin=(n.spin||0)+i*(t.jam?16:46),n.drop=0,n}function w1(n,t,e){let i=n.p,s=jl(t/.42),r=t>.42?Kr(kt(jl((t-.42)/.26)*Ep))*.1:0,a=1-Math.exp(-e*14);i[S.pitch]=-Kl(s*1.05)*1.52,i[S.y]=kt(s*Ep)*.42+r+s*.13,i[S.fwd]=0;let o={[S.tx]:-.1,[S.hx]:-.2,[S.hy]:.5,[S.aLx]:-.5,[S.aLz]:-1.35,[S.aRx]:-.3,[S.aRz]:1.2,[S.eL]:-.3,[S.eR]:-.6,[S.tL]:-.35,[S.tR]:.05,[S.kL]:.7,[S.kR]:.1,[S.sq]:1};for(let l in o)i[l]+=(o[l]-i[l])*a;return n}function jf(n,t=!1){let e=n[0].index!==null,i=new Set(Object.keys(n[0].attributes)),s=new Set(Object.keys(n[0].morphAttributes)),r={},a={},o=n[0].morphTargetsRelative,l=new We;l.morphTargetsRelative=o;let c=0;for(let h=0;h<n.length;++h){let f=n[h],u=0,d=0;if(e!==(f.index!==null))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them."),null;for(let p in f.attributes){if(!i.has(p))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+'. All geometries must have compatible attributes; make sure "'+p+'" attribute exists among all geometries, or in none of them.'),null;r[p]===void 0&&(r[p]=[]),r[p].push(f.attributes[p]),u++}if(u!==i.size)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". Make sure all geometries have the same number of attributes."),null;if(o!==f.morphTargetsRelative)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". .morphTargetsRelative must be consistent throughout all geometries."),null;for(let p in f.morphAttributes){if(!s.has(p))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+".  .morphAttributes must be consistent throughout all geometries."),null;if(f.morphAttributes[p].length!==n[0].morphAttributes[p].length)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+'. All geometries must have the same number of morph targets for the "'+p+'" morph attribute.'),null;a[p]===void 0&&(a[p]=[]),a[p].push(f.morphAttributes[p]),d++}if(d!==s.size)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". Make sure all geometries have the same number of morph attributes."),null;if(t){let p;if(e)p=f.index.count;else if(f.attributes.position!==void 0)p=f.attributes.position.count;else return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". The geometry must have either an index or a position attribute"),null;l.addGroup(c,p,h),c+=p}}if(e){let h=0,f=[];for(let u=0;u<n.length;++u){let d=n[u].index;for(let p=0;p<d.count;++p)f.push(d.getX(p)+h);h+=n[u].attributes.position.count}l.setIndex(f)}for(let h in r){let f=S1(r[h]);if(!f)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+h+" attribute."),null;l.setAttribute(h,f)}for(let h in a){let f=a[h][0].length;if(f!==0){l.morphAttributes=l.morphAttributes||{},l.morphAttributes[h]=[];for(let u=0;u<f;++u){let d=[];for(let y=0;y<a[h].length;++y)d.push(a[h][y][u]);let p=S1(d);if(!p)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+h+" morphAttribute."),null;l.morphAttributes[h].push(p)}}}return l}function S1(n){let t,e,i,s=-1,r=0;for(let c=0;c<n.length;++c){let h=n[c];if(t===void 0&&(t=h.array.constructor),t!==h.array.constructor)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes."),null;if(e===void 0&&(e=h.itemSize),e!==h.itemSize)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes."),null;if(i===void 0&&(i=h.normalized),i!==h.normalized)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes."),null;let f=h.isInterleavedBufferAttribute?Vn:h.gpuType;if(s===-1&&(s=f),s!==f)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes."),null;r+=h.count*e}let a=new t(r),o=new ln(a,e,i),l=0;for(let c=0;c<n.length;++c){let h=n[c];if(h.isInterleavedBufferAttribute){let f=l/e;for(let u=0,d=h.count;u<d;u++)for(let p=0;p<e;p++){let y=h.getComponent(u,p);o.setComponent(u+f,p,y)}}else a.set(h.array,l);l+=h.count*e}return s!==void 0&&(o.gpuType=s),o}var Cw=new Float64Array(1),QE=new Int32Array(Cw.buffer);var Qf=new Ft,Iw=new fe,Pw=new qn,Lw=new Yn,Dw=new z,Nw=new z(1,1,1),mr=class{constructor(){this.solid=[],this.glass=[]}add(t,e,i,s,r,a={}){t.index&&(t=t.toNonIndexed()),t.deleteAttribute("uv"),t.applyMatrix4(Iw.compose(Dw.set(e,i,s),Pw.setFromEuler(Lw.set(a.rx||0,a.ry||0,a.rz||0)),Nw));let o=t.attributes.position,l=new Float32Array(o.count*3);t.computeBoundingBox();let c=t.boundingBox.min.y,h=Math.max(.001,t.boundingBox.max.y-c);Qf.set(r);for(let b=0;b<o.count;b++){let T=a.flat?1:.8+.2*Math.min(1,(o.getY(b)-c)/h*1.4);l[b*3]=Qf.r*T,l[b*3+1]=Qf.g*T,l[b*3+2]=Qf.b*T}t.setAttribute("color",new ln(l,3));let f=t.boundingBox,u=f.getCenter(new z),d=f.getSize(new z).multiplyScalar(.5),p=Math.max(d.x,d.y,d.z)*2,y=Math.min(d.x,d.y,d.z)*2,g=a.flat||a.glass?0:this.ink?1:p<.26?0:y<.12?.55:1,x=new Float32Array(o.count*3);if(g)for(let b=0;b<o.count;b++){let T=(o.getX(b)-u.x)/(d.x||1),v=(o.getY(b)-u.y)/(d.y||1),w=(o.getZ(b)-u.z)/(d.z||1),_=g/(Math.hypot(T,v,w)||1);x[b*3]=T*_,x[b*3+1]=v*_,x[b*3+2]=w*_}return t.setAttribute("aO",new ln(x,3)),(a.glass?this.glass:this.solid).push(t),this}box(t,e,i,s,r,a,o,l){return this.add(new Ns(s,r,a),t,e+r/2,i,o,l)}cyl(t,e,i,s,r,a,o={}){return this.add(new wn(o.top??s,s,r,o.seg||20),t,e+r/2,i,a,o)}ball(t,e,i,s,r,a={}){return this.add(a.low?new Vr(s,1):new ze(s,14,10),t,e,i,r,a)}taper(t,e,i,s,r,a,o,l,c,h){let f=new Ns(s,l,r).toNonIndexed(),u=f.attributes.position;for(let d=0;d<u.count;d++)u.getY(d)>0&&u.setXYZ(d,u.getX(d)*a/s,u.getY(d),u.getZ(d)*o/r);return f.computeVertexNormals(),this.add(f,t,e+l/2,i,c,h)}block(t,e,i,s,r,a,o,l={}){this.box(t,r,e,i-.08,a*o,s-.08,l.wall||"#f3ecd9");let c=Math.max(1,Math.round(i/(l.gap||.5))),h=Math.max(1,Math.round(s/(l.gap||.5))),f="#24414f";for(let u=0;u<a;u++){let d=r+u*o;this.box(t,d,e,i+.06,o*(l.ledge||.22),s+.06,l.bands?l.bands[u%l.bands.length]:"#fff");for(let p=0;p<c;p++)this.box(t-i/2+i*(p+.5)/c,d+o*.38,e,i/c*.56,o*.42,s-.02,f,{glass:1,flat:1});for(let p=0;p<h;p++)this.box(t,d+o*.38,e-s/2+s*(p+.5)/h,i-.02,o*.42,s/h*.56,f,{glass:1,flat:1})}return this.box(t,r+a*o,e,i+.1,.13,s+.1,l.top||"#fff")}dark(t,e,i,s,r,a,o,l={}){this.box(t,e,i,s,r,a,"#22323c",{glass:1,flat:1});for(let c=1;c<3;c++)this.box(t,e+r*c/3,i,s+.02,.025,a+.02,"#4d6470",{flat:1});for(let c=0;c<=o;c++)this.box(t-s/2+.14+(s-.28)*c/o,e,i+a/2,.2,r*(l.pier||.55),.12,pr);for(let c of[-.3,.3])this.box(t+s/2,e,i+c*a,.12,r*(l.pier||.55),.2,pr);return this}gable(t,e,i,s,r,a,o){return this.box(t,e-.1,i,s,.12,r,o).taper(t,e+.02,i,s,r,s,.03,a,o)}minibus(t,e,i,s=0){let r=Math.cos(i),a=Math.sin(i),o=(c,h)=>[t+c*r+h*a,e-c*a+h*r],l=(c,h,f,u,d,p,y,g={})=>{let[x,b]=o(c,f);this.box(x,s+h,b,u,d,p,y,{ry:i,...g})};l(0,.1,0,.5,.24,1.35,"#f3f6f2"),l(0,.1,0,.52,.1,1.36,ps),l(0,.34,0,.49,.2,1.32,"#25455a",{glass:1,flat:1}),l(0,.54,0,.5,.06,1.35,Ye);for(let c of[-.22,.22])for(let h of[-.42,.42]){let[f,u]=o(c,h);this.ball(f,s+.1,u,.1,"#20262a",{low:1})}return this}sign(t,e,i,s,r,a=fi){return this.box(t,e,i,s,r,.06,a,{flat:1})}text(t,e,i,s,r,a,o={}){let l={A:"757755",B:"656656",1:"262227",3:"717317",4:"555711"},c={A:[2,5,7,5,5],B:[6,5,6,5,6],1:[2,6,2,2,7],3:[7,1,3,1,7],4:[5,5,7,1,1],D:[6,5,5,5,6],I:[7,2,2,2,7],U:[5,5,5,5,7],V:[5,5,5,5,2],G:[3,4,5,5,3],Y:[5,5,2,2,2],M:[5,7,7,5,5]},h=t.length*4-1;return[...t].forEach((f,u)=>c[f].forEach((d,p)=>{for(let y=0;y<3;y++)if(d>>2-y&1){let g=(u*4+y-h/2+.5)*r;this.box(o.side?e:e+g,i+(4-p)*r,o.side?s-g:s,o.side?r*.7:r,r,o.side?r:r*.7,a,{flat:1})}})),this}floors(t,e,i,s,r,a,o,l={}){let c=l.wall||"#f3f2ec",h=l.slab||"#ffffff";this.box(t,r,e,i-.1,a*o,s-.1,l.back||"#c9cfd2");for(let u=0;u<a;u++){let d=r+u*o,p=l.glassC||(u%3===1?"#3f7f9c":"#2f6884");this.box(t,d+o*.28,e,i-.02,o*.55,s-.02,p,{glass:1,flat:1}),this.box(t,d,e,i+.05,o*.3,s+.05,l.bands?l.bands[u%l.bands.length]:h)}this.box(t,r+a*o,e,i+.1,.12,s+.1,h);let f=l.fin??.5;if(f){for(let u=-i/2;u<=i/2+.01;u+=i/Math.round(i/f))for(let d of[-1,1])this.box(t+u,r,e+d*s/2,.09,a*o,.09,c);for(let u=-s/2;u<=s/2+.01;u+=s/Math.round(s/f))for(let d of[-1,1])this.box(t+d*i/2,r,e+u,.09,a*o,.09,c)}return this}roofKit(t,e,i,s=1){return this.box(t,e,i,.5*s,.22,.4*s,"#9aa6ab").cyl(t+.5*s,e,i+.1,.16*s,.32,"#30414a",{seg:12})}bush(t,e,i=.22,s="#3f8f3a"){return this.ball(t,i*.7,e,i,s,{low:1}).ball(t+i*.7,i*.5,e+i*.3,i*.7,"#57a844",{low:1})}tree(t,e,i=1,s="#3d8b3d"){return this.cyl(t,0,e,.07*i,.7*i,"#7a5434",{seg:7}).ball(t,.95*i,e,.42*i,s,{low:1}).ball(t+.2*i,1.18*i,e-.1*i,.3*i,"#5aa845",{low:1}).ball(t-.22*i,1.08*i,e+.15*i,.27*i,"#4c9a40",{low:1})}build(){let t=jf(this.solid);return this.glass.length?jf([t,jf(this.glass)],!0):(t.addGroup(0,t.attributes.position.count,0),t)}},Ye="#f6f5f0",fi="#2375c9",ps="#36a853",Kn="#ffc42e",pr="#b8553a",jr="#33424c",Uw={rocks(n){n.ball(0,.1,0,.3,"#8f8a86").ball(.3,.06,.1,.2,"#a39d97",{low:1}).ball(-.25,.05,.18,.17,"#7b7674",{low:1}).ball(.08,.05,.3,.13,"#aaa49c",{low:1}).cyl(-.1,0,-.28,.1,.16,"#5f9a1f",{top:.01,seg:5}).cyl(.05,0,-.3,.09,.2,"#7ab52a",{top:.01,seg:5})},tuft(n){for(let t=0;t<7;t++){let e=t*.9,i=.05+t%3*.05;n.cyl(Math.cos(e)*i,0,Math.sin(e)*i,.045,.2+t%4*.06,t%2?"#5d9a16":"#79b81f",{top:.005,seg:4,rx:Math.sin(e)*.5,rz:-Math.cos(e)*.5,flat:1})}},ab4(n,t,e){let i=[2,4,6,8,11][t-1],s=[1,2,3,4,6][t-1],r=.46,a=e?{slab:"#e9d9c8",wall:"#e0cdb8",glassC:"#7a4b52"}:{};n.box(0,0,0,4.8,.1,4.8,"#d9d5c8"),n.floors(-.2,-1.55,4.1,1.35,.1,Math.max(1,i-1),r,a),n.floors(-1.55,.55,1.35,3.1,.1,i,r,a);let o=.1+i*r;n.box(-1.55,o,.55,1,.3,2.6,Ye).box(-1.55,o+.3,.1,1.5,.1,1.7,Ye),n.roofKit(.6,.1+Math.max(1,i-1)*r+.1,-1.6,1.2);for(let[f,u,d,p]of[[-1.95,o+.4,-.55,"#e2372f"],[-1.95,o+.5,-.55,"#2f6fd0"],[-1.95,o+.6,-.53,"#ffc42e"],[-1.18,o+.3,1.65,"#2f9a63"],[-1.18,o+.4,1.65,"#e2372f"]])n.box(f,u,d,.34,.1,.26,p);t>2&&n.box(-.72,.1,-.72,.5,(i+.6)*r,.5,"#dfe5e8").box(-.44,.2,-.44,.1,i*r,.1,"#2f6884",{glass:1});let l=.65,c=.75;n.cyl(l,.1,c,1.32,s*r,"#c9cfd2",{seg:32});for(let f=0;f<s;f++)n.cyl(l,.1+f*r+r*.28,c,1.4,r*.55,e?"#7a4b52":"#2f6884",{seg:32,glass:1,flat:1}).cyl(l,.1+f*r,c,1.46,r*.3,Ye,{seg:32});for(let f=0;f<16;f++)n.box(l+Math.cos(f*Math.PI/8)*1.43,.1,c+Math.sin(f*Math.PI/8)*1.43,.1,s*r,.1,Ye);let h=.1+s*r;n.cyl(l,h,c,1.62,.12,"#7d4a2e",{seg:36,top:1.8}).cyl(l,h+.12,c,1.8,.1,"#94593a",{seg:36}).cyl(l,h+.22,c,1.55,.08,"#d8d2c6",{seg:36}),n.box(l+.95,.1,c+.95,1.1,.5,.16,"#7d4a2e",{ry:Math.PI/4});for(let f=0;f<3;f++)n.box(l+1.2+f*.1,0,c+1.2+f*.1,1.3,.1-f*.02,.3,"#c9c3b4",{ry:Math.PI/4});if(!e){if(n.box(-1.55,o+.12,2.02,1.35,.72,.1,fi).text("AB4",-1.55,o+.23,2.09,.1,"#ffffff"),t>3)for(let f=0;f<6;f++){let u=f*Math.PI/3;n.ball(l+Math.cos(u)*.42,h+.42,c+Math.sin(u)*.42,.26,Kn,{low:1})}t>3&&n.cyl(l,h+.3,c,.2,.4,"#ee8322",{top:.32,seg:14})}if(t>1)for(let[f,u]of[[2.1,-.4],[-.4,2.1],[2.15,2.15]])n.bush(f,u,.2)},ab1(n,t,e){let i=[2,3,4,5,6][t-1],s=.46,r={wall:pr,bands:["#f4ead2"],ledge:.36,gap:.42,top:"#f4ead2"};n.box(0,0,0,3.8,.08,2.8,"#c9a08c"),n.block(-.75,-.55,2.1,1.45,.08,i,s,r).block(.75,-.55,.9,1.45,.08,Math.max(1,i-1),s,r).block(1.45,-.55,.5,1.45,.08,Math.max(1,i-2),s,r).block(-1.3,.55,1,1.1,.08,i,s,r);let a=.08+i*s;n.box(-.9,a+.1,-.6,.9,.3,.7,"#f4ead2").roofKit(-.1,a+.12,-.7),n.box(.55,.1,.75,1.5,.02,1.2,"#2aa198",{flat:1}).box(.55,.11,.75,.5,.02,.5,"#d8574a",{flat:1}),e||n.sign(-1.3,a-.06,1.14,.95,.44).text("AB1",-1.3,a,1.19,.068,"#ffffff"),n.bush(1.6,1.1,.18).bush(1.65,.5,.15)},lab(n,t,e){let i=[1,2,2,3,4][t-1],s=.5,r=["#b8506e","#1f8f86","#2458a8"];n.box(0,0,0,4.8,.07,1.8,"#d9b8a6"),n.block(0,-.25,4.6,1.1,.07,i,s,{wall:"#efe6d2",ledge:.34,gap:.46});let a=.07+i*s;for(let o=0;o<6;o++){let l=-2+o*.8+(o>2?.02:0);for(let c=0;c<3;c++)n.box(l-.12+c*.12,.3,.34,.05,a-.28,.06,r[o%3],{flat:1});for(let c=.36;c<a;c+=.12)n.box(l,c,.34,.34,.04,.05,r[o%3],{flat:1})}if(n.box(0,a+.13,-.25,4.3,.06,.8,"#7c4a3c"),t>2&&n.box(-1.2,a+.18,-.3,.9,.28,.5,Ye),t>3)for(let o=0;o<4;o++)n.box(.1+o*.48,a+.24,-.25,.4,.04,.5,"#1d3557",{rx:.3,glass:1});for(let o=0;o<4;o++)n.box(.4,.07,.78-o*.1,1.2-o*.06,.06+o*.06,.1,o%2?"#f6f4ef":"#a34a4a");n.cyl(-1.4,.07,.66,.24,.1,Ye,{seg:18}).cyl(-1.4,.1,.66,.2,.08,"#3f7fe0",{seg:18,flat:1}).cyl(-1.4,.15,.66,.05,.14,"#2aa198",{seg:8}).ball(-1.4,.36,.66,.11,"#fff"),e||n.sign(1.85,a-.1,.4,.85,.44).text("AB3",1.85,a-.04,.45,.064,"#ffffff"),n.bush(-2.1,.7,.13).bush(1.4,.72,.12).bush(2.1,.7,.14)},club(n,t,e){let i=.85+t*.17,s=["#2fae6a","#35b8e0","#ffc42e","#e2577d"];n.box(0,0,0,3.8,.1,2.8,"#d9d5c8").box(-.1,.1,-.1,3.3,i,2.3,"#2b2f3a").box(-.1,.1+i*.46,-.1,3.42,.16,2.42,Ye).box(-.1,.1+i,-.1,3.45,.12,2.45,"#c9d3d8");for(let r=0;r<8;r++)n.box(-1.6+r*.43,.1,1.07,.09,i,.09,r%2?"#c98b52":"#8a969d");for(let r=0;r<5;r++)n.box(1.57,.1,-1.05+r*.48,.09,i,.09,r%2?"#c98b52":"#8a969d");n.taper(-.1,.22+i,-.1,2.9,1.95,.3,.2,.55+t*.09,"#bfe6f2",{glass:1,flat:1});for(let r of[-1,1])for(let a of[-1,1])for(let o=0;o<22;o++){let l=o/21;n.box(-.1+r*(1.45-l*1.3),.18+i+l*(.55+t*.09),-.1+a*(.97-l*.87),.1,.08,.08,Ye,{flat:1})}n.box(-.1,.1,1.1,1.3,i*.44,.08,"#dff7ff",{flat:1});for(let r=0;r<4;r++)n.box(-.55+r*.3,.16,1.13,.26,i*.33,.06,s[r],{flat:1});n.box(-.1,.1,1.25,1.6,.02,.3,"#cf2a35");for(let r=0;r<t;r++)n.cyl(-1.65+r*.3,.1,1.32,.018,1.1,"#ccc",{seg:5}).box(-1.56+r*.3,.95,1.32,.17,.24,.02,s[r%4],{flat:1})},store(n,t){n.box(0,0,0,3.8,.1,2.8,"#d9d5c8");let e=[1,2,2,3,3][t-1],i=.8+t*.1,s=["#d63c3c","#2464b4","#f2f4f4",ps];n.block(-1.15,-.15,1.35,2.3,.1,e,.46,{wall:"#eef0ee",gap:.45}).box(-1.15,.1+e*.46+.1,-.15,1.45,.2,2.4,fi),n.box(.7,.1,-.05,2.2,.02,2.4,"#8d9499");for(let r=0;r<4;r++)for(let a of[-1.15,1.05])n.box(-.28+r*.65,.1,a,.09,i,.09,s[r%4]);for(let r of[-.28,1.67])n.box(r,.1+i-.12,-.05,.07,.07,2.2,"#c4342c");n.gable(.7,.12+i,-.05,2.25,2.55,.38+t*.03,"#2b78c8");for(let r=0;r<t;r++)n.box(-.05+r%3*.55,.12,-.6+(r/3|0)*.7,.38,.3,.36,["#d98c3a","#4f8fc0","#c5723a"][r%3]);t>2&&n.cyl(1.4,.12,.4,.2,.5,"#8a979d",{seg:14}),t>4&&n.cyl(.4,.12,.55,.16,.42,Kn,{seg:12})},hall(n,t){let e=[3,4,5,7,9][t-1],i=.38;n.box(0,0,0,2.8,.08,2.8,"#d9d5c8"),n.block(0,-.2,1.7,1.9,.08,e,i,{wall:"#7cc4a0",bands:["#2f9a63","#bfe6cf"],gap:.42,top:"#2f9a63"});for(let r of[-1.02,1.02])n.block(r,-.2,.4,2,.08,e,i,{wall:"#d4d98a",bands:["#eef0c0"],gap:.5,top:"#eef0c0"});let s=.08+e*i;n.box(-.3,s+.1,-.4,.8,.3,.7,"#e9ecd2").cyl(.5,s+.12,.2,.2,.34,"#2c3e48",{seg:14});for(let r of[-.4,.4])n.box(r,.08,1.1,.14,.5,.14,pr);n.box(0,.55,.98,1,.3,.5,pr).box(0,.62,1.22,.6,.16,.06,"#24414f",{glass:1,flat:1}),n.bush(1.15,1.15,.16).bush(-1.1,1.2,.18)},rasg(n,t){let e=[3,4,6,8,10][t-1],i=.36;n.box(0,0,0,2.8,.08,2.8,"#d9d5c8"),n.block(0,-.35,2.5,1.7,.08,e,i,{wall:"#fbf6f0",bands:["#e5d3b0","#fffaf0"],gap:.4,top:"#e5d3b0"});let s=.08+e*i;n.sign(0,s-.16,.55,1.6,.3,"#a02a63").box(-.5,s+.1,-.4,.7,.28,.6,"#efe2cc").cyl(.6,s+.12,-.3,.2,.34,"#2c3e48",{seg:14});for(let r of[-.45,.45])n.box(r,.08,.95,.13,.48,.13,"#b98472");n.box(0,.56,.8,1.1,.14,.55,"#b98472");for(let r=0;r<3;r++)for(let a=0;a<4;a++)n.box(-.2+r*.2,.08,.75+a*.18,.2,.015,.18,(r+a)%2?"#4a5568":"#f4f4f0",{flat:1});n.bush(1.1,1.1,.17).bush(-1.1,1.05,.19).bush(-.8,1.25,.13)},food(n,t){n.box(0,0,0,2.8,.08,2.8,"#d8b8a4").dark(-.1,.08,-.75,2.4,.95,1,4).box(-.1,1.03,-.75,2.6,.1,1.2,"#2b78c8").box(-.1,1.13,-.95,2.4,.07,.6,"#3f8fd8"),n.box(-.1,.7,-.2,1.5,.26,.06,Ye,{flat:1}).box(-.1,.77,-.16,1.1,.1,.03,fi,{flat:1}),n.cyl(.9,1.13,-.7,.2,.28,"#f0a02c",{seg:14}).add(new Sn(.12,.035,6,12),1.12,1.28,-.7,"#f0a02c");let e=["#ffc42e","#2b9fd8","#36a853","#e2577d","#f08a2c"],i=[[.75,.65],[-.65,.7],[.1,1.05],[1.1,.1],[-1.1,.2]];for(let s=0;s<t;s++){let[r,a]=i[s];n.cyl(r,.08,a,.025,.75,"#2464b4",{seg:6}).cyl(r,.74,a,.42,.2,e[s],{top:.02,seg:8}).cyl(r,.08,a,.16,.26,"#8a5a36",{seg:10})}},cafe(n,t){let e=1+t*.1,i=2.9,s=1.5,r=-.3;n.box(0,0,0,3.8,.08,2.8,"#d9d5c8").box(0,.08,r,i+.1,.14,s+.1,"#cfc7b4").taper(0,.2,r,i,s,i+.75,s+.65,e,"#17346b",{glass:1,flat:1});for(let a=0;a<=5;a++){let o=a/5-.5,l=.325;n.box(o*(i+.37),.2,r+s/2+l/2+.01,.04,Math.hypot(e,l),.04,"#4b78c8",{rx:Math.atan2(l,e),flat:1})}n.box(0,.2+e,r,i+.85,.16,s+.75,Ye).box(0,.36+e,r,i+.5,.05,s+.4,"#c5ccca"),n.box(0,.08,r+s/2+.22,.95,e*.84,.3,Ye);for(let a of[-.4,.4])n.box(a,.08,r+s/2+.38,.13,e*.7,.03,ps,{flat:1});n.box(0,.08,r+s/2+.38,.62,e*.62,.03,"#e0762c",{flat:1}).box(0,.08,r+s/2+.4,.34,e*.42,.03,"#24414f",{glass:1,flat:1}),n.sign(0,.3+e,r+s/2+.42,1.4,.3,ps).box(0,.4+e,r+s/2+.46,1,.1,.02,Ye,{flat:1});for(let a of[-1,1])n.box(a*.95,.05,r+s/2+.32,.09,e+.15,.09,Ye,{rx:.12,rz:a*-.3});if(t>1)for(let a=0;a<t;a++)n.cyl(-1.45+a*.6+(a>1?.55:0),.08,1.2,.13,.2,"#a8683c",{seg:10});n.bush(-1.7,1,.16).bush(1.7,1.05,.18)},gym(n,t,e){let i=[1,2,2,3,3][t-1],s=.58,r=i*s;n.box(0,0,0,3.8,.08,2.8,"#cfd2cc").box(0,.08,-.15,3.3,.42,2.1,"#2447c4");for(let a=0;a<8;a++)n.box(-1.42+a*.405,.2,.92,.17,.15,.03,["#fff","#5fc4e8","#59c47a","#ffc42e"][a%4],{flat:1});for(let a=0;a<5;a++)n.box(1.67,.2,-.95+a*.4,.03,.15,.17,["#59c47a","#fff","#5fc4e8"][a%3],{flat:1});n.box(0,.5,-.15,3.2,r,2,"#1d2830",{glass:1,flat:1});for(let a=0;a<=i;a++)n.box(0,.48+a*s,-.15,3.34,.11,2.14,"#ee6f2d");for(let a=0;a<5;a++)n.box(-1.6+a*.8,.5,.86,.07,r,.06,Ye);n.box(0,.6+r,-.15,3.4,.1,2.2,"#dfe3e5");for(let a of[-.65,.65])n.cyl(a,.72+r,-.2,.3,.16,"#262b30",{seg:16});n.box(0,.77+r,-.2,1.9,.07,.07,"#aab4ba"),t>3&&n.box(-1.2,.7+r,-.6,.5,.22,.4,"#9aa6ab"),e||n.sign(0,.62+r,.98,1.15,.42,"#ee6f2d").text("GYM",0,.67+r,1.02,.064,"#ffffff"),n.box(.9,.08,.96,.5,.4,.06,"#24414f",{glass:1,flat:1})},hyper(n,t){let e=.75+t*.08;n.box(0,0,0,2.8,.08,1.8,"#d8b8a4").dark(0,.08,-.25,2.6,e,1.1,5).gable(0,.2+e,-.25,2.75,1.35,.24,"#2b78c8").sign(0,e*.72,.38,1.6,.28,"#d63c3c").box(0,e*.72+.09,.42,1.2,.1,.02,Ye,{flat:1});for(let i=0;i<t;i++)n.box(-1.1+i*.5,.08,.65,.32,.22,.26,["#e8b04a","#59a85a","#d8574a","#4f8fc0","#e2577d"][i])},innov(n,t){let e=.72+t*.09;n.box(0,0,0,3.8,.08,1.8,"#c9a99c").dark(0,.08,-.2,3.5,e,1.15,5).box(0,.08+e,-.2,3.65,.12,1.3,Ye).sign(-.4,e*.74,.42,1.8,.28).box(-.4,e*.74+.09,.46,1.35,.1,.02,Ye,{flat:1});for(let i=0;i<t;i++)n.box(-1.4+i*.55,.3+e,-.25,.44,.04,.75,"#1d3557",{rx:.35,glass:1});n.cyl(1.5,.2+e,-.3,.03,.55,jr,{seg:6}).ball(1.5,.78+e,-.3,.1,"#ff5a3c",{low:1}),n.box(1.35,.08,.62,.26,.28,.2,"#f08a2c").box(1.35,.38,.62,.2,.15,.16,"#e8ecee").box(1.35,.42,.71,.14,.05,.02,"#35d0e8",{flat:1})},busyard(n,t){n.box(0,0,0,3.8,.06,2.8,"#c9995f");let e=["#c4342c","#f2f4f4"];for(let i=0;i<4;i++)for(let s of[-1.15,.35])n.box(-1.6+i*1.07,.06,s,.09,.95,.09,e[i%2]);n.gable(0,1.08,-.4,3.65,1.85,.34,"#2b78c8");for(let i=0;i<Math.min(3,1+(t/2|0));i++)n.minibus(-1.1+i*1.07,-.35,0,.06);n.minibus(.3,.95,Math.PI/2,.06);for(let i=0;i<t;i++)n.cyl(-1.65+i*.2,.06,1.2,.07,.1,"#26333b",{seg:10});n.cyl(1.6,.06,1.1,.03,.7,"#ccc",{seg:6}).cyl(1.6,.72,1.1,.16,.03,fi,{seg:16})},civil(n,t){let e=[1,2,2,3,4][t-1],i=.5,s=e*i;n.box(0,0,0,2.8,.08,1.8,"#d9d5c8").block(-.35,-.2,1.9,1.2,.08,e,i,{wall:"#f0eee6",gap:.4});for(let r=0;r<7;r++)n.box(-1.22+r*.29,.08,.44,.06,s+.12,.16,r%2?"#2464b4":Ye);n.box(-.35,.2+s,-.2,1.4,.08,.8,"#c5ccca"),n.box(.98,.08,-.35,.5,.3,.5,"#9aa0a4").cyl(1,.5,-.35,.24,.42,"#f2a81d",{top:.14,seg:12,rz:-.5});for(let r=0;r<Math.min(t+1,5);r++)n.box(.8+r%2*.3,.08+(r/2|0)*.17,.4,.26,.16,.3,r%2?"#b9b5a8":"#c9c5b8")},lamp(n){n.cyl(0,0,0,.1,.12,"#3a3f49",{seg:8}).cyl(0,.1,0,.045,1.9,"#4a505c",{seg:6}).box(.24,1.94,0,.56,.06,.08,"#4a505c").box(.44,1.86,0,.28,.09,.17,"#ffe9a8",{flat:1})},gate(n,t){let e=.95+t*.07,i="#aeb8be",s=(r,a,o)=>{n.cyl(r,0,0,a,o,"#cfd6da",{seg:28}).cyl(r,.05,0,a+.02,o-.1,"#4d7f94",{seg:28,glass:1,flat:1});for(let l of[.35,1.2,2.6,4.3])[fi,i,ps].forEach((c,h)=>n.box(r+Math.cos(l)*a*.97,o*h/3,Math.sin(l)*a*.97,.14,o/3,a*.5,c,{ry:-l,flat:1}));n.cyl(r,o*.5,0,a+.06,.07,Ye,{seg:28}).cyl(r,o,0,a+.1,.09,Ye,{seg:28})};s(0,.82,e);for(let r of[-1,1]){s(r*3,.36,e*.92);for(let a=0;a<6;a++){let o=a/5,l=r*(.75+o*2.6),c=Math.sin(o*Math.PI*.85+.35)*.24;n.box(l,e+.12,0,.54,.13,.95-o*.2,fi).box(l,e+.25,0,.54,.1+c*.3,.95-o*.2,i).box(l,e+.35+c*.3,0,.54,.05+c,.8-o*.2,ps)}for(let a of[1,2.55])n.box(r*a,0,.55,.1,.62,.1,a>2?ps:fi);for(let a=0;a<6;a++)n.box(r*(2.5-.02*a),.06,.5-a*.1,.025,.5,.025,"#1f7f8c");n.box(r*2.45,.48,.25,.03,.04,.55,"#1f7f8c")}n.cyl(0,e+.09,0,.6,.3,fi,{seg:24}).cyl(0,e+.39,0,.64,.16,i,{seg:24}).cyl(0,e+.55,0,.55,.14,ps,{seg:24}).text("VIU",0,e+.1,.98,.15,"#ffffff").box(0,e+.02,.9,1.85,.92,.07,fi);for(let r=0;r<3;r++)n.box(0,0,.85-r*.06,1-r*.1,.05+r*.05,.12,"#c9cdd0");for(let r=0;r<t;r++)n.cyl(-.4+r*.2,e+.69,0,.014,.5,"#ddd",{seg:5}).box(-.33+r*.2,e+1.03,0,.13,.15,.02,[Kn,ps,fi,"#e2577d","#fff"][r],{flat:1});for(let r of[-1,1])for(let a=0;a<3;a++)n.ball(r*(.95+a*.12),.08,.85,.07,a%2?fi:ps,{low:1})},minar(n){n.box(0,0,0,2.8,.05,1.8,"#5fa948");for(let t=0;t<4;t++)n.box(0,.05+t*.08,-.05-t*.06,2.5-t*.14,.08,1.35-t*.22,t%2?"#2a2c31":"#1c1e22");n.add(new wn(.34,.34,.05,28),0,.95,-.32,"#c01f2e",{rx:Math.PI/2,flat:1}),[[-.95,.62],[-.5,.85],[0,1.15],[.5,.85],[.95,.62]].forEach(([t,e],i)=>{let s=i===2?.2:.15;for(let r of[-s,0,s])n.box(t+r,.37,-.22,.045,e,.05,"#f7f7f4");n.box(t,.37+e,i===2?-.16:-.2,s*2+.05,.05,i===2?.16:.08,"#f7f7f4")});for(let t=0;t<6;t++)n.ball(-.5+t*.2,.14,.62,.06,t%2?"#ff9ac0":Kn,{low:1})},plane(n){n.box(0,0,0,1.8,.05,1.8,"#5fa948").cyl(0,.05,0,.62,.14,"#eef0f0",{seg:28}).cyl(0,.19,0,.34,.1,"#dfe3e5",{seg:24});for(let r of[-1,1])n.box(r*.1,.28,0,.1,.75,.1,Ye,{rz:r*.08});let t=1.18,e=Math.PI/2,i="#cf2f24",s="#f2b02c";n.add(new wn(.17,.19,.34,14),0,t,.5,i,{rx:e}).add(new wn(.19,.15,.55,14),0,t,.06,i,{rx:e}).add(new wn(.15,.06,.7,14),0,t,-.55,s,{rx:e}).ball(0,t,.68,.11,s).box(0,t-.28,.77,.04,.56,.02,jr,{rz:.5}).ball(0,t+.16,.12,.13,"#4d7484",{low:1}),n.box(0,t-.07,.2,1.75,.04,.36,i);for(let r of[-1,1])n.box(r*.52,t-.075,.2,.24,.055,.37,s);n.box(0,t+.02,-.8,.62,.03,.2,i).box(0,t+.03,-.82,.035,.3,.2,s),n.bush(.72,.7,.12).bush(-.72,.7,.13)},umbrella(n){n.box(0,0,0,4.9,.05,.92,"#cfc9bd");let t=["#e0402f","#f08a2c","#ffc42e","#36a853","#2b9fd8","#e24f9a"];for(let e=0;e<6;e++)for(let i of[-1,1])n.cyl(-2.3+e*.92,.05,i*.42,.022,1.15,"#2458c0",{seg:6});for(let e=0;e<11;e++)for(let i of[-1,1])n.cyl(-2.25+e*.45,1.08+(e+(i>0))%2*.08,i*.22,.25,.11,t[(e+(i>0?2:0))%6],{top:.02,seg:8,flat:1})},sprinkler(n,t){let e=A1(t),i="#b9793f",s="#8a552a";n.box(0,0,0,1.75,.08,1.75,"#cfc9bd"),n.box(0,.08,0,1.18,.3,1.18,pr).box(0,.38,0,1.26,.06,1.26,"#f4ead2");for(let[l,c]of[[-1,-1],[1,-1],[-1,1],[1,1]])n.box(l*.5,.44,c*.5,.13,e-.44,.13,s);let r=(e+.44)/2,a=Math.hypot(1,e-.5),o=Math.atan2(e-.5,1);for(let l of[-1,1])for(let c of[-1,1])n.box(0,r-.03,l*.5,a,.06,.05,i,{rz:c*o}).box(l*.5,r-.03,0,.05,.06,a,i,{rx:c*o});n.box(0,e,0,1.62,.1,1.62,i);for(let l=-3;l<4;l++)n.box(l*.22,e+.1,0,.02,.012,1.6,s,{flat:1});n.box(0,e+.02,.82,1.62,.2,.04,"#1f9e6d").box(.82,e+.02,0,.04,.2,1.62,"#1f9e6d");for(let[l,c]of[[-1,-1],[1,-1],[-1,1],[1,1]])n.box(l*.75,e+.1,c*.75,.08,.42,.08,s);for(let l of[-1,1])n.box(0,e+.44,l*.75,1.5,.06,.06,Kn).box(l*.75,e+.44,0,.06,.06,1.5,Kn);n.cyl(-.48,e+.1,-.48,.22,.5,"#2375c9",{seg:18}).cyl(-.48,e+.28,-.48,.235,.04,"#1a5796",{seg:18}).cyl(-.48,e+.58,-.48,.19,.03,"#9fe3ff",{seg:18,flat:1}),t>2&&n.cyl(0,e+.1,-.56,.17,.4,"#2375c9",{seg:16}).cyl(0,e+.48,-.56,.145,.03,"#9fe3ff",{seg:16,flat:1});for(let l=0;l<Math.min(3,1+t/2|0);l++)n.cyl(-.6+l*.02,e+.1,.02+l*.28,.07,.16,["#e2372f","#ffc42e","#1f9e6d"][l],{top:.1,seg:12}).cyl(-.6+l*.02,e+.25,.02+l*.28,.085,.02,"#9fe3ff",{seg:12,flat:1});for(let l of[-1,1])n.box(.66+l*.13,.08,.72,.04,e,.04,i,{rx:0});for(let l=.25;l<e;l+=.2)n.box(.66,l,.72,.28,.035,.035,i);n.cyl(-.75,e+.5,-.75,.025,.85,"#eee",{seg:6}).box(-.53,e+1.05,-.75,.42,.26,.02,t>3?Kn:"#e2372f",{flat:1})},bowler(n,t){n.box(0,0,0,1.75,.07,1.75,"#d9b98a"),n.box(0,.34,-.1,1.25,.34,.62,"#d63c3c").box(0,.4,.22,1.18,.07,.02,Kn,{flat:1}).box(0,.54,.22,1.18,.05,.02,"#fff",{flat:1}).box(0,.68,-.1,1.36,.06,.74,"#f4ead2");for(let e of[-.42,.42])for(let i of[.27,-.47])n.cyl(e,.1,i,.24,.07,"#2a2320",{rx:Math.PI/2,seg:18}).add(new wn(.17,.17,.09,18),e,.27,i,"#f4ead2",{rx:Math.PI/2}).add(new wn(.05,.05,.12,10),e,.27,i,"#d63c3c",{rx:Math.PI/2});for(let e=0;e<16;e++)n.ball(-.46+e%6*.11,.79+(e/6|0)*.085,-.2+e*7%3*.1,.062,e%3?"#e8a13c":"#d98a26",{low:1});n.box(-.18,.74,-.1,.76,.34,.5,"#cfeffb",{glass:1,flat:1}),n.cyl(.42,.74,-.08,.15,.17,"#9aa5ab",{top:.18,seg:16}).cyl(.42,.9,-.08,.15,.02,"#7a3f16",{seg:16,flat:1});for(let[e,i]of[[-1,-1],[1,-1],[-1,1],[1,1]])n.box(e*.6,.74,i*.3-.1,.04,.66,.04,"#f4f1e6");for(let e=0;e<7;e++)n.box(-.63+e*.21,1.4,-.1,.21,.08,.98,e%2?"#fff":"#e2372f",{flat:1}).box(-.63+e*.21,1.26,.39,.2,.16,.03,e%2?"#fff":"#e2372f",{flat:1});n.box(0,1.48,-.1,1,.07,.6,"#ffc42e");for(let e=0;e<t;e++)n.ball(-.36+e*.18,1.62,-.1,.08,"#e8a13c",{low:1});for(let e of[-.62,.1])n.cyl(e,.07,.72,.1,.2,["#2375c9","#1f9e6d"][e>0|0],{top:.12,seg:12})},projector(n,t){n.box(0,0,0,1.8,.07,1.8,"#4f9a3c").box(0,.07,0,.86,.025,1.7,"#d8c08a");for(let r of[-.42,.42])n.box(0,.095,r,.8,.008,.035,"#fff",{flat:1});for(let r of[-.09,0,.09])n.cyl(r,.09,-.62,.022,.42,"#f3d9a0",{seg:6});n.box(0,.51,-.62,.24,.025,.03,"#d63c3c",{flat:1});let e=1.42+t*.05,i="#e9eef0",s=["#2f6fd0","#2f6fd0","#1f9e6d","#d63c3c","#ffc42e"][t-1];for(let[r,a]of[[-1,-1],[1,-1],[-1,1]])n.box(r*.84,.07,a*.84,.07,e,.07,s);n.box(0,e+.03,-.84,1.75,.06,.06,s).box(-.84,e+.03,0,.06,.06,1.75,s);for(let r=1;r<8;r++){let a=-.84+r*.21;n.box(a,.07,-.84,.014,e,.014,i,{flat:1}).box(-.84,.07,a,.014,e,.014,i,{flat:1})}for(let r=.27;r<e;r+=.2)n.box(0,r,-.84,1.68,.014,.014,i,{flat:1}).box(-.84,r,0,.014,.014,1.68,i,{flat:1});n.box(.62,.07,-.52,.34,.2,.3,"#8a552a");for(let r=0;r<3+t;r++)n.ball(.53+r%3*.09,.3+(r/3|0)*.07,-.58+r%2*.11,.055,"#c4202e",{low:1})},wall(n,t,e){let i=e||3,s=3+(t>2),r=.115,a=s*r,o=[["#b5523a","#c4634a","#a8472f"],["#a8412c","#bb5138","#963824"],["#a03a2a","#b34a36","#8c3022"],["#8f3428","#a34434","#7c2a20"],["#7f2c26","#96392f","#6d221e"]][t-1],l=["#d8c9b0","#e6dcc8","#f3ecdd","#9fb4c0","#ffd257"][t-1],c=(f,u,d,p)=>{let y=(u+d)/2,g=d-u,x=(b,T,v,w,_,m,M)=>f?n.box(0,T,b,_,w,v,m,M):n.box(b,T,0,v,w,_,m,M);x(y,0,g,a,.24,"#dccdb4",{flat:1});for(let b=0;b<s;b++)for(let T=-4;T<5;T++){let v=Math.max(u+.012,T*.33+(b%2?.165:0)+.014),w=Math.min(d-.012,T*.33+.33+(b%2?.165:0)-.014);w-v>.04&&x((v+w)/2,b*r+.008,w-v,r-.022,.29,o[(T*5+b*3+40)%3],{flat:1})}x(y,a+(p||0),g,.06,.36,l)},h=i===3||i===19?0:(i&15)===12?1:-1;if(h>=0?c(h,-.5,.5):(i&1&&c(0,0,.5),i&2&&c(0,-.5,0),i&4&&c(1,0,.5,.003),i&8&&c(1,-.5,0,.003)),h<0||i&16){for(let f=0;f<=s;f++)n.box(0,f*r,0,.4,r-.014,.4,o[f%3],{flat:1});n.box(0,0,0,.36,a+r,.36,"#dccdb4",{flat:1}).box(0,a+r,0,.48,.07,.48,l),t>2&&n.ball(0,a+r+.15,0,.1,t>4?Kn:"#f3ecdd",{low:1})}},field(n){n.box(0,0,0,5.8,.05,3.8,"#58a83c");for(let i=0;i<6;i++)i%2&&n.box(-2.4+i*.96,.05,0,.96,.005,3.6,"#66b847",{flat:1});let t="#fff",e=(i,s,r,a)=>n.box(i,.055,s,r,.01,a,t,{flat:1});e(0,1.6,5.2,.05),e(0,-1.6,5.2,.05),e(2.6,0,.05,3.2),e(-2.6,0,.05,3.2),e(0,0,.05,3.2),n.add(new Ei(.5,.55,28),0,.065,0,t,{rx:-Math.PI/2,flat:1});for(let i of[-1,1]){e(i*2.1,0,.04,1.4);for(let s of[-.5,.5])n.box(i*2.62,.05,s,.06,.72,.06,t).box(i*2.86,.05,s,.03,.5,.03,t);n.box(i*2.62,.74,0,.06,.06,1.06,t);for(let s=0;s<7;s++)n.box(i*2.86,.05,-.48+s*.16,.012,.5,.012,"#eef4f8",{flat:1});for(let s=1;s<5;s++)n.box(i*2.86,.05+s*.12,0,.012,.012,1,"#eef4f8",{flat:1})}for(let i=0;i<7;i++)n.cyl(-2.7+i*.9,.05,-1.8,.015,.9,"#eee",{seg:5}).box(-2.6+i*.9,.6,-1.8,.18,.32,.02,["#d7c8f0",Kn,"#8ec5f0"][i%3],{flat:1})},court(n){n.box(0,0,0,4.8,.06,2.8,"#2a9d8f").box(0,.06,0,4.15,.006,2.2,"#e8734a",{flat:1});let t="#ffffff",e=(i,s,r,a)=>n.box(i,.068,s,r,.008,a,t,{flat:1});e(0,1.1,4.2,.045),e(0,-1.1,4.2,.045),e(2.08,0,.045,2.2),e(-2.08,0,.045,2.2),e(0,0,.045,2.2),n.add(new Ei(.36,.405,28),0,.078,0,t,{rx:-Math.PI/2,flat:1});for(let i of[-1,1]){n.box(i*1.72,.066,0,.72,.006,.8,"#2a7fd0",{flat:1}),e(i*1.36,0,.04,.8),e(i*1.72,.4,.72,.04),e(i*1.72,-.4,.72,.04),n.add(new Ei(1,1.04,30,1,i>0?Math.PI/2:-Math.PI/2,Math.PI),i*1.98,.076,0,t,{rx:-Math.PI/2,flat:1}),n.cyl(i*2.24,.05,0,.06,1.75,"#2d3a55",{seg:8}).box(i*2.12,1.66,0,.26,.06,.06,"#2d3a55").box(i*1.99,1.5,0,.05,.62,.92,"#ffffff").box(i*1.962,1.6,0,.012,.24,.32,"#ee2f3c",{flat:1}).box(i*1.955,1.625,0,.012,.18,.25,"#ffffff",{flat:1}).box(i*2.24,.05,0,.24,.5,.24,"#ffc42e"),n.add(new Sn(.15,.022,6,18),i*1.79,1.6,0,"#ff5a1f",{rx:Math.PI/2});for(let s=0;s<9;s++){let r=s*.698;n.box(i*1.79+Math.cos(r)*.125,1.36,Math.sin(r)*.125,.014,.24,.014,"#ffffff",{flat:1})}}for(let i of[-1,0,1])n.box(i*1.1,.05,-1.27,.8,.16,.16,"#ffc42e")},garden(n){n.box(0,0,0,2.8,.05,2.8,"#4f9c3c").cyl(0,.05,.1,1.1,.03,"#c98f7a",{seg:28});for(let t=0;t<8;t++){let e=t*Math.PI/4+Math.PI/8;n.cyl(Math.cos(e)*.92,.06,.1+Math.sin(e)*.92,.03,.72,"#a3242c",{seg:6})}n.cyl(0,.06,.1,.05,1,"#a3242c",{seg:8}).cyl(0,.78,.1,1.2,.32,"#e58a8f",{top:.2,seg:8}).cyl(0,1.14,.1,.34,.14,"#d4666e",{top:.02,seg:8});for(let[t,e]of[[-.45,.55],[.45,.55],[0,-.45]])n.box(t,.22,e,.36,.04,.2,"#2b78c8").box(t,.08,e,.06,.15,.1,jr).box(t,.15,e+.19,.36,.03,.08,"#8a5a36").box(t,.15,e-.19,.36,.03,.08,"#8a5a36");for(let[t,e,i]of[[-1.05,-1.05,1.5],[1.05,-1.05,1.6],[-1.15,1.1,.8]])n.tree(t,e,i);n.bush(1.15,1.15,.18)},pool(n){n.box(0,0,0,3.8,.12,1.8,"#e6e0d0").box(-.2,.1,0,3,.04,1.2,"#35b8e0",{glass:1,flat:1});for(let t of[-.2,.2])n.box(-.2,.13,t,2.9,.02,.03,"#fff",{flat:1});for(let t=0;t<3;t++)n.box(1.6,.12,-.55+t*.55,.3,.1,.3,t%2?"#fff":fi);n.cyl(1.6,.12,.75,.02,.8,"#fff",{seg:6}).cyl(1.6,.85,.75,.4,.18,"#f08a2c",{top:.02,seg:8})},deerpark(n){let i="#9a6a3c",s="#7a5030";n.box(0,0,0,4.8,.05,3.8,"#6fae3f").box(0,.05,0,4.8-.5,.005,3.8-.5,"#7fbd49",{flat:1});for(let r of[-3.8/2+.06,3.8/2-.06])for(let a=0;a<=8;a++){let o=-2.34+a*4.68/8;if(n.box(o,.05,r,.08,.42,.08,s),a<8&&!(r>0&&a===3))for(let l of[.2,.36])n.box(o+(4.8-.12)/16,l,r,(4.8-.12)/8,.05,.04,i,{flat:1})}for(let r of[-4.8/2+.06,4.8/2-.06]){for(let a=1;a<6;a++)n.box(r,.05,-3.8/2+.06+a*(3.8-.12)/6,.08,.42,.08,s);for(let a of[.2,.36])n.box(r,a,0,.04,.05,3.8-.12,i,{flat:1})}for(let r of[-.86,-.32])n.box(r,.05,3.8/2-.06,.09,.95,.09,s);n.box(-.59,.92,3.8/2-.06,.78,.22,.07,"#f4e6c4").ball(-.59,1.03,3.8/2-.01,.07,"#c9793a",{low:1,flat:1}),n.cyl(1.45,.05,.95,.5,.03,"#cbb98c",{seg:20}).cyl(1.45,.06,.95,.42,.03,"#4fc3e0",{seg:20,glass:1,flat:1}),n.box(.7,.05,-1.45,.8,.2,.26,i).box(.7,.22,-1.45,.7,.06,.18,"#e3c34f",{flat:1});for(let r of[-1.95,-1.05])for(let a of[-1.55,-1])n.box(r,.05,a,.07,.75,.07,s);n.box(-1.5,.8,-1.27,1.2,.07,.85,"#b5542f",{rx:.14}),n.tree(2.05,-1.5,1.15).tree(-2.1,1.5,.85,"#4c9a40"),n.bush(2.1,1.55,.2).bush(-2.05,.1,.15).ball(.25,.08,1.5,.1,"#9a9a92",{low:1}).ball(.42,.07,1.42,.07,"#aaa89e",{low:1})},golf(n){n.box(0,0,0,3.8,.05,3.8,"#6cb84a").cyl(-.6,.04,-.6,1.1,.03,"#86d15c",{seg:28}).cyl(.9,.04,.8,.8,.03,"#86d15c",{seg:24}).cyl(1,.045,-.9,.45,.03,"#efdca4",{seg:18}).cyl(-.9,.045,1.1,.4,.03,"#efdca4",{seg:18});for(let[t,e]of[[-.6,-.6],[.9,.8]])n.cyl(t,.05,e,.02,1,"#fff",{seg:6}).box(t+.17,.82,e,.32,.22,.02,"#d63c3c",{flat:1});n.tree(1.5,1.6,.9).tree(-1.55,-1.6,1.1).bush(1.6,-1.6)},scaffold(n,t,e){n.box(0,0,0,t-.4,.35,e-.4,"#c9b78c");for(let i=0;i<=t;i++)for(let s of[-1,1])n.cyl(-t/2+.15+i*(t-.3)/t,0,s*(e/2-.15),.04,1.7,"#c08b3e",{seg:6});for(let i=0;i<=e;i++)for(let s of[-1,1])n.cyl(s*(t/2-.15),0,-e/2+.15+i*(e-.3)/e,.04,1.7,"#c08b3e",{seg:6});for(let i of[.6,1.2])for(let s of[-1,1])n.box(0,i,s*(e/2-.15),t-.2,.05,.1,"#d8a758").box(s*(t/2-.15),i,0,.1,.05,e-.2,"#d8a758");n.box(-.3,.35,0,.7,.3,.4,pr).cyl(t/2-.7,.35,0,.16,.3,"#8e9aa0",{seg:10})},rubble(n,t,e){for(let i=0;i<t*e*2.4;i++){let s=.18+i*.37%.3;n.box((i*.618%1-.5)*(t-.5),0,(i*.7549%1-.5)*(e-.5),s,s*.6,s*.8,["#a9a294","#8c867a","#c4bcab","#7f8a90"][i%4],{ry:i*1.3})}},cliff(n){n.taper(0,0,0,5.6,4.6,4.7,3.7,2.1,"#8a5a34").taper(.2,2.1,-.1,4.8,3.8,3.9,3,1.9,"#a06a3c").taper(.1,4,0,4.2,3.3,3.9,3,.35,"#7fae22");for(let t=0;t<7;t++)n.taper(-2.4+t*.8,0,2.05-t%2*.15,.7,.7,.35,.3,1.2+t*.7%1.5,t%2?"#7a4d2c":"#b07a48");for(let t=0;t<5;t++)n.taper(2.4,0,-1.6+t*.8,.7,.7,.3,.3,1.1+t*.9%1.6,t%2?"#b07a48":"#7a4d2c")},lighthouse(n){n.ball(0,.1,0,1.5,"#8f8a86",{low:1}).ball(1.1,0,.6,.8,"#a39d97",{low:1}).cyl(0,.8,0,.85,1.4,"#f6f2e6",{top:.74}).cyl(0,2.2,0,.74,1.3,"#c4303a",{top:.64}).cyl(0,3.5,0,.64,1.3,"#f6f2e6",{top:.55}).cyl(0,4.8,0,.85,.14,"#3a3547").cyl(0,4.94,0,.42,.7,"#ffe27a").cyl(0,5.64,0,.6,.5,"#c4303a",{top:.04})},hut(n){n.box(0,0,0,2.2,.3,1.8,"#b98a54");for(let t of[-.95,.95])for(let e of[-.75,.75])n.cyl(t,.3,e,.07,1.3,"#7a5230",{seg:6});n.box(0,.3,-.5,1.8,.9,.5,"#e07a2a").box(0,1.2,-.3,1.9,.08,.9,"#f6e2b4").taper(0,1.6,0,2.7,2.3,.4,.3,.9,"#d8a44a")},parasol(n,t){let e=["#e2446b","#2f8cff","#ffc42e","#f6f5f0"][t-1];n.cyl(0,0,0,.035,1.05,"#efe6d2",{seg:6}).cyl(0,.9,0,.62,.3,e,{top:.03,seg:8}).box(.6,.02,.25,.42,.05,.95,["#fff","#ffc42e","#35b8e0","#e2446b"][t-1])},boat(n){n.taper(0,0,0,.7,2,1,2.8,.5,"#c4303a").box(0,.5,-.3,.8,.35,1,"#f6f2e6").cyl(0,.5,.3,.04,2.1,"#7a5230",{seg:6}).taper(0,.9,.95,.05,1.1,.05,.06,1.6,"#fff6dc")},trophy(n){n.cyl(0,0,0,.34,.16,"#3a1444").cyl(0,.16,0,.07,.5,"#e6930f",{seg:8});for(let t=0;t<6;t++){let e=t*1.047;n.ball(Math.cos(e)*.27,.92+Math.sin(e)*.27,0,.17,t%2?"#ffd43b":"#ffe98a",{low:1})}n.cyl(0,.84,.06,.15,.16,"#f0862a",{seg:12}).ball(0,.92,.08,.15,"#f0862a",{low:1})},bus(n){n.box(0,.18,0,1,.5,2.7,"#1f7a4a").box(0,.68,0,.98,.42,2.66,"#25455a",{glass:1,flat:1}).box(0,1.08,0,1,.12,2.7,"#f3f6f2").box(0,.5,0,1.03,.1,2.72,Kn);for(let t of[-.5,.5])for(let e of[-.85,.85])n.add(new wn(.2,.2,.14,14),t,.2,e,"#20262a",{rz:Math.PI/2});for(let t of[-.32,.32])n.box(t,.3,1.36,.16,.1,.04,"#fff6c0",{flat:1});for(let t=0;t<5;t++)for(let e of[-.5,.5])n.box(e,.68,-1.1+t*.55,.02,.42,.07,Ye)},car(n,t){n.box(0,.12,0,.72,.28,1.5,["#d63c3c","#f2c230","#e8ebee","#2f6fb5","#4a4f57"][t-1]).box(0,.4,-.08,.62,.26,.8,"#23333d",{glass:1,flat:1}).box(0,.65,-.08,.6,.04,.72,["#d63c3c","#f2c230","#e8ebee","#2f6fb5","#4a4f57"][t-1]);for(let e of[-.35,.35])for(let i of[-.48,.48])n.add(new wn(.14,.14,.1,12),e,.14,i,"#20262a",{rz:Math.PI/2})},palm(n){n.cyl(0,0,0,.09,2.3,"#9a7a52",{top:.055,seg:7});for(let t=0;t<9;t++){let e=t*Math.PI*2/9,i=t%2?.35:.05;n.box(Math.cos(e)*.42,2.3-i*.3,-Math.sin(e)*.42,.85,.03,.2,t%2?"#3f8f3a":"#5aa845",{ry:e,rz:0,flat:1}).box(Math.cos(e)*.95,2.13-i*.5,-Math.sin(e)*.95,.4,.03,.13,"#4c9a40",{ry:e,flat:1})}n.ball(0,2.25,0,.12,"#c98a2f",{low:1})},classroom(n,t){let e=[["#e8eef6","#2f6fd0","#c9d6e6"],["#fbeedd","#c0563a","#e8d2b4"],["#e6f5ee","#1f8f86","#c4e2d4"]][t-1];n.box(0,-.2,.6,12,.2,10.4,"#8a5a3c");for(let i=0;i<12;i++)for(let s=0;s<10;s++)n.box(-5.5+i,0,-4.1+s,.97,.03,.97,(i+s)%2?"#e9d8bd":"#dcc7a6",{flat:1});n.box(0,0,-4.7,12.2,4.2,.2,e[0]).box(-6.1,0,.6,.2,4.2,10.6,e[0]).box(0,0,-4.57,12,.7,.08,e[1]).box(-5.97,0,.6,.08,.7,10.4,e[1]).box(0,4.2,-4.7,12.4,.14,.34,"#fff").box(-6.1,4.2,.6,.34,.14,10.8,"#fff"),n.box(.6,1.15,-4.55,7.3,2.5,.1,"#7a4b2c").box(.6,1,-4.45,7.3,.1,.24,"#a5693f");for(let i=0;i<4;i++)n.box(-1+i*.5,1.1,-4.42,.22,.06,.07,["#fff","#ffd43b","#ff8fb5","#fff"][i]);for(let i=0;i<3;i++){let s=-2.4+i*3;n.box(-5.96,1.3,s,.08,1.9,1.9,"#fff").box(-5.92,1.4,s,.06,1.7,1.7,"#9fd8f5",{flat:1}).box(-5.9,1.4,s,.08,1.7,.08,"#fff").box(-5.9,2.2,s,.08,.08,1.7,"#fff").box(-5.86,1.2,s,.3,.1,2.1,"#e8d2b4")}n.box(-3.7,0,-3.1,1.9,.95,.9,"#a5693f").box(-3.7,.95,-3.1,2.1,.08,1.05,"#c98a58").box(-4.2,1.03,-3.1,.3,.22,.4,"#2f6fd0").box(-3.3,1.03,-3,.4,.05,.3,"#fff").cyl(-3,1.03,-3.3,.09,.16,"#e2372f",{seg:10});for(let i=0;i<3;i++)for(let s=0;s<4;s++){let r=-3.3+s*2.2,a=-.5+i*1.75,o=a-.72;n.box(r,.78,o,1.35,.07,.62,"#c98a58").box(r,.5,o-.24,1.25,.28,.05,"#a5693f");for(let l of[-.58,.58])n.box(r+l,0,o,.07,.78,.5,"#5a6470");n.box(r,.38,a+.06,.56,.07,.5,e[1]).box(r,.45,a+.34,.56,.5,.06,e[1]);for(let l of[-.22,.22])n.box(r+l,0,a+.08,.06,.38,.42,"#5a6470");t===1?n.box(r,.85,o-.05,.5,.03,.34,"#3a3f4a").box(r,.88,o-.21,.5,.34,.03,"#3a3f4a",{rx:-.15}).box(r,.91,o-.18,.44,.27,.02,"#6fd0ff",{flat:1,rx:-.15}):t===2?n.box(r-.25,.85,o,.34,.05,.28,["#e2372f","#2f9a63","#2f6fd0"][(s+i)%3]).box(r+.2,.85,o+.04,.3,.03,.24,"#fff"):n.cyl(r-.3,.85,o,.1,.22,"#7fd8ff",{top:.05,seg:12}).cyl(r+.3,.85,o-.05,.09,.2,"#ff7aa8",{top:.05,seg:12}).box(r,.85,o+.06,.28,.03,.22,"#fff")}if(t===3){n.box(5.2,0,-3.6,1.1,1.9,.8,"#fff");for(let i=0;i<3;i++)n.cyl(4.9+i*.3,1.9,-3.6,.1,.3,["#7fd8ff","#ffd43b","#7dff9a"][i],{top:.06,seg:12})}else{n.box(5.2,0,-3.8,1.1,2.2,.6,"#a5693f");for(let i=0;i<3;i++)for(let s=0;s<6;s++)n.box(4.78+s*.17,.2+i*.68,-3.5,.13,.46,.12,["#e2372f","#2f6fd0","#ffc42e","#2f9a63","#8a35d6","#fff"][(s+i*2)%6])}},bigtree(n){n.tree(0,0,2)},bushy(n){n.bush(0,0,.5)},fence(n){n.box(0,0,0,1,.5,.14,"#e9e4d6").box(0,.5,0,1.02,.07,.2,pr)}},A1=n=>1.25+n*.1,T1={sprinkler:n=>{let t=A1(n)+.11;return[[.4,t,.38],[-.2,t,.45],[.42,t,-.35]]},bowler:()=>[[-.35,.07,.74],[.74,.07,.1]],projector:()=>[[.12,.1,-.25]],gate:()=>[[-1.2,.02,1.25],[1.2,.02,1.25]]};function Pp(n,t){if(T1[n])return T1[n](t);let e=[2,4,6,8,11][t-1],i=n==="hall",s={ab4:.1+e*.46,ab1:.08+(t+1)*.46,lab:.07+[1,2,2,3,4][t-1]*.5,hall:.08+[3,4,5,7,9][t-1]*.38,rasg:.08+[3,4,6,8,10][t-1]*.36}[n],r=s+.13;if(n==="ab4"){let a=.1+[1,2,3,4,6][t-1]*.46+.3,o=l=>[.65+Math.cos(l)*1.2,a,.75+Math.sin(l)*1.2];return[[-1.5,s+.4,.15],o(.15),o(1.45),[-1.45,s+.3,1.35],o(-1.1),o(2.7)]}return n==="ab1"?[[-1.3,r,.8],[-1.05,r,-.05],[.75,r-(t>0?.46:0),-.4],[-1.6,r,.2]]:n==="lab"?[[-.4,r+.05,.05],[2,r+.05,.05],[-2,r+.05,.05],[.9,r+.05,.1]]:i?[[1.02,r,.5],[-1.02,r,.5],[0,r,.5],[1.02,r,-.7],[-1.02,r,-.7]]:[[.95,r,.2],[-.95,r,.25],[.1,r,.25]]}var tu={};function ms(n,t=1,e=!1,i){let s=n+t+e+(i||"");if(!tu[s]){let r=new mr;Uw[n](r,t,i??e),tu[s]=r.build(),tu[s].computeBoundingBox()}return tu[s]}var Lp=(n,t,e)=>ms(n,t,!1,e),gs=(n,t,e)=>ms(n,Math.max(1,t),e).boundingBox.max.y,Fw={red:"#e0182d",purple:"#8a35d6"},R1=(n,t,e,i,s,r,a,o,l)=>[{j:"torso",g:n,parent:-1,p:[0,l.hip,0]},{j:"head",g:t,parent:0,p:[0,l.neck,0]},{j:"aL",g:e,parent:0,p:[-l.sh,l.shY,0]},{j:"aR",g:i,parent:0,p:[l.sh,l.shY,0]},{j:"eL",g:s,parent:2,p:[0,-l.arm,0]},{j:"eR",g:r,parent:3,p:[0,-l.arm,0]},{j:"tL",g:a,parent:-1,p:[-l.leg,l.hip,0]},{j:"tR",g:a,parent:-1,p:[l.leg,l.hip,0]},{j:"kL",g:o,parent:6,p:[0,-l.thigh,0]},{j:"kR",g:o,parent:7,p:[0,-l.thigh,0]}],Fn=()=>{let n=new mr;return n.ink=!0,n},yo=(n,t,e,i,s,r={})=>n.add(new cs(e,i,3,9),r.x||0,t,r.z||0,s,r),sn=(n,t=0)=>{let e=n.build();return e.translate(0,-t,0),e},tc=(n,t=14)=>new Cl(n.map(([e,i])=>new xt(e,i)),t),Ne=(n,t,e,i)=>(n.scale(t,e,i),n);function Un({shirt:n,pants:t,hair:e,skin:i="#cf9465",long:s,cap:r,bag:a,tie:o,item:l,ribbon:c,marker:h,tunic:f,jacket:u,glasses:d,old:p,big:y,tail:g,band:x,sport:b,number:T,hero:v,pads:w}){let _=s?1.02:y?1.26:1.14,m=.56,M=.98,I=Fn(),R=Fw[c],D=.118,O=u||n,L=f?"#7a3b52":"#f3f1ec",B=new Ft(e).lerp(new Ft("#6b4a3c"),.3).getStyle();if(I.add(Ne(tc([[0,-.02],[.13,-.01],[.142,.06],[.13,.15],[.148,.27],[.165,.35],[.14,.405],[.06,.435],[0,.44]]),_*1.06,1,.8),0,.54,0,O),I.add(Ne(tc([[0,-.07],[.115,-.06],[.14,0],[.138,.07],[0,.08]]),_*1.05,1,.86),0,.55,0,t),yo(I,.985,.045,.05,i),f||I.add(Ne(new Sn(.142,.014,5,16),_*1.05,.74,1),0,.615,0,"#2a1c18",{rx:Math.PI/2,flat:1}),f&&I.add(Ne(tc([[.2,0],[.205,.02],[.15,.24],[0,.25]],14),_,1,.78),0,.36,0,n).add(Ne(tc([[.204,0],[.206,.022]],14),_*1.01,1,.79),0,.362,0,"#ffe3f0",{flat:1}),u)I.box(0,.7,D+.004,.085,.27,.02,n,{flat:1,rx:-.06}).box(-.055,.8,D+.008,.03,.16,.02,u,{rz:-.25,flat:1}).box(.055,.8,D+.008,.03,.16,.02,u,{rz:.25,flat:1});else for(let G of[-1,1])I.box(G*.035,.925,.07,.06,.032,.03,f?"#ffe3f0":"#ffffff",{rz:G*.55,flat:1});if(T)for(let G of[-1,1])I.box(0,.7,G*(D+.004),.035,.15,.014,"#fff",{flat:1}).box(G*-.03,.82,G*(D+.004),.04,.03,.014,"#fff",{flat:1});if(v){let G=v.trim||"#ffc21f";v.cape&&(I.taper(0,.2,-.215,.56,.045,.36,.05,.76,v.cape,{rx:.1}).box(0,.235,-.262,.56,.035,.05,G,{flat:1,rx:.1}),{S:"111100111001111",A:"010101111101101",M:"101111111101101",P:"111101111100100"}[v.letter].split("").forEach((it,yt)=>{if(+it){let Rt=.74-(yt/3|0)*.058;I.box((1-yt%3)*.058,Rt,-.225-(.95-Rt)*.1,.06,.06,.02,G,{flat:1})}}));for(let it of[-1,1])I.ball(it*.2*(y?1.12:1),.915,0,.062,G,{low:1});I.box(0,.59,.135,.1,.06,.03,G,{flat:1})}if(o&&I.box(0,.7,D+.014,.04,.22,.016,o,{flat:1,rx:-.06}).box(0,.905,.085,.05,.036,.03,o,{flat:1}),a){I.add(new cs(.105,.13,4,10),0,.77,-.155,a).box(0,.67,-.265,.13,.1,.03,new Ft(a).multiplyScalar(.8).getStyle(),{flat:1});for(let G of[-.085,.085])I.box(G*_,.72,D-.002,.03,.21,.024,a,{flat:1,rx:-.08})}if(h==="lanyard"){for(let G of[-1,1])I.box(G*.035,.78,D+.012,.02,.15,.014,"#1565d8",{flat:1,rz:G*-.28});I.box(0,.66,D+.02,.09,.11,.016,"#fff",{flat:1}).box(0,.735,D+.024,.09,.03,.018,"#1565d8",{flat:1})}R&&I.box(0,.62,D+.008,.07,.36,.022,R,{flat:1,rz:-.62}).box(0,.62,-D-.004,.07,.36,.022,R,{flat:1,rz:.62});let W=Fn(),$=1.155;W.add(Ne(new ze(.158,18,14),.94,1.06,.98),0,$,0,i).add(Ne(new ze(.1,12,8),1.05,.8,.95),0,$-.1,.045,i).ball(0,$-.03,.158,.022,i,{low:1});for(let G of[-1,1])W.ball(G*.15,$-.02,-.005,.032,i,{low:1});for(let G of[-1,1])W.add(Ne(new ze(.034,10,8),1,1.15,.5),G*.06,$+.005,.143,"#fff",{flat:1}).add(Ne(new ze(.021,8,8),1,1.2,.5),G*.057,$+.003,.158,"#22130c",{flat:1}).box(G*.061,$+.052,.147,.062,.016,.02,p?"#8d8d8d":"#22130c",{rz:G*(s?-.08:.12),flat:1});W.box(0,$-.088,.137,.06,.014,.02,s?"#c04462":"#7a3a2a",{flat:1});for(let G of[-1,1])W.box(G*.032,$-.083,.135,.018,.014,.02,s?"#c04462":"#7a3a2a",{flat:1,rz:G*.6});let N=(G,it,yt,Rt)=>W.add(Ne(new ze(G,18,10,0,7,0,yt),.98,1.04,1.04),0,$+.012,-.014,Rt,{rx:it});if(r)N(.172,-.12,1.5,r),W.add(Ne(new wn(.13,.14,.018,16),1,1,.8),0,$+.05,.16,r,{rx:.12}).ball(0,$+.19,-.03,.02,"#fff",{low:1}).add(Ne(new ze(.12,12,8),1.15,.8,.7),0,$-.05,-.09,e);else if(s){N(.176,-.42,1.5,e),W.add(Ne(new ze(.125,14,10),1.12,1,.6),0,$-.04,-.095,e),g?W.ball(0,$+.07,-.2,.05,B,{low:1}).add(new cs(.055,.2,4,10),0,$-.08,-.235,e,{rx:.18}):W.add(Ne(new cs(.095,.07,4,12),1.2,1,.55),0,$-.125,-.12,e).add(Ne(new cs(.03,.1,3,8),1,1,.7),.045,$-.1,-.168,B,{flat:1}),W.add(new Sn(.176,.019,6,24,Math.PI),0,$+.01,-.01,x||"#ffc42e",{rx:-.22,flat:1});for(let G of[-1,1])W.add(Ne(new cs(.032,.13,3,8),1,1,1.3),G*.148,$-.07,.02,e,{rz:G*.06}).ball(G*.155,$-.1,.03,.016,Kn,{low:1,flat:1});W.add(Ne(new ze(.09,12,8),1.2,.32,.7),.035,$+.135,.062,e,{rx:.5,rz:-.3}),W.add(Ne(new ze(.09,12,6),1.15,.5,1.2),-.03,$+.155,-.05,e,{rx:-.25})}else if(N(.17,-.36,p?1.25:1.42,e),W.add(Ne(new ze(.12,12,8),1.2,.85,.62),0,$-.03,-.09,e),!p){for(let[G,it,yt,Rt]of[[-.075,.092,.042,.5],[-.01,.112,.05,.25],[.07,.095,.044,-.2]])W.add(Ne(new ze(yt,10,8),1.25,.72,1),G,$+.128,it,e,{rz:Rt,rx:.4});W.add(Ne(new ze(.09,12,6),1.2,.5,1.15),.03,$+.152,-.03,e,{rz:-.12}).add(Ne(new ze(.06,10,8),1.2,.6,1),-.06,$+.15,-.06,e,{rz:.3})}if(v){if(v.spikes)for(let[G,it,yt,Rt]of[[-.09,.06,.5,.13],[-.03,.09,.18,.17],[.04,.085,-.15,.16],[.1,.05,-.5,.12],[0,-.02,0,.15],[-.07,-.06,.35,.12],[.07,-.06,-.35,.12]])W.add(new eo(.052,Rt,7),G,$+.2,it,v.spikes===1?e:v.spikes,{rz:yt,rx:.25});if(v.band&&W.add(new Sn(.163,.02,6,24),0,$+.088,-.004,v.band,{rx:Math.PI/2-.12,flat:1}).box(0,$+.108,.165,.06,.05,.02,"#ffc21f",{flat:1}),v.shades){for(let G of[-1,1])W.box(G*.058,$-.028,.172,.1,.058,.016,"#12141c",{flat:1}).box(G*.04,$+.004,.182,.03,.012,.006,"#7fdcff",{flat:1,rz:.5});W.box(0,$+.014,.172,.2,.012,.018,"#ffc21f",{flat:1})}if(v.visor&&W.box(0,$-.022,.166,.25,.07,.03,v.visor,{flat:1}).box(-.05,$-.008,.183,.07,.014,.006,"#ffffff",{flat:1}),v.phones){W.add(new Sn(.19,.018,6,20,Math.PI),0,$+.02,0,"#22262e",{flat:1});for(let G of[-1,1])W.cyl(G*.185,$-.055,0,.055,.05,v.phones,{rz:Math.PI/2,seg:12})}if(v.crown)for(let G=0;G<5;G++){let it=(G-2)*.42;W.add(new eo(.03,.1,5),Math.sin(it)*.15,$+.16,Math.cos(it)*.13,"#ffc21f")}}if(p&&W.add(Ne(new ze(.05,10,6),1.1,.3,.5),0,$-.066,.145,"#dcdcdc",{flat:1}),d){for(let G of[-1,1])W.add(new Sn(.04,.009,6,14),G*.058,$+.003,.164,"#1d2230",{flat:1});W.box(0,$+.001,.17,.04,.01,.01,"#1d2230",{flat:1})}let H=y?1.42:s?1.16:1.3,X=(G,it,yt)=>tc([[0,.012],[G*.75,.005],[G,-.03],[(G+it)/2,-yt*.55],[it,-yt],[0,-yt-.012]].reverse(),10),K=()=>{let G=Fn();return G.add(X(.058*H,.045*H,.2),0,.012,0,b==="hoop"?i:O),b==="hoop"&&G.ball(0,-.012,0,.062*H,O,{low:1}),R&&G.cyl(0,-.12,0,.056*H,.05,R,{seg:12,flat:1}),G},ot=G=>{let it=Fn();return it.add(X(.043*H,.032*H,.17),0,.008,0,u||i).add(Ne(new ze(.06,10,8),.9,1.08,1),0,-.2,.008,i),G==="bat"&&it.cyl(0,-.42,.03,.022,.24,"#2a2320",{seg:8}).box(0,-.98,.03,.13,.58,.055,"#e6bf80").box(0,-.62,.06,.1,.08,.01,"#d63c3c",{flat:1}),G==="shield"&&it.cyl(0,-.2,.1,.26,.05,"#1c4fd6",{rx:Math.PI/2,seg:20}).cyl(0,-.2,.135,.2,.03,"#e9f1ff",{rx:Math.PI/2,seg:20,flat:1}).cyl(0,-.2,.155,.1,.03,"#ffc21f",{rx:Math.PI/2,seg:16,flat:1}),G==="staff"&&it.box(0,-.5,.045,.032,.95,.032,"#ffc21f").ball(0,.5,.045,.09,"#7dff9a",{flat:1}).add(new Sn(.12,.018,6,18),0,.5,.045,"#ffffff",{flat:1}),G==="pen"&&it.box(0,-.32,.05,.035,.26,.035,"#ffc42e",{rx:-.9}).box(0,-.33,.165,.024,.045,.024,"#222",{flat:1,rx:-.9}),G==="phone"&&it.box(0,-.28,.045,.075,.14,.02,"#15181d").box(0,-.272,.058,.06,.12,.008,"#7fd4ff",{flat:1}),G==="chalk"&&it.box(0,-.27,.045,.03,.1,.03,"#fff"),G==="whistle"&&it.box(0,-.24,.06,.2,.016,.27,"#8a5a33").box(0,-.224,.06,.17,.008,.23,"#fff",{flat:1}),G==="flag"&&it.box(0,-.4,.045,.026,1.35,.026,"#e8e2d2").box(0,.56,.26,.02,.36,.44,Kn).box(0,.68,.26,.024,.1,.44,"#1f9e4a",{flat:1}),it},Et=Fn().add(X(.078*H,.056*H,.26),0,.01,0,t),Zt=Fn().add(X(.057*H,.042*H,.23),0,.008,0,b?i:t);return b&&(Zt.cyl(0,-.225,0,.05*H,b==="foot"?.15:.07,b==="foot"?n:"#ffffff",{top:.056*H,seg:10}),Et.cyl(0,-.2,0,.088*H,.13,t,{top:.08*H,seg:10})),Zt.add(Ne(new ze(.084,12,8),.86,.72,1.42),0,-.25,.036,L).box(0,-.306,.036,.128,.026,.22,f?"#4d2434":"#3b3f48",{flat:1}),w&&Zt.box(0,-.21,.06,.13,.25,.05,"#ffffff").box(0,-.1,.09,.12,.02,.02,"#2f6fd0",{flat:1}),R1(sn(I,m),sn(W,M),sn(K()),sn(K()),sn(ot()),sn(ot(l)),sn(Et),sn(Zt),{hip:m,neck:M-m,sh:.182*_,shY:.9-m,arm:.2,leg:.088,thigh:.26})}var Ow={},zw=n=>{let t=n?"#f5b921":"#e4e0d4",e="#ff8a1f",i=Fn();i.taper(0,.5,0,.56,.42,.84,.54,.62,t).box(0,.42,0,.42,.14,.36,"#22282e").box(0,.54,.255,.56,.5,.05,"#0b7f8c",{rx:.1}).box(.02,.7,.3,.24,.17,.04,"#c3cbd0",{rx:.1}).box(-.2,.58,.285,.12,.12,.05,"#1c1f24",{flat:1,rx:.1}).box(.22,.58,.285,.1,.1,.05,"#1c1f24",{flat:1,rx:.1});for(let h=0;h<7;h++)i.box(-.24+h*.08,.98,.325,.045,.05,.04,"#16181c",{flat:1});i.box(-.2,.78,.31,.05,.05,.03,"#4cff6a",{flat:1}).box(-.2,.88,.32,.05,.05,.03,"#ff4b3a",{flat:1}).box(0,.55,-.34,.54,.5,.2,"#33404a").box(0,.68,-.45,.38,.1,.03,e,{flat:1});for(let h of[-.17,.17])i.cyl(h,1.02,-.34,.05,.26,"#444c52",{seg:10});for(let h of[-1,1])i.ball(h*.46,1.02,0,.2,e);let r=Fn();r.cyl(0,1.1,0,.11,.1,"#444").box(0,1.18,.02,.56,.3,.38,t).box(0,1.44,-.02,.4,.05,.28,e);for(let h of[-.14,.14])r.cyl(h,1.27,.23,.11,.1,"#d5dbde",{rx:Math.PI/2,seg:16}).cyl(h,1.27,.28,.075,.05,"#22e6ff",{rx:Math.PI/2,seg:16,flat:1});r.cyl(.2,1.48,0,.02,.26,"#777",{seg:6}).ball(.2,1.77,0,.06,"#ff4b3a",{low:1}).box(0,1.2,.215,.3,.03,.02,"#1c1f24",{flat:1});let a=()=>yo(Fn(),-.12,.09,.16,"#6d7a83"),o=()=>yo(Fn(),-.06,.11,.1,"#33404a").box(0,-.42,.02,.34,.28,.36,t).box(0,-.35,.02,.36,.08,.38,e,{flat:1}).box(-.1,-.5,.12,.1,.12,.14,"#33404a").box(.1,-.5,.12,.1,.12,.14,"#33404a"),l=yo(Fn(),-.08,.11,.08,"#33404a"),c=yo(Fn(),-.03,.1,.06,"#6d7a83").box(0,-.21,.05,.3,.15,.48,"#22282e").box(0,-.15,.29,.24,.08,.03,e,{flat:1});return R1(sn(i,.42),sn(r,1.1),sn(a()),sn(a()),sn(o()),sn(o()),sn(l),sn(c),{hip:.42,neck:.68,sh:.5,shY:.56,arm:.27,leg:.19,thigh:.2})},Ip=({coat:n="#c9793a",horns:t,scarf:e,gold:i})=>{let s=Fn(),r=Fn(),a="#f6e3c3",o="#5a3622",l=(f,u,d,p,y,g,x,b,T,v={})=>f.add(Ne(new ze(y,12,9),g,x,b),u,d,p,T,v);l(s,0,.62,0,.2,.86,.95,1.75,n),l(s,0,.66,.22,.17,.88,1.05,1,n),l(s,0,.53,0,.16,.84,.8,1.75,a),l(s,0,.7,-.37,.07,.8,1.2,.8,a,{rx:-.5});for(let f of[-1,1])for(let u=0;u<7;u++)s.ball(f*(.13+u%2*.018),.7-u%2*.085,-.24+u*.075,.021,"#fff6e6",{low:1,flat:1});r.cyl(0,0,.06,.1,.36,n,{top:.07,seg:10,rx:.42}),l(r,0,.02,.03,.11,1,1,1,n),l(r,0,.4,.2,.105,.95,.95,1.2,n),l(r,0,.365,.32,.066,.92,.85,1.25,a),r.ball(0,.385,.4,.026,"#2a1a14",{low:1,flat:1});for(let f of[-1,1])if(l(r,f*.15,.47,.13,.06,1.5,.75,.4,n,{rz:f*.45}),r.ball(f*.083,.43,.26,.024,"#1d1210",{low:1,flat:1}).ball(f*.092,.437,.272,.008,"#ffffff",{low:1,flat:1}),t){let u=i?"#ffc42e":"#8a6a48";r.cyl(f*.1,.48,.13,.022,.3,u,{top:.016,seg:7,rz:-f*.5,rx:-.25}).cyl(f*.19,.7,.1,.017,.24,u,{top:.008,seg:7,rz:f*.12,rx:.1}).cyl(f*.13,.6,.19,.015,.16,u,{top:.006,seg:6,rx:.75}).cyl(f*.23,.72,.04,.014,.16,u,{top:.006,seg:6,rz:-f*.5,rx:-.5})}e&&r.add(new Sn(.105,.034,7,16),0,.11,.08,e,{rx:Math.PI/2+.42}).ball(0,.06,.2,.042,"#ffd84a");let c=()=>yo(Fn(),.3,.043,.24,n).box(0,0,.012,.082,.085,.1,o),h=sn(c(),.46);return[{j:"",g:sn(s),parent:-1,p:[0,0,0]},{j:"head",g:sn(r),parent:0,p:[0,.68,.3]},...[[-1,1,"tL"],[1,1,"tR"],[1,-1,"tL"],[-1,-1,"tR"]].map(([f,u,d])=>({j:d,g:h,parent:0,p:[f*.095,.5,u*.22]}))]},kw=n=>{let t=Fn(),e=n?"#f5b921":"#f3f5f5";t.box(0,-.09,0,.36,.17,.48,e).box(0,.07,0,.24,.04,.3,"#0b7f8c").box(0,.1,0,.1,.03,.1,"#1c1f24",{flat:1}).ball(0,-.1,.23,.1,"#1f8fbf").ball(0,-.1,.3,.05,"#ff3b30",{low:1,flat:1}).box(0,-.27,-.02,.2,.14,.2,"#ff8a1f").box(0,.02,0,1.02,.06,.09,jr,{ry:.78}).box(0,.02,0,1.02,.06,.09,jr,{ry:-.78});for(let s of[-.36,.36])t.box(s,-.08,.36,.07,.08,.07,"#4cff6a",{flat:1}).box(s,-.08,-.36,.07,.08,.07,"#ff4b3a",{flat:1}),t.box(s*.5,-.33,0,.03,.22,.03,jr).box(s*.5,-.35,0,.04,.03,.42,jr);let i=new mr().box(0,0,0,.56,.02,.06,"#8fa0a8",{flat:1}).box(0,0,0,.06,.02,.56,"#8fa0a8",{flat:1}).build();return[{j:"fly",g:sn(t),parent:-1,p:[0,0,0]},...[[-.36,-.36],[.36,-.36],[-.36,.36],[.36,.36]].map(([s,r],a)=>({j:a%3?"spin":"spun",g:i,parent:0,p:[s,.09,r]}))]},$i="#3a261b",E1={student_m:[{big:1,shirt:"#12b886",pants:"#28488c",hair:$i,bag:"#e2577d"},{shirt:"#f2efe4",jacket:"#174f8f",pants:"#22262e",bag:"#22262e"}],student_f:[{shirt:"#ec5a9a",pants:"#f0e3ee",hair:"#4a2d1e",long:1,tail:1,tunic:1,item:"pen"},{shirt:"#a3216a",pants:"#2b2036",bag:"#ffc42e"}],associate:[{big:1,shirt:"#f6f5ee",pants:"#2a2f3a",hair:$i},{shirt:"#ffe9ea",cap:"#d9283a"}],ta:[{shirt:"#dfe6f5",pants:"#3a3550",hair:"#4a2d1e",glasses:1,item:"chalk"},{jacket:"#4a3b78"}],cr:[{shirt:"#ffb21f",pants:"#22335c",hair:$i,item:"phone",bag:"#22335c"},{shirt:"#ff8a1f",tie:"#22335c"}],antor:[{hero:{cape:"#0f8f86",letter:"A",trim:"#7dffe6",visor:"#22e6d0",phones:"#22d3b8",spikes:1},shirt:"#22d3b8",jacket:"#233043",pants:"#1a2230",hair:"#17100c",item:"phone"}],mishal:[{hero:{cape:"#ffffff",letter:"M",trim:"#ff6a00",band:"#ffffff",spikes:"#3a1c0e"},shirt:"#ff7a1a",pants:"#ffffff",hair:"#3a1c0e",sport:"foot",number:1}],sohan:[{big:1,hero:{cape:"#1c4fd6",letter:"S",trim:"#e9f1ff",band:"#1c4fd6"},shirt:"#8fa6bf",jacket:"#5d7390",pants:"#26385a",hair:"#120c0a",item:"shield"}],mysha:[{long:1,band:"#ff6fb5",hero:{cape:"#ff5fae",letter:"M",trim:"#ffffff",crown:1},shirt:"#ffb3d9",jacket:"#ffffff",pants:"#7a2f8f",hair:"#2a1410",item:"staff"}],protoy:[{hero:{cape:"#6a1fd0",letter:"P",trim:"#ffe14a",visor:"#ffe14a",spikes:"#8f5bff"},shirt:"#ffe14a",jacket:"#3b1a78",pants:"#1d1238",hair:"#22123f"}],shadman:[{big:1,hero:{cape:"#d81f2f",letter:"S",band:"#d81f2f",spikes:1,shades:1},shirt:"#f4f4f4",jacket:"#1c1f2e",pants:"#1c1f2e",hair:"#1d130e"}],captain:[{big:1,shirt:"#2375c9",pants:"#22262e",hair:$i,tie:Kn,item:"flag"}],faculty:[{shirt:"#fff",jacket:"#6d4a2f",pants:"#4a3a2c",hair:"#c9c9c9",tie:"#9c1c2e",glasses:1,old:1,item:"whistle"}]},zs=(n,t=1)=>t>1&&_e[n].tiers.length>1?n+t:n,eu={s0:()=>Un({shirt:"#ff5a36",pants:"#2c4f94",hair:$i,bag:"#444"}),s1:()=>Un({shirt:"#e8368f",pants:"#3b4a8c",hair:"#432618",long:1,band:"#ffd43b"}),s2:()=>Un({shirt:"#2f9bff",pants:"#343a4a",hair:$i}),s3:()=>Un({shirt:"#ffb81c",pants:"#6a3fa0",hair:"#432618",long:1,band:"#ff4d6d",bag:"#2375c9"}),snap0:()=>Un({shirt:"#2f9bff",pants:"#343a4a",hair:$i,item:"phone"}),snap1:()=>Un({shirt:"#ffb81c",pants:"#6a3fa0",hair:"#432618",long:1,band:"#ff4d6d",item:"phone"}),deer0:()=>Ip({}),deer1:()=>Ip({coat:"#d8904a"}),guard:()=>Un({big:1,shirt:"#3f74b8",pants:"#1d2740",cap:"#1d2740",hair:"#241812",tie:"#1d2740"}),vendor:()=>Un({big:1,shirt:"#ffffff",jacket:"#1f9e6d",pants:"#5a3a86",cap:"#f4ead2",hair:"#241812"}),batsman:()=>Un({big:1,shirt:"#f7f5ee",pants:"#f7f5ee",cap:"#1f4fb0",hair:"#241812",item:"bat",pads:1}),foot0:()=>Un({shirt:"#ffcc1a",pants:"#1f9e4a",hair:$i,sport:"foot",number:1}),foot1:()=>Un({shirt:"#ee2f3c",pants:"#ffffff",hair:"#241812",sport:"foot",number:1}),keep0:()=>Un({big:1,shirt:"#2fd0c8",pants:"#22262e",hair:$i,sport:"foot",number:1}),keep1:()=>Un({big:1,shirt:"#a35bff",pants:"#22262e",hair:$i,sport:"foot",number:1}),hoop0:()=>Un({big:1,shirt:"#1f6bff",pants:"#1f6bff",hair:"#241812",sport:"hoop",number:1}),hoop1:()=>Un({big:1,shirt:"#ff7a1a",pants:"#ff7a1a",hair:$i,sport:"hoop",number:1})};for(let n in _e)_e[n].tiers.forEach((t,e)=>eu[zs(n,e+1)]=()=>n==="danish"?Ip({coat:"#c06a2e",horns:1,scarf:"#d8262f",gold:e>4}):n==="robot"?zw(t.marker):n==="drone"?kw(t.marker):Un({...E1[n][0],...e?E1[n][1]:{},ribbon:_e[n].ribbon,marker:t.marker}));function Dp(n){return Ow[n]||=eu[n]()}var Tt=Ut.GRID,Ue=Tt/2,cu=11,hu=Tt+cu*2,$n=z,ac=matchMedia("(prefers-reduced-motion: reduce)").matches,dn=new Jl({canvas:document.getElementById("view"),antialias:!0,powerPreference:"high-performance"});dn.toneMapping=ho;dn.toneMappingExposure=1;dn.shadowMap.enabled=!0;dn.shadowMap.type=Wr;dn.shadowMap.autoUpdate=!1;var jt=new Br;jt.background=new Ft("#a9d8ee");jt.fog=new pl("#a9d8ee",95,190);var Yi=new Dn(26,1,5,260);{let n=new Br,t=new ze(10,24,16),e=t.attributes.position,i=new Float32Array(e.count*3),s=new Ft("#5f9a54"),r=new Ft("#ffffff"),a=new Ft("#4a9be0"),o=new Ft;for(let c=0;c<e.count;c++){let h=e.getY(c)/10;h<0?o.copy(s):h<.3?o.copy(r):o.lerpColors(r,a,(h-.3)/.7),o.toArray(i,c*3)}t.setAttribute("color",new ln(i,3)),n.add(new ie(t,new cn({vertexColors:!0,side:gn})));let l=new mo(dn);jt.environment=l.fromScene(n,.03).texture,jt.environmentIntensity=.35,l.dispose()}var su=new ro("#dcecff","#8f9a78",1.5);jt.add(su);var ui=new ao("#fff0d2",2.7);ui.position.set(Ue-20,31.8,Ue+17.6);ui.target.position.set(Ue,0,Ue);jt.add(ui,ui.target);ui.castShadow=!0;var jp=Math.min(innerWidth,innerHeight)<600;ui.shadow.mapSize.setScalar(jp?2048:4096);Object.assign(ui.shadow.camera,{left:-Tt*.97,right:Tt*.97,top:Tt*.91,bottom:-Tt*.91,near:1,far:100});ui.shadow.bias=-4e-4;ui.shadow.normalBias=.035;ui.shadow.radius=3.5;ui.shadow.intensity=.72;var ca=new Gn({vertexColors:!0,roughness:.82}),pu=new Gn({vertexColors:!0,roughness:.12,metalness:.35,envMapIntensity:3}),Qp={value:0};pu.onBeforeCompile=n=>{n.uniforms.uNight=Qp,n.vertexShader=`varying vec3 vCell;
`+n.vertexShader.replace("#include <project_vertex>",`#include <project_vertex>
 vCell = (modelMatrix * vec4(position, 1.)).xyz - normalize(mat3(modelMatrix) * normal) * .08;`),n.fragmentShader=`uniform float uNight; varying vec3 vCell;
`+n.fragmentShader.replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
  if (uNight > 0.) { vec3 q = floor(vCell * vec3(1.9, 2.17, 1.9) + .13); float r = fract(sin(dot(q, vec3(12.99, 78.23, 37.72))) * 43758.55), lit = step(.42, r) * smoothstep(r * .5, r * .5 + .3, uNight), pale = smoothstep(.16, .4, max(vColor.r, max(vColor.g, vColor.b)));
    totalEmissiveRadiance += mix(mix(vec3(1., .62, .24), vec3(1., .8, .5), fract(r * 7.)) * lit * .85, vColor.rgb * .22 * uNight, pale); }`)};var tm=ca.clone(),em=pu.clone();tm.emissive.set("#ff5a3c");em.emissive.set("#ff5a3c");tm.emissiveIntensity=em.emissiveIntensity=.35;var xs={uPx:{value:2},uRes:{value:new xt(1,1)},uT:{value:0}},N1=n=>new ci({side:gn,uniforms:xs,vertexShader:`attribute vec3 aO; attribute vec3 color; varying vec3 vK; uniform float uPx, uT; uniform vec2 uRes; void main() { vK = color; vec3 q = position; vec4 p = vec4(q, 1.), n = vec4(aO, 0.);
  #ifdef USE_INSTANCING
  ${n?"float s = max(0., q.y - .6) * .035; p.x += sin(uT * 1.3 + instanceMatrix[3].x + instanceMatrix[3].z) * s; p.z += cos(uT * 1.1 + instanceMatrix[3].z) * s;":""} p = instanceMatrix * p; n = instanceMatrix * n;
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * p; vec2 d = (projectionMatrix * modelViewMatrix * n).xy * uRes; float l = length(d); if (l > .0001) gl_Position.xy += d / l * min(1., length(aO)) * uPx * 2. / uRes * gl_Position.w; }`,fragmentShader:"varying vec3 vK; void main() { gl_FragColor = vec4(sqrt(vK * .1 + vec3(.004, .004, .008)), 1.); }"}),la=N1(!1),Bw=N1(!0),oc=[ca,pu],Hw=[tm,em],kp=new Gn({vertexColors:!0,transparent:!0,opacity:.8}),C1=new Gn({color:"#ff5b4a",transparent:!0,opacity:.75}),mu=(n,t=n)=>{let e=document.createElement("canvas");return e.width=n,e.height=t,e};{let n=mu(1024),t=n.getContext("2d"),e=ws(9),i=1024,s=(o,l,c,h)=>{for(let f of[0,i,-i])for(let u of[0,i,-i])o+f>-c&&o+f<i+c&&l+u>-c&&l+u<i+c&&h(o+f,l+u)};t.fillStyle="#8cc34e",t.fillRect(0,0,i,i);for(let o=0;o<46;o++){let l=110+e()*190;s(e()*i,e()*i,l,(c,h)=>{let f=t.createRadialGradient(c,h,0,c,h,l);f.addColorStop(0,o%2?"rgba(166,214,100,.3)":"rgba(112,170,62,.22)"),f.addColorStop(1,"rgba(0,0,0,0)"),t.fillStyle=f,t.fillRect(c-l,h-l,l*2,l*2)})}t.lineCap="round";for(let o=0;o<520;o++){let l=e()*i,c=e()*i,h=2+(e()*3|0);t.strokeStyle=o%2?"rgba(88,140,46,.3)":"rgba(168,212,104,.26)",t.lineWidth=1.8;for(let f=0;f<h;f++){let u=l+(e()-.5)*18,d=c+(e()-.5)*8,p=5+e()*6,y=(e()-.5)*4;s(u,d,14,(g,x)=>{t.beginPath(),t.moveTo(g,x),t.lineTo(g+y,x-p),t.stroke()})}}let r=new Ls(n);r.colorSpace=Mn,r.wrapS=r.wrapT=Xa,r.repeat.setScalar(38),r.anisotropy=8;let a=new ie(new li(420,420),new Gn({map:r,roughness:1}));a.rotation.x=-Math.PI/2,a.position.set(Ue,0,Ue),a.receiveShadow=!0,jt.add(a)}var Qr=jp?1792:3072,U1=mu(Qr),lt=U1.getContext("2d"),gu=new Ls(U1);gu.colorSpace=Mn;gu.anisotropy=dn.capabilities.getMaxAnisotropy();{let n=new ie(new li(hu,hu),new Gn({map:gu,transparent:!0,roughness:.95,depthWrite:!1}));n.rotation.x=-Math.PI/2,n.position.set(Ue,.015,Ue),n.receiveShadow=!0,n.renderOrder=-1,jt.add(n)}var Ri=Tt+7.5,I1=4.6;function P1(n,t){let e=n(-I1),i=n(Tt+I1),s=3*t;lt.moveTo(e,n(Ri)),lt.lineTo(e,e+s),lt.arcTo(e,e,e+s,e,s),lt.lineTo(i-s,e),lt.arcTo(i,e,i,e+s,s),lt.lineTo(i,n(Ri))}var qi=[];function xu(n,t=!0){let e=n.filter(v=>v.type!=="wall"),i=Tt*Tt,s=new Uint8Array(i),r=new Uint8Array(i),a=(v,w)=>v>=0&&w>=0&&v<Tt&&w<Tt?w*Tt+v:-1;for(let v of n){let w=Ut.buildings[v.type];for(let _=v.x;_<v.x+w.w;_++)for(let m=v.y;m<v.y+w.d;m++)s[m*Tt+_]=v.type==="wall"||v.type==="gate"&&(_-v.x===1||_-v.x===5)?2:1}for(let v of e){let w=Ut.buildings[v.type];if(!w.def)for(let _=v.x-1;_<=v.x+w.w;_++)for(let m=v.y-1;m<=v.y+w.d;m++){let M=a(_,m);M>=0&&!s[M]&&(r[M]=1)}}let o=(v,w)=>{let _=new Int32Array(i).fill(-2),m=v.slice();m.forEach(M=>_[M]=-1);for(let M=0;M<m.length;M++){let I=m[M];if(w(I)){for(let O=I;O>=0;O=_[O])r[O]=1;return}let R=I%Tt,D=I/Tt|0;for(let[O,L]of[[1,0],[-1,0],[0,1],[0,-1]]){let B=a(R+O,D+L);B>=0&&_[B]===-2&&s[B]!==1&&(_[B]=I,m.push(B))}}},l=e.find(v=>v.type==="ab4");if(l){let v=()=>{let _=new Set,m=[a(l.x-1,l.y-1)];for(_.add(m[0]);m.length;){let M=m.pop(),I=M%Tt,R=M/Tt|0;for(let[D,O]of[[1,0],[-1,0],[0,1],[0,-1]]){let L=a(I+D,R+O);L>=0&&r[L]&&!_.has(L)&&(_.add(L),m.push(L))}}return _},w=n.find(_=>_.type==="gate"&&_.y>l.y);if(t&&w){let _=a(Ue|0,Tt-1),m=O=>O>=0&&!s[O],M=w.y+2;for(let O of[1,5])for(let L=w.y-1;L<=M;L++){let B=a(w.x+O,L);B>=0&&s[B]!==1&&(r[B]=1)}for(let O of[w.y-1,M]){let L=[1,2,3,4,5].map(B=>a(w.x+B,O));L.every(m)&&L.forEach(B=>r[B]=1)}let I=a(w.x+1,M),R=a(w.x+1,w.y-1),D=v();m(_)&&m(I)&&o([_],O=>O===I),m(R)&&!D.has(R)&&o([R],O=>D.has(O)&&O!==R)}else if(t){let _=a(Ue|0,Tt-1);if(!s[_]){let m=v();o([_],M=>m.has(M))}}for(let _ of e){if(Ut.buildings[_.type].def)continue;let m=v(),M=[a(_.x-1,_.y-1),a(_.x,_.y-1),a(_.x-1,_.y)].find(I=>I>=0&&r[I]);M!==void 0&&!m.has(M)&&o([M],I=>m.has(I))}}qi=[];for(let v=0;v<i;v++)r[v]&&qi.push(v);let c=Qr/hu,h=v=>(v+cu)*c;lt.clearRect(0,0,Qr,Qr),lt.lineCap=lt.lineJoin="round";let f=(v,w)=>{lt.strokeStyle=w,lt.lineWidth=v*c,lt.beginPath(),lt.moveTo(0,h(Ri)),lt.lineTo(Qr,h(Ri)),P1(h,c),t&&(lt.moveTo(h((Ue|0)+.5),h(Tt-.5)),lt.lineTo(h((Ue|0)+.5),h(Ri))),lt.stroke()},u=(v,w)=>v>=0&&w>=0&&v<Tt&&w<Tt&&r[w*Tt+v],d=(v,w)=>{lt.strokeStyle=w,lt.lineWidth=v*c,lt.beginPath();for(let m of qi){let M=m%Tt,I=m/Tt|0,R=h(M+.5),D=h(I+.5);lt.moveTo(R,D),lt.lineTo(R+.01,D),u(M+1,I)&&(lt.moveTo(R,D),lt.lineTo(h(M+1.5),D)),u(M,I+1)&&(lt.moveTo(R,D),lt.lineTo(R,h(I+1.5)))}lt.stroke(),lt.fillStyle=w;let _=(1-v)/2;for(let m of qi){let M=m%Tt,I=m/Tt|0;u(M+1,I)&&u(M,I+1)&&u(M+1,I+1)&&lt.fillRect(h(M+_),h(I+_),(2-2*_)*c,(2-2*_)*c)}},p=[];for(let v=0;v<Tt;v++)for(let w=0;w<Tt;w++)if(!u(v,w))for(let _ of[-1,1])for(let m of[-1,1])u(v-_,w)&&u(v,w-m)&&u(v-_,w-m)&&p.push([v+.5-_*.5,w+.5-m*.5,_,m]);let y=(v,w,_)=>{f(_,w),d(v,w);let m=(1-v)/2,M=.3;lt.fillStyle=w;for(let[I,R,D,O]of p){let L=h(I-m*D),B=h(R-m*O);lt.beginPath(),lt.moveTo(L,B),lt.lineTo(h(I+M*D),B),lt.arcTo(L,B,L,h(R+M*O),(M+m)*c),lt.closePath(),lt.fill()}},g="#545a63";y(1.12,"rgba(48,78,26,.28)",3.3),y(1.01,"#a9a79c",3.05),y(.985,"#dedbd0",3.02),y(.885,"#3f444c",2.88),y(.86,g,2.84);let x=ws(5);for(let v of qi){let w=h(v%Tt+.5),_=h((v/Tt|0)+.5);for(let m=0;m<3;m++)lt.fillStyle=x()>.5?"rgba(20,14,32,.16)":"rgba(120,108,140,.1)",lt.beginPath(),lt.ellipse(w+(x()-.5)*.5*c,_+(x()-.5)*.5*c,(.06+x()*.14)*c,(.03+x()*.07)*c,x()*3,0,7),lt.fill()}lt.strokeStyle="#efe9da",lt.lineCap="butt",lt.lineWidth=.07*c,lt.setLineDash([.4*c,.32*c]),lt.beginPath(),lt.moveTo(0,h(Ri)),lt.lineTo(Qr,h(Ri)),P1(h,c),lt.stroke(),lt.setLineDash([]),lt.lineWidth=.042*c;let b=(v,w)=>!!u(v+1,w)+!!u(v-1,w)+!!u(v,w+1)+!!u(v,w-1),T="rgba(232,228,222,.88)";for(let v of qi){let w=v%Tt,_=v/Tt|0,m=u(w+1,_)&&u(w-1,_),M=u(w,_+1)&&u(w,_-1),I=h(w+.5),R=h(_+.5),D=b(w,_);if(lt.fillStyle=lt.strokeStyle=T,D===4&&![[1,1],[1,-1],[-1,1],[-1,-1]].some(([L,B])=>u(w+L,_+B))){lt.save(),lt.beginPath(),lt.rect(I-.36*c,R-.36*c,.72*c,.72*c),lt.clip(),lt.lineWidth=.05*c,lt.strokeRect(I-.34*c,R-.34*c,.68*c,.68*c),lt.beginPath();for(let L=-4;L<=4;L++)lt.moveTo(I+(L*.17-.36)*c,R+.36*c),lt.lineTo(I+(L*.17+.36)*c,R-.36*c);lt.stroke(),lt.restore();continue}if(D!==2)continue;if(m?b(w+1,_)>2||b(w-1,_)>2:M&&(b(w,_+1)>2||b(w,_-1)>2))for(let L=-2;L<=2;L++)m?lt.fillRect(I-.17*c,R+(L*.15-.045)*c,.34*c,.09*c):lt.fillRect(I+(L*.15-.045)*c,R-.17*c,.09*c,.34*c);else if(m||M){lt.beginPath();for(let L of[-.25,.25])m?(lt.moveTo(I+(L-.13)*c,R),lt.lineTo(I+(L+.13)*c,R)):(lt.moveTo(I,R+(L-.13)*c),lt.lineTo(I,R+(L+.13)*c));lt.stroke()}}for(let v of n){let w=Ut.buildings[v.type],_=h(v.x),m=h(v.y),M=w.w*c,I=w.d*c;if(v.type==="wall"){lt.fillStyle="rgba(60,50,30,.3)",lt.fillRect(_-2,m-2,M+4,I+4);continue}if(v.type!=="gate"){lt.fillStyle="#8f8b7e",lt.beginPath(),lt.roundRect(_-.02*c,m-.02*c,M+.04*c,I+.04*c,.24*c),lt.fill(),lt.fillStyle="#e4dfd0",lt.beginPath(),lt.roundRect(_+.02*c,m+.02*c,M-.04*c,I-.04*c,.22*c),lt.fill(),lt.strokeStyle="rgba(120,112,96,.28)",lt.lineWidth=2,lt.beginPath();for(let R=.5;R<w.w;R+=.5)lt.moveTo(_+R*c,m+4),lt.lineTo(_+R*c,m+I-4);for(let R=.5;R<w.d;R+=.5)lt.moveTo(_+4,m+R*c),lt.lineTo(_+M-4,m+R*c);lt.stroke()}}Gw(n),Ww((v,w)=>!u(v,w)&&!s[w*Tt+v]),gu.needsUpdate=!0}var F1=[],O1=260,bo=(()=>{let n=mu(128),t=n.getContext("2d"),e=t.createRadialGradient(64,64,0,64,64,64);[[0,.9],[.25,.62],[.55,.24],[.8,.06],[1,0]].forEach(([s,r])=>e.addColorStop(s,`rgba(255,255,255,${r})`)),t.fillStyle="#000",t.fillRect(0,0,128,128),t.fillStyle=e,t.fillRect(0,0,128,128);let i=new Ti(new li(2,2).rotateX(-Math.PI/2),new cn({map:new Ls(n),color:"#ffb35c",transparent:!0,depthWrite:!1,blending:Xr,fog:!1}),O1);return i.frustumCulled=!1,i.visible=!1,i.count=0,jt.add(i),i})();function Gw(n){let t=[...F1];for(let e of n){let i=Ut.buildings[e.type];i.def||e.type==="wall"||!e.lvl||t.push([e.x+i.w/2,e.y+i.d,Math.max(i.w,i.d)*.62])}bo.count=Math.min(O1,t.length);for(let e=0;e<bo.count;e++){let[i,s,r]=t[e];bo.setMatrixAt(e,new fe().makeScale(r,1,r).setPosition(i,.05,s))}bo.instanceMatrix.needsUpdate=!0}var z1={sky:"#a9d8ee",top:"#dcecff",low:"#8f9a78",sun:"#fff0d2"},k1={sky:"#1b2450",top:"#93a8f0",low:"#46527c",sun:"#b4c6ff"},B1={sky:"#f0a27a",top:"#ffd9c4",low:"#8f8078",sun:"#ff9d57"};for(let n of[z1,k1,B1])for(let t in n)n[t]=new Ft(n[t]);var L1=jt.background,Np=0;function nm(n){if(n===Np||Math.abs(n-Np)<.002&&n>0&&n<1)return;Np=n;let t=4*n*(1-n)*.7,e=(s,r)=>s.lerpColors(z1[r],k1[r],n).lerp(B1[r],t);e(L1,"sky"),jt.fog.color.copy(L1),e(su.color,"top"),e(su.groundColor,"low"),e(ui.color,"sun"),su.intensity=1.5-n*.45,ui.intensity=2.7-n*1.75,jt.environmentIntensity=.35-n*.24,Qp.value=n;let i=Math.max(0,(n-.35)/.65);bo.visible=i>0,bo.material.opacity=i*.55}var H1={value:0},G1=ca.clone();G1.onBeforeCompile=n=>{n.uniforms.uT=H1,n.uniforms.uNight=Qp,n.fragmentShader=`uniform float uNight;
`+n.fragmentShader.replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
 if (distance(vColor.rgb, vec3(1., .815, .392)) < .05) totalEmissiveRadiance += vec3(1., .72, .36) * uNight * 1.6;`),n.vertexShader=`uniform float uT;
`+n.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
#ifdef USE_INSTANCING
 float sway = max(0., position.y - .6) * .035; transformed.x += sin(uT * 1.3 + instanceMatrix[3].x + instanceMatrix[3].z) * sway; transformed.z += cos(uT * 1.1 + instanceMatrix[3].z) * sway;
#endif`)};var Ci=new fe,fA=new fe,Hs=new qn,Gs=new $n,Vs=new $n,yu=new $n(0,1,0),Vw=new $n(1,0,0),ks=new Ft;function Ai(n,t,e=1){let i=new Ti(ms(n,e),G1,t.length);return t.forEach(([s,r,a,o,l=0],c)=>i.setMatrixAt(c,Ci.compose(Gs.set(s,l,r),Hs.setFromAxisAngle(yu,o),Vs.setScalar(a)))),i.castShadow=i.receiveShadow=!0,i.frustumCulled=!1,jt.add(i),(n!=="bigtree"||!jp)&&V1(i,Bw),i}function V1(n,t=la){let e=new Ti(n.geometry,t,n.instanceMatrix.count);return e.instanceMatrix=n.instanceMatrix,e.frustumCulled=!1,e.count=n.count,jt.add(e),e}var Up=null;function Ww(n){if(!Up){let t=ws(41);Up=Object.entries({rocks:12,bushy:26,tuft:90}).map(([i,s])=>{let r=Array.from({length:s},()=>[1+t()*(Tt-2),1+t()*(Tt-2),i==="bushy"?.32+t()*.3:.65+t()*.6,t()*6]),a=Ai(i,r);return{t:i,spots:r,m:a}})}for(let{t,spots:e,m:i}of Up)e.forEach(([s,r,a,o],l)=>{let c=t==="tuft"?.25:.7,h=[[-c,-c],[c,-c],[-c,c],[c,c]].every(([f,u])=>{let d=s+f|0,p=r+u|0;return d>=0&&p>=0&&d<Tt&&p<Tt&&n(d,p)});if(h&&t!=="tuft"){let f=Qr/hu,u=(s+cu)*f,d=(r+cu)*f,p=lt.createRadialGradient(u,d,0,u,d,.75*a*f);p.addColorStop(0,"rgba(74,112,40,.45)"),p.addColorStop(.6,"rgba(84,126,46,.25)"),p.addColorStop(1,"rgba(90,130,50,0)"),lt.fillStyle=p,lt.fillRect(u-f,d-f,2*f,2*f)}i.setMatrixAt(l,Ci.compose(Gs.set(s,0,r),Hs.setFromAxisAngle(yu,o),Vs.setScalar(h?a:0)))}),i.instanceMatrix.needsUpdate=!0;_r()}{let n=ws(77),t=[],e=[],i=[],s=-20.5,r=32,a=(d,p)=>((d-s)/12)**2+((p-r)/12.6)**2<1.1;for(let d=0;d<=Tt/2.5;d++)Math.abs(d*2.5-.5-Ue)>3&&t.push([d*2.5-.5,Tt+2.1+d%2*.4,.95+n()*.3,n()*6]);for(let d=0;d<Tt/2.5;d++)t.push([Tt+1.9+d%2*.4,d*2.5,.95+n()*.35,n()*6]);let o=[];for(let d=0;d<17;d++)for(let p of[0,1]){let y=-13+d*3.7+p*1.7,g=10.2+p*4+n()*.8,x=.8+p*.42+n()*.22;y<Tt+6&&o.push([y,-g,x,(n()-.5)*.5]),y<17&&y>-9&&o.push([-g,y,x,Math.PI/2+(n()-.5)*.5])}for(let[d,p,y]of o)for(let g=0;g<2;g++)e.push([d+(n()-.5)*2.4,p+(n()-.5)*1.8,.55+n()*.4,n()*6,4.2*y]);Ai("cliff",o);for(let d=0;d<560;d++){let p=n()*6.283,y=24+Math.pow(n(),.7)*75,g=Ue+Math.cos(p)*y*1.15,x=Ue+Math.sin(p)*y;g>-7.5&&x>-7.5&&x<Tt+5||g>Tt+4&&x<Tt+12||Math.abs(x-Ri)<3.2||a(g,x)||x<-7&&x>-17||g<-7&&g>-17&&x<19||x>Ri&&x<Ri+14&&d%3||(d%5?e:i).push([g,x,.75+n()*.75,n()*6])}for(let d=0;d<40;d++){let p=d%2;i.push(p?[n()*Tt,-1.6-n()*.7,.4+n()*.4,n()*6]:[-1.6-n()*.7,n()*Tt,.4+n()*.4,n()*6])}let l=d=>Math.sin(d*.23)*1.1+Math.sin(d*.61)*.4,c=(d,p,y,g,x)=>{let b=new Hr;b.moveTo(170,100);for(let v=-100;v<=36;v+=2)b[v===-100?"moveTo":"lineTo"](d+l(v)*p,-v);b.quadraticCurveTo(d+1,-(43-(d-Tt)*.1),170,-(44-(d-Tt)*.3)),b.lineTo(170,100);let T=new ie(new so(b),new Gn({color:y,roughness:x,metalness:x<.5?.1:0,envMapIntensity:x<.5?2.4:1}));T.rotation.x=-Math.PI/2,T.position.y=g,T.receiveShadow=!0,jt.add(T)};c(Tt+7,.35,"#c9a254",.011,1),c(Tt+7.35,.35,"#f0d196",.018,1),c(Tt+15.2,1,"#d9b873",.025,.9),c(Tt+16,1,"#f4fbf6",.032,.8),c(Tt+16.5,1.05,"#5cc7cf",.04,.2),c(Tt+20,1.3,"#2b9fc0",.048,.16),c(Tt+27,1.6,"#1b7ea8",.056,.16);for(let d=1;d<=4;d++)Ai("parasol",Array.from({length:6},(p,y)=>[Tt+9.4+n()*4.4,-4+y*6.6+d*1.6,1+n()*.25,n()*6]),d);for(let d=0;d<9;d++)t.push([Tt+8.3+n()*1.2,-6+d*5+n()*2,1+n()*.4,n()*6]);Ai("hut",[[Tt+11.5,6,1.3,-.8],[Tt+11,29,1.2,-1.1]]),Ai("boat",[[Tt+22,12,1.2,.5],[Tt+25,30,1.1,2.2],[s-2,r+3,.9,1]]);let h=(d,p,y,g)=>{let x=new ie(new Us(1,48),new Gn({color:p,roughness:g,metalness:.1,envMapIntensity:g<.5?2.4:1}));x.rotation.x=-Math.PI/2,x.scale.set(11.4*d,12*d,1),x.position.set(s,y,r),x.receiveShadow=!0,jt.add(x)};h(1.08,"#6d5a34",.012,1),h(1.04,"#d8c48e",.018,1),h(1,"#2f9fc4",.025,.16),h(.72,"#1f83ac",.032,.16),Ai("lighthouse",[[-12.4,27.5,1.15,0]]),Ai("rocks",Array.from({length:22},(d,p)=>{let y=p*.286;return[s+Math.cos(y)*11.8,r+Math.sin(y)*12.4,.8+n()*1.1,n()*6]}));let f=[];for(let d=0;d<=Tt;d+=5)f.push([d+.5,-2.6,1,Math.PI/2],[-2.6,d+.5,1,Math.PI],[Tt+2.6,d+.5,1,0]),Math.abs(d+.5-Ue)>2.5&&f.push([d+.5,Ri-1.95,1,-Math.PI/2]);for(let[d,p,,y]of f)F1.push([d+Math.cos(y)*.5,p-Math.sin(y)*.5,2.7]);Ai("lamp",f),Ai("palm",t),Ai("bigtree",e),Ai("bushy",i);let u=[];for(let d=-1;d<Tt+1;d++)u.push([d+.5,-1,1,0],[-1,d+.5,1,Math.PI/2],[Tt+1,d+.5,1,Math.PI/2]),Math.abs(d-Ue)>1&&u.push([d+.5,Tt+1,1,0]);Ai("fence",u)}var $w=[["bus",1,3.2,.75],["car",1,5.2,.7],["car",3,4.6,.7],["bus",1,3.6,-.75],["car",4,5.6,-.7],["car",2,4.2,-.7]].map(([n,t,e,i],s)=>{let r=new ie(ms(n,t),oc);return r.position.set(-40+s*21,0,Ri+i),r.rotation.y=i>0?Math.PI/2:-Math.PI/2,r.add(new ie(r.geometry,la)),jt.add(r),{m:r,v:i>0?e:-e}}),Tn=new Map,vu=new Hi;jt.add(vu);var Mo=[];function _r(){dn.shadowMap.needsUpdate=!0}var Bp=new Map;function _u(n){Bp.clear();let t=new Set;for(let e of n)if(e.type==="wall"||e.type==="gate"){let i=Ut.buildings[e.type];for(let s=0;s<i.w;s++)for(let r=0;r<i.d;r++)t.add(e.x+s+","+(e.y+r))}for(let e of n)if(e.type==="wall"){let i=(s,r)=>t.has(e.x+s+","+(e.y+r));Bp.set(e.x+","+e.y,(i(1,0)&&1)|(i(-1,0)&&2)|(i(0,1)&&4)|(i(0,-1)&&8)|((e.x+e.y)%4?0:16))}}function Ao(n,t,e={}){let i=Ut.buildings[t.type],s=t.dead?"rubble":t.lvl?t.type:"scaffold",r=s==="wall"?Bp.get(t.x+","+t.y)||0:void 0,a=s+t.lvl+!!e.rival,o=a+(r??""),l=Tn.get(n),c=l;if(!l||l.sig!==o){let u=s==="rubble"?Lp("rubble",i.w,i.d):s==="scaffold"?Lp("scaffold",i.w,i.d):ms(t.type,t.lvl,!!e.rival,r);l?(c.mesh.geometry=c.line.geometry=u,c.base!==a&&Hp(c.mesh)):(c={mesh:new ie(u,oc)},c.mesh.castShadow=c.mesh.receiveShadow=!0,c.mesh.add(c.line=new ie(u,la)),vu.add(c.mesh),Tn.set(n,c)),c.h=u.boundingBox.max.y,c.sig=o,c.base=a,c.mesh.scale.setScalar(1),e.pop&&Hp(c.mesh),_r()}let h=t.x+i.w/2,f=t.y+i.d/2;return(c.mesh.position.x!==h||c.mesh.position.z!==f)&&(c.mesh.position.set(h,0,f),_r()),c.box=new Si(new $n(t.x,0,t.y),new $n(t.x+i.w,c.h*.92,t.y+i.d)),c.b=t,c}function lc(n){for(let[t,e]of Tn)(!n||!n.has(t))&&(vu.remove(e.mesh),Tn.delete(t),_r())}function Hp(n){ac||Mo.push({t:0,d:.5,f:t=>{let e=1+Math.sin(t*Math.PI*2.5)*.14*(1-t);n.scale.set(2-e,e,2-e),_r()},end:()=>{n.scale.setScalar(1),_r()}})}var Ro=n=>n&&Hp(n.mesh);function im(n){n.mesh.material=Hw,n.flash=.08,n.jolt=Math.min(1,(n.jolt||0)*.6+.5)}function sm(n,t){let e=Tn.get(n);if(!e)return;let i=e.mesh,s=i.position.x,r=i.position.z,a=t.type==="wall",o=(Math.random()-.5)*.22,l=e.h;e.jolt=0,Mo.push({t:0,d:a?.28:.75,f:(c,h)=>{let f=c*c*(a?1:1.15-.15*c);if(i.position.set(s+Math.sin(c*60)*.07*(1-c),-l*.96*Math.min(1,f),r),i.rotation.set(o*f,0,-o*f),!a&&h.n!==(h.n=c*14|0))for(let u=0;u<3;u++){let d=t.x+Math.random()*t.w,p=t.y+Math.random()*t.d;je(d,.2,p,{s:.45,s1:1.4,d:.95,vx:(d-s)*.8,vz:(p-r)*.8,vy:.5,a:.55,c:"#cbbfa6",c1:"#e6dcc6"})}},end:()=>{i.position.set(s,0,r),i.rotation.set(0,0,0),Tn.get(n)===e&&(a?(vu.remove(i),Tn.delete(n),_r()):Ao(n,{...t,dead:!0}))}})}var Co=new Fl(Tt,Tt,"#ffffff","#ffffff");Co.position.set(Ue,.03,Ue);Co.material.transparent=!0;Co.material.opacity=.22;Co.visible=!1;jt.add(Co);var yr=new ie(void 0,kp),ta=new ie(new li(1,1),new cn({transparent:!0,opacity:.55,depthWrite:!1}));ta.rotation.x=-Math.PI/2;yr.visible=ta.visible=!1;jt.add(yr,ta);var ru=new ie(new Ei(.985,1,72),new cn({color:"#fff",transparent:!0,opacity:.9,depthWrite:!1})),au=new ie(new Us(1,60),new cn({color:"#fff",transparent:!0,opacity:.13,depthWrite:!1}));for(let n of[ru,au])n.rotation.x=-Math.PI/2,n.visible=!1,jt.add(n);var wo=new ie(new Ei(.94,1,64,1),new cn({color:"#ffffff",transparent:!0,opacity:.85,depthWrite:!1}));wo.rotation.x=-Math.PI/2;wo.visible=!1;jt.add(wo);function br(n,t,e,i="#fff"){if(ru.material.color.set(i),au.material.color.set(i),ru.visible=au.visible=!!e,e)for(let s of[ru,au])s.position.set(n,.05,t),s.scale.setScalar(e)}function Io(n,t){if(ta.visible=!!n,n){let e=Ut.buildings[n.type];ta.position.set(n.x+e.w/2,.04,n.y+e.d/2),ta.scale.set(e.w+.3,e.d+.3,1),ta.material.color.set(t)}}function Po(n,t){if(Co.visible=yr.visible=!!n,!n)return;let e=Ut.buildings[n.type];yr.geometry=ms(n.type,Math.max(1,n.lvl)),yr.material=[t?kp:C1,t?kp:C1],yr.position.set(n.x+e.w/2,.12,n.y+e.d/2),Io(n,t?"#ffffff":"#ff3b2f"),br(yr.position.x,yr.position.z,e.def?.range)}var ea=(()=>{let n=new Hr;[[-.34,0],[-.34,.55],[-.72,.55],[0,1.25],[.72,.55],[.34,.55],[.34,0]].forEach(([i,s],r)=>n[r?"lineTo":"moveTo"](i,s));let t=new so(n).rotateX(-Math.PI/2),e=new Hi;for(let i=0;i<4;i++){let s=new ie(t,new cn({color:"#45dcd8",toneMapped:!1,transparent:!0,opacity:.95,depthWrite:!1,depthTest:!1})),r=new ie(t,new cn({color:"#0b4a55",transparent:!0,opacity:.6,depthWrite:!1,depthTest:!1}));r.scale.setScalar(1.14),r.position.set(0,-.02,.05),r.renderOrder=6,s.renderOrder=7,s.add(r),s.rotation.y=i*Math.PI/2,e.add(s)}return e.visible=!1,jt.add(e),e})();function Lo(n,t){if(ea.visible=!!n,!n)return;let e=Ut.buildings[n.type];ea.userData={x:n.x+e.w/2,z:n.y+e.d/2,w:e.w/2,d:e.d/2},ea.children.forEach(i=>i.material.color.set(t?"#ff5a4a":"#45dcd8"))}function Xw(n){if(!ea.visible)return;let t=ea.userData,e=.12+(ac?0:Math.sin(n*5)*.1);ea.position.set(t.x,.1,t.z),[[0,-t.d-e],[-t.w-e,0],[0,t.d+e],[t.w+e,0]].forEach(([i,s],r)=>ea.children[r].position.set(i,0,s))}function cc(n,t=1,e=1){let i=new ie(ms(n,t),oc);i.add(new ie(i.geometry,la)),i.scale.setScalar(e),jt.add(i);let s=new ie(new li(1,1),new cn({color:"#120c1c",transparent:!0,opacity:.32,depthWrite:!1}));s.rotation.x=-Math.PI/2,s.position.y=.03;let r=i.geometry.boundingBox||(i.geometry.computeBoundingBox(),i.geometry.boundingBox);return s.scale.set((r.max.x-r.min.x)*1.12,(r.max.z-r.min.z)*1.08,1),i.add(s),{m:i,gone(){jt.remove(i)}}}function hc(n,t){wo.visible=!!n,n&&(wo.position.set(n.cx,.08,n.cy),wo.scale.setScalar(Math.max(n.w,n.d)*.72*(1+Math.sin(t*7)*.06)))}var _o=new Yn(0,0,0,"YXZ"),W1={torso:["tx","ty","tz"],head:["hx","hy","hz"],aL:["aLx",0,"aLz"],aR:["aRx",0,"aRz"],eL:["eL"],eR:["eR"],tL:["tL"],tR:["tR"],kL:["kL"],kR:["kR"]},Gp=class{constructor(t,e){this.n=0,this.max=e;let i=new Map;this.parts=Dp(t).map(s=>{let r=i.get(s.g);return r||i.set(s.g,r={g:s.g,k:0}),{...s,e:r,slot:r.k++,r:(W1[s.j]||[]).map(a=>a?S[a]:-1),w:new fe}}),this.meshes=[...i.values()].map(s=>{let r=new Ti(s.g,ca,e*s.k);return r.instanceMatrix.setUsage(Xl),r.frustumCulled=!1,r.receiveShadow=!0,jt.add(r),s.m=r,s.o=V1(r),s})}add(t,e,i,s,r,a){if(this.n>=this.max)return;let o=a.p,l=o[S.sq],c=1/Math.sqrt(l),h=o[S.fwd]*r;_o.set(o[S.pitch],s,o[S.roll]),Ci.compose(Gs.set(t+Math.sin(s)*h,e+(o[S.y]+(a.drop||0))*r,i+Math.cos(s)*h),Hs.setFromEuler(_o),Vs.set(r*c,r*l,r*c));for(let f of this.parts){let u=f.r;f.j==="spin"||f.j==="spun"?_o.set(0,(a.spin||0)*(f.j==="spin"?1:-1),0):_o.set(u[0]>=0&&u.length?o[u[0]]:0,u[1]>=0?o[u[1]]:0,u[2]>=0?o[u[2]]:0),f.w.makeRotationFromEuler(_o).setPosition(f.p[0],f.p[1],f.p[2]).premultiply(f.parent<0?Ci:this.parts[f.parent].w),f.e.m.setMatrixAt(this.n*f.e.k+f.slot,f.w)}this.n++}end(){for(let t of this.meshes)t.m.count=t.o.count=this.n*t.k,t.m.visible=t.o.visible=this.n>0,this.n&&(t.m.instanceMatrix.needsUpdate=!0);this.n=0}},qw=new Set(["captain","shadman","antor","mishal","sohan","mysha","protoy"]),Vp={},fu=n=>Vp[n]||=new Gp(n,qw.has(n)?3:n.startsWith("faculty")?6:n.startsWith("danish")||n.startsWith("deer")?8:140),$1=(n,t,e)=>{let i=new Ti(n.rotateX(-Math.PI/2),new cn({transparent:!0,depthWrite:!1,...e}),t);return i.frustumCulled=!1,i.count=0,jt.add(i),i},uu=$1(new Us(.32,14),420,{color:"#1c3312",opacity:.3}),Eo=0,na=$1(new Ei(.345,.4,28),420,{opacity:.8}),Yw=["#2f9bff","#ff3b30","#ffe14a"];na.setColorAt(0,ks.set("#fff"));var ia=0,Wp=Object.fromEntries(Object.entries({foot:n=>{n.ball(0,0,0,.1,"#ffffff",{low:1});for(let[t,e,i]of[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]])n.ball(t*.068,e*.068,i*.068,.042,"#1d2230",{low:1,flat:1});return n},hoop:n=>n.add(new ze(.115,14,10),0,0,0,"#ff7a1f").add(new Sn(.113,.007,5,20),0,0,0,"#3a1a10",{flat:1}).add(new Sn(.113,.007,5,20),0,0,0,"#3a1a10",{flat:1,ry:Math.PI/2})}).map(([n,t])=>{let e=new Ti(t(new mr).build(),ca,4);return e.frustumCulled=!1,e.count=0,jt.add(e),[n,e]}));function rm(n,t,e,i,s,r){let a=Wp[n];a.count>=4||(a.setMatrixAt(a.count++,Ci.compose(Gs.set(t,e,i),Hs.setFromEuler(_o.set(s,r,0)),Vs.setScalar(n==="foot"?1.35:1.1))),a.instanceMatrix.needsUpdate=!0,Eo<420&&uu.setMatrixAt(Eo++,Ci.compose(Gs.set(t,.1,i),Hs.identity(),Vs.setScalar(.34*Math.max(.4,1-e*.35)))))}var am={robot:.86,captain:1.06,shadman:1.22,antor:1.12,mishal:1.12,sohan:1.28,mysha:1.1,protoy:1.13,faculty:1,cr:.97,drone:.8,danish:1.12},X1={robot:Rp,student_f:Ql,ta:Ql};function om(n){for(let t of n){let e=fu(t);for(let i of e.meshes)i.m.visible=i.o.visible=!0,i.m.count=i.o.count=1,i.m.setMatrixAt(0,Ci.makeScale(0,0,0)),i.m.instanceMatrix.needsUpdate=!0}dn.compile(jt,Yi)}function jn(n,t,e,i,s,r,a){r*=am[n]||.93;let o=a.r,l=n==="drone";if(a.dead===void 0){if(a.size=r,a.kind=a.bat?Cp:a.throws?Ql:X1[n]||0,l?M1(o,a):b1(o,a),n==="danish"||n.startsWith("deer")){let h=o.p[S.hx],f=a.hit>=0?Math.max(0,(a.hit-.8)/.2):0;o.p[S.hx]=h+(a.low||0)*1.75+f*.8,o.p[S.y]=Math.max(0,o.p[S.y]),o.drop=0,fu($p(n,a.tier)).add(t,s,e,i,r,o),o.p[S.hx]=h,a.beast=1}}else w1(o,a.dead,a.dt);a.beast||fu($p(n,a.tier)).add(t,s,e,i,r,o);let c=(n==="robot"?1.6:1.05)*r*(a.fade??1);Eo<420&&uu.setMatrixAt(Eo++,Ci.compose(Gs.set(t,.035+(a.floor||0),e),Hs.identity(),Vs.setScalar(c))),a.team>=0&&ia<420&&(na.setMatrixAt(ia,Ci.compose(Gs.set(t,.045,e),Hs.identity(),Vs.setScalar(c*(o.born<.3?1.6:1)))),na.setColorAt(ia++,ks.set(Yw[a.team])))}var sa=[];function lm(n,t,e,i,s,r,a,o=0){sa.length>60&&sa.shift(),sa.push({type:n,tier:t,x:e,z:i,yaw:s,s:r,r:a||Wn(),t:0,y:o,spin:(Math.random()-.5)*9})}function Zw(n){for(let t=sa.length-1;t>=0;t--){let e=sa[t];e.t+=n;let i=e.type==="drone"?0:Math.min(e.t,.42)*1.5*e.s,s=e.type==="drone"?.55:2.6,r=Math.max(0,e.t-s+.5);if(e.t>=s){e.type==="drone"&&ha(e.x,.2,e.z,.7),sa.splice(t,1);continue}e.type==="drone"?(e.y=Math.max(.1,1.7-5.6*e.t*e.t),e.yaw+=e.spin*n,e.r.p[S.pitch]=e.t*1.4,e.r.p[S.roll]=e.t*e.spin*.3,e.r.spin=(e.r.spin||0)+n*14,e.r.drop=0,fu($p("drone",e.tier)).add(e.x,e.y,e.z,e.yaw,e.s*am.drone,e.r),Math.random()<n*40&&$e(e.x,e.y,e.z,{s:.12,s1:.4,d:.6,c:"#2a2530",vy:.6})):jn(e.type,e.x-Math.sin(e.yaw)*i,e.z-Math.cos(e.yaw)*i,e.yaw,-r*.5,e.s,{r:e.r,tier:e.tier,dead:e.t,dt:n,fade:1-r*2})}}var $p=(n,t)=>t>1?zs(n,t):n;function cm(n,t){let e=cc("classroom",{ab4:1,ab1:2,ab3:3}[n]),i=jt.background,s=document.createElement("canvas");e.m.position.set(t,0,t),e.m.children.at(-1).visible=!1,jt.background=new Ft("#2a1238"),s.width=1024,s.height=340;let r=s.getContext("2d"),a=new Ls(s);a.colorSpace=Mn,a.anisotropy=4;let o=new ie(new li(6.95,2.26),new cn({map:a,toneMapped:!1}));return o.position.set(t+.6,2.4,t-4.49),jt.add(o),{write(l,c){r.fillStyle="#1f5a45",r.fillRect(0,0,1024,340),r.strokeStyle="#ffffff14",r.lineWidth=26;for(let u=0;u<4;u++)r.beginPath(),r.moveTo(40,70+u*74),r.lineTo(980,40+u*84),r.stroke();r.fillStyle="#ffe27a",r.textAlign="center",r.font='700 40px "Barlow Condensed","Arial Narrow",sans-serif',r.fillText(c,512,56),r.fillStyle="#fff";let h=74,f;do{r.font=`700 ${h}px "Barlow Condensed","Arial Narrow",sans-serif`,f=[""];for(let u of l.split(" ")){let d=(f.at(-1)+" "+u).trim();r.measureText(d).width>930?f.push(u):f[f.length-1]=d}h-=6}while(f.length>2&&h>40);f.forEach((u,d)=>r.fillText(u,512,205+(d-(f.length-1)/2)*(h+14))),a.needsUpdate=!0},gone(){e.gone(),jt.remove(o),o.geometry.dispose(),o.material.dispose(),a.dispose(),jt.background=i}}}var rc={};for(let[n,t]of Object.entries({balloon:e=>e.ball(0,0,0,.13,"#3fb4f0",{low:1}).cyl(0,.1,0,.02,.07,"#1f7fc4",{top:.045,seg:6}),bucket:e=>e.cyl(0,-.16,0,.13,.3,"#e2372f",{top:.19,seg:14}).cyl(0,.12,0,.17,.04,"#9fe3ff",{seg:14,flat:1}).ball(.08,.22,0,.1,"#8fdcf5",{low:1}).ball(-.09,.27,.05,.08,"#c9f1ff",{low:1}),fuchka:e=>e.ball(0,0,0,.13,"#e8a13c",{low:1}).ball(0,.08,.03,.07,"#7a3f16",{low:1}),cricket:e=>e.ball(0,0,0,.1,"#c4202e",{low:1}).add(new Sn(.1,.012,5,14),0,0,0,"#fff",{flat:1}),pencil:e=>e.box(0,-.2,0,.07,.34,.07,"#ffc42e",{flat:1}).box(0,.14,0,.05,.08,.05,"#2a2320"),pen:e=>e.box(0,-.18,0,.07,.34,.07,"#1f5fe0",{flat:1}).box(0,.1,0,.08,.1,.08,"#fff",{flat:1}),notebook:e=>e.box(0,-.17,0,.27,.34,.07,"#e2372f").box(.02,-.15,0,.25,.3,.09,"#fff",{flat:1}),eraser:e=>e.box(0,-.08,0,.22,.13,.12,"#ff9ec2").box(0,.02,0,.23,.06,.13,"#2b6fd6"),chalk:e=>e.box(0,-.12,0,.07,.22,.07,"#fff",{flat:1}),book:e=>e.box(0,-.2,0,.3,.4,.1,"#2f6fd0").box(.03,-.18,0,.27,.36,.07,"#fff",{flat:1}),paper:e=>e.ball(0,0,0,.13,"#fbfbf4",{low:1}),pillow:e=>e.ball(0,0,0,.2,"#bfe3ff",{low:1}).box(0,-.1,0,.46,.2,.14,"#e9f5ff"),sandal:e=>e.box(0,-.2,0,.15,.42,.05,"#8a4a2a").box(0,.02,.05,.17,.06,.07,"#ffc42e",{flat:1}),bag:e=>e.box(0,-.25,0,.44,.5,.26,"#d6336c").box(0,-.22,.16,.3,.24,.1,"#ff7aa8").box(-.12,-.2,-.16,.07,.42,.06,"#5a1230").box(.12,-.2,-.16,.07,.42,.06,"#5a1230")})){let e=new Ti(t(new mr).build(),ca,80);e.frustumCulled=!1,e.count=0,jt.add(e),rc[n]={m:e,list:[]}}function Do(n,t,e,i=.55,s){let r=rc[n]?.list;r&&r.length<80&&r.push({a:t,b:e,arc:i,t:0,d:s||Math.max(.16,Math.hypot(t[0]-e[0],t[2]-e[2])/12),r:Math.random()*6})}var Jw=new Yn;function Kw(n){for(let{m:t,list:e}of Object.values(rc)){let i=0;for(let s=e.length-1;s>=0;s--){let r=e[s];r.t+=n;let a=r.t/r.d;if(a>=1){e.splice(s,1);continue}Ci.compose(Gs.set(r.a[0]+(r.b[0]-r.a[0])*a,r.a[1]+(r.b[1]-r.a[1])*a+Math.sin(a*Math.PI)*r.arc,r.a[2]+(r.b[2]-r.a[2])*a),Hs.setFromEuler(Jw.set(r.t*14+r.r,r.r,r.t*9)),Vs.setScalar(1.15)),t.setMatrixAt(i++,Ci)}t.count=i,t.visible=i>0,i&&(t.instanceMatrix.needsUpdate=!0)}}var jw=()=>new cn({transparent:!0,depthWrite:!1,side:Zn}),hm=Array.from({length:14},()=>{let n=new ie(void 0,jw());return n.visible=!1,jt.add(n),{m:n,t:9,d:1}}),Qw={wave:new Ei(.8,1,48).rotateX(-Math.PI/2),disc:new Us(1,48).rotateX(-Math.PI/2),cone:new Us(1,28,Math.PI*1.5-.6,1.2).rotateX(-Math.PI/2)};function Ze(n,t,e,i,s,r=.6,a=0){let o=hm.reduce((l,c)=>c.t/c.d>l.t/l.d?c:l);Object.assign(o,{kind:n,r:i,d:r,t:0}),o.m.geometry=Qw[n],o.m.material.color.set(s),o.m.position.set(t,.06+Math.random()*.02,e),o.m.rotation.y=a}function tS(n){for(let t of hm){t.t+=n;let e=t.t/t.d;t.m.visible=e<1,!(e>=1)&&(t.m.scale.setScalar(t.kind==="wave"?t.r*(.15+.85*(1-(1-e)**3)):t.r),t.m.material.opacity=t.kind==="wave"?.85*(1-e):t.kind==="cone"?.42+.24*Math.sin(t.t*26):.42*(1-e))}}function fm(){sa.length=0;for(let n of hm)n.t=99;for(let n in rc)rc[n].list.length=0}var um=700,Bs=new Ti(new Vr(1,0),new Gn({roughness:.8,flatShading:!0}),um),vr=[];Bs.frustumCulled=!1;for(let n=0;n<um;n++)Bs.setColorAt(n,ks.set("#fff"));Bs.count=0;jt.add(Bs);var bu=460,So=[],ra=new Nl;{let n=new li(2,2);ra.index=n.index,ra.setAttribute("position",n.attributes.position),ra.setAttribute("uv",n.attributes.uv)}var Xp=new ls(new Float32Array(bu*4),4),qp=new ls(new Float32Array(bu*4),4),Yp=new ls(new Float32Array(bu*2),2);for(let[n,t]of[["iA",Xp],["iC",qp],["iR",Yp]])t.setUsage(Xl),ra.setAttribute(n,t);{let n=mu(128),t=n.getContext("2d"),e=ws(3);for(let s=0;s<26;s++){let r=e()*6.3,a=e()*30,o=64+Math.cos(r)*a,l=64+Math.sin(r)*a,c=15+e()*17,h=255-(l-34)*1.5|0,f=t.createRadialGradient(o-4,l-5,0,o,l,c);f.addColorStop(0,`rgba(${h},${h},${h},.75)`),f.addColorStop(.65,`rgba(${h-25},${h-25},${h-20},.42)`),f.addColorStop(1,"rgba(120,120,130,0)"),t.fillStyle=f,t.beginPath(),t.arc(o,l,c,0,7),t.fill()}let i=new ie(ra,new ci({transparent:!0,depthWrite:!1,blending:nf,blendSrc:sf,blendDst:Ol,uniforms:{m:{value:new Ls(n)}},vertexShader:"attribute vec4 iA, iC; attribute vec2 iR; varying vec2 vU; varying vec4 vC; varying float vG; void main() { vU = uv; vC = iC; vG = iR.y; float c = cos(iR.x), s = sin(iR.x); vec4 p = viewMatrix * vec4(iA.xyz, 1.); p.xy += mat2(c, s, -s, c) * position.xy * iA.w; p.z += iA.w * .4; gl_Position = projectionMatrix * p; }",fragmentShader:"uniform sampler2D m; varying vec2 vU; varying vec4 vC; varying float vG; void main() { vec4 t = texture2D(m, vU); float a = t.a * vC.a; gl_FragColor = vec4(mix(t.rgb, vec3(1.), vG * .6) * pow(vC.rgb, vec3(.4545)) * a, a * (1. - vG * .85)); }"}));i.frustumCulled=!1,i.renderOrder=5,jt.add(i),ra.instanceCount=0}function je(n,t,e,i={}){So.length>=bu&&So.shift(),So.push({x:n,y:t,z:e,vx:i.vx||0,vy:i.vy??.5,vz:i.vz||0,s:i.s||.3,s1:i.s1||.8,d:i.d||.8,t:-(i.wait||0),a:i.a??.8,g:i.glow||0,r:Math.random()*6.3,w:(Math.random()-.5)*1.6,c:new Ft(i.c||"#e8e0d0"),c1:i.c1&&new Ft(i.c1)})}function eS(n){let t=0;for(let e=0;e<So.length;e++){let i=So[e];if(i.t+=n,i.t>=i.d){So.splice(e--,1);continue}if(i.t<0)continue;let s=i.t/i.d,r=1-(1-s)**2,a=Math.exp(-n*1.8);i.vx*=a,i.vz*=a,i.x+=i.vx*n,i.y+=i.vy*n,i.z+=i.vz*n,i.r+=i.w*n,i.c1?ks.lerpColors(i.c,i.c1,Math.min(1,s*1.6)):ks.copy(i.c),Xp.setXYZW(t,i.x,i.y,i.z,i.s+(i.s1-i.s)*r),qp.setXYZW(t,ks.r,ks.g,ks.b,i.a*Math.min(1,s*9)*(1-s*s)),Yp.setXY(t++,i.r,i.g*(i.c1?1-s:1))}ra.instanceCount=t,t&&(Xp.needsUpdate=qp.needsUpdate=Yp.needsUpdate=!0)}function ha(n,t,e,i=1){let s=Math.random;je(n,t+.5*i,e,{s:.5*i,s1:2.6*i,d:.2,a:1,glow:1,c:"#fff2c0",vy:0});for(let r=0;r<9;r++){let a=s()*6.3,o=(1+s()*2.2)*i;je(n,t+s()*.6*i,e,{vx:Math.cos(a)*o,vz:Math.sin(a)*o,vy:1+s()*2.2,s:.3*i,s1:(.8+s()*.5)*i,d:.42+s()*.3,a:.95,glow:.9,c:"#ffc23a",c1:"#c8301a",wait:s()*.08})}for(let r=0;r<12;r++){let a=s()*6.3,o=(.5+s()*1.5)*i;je(n+Math.cos(a)*.3*i,t+.3,e+Math.sin(a)*.3*i,{vx:Math.cos(a)*o,vz:Math.sin(a)*o,vy:.9+s()*1.7,s:.4*i,s1:(1.1+s()*.9)*i,d:.8+s()*.8,a:.72,c:"#2a2432",c1:"#5d5566",wait:.05+s()*.18})}En(n,t+.3,e,Math.round(12*i),{v:4.4*i,up:7.5,g:13,s:.11*i,d:.95,w:i,c:["#2b2430","#5a4c42","#8c7f72","#ff8a1f"]}),Yt.shake=Math.max(Yt.shake,.8*i)}function $e(n,t,e,i={}){if(i.s1>(i.s||.15))return je(n,t,e,{...i,vy:i.vy??.3,s1:i.s1*1.5,s:(i.s||.15)*1.4});vr.length<um&&vr.push({x:n,y:t,z:e,vx:i.vx||0,vy:i.vy||0,vz:i.vz||0,g:i.g||0,s:i.s||.15,s1:i.s1??0,d:i.d||.5,t:-(i.wait||0),c:i.c||"#fff",to:i.to,arc:i.arc||0,x0:n,y0:t,z0:e})}function En(n,t,e,i,s){for(let r=0;r<i;r++){let a=Math.random()*6.28,o=(s.v||2)*(.4+Math.random());$e(n+(Math.random()-.5)*(s.w||.3),t+Math.random()*(s.h||.2),e+(Math.random()-.5)*(s.w||.3),{vx:Math.cos(a)*o,vz:Math.sin(a)*o,vy:(s.up??2)*Math.random(),g:s.g??5,s:(s.s||.16)*(.6+Math.random()*.7),s1:s.s1,d:(s.d||.7)*(.7+Math.random()*.6),c:Array.isArray(s.c)?s.c[r%s.c.length]:s.c})}}var q1=Array.from({length:6},()=>{let n=new ie(new wn(.09,.42,1,14,1,!0).translate(0,-.5,0),new cn({color:"#fff3a0",transparent:!0,depthWrite:!1,side:Zn,blending:Xr}));return n.visible=!1,jt.add(n),{m:n,t:9}});function nS(n,t){let e=q1.reduce((s,r)=>r.t>s.t?r:s);e.t=0,e.m.position.set(...n);let i=new $n(n[0]-t[0],n[1]-t[1],n[2]-t[2]);e.m.scale.set(1,i.length(),1),e.m.quaternion.setFromUnitVectors(yu,i.normalize())}var dm=900,To=new We,Zp=new Float32Array(dm*18),ou=new Float32Array(dm*18),sc=[];for(let[n,t]of[["position",Zp],["color",ou]])To.setAttribute(n,new ln(t,3).setUsage(Xl));{let n=new ie(To,new cn({vertexColors:!0,transparent:!0,depthWrite:!1,depthTest:!1,toneMapped:!1,side:Zn,blending:Xr}));n.frustumCulled=!1,n.renderOrder=8,jt.add(n),To.setDrawRange(0,0)}function fa(n,t,e={}){sc.length<24&&sc.push({a:new $n(...n),b:new $n(...t),t:-(e.wait||0),d:e.d||.3,w:e.w||.09,j:e.j??.16,at:-1,p:null})}var Fp=new $n,un=new $n,D1=new $n;function iS(n){let t=0,e=(i,s,r,a,o,l)=>{if(t>=dm)return;Fp.subVectors(s,i),D1.subVectors(Yi.position,i),un.crossVectors(Fp,D1).setLength(r);let c=t++*18,h=[i.x-un.x,i.y-un.y,i.z-un.z,i.x+un.x,i.y+un.y,i.z+un.z,s.x+un.x,s.y+un.y,s.z+un.z];for(let u=0;u<9;u++)Zp[c+u]=h[u];let f=[i.x-un.x,i.y-un.y,i.z-un.z,s.x+un.x,s.y+un.y,s.z+un.z,s.x-un.x,s.y-un.y,s.z-un.z];for(let u=0;u<9;u++)Zp[c+9+u]=f[u];for(let u=0;u<6;u++)ou[c+u*3]=a,ou[c+u*3+1]=o,ou[c+u*3+2]=l};for(let i=sc.length-1;i>=0;i--){let s=sc[i];if(s.t+=n,s.t>=s.d){sc.splice(i,1);continue}if(s.t<0)continue;let r=ac?0:s.t/.055|0;if(r!==s.at){s.at=r;let o=s.a.distanceTo(s.b),l=Math.max(3,Math.min(14,o/.45|0));s.p=Array.from({length:l+1},(c,h)=>{let f=h/l,u=s.j*Math.min(o,4)*Math.sin(f*Math.PI)*.5+(h&&h<l?.05:0),d=()=>(Math.random()-.5)*2*u;return new $n().lerpVectors(s.a,s.b,f).add(Fp.set(d(),d(),d()))})}let a=1-(s.t/s.d)**2;for(let o=1;o<s.p.length;o++){let l=s.p[o-1],c=s.p[o];e(l,c,s.w*2.6,.05*a,.22*a,.5*a),e(l,c,s.w*1.2,.15*a,.5*a,.9*a),e(l,c,s.w*.45,.9*a,a,a)}}To.setDrawRange(0,t*6),t&&(To.attributes.position.needsUpdate=To.attributes.color.needsUpdate=!0)}var pm=(()=>{let n=new ie(ms("bus"),oc);return n.add(new ie(n.geometry,la)),n.visible=!1,jt.add(n),(t,e,i)=>{n.visible=!0;let s=t<Ue?-1:1;n.rotation.y=-s*Math.PI/2,Mo.push({t:0,d:2.6,f:(r,a)=>{let o=r<.35?1-Math.pow(1-r/.35,3):1;n.position.set(t+s*(1-o)*26+(r>.75?s*Math.pow((r-.75)/.25,2)*26:0),0,e),r>.35&&!a.done&&(a.done=1,i()),(r<.3||r>.8)&&$e(n.position.x+s,.2,e,{s:.12,s1:.35,d:.5,c:"#d8d2c0"})},end:()=>n.visible=!1})}})(),Yt={x:Ue,z:Ue,zoom:1,yaw:Math.PI/4,tx:Ue,tz:Ue,tzoom:1,tyaw:Math.PI/4,vx:0,vz:0,shake:0},aa=1,oa=1,Xi=0,Jp=9,Y1=()=>Math.min(devicePixelRatio||1,2),Kp=()=>Math.min(Jp,Math.max(Y1(),1.5));function mm(){aa=innerWidth,oa=innerHeight,dn.setPixelRatio(Xi=Math.min(Kp(),Xi||Y1())),dn.setSize(aa,oa,!1),Yi.aspect=aa/oa,Yi.updateProjectionMatrix()}function No(){Yt.room||(Yt.tzoom=Math.max(.5,Math.min(2.6,Yt.tzoom)),Yt.tx=Math.max(-1,Math.min(Tt+1,Yt.tx)),Yt.tz=Math.max(-1,Math.min(Tt+3,Yt.tz)))}function Mu(n=1){Yt.glide=Math.max(0,(Yt.glide||0)-n),Yt.drag&&(Yt.glide=0);let t=1-Math.exp(-n*(Yt.glide?2.4+(1-Math.min(1,Yt.glide))*10:13));if(!Yt.drag){Yt.tx+=Yt.vx*n,Yt.tz+=Yt.vz*n;let a=Math.exp(-n*5);Yt.vx*=a,Yt.vz*=a}No(),Yt.x+=(Yt.tx-Yt.x)*t,Yt.z+=(Yt.tz-Yt.z)*t,Yt.zoom+=(Yt.tzoom-Yt.zoom)*t,Yt.yaw+=(Yt.tyaw-Yt.yaw)*t,Yt.shake*=Math.exp(-n*7);let e=52/Yt.zoom*Math.max(1,Math.min(1.5,.95/(aa/oa))),i=.66-(Yt.zoom-1)*.05,s=Math.cos(i)*e,r=ac?0:Yt.shake*Math.sin(performance.now()*.06)*.25;jt.fog.near=e*1.7,jt.fog.far=e*3.4,Yi.position.set(Yt.x+Math.sin(Yt.yaw)*s+r,Math.sin(i)*e,Yt.z+Math.cos(Yt.yaw)*s-r),Yi.lookAt(Yt.x+r,0,Yt.z),Yi.updateMatrixWorld()}var du=new Ul,sS=new xt,rS=new ri(yu.clone(),0),lu=new $n,Z1=(n,t)=>du.setFromCamera(sS.set(n/aa*2-1,1-t/oa*2),Yi);function Zi(n,t){return Z1(n,t),du.ray.intersectPlane(rS,lu)?{x:lu.x,y:lu.z}:{x:Yt.tx,y:Yt.tz}}function fc(n,t,e=()=>!0){Z1(n,t);let i=null,s=1e9;for(let[r,a]of Tn){if(!e(a.b))continue;let o=du.ray.intersectBox(a.box,lu);if(o){let l=o.distanceTo(du.ray.origin);l<s&&(s=l,i={key:r,b:a.b})}}return i}var nu=new $n;function xn(n,t,e){return nu.set(n,t,e).project(Yi),[(nu.x+1)/2*aa,(1-nu.y)/2*oa,nu.z]}var ec=0,nc=0,Op=0,iu=0,xr={ms:16,get dpr(){return Xi}};function aS(n){if(xr.ms+=(n*1e3-xr.ms)*.05,document.hidden)return void(Op=ec=nc=0);if(++Op<90)return;let t=e=>{Xi=e,dn.setPixelRatio(Xi),dn.setSize(aa,oa,!1),ec=nc=Op=0};if(iu){let e=xr.ms>18.5&&xr.ms>iu*1.2;if(iu=0,e)return Jp=Math.max(.75,Xi-.25),t(Jp)}ec=xr.ms>24?ec+n:0,nc=xr.ms<18.5?nc+n:0,ec>2&&Xi>.75?t(Math.max(.75,Xi-.25)):nc>1.5&&Xi<Kp()&&(iu=xr.ms,t(Math.min(Kp(),Xi+.25)))}function gm(n,t){aS(n),Xw(t),H1.value=xs.uT.value=t,dn.getDrawingBufferSize(xs.uRes.value),xs.uPx.value=Xi*Math.max(.45,Math.min(1.5,.75*Yt.zoom));for(let i of $w)i.m.position.x+=i.v*n,Math.abs(i.m.position.x-Ue)>64&&(i.m.position.x=Ue-Math.sign(i.v)*64);for(let i=Mo.length-1;i>=0;i--){let s=Mo[i];s.t+=n;let r=Math.min(1,s.t/s.d);s.f(r,s),r>=1&&(Mo.splice(i,1),s.end?.())}for(let i of Tn.values())i.flash>0&&(i.flash-=n)<=0&&(i.mesh.material=oc);let e=0;for(let i=vr.length-1;i>=0;i--){let s=vr[i];if(s.t+=n,s.t>=s.d){vr[i]=vr[vr.length-1],vr.pop();continue}if(s.t<0)continue;let r=s.t/s.d;s.to?(s.x=s.x0+(s.to[0]-s.x0)*r,s.y=s.y0+(s.to[1]-s.y0)*r+Math.sin(r*Math.PI)*s.arc,s.z=s.z0+(s.to[2]-s.z0)*r):(s.vy-=s.g*n,s.x+=s.vx*n,s.y=Math.max(.05,s.y+s.vy*n),s.z+=s.vz*n);let a=s.to?s.s:s.s+(s.s1-s.s)*r;Bs.setMatrixAt(e,Ci.compose(Gs.set(s.x,s.y,s.z),Hs.setFromAxisAngle(Vw,s.to?0:s.t*11+i),Vs.setScalar(a))),Bs.setColorAt(e++,ks.set(s.c))}Bs.count=e,Bs.instanceMatrix.needsUpdate=!0,Bs.instanceColor.needsUpdate=!0;for(let i of q1)i.t+=n,i.m.visible=i.t<.3,i.m.material.opacity=.85*(1-i.t/.3);Zw(n),eS(n);for(let i of Tn.values())if(i.jolt>0){i.jolt=Math.max(0,i.jolt-n*4);let s=i.jolt*i.jolt*.07;i.mesh.rotation.z=Math.sin(t*60)*s*.35,i.mesh.rotation.x=Math.cos(t*53)*s*.35}for(let i in Vp)Vp[i].end();uu.count=Eo,uu.instanceMatrix.needsUpdate=!0,Eo=0,na.count=ia,na.visible=ia>0,ia&&(na.instanceMatrix.needsUpdate=na.instanceColor.needsUpdate=!0),ia=0,Kw(n),tS(n),iS(n),dn.render(jt,Yi);for(let i in Wp)Wp[i].count=0}var gr,vo,ic,zp={};function oS(n,t=1,e=!1){let i=n+t+e;if(zp[i])return zp[i];if(!gr){gr=new Jl({alpha:!0,antialias:!0,preserveDrawingBuffer:!0}),gr.setSize(256,256),gr.toneMapping=ho,gr.toneMappingExposure=1,vo=new Br,vo.add(new ro("#ffffff","#d8dcc8",2.5));let p=new ao("#fff0d0",3);p.position.set(-4,9,7),vo.add(p),ic=new Dn(24,1,.1,100)}let s=new Hi,r=[new Gn({vertexColors:!0,roughness:.8}),new Gn({vertexColors:!0,roughness:.4})],a,o,l=!1;if(eu[n]){l=!0;let p=n.replace(/\d$/,""),y=p==="drone",g=p==="robot",x=[],b=Wn(),T=b.p;T[S.sq]=1,y?T[S.pitch]=.15:Object.entries({tx:.06,ty:.3,hy:-.12,hx:-.02,hz:.06,aLx:.15,aLz:-.42,eL:-1,aRx:-.62,aRz:.22,eR:-1.55,tL:-.1,tR:.2,kR:.15}).forEach(([w,_])=>T[S[w]]=_);for(let w of Dp(n)){let _=new ie(w.g,r[0]);_.add(new ie(w.g,la)),_.position.set(...w.p);let m=(W1[w.j]||[]).map(M=>M?T[S[M]]:0);_.rotation.set(m[0]||0,m[1]||0,m[2]||0,"YXZ"),(w.parent<0?s:x[w.parent]).add(_),x.push(_)}s.rotation.y=y?.6:.12;let v=/^(danish|deer)/.test(n);v&&(s.rotation.y=.75),y&&(s.rotation.x=.35),a=y?0:v?1.62:g?2.1:e?1.36:1.9,o=y?.6:v?e?.82:.62:g?.82:e?.74:.43}else{let p=new ie(ms(n,t),r);p.add(new ie(p.geometry,la));let y=Ut.buildings[n];s.add(p),a=p.geometry.boundingBox.max.y,o=Math.hypot(y.w,y.d,a)*.52}vo.add(s);let c=a/2,h=o/Math.sin(.209);l?ic.position.set(0,c+h*.03,h):ic.position.set(h*.57,c+h*.58,h*.57),ic.lookAt(0,c,0);let f=e?512:256;gr.setSize(f,f);let u=xs.uRes.value.clone(),d=xs.uPx.value;return xs.uRes.value.set(f,f),xs.uPx.value=e?3.4:l?2.4:1.5,gr.render(vo,ic),xs.uRes.value.copy(u),xs.uPx.value=d,vo.remove(s),r.forEach(p=>p.dispose()),zp[i]=gr.domElement.toDataURL()}var J1=(n,t,e)=>{let i=Math.min(1,Math.max(0,(e-n)/(t-n)));return i*i*(3-2*i)},K1=n=>n<12?1-J1(5,6.8,n):J1(17.2,19,n),j1=n=>n.getHours()+n.getMinutes()/60+n.getSeconds()/3600;var{hypot:ua,atan2:da,sin:Uo,cos:Fo,min:An,max:xm,random:Ji,PI:Q1}=Math,Mr={x:1.85,z:1.3},tx=[["danish",1],["deer0",.9],["deer1",.84],["deer0",.8],["deer1",.58],["deer0",.52]],Su=[-.59,2.75],ym=[-.59,1.3],ys={x:.05,z:-.3},lS=["wave","cheer","laugh"],cS=["Danish, look here!","One more!","Best photo ever!"],Tu=class{constructor(){this.wait=4+Ji()*6,this.fans=[],this.lap=0,this.d=tx.map(([t,e],i)=>{let s=i/tx.length*2*Q1;return{type:t,s:e,x:Fo(s)*1.2,z:Uo(s)*.8,yaw:Ji()*6,tx:0,tz:0,act:"graze",t:1+Ji()*4,v:0,low:0,r:Wn()}})}get danish(){return this.d[0]}next(t){let e=Ji();t.act=e<.45?"graze":e<.62?"look":"walk",t.t=t.act==="walk"?6:2.5+Ji()*4.5,t.act==="walk"&&(t.tx=(Ji()*2-1)*Mr.x,t.tz=(Ji()*2-1)*Mr.z,t.fast=Ji()<.16)}visit(t,e){let i=this.fans;if(this.say=null,this.shot=!1,!i.length){if(this.wait-=t,this.wait>0||e)return;let o=Ji()<.5?0:1;for(let[l,c,h]of[["s"+o,ys.x-.74,ys.z+.36],["snap"+(1-o),ys.x-.1,ys.z+1.7]])i.push({type:l,x:Su[0]+(i.length?.3:0),z:Su[1]+i.length*.45,yaw:Q1,sp:0,k:0,way:[ym,[c,h]],r:Wn(),state:""});this.step="in";return}let s=this.danish,r=i.every(o=>!o.way.length),a=r&&ua(s.x-ys.x,s.z-ys.z)<.25;if(e&&this.step!=="out"||this.step==="shoot"&&this.t>6.6?(this.step="out",i.forEach((o,l)=>o.way=[[ym[0],ym[1]+l*.1],[Su[0],Su[1]+(1-l)*.4]])):this.step==="in"&&a&&(this.step="shoot",this.t=0),this.step==="shoot"){let o=this.t;this.t+=t;let l=An(2,this.t/2.2|0);this.shot=[1.3,3.5,5.7].some(c=>o<c&&this.t>=c),i[0].state=lS[l],i[1].state="photo",this.t%2.2<1.5&&(this.say={p:i[l===2?0:1],s:cS[l]})}else for(let o of i)o.state="";for(let o of i){let l=o.way[0],c=this.step==="out"&&o.way.length<2,h=l?ua(l[0]-o.x,l[1]-o.z):0;l&&h<.1&&o.way.shift();let f=l&&h>=.1?1.15:0,u=f?da(l[0]-o.x,l[1]-o.z):o===i[1]?da(s.x-.25-o.x,s.z-o.z):da(i[1].x-o.x,i[1].z-o.z);if(o.yaw+=da(Uo(u-o.yaw),Fo(u-o.yaw))*An(1,t*7),f){let d=An(h,f*t);o.x+=(l[0]-o.x)/h*d,o.z+=(l[1]-o.z)/h*d}o.sp+=(f-o.sp)*An(1,t*8),o.k=c&&h<.5||c&&!l?xm(0,o.k-t*3):An(1,o.k+t*3)}this.step==="out"&&i.every(o=>!o.way.length&&o.k<=0)&&(i.length=0,this.wait=14+Ji()*16)}update(t,e){this.visit(t,e);let i=this.fans.length&&this.step!=="out"&&!e;for(let s of this.d){let r=0,a=s.tx,o=s.tz,l=s.type==="danish"&&e,c=i&&s.type==="danish";if(l)this.lap+=t*1.15,a=Fo(this.lap)*Mr.x*.95,o=Uo(this.lap)*Mr.z*.92,r=An(2.6,ua(a-s.x,o-s.z)*5),s.act="run";else if(c){a=ys.x,o=ys.z;let u=ua(a-s.x,o-s.z);r=u>.12?An(.9,u*3):0,s.act="look",s.t=2}else s.act==="run"&&this.next(s),s.t-=t,s.act==="walk"?ua(a-s.x,o-s.z)<.12||s.t<=0?(s.act="graze",s.t=2+Ji()*4):r=s.fast?1.5:.5:s.t<=0&&this.next(s);s.v+=(r-s.v)*An(1,t*5);let h=da(a-s.x,o-s.z),f=r>.05?da(Uo(h-s.yaw),Fo(h-s.yaw)):0;c&&!r&&(s.yaw+=da(Uo(.1-s.yaw),Fo(.1-s.yaw))*An(1,t*4)),s.yaw+=f*An(1,t*(l?9:4)),s.x+=Uo(s.yaw)*s.v*t,s.z+=Fo(s.yaw)*s.v*t;for(let u of this.d)if(u!==s&&!l&&!c){let d=s.x-u.x,p=s.z-u.z,y=ua(d,p)||.01,g=.34*(s.s+u.s);y<g&&(s.x+=d/y*(g-y)*An(1,t*5),s.z+=p/y*(g-y)*An(1,t*5))}if(!l&&!c&&this.fans.length)for(let u of[...this.fans,{x:ys.x-.1,z:ys.z+.85,gap:.55}]){let d=s.x-u.x,p=s.z-u.z,y=ua(d,p)||.01,g=(u.gap||.3)+.34*s.s;y<g&&(s.x+=d/y*(g-y)*An(1,t*6),s.z+=p/y*(g-y)*An(1,t*6))}s.x=xm(-Mr.x,An(Mr.x,s.x)),s.z=xm(-Mr.z,An(Mr.z,s.z)),s.low+=((s.act==="graze"&&s.v<.15?1:0)-s.low)*An(1,t*3.5)}}};var Oo=[[9,66],[17,43],[27,63],[33,33],[43,52],[50,24],[57,45],[66,64],[70,31],[79,50],[86,27],[93,56]],Ws=(n=>()=>(n=n*16807%2147483647)/2147483647)(77),pa=2e3,vm=900,ex=([n,t])=>[n/100*pa,t/100*vm],hS=(n,t,e=1)=>`<g transform="translate(${n} ${t}) scale(${e})"><ellipse cx="6" cy="4" rx="22" ry="7" fill="#1c3a08" opacity=".35"/><path d="M-3 0h6l-1-22h-4z" fill="#5a3a22"/><circle cy="-32" r="19" fill="#3c7a1c"/><circle cx="-6" cy="-38" r="12" fill="#5fa32a"/></g>`,fS=(n,t,e=1)=>`<g transform="translate(${n} ${t}) scale(${e})"><ellipse cx="10" cy="2" rx="22" ry="6" fill="#1c3a08" opacity=".35"/><path d="M-3 0Q4-26 0-50h5Q10-24 5 0z" fill="#7a5230"/>${[-150,-115,-65,-30,10,170].map(i=>`<path d="M2-50q18-14 34 2q-18-4-34-2z" fill="${i%20?"#4f9424":"#6fb52e"}" transform="rotate(${i} 2 -50)"/>`).join("")}</g>`;function nx(){let n="";for(let a=0;a<120;a++){let o=Ws()*pa,l=50+Ws()*560,c=640+Math.sin(o/170)*45+Math.sin(o/61)*14;l>c-60||Oo.some(h=>{let[f,u]=ex(h);return Math.hypot(f-o,(u-l)*1.3)<105})||(n+=l>c-130||a%5===0?fS(o,l,.8+Ws()*.5):hS(o,l,.7+Ws()*.6))}let t=(a,o=1)=>{let l=`M0 0H${pa}V${640+a}`;for(let c=pa;c>=0;c-=20)l+=`L${c} ${(640+Math.sin(c/170)*45+Math.sin(c/61)*14*o+a).toFixed(0)}`;return l+"Z"},e="",i=null;for(let a of Oo){let[o,l]=ex(a);e+=i?`C${(i[0]+o)/2} ${i[1]} ${(i[0]+o)/2} ${l} ${o} ${l}`:`M-40 ${l+40}L${o} ${l}`,i=[o,l]}let s=(a,o,l)=>`<path d="M${a} ${o}q${l*.3} -46 ${l*.55} -30t${l*.45} 26l-14 60q-${l*.3} 34 -${l*.5} 10t-${l*.42} -4z" fill="#8a4e22"/><path d="M${a} ${o}q${l*.3} -46 ${l*.55} -30t${l*.45} 26q-${l*.3} 22 -${l*.5} 8t-${l*.5} -4z" fill="#9ccb2c"/><path d="M${a+l*.25} ${o+10}l8 42M${a+l*.5} ${o+12}l-4 46M${a+l*.75} ${o+8}l4 40" stroke="#5e3112" stroke-width="7" fill="none"/>`,r=(a,o,l,c)=>`<g transform="translate(${a} ${o})"><g class="boat" style="animation-delay:-${c}s"><path d="M-44 0h92l-16 24h-62z" fill="${l}" stroke="#26132c" stroke-width="4"/><path d="M-14 0v-20h34v20z" fill="#fff" stroke="#26132c" stroke-width="4"/><path d="M4-20v-46l34 40z" fill="#ffc42e" stroke="#26132c" stroke-width="4"/><path d="M-60 30q30 -8 60 0t64 0" stroke="#fff" stroke-width="5" opacity=".6" fill="none"/></g></g>`;return`<svg viewBox="0 0 ${pa} ${vm}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="sea" x2="0" y2="1"><stop stop-color="#2fa9cf"/><stop offset="1" stop-color="#0b4f86"/></linearGradient><linearGradient id="land" x2="0" y2="1"><stop stop-color="#5f971a"/><stop offset="1" stop-color="#a9d232"/></linearGradient></defs><rect width="${pa}" height="${vm}" fill="url(#sea)"/>
<path d="${t(66,.6)}" fill="#7ad0dc" opacity=".45"/><path d="${t(40)}" fill="#bfeae2" opacity=".6"/><path d="${t(26)}" fill="#f0d48c"/><path d="${t(-8)}" fill="#c9a254"/><path d="${t(-14)}" fill="url(#land)"/>
${Array.from({length:26},()=>`<ellipse cx="${Ws()*pa|0}" cy="${Ws()*560|0}" rx="${60+Ws()*120|0}" ry="${20+Ws()*34|0}" fill="${Ws()>.5?"#c2e04c":"#4f8414"}" opacity=".3"/>`).join("")}${s(120,110,240)}${s(760,90,320)}${s(1440,95,260)}${s(1080,470,200)}
<path d="M1235 0q-50 190 20 330t-40 430" stroke="#e9cf86" stroke-width="58" fill="none"/><path d="M1235 0q-50 190 20 330t-40 430" stroke="#39aed0" stroke-width="42" fill="none"/>
<path d="${e}" fill="none" stroke="#2a2014" stroke-width="36" stroke-linecap="round"/><path d="${e}" fill="none" stroke="#f0dfb4" stroke-width="31" stroke-linecap="round"/><path d="${e}" fill="none" stroke="#3a3547" stroke-width="24" stroke-linecap="round"/><path d="${e}" fill="none" stroke="#efe9da" stroke-width="3" stroke-dasharray="18 14"/>${n}${r(420,800,"#c4202e",0)}${r(1080,840,"#2375c9",2)}${r(1690,780,"#1f9e6d",4)}</svg>`}var zo=n=>`<svg class="sky" viewBox="0 0 400 90" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path fill="${n}" d="M0 90V62h18V44h26v18h14V30h8v-8h20v8h8v32h16V52h12l10-9 10 9h12v10h12V20h30v-9h22v51h14V36h28v26h16V50q12-14 24 0v12h14V26h10v-6h22v6h10v36h16V46h24v16h20v28z"/></svg>`;var Ki=Ut.GRID,wr=Ut.buildings,Eu=Ki/2,_m=[{id:"castle",name:"Strong heart",about:"A wall around AB4, with your defences close to it."},{id:"trap",name:"One way in",about:"The wall has one opening. Every defence waits there."},{id:"crowd",name:"Student shield",about:"AB1, AB3 and the halls stand around AB4, so everyone throws together."}],uc=["projector","bowler","sprinkler"],Au=["hall","rasg","ab1","lab"],uS={castle:[...uc,"lab",...Au,"club","store","food","cafe"],trap:[...uc,...Au,"club","store","food","cafe"],crowd:["ab1","hall","lab","rasg",...uc,"club","store","food","cafe"]};function ix(n,t){let e=new Uint8Array(Ki*Ki).fill(1),i=[],s=n.filter(_=>_.type==="wall"),r=n.find(_=>_.type==="ab4"),a=n.find(_=>_.type==="gate");if(!r)return null;let o=(_,m,M,I,R,D)=>{if(_<1||m<1||_+M>Ki-1||m+I>Ki-1)return!1;for(let O=_-R;O<_+M+R;O++)for(let L=m-R;L<m+I+R;L++){let B=e[L*Ki+O],W=O<_||O>=_+M||L<m||L>=m+I;if(B!==1&&!(D&&B===2&&W))return!1}return!0},l=(_,m,M)=>{let I=wr[_.type];for(let R=m;R<m+I.w;R++)for(let D=M;D<M+I.d;D++)e[D*Ki+R]=_.type==="wall"?2:0;i.push({id:_.id,type:_.type,lvl:_.lvl,x:m,y:M})},c=(_,m,M,I)=>{let R=wr[_.type];for(let D of[1,0]){let O=null,L=1e9;for(let B=1;B<Ki-R.w;B++)for(let W=1;W<Ki-R.d;W++){let $=Math.hypot(B+R.w/2-m,W+R.d/2-M);$<L&&o(B,W,R.w,R.d,D,I)&&(L=$,O=[B,W])}if(O)return l(_,...O),!0}return!1};l(r,Eu-3+1,Eu-3+1);let h=Eu+.5,f=Eu+.5,u=t==="trap"?3:0,d=t==="crowd"?0:Math.min(24,Math.floor((s.length+u+4)/4)),p=[],y=[...s],g=[];if(d>=9){let _=Math.round(h-d/2),m=_,M=_+d-1,I=_+(d>>1);for(let R=0;R<d;R++)for(let[D,O]of[[_+R,M],[_+R,m],[_,m+R],[M,m+R]])!(u&&O===M&&Math.abs(D-I)<2)&&!p.some(L=>L[0]===D&&L[1]===O)&&p.push([D,O]);for(let R=2;R<d/2-1;R++)g.push([I-R,M+1],[I+R,M+1]);for(let[R,D]of p)y.length&&l(y.pop(),R,D);if(u)for(let R=M-1;R<=M+2;R++)for(let D=I-1;D<=I+1;D++)e[R*Ki+D]=3}let x=f+Math.max(d/2,5);a&&c(a,h,t==="trap"&&d>=9?x+4:x+3);let b=_=>{let m=uS[t].indexOf(_.type);return m>=0?m:wr[_.type].extra?60:30},T=n.filter(_=>_!==r&&_!==a&&_.type!=="wall").sort((_,m)=>b(_)-b(m)||wr[m.type].w*wr[m.type].d-wr[_.type].w*wr[_.type].d),v=0;for(let _ of T){let m=uc.includes(_.type),M=v++*2.4+.6,I=m&&t==="trap"?[h+(v%2?4:-4),x-1]:m?[h+Math.cos(M)*5,f+Math.sin(M)*5]:t==="crowd"&&Au.includes(_.type)?[h+Math.cos(M)*4,f+Math.sin(M)*4]:[h,f];if(!c(_,...I,m))return null}let w=i.filter(_=>uc.includes(_.type)||Au.includes(_.type)||_.type==="ab4");for(let[_,m]of g)y.length&&o(_,m,1,1,0)&&l(y.pop(),_,m);for(let _ of w){let m=wr[_.type],M=_.y+m.d+1,I=_.y-2,R=_.y+m.d/2>=f?M:I;for(let D=_.x;D<_.x+m.w&&y.length;D++)o(D,R,1,1,0)&&l(y.pop(),D,R)}for(;y.length;)if(!c(y.pop(),h,Ki-3))return null;return i}var $s={ab4:{name:"Computer class",board:'print("Hello VIU")',events:["powercut","robot"]},ab1:{name:"English class",board:"My university",events:["paper","party"]},ab3:{name:"Science lab",board:"Today: a safe mix",events:["boom","robot"]}},ma={start:3.6,end:13.5,pay:150,wait:4*6e4,boost:1.25,boostTime:10*6e4},bm=n=>n==="lab"?"ab3":n,sx=(n,t)=>{let e=$s[n].events;return e[(e.indexOf(t)+1)%e.length]};var{hypot:xa,abs:ko,max:dS,min:ya,sin:ga,atan2:Ru,PI:Cu,random:di,sign:Mm}=Math,dc=(n,t,e)=>dS(t,ya(e,n)),pi=(n,t)=>xa(n.x-t.x,n.z-t.z),wm={field:{side:"foot",L:2.62,Z:1.42,top:1.55,spots:[[-2.4,0],[-1.35,-.75],[-1.1,.8],[.15,-.1]],ball:"foot"},court:{side:"hoop",L:1.98,Z:1.05,top:1.6,spots:[[-1.3,0],[-.7,-.75],[-.3,.7]],ball:"hoop"}},Iu=class{constructor(t){this.kind=t,this.k=wm[t],this.foot=t==="field",this.score=[0,0],this.pause=0,this.cheer=-1,this.b={x:0,y:.1,z:0,vx:0,vz:0,roll:0},this.owner=null,this.fly=null,this.last=null,this.free=0,this.p=[0,1].flatMap(e=>this.k.spots.map(([i,s],r)=>({s:e,i:r,d:e?-1:1,hx:e?-i:i,hz:e?-s:s,x:e?-i:i,z:e?-s:s,vx:0,vz:0,yaw:e?-Cu/2:Cu/2,r:Wn(),act:"",actT:0,hold:0,shots:0,keeper:this.foot&&r===0,wob:di()*6}))),this.take(this.p[this.k.spots.length-1])}take(t){this.owner=this.last=t,this.fly=null,t.hold=.7+di()*1.3,this.b.vx=this.b.vz=0}act(t,e,i){t.act=e,t.actT=i}arc(t,e,i,s){let r=this.b;this.fly={x:r.x,y:r.y,z:r.z,to:t,d:e,h:i,t:0,then:s},this.owner=null}pass(t){let e=null,i=-9;for(let r of this.p)if(r.s===t.s&&r!==t&&!(r.keeper&&!t.keeper)){let a=pi(t,r),o=ya(...this.p.filter(c=>c.s!==t.s).map(c=>pi(c,r))),l=(r.x-t.x)*t.d*.5+o*.9-ko(a-1.4)*.5+di()*.6;l>i&&(i=l,e=r)}if(!e)return;t.yaw=Ru(e.x-t.x,e.z-t.z),this.last=t,this.free=.22;let s=pi(t,e);if(this.foot){this.act(t,"kick",.3);let r=1.6+s*1.35,a=s||1;this.b.vx=(e.x+e.vx*.3-this.b.x)/a*r,this.b.vz=(e.z+e.vz*.3-this.b.z)/a*r,this.owner=null}else this.act(t,"chest",.3),this.arc([e.x+e.vx*.25,.62,e.z+e.vz*.25],.22+s*.14,.18,()=>{let r=this.p.reduce((a,o)=>pi(o,this.b)<pi(a,this.b)?o:a);pi(r,this.b)<.6?this.take(r):this.drop()})}drop(){this.b.vx=(di()-.5)*1.6,this.b.vz=(di()-.5)*1.6,this.fly=null,this.owner=null,this.free=0}shoot(t){let{L:e}=this.k,i=this.b;if(this.last=t,t.yaw=t.d*Cu/2,this.foot){this.act(t,"kick",.35);let s=(di()-.5)*1.25,r=xa(t.d*e-i.x,s-i.z)||1;i.vx=(t.d*e-i.x)/r*5.4,i.vz=(s-i.z)/r*5.4,i.shot=di()<.5,this.free=.16,this.owner=null}else{this.act(t,"shoot",.75);let s=di()<.6,r=s?0:.16;this.b.y=1.1,this.arc([t.d*(e-.3)-t.d*r,1.62,r*(di()-.5)],.72,.75,()=>{s?(this.goal(t.s),this.fly={x:i.x,y:1.6,z:i.z,to:[i.x,.1,i.z],d:.38,h:0,t:0,then:()=>{this.fly=null}}):this.arc([i.x-t.d*(.4+di()*.9),.1,(di()-.5)*1.7],.55,.3,()=>this.drop())})}}goal(t){this.score[t]++,this.cheer=t,this.pause=2.3}restart(){this.pause=0;let t=1-this.cheer;this.cheer=-1;let e=this.p.find(i=>i.s===t&&i.i===this.k.spots.length-1);this.foot?this.b.x=this.b.z=0:(this.b.x=e.x,this.b.z=e.z),this.b.vx=this.b.vz=0,this.b.y=.1,this.take(e)}update(t,e){t=ya(t,.05);let{L:i,Z:s,top:r}=this.k,a=this.b,o=this.p;this.free-=t,this.pause>0&&(this.pause-=t)<=0&&this.restart();let l=this.pause<=0,c=this.owner,h=[0,1].map(f=>o.filter(u=>u.s===f&&!u.keeper).reduce((u,d)=>!u||pi(d,a)<pi(u,a)?d:u,null));for(let f of o){let u,d,p=r,y=dc(a.x*f.d*.55+(c?c.s===f.s?.55:-.35:0),-1.1,1.3);u=f.hx+f.d*y,d=f.hz*.8+a.z*.25+ga(e*.6+f.wob)*.22,l?f.keeper?(u=-f.d*(i-.2),d=dc(a.z*.6,-.42,.42),f===c&&(u+=f.d*.3),p=1.5):f===c?(u=f.d*(i-(this.foot?.6:.75)),d=dc(ga(e*1.3+f.wob)*s*.7,-s,s),p=r*.82):f===h[f.s]&&!(c&&c.s===f.s)&&(u=c?a.x-f.d*.12:a.x+a.vx*.15,d=a.z+(c?0:a.vz*.15),p=r*1.06):(u=f.s===this.cheer?f.x:f.hx,d=f.s===this.cheer?f.z:f.hz,p=1),u=dc(u,-i-.1,i+.1),d=dc(d,-s,s);let g=u-f.x,x=d-f.z,b=xa(g,x),T=f.act==="shoot"?0:ya(p,b*3.4),v=1-Math.exp(-t*6);f.vx+=((b>.02?g/b*T:0)-f.vx)*v,f.vz+=((b>.02?x/b*T:0)-f.vz)*v;for(let _ of o)if(_!==f){let m=f.x-_.x,M=f.z-_.z,I=xa(m,M);I<.36&&I>.001&&(f.x+=m/I*(.36-I)*.3,f.z+=M/I*(.36-I)*.3)}f.x+=f.vx*t,f.z+=f.vz*t,f.speed=xa(f.vx,f.vz),(f.act!=="shoot"&&(f.actT-=t)<=0||f.act==="shoot"&&(f.actT-=t)<=0)&&(f.act="");let w=f.speed>.25?Ru(f.vx,f.vz):Ru(a.x-f.x,a.z-f.z);f.act||(w-=f.yaw,f.yaw+=Ru(ga(w),Math.cos(w))*ya(1,t*9))}if(this.fly){let f=this.fly;f.t+=t;let u=ya(1,f.t/f.d);a.x=f.x+(f.to[0]-f.x)*u,a.z=f.z+(f.to[2]-f.z)*u,a.y=f.y+(f.to[1]-f.y)*u+ga(u*Cu)*f.h,a.roll+=t*8,u>=1&&(this.fly=null,f.then?.())}else if(this.owner&&l){let f=this.owner,u=ga(f.yaw),d=Math.cos(f.yaw),p=1-Math.exp(-t*16),y=f.x+u*.24,g=f.z+d*.24,x=.09;if(this.foot){let v=.05*ga(e*9);y+=u*v,g+=d*v}else y=f.x+u*.2-d*.17,g=f.z+d*.2+u*.17,x=.1+ko(ga(e*7.5))*.48;a.x+=(y-a.x)*p,a.z+=(g-a.z)*p,a.y=(this.foot,x),a.roll+=f.speed*t*9,f.hold-=t;let b=i-f.x*f.d,T=o.filter(v=>v.s!==f.s&&!v.keeper).reduce((v,w)=>pi(w,f)<pi(v,f)?w:v);!f.keeper&&b<(this.foot?1.75:1.45)&&b>(this.foot?0:.4)&&f.hold<1.1?this.shoot(f):f.hold<=0?this.pass(f):pi(T,f)<.4&&di()<t*1.1&&(di()<.45?this.take(T):this.pass(f))}else if(!this.owner){let f=Math.exp(-t*(this.foot?.9:1.8));a.vx*=f,a.vz*=f,a.x+=a.vx*t,a.z+=a.vz*t,a.y+=(.09-a.y)*ya(1,t*12),a.roll+=xa(a.vx,a.vz)*t*9;let u=s+.22;if(ko(a.z)>u&&(a.z=Mm(a.z)*u,a.vz*=-.5),this.foot&&l&&ko(a.x)>i)if(ko(a.z)<.46)this.goal(a.x>0?0:1),a.vx*=.25,a.vz*=.25;else{let d=o.find(p=>p.keeper&&p.d===-Mm(a.x));a.x=d.x,a.z=d.z,this.take(d)}if(ko(a.x)>i+.3&&(a.x=Mm(a.x)*(i+.3),a.vx=0),l&&this.owner===null){for(let d of o)if(pi(d,a)<.27&&(this.free<=0||d!==this.last)&&!(d.keeper&&a.shot&&xa(a.vx,a.vz)>2.5)){a.shot=!1,this.take(d),d.keeper&&(d.hold=.8);break}}}return this}state(t){return this.pause>0&&t.s===this.cheer?"cheer":t.act||(!this.foot&&t===this.owner?"dribble":!this.foot&&this.owner&&this.owner.s!==t.s&&pi(t,this.owner)<.7?"guard":"")}};var rx={ab4:[[17,17]],hall:[[7,7],[11,7],[7,11]],ab1:[[15,7],[20,7],[11,11]],lab:[[25,7]],store:[[7,15],[7,19],[7,23]],club:[[17,12]],food:[[24,11],[24,17],[24,23]],pool:[[28,11]],golf:[[29,15]],deerpark:[[31,31]],garden:[[12,24],[28,23]],field:[[22,27]],court:[[5,32]],sprinkler:[[31,8],[13,15],[17,24],[8,29],[26,14]],projector:[[13,18],[17,27],[31,27]],bowler:[[13,21],[13,29],[30,20]],gate:[[17,36]],minar:[[13,33]],cafe:[[25,33]],busyard:[[33,23]],gym:[[32,4]],hyper:[[28,3]],innov:[[21,3]],rasg:[[34,15]],civil:[[33,20]],plane:[[16,3]],umbrella:[[24,21]]};function ax(n=Date.now()){let t=1,e=[],i=(a,o,l)=>e.push({id:t++,type:a,x:o,y:l,lvl:Xt.maxLevel(a),until:0,last:n-6e5});for(let a in rx)for(let[o,l]of rx[a])i(a,o,l);for(let a=2;a<=37;a++)i("wall",a,2),(a<17||a>23)&&i("wall",a,37),a>2&&a<37&&(i("wall",2,a),i("wall",37,a));let s=Xt.cap(e),r={};for(let a=1;a<=12;a++)r[a]=3;return{v:3,heroes:["antor","mishal","sohan","mysha","protoy"],ideas:s,cha:s,next:t,flowers:r,goal:99,drillAt:0,trained:999,danish:{lvl:10,until:0},drills:9,collected:!0,mute:!1,tiers:{student_m:2,student_f:2,associate:2,cr:2,ta:2,robot:2,drone:2},army:{student_m:26,student_f:32,associate:6,cr:4,ta:4,robot:6,drone:7},queue:[],trainEnd:0,buildings:e}}var vs=(n,t,e=0,i=1e15)=>Number.isFinite(n)?Math.min(i,Math.max(e,n)):t,pS=n=>n&&typeof n=="object"&&!Array.isArray(n)?n:{},Pu=n=>Array.isArray(n)?n:[];function ox(n,t){let e=Ut.buildings,i=new Set,s={},r=1;for(let o of n.buildings)Number.isInteger(o?.id)&&(r=Math.max(r,o.id+1));n.buildings=n.buildings.filter(o=>o&&e[o.type]&&Number.isInteger(o.x)&&Number.isInteger(o.y)&&o.x>=0&&o.y>=0&&o.x+e[o.type].w<=Ut.GRID&&o.y+e[o.type].d<=Ut.GRID&&(s[o.type]=(s[o.type]||0)+1)<=Math.max(...e[o.type].count)),n.buildings.some(o=>o.type==="ab4")||(n.buildings=t.buildings);for(let o of n.buildings)(!Number.isInteger(o.id)||i.has(o.id))&&(o.id=r++),i.add(o.id),o.lvl=Math.round(vs(o.lvl,1,0,Xt.maxLevel(o.type))),o.until=vs(o.until,0),o.last=vs(o.last,Date.now()),o.type==="ab4"&&!o.lvl&&(o.lvl=1);n.next=Math.max(vs(n.next,1),r);let a=Xt.cap(n.buildings);for(let o of["ideas","cha"])n[o]=vs(n[o],t[o],0,a);for(let o of["drillAt","trained","drills","goal","trainEnd"])n[o]=vs(n[o],0);for(let o of["army","flowers","tiers"])n[o]=pS(n[o]);for(let o in n.army)_e[o]?n.army[o]=Math.round(vs(n.army[o],0,0,500)):delete n.army[o];for(let o in n.flowers)Ut.rivals[o-1]?n.flowers[o]=Math.round(vs(n.flowers[o],0,0,3)):delete n.flowers[o];for(let o in n.tiers)_e[o]?.tiers?.[n.tiers[o]-1]||delete n.tiers[o];if(n.queue=Pu(n.queue).filter(o=>_e[o]&&!_e[o].hero),n.done!==void 0&&(n.done=Pu(n.done).filter(Number.isInteger)),n.heroes!==void 0&&(n.heroes=Pu(n.heroes).filter(o=>_e[o]?.buy)),n.team!==void 0){let o=Pu(n.team).filter(l=>l==="shadman"||n.heroes?.includes(l)).slice(0,3);o.length?n.team=o:delete n.team}return n.danish!==void 0&&(n.danish={lvl:Math.round(vs(n.danish?.lvl,1,1,_e.danish.tiers.length)),until:vs(n.danish?.until,0)}),n.player!==void 0&&(n.player=String(n.player).slice(0,20)),n.cut&&!(Ut.rivals[n.cut.n-1]&&n.cut.army&&Number.isFinite(n.cut.percent))&&(n.cut=null),n}var Pi=location.hash==="#max";addEventListener("hashchange",()=>location.reload());var{cam:Nt,thumb:Qi}=wu,ce=n=>document.querySelector(n),ue=Ut.GRID,Tc="daffodil-rumble-3d",Ee=()=>Date.now(),se=Ut.buildings,Se=Ut.troops,wa=ce("#view"),Rm=ce("#over"),ct=Rm.getContext("2d"),ke=n=>Math.floor(n).toLocaleString("en"),Qs=n=>n>=3600?`${n/3600|0}h ${n%3600/60|0}m`:n>=60?`${n/60|0}m ${n%60|0}s`:`${Math.ceil(n)}s`,Ie=(n,t=32)=>`<svg viewBox="0 0 ${t} ${t}" aria-hidden="true">${n}</svg>`,Xs='fill="none" stroke-linecap="round" stroke-linejoin="round"',Cm=(n,t,e)=>[0,60,120,180,240,300].map((i,s)=>`<ellipse cx="16" cy="7.5" rx="4.6" ry="7" fill="${s%2?n:t}" transform="rotate(${i} 16 16)"/>`).join("")+`<circle cx="16" cy="16" r="5.4" fill="${e}"/><circle cx="16" cy="16" r="2.8" fill="#00000055"/>`,we={ideas:Ie('<path d="M16 3a10 10 0 0 0-6 18c1 1 1.500 2 1.500 3.500h9c0-1.500.5-2.500 1.500-3.500A10 10 0 0 0 16 3z" fill="#ffd43b" stroke="#5a3a00" stroke-width="2"/><path d="M12 27h8M13 30h6" stroke="#dfe6ea" stroke-width="2.500" stroke-linecap="round"/><path d="M11 12a5 5 0 0 1 4-4" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>'),cha:Ie('<path d="M22 14h3a4 4 0 0 1 0 8h-3" stroke="#5a2408" stroke-width="5" fill="none"/><path d="M22 14h3a4 4 0 0 1 0 8h-3" stroke="#fff" stroke-width="2.500" fill="none"/><path d="M5 11h18l-1.500 13a4 4 0 0 1-4 3.500h-7a4 4 0 0 1-4-3.500z" fill="#fff" stroke="#5a2408" stroke-width="2"/><ellipse cx="14" cy="12" rx="8" ry="2.500" fill="#c65a22"/><path d="M11 7q-2-2 0-4M16 7q-2-2 0-4" stroke="#fff" stroke-width="2" fill="none"/>'),raid:Ie(`<circle cx="16" cy="16" r="10" ${Xs} stroke="#ffd43b" stroke-width="3.500"/><path d="M16 2v9M16 21v9M2 16h9M21 16h9" ${Xs} stroke="#fff" stroke-width="3"/><circle cx="16" cy="16" r="2.500" fill="#ff4b6e"/>`),shop:Ie('<path d="M4 14v14h24V14" fill="#fff"/><path d="M3 5h26l2 9H1z" fill="#ffc42e"/><path d="M8 5h5l-1 9H6zM18 5h5l3 9h-6z" fill="#e2446b"/><path d="M7 18h8v10H7z" fill="#5d2468"/><path d="M18 18h7v5h-7z" fill="#5ab4dd"/>'),squad:Ie('<circle cx="16" cy="9" r="5.500" fill="#ffd9b8"/><path d="M6 28c0-8 4-12 10-12s10 4 10 12z" fill="#ffc42e"/><circle cx="6.500" cy="13" r="3.800" fill="#ffd9b8"/><path d="M0 28c0-6 2-9 6-9 1 0 2 .3 2.500.8C6.500 22 6 25 6 28z" fill="#fff"/><circle cx="25.500" cy="13" r="3.800" fill="#ffd9b8"/><path d="M32 28c0-6-2-9-6-9-1 0-2 .3-2.500.8C25.500 22 26 25 26 28z" fill="#fff"/>'),star:Ie(Cm("#ffe27a","#ffc42e","#f0862a")),on:Ie(`<path d="M4 12v8h6l8 7V5l-8 7z" fill="#fff"/><path d="M22 11q4 5 0 10M26 7q7 9 0 18" ${Xs} stroke="#ffd43b" stroke-width="2.500"/>`),off:Ie(`<path d="M4 12v8h6l8 7V5l-8 7z" fill="#cbb6d2"/><path d="M22 12l8 8M30 12l-8 8" ${Xs} stroke="#ff6a8a" stroke-width="3"/>`),book:Ie('<path d="M16 8C12 5 7 5 3 6v19c4-1 9-1 13 2 4-3 9-3 13-2V6c-4-1-9-1-13 2z" fill="#fff" stroke="#3a1444" stroke-width="1.5"/><path d="M16 8v19M6 11c3-.5 5 0 7 1M6 16c3-.5 5 0 7 1M19 12c2-1 4-1.500 7-1M19 17c2-1 4-1.500 7-1" fill="none" stroke="#c2186b" stroke-width="2" stroke-linecap="round"/>'),heart:Ie('<path d="M16 28C6 20 2 15 2 10a7 7 0 0 1 14-2 7 7 0 0 1 14 2c0 5-4 10-14 18z" fill="#fff"/><path d="M18 9l-7 9h5l-2 7 8-10h-5z" fill="#ff3d8b"/>'),bus:Ie('<path d="M3 7a3 3 0 0 1 3-3h20a3 3 0 0 1 3 3v17H3z" fill="#2aa35f"/><path d="M6 8h9v7H6zM17 8h9v7h-9z" fill="#dff3fb"/><path d="M3 18h26v2H3z" fill="#ffc42e"/><circle cx="9" cy="25" r="3.500" fill="#1d1a20" stroke="#fff" stroke-width="1.500"/><circle cx="23" cy="25" r="3.500" fill="#1d1a20" stroke="#fff" stroke-width="1.500"/>'),rally:Ie('<path d="M4 13v7h5l12 7V6L9 13z" fill="#fff"/><path d="M9 20l2 8h4l-2-7" fill="#ffc42e"/><path d="M25 11l4-3M26 16.500h5M25 22l4 3" stroke="#ffd43b" stroke-width="3" stroke-linecap="round"/>'),home:Ie('<path d="M16 3L2 16h4v12h7v-8h6v8h7V16h4z" fill="#fff" stroke="#1d1a20" stroke-width="1.500"/>'),gear:Ie(`<g stroke="#fff" stroke-width="6">${[0,45,90,135].map(n=>`<path d="M16 3v26" transform="rotate(${n} 16 16)"/>`).join("")}</g><circle cx="16" cy="16" r="9.500" fill="#fff"/><circle cx="16" cy="16" r="4.500" fill="#5d2468"/>`),info:Ie('<path d="M4 6h24v16H15l-6 6v-6H4z" fill="#35c3d6" stroke="#0d4a55" stroke-width="2"/><path d="M9 11h14M9 16h9" stroke="#fff" stroke-width="2.500"/>'),up:Ie('<path d="M16 3l11 12h-6v13H11V15H5z" fill="#5fd33a" stroke="#174d0a" stroke-width="2" stroke-linejoin="round"/>'),cup:Ie('<path d="M9 4h14v8a7 7 0 01-14 0z" fill="#ffc42e" stroke="#7a4a00" stroke-width="1.500"/><path d="M9 6H4c0 5 2 7 6 8M23 6h5c0 5-2 7-6 8" fill="none" stroke="#ffc42e" stroke-width="2.500"/><path d="M14 19h4v5h4v4H10v-4h4z" fill="#f0861f" stroke="#7a4a00" stroke-width="1.500"/>'),build:Ie(`<path d="M5 27L18 14" ${Xs} stroke="#d99a4e" stroke-width="5"/><path d="M13 6l6-3 9 9-3 6-4-4-3 2-5-5 2-3z" fill="#dfe6ea" stroke="#3a3547" stroke-width="1.500"/>`),move:Ie(`<path d="M16 3v26M3 16h26M16 3l-4 5M16 3l4 5M16 29l-4-5M16 29l4-5M3 16l5-4M3 16l5 4M29 16l-5-4M29 16l-5 4" ${Xs} stroke="#3a3547" stroke-width="3.500"/>`),clock:Ie(`<circle cx="16" cy="18" r="11" fill="#fff" stroke="#174d0a" stroke-width="2.500"/><path d="M13 3h6M16 4v4M16 18l5-5" ${Xs} stroke="#174d0a" stroke-width="3"/>`),bed:Ie('<path d="M3 15L16 4l13 11v13H3z" fill="#fff"/><path d="M12 18h8v10h-8z" fill="#5d2468"/>'),badge:Ie(`<circle cx="16" cy="16" r="14" fill="#ffc42e" stroke="#7a4a00" stroke-width="2"/><g transform="translate(3.200 3.200) scale(.8)">${Cm("#fff","#ffe9b0","#f0862a")}</g>`),shield:Ie('<path d="M16 3l11 4v9c0 7-5 11-11 13C10 27 5 23 5 16V7z" fill="#35c3d6" stroke="#0d4a55" stroke-width="2"/><path d="M16 6v20c5-2 8-5 8-10V9z" fill="#fff" opacity=".35"/>'),flag:Ie('<path d="M7 3v27" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M9 4h17l-5 6 5 6H9z" fill="#fff"/>'),tick:Ie(`<path d="M5 17l8 8L28 7" ${Xs} stroke="#fff" stroke-width="5"/>`),no:Ie(`<path d="M7 7l18 18M25 7L7 25" ${Xs} stroke="#fff" stroke-width="5"/>`),arrow:Ie('<path d="M4 12h13V5l12 11-12 11v-7H4z" fill="#ffc42e" stroke="#3a1444" stroke-width="2"/>')},ku=n=>"data:image/svg+xml,"+encodeURIComponent(n.replace("<svg",'<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"')),mS=[ku(Ie(Cm("#8d7a95","#77667f","#5d4d66"))),ku(we.star)],Lm=n=>`<span class="fl">${[1,2,3].map(t=>`<img src="${mS[+(t<=n)]}" alt="">`).join("")}</span>`,Go={};for(let n of["ideas","cha"])Go[n]=new Image,Go[n].src=ku(we[n]);function Ix(){let n=Ee(),t=(e,i,s,r)=>({id:e,type:i,x:s,y:r,lvl:1,until:0,last:n-6e5});return{v:3,tiers:{},ideas:900,cha:700,next:20,flowers:{},goal:0,drillAt:0,trained:0,drills:0,mute:!1,army:{},queue:[],trainEnd:0,buildings:[t(1,"ab4",17,17),t(2,"ab1",11,18),t(3,"food",24,17),t(4,"hall",12,23),t(5,"club",17,12),t(6,"sprinkler",23,23)]}}var F;{let n=localStorage.getItem(Tc);try{F=JSON.parse(n)}catch{}if(!Array.isArray(F?.buildings)||!F.buildings.length){if(n)try{localStorage.setItem(Tc+"-broken",n)}catch{}F=Ix()}}if(!F.v){for(let t of F.buildings)t.x+=3,t.y+=3;let n=F.goal;F.goal+=(n>5)+(n>8)+(n>11),F.v=2}if(F.v<3){let n={fresher:"student_m",cricketer:"student_f"},t={};for(let e in F.army)t[n[e]||e]=F.army[e];F.army=t,F.queue=F.queue.map(e=>n[e]||e),F.tiers={},F.v=3}{let n=F.buildings.filter(t=>!se[t.type]);n.length&&(F.buildings=F.buildings.filter(t=>se[t.type]),F.cha+=300*n.length)}F=ox(F,Ix());Pi&&(F=ax());var lx=!1,Px=!1;function gi(){if(!(Pi||Px))try{localStorage.setItem(Tc,JSON.stringify(F))}catch{lx||(lx=!0,ve("Progress cannot be saved in this browser window"))}}var Ho=()=>be("deerpark")?F.danish||={lvl:1,until:0}:null,cx=()=>({...F.tiers,danish:F.danish?.lvl||1}),ts=n=>!!F.heroes?.includes(n),Zs=()=>F.team||=["shadman",...Aa.filter(ts)].slice(0,Yo),Dm=()=>ts("protoy")?1.15:1,vn=n=>F.buildings.filter(t=>t.type===n),be=n=>Math.max(0,...vn(n).map(t=>t.lvl)),ba=()=>Xt.cap(F.buildings),Vo=()=>Xt.space(F.buildings)+(ts("sohan")?10:0),Lx=()=>F.buildings.filter(n=>n.until).length,Ks=()=>Object.entries(F.army).reduce((n,[t,e])=>n+e*Se[t].space,0),Nm=()=>F.queue.reduce((n,t)=>n+Se[t].space,0),Ec=()=>Object.values(F.flowers).reduce((n,t)=>n+t,0),Wo=n=>se[n].count[be("ab4")-1],hx=()=>1+be("lab"),vc=n=>Math.round(Se[n].cost*Xt.cheapTrain(be("hyper"))),Sa=n=>F.tiers[n]||1,_c=n=>Qi(zs(n,Se[n].hero?1:Sa(n))),Ac=n=>Se[n].time*1e3*Xt.fastTrain(be("gym"))*(ts("mysha")?.8:1),$o=(n,t)=>Xt.time(n,t)*1e3*Xt.fastBuild(be("innov"))*(ts("antor")?.9:1),Dx=()=>1+(ts("mishal")?.1:0)+.05*F.buildings.filter(n=>se[n.type].extra&&n.lvl).length,Um=n=>Xt.rate(n.type,n.lvl)*Dx(),Fm=n=>!n.lvl||n.until?0:Math.min(Xt.holds(n.type,n.lvl),(Ee()-n.last)/6e4*Um(n)),Ar=(n,t)=>{let e=Math.max(0,Math.min(t,ba()-F[n]));return F[n]+=e,e},Cc=[["We are safe at home, but the raids left us with almost nothing. Let us rebuild VIU! First, tap the food court or AB1 to collect what they made.",()=>F.collected],["We need more room. Open the shop and build the engineering complex.",()=>vn("store").length],["Time to gather a squad. Open Squad and recruit 15 students.",()=>F.trained>=15],["Your squad is ready. Open Raid and win a vaffodil at Practice Field.",()=>F.flowers[1]>0],["Upgrade AB4 to level 2. You will see it gain new floors.",()=>be("ab4")>=2],["Build 10 pieces of brick wall to slow raiders down.",()=>vn("wall").length>=10],["Raiders will come one day. Build the main gate in the Defence shop, and guards will watch the entrance.",()=>be("gate")>=1],["Upgrade the auditorium to unlock the CR and the Student Associate.",()=>be("club")>=2],["Build the AB3 labs. Research makes the whole squad stronger.",()=>be("lab")>=1],["Try the defence drill in Raid. Can our campus hold?",()=>F.drills>0],["Build the gym, so your squad trains faster.",()=>be("gym")>=1],["Win 9 vaffodils in total.",()=>Ec()>=9],["Upgrade AB4 to level 3.",()=>be("ab4")>=3],["Build the football ground from Extras in the shop. Two teams will start to play.",()=>vn("field").some(n=>n.lvl)],["Build the Shaheed Minar beside your gate.",()=>be("minar")>=1],["Win 20 vaffodils in total.",()=>Ec()>=20],["Take AB4 all the way to level 5.",()=>be("ab4")>=5],["Beat The Grand Faculty.",()=>F.flowers[12]>0]],gS=["Morning cha","More room","Gather a squad","First vaffodil","The tower grows","Good fences","Guard duty","New faces","Open the labs","Hold the campus","Warm up","Nine in bloom","Taller still","Time to play","We remember","Twenty in bloom","The full tower","The Grand Faculty"],Nx=["Collect ideas or cha","Build the engineering complex","Recruit 15 students","Win a vaffodil at Practice Field","Upgrade AB4 to level 2","Build 10 pieces of brick wall","Build the main gate","Upgrade the auditorium to level 2","Build the AB3 labs","Win the defence drill","Build the gym","Win 9 vaffodils","Upgrade AB4 to level 3","Build the football ground","Build the Shaheed Minar","Win 20 vaffodils","Upgrade AB4 to level 5","Win a vaffodil at The Grand Faculty"],Ux=n=>150+n*150,Fx=()=>Cc.findIndex((n,t)=>!F.done.includes(t)),Tr=n=>!F.done.includes(n)&&!!Cc[n]?.[1](),Ox=()=>Cc.map((n,t)=>t).filter(n=>!F.done.includes(n)).slice(0,5),Om=()=>Ox().filter(Tr);F.done||(F.done=Cc.map((n,t)=>t).filter(n=>n<F.goal));var pn;function Ot(n,t=.08,e="triangle",i=.05,s=n,r=0){if(!(F.mute||!navigator.userActivation?.hasBeenActive))try{pn=pn||new AudioContext,pn.state==="suspended"&&pn.resume();let a=pn.createOscillator(),o=pn.createGain(),l=pn.currentTime+r;a.type=e,a.frequency.setValueAtTime(n,l),a.frequency.exponentialRampToValueAtTime(s,l+t),o.gain.setValueAtTime(1e-4,pn.currentTime),o.gain.setValueAtTime(i,l),o.gain.exponentialRampToValueAtTime(.001,l+t),a.connect(o).connect(pn.destination),a.start(l),a.stop(l+t)}catch{}}var Lu;function Qn(n=.2,t=600,e=.2){if(!(F.mute||!navigator.userActivation?.hasBeenActive))try{if(pn=pn||new AudioContext,!Lu){Lu=pn.createBuffer(1,pn.sampleRate,pn.sampleRate);let o=Lu.getChannelData(0);for(let l=0;l<o.length;l++)o[l]=Math.random()*2-1}let i=pn.currentTime,s=pn.createBufferSource(),r=pn.createBiquadFilter(),a=pn.createGain();s.buffer=Lu,r.type="lowpass",r.frequency.setValueAtTime(t,i),r.frequency.exponentialRampToValueAtTime(60,i+e),a.gain.setValueAtTime(n*.3,i),a.gain.exponentialRampToValueAtTime(.001,i+e),s.connect(r).connect(a).connect(pn.destination),s.start(i,Math.random()*.3),s.stop(i+e),e>.15&&Ot(95,e*.8,"sine",n*.22,34)}catch{}}var Bu=!1;function zx(){Bu=navigator.maxTouchPoints>0&&innerHeight>innerWidth&&innerWidth<=640,ce("#turn").hidden=!Bu}async function xS(){try{await document.documentElement.requestFullscreen({navigationUI:"hide"}),await screen.orientation.lock("landscape")}catch{}zx()}{let n=ce("#turn button");n.hidden=!(document.documentElement.requestFullscreen&&screen.orientation?.lock),n.onclick=xS}var ge="home",Gt=null,Js="campus",te=null,At=null,nt=null,On=null,Rr=!0,fx={},ux,Di=[];function ve(n){let t=ce("#toast");t.textContent=n,t.classList.add("on"),clearTimeout(ux),ux=setTimeout(()=>t.classList.remove("on"),2400)}function kx(n,t){let e=[...n.childNodes],i=[...t.childNodes];if(e.length!==i.length||e.some((s,r)=>s.nodeName!==i[r].nodeName))return n.replaceChildren(...i);e.forEach((s,r)=>{let a=i[r];if(s.nodeType!==1){s.data!==a.data&&(s.data=a.data);return}if(s.dataset?.do!==a.dataset?.do)return s.replaceWith(a);for(let{name:o}of[...s.attributes])a.hasAttribute(o)||s.removeAttribute(o);for(let{name:o,value:l}of a.attributes)s.getAttribute(o)!==l&&s.setAttribute(o,l);kx(s,a)})}function rn(n,t){if(fx[n]===t)return;fx[n]=t;let e=ce(n),i=e.querySelector(".cards,.squad")?.scrollLeft,s=e.contains(document.activeElement)?document.activeElement.dataset.do:0,r=document.createElement("template");r.innerHTML=t,kx(e,r.content);let a=e.querySelector(".cards,.squad");a&&i&&(a.scrollLeft=i),s&&[...e.querySelectorAll("[data-do]")].find(o=>o.dataset.do===s)?.focus({preventScroll:!0})}var yS="student_f2",ji=(n,t,e,i={})=>`<button class="gsq sh ${i.cls||""}" data-do="${n}" ${i.dis?"disabled":""}>${we[t]}<span>${e}</span>${i.cost?`<em>${we[i.res]}${ke(i.cost)}</em>`:""}</button>`,Ma=n=>Math.max(5,Math.ceil((n.until-Ee())/1e3*3)),va=(n,t,e,i="",s="")=>`<button class="sq sh ${i}" data-do="${n}" aria-label="${e}">${we[t]}${i.includes("big")?`<span>${e}</span>`:""}${s}</button>`,vS=(n,t,e="",i)=>`<button class="btn sh ${e}" data-do="${n}" ${i?"disabled":""}>${t}</button>`,pc=n=>`<span data-until="${n}"></span>`,xc=(n,t)=>`<div class="sheetbox">${zo("#1d0a26")}<div class="plaque sh"><span>${n}</span></div><button class="x sh" data-do="close" aria-label="Close">${we.no}</button><div class="in">${t}</div></div>`,Du=n=>`<div class="slab">${zo("#1d0a26")}</div><div class="top"><div class="plaque sh"><span>${n}</span></div><button class="x sh" data-do="close" aria-label="Close">${we.no}</button></div>`,Bx=n=>Xt.loot(n)*Dm()*((nt?.paid??F.flowers[n])===3?.4:1),Xn=null,bs={antor:["I am ANTOR. No machine can hide from me.","I switch off a defence, then you walk past it.","Your builders work faster with my tools."],mishal:["I am MISHAL. Give me a ball and one clear shot!","I kick the ball at their defences first.","After the raid, football on the ground?"],sohan:["I am SOHAN. Stand behind me.","My shield covers everyone who stays close.","I made room for 10 more students in the halls."],mysha:["I am MYSHA. Nobody gets left behind.","I only go where SHADMAN goes.","Stay near me and I will heal you.","New recruits are ready sooner now."],protoy:["I am PROTOY. Blink and you will miss me.","My lightning jumps from one guard to the next.","We bring home more from every raid now."],shadman:["I am SHADMAN. I protect this campus. I join every raid, and I guard our home.","Send me in first. I slam the ground and stun the guards.","AB4 is our heart. Keep it strong!","Bring MYSHA with me. Together we are much stronger.","Good work today. Now let us win more vaffodils."]};function _S(n,t){let e=r=>{let[a,o]=xn(r.x,.8,r.z);return Math.hypot(a-n,o-t)},i=yn.filter(r=>bs[r.type]&&r.x!==void 0).sort((r,a)=>e(r)-e(a))[0];if(!i||e(i)>38*Math.max(.8,Nt.zoom))return!1;let s=bs[i.type];return Xn={t:i.type,s:s[1+Math.random()*(s.length-1)|0]},te=null,i.rest=4,i.act="wave",i.look=Nt.yaw??Math.PI/4,zm.set(i.type,performance.now()+4e3),Ot(392,.1,"square",.03),Ot(587,.14,"square",.03,587,.1),!0}var zm=new Map;function Sm(n,t,e=yS,i="Nila"){ce("#talk").hidden=!1,rn("#talk",`<img src="${Qi(e)}" alt="${i}"><div>${n}<small>${t}</small></div>`)}function Xo(){document.body.className=ge+(Gt?" busy":"")+(ee?" story":"")+(ge==="home"&&!Gt&&(te||At)?" sel":"");let n=ce("#talk");if(rn("#class",ge==="class"&&xi?`<button class="x sh" data-do="leaveclass" aria-label="Leave the class">${we.no}</button>`:""),ge==="class"){for(let a of["#hud","#side","#dock","#ticker","#bar"])rn(a,"");n.hidden=!0,ce("#skip").hidden=!0;return}if(ge==="battle"){let a=nt.sim,o=(c,h)=>`<div class="squad">${c.map(f=>`<button class="unit sh" data-do="pick:${f}" aria-pressed="${On===f}" aria-label="${Se[f].name}, ${a.army[f]} left" ${a.army[f]?"":"disabled"}><i>${Se[f].hero?Se[f].name:Sa(f)>1?"Senior":"Level 1"}</i><img src="${_c(f)}" alt=""><b>${a.army[f]}/${nt.brought[f]}</b></button>`).join("")}${h?`<button class="unit sh" data-do="pick:bus" aria-pressed="${On==="bus"}" aria-label="Bus: drop everyone at one spot"><i>Everyone</i>${we.bus}<b>Bus</b></button>`:""}</div>`;if(rn("#bar",""),ee){rn("#hud",""),rn("#side",""),rn("#ticker",""),rn("#dock",ee.cards?o(ee.cards):""),ce("#skip").hidden=!1,n.hidden=!ee.line,ee.line&&Sm(ee.line,"Tap to continue");return}ce("#skip").hidden=!0,n.hidden=!0,rn("#ticker","");let l=Bx(nt.n)*(1-a.percent/100);rn("#hud",`<div class="place sh">${nt.drill?"Our campus":Ut.rivals[nt.n-1]}<small>${("0"+(Math.max(0,Ut.BATTLE_SECONDS-a.t)/60|0)).slice(-2)}:${("0"+Math.ceil(Math.max(0,Ut.BATTLE_SECONDS-a.t)%60)%60).slice(-2)}</small></div><button class="gsq sh homeb" data-do="end" aria-label="${a.t?"End the raid":"Go home"}">${we.home}</button><div class="res stand sh">${nt.drill?"":`<div class="meter loot"><i style="width:${100-a.percent}%"></i><b class="sh">${ke(l)}</b>${we.ideas}</div>`}<p>${100-a.percent}% standing</p>${nt.drill?"":Lm(a.flowers)}</div>`),rn("#side",nt.done||!a.army?"":(a.pair?`<button class="sq sh ultb ${a.ult>=1?"ready":""}" data-do="ult" style="--q:${Math.floor((a.ult||0)*20)*5}%" aria-label="Ultimate of SHADMAN and MYSHA${a.ult>=1?", ready":""}">${we.heart}</button>`:"")+(nt.drill||a.rallied||!a.raiders.some(c=>c.d.hero)?"":va("rally","rally","Rally: your heroes boost everyone","gold ready"))),rn("#dock",nt.drill?"":o(Object.keys(Se).filter(c=>nt.brought[c]),!nt.bus));return}ce("#skip").hidden=!0;let t=a=>`<div class="meter ${a}"><i data-i="${a}"></i><b class="sh" data-n="${a}"></b>${we[a]}</div>`,e=Om().length,i=Fx();rn("#hud",`<div class="who sh"><h1>${Pi?"Finished campus":`<button data-do="name" aria-label="Change your name">${zu().replace(/[&<>"']/g,a=>`&#${a.charCodeAt(0)};`)||"Add your name"}</button>`}<small>AB4 level ${be("ab4")}</small></h1><p>${we.star}<b>${Ec()}</b></p><p>${we.bed}<b>${Ks()}/${Vo()}</b></p></div><div class="res sh"><div class="two">${t("cha")}${t("ideas")}</div><div class="chip">${we.build}${Ut.BUILDERS-Lx()}/${Ut.BUILDERS}</div>${Li.shown&&!Pi?`<button class="chip cup" data-do="ranks">${we.cup}Leaderboard</button>`:""}</div>`),Hx(0),rn("#side",At?"":(Pi?vS("leave","My campus","sun"):va("open:goals","badge","Objectives",e?"ready":"",e?`<em>${e}</em>`:""))+va("open:drill","shield","Defence drill","",(F.drillAt>Ee(),""))+va("open:raid","raid","Raid","mid")),rn("#dock",At?"":va("open:set","gear","Settings")+va("open:squad","squad","Squad","",Nm()?`<em>${F.queue.length}</em>`:"")+va("open:shop","shop","Shop","mid")),rn("#ticker",At||te||i<0?"":`<button class="sh ${Tr(i)?"got":""}" data-do="open:goals"><i>!</i><span>${Tr(i)?"Objective complete: ":"Objective: "}<b>${Nx[i]}</b></span></button>`);let s="";if(At)s=`<h2 class="sh">${se[At.type].name}</h2><div>${ji("place","build",At.id?"Place":"Build",{dis:!Ta(At),cost:At.id?0:se[At.type].cost,res:se[At.type].res})}${ji("cancel","no",At.many?"Done":"Cancel",{cls:"red"})}</div>`;else if(te&&!Gt){let a=te,o=se[a.type],l=a.lvl+1,c=Xt.maxLevel(a.type),h=a.lvl&&!a.until&&l<=c,f=a.type!=="ab4"&&l>be("ab4");s=`<h2 class="sh">${o.name}${a.lvl&&c>1?` Level ${a.lvl}`:""}</h2>${h&&f?`<p class="sh">Needs AB4 level ${l}</p>`:""}<div>${ji("open:info","info","Info")}${a.until?ji("finishb","clock","Finish",{cls:"green",cost:Ma(a),res:"ideas"}):h?ji("upgrade","up","Upgrade",{dis:f,cost:Xt.cost(a.type,l),res:o.res}):""}${a.lvl&&(o.beds||a.type==="club")?ji("open:squad","squad","Recruit"):""}${a.lvl&&a.type==="ab4"?ji("open:heroes","star","Heroes"):""}${a.lvl&&$s[bm(a.type)]?ji("class:"+a.type,"book","Class"):""}${a.lvl&&a.type==="lab"?ji("open:promote","up","Promote"):""}${a.lvl&&a.type==="deerpark"?ji("open:danish","star","Train"):""}${ji("move","move","Move")}</div>`}rn("#bar",s);let r=s&&(At?"place":"b"+te.id);if(r!==rn.who){rn.who=r;let a=ce("#bar>div");a&&(a.classList.remove("in"),a.offsetWidth,a.classList.add("in"))}if(!F.met&&!Pi&&Rr&&!Gt&&!At&&!te&&!Xn&&(F.met=1,Xn={t:"shadman",s:bs.shadman[0]}),Xn&&!Gt&&!At&&!te)return Sm(Xn.s,`${Se[Xn.t].name}, campus hero`,Xn.t,Se[Xn.t].name);n.hidden=!(Rr&&i>=0&&!Gt&&!At&&!te),n.hidden||Sm(Cc[i][0],Tr(i)?"Done. Tap the gold badge to collect your reward.":"Tap to continue")}var Hu=()=>{let n=Math.max(0,F.trainEnd-Ee());return F.queue.slice(1).forEach(t=>n+=Ac(t)),Math.max(5,Math.ceil(n/1e3*6))},Sr=0,Nu={},Ou=[];function Hx(n){for(let t of["ideas","cha"]){let e=Nu[t]??F[t],i=F[t]-e;Nu[t]=Math.abs(i)<1?F[t]:e+i*(1-Math.exp(-n*7));let s=ce(`[data-n=${t}]`),r=ce(`[data-i=${t}]`);if(!s)continue;let a=ke(Math.round(Nu[t]));s.textContent!==a&&(s.textContent=a),r.style.width=Math.min(98.5,Nu[t]/ba()*98.5).toFixed(1)+"%"}}var bS=(n,t,e)=>Gx(n,...xn(...t),e);function Gx(n,t,e,i){let s=ce(`.meter.${n} svg`)?.getBoundingClientRect();if(s)for(let r=0;r<i;r++)Ou.push({r:n,x:t,y:e,u:s.x+s.width/2,v:s.y+s.height/2,a:(Math.random()-.5)*170,b:-30-Math.random()*80,t:-r*.05})}function MS(n){for(let t=Ou.length-1;t>=0;t--){let e=Ou[t];if(e.t+=n,e.t<0)continue;let i=e.t/.75;if(i>=1){Ou.splice(t,1),ce(`.meter.${e.r}`)?.animate?.([{transform:"scale(1.09)"},{transform:"none"}],160),Ot(880+Math.random()*200,.05,"triangle",.025);continue}let s=i*i*(3-2*i),r=Math.sin(i*Math.PI),a=34-s*6;ct.drawImage(Go[e.r],e.x+(e.u-e.x)*s+e.a*r*(1-i)-a/2,e.y+(e.v-e.y)*s+e.b*r-a/2,a,a)}}function Bo({act:n,title:t,off:e,img:i,corner:s="",cost:r,res:a,note:o,foot:l="",fl:c=""}){return`<${n?"button":"div"} class="card ${e?"off":""}" ${n?`data-do="${n}" ${e?"disabled":""}`:""}><h3 class="sh">${t}</h3><div class="pic"><img src="${i}" alt=""><b class="sh">${s}</b>${c}</div>${r!==void 0?`<div class="cost sh">${we[a]}${ke(r)}</div>`:""}${o?`<small>${o}</small>`:""}${l}</${n?"button":"div"}>`}function qs(){let n=ce("#panel");if(!Gt||At||ge!=="home"){n.hidden=!0,qs.was=null;return}n.hidden=!1,qs.was!==Gt&&(qs.was=Gt,n.className=(Gt==="raid"?"map":"cardy")+" in",clearTimeout(qs.t),qs.t=setTimeout(()=>n.classList.remove("in"),750));let t;if(Gt==="shop"){let s=Object.entries(se).filter(([r,a])=>r!=="ab4"&&a.tab===Js).sort(([r],[a])=>(vn(r).length>=Wo(r))-(vn(a).length>=Wo(a)));t=Du("Shop")+`<div class="tabs" role="tablist">${[["campus","Campus"],["defence","Defence"],["extras","Extras"],["setups","Setups"]].map(([r,a])=>`<button class="sh" role="tab" aria-selected="${Js===r}" data-do="tab:${r}">${a}</button>`).join("")}</div>${Js==="setups"?`<div class="note"><p>Ready-made campuses from the buildings you own. Moving is free, and you can undo it.</p></div><div class="cards setups">${F.before?Bo({act:"setup:back",title:"My old campus",img:xx(F.before.map(r=>({...r,type:F.buildings.find(a=>a.id===r.id)?.type})).filter(r=>r.type)),note:"Undo. Put everything back where it was."}):""}${_m.map(r=>{let a=Bm(r.id);return Bo({act:"setup:"+r.id,title:r.name,off:!a,img:xx(a||[]),note:r.about})}).join("")}</div>`:`<div class="cards">${s.map(([r,a])=>{let o=vn(r).length,l=Wo(r),c=o>=l,h=a.count.findIndex(f=>f>o);return Bo({act:"buy:"+r,title:a.name,off:c,img:Qi(r),corner:`${o}/${l}`,cost:a.cost,res:a.res,note:c?h<0?"All built":`Needs AB4 level ${h+1}`:a.extra?"All production +5%":Xt.perk(r,1)?Xt.perk(r,1):a.time?`Takes ${Qs($o(r,1)/1e3)}`:"Instant"})}).join("")}</div>`}`}else if(Gt==="squad"||Gt==="promote"){let s={};F.queue.forEach(l=>s[l]=(s[l]||0)+1);let r=be("club"),a=Object.entries(Se).filter(([l])=>s0(l)),o=(l,c)=>`${Math.round((c/l-1)*100)}%`;t=Du(`Squad ${Ks()}/${Vo()}`)+`<div class="tabs" role="tablist">${[["squad","Recruit"],["promote","Promote"]].map(([l,c])=>`<button class="sh" role="tab" aria-selected="${Gt===l}" data-do="show:${l}">${c}</button>`).join("")}</div>`,Gt==="squad"?t+=`<div class="note">${F.queue.length?`<div class="queue sh"><button class="qb clear" data-do="clearq">${we.no}<span>Clear</span></button><button class="qb fin" data-do="finishq" aria-label="Finish now for ${Hu()} ideas">${we.tick}<span>Finish</span></button>${Object.entries(s).map(([l,c],h)=>`<button data-do="unqueue:${l}" aria-label="Remove one ${Se[l].name}"><img src="${_c(l)}" alt=""><b>\xD7${c}</b>${l===F.queue[0]?pc(F.trainEnd):""}</button>`).join("")}</div><p>Finish now: ${ke(Hu())} ideas. Tap a face to remove one.</p>`:`<p>${Ks()>=Vo()?"Your halls are full. Time to raid.":"Pick who to recruit. Your heroes and the captain always come along for free."}</p>`}</div><div class="cards">${a.map(([l,c])=>Bo({act:"train:"+l,title:c.name,off:r<c.unlock,img:_c(l),corner:r<c.unlock?"":`\xD7${F.army[l]||0}`,cost:vc(l),res:"cha",note:r<c.unlock?`Needs auditorium level ${c.unlock}`:`${c.about}. ${c.space} ${c.space>1?"beds":"bed"}.`})).join("")}</div>`:t+=`<div class="note"><p>A promotion counts for everyone of that kind, now and later.</p></div><div class="cards">${a.map(([l,c])=>{let h=Sa(l),f=h>=i0(l),u=c.tiers[f?h-1:h],d=Dr(l,1),p=Dr(l,2),y=r<c.unlock?`Needs auditorium level ${c.unlock}`:be("lab")<u.need?`Needs AB3 labs level ${u.need}`:"";return Bo({act:"promote:"+l,title:c.name,off:f||!!y,img:Qi(zs(l,2)),corner:u.name,cost:f?void 0:u.cost,res:"ideas",note:f?"Promoted":y||`+${o(d.hp,p.hp)} health, +${o(d.dmg,p.dmg)} damage, faster hits`})}).join("")}</div>`}else if(Gt==="heroes"){let s=Zs(),r=Nc(s),a=s.includes("mysha");t=Du(`Team ${s.length}/${Yo}`)+`<div class="note"><p>${r?`<b class="combo">${r.name}</b> ${n0(r)}.`:"Pick three heroes for the raid. Every team of three has its own combo."}${a?" SHADMAN and MYSHA have their ultimate.":""}</p></div><div class="cards heroes">${["shadman",...Aa].map(o=>{let l=Se[o],c=l.buy,h=!c||ts(o),f=!h&&be("ab4")<c.need,u=s.includes(o);return Bo({act:(h?"join:":"hire:")+o,title:l.name,off:f,img:_c(o),corner:h?u?'<i class="intm">In team</i>':"Tap to add":"",cost:h?void 0:c.price,res:c?.res,note:f?`Needs AB4 level ${c.need}`:`<span>${l.about.replace("The campus hero. ","")}${o==="mysha"?". Only goes with SHADMAN":""}</span><b>${l.perk}</b>`})}).join("")}</div>`}else if(Gt==="raid"){let s=Math.min(12,1+Math.max(0,...Object.keys(F.flowers).filter(u=>F.flowers[u]>0).map(Number))),r=F.drillAt>Ee();(!Sr||Sr>s)&&(Sr=s);let a=Sr,[o,l]=Oo[a-1],c=F.best?.[a]??[0,50,75,100][F.flowers[a]||0],h=!Ks(),f=ke(Xt.loot(a)*Dm()*(F.flowers[a]===3?.4:1));t=`<aside class="drill"><div class="plaque sh"><span>Defence</span></div><img src="${Qi("ab4",be("ab4"))}" alt=""><p>Raiders attack your own campus. Hold them off for a reward. No losses.</p><button class="slant sh" data-do="drill" ${r?"disabled":""}>${r?pc(F.drillAt):"Start drill"}</button></aside>
<div class="world"><div class="plaque sh"><span>Raid</span></div><div class="land"><div class="sheet">${qs.svg||=nx()}${Oo.map(([u,d],p)=>{let y=p+1,g=y>s;return`<button class="spot ${g?"lock":""}" style="left:${u}%;top:${d}%" data-do="spot:${y}" aria-pressed="${y===a}" ${g?"disabled":""} aria-label="${Ut.rivals[p]}${g?", locked":""}"><img src="${Qi("ab4",Math.min(5,Math.ceil(y/2.4)))}" alt=""><b class="sh">${Ut.rivals[p]}</b>${g?"":Lm(F.flowers[y]||0)}</button>`}).join("")}
<div class="deal ${o>72?"left":""} ${l>45?"up":""}" style="left:${o}%;top:${l}%">${zo("#1d0a26")}<h2 class="sh">${Ut.rivals[a-1]}</h2><dl><dt>Best raid</dt><dd>${c}%</dd><dt>Available loot</dt><dd>${we.ideas}${f}</dd><dd class="two">${we.cha}${f}</dd><dt>Your squad</dt><dd>${Ks()}/${Vo()}</dd></dl><button class="slant sh" data-do="${h?"show:squad":"raid:"+a}">${h?"Recruit first":"Raid"}</button></div></div></div></div><button class="x sh" data-do="close" aria-label="Close">${we.no}</button>`}else if(Gt==="goals"){let s=Js==="claimed",r=s?F.done:Ox();t=`${Du("Objectives")}<div class="tabs"><button class="sh" data-do="tab:active" aria-selected="${!s}">Active</button><button class="sh" data-do="tab:claimed" aria-selected="${s}">Claimed</button></div><div class="goals">${r.map(a=>`<button class="goal ${s?"old":Tr(a)?"got":""}" data-do="claim:${a}" ${s||!Tr(a)?"disabled":""}><span><b class="sh">${gS[a]}</b>${Nx[a]}</span><em class="sh">${s?"Claimed":`<small>${Tr(a)?"Tap to claim":"Reward"}</small>${ke(Ux(a))}${we.ideas}${we.cha}`}</em></button>`).join("")||`<p>${s?"Rewards you claim are kept here.":"You finished every objective."}</p>`}</div>`}else if(Gt==="drill"){let s=F.drillAt>Ee();t=xc("Defence",`<div class="stage"><figure><img src="${Qi("ab4",be("ab4"))}" alt=""></figure></div><p>Raiders attack your own campus. Keep more than half of it standing to win ${ke(200*be("ab4")**2)} ideas and cha. You lose nothing.</p>${s?`<p>Next drill in ${pc(F.drillAt)}</p>`:""}<button class="slant sh" data-do="drill" ${s?"disabled":""}>Start drill</button><button class="slant sh blue" data-do="setups">Suggested setups</button>`)}else if(Gt==="danish"){let s=Ho();if(!s)Gt=null;else{let r=s.lvl+1,a=s.lvl>=er.max,o=Dr("danish",s.lvl),l=a?null:Dr("danish",r),c=(h,f)=>`${h} ${Math.round(o[f])}${l?` <b>+${Math.round(l[f])-Math.round(o[f])}</b>`:""}`;t=xc("Danish",`<div class="stage"><figure><img src="${Qi(zs("danish",s.lvl))}" alt=""><figcaption class="sh">Level ${s.lvl}</figcaption></figure></div><p>${c("Health","hp")}, ${c("damage","dmg")}</p><p class="dim">Danish joins your raids and guards your campus.${s.lvl<6?" Golden antlers at level 6.":""}</p>${a?"<p>Top level reached.</p>":s.until?`<p>Training to level ${r}. Ready in ${pc(s.until)}</p><button class="slant sh" data-do="rushdanish">Finish now ${we.ideas}${ke(Ma(s))}</button>`:`<p>Training takes ${Qs(er.time(r))}</p><button class="slant sh" data-do="traindanish">Train ${we.cha}${ke(er.cost(r))}</button>`}`)}}else if(Gt==="set")t=xc("Settings",`<button class="slant sh ${F.mute?"off":""}" data-do="mute">Sound: ${F.mute?"off":"on"}</button><button class="slant sh" data-do="replay">Watch the opening again</button>${Li.shown?`<button class="slant sh blue" data-do="account">${Li.user?"My account":"Log in or create account"}</button>`:""}<p class="dim">${Li.user?.ok&&!Li.user.stale?"Your campus is saved online by itself.":"Your campus saves by itself on this device."}</p>`);else if(te){let s=te,r=se[s.type],a=s.lvl+1,o=Xt.maxLevel(s.type),l=s.lvl&&a<=o,c=s.type!=="ab4"&&a>be("ab4"),h=r.about;if(s.lvl&&r.makes&&(h=`Makes ${ke(Um(s))} ${r.makes} a minute${l?`. Next level: ${ke(Xt.rate(s.type,a)*Dx())}`:""}.`),s.lvl&&r.beds&&(h=`Houses ${Xt.beds(s.type,s.lvl)}${l?`. Next level: ${Xt.beds(s.type,a)}`:""}.`),s.lvl&&Xt.perk(s.type,1)&&(h=`${Xt.perk(s.type,s.lvl)}${l?`. Next level: ${Xt.perk(s.type,a).match(/\d+%?/)[0]}`:""}.`),r.extra&&(h+=" All production +5%."),s.lvl&&r.crew){let f=Xt.crew(s.type,s.lvl),u=d=>Math.round(r.crew.dmg*Xt.dmgMul(d));h=`${h===r.about?"":h+" "}${r.crew.says?r.crew.says(f):`${f} students throw things from the roof`}, ${u(s.lvl)} damage each time.${l&&r.crew.gun?` Next level: ${u(a)}.`:""}`}if(s.lvl&&s.type==="ab4"&&(h=`${ke(Xt.hp(s.type,s.lvl))} health. ${h.replace(r.about,"")}`),s.type==="club"&&l){let f=Object.values(Se).filter(u=>u.unlock===a);h=f.length?`Level ${a} unlocks the ${f.map(u=>u.name).join(" and the ")}.`:h}t=xc(r.name,`<div class="stage"><figure><img src="${Qi(s.type,Math.max(1,s.lvl))}" alt=""><figcaption class="sh">${s.lvl?o>1?`Level ${s.lvl}`:"":"Building"}</figcaption></figure>${l?we.arrow+`<figure><img src="${Qi(s.type,a)}" alt=""><figcaption class="sh">Level ${a}</figcaption></figure>`:""}</div><p>${h}</p>${h===r.about?"":`<p class="dim">${r.about}</p>`}${s.until?`<p>Ready in ${pc(s.until)}</p>`:l&&c?`<p>Upgrade AB4 to level ${a} first.</p>`:l&&r.time?`<p>Building takes ${Qs($o(s.type,a)/1e3)}</p>`:!l&&o>1&&s.lvl?"<p>Top level reached.</p>":""}`)}let e=ce("#panel .land")?.scrollLeft;rn("#panel",t);let i=ce("#panel .land");i&&(e===void 0||qs.spot!==Sr&&e===void 0?i.scrollLeft=Oo[Sr-1][0]/100*i.scrollWidth-i.clientWidth/2:i.scrollLeft=e),qs.spot=Sr}var dx={0:["@food"],1:["open:shop","buy:store","place"],2:["open:squad","train:student_m"],3:["open:raid","raid:1"],4:["@ab4","upgrade"],5:["open:shop","tab:defence","buy:wall","place"],6:["open:shop","tab:defence","buy:gate","place"],7:["@club","upgrade"],8:["open:shop","buy:lab","place"],9:["open:drill","drill"],10:["open:shop","buy:gym","place"]};function Vx(n){let t=dx[n];if(!t)return null;let e=Ks()+Nm()>=Vo(),i=h=>F.ideas>=Ma(h),s=h=>{let f=F.buildings.find(u=>se[u.type].makes===h&&u.lvl&&!u.until&&Fm(u)>Xt.holds(u.type,u.lvl)*.04);return f?["@"+f.type]:null},r=()=>F.queue.length&&(e||n===2&&F.trained+F.queue.length>=15)?F.ideas>=Hu()?["open:squad","finishq"]:null:e?["open:raid","raid:1"]:F.cha>=vc("student_m")?dx[2]:s("cha");if(n===2)return r();if(n===3)return Ks()?t:r();let a=t[0][0]==="@"&&t[1]==="upgrade"&&t[0].slice(1),o=t.find(h=>h.startsWith("buy:"))?.slice(4),l=a||o;if(!l||At)return t;let c=vn(l).find(h=>h.until);return c&&l!=="wall"?i(c)?["@"+l,"finishb"]:null:F[se[l].res]>=Xt.cost(l,a?vn(l)[0].lvl+1:1)?t:s(se[l].res)}function Wx(){let n=ce("#arrow"),t=Fx(),e=Om()[0],i=ge==="home"&&!Pi?e!==void 0&&!At?["open:goals","claim:"+e]:Vx(t):null,s=null,r=null;if(i)for(let u of i){if(u[0]==="@"){let p=!Gt&&!At&&vn(u.slice(1))[0];if(p&&te!==p){let y=se[p.type],[g,x]=xn(p.x+y.w/2,gs(p.type,p.lvl)+.4,p.y+y.d/2);r={x:g,y:x-(y.makes?44:0),width:0,height:0,right:g}}continue}let d=document.querySelector(`[data-do="${u}"]:not(:disabled)`);d&&d.offsetParent!==null&&d.getAttribute("aria-selected")!=="true"&&!((Gt||At)&&u.startsWith("open"))&&!(te&&!At&&!Gt&&i[0][0]==="@"&&u!=="upgrade"&&u!=="finishb")&&(s=d,r=d.getBoundingClientRect())}if(ee?.at){let[u,d]=xn(ee.at[0],0,ee.at[1]);r=null,ce("#hand").hidden=!1,ce("#hand").style.transform=`translate(${u}px,${d}px)`}else ce("#hand").hidden=!0;if(ee?.cardAt&&(s=ce("#dock .unit"),r=s?.getBoundingClientRect()),n.hidden=!r||r.x+r.width/2>innerWidth||r.x<-20,n.hidden)return;let a=s&&!Gt&&s.closest("#side,#dock")&&!s.classList.contains("unit"),o=a&&r.x<innerWidth/2,l=!!s?.closest(".tabs"),c=s?.dataset.do==="place",h=!c&&s?.closest("#bar")&&ce("#bar h2"),f=a&&!o||l||c;n.className=o?"side":f?"right":"",n.style.left=(o?r.right+8:l?r.x+48:f?r.x-8:r.x+r.width/2)+"px",n.style.top=(a||f?r.y+r.height/2:h?h.getBoundingClientRect().y-4:s?.classList.contains("card")?r.y+r.height*.5:r.y-6)+"px"}var $x=["localhost","127.0.0.1"].includes(location.hostname),Im=$x&&new URLSearchParams(location.search).get("cloud")?.match(/^\d+$/)?.[0],Tm=Im&&`http://127.0.0.1:${Im}`,km=new Lc(Im?{apiKey:"test",projectId:"test",owner:"owner",auth:Tm,token:Tm,db:Tm}:Pi?{}:t0,localStorage),Li=e0(km,{store:localStorage,name:()=>zu(),card:()=>({name:zu(),flowers:Ec(),build:F.buildings.reduce((n,t)=>n+(t.type==="wall"?0:t.lvl),0),ab4:be("ab4")}),hidden:()=>!!F.hideMe,hide(n){F.hideMe=n,gi()},needs:()=>!Pi&&(!zu()||gx()),heroes:()=>gx()?Aa.map(n=>({id:n,name:Se[n].name,about:Se[n].about,perk:Se[n].perk,img:_c(n)})):[],start(n,t){if(F.player=n,F.picked=!0,Aa.includes(t)&&!ts(t)){let e=Zs();(F.heroes||=[]).push(t),F.team=Uc(e,t),Xn={t,s:bs[t][0]}}gi(),Ae()},setName(n){F.player=n,gi(),Ae()},read:()=>JSON.stringify(F),started:()=>F.done.length>0||F.trained>0||F.buildings.length>6,idle:()=>ge==="home"&&!At&&!Gt&&!ee,toast:ve,adopt(n){if(n!==null){let t;try{t=JSON.parse(n).buildings?.length}catch{}if(!t)return ve("That save could not be opened.")}Px=!0,n===null?localStorage.removeItem(Tc):localStorage.setItem(Tc,n),location.reload()},info(n){try{let t=JSON.parse(n),e=Object.values(t.flowers||{}).reduce((i,s)=>i+s,0);return`AB4 level ${Math.max(1,...t.buildings.filter(i=>i.type==="ab4").map(i=>+i.lvl||1))}, ${e} vaffodil${e===1?"":"s"}`}catch{return""}},frame:(n,t,e)=>{let i=xc(n,t);return e?i:i.replace(/<button class="x sh".*?<\/button>/,"")}});Li.shown=km.ready||$x;function Xx(){let n=Ee();for(let t of F.buildings)t.last>n&&(t.last=n),t.until&&(t.until=Math.min(t.until,n+(t.span||$o(t.type,t.lvl+1))));F.queue.length&&(F.trainEnd=Math.min(F.trainEnd,n+Ac(F.queue[0]))),F.drillAt=Math.min(F.drillAt,n+3e5);for(let t in F.study||{})F.study[t]=Math.min(F.study[t],n)}document.addEventListener("visibilitychange",()=>{document.hidden||Xx()});function Ae(){Xo(),qs(),Wx(),document.querySelectorAll("[data-until]").forEach(n=>n.textContent=Qs(Math.max(0,(n.dataset.until-Ee())/1e3))),qx()}function qx(){if(ge!=="home")return;if(At)return Lo(At,!Ta(At)),Po(At,Ta(At));Lo(te),Po(null),Io(te,"#fff3b0");let n=te&&se[te.type];br(te?te.x+n.w/2:0,te?te.y+n.d/2:0,(n?.def||n?.crew)?.range)}function js(n){let t=new Set(F.buildings.map(e=>e.id));lc(t),_u(F.buildings);for(let e of F.buildings)Ao(e.id,e,{pop:n===e.id});xu(F.buildings)}function _s(n,t){return F[t]<n?(ve(n>ba()?"Upgrade the engineering complex to hold that much":`You need ${ke(n-F[t])} more ${t}`),Ot(160,.15,"square",.03),!1):(F[t]-=n,!0)}function Ta(n){let t=se[n.type];return n.x<1||n.y<1||n.x+t.w>ue-1||n.y+t.d>ue-1?!1:!F.buildings.some(e=>{if(e.id===n.id)return!1;let i=se[e.type];return n.x<e.x+i.w&&n.x+t.w>e.x&&n.y<e.y+i.d&&n.y+t.d>e.y})}function px(n){let t=se[n.type];if(n.x===void 0){let e={x:Nt.tx,y:Nt.tz},i=1e9,s=t.w>1?1:0;for(let r of[s,0]){for(let a=1;a<ue-t.w;a++)for(let o=1;o<ue-t.d;o++){let l=Math.hypot(a+t.w/2-e.x,o+t.d/2-e.y);l<i&&Ta({...n,x:a,y:o})&&!(r&&F.buildings.some(c=>{let h=se[c.type];return a-r<c.x+h.w&&a+t.w+r>c.x&&o-r<c.y+h.d&&o+t.d+r>c.y}))&&(i=l,n.x=a,n.y=o)}if(n.x!==void 0)break}n.x===void 0&&(n.x=1,n.y=1)}At=n,te=null,Gt=null,Nt.tx=n.x+t.w/2,Nt.tz=n.y+t.d/2}function Gu(n){let t=se[n.type];En(n.x+t.w/2,gs(n.type,n.lvl)*.8,n.y+t.d/2,34,{v:3.5,up:6,g:7,s:.11,d:1.1,w:t.w,c:["#ffc42e","#ff5a9e","#35b8e0","#7bd14a","#fff"]})}var mx=n=>n.time&&Lx()>=Ut.BUILDERS?(ve("Both builders are busy. Wait for one to finish."),!1):!0,gx=()=>!F.picked&&!F.heroes?.length,zu=()=>F.player||Li.user?.name||"",Ea={name(){Li.rename()},ranks(){Gt=null,Li.ranks()},account(){Gt=null,Ae(),Li.open()},open(n){n==="promote"&&(n="squad",Js="promote"),n==="goals"&&(Js="active"),n==="shop"&&(Js="campus"),Gt=Gt===n?null:n,n!=="info"&&(te=null),Rr=!1,Ot(480,.06)},show(n){Gt=n;let t=ce(".cards");t&&(t.scrollLeft=0)},close(){if(Gt==="info"){Gt=null;return}Gt=null,te=null},tab(n){Js=n;let t=ce(".cards");t&&(t.scrollLeft=0)},mute(){F.mute=!F.mute},claim(n){if(n=+n,!Tr(n))return;let t=Ux(n),e=ce(`[data-do="claim:${n}"] em`)?.getBoundingClientRect(),i=Ar("ideas",t),s=Ar("cha",t);if(F.done.push(n),Rr=!0,ve(i<t||s<t?`Reward claimed: ${ke(i)} ideas and ${ke(s)} cha. Your stores are full.`:"Reward claimed!"),e)for(let r of["ideas","cha"])Gx(r,e.x+e.width/2,e.y+e.height/2,8);[523,659,784].forEach((r,a)=>Ot(r,.18,"triangle",.07,r,a*.09)),Om().length||(Gt=null)},finishb(){let n=te;if(n?.until&&Ma(n)>ba())return ve(`Too much work to finish now. You can when ${Qs(ba()/3)} are left.`);!n?.until||!_s(Ma(n),"ideas")||(n.until=Ee(),Wu())},replay(){Gt=null,qu(()=>sy())},skip(){iy()},buy(n){let t=se[n];if(!(vn(n).length>=Wo(n)||!mx(t))){if(F[t.res]<t.cost)return _s(t.cost,t.res);px({type:n,lvl:1,many:n==="wall"})}},place(){let n=At;if(!n||!Ta(n))return;if(n.id){let i=F.buildings.find(s=>s.id===n.id);return i.x=n.x,i.y=n.y,At=null,te=i,js(i.id),Ot(300,.1)}let t=se[n.type];if(vn(n.type).length>=Wo(n.type)||!_s(t.cost,t.res)){At=null;return}let e=F.next++;if(F.buildings.push({id:e,type:n.type,x:n.x,y:n.y,lvl:t.time?0:1,until:t.time?Ee()+$o(n.type,1):0,span:$o(n.type,1),last:Ee()}),js(e),Ot(200,.12,"square",.04,320),En(n.x+t.w/2,.2,n.y+t.d/2,14,{w:t.w,c:"#e0d6bd",s:.16,s1:.4,up:1,g:0,v:1.2}),n.many&&vn(n.type).length<Wo(n.type)&&F[t.res]>=t.cost){let[i,s]=n.dir||[1,0];for(let[r,a]of[[i,s],[s,i],[-s,-i],[-i,-s]])if(Ta({...n,x:n.x+r,y:n.y+a})){n.x+=r,n.y+=a,n.dir=[r,a];break}}else At=null},cancel(){let n=F.buildings.find(t=>t.id===At?.id);At=null,te=n||null},move(){let n=te;n&&px({id:n.id,type:n.type,lvl:n.lvl,x:n.x,y:n.y})},upgrade(){let n=te;if(!n||n.until||n.lvl>=Xt.maxLevel(n.type)||n.type!=="ab4"&&n.lvl>=be("ab4"))return;let t=se[n.type];mx(t)&&(Yx(n,!0),_s(Xt.cost(n.type,n.lvl+1),t.res)&&(t.time?(n.span=$o(n.type,n.lvl+1),n.until=Ee()+n.span,Ro(Tn.get(n.id))):(n.lvl++,js(n.id),Gu(n)),Ot(260,.15,"square",.04,520)))},train(n){let t=Se[n];if(!(be("club")<t.unlock)){if(Ks()+Nm()+t.space>Vo())return ve("Your halls are full. Raid, or build another hall.");_s(vc(n),"cha")&&(F.queue.length||(F.trainEnd=Ee()+Ac(n)),F.queue.push(n),Ot(420,.05))}},hire(n){let t=Se[n],e=t?.buy;if(!e||ts(n)||be("ab4")<e.need||!_s(e.price,e.res))return;let i=Zs();(F.heroes||=[]).push(n),i.length<Yo&&!(n==="mysha"&&!i.includes("shadman"))&&(F.team=Uc(i,n)),Gt=null,te=null,Xn={t:n,s:bs[n][0]},ni("hero:hired",{type:n});for(let s of vn("ab4"))Gu(s);[392,523,659,784].forEach((s,r)=>Ot(s,.2,"triangle",.07,s,r*.1))},join(n){if(n!=="shadman"&&!ts(n))return;let t=Zs();F.team=Uc(t,n),n==="mysha"&&!t.includes("shadman")&&F.team.includes("mysha")?ve("MYSHA only goes with SHADMAN, so he joins too."):n==="shadman"&&t.includes("mysha")&&!F.team.includes("mysha")&&ve("MYSHA stays home when SHADMAN is not going."),Ot(F.team.includes(n)?520:320,.1,"triangle",.06,F.team.includes(n)?780:240)},setups(){Gt="shop",Js="setups",te=null},setup(n){let t=n==="back"?F.before:Bm(n);if(!t)return ve("There is no room for this setup.");let e=new Map(t.map(s=>[s.id,s])),i=F.buildings.map(({id:s,x:r,y:a})=>({id:s,x:r,y:a}));if(n==="back"){let s=F.buildings.map(a=>({...a,...e.has(a.id)?{x:e.get(a.id).x,y:e.get(a.id).y}:{}})),r=new Set;for(let a of s)for(let o=a.x;o<a.x+se[a.type].w;o++)for(let l=a.y;l<a.y+se[a.type].d;l++){let c=l*ue+o;if(r.has(c))return ve("A new building stands on an old place, so the old campus does not fit.");r.add(c)}}for(let s of F.buildings){let r=e.get(s.id);r&&(s.x=r.x,s.y=r.y)}F.before=n==="back"?null:i,Gt=null,te=null,yn=[],Vu.clear(),js(),Hm();for(let s of F.buildings)s.type!=="wall"&&Ro(Tn.get(s.id));ve(n==="back"?"Your old campus is back.":`${_m.find(s=>s.id===n).name} is ready. You can undo it in Shop, Setups.`),[330,440,554].forEach((s,r)=>Ot(s,.14,"triangle",.06,s,r*.07))},class(n){let t=vn(n).find(s=>s.lvl),e=bm(n),i=(F.study?.[e]||0)+ma.wait-Ee();if(!(!t||!$s[e])){if(i>0)return ve(`The next class here starts in ${Qs(i/1e3)}.`);wS(n,e)}},leaveclass(){xi&&!xi.over&&(xi.over=!0,bc())},ult(){nt.sim.ultimate()||ve("SHADMAN and MYSHA need a little more time.")},traindanish(){let n=Ho();!n||n.until||n.lvl>=er.max||!_s(er.cost(n.lvl+1),"cha")||(n.until=Ee()+er.time(n.lvl+1)*1e3,Gt=null,ve("Danish started training."),[392,523].forEach((t,e)=>Ot(t,.14,"triangle",.06,t,e*.1)))},rushdanish(){let n=Ho();if(n?.until){if(Ma(n)>ba())return ve(`Too much training to finish now. You can when ${Qs(ba()/3)} are left.`);_s(Ma(n),"ideas")&&(n.until=Ee(),Wu())}},promote(n){let t=Sa(n)+1,e=Se[n].tiers[t-1];!e||be("lab")<e.need||!_s(e.cost,"ideas")||(F.tiers[n]=t,ve(`${Se[n].name}: now ${e.name}`),ni("unit:promoted",{type:n,tier:t}),[440,554,659].forEach((i,s)=>Ot(i,.16,"triangle",.06,i,s*.08)))},clearq(){for(let n of F.queue)F.cha+=vc(n);F.queue=[],Ot(240,.12,"square",.03,160)},finishq(){let n=Hu();if(!(!F.queue.length||!_s(n,"ideas"))){for(let t of F.queue)F.army[t]=(F.army[t]||0)+1,F.trained++,ni("unit:trained",{type:t,tier:Sa(t)});F.queue=[],[523,784].forEach((t,e)=>Ot(t,.12,"triangle",.06,t,e*.07))}},spot(n){Sr=+n,Ot(420,.05)},unqueue(n){let t=F.queue.lastIndexOf(n);t<0||(F.queue.splice(t,1),F.cha+=vc(n),t===0&&F.queue.length&&(F.trainEnd=Ee()+Ac(F.queue[0])))},raid(n){if(n=+n,!Ks())return Gt="squad",ve("Recruit a squad first");vx(()=>{let t=h0(n);return{n,paid:F.flowers[n]||0,map:t,sim:new Ra(t,{...F.army,student_m:(F.army.student_m||0)+Xt.busStudents(be("busyard")),captain:1,...Ho()?{danish:1}:{},...Object.fromEntries(Zs().map(e=>[e,1]))},hx(),{...f0(n),luck:Math.random,tiers:cx(),combo:Nc(Zs())})}})},drill(){if(F.drillAt>Ee())return;let n=be("ab4"),t=Ut.drills[n-1];vx(()=>{let e=F.buildings.map(a=>({...a})),i=new Ra(e,t,n,{home:!0,luck:Math.random,guards:{...r0(F.army,2+n*2),shadman:1,...Ho()?{danish:1}:{},...Zs().includes("mysha")?{mysha:1}:{}},combo:Nc(Zs()),smart:AS(),guardTiers:cx(),guardLvl:hx(),faculty:n>1?1:0,seed:Math.random()*1e4|0}),s=Object.entries(t).flatMap(([a,o])=>Array(o).fill(a)),r=Math.random()*4|0;return{drill:!0,map:e,sim:i,wave:s.map((a,o)=>{let l=6+Math.random()*(ue-12);return{t:a,at:1+o*.5,p:[[l,.5],[.5,l],[l,ue-.5],[ue-.5,l]][(r+(o>s.length/2?1:0))%4]}})}})},pick(n){On=n},rally(){nt.sim.rally()?(ve("Rally! Everyone is faster and stronger."),[392,523,659,784].forEach((n,t)=>Ot(n,.16,"square",.04,n,t*.07))):nt.sim.rallied||ve("Send a hero or the captain in first")},leave(){location.hash=""},end(){if(!ee&&!(!nt||nt.done)){if(!nt.drill&&!nt.sim.t)return bc();Qx()}},home(){bc()}};document.addEventListener("click",n=>{if(n.target.closest("#talk"))return ee?ee.next?.():(Xn?Xn=null:Rr=!1,Ae());let e=n.target.closest("[data-do]");if(!e){n.target.id==="panel"&&(Ea.close(),Ae());return}if(e.disabled)return;let[i,s]=e.dataset.do.split(":");Ea[i](s),ge==="home"&&gi(),Ae()});document.addEventListener("wheel",n=>{let t=n.target.closest?.(".cards,.squad");t&&!n.deltaX&&(t.scrollLeft+=n.deltaY)},{passive:!0});window.goBack=()=>{let n=ce("#account");if(!n.hidden){let t=n.querySelector(".x");return t?.click(),!!t}return ge==="home"&&(At||Gt||te)?(At?At=null:Ea.close(),Ae(),!0):!1};addEventListener("keydown",n=>{n.key!=="Escape"||ge!=="home"||(At?At=null:Ea.close(),Ae())});function Yx(n,t){let e=se[n.type];if(!e.makes)return 0;let i=Fm(n);if(i<1)return 0;let s=Ar(e.makes,i);if(s<1)return t||ve(`No room for more ${e.makes}. Spend some, or upgrade the engineering complex.`),0;n.last=Ee()-(i-s)/Um(n)*6e4,F.collected=!0;let r=gs(n.type,n.lvl);return Di.push({p:[n.x+e.w/2,r+.6,n.y+e.d/2],s:`+${ke(s)}`,r:e.makes,t:0}),bS(e.makes,[n.x+e.w/2,r+.7,n.y+e.d/2],7),Ot(620,.1,"triangle",.06,930),s}var xi=null,Ii=null,Qe=500;function wS(n,t){Gt=null,te=null,Xn=null,Ae(),qu(()=>{ge="class",yn=[],wc.length=0,Di=[];let e=[];for(let l=0;l<3;l++)for(let c=0;c<4;c++)e.push([-3.3+c*2.2,-.5+l*1.75]);let i=Zs().slice(0,3),s=[1,2,0],r=sx(t,F.event?.[t]);(F.event||={})[t]=r,xi={t:n,k:t,e:r,at:0,once:new Set,says:[],dark:0,people:e.map(([l,c],h)=>{let f=h<4&&i[s.indexOf(h)];return{type:f||(h%3===1?"s"+h%4:["student_m","student_f","s0","s1"][h*7%4]),x:l,z:c,r:Wn(),hero:!!f,n:h*1.7}}),tr:Wn(),gr:Wn()},Ii=cm(t,Qe),Ii.write($s[t].board,$s[t].name),br(),Lo(null),Po(null),Io(null);let a=innerHeight<480,o=a?2.5:innerWidth<900?2.4:2.7;Object.assign(Nt,{room:!0,tx:Qe-.1,tz:Qe+(a?-1.1:-.8),x:Qe,z:Qe+1,tzoom:o,zoom:o*.75,tyaw:.5,yaw:.5,glide:1.4,vx:0,vz:0}),Ae()})}function SS(){xi&&(xi=null,dn.toneMappingExposure=1,Ii?.gone(),Ii=null,Nt.room=!1,Nt.tyaw=Nt.yaw=Math.PI/4)}var Uu=(n,t=1.2)=>[Qe+n.x,t,Qe+n.z],mi={x:1.1,z:-2.75},TS={powercut(n,t,e,i){if(e(0,()=>{n.goal=1,Ii.write("",""),Ot(220,.5,"sawtooth",.04,50),i(n.people[9],"Oh no! Power cut!")}),e(1.6,()=>i(n.people[1],"I did not save my code!")),e(3.4,()=>i(mi,"Phones out. We keep going!")),e(6.6,()=>{n.goal=0,Ii.write("Welcome back, light!","Computer class"),[392,523,784].forEach((s,r)=>Ot(s,.2,"triangle",.06,s,r*.08)),i(n.people[6],"Yes! It is back!")}),t>.4&&t<6.4&&Math.random()<.3){let s=n.people[Math.random()*12|0];je(...Uu({x:s.x,z:s.z-.55},1.1),{s:.5,s1:.8,d:.5,a:.5,glow:1,c:"#8fd6ff",vy:0})}return{all:s=>t<1.2?"panic":t<3.2?"look":t<6.6?"phone":t<9?"cheer":"desk",teacher:t<3?"look":t<6.6?"chat":"wave"}},robot(n,t,e,i){e(0,()=>{i({x:5,z:2.6},"Beep. Is this my class?",2.2),Ot(700,.1,"square",.03),Ot(900,.1,"square",.03,900,.15)}),e(1.4,()=>i(n.people[7],"A robot!")),e(4.6,()=>{Ii.write("New student: ROBOT",$s[n.k].name),i(mi,"Welcome! Everyone, say hello.")}),e(6.2,()=>i(n.people[1],"Hello, friend!"));let s=Math.min(1,t/4.2),r=5.1-Math.max(0,s-.72)/.28*1.9,a=3.9-Math.min(1,s/.72)*6.4,o=t>4.2;return jn("robot",Qe+r,Qe+a,o?.15:s<.72?Math.PI:-Math.PI/2,0,1.15,{r:n.gr,t:n.now,dt:n.dt,speed:o?0:1.7,state:o&&t<9?"wave":"",hit:-1,tier:1}),{all:l=>t<1.3?"desk":t<4.4?"look":t<8.6?l.n%3<2?"wave":"cheer":"desk",teacher:t<1.5?"chat":o?"wave":"point",tx:-1.4}},paper(n,t,e,i){e(0,()=>i(mi,"I will write this on the board.",2)),e(1.5,()=>i(n.people[4],"Now! Paper fight!"));let s=t>1.7&&t<6.6;if(s&&(n.toss=(n.toss||0)-n.dt)<0){n.toss=.1;let r=n.people[Math.random()*12|0],a=n.people[Math.random()*12|0];r!==a&&(Do("paper",Uu(r,1.6),Uu(a,1.3),1,.5),r.busy=n.at+.55,En(...Uu(a,1.3),2,{c:["#fff"],v:1.2,up:1.5,s:.06,d:.4}),Ot(420+Math.random()*300,.05,"triangle",.02,260))}return e(6.8,()=>{Ii.write("Clean up time!","English class"),i(mi,"What is going on here?!"),Ot(180,.35,"sawtooth",.05,120)}),e(8.4,()=>i(n.people[1],"Sorry, sir!")),{all:r=>t<1.5?"desk":s?r.busy>n.at?"throw":r.n%3<1.4?"laugh":"cheer":t<6.8?"cheer":t<9?"sad":"desk",teacher:t<6.7?"handup":"warn",back:t<6.6}},party(n,t,e,i){return e(0,()=>i(mi,"No class today. I have a surprise!")),e(2,()=>{Ii.write("Happy birthday!","Class party"),[523,523,587,523,698,659].forEach((s,r)=>Ot(s,.24,"triangle",.06,s,r*.26)),i(n.people[1],"Cha for everyone!")}),t>2&&t<9&&Math.random()<n.dt*34&&$e(Qe-4.5+Math.random()*9.5,4.2,Qe-3.5+Math.random()*7,{vx:(Math.random()-.5)*1.4,vz:(Math.random()-.5)*1.4,vy:-.4,g:1.3,s:.1,s1:.1,d:2,c:["#ffd43b","#ff5fae","#5fe0ff","#7dff9a","#fff"][Math.random()*5|0]}),{all:s=>t<1.6?"desk":t<9?Math.sin(n.at*.8+s.n)>-.2?"cheer":"laugh":"wave",teacher:t<2?"chat":"cheer"}},boom(n,t,e,i){let s=[Qe+.4,1,Qe-3.6];return e(0,()=>i(mi,"One small drop of the blue one...",2.4)),t<3&&Math.random()<n.dt*16&&$e(s[0]+1,1.5+Math.random()*.3,s[2]+.8,{vy:1,s:.07,s1:.14,d:.6,c:["#7fd8ff","#7dff9a","#ff7aa8"][Math.random()*3|0]}),e(3,()=>{Nt.shake=1.2;let[r,a,o]=[s[0]+1,1.5,s[2]+.8];ha(r,a,o,1.6),je(r,a,o,{s:.6,s1:5,d:.5,a:.95,glow:1,c:"#c8ffe0",vy:0});for(let l=0;l<60;l++){let c=Math.random()*6.28,h=1.5+Math.random()*5;$e(r,a,o,{vx:Math.cos(c)*h,vz:Math.sin(c)*h+1,vy:2+Math.random()*4,g:7,s:.13,s1:.2,d:1.2,c:["#5fe0ff","#7dff9a","#ff7aa8","#ffd43b"][l%4]})}Ii.write("B O O M","Science lab"),Qn(.9,500,.7)}),t>3&&t<6&&Math.random()<n.dt*14&&je(Qe-2+Math.random()*6,.6+Math.random(),Qe-3.4+Math.random()*2.5,{s:.8,s1:2.2,d:1.8,vy:.5,a:.4,c:"#8fe6c8",c1:"#d8fff0"}),e(4.6,()=>i(n.people[5],"Again! Again!")),e(6.2,()=>i(mi,"That was... the plan. Yes.")),e(8.4,()=>Ii.write("We learned: less blue","Science lab")),{all:r=>t<3?"look":t<4.4?"panic":t<7.6?"cheer":t<9?"laugh":"desk",teacher:t<3?"point":t<5.6?"daze":"wave",still:t<6}}};function ES(n,t){let e=xi;e.at+=n,e.dt=n,e.now=t;let i=e.at-ma.start,s=(c,h,f=2.6)=>{e.says.push({p:c,s:h,at:e.at,end:e.at+f}),Ot(480,.05,"triangle",.04)};e.once.has("hi")||(e.once.add("hi"),s(mi,`Welcome to ${$s[e.k].name==="Science lab"?"the science lab":$s[e.k].name}.`));let r=(c,h)=>{i>=c&&!e.once.has(c)&&(e.once.add(c),h())},a=i>0?TS[e.e](e,i,r,s):null;e.says=e.says.filter(c=>c.end>e.at),e.dark+=((e.goal||0)-e.dark)*Math.min(1,n*9),dn.toneMappingExposure=1-e.dark*.74;for(let c of e.people){let h=a?a.all(c):Math.sin(t*.5+c.n*2.3)>.8?"handup":"desk",f=h==="throw";jn(c.type,Qe+c.x,Qe+c.z,Math.PI+(f?Math.sin(c.n*5+t)*1.4:0),0,1.15,{r:c.r,t,dt:n,speed:0,throws:1,hit:f?1-Math.min(1,Math.max(0,(c.busy-e.at)/.55)):-1,state:f?"":h,tier:1,floor:.06})}let o=Math.sin(t*.3),l=a&&(a.still||a.back||a.tx!==void 0);if(e.tx=(e.tx??mi.x)+((a?.tx??(l?1.1:1.1+o*.8))-(e.tx??mi.x))*Math.min(1,n*2.5),e.tyaw=(e.tyaw||0)+((a?.back?Math.PI:o*.3)-(e.tyaw||0))*Math.min(1,n*7),mi.x=e.tx,jn("faculty",Qe+e.tx,Qe+mi.z,e.tyaw,0,1.3,{r:e.tr,t,dt:n,speed:0,state:a?.teacher||"chat",tier:1,floor:.06}),e.at>ma.end&&!e.over){e.over=!0;let c=e.k,h=Ar("ideas",ma.pay*be("ab4"));(F.study||={})[c]=Ee(),(F.smart||={})[e.t]=Ee()+ma.boostTime,gi(),bc(),setTimeout(()=>ve(`Class finished: +${ke(h)} ideas. ${se[e.t].name} students throw harder for 10 minutes.`),1700)}}var AS=()=>Object.fromEntries(Object.entries(F.smart||{}).filter(([,n])=>n>Ee()).map(([n])=>[n,ma.boost])),mc={};function Bm(n){let t=F.buildings.map(e=>`${e.id}.${e.lvl}`).join();if(mc.key!==t){for(let e in mc)delete mc[e];mc.key=t}return mc[n]??=ix(F.buildings,n)}var RS={ab4:"#ffffff",wall:"#c8603f",gate:"#ffc42e",sprinkler:"#35b8e0",projector:"#4fae3c",bowler:"#ff9a2e",ab1:"#c08cff",lab:"#c08cff",hall:"#5fe0a0",rasg:"#5fe0a0"},xx=n=>ku(`<svg viewBox="0 0 ${ue} ${ue}"><rect width="${ue}" height="${ue}" rx="3" fill="#5f9f3c"/>${n.map(t=>`<rect x="${t.x+.1}" y="${t.y+.1}" width="${se[t.type].w-.2}" height="${se[t.type].d-.2}" rx=".4" fill="${RS[t.type]||"#4a5a78"}"/>`).join("")}</svg>`),yx=["Tap AB4, then Heroes, to buy heroes and pick your team of three.","Every team of three heroes has its own combo.","MYSHA only goes with SHADMAN. Together they have an ultimate.","Go to a class in AB1, AB3 or AB4. Something always happens there.","Look in Shop, Setups for a ready-made campus.","Students on the AB4 roof throw the hardest.","A CR with low health may run to a teacher for help.","Robots break walls. Send them in before your students.","Pens and notebooks can knock a drone off course.","A pop quiz makes everyone on a Chatro Tower stop throwing for a moment.","Teachers stop fights on both sides. Nobody can hurt them.","Tap a building in a raid to see how far it attacks. Your squad goes for it too.","Bus yards bring extra students to every raid.","Promote your students to Senior in the Squad screen.","Upgrade AB4 to build more of everything."];function Zx(){let n=ce("#load");n.dataset.ready||(n.dataset.ready=1,n.querySelector(".art").innerHTML=zo("#2b0f38")+["robot","captain","shadman","student_f","ta"].map((e,i)=>`<img src="${Qi(e,1,!0)}" class="a${i}" alt="">`).join("")),n.querySelector("p").textContent=yx[Math.random()*yx.length|0];let t=n.querySelector("i");t.style.animation="none",t.offsetWidth,t.style.animation="",n.classList.add("on")}function qu(n){Zx(),setTimeout(()=>{n(),setTimeout(()=>ce("#load").classList.remove("on"),260)},900)}function vx(n){Gt=null,te=null,Ae(),qu(()=>{let t=n();Jx(t),ve(t.drill?"Raiders are coming":"Tap grass to send people in")})}function Jx(n){nt={...n,acc:0,drops:[],brought:{...n.sim.army}},ge="battle",Di=[],Po(null),ty(),Io(null),Lo(null),fm(),lc(),ni("battle:start",{battle:nt.sim,drill:!!n.drill}),_u(nt.sim.b);for(let t of nt.sim.b)Ao(t.i,t,{rival:!n.drill});{let t=n.sim,e=new Set(t.units.map(i=>zs(i.type,i.tier)));for(let i in t.army)t.army[i]&&e.add(zs(i,t.opts.tiers?.[i]||1));om(e)}if(n.drill||ee)for(let t of nt.map)t.lvl&&se[t.type].extra&&Ao("x"+(t.id??t.type),t);xu(nt.map.filter(t=>t.lvl),!!n.drill),On=Object.keys(Se).find(t=>nt.brought[t]),Object.assign(Nt,{tx:ue/2,tz:ue/2+1,tzoom:.86,x:ue/2-5,z:ue/2-5,zoom:.6,glide:1.6,vx:0,vz:0}),Ae()}function Kx(){ge==="battle"&&!nt.drill&&!ee&&!nt.done&&nt.sim.t&&(F.cut={n:nt.n,percent:nt.sim.percent,flowers:nt.sim.flowers,army:{...nt.sim.army}})}function jx({n,percent:t,flowers:e,army:i}){let s=F.flowers[n]||0,r=Xt.loot(n)*Dm()*t/100*(s===3?.4:1),a=Ar("ideas",r),o=Ar("cha",r);for(let l in F.army)F.army[l]=Math.min(F.army[l],i[l]??0);return F.flowers[n]=Math.max(s,e),(F.best||={})[n]=Math.max(F.best[n]||0,t),F.cut=null,{loot:r,a,c:o}}function Qx(){let{sim:n,n:t,drill:e}=nt;if(nt.done)return;nt.done=!0,ni("battle:end",{battle:n,drill:!!e,percent:n.percent}),hc(null),Xo();let i,s;if(e){let a=be("ab4"),o=n.over&&n.percent<50,l=o?200*a*a:0;F.drillAt=Ee()+3e5,o&&(F.drills++,Ar("ideas",l),Ar("cha",l)),i=o?"Campus held!":n.over?"Overrun":"Drill ended",s=`<strong class="sh">${100-n.percent}%</strong><small class="sh">still standing</small><p>${o?`You earned ${ke(l)} ideas and cha.`:n.over?`They took ${n.percent}% of campus. Move defences closer together, or add walls to slow them down.`:"Stay until the last raider is out to earn the reward."}</p>`}else{let a=n.flowers,{loot:o,a:l,c}=jx({n:t,percent:n.percent,flowers:a,army:n.army});i=a?"Raid won!":"Raid lost",s=`${Lm(a)}<strong class="sh">${n.percent}%</strong><small class="sh">knocked down</small><ul class="sh"><li>${we.ideas}${ke(l)}</li><li>${we.cha}${ke(c)}</li></ul><p>${a?"":"Knock down half, or the main tower, to win a vaffodil."}${l<o-1||c<o-1?" Your stores are full.":""}</p>`,[523,659,784].slice(0,a).forEach((h,f)=>Ot(h,.3,"triangle",.07,h,f*.18))}gi();let r=nt;setTimeout(()=>{nt===r&&(ce("#modal").innerHTML=`<div class="win" role="dialog" aria-modal="true" aria-label="${i}"><div class="face"><u></u>${zo("#1d0a26")}</div><div class="plaque sh"><span>${i}</span></div><div class="in">${s}</div><button class="gsq green" data-do="home" aria-label="Back to campus">${we.home}</button></div>`,ce("#modal").hidden=!1,ce("#modal button").focus())},n.over?700:0)}function bc(){ce("#modal").hidden=!0,qu(()=>{nt=null,ge="home",SS(),ce("#modal").hidden=!0,hc(null),lc(),js(),yn=[],Hm(),Ae()})}function Hm(){Object.assign(Nt,{tx:ue/2,tz:ue/2,tzoom:Pi?.86:innerWidth<640?1.15:1.4,x:ue/2,z:ue/2,zoom:.72,glide:1.4,vx:0,vz:0})}function CS(n,t,e){let i=nt.sim;return i.deploy(n,t,e)?(i.army[n]||(On=Object.keys(i.army).find(s=>i.army[s])||On),!0):!1}function ty(){let n=nt.drill&&nt.sim.b.find(t=>t.type==="ab4"&&t.hp>0);n?br(n.cx,n.cy,n.def?.range):br()}function IS(n){nt.reach={b:n,end:performance.now()+5e3},br(n.cx,n.cy,n.def?.range,nt.drill?"#5fd0ff":"#ff4b3a");let t=n.type==="ab4"?"AB4":se[n.type].name;return n.def?`${t} attacks anyone inside the circle`:`${t} does not attack`}function ey(n,t,e){if(e){let o=null,l=30*Math.max(.8,Nt.zoom);for(let c of nt.sim.units)if(bs[c.type]&&c.rx!==void 0){let[h,f]=xn(c.rx,.8,c.rz),u=Math.hypot(h-n,f-t);u<l&&(l=u,o=c)}if(o&&(zm.set(o.type,performance.now()+2500),nt.drill||On===null||!nt.sim.army[On]))return}if(ee){let o=Zi(n,t);e&&ee.tap&&(nt.sim.canDeploy(o.x,o.y)?ee.tap(o.x,o.y):ve("Choose open ground, away from buildings"));return}if(nt.done)return;let i=nt.sim,s=e&&fc(n,t,o=>o.hp>0&&o.type!=="wall"),r=s&&IS(s.b);if(nt.drill)return r&&ve(r);if(s&&!i.raiders.length)return Ot(600,.06,"square",.02,700),ve(r);if(s){i.order(s.b),ve(`Everyone to the ${se[s.b.type].name.replace("AB4 Knowledge","main").toLowerCase().replace("ab","AB")}`),Ot(700,.07,"square",.03,500);return}let a=Zi(n,t);if(!i.canDeploy(a.x,a.y)){e&&ve("Choose open ground, away from buildings");return}if(On==="bus")return nt.bus=!0,On=null,Ot(150,.5,"sawtooth",.03,90),pm(a.x,a.y,()=>{Object.entries(i.army).flatMap(([l,c])=>Array(c).fill(l)).sort((l,c)=>(Se[c].weight==="heavy")-(Se[l].weight==="heavy")).forEach((l,c)=>nt?.drops.push({t:l,at:c*.05,x:a.x,y:a.y}))}),Xo();On&&i.army[On]?(CS(On,a.x,a.y),Xo()):e&&i.left===0&&ve("Everyone is in. Tap a building to give the order.")}var _a=(n,t,e,i)=>{Di.filter(s=>s.t<.8).length<5&&Di.push({p:[n,t,e],s:i,t:0})},_x=0,bx=0;function PS(n){let t=Math.random;for(let e of n){let i=e.air?1.9:.5;if(e.k==="deploy"){if(e.side||!nt.sim.t&&nt.drill)continue;for(let s=0;s<5;s++){let r=s*1.26;je(e.x,.12,e.y,{vx:Math.cos(r)*1.6,vz:Math.sin(r)*1.6,vy:.2,s:.15,s1:.5,d:.5,wait:.24,a:.7,c:"#e9dcae"})}Ot(300,.07,"triangle",.04,520)}else if(e.k==="hit"||e.k==="throw"){let s=e.i===void 0?null:Tn.get(e.i),r=e.tair?1.9:.8;if(e.k==="throw")Do(e.item,[e.x,.95,e.y],[e.tx,r,e.ty]);else{let a=e.tx-e.x,o=e.ty-e.y,l=Math.hypot(a,o)||1,c=Math.min(l,.5)/l;En(e.x+a*c,e.air?1.6:.7,e.y+o*c,3,{c:e.type==="drone"?["#7ff0ff","#fff"]:["#fff","#ffd43b"],v:1.5,up:2,s:.07,d:.3}),performance.now()-_x>90&&(_x=performance.now(),Qn(e.unit?.1:.13,e.unit?1100:600,.07))}s&&im(s)}else if(e.k==="warn")Ze("cone",e.x,e.y,e.r+.6,"#ff9d1c",e.time,e.yaw),_a(e.x,1.9,e.y,"Stop fighting!"),Ot(1150,.22,"square",.025,1e3);else if(e.k==="pacify"){let s=nt.sim.units.filter(r=>r.side===2).sort((r,a)=>Math.hypot(r.x-e.x,r.y-e.y)-Math.hypot(a.x-e.x,a.y-e.y))[0];s&&(s.pushT=nt.sim.t),Nt.shake=Math.max(Nt.shake,.3),Ze("wave",e.x,e.y,e.r,"#fff3a0",.55),Ze("disc",e.x,e.y,e.r,"#ffb01f",.9),En(e.x,.1,e.y,16,{c:"#f4ecd2",v:4,up:1,g:0,s:.12,s1:.3,d:.5}),Ot(220,.25,"sawtooth",.04,90)}else if(e.k==="rage")_a(e.x,1.9,e.y,"I am telling the teacher!"),Ot(600,.3,"sawtooth",.03,1100);else if(e.k==="brave")_a(e.x,1.9,e.y,"I can keep going!");else if(e.k==="appeal")Ze("wave",e.x,e.y,e.r,"#6fd0ff",.7),_a(e.x,1.9,e.y,e.teacher?"Please help us!":"Somebody help!"),Ot(760,.3,"triangle",.05,420);else if(e.k==="quiz")Do("notebook",[e.fx,1,e.fy],[e.x,.4,e.y]),Ze("wave",e.x,e.y,e.r,"#b15cff",.7),Ze("disc",e.x,e.y,e.r,"#8a35d6",1.1),_a(e.x,1.9,e.y,"Pop quiz!"),Ot(880,.1,"square",.025),Ot(880,.1,"square",.025,880,.14);else if(e.k==="emp")$e(e.fx,1.5,e.fy,{to:[e.x,.15,e.y],d:.22,s:.16,c:"#ff8a1f"}),Ze("wave",e.x,e.y,e.r,"#35e0ff",.5),Ze("disc",e.x,e.y,e.r,"#35e0ff",.7),Ot(1400,.2,"sine",.03,200);else if(e.k==="repair")En(e.x,e.air?1.8:1.1,e.y,3,{c:["#5fff7a","#d8ffe0"],v:.6,up:2,g:-1,s:.08,d:.6});else if(e.k==="fall"){let s=e.type!=="wall";if(sm(e.i,nt.sim.b[e.i]),En(e.x,.4,e.y,s?30:7,{w:e.w,h:s?1.6:.4,v:s?3.4:2.2,up:s?8:4,g:11,s:s?.17:.12,d:1.1,c:["#d9d0bb","#b9b1a0","#5a4c5e","#c0563a"]}),s){for(let r=0,a=Math.max(2,e.w*e.d/6|0);r<a;r++)ha(e.x+(t()-.5)*e.w*.7,.4,e.y+(t()-.5)*e.d*.7,.8+t()*.5);if(Qn(.9,420,.8),!nt.drill){for(let a=0;a<9;a++)$e(e.x,1.2,e.y,{vx:(t()-.5)*5,vz:(t()-.5)*5,vy:5+t()*4,g:12,s:.12,d:1,c:a%2?"#ffd43b":"#ff9a2e"});let r=Math.round(Bx(nt.n)/nt.sim.total);ee||Di.push({p:[e.x,2,e.y],s:`+${ke(r)}`,r:"ideas",t:0})}}else Qn(.2,700,.18)}else if(e.k==="out"){let s=e.unit;lm(s.type,s.tier,s.rx??s.x,s.rz??s.y,s.ry??s.yaw,1.3,s.rig,s.d.altitude),En(e.x,.8,e.y,5,{c:["#fff","#ffe14a"],v:2,up:3,s:.08,d:.4}),$e(e.x,.2,e.y,{s:.3,s1:.8,d:.6,c:"#e6dcc0"}),s.type==="robot"?(ha(e.x,.4,e.y,.8),Qn(.5,500,.4)):Qn(.09,900,.1)}else if(e.k==="alarm")_a(e.x,1.9,e.y,["Hey! Stop!","We are under attack!","Over there!","Protect the campus!"][t()*4|0]),Ot(720,.12,"square",.02,980);else if(e.k==="toss"){let s=nt.sim.b[e.i],r=Pp(s.type,s.lvl)[e.s]||[0,2,0],a=[s.cx+r[0],r[1]+1,s.cy+r[2]],o=[e.tx,e.air?1.9:.7,e.ty],l=Math.hypot(a[0]-o[0],a[2]-o[2]),c=e.bag?.75:Math.max(.28,l/13);if(Do(e.item,a,o,e.bag?2.2:.5+l*.1,c),!e.bag)for(let h=0;h<(e.item==="balloon"?7:3);h++)$e(...o,{vx:(t()-.5)*3,vz:(t()-.5)*3,vy:1.5,g:8,s:.06,d:.3,c:e.item==="balloon"?["#8fdcf5","#e6f9ff","#3fb4f0"][h%3]:e.item==="cricket"?"#ffe27a":h%2?"#fff":"#ffd43b",wait:c});performance.now()-bx>160&&(bx=performance.now(),Ot(e.bag?210:520+t()*200,.07,"triangle",.02,e.bag?120:340))}else if(e.k==="ultimate"){Nt.shake=1;for(let[r,a,o]of[[e.r,"#ff5fae",.8],[e.r*.7,"#ffd21f",.6],[e.r*.4,"#fff",.45]])Ze("wave",e.x,e.y,r,a,o);Ze("disc",e.x,e.y,e.r,"#ff7ac0",.9);let s=[e.x,4.6,e.y];for(let[r,a]of e.pair)fa([r,1.6,a],s,{w:.14,d:.6}),je(r,1,a,{s:.6,s1:2.4,d:.5,a:.9,glow:1,c:"#ffd0ea",vy:0});je(...s,{s:.8,s1:4.2,d:.6,a:.95,glow:1,c:"#ffe27a",vy:0});for(let[r,a]of e.hit.slice(0,16))fa(s,[r,.6,a],{w:.11,d:.5,wait:.18});for(let r=0;r<46;r++){let a=t()*6.28,o=2+t()*6;$e(e.x,1+t()*3,e.y,{vx:Math.cos(a)*o,vz:Math.sin(a)*o,vy:2+t()*5,g:9,s:.14,d:1.1,c:["#ff5fae","#ffd21f","#fff"][r%3],wait:.1})}for(let[r,a]of e.healed.slice(0,24))$e(r,1.2,a,{s:.1,d:.9,vy:1.4,c:"#7dff9a"});Di.push({p:[e.x,5,e.y],s:"TOGETHER!",t:0,big:1}),[392,523,659,1047].forEach((r,a)=>Ot(r,.3,"sawtooth",.04,r*1.02,a*.06)),Qn(.9,500,.7)}else if(e.k==="skill"){let s=[e.x,1.1,e.y],r=(a,o,l,c,h=1.2)=>je(a,o,l,{s:.3,s1:h,d:.35,a:.8,glow:1,c,vy:0});if(e.kind==="hack"){let a=nt.sim.b[e.i],o=gs(a.type,a.lvl,!nt.drill)*.7;for(let l=0;l<9;l++)$e(...s,{to:[e.to[0],o,e.to[1]],d:.25+l*.05,s:.1,c:l%2?"#22e6d0":"#fff"});Ze("wave",...e.to,Math.max(a.w,a.d)*.8,"#22e6d0",.7),_a(e.to[0],o+1.4,e.to[1],"Hacked!"),Ot(1200,.08,"square",.025,300),Ot(900,.08,"square",.025,200,.1)}else if(e.kind==="kick"){for(let a=0;a<10;a++)$e(...s,{to:[e.to[0],.9,e.to[1]],d:.2+a*.02,s:a?.22-a*.015:.24,c:a?["#ff8a1f","#ffd21f","#ff4b1f"][a%3]:"#fff"});ha(e.to[0],.8,e.to[1],1.1),Nt.shake=Math.max(Nt.shake,.22),Qn(.3,520,.25)}else if(e.kind==="shield"){Ze("wave",e.x,e.y,e.r,"#6fb4ff",.6),Ze("disc",e.x,e.y,e.r,"#4a9bff",.8);for(let[a,o]of e.hit.slice(0,20))r(a,.8,o,"#8fc7ff");Ot(300,.3,"sine",.05,620)}else if(e.kind==="heal"){Ze("wave",e.x,e.y,e.r,"#7dff9a",.7);for(let[a,o]of e.hit.slice(0,20))for(let l=0;l<3;l++)$e(a+(t()-.5)*.5,.3+l*.25,o+(t()-.5)*.5,{s:.09,d:.7,vy:1.3,c:l%2?"#fff":"#5fe887"});Ot(660,.18,"sine",.05,880),Ot(880,.2,"sine",.04,1180,.12)}else{let a=s;e.hit.forEach(([o,l],c)=>{let h=[o,.85,l];fa(a,h,{w:.09,d:.34,wait:c*.05}),je(...h,{s:.25,s1:.9,d:.3,a:.85,glow:1,c:"#c79bff",vy:0,wait:c*.05}),a=h}),Qn(.16,2400,.16),Ot(1500,.14,"sawtooth",.02,260)}}else if(e.k==="stomp")Ze("wave",e.x,e.y,e.r,"#ffd9a8",.5),En(e.x,.1,e.y,14,{c:["#cbb08a","#8a7a68","#e6dcc6"],v:3.5,up:2.4,g:9,s:.1,d:.5}),je(e.x,.3,e.y,{s:.5,s1:1.8,d:.5,a:.6,c:"#cbb08a",vy:.2}),Qn(.18,240,.2);else if(e.k==="slam"){Ze("wave",e.x,e.y,e.r,"#ffd21f",.55),Ze("disc",e.x,e.y,e.r,"#ffb01f",.5),En(e.x,.1,e.y,18,{c:["#fff","#ffd21f","#8a7a68"],v:4.5,up:3,g:9,s:.1,d:.5}),je(e.x,.5,e.y,{s:.5,s1:2.2,d:.3,a:.8,glow:1,c:"#ffe27a",vy:0});for(let s of e.hit.slice(0,6))fa([e.x,1,e.y],s,{w:.07,d:.3});e.hit.length||fa([e.x,3.5,e.y],[e.x,.2,e.y],{w:.08,d:.3}),Nt.shake=Math.max(Nt.shake,.3),Qn(.26,420,.28)}else e.k==="splash"&&e.item==="bucket"?(Ze("disc",e.x,e.y,e.r,"#6fd0ff",.8),Ze("wave",e.x,e.y,e.r,"#e6f9ff",.5),En(e.x,.3,e.y,22,{c:["#8fdcf5","#e6f9ff","#3fb4f0"],v:3.4,up:4.5,g:10,s:.12,d:.6}),Qn(.2,1100,.14)):e.k==="splash"&&e.item==="bag"?(Ze("disc",e.x,e.y,1.7,"#ff7aa8",.4),En(e.x,.3,e.y,14,{c:["#fff","#2f6fd0","#ffc42e","#d6336c"],v:3,up:4,g:9,s:.11,d:.6}),$e(e.x,.1,e.y,{s:.4,s1:1,d:.5,c:"#e9dcc4"}),Qn(.2,480,.18)):e.k==="splash"&&(En(e.x,.2,e.y,14,{c:["#e8a13c","#7a3f16","#5fae48","#d63c3c"],v:3,up:4,g:9,s:.1,d:.5}),Ze("disc",e.x,e.y,e.r,"#c9731f",.5),$e(e.x,.1,e.y,{s:.4,s1:1,d:.5,c:"#e9c48c"}),Qn(.18,700,.14))}}var Er=new Map,xe=null,Pm=0;wa.addEventListener("pointerdown",n=>{if(ge!=="class"){if(wa.setPointerCapture(n.pointerId),Er.set(n.pointerId,{x:n.clientX,y:n.clientY}),Nt.vx=Nt.vz=0,Er.size>1){xe=null,Nt.drag=!0;let[t,e]=[...Er.values()];Pm=Math.hypot(t.x-e.x,t.y-e.y);return}if(xe={x:n.clientX,y:n.clientY,at:performance.now(),n:0,t:performance.now(),turn:n.button===2},At){let t=Zi(n.clientX,n.clientY),e=se[At.type];t.x>At.x-1&&t.y>At.y-1&&t.x<At.x+e.w+1&&t.y<At.y+e.d+1&&(xe.ghost=[t.x-At.x,t.y-At.y])}else if(ge==="home"&&te&&!Gt&&fc(n.clientX,n.clientY)?.key===te.id){let t=Zi(n.clientX,n.clientY);xe.lift=[t.x-te.x,t.y-te.y]}}});wa.addEventListener("pointermove",n=>{let t=Er.get(n.pointerId);if(!t)return;let e=t.x,i=t.y;if(t.x=n.clientX,t.y=n.clientY,Er.size>1){if(ee)return;let[h,f]=[...Er.values()],u=Math.hypot(h.x-f.x,h.y-f.y);Nt.tzoom*=u/(Pm||u),Pm=u,No();return}if(!xe||(!xe.moved&&Math.hypot(t.x-xe.x,t.y-xe.y)>8&&(xe.moved=!0),!xe.moved)||ee)return;if(xe.lift&&te){let{tx:h,tz:f}=Nt;Ea.move(),Nt.tx=h,Nt.tz=f,xe.ghost=xe.lift,xe.lift=null,xe.auto=!0}if(xe.turn){Nt.tyaw-=(t.x-e)*.006;return}if(xe.ghost){let h=Zi(t.x,t.y);At.x=Math.round(h.x-xe.ghost[0]),At.y=Math.round(h.y-xe.ghost[1]),Xo(),qx();return}if(xe.n)return;Nt.drag=!0;let s=Zi(e,i),r=Zi(t.x,t.y),a=s.x-r.x,o=s.y-r.y,l=performance.now(),c=Math.max(.008,(l-xe.t)/1e3);xe.t=l,Nt.tx+=a,Nt.tz+=o,Nt.x+=a,Nt.z+=o,Nt.vx=Nt.vx*.6+a/c*.4,Nt.vz=Nt.vz*.6+o/c*.4,No(),Mu(0)});function ny(n){if(!Er.delete(n.pointerId))return;Er.size||(Nt.drag=!1);let t=xe;if(xe=null,t?.auto&&At?.id)return Ta(At)&&(Ea.place(),gi()),Ae();if(t?.moved&&performance.now()-t.t>80&&(Nt.vx=Nt.vz=0),!t||t.moved||n.type==="pointercancel"||t.turn)return;if(ee?.line)return ee.next?.();if(ge==="battle"){t.n||ey(n.clientX,n.clientY,!0);return}if(At){let s=Zi(n.clientX,n.clientY),r=se[At.type];return At.x=Math.round(s.x-r.w/2),At.y=Math.round(s.y-r.d/2),Ae()}if(Xn)return Xn=null,Ae();if(_S(n.clientX,n.clientY))return Gt=null,Ae();let e=fc(n.clientX,n.clientY),i=e&&F.buildings.find(s=>s.id===e.key);if(Rr=!1,i&&Yx(i))return gi(),Ro(Tn.get(i.id)),Ae();te=i||null,Gt=null,i&&(Ro(Tn.get(i.id)),Ot(340,.05)),Ae()}wa.addEventListener("pointerup",ny);wa.addEventListener("pointercancel",ny);wa.addEventListener("contextmenu",n=>n.preventDefault());wa.addEventListener("wheel",n=>{if(n.preventDefault(),ee||ge==="class")return;let t=Zi(n.clientX,n.clientY),e=Math.exp(-n.deltaY*.0011),i=Nt.tzoom;Nt.tzoom*=e,No();let s=1-i/Nt.tzoom;Nt.tx+=(t.x-Nt.tx)*s,Nt.tz+=(t.y-Nt.tz)*s},{passive:!1});var ee=null,Mx=[["ab4",24,14],["hall",5,6],["ab1",10,6],["rasg",16,5],["hall",22,6],["food",28,6],["gym",5,12],["store",11,12],["cafe",17,12],["pool",5,18],["hyper",12,18],["food",31,13],["club",14,24],["ab1",22,24],["hall",28,22],["innov",5,24],["hyper",32,19],["store",28,28],["busyard",7,29]].map(([n,t,e])=>({type:n,x:t,y:e,lvl:n==="ab4"?4:2})).concat(Array.from({length:9},(n,t)=>({type:"wall",x:12+t,y:22,lvl:3})),Array.from({length:7},(n,t)=>({type:"wall",x:22+t,y:21,lvl:3})));function wx(n,t){let e=new Set(qi),i=(c,h)=>qi.reduce((f,u)=>{let d=Math.hypot(u%ue+.5-c,(u/ue|0)+.5-h);return d<f[0]?[d,u]:f},[1e9,0])[1],s=i(...n),r=i(...t),a=new Map([[s,-1]]),o=[s];for(let c of o){if(c===r)break;let h=c%ue;for(let f of[h<ue-1?c+1:-1,h?c-1:-1,c+ue,c-ue])e.has(f)&&!a.has(f)&&(a.set(f,c),o.push(f))}let l=[];for(let c=r;c>=0&&c!==void 0;c=a.get(c))l.unshift([c%ue+.5,(c/ue|0)+.5]);return l}var Mc=(n,t)=>{t=Math.max(0,Math.min(n.length-1.001,t));let e=t|0,i=t-e,s=n[e],r=n[e+1]||s;return[s[0]+(r[0]-s[0])*i,s[1]+(r[1]-s[1])*i]};function LS(n,t){if(ee){for(let e of ee.cars){e.v+=(e.want-e.v)*Math.min(1,n*3),e.d=Math.min(e.path.length-1,e.d+e.v*n);let i=Mc(e.path,e.d+.55),s=Mc(e.path,e.d-.55),r=(i[0]+s[0])/2,a=(i[1]+s[1])/2,o=Math.atan2(i[0]-s[0],i[1]-s[1])-e.yaw;(i[0]!==s[0]||i[1]!==s[1])&&(e.yaw+=Math.atan2(Math.sin(o),Math.cos(o))*Math.min(1,n*14)),e.x=r,e.z=a,e.a.m.position.set(r,Math.abs(Math.sin(t*17+e.path.length))*.025*Math.min(1,e.v),a),e.a.m.rotation.y=e.yaw,e.v>2&&Math.random()<n*22&&je(r-Math.sin(e.yaw)*1.1,.15,a-Math.cos(e.yaw)*1.1,{s:.16,s1:.6,d:.6,a:.45,vy:.4,c:"#cfc6d6"})}if(ee.follow){let e=ee.follow;Nt.tx=e.x,Nt.tz=e.z}if(ee.prize){let e=ee.prize;e.t+=n;let i=Math.min(1,e.t/.9),s=e.to,r=e.a.m;r.rotation.y=e.t*3,s?(e.k=Math.min(1,e.k+n/1.1),r.position.set(e.x+(s.x-e.x)*e.k,2.6*(1-e.k)+.8+Math.sin(e.k*Math.PI)*1.4,e.z+(s.z-e.z)*e.k),r.scale.setScalar(1.7*(1-e.k*.7))):(r.position.y=.4+2.2*(1-(1-i)**3)+Math.sin(e.t*2.5)*.12,Math.random()<n*16&&$e(e.x+(Math.random()-.5)*1.4,r.position.y+Math.random()*1.6,e.z+(Math.random()-.5)*1.4,{s:.07,d:.5,vy:.5,c:"#ffe14a"}))}}}function iy(){if(ee){for(let n of ee.cars)n.a.gone();ee.prize?.a.gone(),ee=null,F.story=1,Rr=!0,ce("#hand").hidden=!0,gi(),bc()}}async function sy(){let n={cars:[],line:null};ee=n,Gt=te=At=null;let t=()=>{if(ee!==n)throw n},e=async f=>{for(await new Promise(u=>setTimeout(u,f));Bu;)await new Promise(u=>setTimeout(u,150));t()},i=async(f,u=25)=>{let d=Ee()+u*1e3;for(;!f()&&Ee()<d;)await e(50);t()},s=async f=>{n.line=f,n.next=null,Ae(),Ot(520,.05),await e(250),await new Promise(u=>n.next=u),t(),n.line=null,Ae(),Ot(400,.04),await e(180)};Jx({n:1,map:Mx,sim:new Ra(Mx,{captain:1,shadman:1,student_f:6,robot:3},2,{noCrew:!0,calm:!0})});let r=nt.sim,a=r.b.find(f=>f.type==="club");a.hp=a.max*=.55,nt.brought={student_f:6,robot:3};let o=wx([5,5],[16,28]),l=(f,u,d,p)=>{let y={a:cc(f,u,.8),path:o,d,v:p,want:p,yaw:0,x:0,z:0};return n.cars.push(y),y},c=l("bus",1,7,3.4),h=[l("car",5,3.6,3.5),l("car",5,.8,3.5)];for(let f of n.cars){let u=Mc(o,f.d),d=Mc(o,f.d+1);f.yaw=Math.atan2(d[0]-u[0],d[1]-u[1])}try{let f=Mc(o,7);Object.assign(Nt,{tx:f[0],tz:f[1],x:f[0]+4,z:f[1]+4,tzoom:innerWidth<640?1.25:1.7,zoom:.6,glide:2.2}),n.follow=c,await e(1900);for(let v of n.cars)v.want=.5;await s("Hold on tight! Their security cars are right behind us!"),c.want=4.6,h.forEach(v=>v.want=4.4),await e(2300);for(let v of n.cars)v.want=.5;await s("Remember why we came. The Grand Faculty took our Golden Vaffodil. Tonight we bring it home!"),c.want=5,h.forEach(v=>v.want=4),await i(()=>c.d>o.length-5,20),c.want=2,await i(()=>c.d>=o.length-1.2,8),c.want=0;let u=o.length-5;await i(()=>h[0].d>u,6),h[0].want=0,await i(()=>h[1].d>u-2.4,6),h[1].want=0,await e(500);let d=[];for(let v of h)for(let w of[-.9,.9]){let _=r.freeNear(v.x+w,v.z+.6);if(_){let m=r.spawn("student_m",{side:1,..._});m.hp=m.max*=.6,d.push(m)}}n.follow=null;let p=d.reduce((v,w)=>v+w.x,0)/d.length,y=d.reduce((v,w)=>v+w.y,0)/d.length;Nt.tx=(p+c.x)/2,Nt.tz=(y+c.z)/2,await s("Their guards jumped out! Tap the ground here to send in our throwers.");let g=r.freeNear(c.x+1,c.z+2.2)||{x:c.x,y:c.z+2};n.cards=["student_f"],On="student_f",n.at=[g.x,g.y];let x=(v,w)=>(_,m)=>{for(let M=0;M<w;M++)for(let I=0;I<14;I++){let R=M*1.05+I*.7,D=.5+I*.15;if(r.deploy(v,_+Math.cos(R)*D,m+Math.sin(R)*D))break}},b=()=>new Promise(v=>n.tap=(w,_)=>{n.tap=n.at=null,v([w,_])});Ae(),x("student_f",6)(...await b()),t(),Ae(),await i(()=>!r.units.some(v=>v.side===1),22),r.units=r.units.filter(v=>v.side!==1),await e(500),Nt.tx=a.cx,Nt.tz=a.cy+1.5,await s("Great throws! The Golden Vaffodil is inside this hall. SHADMAN, lead the robots in!");let T=r.freeNear(a.cx,a.cy+4.4)||{x:a.cx,y:a.cy+4.4};n.cards=["robot"],On="robot",n.at=[T.x,T.y],Ae();{let v=await b();x("shadman",1)(...v),x("robot",3)(...v)}t(),n.cards=null,Ae(),r.order(a),await i(()=>a.hp<=0,22),a.hp>0&&(a.hp=0,r.events.push({k:"fall",i:a.i,type:a.type,x:a.cx,y:a.cy,w:a.w,d:a.d})),await e(700),nt.done=!0,n.prize={a:cc("trophy",1,1.7),x:a.cx,z:a.cy,t:0,k:0},n.prize.a.m.position.set(a.cx,.4,a.cy),[523,659,784,1047].forEach((v,w)=>Ot(v,.3,"triangle",.07,v,w*.12)),Nt.tzoom*=1.15,await e(1700),await s("We have it! The Golden Vaffodil is ours again. Everyone, back on the bus!"),n.prize.to=c,await e(1200),n.prize.a.gone(),n.prize=null,r.units=[],En(c.x,1,c.z,26,{v:3,up:5,g:7,s:.1,d:1,c:["#ffc42e","#fff"]}),c.path=wx([c.x,c.z],[20,39]),c.d=0,c.v=0,c.want=6.5,Nt.tzoom/=1.15,n.follow=c,await e(2600),iy(),await new Promise(v=>setTimeout(v,1500)),Rr=!0,Ae()}catch(f){if(f!==n)throw f}}var yn=[],Sx=["phone","look","phone","stretch","wave","look"],wc=[];function yc(n,t){let e=[];for(let l=0;l<16;l++)e.push("s"+l%4);e.push("captain","shadman",...Aa.filter(ts));for(let l in F.army)for(let c=0;c<Math.min(8,F.army[l]);c++)e.push(l);let i=qi,s=Math.random;if(!i.length)return;let r=yc.set?.src===i?null:new Set(vn("wall").map(l=>l.y*ue+l.x)),a=yc.set?.src===i?yc.set.s:(yc.set={src:i,s:new Set(i.filter(l=>!r.has(l)))}).s,o=[...a];o.length&&(yn.length=Math.min(yn.length,e.length),wc.length=0,e.forEach((l,c)=>{let h=yn[c],f=l!=="drone"&&l!=="robot",u=l==="mysha",d=u?yn[17]:c<16&&c%4===1?yn[c-1]:null;if(!h||!a.has(h.a)||!a.has(h.b)){let $=o[s()*o.length|0];h=yn[c]={type:l,r:Wn(),a:$,b:$,q:1,v:.5+s()*.65,yaw:s()*6,off:.1+s()*.26,rest:0,go:1,busy:s()<.16,sp:0},f&&s()<.08&&(h.v=2.1)}if(d&&a.has(d.a)){let $=Math.sin(d.yaw),N=Math.cos(d.yaw),H=u?.82:.58,X=d.x+N*H-$*.06,K=d.z-$*H-N*.06;h.pal=d,(h.x===void 0||Math.hypot(X-h.x,K-h.z)>5)&&(h.x=X,h.z=K);let ot=1-Math.exp(-n*4),Et=h.x,Zt=h.z;h.x+=(X-h.x)*ot,h.z+=(K-h.z)*ot,h.sp+=(Math.hypot(h.x-Et,h.z-Zt)/Math.max(n,.001)-h.sp)*Math.min(1,n*8),h.a=d.a,h.b=d.b;let G=d.rest>0,it=G?Math.atan2(d.x-h.x,d.z-h.z):d.yaw,yt=it-h.yaw;h.yaw+=Math.atan2(Math.sin(yt),Math.cos(yt))*Math.min(1,n*6),G&&(d.look=Math.atan2(h.x-d.x,h.z-d.z));let Rt=Math.sin(t*.55+c)>0,_t=Math.sin(t*.9+c*2)>.75;return u&&d.rest>0&&d.act==="wave"?(h.say="wave",d.say="wave",jn(l,h.x,h.z,h.yaw,0,1,{r:h.r,t,dt:n,speed:h.sp,state:"wave",tier:1})):(h.say=_t?"laugh":Rt?"chat":"listen",d.say=G?_t?"laugh":Rt?"listen":"chat":"",G&&!_t&&wc.push(Rt?h:d),jn(l,h.x,h.z,h.yaw,0,1,{r:h.r,t,dt:n,speed:h.sp,state:G?h.say:"",tier:1}))}if(h.rest>0?(h.rest-=n,h.go+=(0-h.go)*Math.min(1,n*7),h.rest<=0&&(h.act="",h.say="",h.look=void 0)):h.go+=(1-h.go)*Math.min(1,n*3),h.q+=n*h.v*h.go,h.q>=1){let $=h.b%ue,N=h.b/ue|0,H=[[1,0],[-1,0],[0,1],[0,-1]].filter(([K,ot])=>$+K>=0&&$+K<ue).map(([K,ot])=>(N+ot)*ue+$+K).filter(K=>a.has(K)),X=H.filter(K=>K!==h.a);if(h.q-=1,h.q>1&&(h.q=0),h.a=h.b,h.b=(X.length?X:H)[s()*(X.length||H.length)|0]??h.a,f&&!h.rest&&h.v<2&&s()<.13){h.rest=2.5+s()*4.5,h.act=Sx[s()*Sx.length|0];let K=yn.find(ot=>ot&&ot!==h&&!(ot.rest>0)&&ot.v<2&&ot.x!==void 0&&h.x!==void 0&&!(c<16&&c%4===0)&&Math.hypot(ot.x-h.x,ot.z-h.z)<1.5&&!["drone","robot"].includes(e[yn.indexOf(ot)])&&yn.indexOf(ot)%4>1);K&&(K.rest=h.rest,h.look=Math.atan2(K.x-h.x,K.z-h.z),K.look=h.look+Math.PI,h.act="chat",K.act="listen")}h.rest<0&&(h.rest=0)}let p=h.a%ue+.5,y=(h.a/ue|0)+.5,g=h.b%ue+.5,x=(h.b/ue|0)+.5,b=g-p,T=x-y,v=p+b*h.q-T*h.off,w=y+T*h.q+b*h.off;h.x===void 0&&(h.x=v,h.z=w);let _=1-Math.exp(-n*(3+h.v*2)),m=h.x,M=h.z;h.x+=(v-h.x)*_,h.z+=(w-h.z)*_;let I=h.x-m,R=h.z-M,D=Math.hypot(I,R)/Math.max(n,.001);h.sp+=(D-h.sp)*Math.min(1,n*8);let O=h.yaw,L=h.rest>0&&h.look!==void 0?h.look:h.sp>.12?Math.atan2(I,R):h.yaw,B=L-h.yaw;h.yaw+=Math.atan2(Math.sin(B),Math.cos(B))*Math.min(1,n*6);let W=h.rest>0&&h.sp<.3;W&&h.act==="chat"&&wc.push(h),h.type=l,jn(l,h.x,h.z,h.yaw,l==="drone"?1.7:0,1,{r:h.r,t,dt:n,speed:h.sp,turn:(h.yaw-O)/Math.max(.001,n),state:f?W?h.say||h.act||"":h.busy?"phone":"":"",tier:Se[l]&&!Se[l].hero?Sa(l):1})}))}var Ys=[],Em=0;function DS(n){for(let t=Ys.length-1;t>=0;t--)(Ys[t].end<n||!yn.includes(Ys[t].w))&&Ys.splice(t,1);if(!(n<Em)){Em=n+.4;for(let t of yn){if(!t||!bs[t.type]||t.x===void 0||t.hailed>n||Ys.length>3)continue;let e=yn.find((r,a)=>r&&a%4!==1&&!(r.hailT>n)&&!bs[r.type]&&!["drone","robot","captain"].includes(r.type)&&r.x!==void 0&&Math.hypot(r.x-t.x,r.z-t.z)<1.9);if(!e)continue;let i=Se[t.type].name[0]+Se[t.type].name.slice(1).toLowerCase(),s=Math.atan2(t.x-e.x,t.z-e.z);e.hailT=n+26,t.hailed=n+(t.type==="shadman"?5:11),e.rest=2.6,e.act=e.say="wave",e.look=s,Ys.push({w:e,s:`Salam, ${i} ${t.type==="mysha"?"apu":"vai"}!`,at:n,end:n+2.6}),t.pal||(t.rest=2.9,t.act=t.say="wave",t.look=s+Math.PI),Ys.push({w:t,s:"Walaikum salam!",at:n+1.1,end:n+3}),Em=n+1.2;return}}}function Am(n,t,e,i,s){let r=16*i;ct.globalAlpha=s,ct.font=`700 ${r}px "Barlow Condensed","Arial Narrow",sans-serif`,ct.textAlign="center";let a=ct.measureText(e).width/2+9*i,o=r+10*i;ct.fillStyle="#1b1524",ct.beginPath(),ct.roundRect(n-a-2,t-o-9*i,a*2+4,o+4,9*i),ct.fill(),ct.fillStyle="#fff",ct.beginPath(),ct.roundRect(n-a,t-o-7*i,a*2,o,7*i),ct.moveTo(n-5*i,t-8*i),ct.lineTo(n,t),ct.lineTo(n+5*i,t-8*i),ct.fill(),ct.fillStyle="#2a1636",ct.fillText(e,n,t-13*i),ct.globalAlpha=1}var Vu=new Map,Rc=new Map;function NS(n,t){for(let e of F.buildings){if(e.type!=="deerpark"||!e.lvl||e.until||At?.id===e.id)continue;let i=Rc.get(e.id);i||Rc.set(e.id,i=new Tu),i.update(n,!!F.danish?.until);let s=e.x+se.deerpark.w/2,r=e.y+se.deerpark.d/2;i.at=[s,r];for(let a of i.d)jn(a.type,s+a.x,r+a.z,a.yaw,.055,a.s,{r:a.r,t,dt:n,speed:a.v,low:a.low,floor:.06,tier:a.type==="danish"?Ho().lvl:1});for(let a of i.fans)a.k>.02&&jn(a.type,s+a.x,r+a.z,a.yaw,.055,a.k,{r:a.r,t,dt:n,speed:a.sp,state:a.state,floor:.06});if(i.shot){let a=i.fans[1];je(s+a.x+Math.sin(a.yaw)*.4,1.05,r+a.z+Math.cos(a.yaw)*.4,{s:.25,s1:1.1,d:.22,a:1,glow:1,c:"#ffffff",vy:0})}}}function US(n,t){for(let e of F.buildings){let i=wm[e.type];if(!i||!e.lvl||e.until||At?.id===e.id)continue;let s=Vu.get(e.id);s||Vu.set(e.id,s=new Iu(e.type)),s.update(n,t);let r=se[e.type],a=e.x+r.w/2,o=e.y+r.d/2;for(let l of s.p)jn(l.keeper?"keep"+l.s:i.side+l.s,a+l.x,o+l.z,l.yaw,.055,.8,{r:l.r,t,dt:n,speed:l.speed||0,state:s.state(l),floor:.06});rm(i.ball,a+s.b.x,.06+s.b.y,o+s.b.z,s.b.roll,Math.atan2(s.b.vx,s.b.vz))}}function Wu(){let n=!1,t=Ee();if(F.danish?.until&&t>=F.danish.until){F.danish.until=0,F.danish.lvl=Math.min(er.max,F.danish.lvl+1),n=!0,ve(`Danish is now level ${F.danish.lvl}!`);for(let e of vn("deerpark"))ge==="home"&&(Gu(e),Di.push({p:[e.x+2.5,1.4,e.y+2],s:"LEVEL UP",t:0,big:1}));Ot(440,.25,"triangle",.06,880)}for(let e of F.buildings)e.until&&t>=e.until&&(e.last=e.until,e.until=0,e.lvl++,n=!0,ge==="home"&&(js(e.id),Gu(e)),ve(`${se[e.type].name} ${e.lvl===1?"complete!":`level ${e.lvl} complete!`}`),ge==="home"&&Di.push({p:[e.x+se[e.type].w/2,gs(e.type,e.lvl)*.6,e.y+se[e.type].d/2],s:e.lvl===1?"NEW!":"LEVEL UP",t:0,big:1}),Ot(440,.25,"triangle",.06,880));for(;F.queue.length&&t>=F.trainEnd;){let e=F.queue.shift();F.army[e]=(F.army[e]||0)+1,F.trained++,n=!0,ni("unit:trained",{type:e,tier:Sa(e)}),F.queue.length&&(F.trainEnd+=Ac(F.queue[0]))}n&&ge==="home"&&gi()}var $u,Xu,Sc;function ry(){zx(),$u=innerWidth,Xu=innerHeight,Sc=Math.min(2,devicePixelRatio||1),Rm.width=$u*Sc,Rm.height=Xu*Sc,mm()}function Fu(n,t,e,i,s){ct.fillStyle="#000c",ct.fillRect(n-e/2-2,t-2,e+4,9),ct.fillStyle="#4a424e",ct.fillRect(n-e/2,t,e,5),ct.fillStyle=s,ct.fillRect(n-e/2,t,e*Math.max(0,i),5),ct.fillStyle="#fff6",ct.fillRect(n-e/2,t,e*Math.max(0,i),2)}function gc(n,t,e,i="#fff",s=19){ct.font=`700 ${s}px "Barlow Condensed","Arial Narrow",sans-serif`,ct.textAlign="center",ct.lineWidth=4,ct.lineJoin="round",ct.strokeStyle="#000",ct.strokeText(n,t,e),ct.fillStyle=i,ct.fillText(n,t,e)}function Tx(n,t,e,i){let s=Se[i].name,r=17*e;ct.font=`800 ${r}px "Barlow Condensed","Arial Narrow",sans-serif`,ct.textAlign="center";let a=ct.measureText(s).width/2+8*e;ct.fillStyle="#1b1524",ct.beginPath(),ct.roundRect(n-a-2,t-r-5*e,a*2+4,r+10*e,6*e),ct.fill(),ct.fillStyle=Se[i].color,ct.beginPath(),ct.roundRect(n-a,t-r-3*e,a*2,r+6*e,5*e),ct.fill(),ct.fillStyle="#2a1408",ct.fillText(s,n,t-2*e)}function FS(n,t,e){if(ct.setTransform(Sc,0,0,Sc,0,0),ct.clearRect(0,0,$u,Xu),ge==="class"){for(let s of xi?.says||[]){let[r,a]=xn(Qe+s.p.x,s.p===mi?2.15:1.85,Qe+s.p.z);Am(Math.max(120,Math.min($u-120,r)),Math.max(44,a),s.s,Math.min(1.35,Math.max(1,Xu/640)),Math.min(1,(xi.at-s.at)*6,(s.end-xi.at)*5))}return}let i=Math.min(1.3,Math.max(.7,Nt.zoom));if(ge==="battle"){let s=nt.sim;for(let r of s.b)if(r.hp>0&&r.hp<r.max&&(r.type!=="wall"||s.t-r.hit<1.5)){let[a,o]=xn(r.cx,gs(r.type,r.lvl,!nt.drill)+.3,r.cy),l=r.type==="ab4";Fu(a,o,(r.type==="wall"?18:l?92:46)*i,r.hp/r.max,nt.drill?"#5fd33a":"#ffb52a"),l&&gc(ke(Math.ceil(r.hp)),a,o-6,"#fff",17)}for(let r of s.b)if(r.silT>s.t&&r.hp>0){let[a,o]=xn(r.cx,gs(r.type,r.lvl,!nt.drill)+.3,r.cy);gc("Silenced",a,o-8,"#d9a6ff",16)}for(let r of s.units)if(r.side!==2&&(r.hp<r.max||r.d.hero||r.shield>0)){let a=r.d.air?2.4:r.type==="robot"?2.2:1.5,[o,l]=xn(r.rx,a,r.rz),c=r.side===0!=!!nt.drill,h=(r.d.hero||r.d.weight==="heavy"?30:18)*i;Fu(o,l,h,r.hp/r.max,c?"#5fd33a":"#ff5a4a"),r.shield>0&&r.shieldT>s.t&&Fu(o,l-7,h,r.shield/(r.max*.6),"#6fd0ff")}}else for(let s of wc.slice(0,6)){let[r,a]=xn(s.x,1.5,s.z),o=i*.8;ct.fillStyle="#1b1524",ct.beginPath(),ct.roundRect(r-17*o,a-23*o,34*o,20*o,9*o),ct.fill(),ct.fillStyle="#fff",ct.beginPath(),ct.roundRect(r-15*o,a-21*o,30*o,16*o,7*o),ct.moveTo(r-4*o,a-6*o),ct.lineTo(r,a),ct.lineTo(r+4*o,a-6*o),ct.fill(),ct.fillStyle="#6a4a86";for(let l=0;l<3;l++)ct.beginPath(),ct.arc(r+(l-1)*8*o,a-(13+Math.max(0,Math.sin(t*6-l*.8))*3)*o,2.4*o,0,7),ct.fill()}for(let s of ge==="battle"?nt.sim.units:yn)if(zm.get(s.type)>performance.now()&&(s.rx??s.x)!==void 0){let[r,a]=xn(s.rx??s.x,1.85,s.rz??s.z);Tx(r,a-4,Math.min(1.15,i),s.type)}if(ge==="home")for(let s of vn("deerpark")){let r=Rc.get(s.id);if(!r?.at||s.until||At?.id===s.id&&(At.x!==s.x||At.y!==s.y))continue;let a=r.danish,[o,l]=xn(r.at[0]+a.x,1.62,r.at[1]+a.z),c=(te?.id??te)===s.id||At?.id===s.id;c&&Tx(o,l,Math.min(1,i*.85),"danish"),F.danish?.until&&gc(Qs(Math.max(0,(F.danish.until-Ee())/1e3)),o,l-(c?24:0)*i,"#ffe27a",16)}if(ge==="home"){for(let s of Rc.values())if(s.say&&s.at){let r=s.say.p,[a,o]=xn(s.at[0]+r.x,1.5,s.at[1]+r.z);Am(a,o,s.say.s,Math.max(.8,Math.min(1.2,i)),1)}}if(ge==="home"){for(let s of Ys)if(t>=s.at){let[r,a]=xn(s.w.x,bs[s.w.type]?1.75:1.45,s.w.z);Am(r,a-(bs[s.w.type]?34*Math.min(1.2,i):0),s.s,Math.max(.8,Math.min(1.2,i)),Math.min(1,(t-s.at)*6,(s.end-t)*5))}}if(ge!=="battle")for(let s of F.buildings){if(At?.id===s.id)continue;let r=se[s.type];if(!s.until&&!r.makes)continue;let[a,o]=xn(s.x+r.w/2,(s.lvl?gs(s.type,s.lvl):1.7)+.5,s.y+r.d/2);if(s.until)Fu(a,o,64,1-(s.until-Ee())/(s.span||Xt.time(s.type,s.lvl+1)*1e3),"#5fd33a"),gc(Qs(Math.max(0,(s.until-Ee())/1e3)),a,o-7);else if(Fm(s)>Xt.holds(s.type,s.lvl)*.04){let c=o-16+Math.sin(t*3+s.id)*3;ct.fillStyle="#000a",ct.beginPath(),ct.arc(a,c+2,23,0,7),ct.fill();let h=ct.createLinearGradient(0,c-21,0,c+21);h.addColorStop(0,"#fff"),h.addColorStop(1,"#e3d3ea"),ct.fillStyle=h,ct.beginPath(),ct.arc(a,c,21,0,7),ct.moveTo(a-6,c+21-2),ct.lineTo(a,c+21+9),ct.lineTo(a+6,c+21-2),ct.fill(),Go[r.makes].complete&&ct.drawImage(Go[r.makes],a-15,c-15,30,30)}}Di=Di.filter(s=>(s.t+=s.big?n*.65:n)<1.5);for(let s of Di){let[r,a]=xn(...s.p);if(ct.globalAlpha=Math.min(1,(1.5-s.t)*2),s.big){let o=Math.min(1,s.t*5),l=46*(o+Math.sin(o*Math.PI)*.4);ct.font=`800 ${l}px "Barlow Condensed",sans-serif`,ct.textAlign="center",ct.lineWidth=9,ct.lineJoin="round",ct.strokeStyle="#4a1c00",ct.strokeText(s.s,r,a-s.t*26);let c=ct.createLinearGradient(0,a-40,0,a);c.addColorStop(0,"#fff6b8"),c.addColorStop(.5,"#ffd21f"),c.addColorStop(1,"#f08a12"),ct.fillStyle=c,ct.fillText(s.s,r,a-s.t*26);continue}gc(s.s,r,a-s.t*42,"#ffe27a",25),s.r&&ct.drawImage(Go[s.r],r+18,a-s.t*42-23,28,28)}ct.globalAlpha=1,MS(n)}var Ex=new WeakMap,Ax=["look","phone","wave","chat","listen","look"];function OS(n,t){if(ee)return;let e=nt?.sim;for(let i of e?e.b:F.buildings){let s=se[i.type];if(!s.crew||!i.lvl||e?i.hp<=0||!i.crew:i.until||At?.id===i.id)continue;let r=e?i.crew:Xt.crew(i.type,i.lvl),a=s.crew.who;if(!r)continue;let o=Ex.get(i);o||Ex.set(i,o=[]);let l=Pp(i.type,i.lvl),c=i.x+s.w/2,h=i.y+s.d/2,f=e&&i.silT>e.t;for(let u=0;u<r&&u<l.length;u++){let d=o[u]||={r:Wn(),yaw:.8+Math.sin(u*9+i.x)*.9},[p,y,g]=l[u],x=c+p,b=h+g,T=e&&i.hands?.[u],v=T?.to?.hp>0&&!nt.done?T.to:null,w=v?Math.atan2(v.x-x,v.y-b):.8+Math.sin(u*9+i.x)*.9+Math.sin(t*.3+u*2)*.4,_=Math.atan2(Math.sin(w-d.yaw),Math.cos(w-d.yaw));d.yaw+=_*Math.min(1,n*9),jn(a?a[u%a.length]:"s"+(u+i.x)%4,x,b,d.yaw,y,e?1.12:.9,{r:d.r,t,dt:n,speed:0,throws:1,bat:s.crew.bat,floor:y,state:f?"daze":nt?.done?nt.drill===e.percent<50?"cheer":"sad":v||a?.[0]==="batsman"?"":Ax[(Math.floor(t/6+u*1.7+i.x)+u)%Ax.length],hit:v&&!f?1-Math.min(1,Math.max(0,T.cd)/i.def.cd):-1,shots:T?.n||0,tier:1})}}}var Rx=performance.now(),Cx=0,ay=null;function oy(n){requestAnimationFrame(oy);let t=Math.min(.1,Math.max(0,(n-Rx)/1e3));if(Rx=n,Bu)return;let e=n/1e3,i=1;if(nt){let s=nt.sim;if(nt.reach&&(nt.reach.end<n||nt.reach.b.hp<=0||nt.done)&&(nt.reach=null,ty()),!nt.done){!nt.drill&&!ee&&xe&&!xe.moved&&!xe.turn&&On!=="bus"&&n-xe.at>300+xe.n*90&&(ey(xe.x+(xe.n%3-1)*12,xe.y+xe.n%2*12,!1),xe.n++);for(let a of nt.drops)a.at-=t;if(nt.drops=nt.drops.filter(a=>{if(a.at>0)return!0;for(let o=0;o<12;o++){let l=Math.random()*6.28,c=.5+Math.random()*1.3;if(s.deploy(a.t,a.x+Math.cos(l)*c,a.y+Math.sin(l)*c))return!1}return s.deploy(a.t,a.x,a.y),!1}),nt.drill||s.raiders.length||s.t)for(nt.acc+=t;nt.acc>=.05&&!s.over;){if(nt.acc-=.05,nt.wave)for(;nt.wave.length&&nt.wave[0].at<=s.t;){let a=nt.wave.shift();s.deploy(a.t,...a.p)||s.army[a.t]--}for(let a of s.units)a.px=a.x,a.py=a.y;s.step(.05)}PS(s.events.splice(0)),s.over&&!ee&&Qx(),hc(s.focus?.hp>0?s.focus:null,e);for(let a of s.b)if(a.hp>0&&a.hp<a.max*.7&&a.type!=="wall"){let o=a.hp/a.max,l=Math.min(gs(a.type,a.lvl,!nt.drill),3),c=a.cx+Math.sin(a.i*3)*a.w*.25,h=a.cy+Math.cos(a.i*5)*a.d*.25;Math.random()<t*(o<.35?11:5)&&je(c,l*.8,h,{s:.25,s1:o<.35?1.3:.9,d:1.7,vx:.5,vy:1.3,a:o<.35?.75:.45,c:"#2a2432",c1:"#6a6272"}),o<.4&&Math.random()<t*14&&je(c+(Math.random()-.5)*.7,l*.75,h+(Math.random()-.5)*.7,{s:.32,s1:.12,d:.5,vy:1.5,a:.95,glow:.9,c:"#ffc94a",c1:"#e8461a"})}}i=nt.done?1:Math.min(1,nt.acc/.05);let r=s.boost>1;for(let a of s.units){a.rx=a.px===void 0?a.x:a.px+(a.x-a.px)*i,a.rz=a.py===void 0?a.y:a.py+(a.y-a.py)*i;let o=a.yaw-(a.ry??a.yaw);o=Math.atan2(Math.sin(o),Math.cos(o)),a.ry=(a.ry??a.yaw)+o*Math.min(1,t*12);let l=a.rig||=Object.assign(Wn(),{born:a.side===0&&s.t>0&&!a.d.air?0:9}),c=a.px===void 0||nt.done||s.over?0:Math.hypot(a.x-a.px,a.y-a.py)/.05;a.sp=(a.sp||0)+(c-(a.sp||0))*Math.min(1,t*14);let h=s.t-(a.busy??-9)<.15&&a.state!=="cling",f=a.stunT>s.t,u=nt.done&&a.side!==2&&(ee?!a.side:a.side===0==(s.flowers>0&&(!nt.drill||s.percent>=50)));a.hitT>(a.seen??-1)&&(a.seen=a.hitT,l.hurt=Math.min(1,l.hurt+.7));let d=u?"cheer":s.t-(a.slamAt??-9)<.45?"slam":s.t-(a.ultAt??-9)<1?"castup":s.t-(a.castAt??-9)<.5?{kick:"kick",shield:"castup",heal:"castup"}[a.d.skill.kind]||"cast":s.t-(a.zapT??-9)<.4&&!a.d.steady?"zap":a.state==="cling"?"cling":f?"daze":a.state==="rage"?"panic":a.state==="warn"?"warn":a.state==="pacify"||a.state==="intervene"&&s.t-(a.pushT??-9)<.4?"push":nt.done&&a.side!==2?"sad":a.side===1&&a.sp<.15&&a.state==="idle"&&a.act||"";{let p=nt.done?1:1-Math.exp(-t*22);a.sx=(a.sx??a.rx)+(a.rx-(a.sx??a.rx))*p,a.sz=(a.sz??a.rz)+(a.rz-(a.sz??a.rz))*p,a.rx=a.sx,a.rz=a.sz}if(jn(a.type,a.rx,a.rz,a.ry,a.d.air?a.d.altitude:0,1.3,{r:l,t:e,dt:t,speed:a.sp,state:d,hit:h&&!nt.done?1-Math.min(1,Math.max(0,a.cd)/a.rate):-1,shots:a.shots||0,turn:o*6,jam:f||a.disT>s.t,tier:a.tier,team:a.side===2?2:a.side===0!=!!nt.drill?0:1}),f&&Math.random()<t*7&&$e(a.rx+(Math.random()-.5)*.5,a.d.air?2.2:1.5,a.rz,{vy:.5,s:.07,d:.5,c:"#ffe14a"}),a.shield>0&&a.shieldT>s.t){let p=e*6+Math.random();$e(a.rx+Math.cos(p)*.6,.3+Math.random(),a.rz+Math.sin(p)*.6,{s:.07,d:.3,c:"#6fd0ff"})}a.markT>s.t&&Math.random()<t*6&&$e(a.rx,a.d.air?2.3:1.7,a.rz,{s:.09,d:.25,c:"#35e0ff"}),r&&!a.side&&Math.random()<t*5&&$e(a.rx,.3,a.rz,{vy:1.6,s:.08,d:.5,c:"#ffd43b"})}}else xi?ES(t,e):(yc(t,e),DS(e),US(t,e),NS(t,e),Hx(t));(ge==="battle"||ge==="home")&&OS(t,e),LS(t,e),Mu(t),nm(Ii?0:K1(ay??j1(new Date))),gm(t,e),ee&&Wx(),FS(t,e,i),n-Cx>200&&(Cx=n,Wu(),ge==="battle"?Xo():Ae())}addEventListener("resize",ry);addEventListener("pagehide",()=>{Kx(),gi()});setInterval(()=>{ge==="battle"&&!nt.drill&&(Kx(),gi())},2e3);Xx();if(F.cut&&!Pi){let n=F.cut.n,t=jx(F.cut);setTimeout(()=>ve(`Your raid on ${Ut.rivals[n-1]} was cut off. You kept ${ke(t.a)} ideas and ${ke(t.c)} cha.`),2500)}ry();js();Hm();Ae();requestAnimationFrame(oy);requestAnimationFrame(()=>{Zx(),Li.begin(()=>{!Pi&&!F.story&&F.done.length<2&&!Ec()&&sy()}),setTimeout(()=>ce("#load").classList.remove("on"),1100)});["localhost","127.0.0.1"].includes(location.hostname)&&(window.dev={herds:Rc,set hour(n){ay=n},account:Li,cloud:km,greets:Ys,get lesson(){return xi},plan:Bm,steps:Vx,matches:Vu,get walkers(){return yn},get story(){return ee},get S(){return F},set S(n){F=n,js(),Ae()},get battle(){return nt},ACT:Ea,ui:Ae,W3:wu,save:gi,sync:js,tick:Wu,on:c0,get placing(){return At}});})();
/*! Bundled license information:

three/build/three.core.js:
three/build/three.module.js:
  (**
   * @license
   * Copyright 2010-2026 Three.js Authors
   * SPDX-License-Identifier: MIT
   *)
*/
