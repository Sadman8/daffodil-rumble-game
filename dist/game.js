(()=>{var Lx=Object.defineProperty;var Nx=(n,e)=>{for(var t in e)Lx(n,t,{get:e[t],enumerable:!0})};var Dx={EMAIL_EXISTS:"This email already has an account. Log in instead.",INVALID_EMAIL:"Please check the email address.",MISSING_EMAIL:"Please type your email.",MISSING_PASSWORD:"Please type your password.",WEAK_PASSWORD:"Use a password with at least 6 characters.",EMAIL_NOT_FOUND:"Wrong email or password.",INVALID_PASSWORD:"Wrong email or password.",INVALID_LOGIN_CREDENTIALS:"Wrong email or password.",USER_DISABLED:"This account is blocked.",TOO_MANY_ATTEMPTS_TRY_LATER:"Too many tries. Please wait a little and try again.",QUOTA_EXCEEDED:"Too many people right now. Please try again later.",offline:"No internet. Check your connection and try again.",login:"Please log in again.",verify:"Please confirm your email first.",other:"This campus was played on another device."},Jn=class extends Error{constructor(e){super(Dx[e]||"Something went wrong. Please try again."),this.code=e}},Im=n=>{let e=5381;for(let t=0;t<n.length;t++)e=e*33^n.charCodeAt(t);return(e>>>0)+":"+n.length},gc=class{constructor(e,t,i=(...r)=>fetch(...r),s=Date.now){Object.assign(this,{cfg:e,store:t,get:i,clock:s,id:null,queue:Promise.resolve()}),this.ready=!!(e.apiKey&&e.projectId);try{this.user=JSON.parse(t.getItem("daffodil-rumble-account"))}catch{}this.user||=null,this.device=t.getItem("daffodil-rumble-device"),this.device||t.setItem("daffodil-rumble-device",this.device=Math.random().toString(36).slice(2)+s().toString(36))}keep(){this.user?this.store.setItem("daffodil-rumble-account",JSON.stringify(this.user)):this.store.removeItem("daffodil-rumble-account")}async ask(e,t){let i;try{i=await this.get(e,{...t,...t.keepalive?{}:{signal:AbortSignal.timeout(15e3)}})}catch{throw new Jn("offline")}let s=await i.json().catch(()=>({}));if(i.ok)return s;let r=s.error||{},a=new Jn(String(r.message||"").split(" ")[0]);throw a.status=r.status||i.status,a.http=i.status,a}auth(e,t){return this.ask(`${this.cfg.auth||"https://identitytoolkit.googleapis.com"}/v1/accounts:${e}?key=${this.cfg.apiKey}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(t)})}enter(e,t){this.id={token:e.idToken,end:this.clock()+(e.expiresIn-120)*1e3};let i=this.user?.uid===e.localId;return this.user={...i?this.user:{},uid:e.localId,email:e.email,name:t||(i?this.user.name:e.displayName||""),refresh:e.refreshToken,stale:!1},this.keep(),i}async signUp(e,t,i){this.enter(await this.auth("signUp",{email:t,password:i,returnSecureToken:!0}),e),this.user.ok=!1,this.keep(),await this.confirm().catch(()=>{})}async confirm(){await this.auth("sendOobCode",{requestType:"VERIFY_EMAIL",idToken:await this.token()}),this.user.mailed=this.clock(),this.keep()}async check(){let e=this.user;if(!e)return!1;if(e.ok)return!0;let t=await this.auth("lookup",{idToken:await this.token()});return this.user!==e||!t.users?.[0]?.emailVerified?!1:(this.id=null,await this.token(),e.ok=!0,this.keep(),!0)}async cancel(){await this.queue,await this.auth("delete",{idToken:await this.token()}),this.user=this.id=null,this.keep()}async signIn(e,t){let i=this.enter(await this.auth("signInWithPassword",{email:e,password:t,returnSecureToken:!0}));return await this.check(),i}async reset(e){try{await this.auth("sendOobCode",{requestType:"PASSWORD_RESET",email:e})}catch(t){if(t.code!=="EMAIL_NOT_FOUND")throw t}}async token(){if(!this.user||this.user.stale)throw new Jn("login");if(this.id?.end>this.clock())return this.id.token;try{let e=await this.ask(`${this.cfg.token||"https://securetoken.googleapis.com"}/v1/token?key=${this.cfg.apiKey}`,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:`grant_type=refresh_token&refresh_token=${encodeURIComponent(this.user.refresh)}`});return this.id={token:e.id_token,end:this.clock()+(e.expires_in-120)*1e3},this.user.refresh=e.refresh_token,this.keep(),e.id_token}catch(e){throw["TOKEN_EXPIRED","USER_DISABLED","USER_NOT_FOUND","INVALID_REFRESH_TOKEN"].includes(e.code)?(this.user.stale=!0,this.keep(),new Jn("login")):e}}get isOwner(){return!!this.user&&!!this.cfg.owner&&this.user.uid===this.cfg.owner}async db(e,t,i){let s=await this.token();return this.ask(`${this.cfg.db||"https://firestore.googleapis.com"}/v1/projects/${this.cfg.projectId}/databases/(default)/documents${t}`,{method:e,headers:{Authorization:`Bearer ${s}`,...i?{"Content-Type":"application/json"}:{}},body:i&&JSON.stringify(i)})}async post(e){let t=this.user,i=JSON.stringify(e);if(!t?.ok||t.card===i)return!1;let s=e.flowers*100+e.build*10,r=o=>({integerValue:String(o)}),a=t.score===s?t.scoreAt:await this.since(s);return await this.db("PATCH",`/board/${t.uid}`,{fields:{name:{stringValue:e.name},score:r(s),rank:{doubleValue:s+1-a/1e13},flowers:r(e.flowers),build:r(e.build),ab4:r(e.ab4)}}),Object.assign(t,{card:i,score:s,scoreAt:a}),this.keep(),this.top=null,!0}async since(e){if(this.user.score===void 0)try{let t=this.row(await this.db("GET",`/board/${this.user.uid}`));if(t.score===e)return Math.round((e+1-t.rank)*1e13)}catch(t){if(t.http!==404)throw t}return this.clock()}async unpost(){await this.db("DELETE",`/board/${this.user.uid}`),delete this.user.card,this.keep(),this.top=null}row(e){let t=e.fields,i=s=>+(t[s]?.integerValue??t[s]?.doubleValue??0);return{uid:e.name.split("/").pop(),name:t.name?.stringValue||"",score:i("score"),rank:i("rank"),flowers:i("flowers"),ab4:i("ab4")}}async board(){if(this.top&&this.clock()-this.top.at<3e5)return this.top;let e=this.cfg.owner,t=async l=>{try{return this.row(await this.db("GET",`/board/${l}`))}catch(c){if(c.http===404)return null;throw c}},[i,s,r]=await Promise.all([this.db("POST",":runQuery",{structuredQuery:{from:[{collectionId:"board"}],orderBy:[{field:{fieldPath:"rank"},direction:"DESCENDING"}],limit:26}}),e?t(e):null,this.isOwner?null:t(this.user.uid)]),a=i.filter(l=>l.document).map(l=>this.row(l.document)).filter(l=>l.uid!==e).slice(0,25).map((l,c)=>({...l,place:c+1})),o=r&&a.find(l=>l.uid===r.uid);if(r&&!o){let l=await this.db("POST",":runAggregationQuery",{structuredAggregationQuery:{structuredQuery:{from:[{collectionId:"board"}],where:{fieldFilter:{field:{fieldPath:"rank"},op:"GREATER_THAN",value:{doubleValue:r.rank}}}},aggregations:[{alias:"n",count:{}}]}});o={...r,place:+l[0].result.aggregateFields.n.integerValue+1-(s&&s.rank>r.rank?1:0)}}return this.top={at:this.clock(),rows:a,owner:s,me:o}}async block(e){await this.db("PATCH",`/blocked/${e}`,{fields:{at:{integerValue:String(this.clock())}}}),await this.db("DELETE",`/board/${e}`),this.top=null}async doc(e,t="",i,s){let r=await this.token();return this.ask(`${this.cfg.db||"https://firestore.googleapis.com"}/v1/projects/${this.cfg.projectId}/databases/(default)/documents/saves/${this.user.uid}${t}`,{method:e,keepalive:s,headers:{Authorization:`Bearer ${r}`,...i?{"Content-Type":"application/json"}:{}},body:i&&JSON.stringify(i)})}async load(){if(!this.user?.ok)throw new Jn(this.user?"verify":"login");try{let e=await this.doc("GET"),t=e.fields||{};return{data:t.data?.stringValue||"",name:t.name?.stringValue||"",device:t.device?.stringValue,at:+t.at?.integerValue||0,time:e.updateTime}}catch(e){if(e.http===404)return null;throw e}}isNew(e){return!!this.user&&this.user.sum!==Im(e)}took(e){Object.assign(this.user,{seen:e.time,sum:Im(e.data),name:e.name||this.user.name,saved:this.clock()}),this.keep()}push(e,t={}){let i=this.queue.then(()=>this.write(e,t));return this.queue=i.catch(()=>{}),i}async write(e,{force:t,keepalive:i}={}){if(!this.user?.ok)throw new Jn(this.user?"verify":"login");let s=this.user,r={fields:{name:{stringValue:s.name||""},data:{stringValue:e},device:{stringValue:this.device},at:{integerValue:String(this.clock())}}},a=l=>this.doc("PATCH",l,r,i&&e.length<5e4),o;try{o=await a(t?"":s.seen?`?currentDocument.updateTime=${encodeURIComponent(s.seen)}`:"?currentDocument.exists=false")}catch(l){if(!["FAILED_PRECONDITION","ALREADY_EXISTS","NOT_FOUND","ABORTED"].includes(l.status))throw l;let c=await this.load();if(c&&!(s.seen&&c.device===this.device))throw new Jn("other");o=await a(c?`?currentDocument.updateTime=${encodeURIComponent(c.time)}`:"?currentDocument.exists=false")}this.user===s&&this.took({data:e,time:o.updateTime})}signOut(){this.user=this.id=null,this.keep(),this.store.removeItem("daffodil-rumble-device")}async remove(e){await this.signIn(this.user.email,e),await this.queue,await this.doc("DELETE"),await this.db("DELETE",`/board/${this.user.uid}`),await this.auth("delete",{idToken:await this.token()}),this.signOut()}};var Pm={apiKey:"",projectId:"",owner:""};var Tn=n=>String(n).replace(/[&<>"']/g,e=>`&#${e.charCodeAt(0)};`),xc="daffodil-rumble-guest",Ux={name:["Your name in the game","text","nickname",'maxlength="20"'],email:["Email","email","username",'inputmode="email" autocapitalize="none" spellcheck="false"'],newpass:["Password, 6 letters or more","password","new-password",'minlength="6"'],pass:["Password","password","current-password",""]};function Lm(n,e){let t=document.querySelector("#account"),i=null,s=!1,r="",a=null,o=null,l=!1,c="",h=!1,f={},u=(D,H,X="")=>`<button type="button" class="slant sh ${X}" data-go="${D}" ${s?"disabled":""}>${H}</button>`,d=(D,H)=>`<button type="button" class="alink" data-go="${D}" ${s?"disabled":""}>${H}</button>`,p=(D,H)=>`<form><div class="fields">${D.map(X=>{let[K,oe,Te,Ye]=Ux[X];return`<label>${K}<input name="${X}" type="${oe}" autocomplete="${Te}" ${Ye} value="${oe==="password"?"":Tn(f[X]||"")}" required></label>`}).join("")}</div><p class="err" role="alert">${Tn(r)}</p><button class="slant sh" ${s?"disabled":""}>${s?"Please wait":H}</button></form>`,y=D=>{let H=Math.round((Date.now()-D)/6e4);return H<2?"just now":H<60?`${H} minutes ago`:H<2880?`${Math.round(H/60)} hours ago`:`${Math.round(H/1440)} days ago`},g={start:()=>["Welcome",`<p>Make a free account. Your campus is saved online, and you can open it on any phone or computer.</p>${u("signup","Create account")}${u("login","Log in","blue")}${d("guest","Play without an account")}`],signup:()=>["Create account",p(["name","email","newpass"],"Create account")+d("login","I already have an account")],login:()=>["Log in",p(["email","pass"],"Log in")+`<div class="alinks">${d("reset","I forgot my password")}${d("signup","Create account")}</div>`],reset:()=>["New password",`<p>Type your email. We send you a link to choose a new password.</p>${p(["email"],"Send the link")}${d("login","Back to log in")}`],sent:()=>["Check your email",`<p>If ${Tn(f.email)} has an account, a link is on its way. Look in the spam folder too.</p>${u("login","Back to log in")}`],me:()=>["My account",`<p class="combo">${Tn(n.user.name||e.name()||"Student")}${n.isOwner?' <span class="own">Owner</span>':""}</p><p class="dim">${Tn(n.user.email)}</p><p>${n.user.ok?n.user.saved?`Saved online ${y(n.user.saved)}.`:"Not saved online yet.":"Confirm your email to save online."}</p><p class="err" role="alert">${Tn(r)}</p>${n.user.ok?u("save",s?"Please wait":"Save now"):u("confirm","Confirm email")}${u("logout","Log out","blue")}${d("delete","Delete my account")}`],confirm:()=>["Confirm your email",`<p>${n.user.mailed?"We sent an email to":"The email could not be sent to"}</p><p class="combo">${Tn(n.user.email)}</p><p>Open the link in it. Then your campus is saved online. If you cannot find the email, look in the spam folder.</p><p class="err" role="alert">${Tn(r)}</p><div class="alinks">${u("check",s?"Please wait":"I opened the link")}${u("later","Play now","blue")}</div><div class="alinks">${d("resend","Send the email again")}${d("wrong","Wrong email address")}</div>`],board:()=>{let D=n.top,H=(X,K)=>`<li class="${K||""} ${X.uid===n.user.uid?"mine":""}"><i>${K==="boss"?"Owner":X.place}</i><b>${Tn(X.name)}</b><span>AB4 level ${X.ab4}</span><span>${X.flowers} daffodils</span><em>${X.score.toLocaleString("en")}</em>${n.isOwner&&!K?`<button type="button" class="alink" data-go="block:${X.uid}">${c===X.uid?"Sure?":"Remove"}</button>`:""}</li>`;return["Leaderboard",`${D?`<ol class="rows">${D.owner?H(D.owner,"boss"):""}${D.rows.map(X=>H(X)).join("")}${D.me&&D.me.place>25?H(D.me,"far"):""}</ol>${D.rows.length?"":"<p>No students yet. Be the first!</p>"}`:r?"":"<p>Loading</p>"}<p class="err" role="alert">${Tn(r)}</p><p class="dim">100 points for a daffodil, 10 for every building level.</p>${n.isOwner?"":n.user.ok?d("hideme",e.hidden()?"Show me on the leaderboard":"Hide me from the leaderboard"):u("confirm","Confirm email to join")}`]},choose:()=>["Which campus?",`<p>You have two different campuses. Choose the one to keep. The other one will be deleted.</p><div class="pair"><button class="pickc" data-go="theirs" ${s?"disabled":""}><b>In your account</b>${Tn(e.info(a.data))}<small>Saved ${y(a.at)}</small></button><button class="pickc" data-go="mine" ${s?"disabled":""}><b>On this device</b>${Tn(e.info(e.read()))}<small>Open now</small></button></div><p class="err" role="alert">${Tn(r)}</p>`],hello:()=>{let D=e.heroes();return["Your campus",`<form class="hello"><label class="hname">Your name in the game<input name="name" type="text" autocomplete="nickname" maxlength="20" value="${Tn(f.name||"")}" required></label>${D.length?`<p>SHADMAN leads your campus. Choose one hero to join him.</p><div class="picks">${D.map((H,X)=>`<label class="hpick"><input type="radio" name="hero" value="${H.id}" ${(f.hero||D[0].id)===H.id?"checked":""}><img src="${H.img}" alt=""><b>${H.name}</b><span>${H.about}</span><small>${H.perk}</small></label>`).join("")}</div>`:""}<p class="err" role="alert">${Tn(r)}</p><button class="slant sh">Start</button></form>`]},name:()=>["Your name",`<p>This name is shown on your campus.</p>${p(["name"],"Save name")}`],leave:()=>["Log out?",`<p>Your last changes are not saved online. If you log out now, you lose them.</p><p class="err" role="alert">${Tn(r)}</p>${u("save","Try to save again")}${u("drop","Log out anyway","blue")}`],delete:()=>["Delete account",`<p>This deletes your account and the campus saved online. It cannot be undone. Type your password to continue.</p>${p(["pass"],"Delete my account")}${d("me","Keep my account")}`]};function x(){if(t.hidden=!i,t.className=i||"",document.documentElement.classList.toggle("acct",!!i),!i)return void(t.innerHTML="");let[D,H]=g[i]();t.innerHTML=e.frame(D,H,!["start","choose","hello"].includes(i))}function b(D){i=D,f.name||=e.name(),r="",x(),(D!=="hello"||matchMedia("(pointer:fine)").matches)&&t.querySelector("input")?.focus()}function S(){if(i==="choose"||i==="hello"||s)return;if(o&&!n.user&&i!=="start")return b("start");i=null,x();let H=o;o=null,H?.()}let _=D=>{i=null,s=!1,x();let H=o;o=null,H?.(),D&&e.toast(D)};async function w(D){if(!s){s=!0,r="",x();try{await D()}catch(H){H instanceof Jn||console.error(H),r=H instanceof Jn?H.message:new Jn().message}s=!1,i&&x()}}function v(D){n.took(D),e.adopt(D.data)}async function m(D,H){let X=await n.load(),K=e.read();if(!X?.data)return await n.push(K,{force:!0}),_(H);if(X.data===K)return n.took(X),_(H);if(D&&n.user.seen&&(X.time===n.user.seen||X.device===n.device))return n.isNew(K)&&await n.push(K),_(H);if(e.started()&&(!D||n.isNew(K)))return a=X,s=!1,b("choose");v(X)}let M={hello:async D=>{n.user&&(n.user.name=D.name.trim(),n.keep()),e.start(D.name.trim(),D.hero),_(`Welcome, ${D.name.trim()}!`)},name:async D=>{let H=D.name.trim();n.user&&(n.user.name=H,n.keep()),e.setName(H),_(`Welcome, ${H}!`)},signup:async D=>{await n.signUp(D.name.trim(),D.email.trim(),D.newpass),e.setName(D.name.trim()),b("confirm")},login:async D=>{let H=await n.signIn(D.email.trim(),D.pass);if(!n.user.ok)return b("confirm");await m(H,"You are logged in.")},reset:async D=>{await n.reset(D.email.trim()),b("sent")},delete:async D=>{await n.remove(D.pass),_("Your account is deleted. This campus stays on this device only."),e.store.setItem(xc,1)}},I=()=>{i=null,n.signOut(),e.store.removeItem(xc),e.adopt(null)},R="Email confirmed. Your campus is saved online.";async function N(){if(!(i!=="confirm"||s||document.hidden))try{await n.check()&&i==="confirm"&&!s&&await w(()=>m(!!n.user.seen,R))}catch{}}setInterval(N,6e3),document.addEventListener("visibilitychange",N);let F=async()=>{if(n.user?.ok&&!e.hidden()&&e.card().name)try{await n.post(e.card())}catch(D){if(D.http!==403)throw D}},L=()=>(b("board"),w(async()=>{await F(),await n.board()})),k={hideme:()=>w(async()=>{e.hidden()?(e.hide(!1),await F()):(await n.unpost(),e.hide(!0)),await n.board()}),check:()=>w(async()=>{if(!await n.check()){r="Not confirmed yet. Open the link in the email first.";return}await m(!!n.user.seen,R)}),later:()=>_("Your campus is saved on this device until you confirm your email."),resend:()=>w(async()=>{let D=Math.ceil((n.user.mailed+6e4-Date.now())/1e3);if(D>0){r=`Please wait ${D} seconds before the next email.`;return}await n.confirm(),r="We sent the email again."}),wrong:()=>w(async()=>{f.email="",await n.cancel(),b("signup")}),guest(){e.store.setItem(xc,1),_()},theirs:()=>w(async()=>v(a)),mine:()=>w(async()=>{await n.push(e.read(),{force:!0}),l=!1,_("This campus is now in your account.")}),save:()=>w(async()=>{await W(),b("me")}),logout:()=>w(async()=>{try{n.isNew(e.read())&&await W(),I()}catch(D){i!=="choose"&&(s=!1,b("leave"),r=D.message)}}),drop:I};async function W(D){try{await n.push(e.read(),D)}catch(H){throw H.code==="other"&&(l=!0,a=await n.load(),i&&(s=!1,b("choose"))),H}}t.addEventListener("click",D=>{let H=D.target.closest('[data-go],[data-do="close"]');if(H){if(D.stopPropagation(),H.dataset.do)return S();if(H.dataset.go.startsWith("block:")){let X=H.dataset.go.slice(6);return c!==X?(c=X,x()):(c="",w(async()=>{await n.block(X),await n.board()}))}k[H.dataset.go]?k[H.dataset.go]():b(H.dataset.go)}}),t.addEventListener("submit",D=>{D.preventDefault();let H=Object.fromEntries(new FormData(D.target)),X=M[i];if(f={...f,hero:H.hero??f.hero,name:H.name??f.name,email:H.email??f.email},H.name!==void 0&&!H.name.trim())return r="Please type your name.",x();w(()=>X(H))}),addEventListener("keydown",D=>{i&&(D.stopImmediatePropagation(),D.key==="Escape"&&S())},!0);async function $(D){if(!(!n.ready||!n.user||n.user.stale||i||h||l))try{if(n.user.ok)n.isNew(e.read())&&await W(D),document.hidden||await F();else{if(document.hidden||!await n.check()||i)return;await m(!!n.user.seen,R)}}catch{}}return setInterval(()=>{if(l&&!i&&a&&e.idle())return b("choose");$()},45e3),document.addEventListener("visibilitychange",()=>{document.hidden&&$({keepalive:!0})}),{ranks(){if(!n.ready)return e.toast("The leaderboard opens when online accounts are connected.");if(!n.user||n.user.stale)return e.toast("Log in to see the leaderboard."),b(n.user?"login":"start");L()},get user(){return n.user},open(){if(!n.ready)return e.toast("Online accounts are not connected yet.");b(n.user?n.user.stale?"login":"me":"start")},rename(){f.name=e.name(),b("name")},quiet:$,async begin(D){let H=()=>{if(!e.needs())return D();o=D,b("hello")};if(!n.ready)return H();if(!n.user)return e.store.getItem(xc)?H():(o=H,b("start"));if(H(),n.user.stale)return e.toast("Please log in again in Settings to save online.");h=!0;try{await n.check()?await m(!0):e.toast("Open the link in our email to save your campus online.")}catch(X){X.code==="login"&&e.toast("Please log in again in Settings to save online.")}h=!1}}}var Er=(n,e,t={})=>({name:"Senior",hp:1.45,dmg:1.3,rate:.85,marker:"lanyard",need:n,cost:e,...t}),Mt={student_m:{name:"Male Student",cost:20,space:1,time:2,unlock:1,weight:"light",layer:"ground",size:.3,altitude:0,tags:["student"],brain:"fighter",attack:"melee",hits:["ground"],hp:48,dmg:8,rate:.8,range:.7,speed:2.5,sight:3.2,tiers:[{name:"Junior"},Er(1,600)],about:"Punches and shoves"},student_f:{name:"Female Student",cost:40,space:1,time:4,unlock:1,weight:"light",layer:"ground",size:.3,altitude:0,tags:["student","ranged"],brain:"fighter",attack:"throw",items:["pencil","pen","notebook","eraser"],hits:["ground","air"],hp:30,dmg:10,rate:.8,range:3.8,speed:2.3,sight:4.6,tiers:[{name:"Junior"},Er(1,800)],about:"Throws pens and notebooks"},associate:{name:"Student Associate",cost:80,space:2,time:6,unlock:2,weight:"light",layer:"ground",size:.32,altitude:0,ribbon:"red",tags:["support"],brain:"associate",attack:"melee",hits:["ground"],hp:120,dmg:10,rate:.8,range:.8,speed:2.5,sight:3.4,slow:{mul:.6,time:2},aura:{range:2.6,armour:.8},tiers:[{name:"Associate"},Er(2,1500,{name:"Lead"})],about:"Slows enemies, protects students"},cr:{name:"CR",cost:130,space:3,time:8,unlock:2,weight:"light",layer:"ground",size:.32,altitude:0,tags:["leader"],brain:"cr",attack:"melee",hits:["ground"],hp:170,dmg:12,rate:.8,range:.8,speed:2.4,sight:3,aura:{range:3,haste:1.2},rage:{below:.3,chance:.5,dash:2.1,giveUp:5,cling:4,shield:.6,heal:.25,stunRange:2.3,stun:1.2,help:5},tiers:[{name:"CR"},Er(2,1800,{name:"Head CR"})],about:"Leads students, may run to a teacher when badly hurt"},robot:{name:"Lab Robot",cost:180,space:5,time:10,unlock:3,weight:"heavy",layer:"ground",size:.55,altitude:0,tags:["lab"],brain:"robot",attack:"melee",hits:["ground"],hp:520,dmg:13,rate:.8,range:.8,speed:1.6,sight:1.3,prefers:"def",wallDmg:2.5,taunt:2.2,steady:!0,tiers:[{name:"Mk 1"},Er(3,3e3,{name:"Mk 2",marker:"gold"})],about:"Heavy. Breaks walls and defences"},ta:{name:"Teaching Assistant",cost:120,space:2,time:8,unlock:3,weight:"light",layer:"ground",size:.32,altitude:0,ribbon:"purple",tags:["support","ranged"],brain:"ta",attack:"throw",items:["chalk"],hits:["ground","air"],hp:70,dmg:7,rate:1,range:3.4,speed:2.3,sight:4.2,quiz:{every:7,range:4.6,area:1.9,stun:.7,silence:2.5},repair:{range:3.2,share:.035},tiers:[{name:"TA"},Er(3,2200,{name:"Senior TA"})],about:"Pop quiz silences. Repairs lab units"},drone:{name:"Drone",cost:160,space:4,time:9,unlock:4,weight:"heavy",layer:"air",size:.4,altitude:1.7,tags:["lab","ranged"],brain:"drone",attack:"zap",hits:["ground","air"],hp:130,dmg:24,rate:.8,range:1.3,speed:2.6,sight:7,payload:{every:5.5,area:1.3,stun:.5,emp:1.6,mark:4},tiers:[{name:"Mk 1"},Er(4,3500,{name:"Mk 2",marker:"gold"})],about:"Flies. Hunts throwers, drops EMP"},captain:{name:"Captain",cost:0,space:0,time:0,hero:!0,weight:"light",layer:"ground",size:.32,altitude:0,tags:["leader"],brain:"fighter",attack:"melee",hits:["ground"],hp:420,dmg:21,rate:.8,range:.9,speed:2.4,sight:3.2,tiers:[{name:"Captain"}],about:"Joins every raid"},shadman:{name:"SHADMAN",cost:0,space:0,time:0,hero:!0,weight:"light",layer:"ground",size:.36,altitude:0,tags:["leader"],brain:"shadman",attack:"melee",hits:["ground"],hp:760,dmg:26,color:"#ffc42e",perk:"Guards your campus in every drill",rate:.7,range:.95,speed:2.7,sight:3.6,slam:{every:5,area:2.3,dmg:48,stun:.8},tiers:[{name:"Hero"}],about:"The campus hero. Slams the ground with lightning"},antor:{name:"ANTOR",cost:0,space:0,time:0,hero:!0,weight:"light",layer:"ground",altitude:0,tags:["leader"],brain:"hero",attack:"melee",hits:["ground"],size:.33,hp:430,dmg:18,rate:.75,range:.95,speed:2.6,sight:3.4,color:"#22d3b8",skill:{kind:"hack",every:7,range:7,time:4.5},buy:{price:800,res:"ideas",need:1},perk:"Building work 10% faster",tiers:[{name:"Hero"}],about:"Switches off a defence"},mishal:{name:"MISHAL",cost:0,space:0,time:0,hero:!0,weight:"light",layer:"ground",altitude:0,tags:["leader"],brain:"hero",attack:"melee",hits:["ground"],size:.33,hp:480,dmg:20,rate:.7,range:.95,speed:2.8,sight:3.4,color:"#ff8a1f",skill:{kind:"kick",every:5.5,range:6,dmg:110},buy:{price:1200,res:"cha",need:1},perk:"Makes 10% more cha and ideas",tiers:[{name:"Hero"}],about:"Kicks a burning football"},sohan:{name:"SOHAN",cost:0,space:0,time:0,hero:!0,weight:"light",layer:"ground",altitude:0,tags:["leader"],brain:"hero",attack:"melee",hits:["ground"],size:.4,hp:980,dmg:24,rate:.9,range:.95,speed:2.3,sight:3.4,color:"#4a9bff",skill:{kind:"shield",every:9,range:3.4,share:.4,time:4},buy:{price:1800,res:"ideas",need:2},perk:"10 more beds",tiers:[{name:"Hero"}],about:"Shields everyone close by"},mysha:{name:"MYSHA",cost:0,space:0,time:0,hero:!0,weight:"light",layer:"ground",altitude:0,tags:["leader"],brain:"hero",attack:"melee",hits:["ground"],size:.32,hp:420,dmg:16,rate:.75,range:.95,speed:2.5,sight:3.4,color:"#ff6fb5",skill:{kind:"heal",every:5,range:3.6,share:.2},buy:{price:2200,res:"cha",need:2},perk:"Recruits arrive 20% faster",tiers:[{name:"Hero"}],about:"Heals everyone close by"},protoy:{name:"PROTOY",cost:0,space:0,time:0,hero:!0,weight:"light",layer:"ground",altitude:0,tags:["leader"],brain:"hero",attack:"melee",hits:["ground"],size:.33,hp:520,dmg:28,rate:.6,range:.95,speed:3,sight:3.4,color:"#b77bff",skill:{kind:"bolt",every:4.5,range:4.8,dmg:55,jumps:5,reach:2.8},buy:{price:3500,res:"ideas",need:3},perk:"Raids pay 15% more",tiers:[{name:"Hero"}],about:"Lightning jumps between enemies"},faculty:{name:"Faculty",cost:0,space:0,time:0,neutral:!0,weight:"light",layer:"ground",size:.34,altitude:0,tags:["faculty"],brain:"faculty",attack:"none",hits:[],hp:1,dmg:0,rate:1,range:0,speed:1.9,sight:12,pacify:{warn:.8,area:2.7,push:1.5,detention:.9,disrupt:1.6,silence:2,every:6,helpEvery:2.2,homeEvery:3.5,raidEvery:5},tiers:[{name:"Faculty"}],about:"Breaks up fights"}};for(let n in Mt){let e=Mt[n];e.air=e.layer==="air"}var Iu=1.25;function No(n,e=1,t=1){let i=Mt[n],s=i.tiers[Math.min(e,i.tiers.length)-1];return{hp:Math.round(i.hp*(s.hp||1)*t),dmg:i.dmg*(s.dmg||1)*t,rate:i.rate*(s.rate||1),name:s.name,marker:s.marker}}var Do=3,Fx=["shadman","antor","mishal","sohan","mysha","protoy"],Ox={"shadman,antor,mysha":{name:"Smart couple",skill:.75},"shadman,mishal,mysha":{name:"Dream match",dmg:1.25},"shadman,sohan,mysha":{name:"Safe hands",hp:1.3},"shadman,mysha,protoy":{name:"Love storm",fast:1.2},"shadman,antor,mishal":{name:"Open goal",dmg:1.2},"shadman,antor,sohan":{name:"Iron plan",hp:1.25},"shadman,antor,protoy":{name:"Fast fingers",skill:.75},"shadman,mishal,sohan":{name:"Front line",squad:1.15},"shadman,mishal,protoy":{name:"Full speed",fast:1.25},"shadman,sohan,protoy":{name:"Thunder wall",hp:1.25},"antor,mishal,sohan":{name:"Back benchers",squad:1.15},"antor,mishal,protoy":{name:"Night before the exam",skill:.7},"antor,sohan,protoy":{name:"Lab partners",hp:1.2},"mishal,sohan,protoy":{name:"Final match",dmg:1.25}},yc=n=>Ox[Fx.filter(e=>n.includes(e)).join()]||null,Nm=n=>n.dmg?`Heroes hit ${Math.round(n.dmg*100-100)}% harder`:n.hp?`Heroes have ${Math.round(n.hp*100-100)}% more health`:n.skill?`Hero skills come back ${Math.round(100-n.skill*100)}% sooner`:n.fast?`Everyone moves ${Math.round(n.fast*100-100)}% faster`:`Your whole squad hits ${Math.round(n.squad*100-100)}% harder`;function _c(n,e){if(n.includes(e))return n.filter(s=>s!==e&&!(e==="shadman"&&s==="mysha"));let t=e==="mysha"&&!n.includes("shadman")?["shadman",...n]:[...n],i=()=>{let s=e==="mysha"?a=>a==="shadman":a=>a==="shadman"||a==="mysha",r=t.findLastIndex(a=>!s(a));return r>=0?r:t.length-1};for(;t.length>=Do;)t.splice(i(),1);return[...t,e]}var xs={charge:26,area:6.5,dmg:95,house:300,stun:2.4,heal:.5},pa=Object.keys(Mt).filter(n=>Mt[n].buy),Dm=n=>Mt[n].tiers.length,Um=n=>!Mt[n].hero&&!Mt[n].neutral;function vc(n,{club:e=5,heavy:t=.3,support:i=.2}={}){let s={},r=c=>Mt[c].unlock<=e,a=(c,h)=>{let f=r(c)?Math.floor(h/Mt[c].space):0;f>0&&(s[c]=(s[c]||0)+f,n-=f*Mt[c].space)},o=n*t,l=n*i;return a("drone",o*.35),a("robot",o-(s.drone||0)*Mt.drone.space),a("cr",l*.4),a("associate",l*.35),a("ta",l*.3),a("student_f",n*.45),a("student_m",n),s}function Fm(n,e){let t={};for(let i of["student_m","student_f","associate","ta","cr","robot","drone"])for(;(t[i]||0)<Math.min(n[i]||0,i.startsWith("student")?6:1)&&e>=Mt[i].space;)t[i]=(t[i]||0)+1,e-=Mt[i].space;return t}var Ue={GRID:40,MAX_LEVEL:5,BUILDERS:2,BATTLE_SECONDS:180,buildings:{ab4:{name:"AB4 Knowledge Tower",w:5,d:5,hp:3200,cost:450,res:"ideas",time:10,count:[1,1,1,1,1],tab:"campus",crew:{n:[3,4,4,5,6],dmg:8,cd:1.8,range:10,items:["pencil","book","pen","notebook"],bag:{every:5,dmg:16,area:1.7,stun:.9}},about:"The heart of campus. The best throwers stand on the top floor. They throw pencils and books, and heavy school bags that knock raiders dizzy. Its level limits every other building."},ab1:{name:"AB1",w:4,d:3,hp:380,cost:150,res:"cha",time:6,count:[1,2,2,3,3],tab:"campus",makes:"ideas",rate:30,crew:{n:[2,2,3,3,4],dmg:3,cd:1.9,range:6,items:["eraser","pencil","paper"]},about:"Classes here produce ideas. Students on the roof throw erasers and paper balls at raiders."},food:{name:"Food court",w:3,d:3,hp:300,cost:150,res:"ideas",time:6,count:[1,2,2,3,3],tab:"campus",makes:"cha",rate:30,about:"Serves cha, used to recruit your squad."},store:{name:"Engineering",w:4,d:3,hp:500,cost:200,res:"ideas",time:8,count:[1,1,2,2,3],tab:"campus",about:"Raises how many ideas and how much cha you can hold."},hall:{name:"Scholar Garden",w:3,d:3,hp:380,cost:200,res:"ideas",time:8,count:[1,2,2,3,3],tab:"campus",beds:[15,5],crew:{per:8,dmg:3,cd:2,range:6,items:["pillow","sandal"]},about:"Yunus Khan student housing. More beds mean more students on the roof, throwing pillows and sandals."},club:{name:"Auditorium",w:4,d:3,hp:420,cost:250,res:"ideas",time:10,count:[1,1,1,1,1],tab:"campus",about:"Your squad gathers here. Upgrades unlock new members."},lab:{name:"AB3 labs",w:5,d:2,hp:380,cost:300,res:"ideas",time:12,count:[1,1,1,1,1],tab:"campus",crew:{n:[2,2,3,3,4],dmg:3,cd:1.9,range:6,items:["chalk","eraser"]},about:"Research that makes the whole squad 15% stronger per level. Lab students throw chalk from the roof."},cafe:{name:"Green Garden",w:4,d:3,hp:360,cost:300,res:"ideas",time:10,count:[0,1,1,1,1],tab:"campus",makes:"cha",rate:45,about:"The leaning glass cafe. Serves more cha than a food court."},rasg:{name:"Rowshan Ara Garden",w:3,d:3,hp:400,cost:350,res:"ideas",time:12,count:[0,0,1,1,1],tab:"campus",beds:[10,4],crew:{per:8,dmg:3,cd:2,range:6,items:["pillow","sandal"]},about:"The second hostel. Extra beds, and more students to throw pillows and sandals."},gym:{name:"Gym",w:4,d:3,hp:420,cost:300,res:"ideas",time:10,count:[0,1,1,1,1],tab:"campus",about:"Trains your squad faster."},hyper:{name:"Hypermarket",w:3,d:2,hp:300,cost:250,res:"ideas",time:8,count:[1,1,1,1,1],tab:"campus",about:"Cheaper supplies, so recruits cost less."},innov:{name:"Innovation Lab",w:4,d:2,hp:340,cost:350,res:"ideas",time:12,count:[0,1,1,1,1],tab:"campus",about:"New tools help your builders finish sooner."},busyard:{name:"Bus yard",w:4,d:3,hp:380,cost:300,res:"ideas",time:10,count:[0,1,1,1,1],tab:"campus",about:"Brings extra students to every raid for free."},civil:{name:"Civil Lab",w:3,d:2,hp:420,cost:400,res:"ideas",time:12,count:[0,0,1,1,1],tab:"campus",about:"Stronger concrete for every building and wall."},gate:{name:"Main gate",w:7,d:2,hp:700,cost:300,res:"ideas",time:10,count:[1,1,1,1,1],tab:"defence",crew:{gun:!0,n:[2,2,2,2,2],who:["guard"],dmg:12,cd:1.8,range:6.5,air:!1,items:["sandal"],says:n=>`${n} guards throw sandals`},about:"Two guards stand here and throw sandals at raiders on foot."},sprinkler:{name:"Chatro Tower",w:2,d:2,hp:380,cost:200,res:"ideas",time:8,count:[1,2,3,4,5],tab:"defence",crew:{gun:!0,n:[2,2,3,3,3],dmg:9,cd:1.3,range:6.5,wet:1.2,items:["balloon"],bag:{every:5,dmg:9,area:1.6,wet:2.5,item:"bucket"},says:n=>`${n} students throw water balloons`},about:"Students stand on top and throw water balloons, then a whole bucket. Wet raiders walk slowly. Hits ground and air."},bowler:{name:"Fuchka cart",w:2,d:2,hp:420,cost:350,res:"ideas",time:12,count:[0,1,2,2,3],tab:"defence",crew:{gun:!0,n:[2,2,2,2,2],who:["vendor","s1"],dmg:12,cd:2,range:8,min:1.5,splash:1.3,air:!1,items:["fuchka"],says:n=>`${n} people throw spicy fuchka`},about:"The fuchka mama and a helper throw spicy fuchka that bursts over a whole group. Cannot hit drones."},projector:{name:"Cricket nets",w:2,d:2,hp:480,cost:700,res:"ideas",time:20,count:[0,0,1,2,3],tab:"defence",crew:{gun:!0,n:[1,1,1,1,1],who:["batsman"],bat:!0,dmg:42,cd:1.5,range:8.5,dazzle:.9,items:["cricket"],says:()=>"The batsman hits hard cricket balls"},about:"The best batsman on campus hits sixes at one raider, who sees stars for a moment. Hits ground and air."},wall:{name:"Brick wall",w:1,d:1,hp:220,cost:15,res:"ideas",time:0,count:[30,60,90,120,150],tab:"defence",about:"A low brick wall. Pieces join up by themselves. Slows down raiders on foot."},field:{name:"Football ground",w:6,d:4,cost:400,res:"cha",time:10,count:[1,1,1,1,1],tab:"extras",extra:!0,about:"Two student teams play football here all day."},court:{name:"Basketball court",w:5,d:3,cost:300,res:"cha",time:8,count:[1,1,1,1,1],tab:"extras",extra:!0,about:"Three against three, with real hoops."},garden:{name:"Bonomaya",w:3,d:3,cost:250,res:"cha",time:6,count:[1,1,2,2,2],tab:"extras",extra:!0,about:"Picnic tables under the red canopy."},pool:{name:"Swimming pool",w:4,d:2,cost:600,res:"cha",time:12,count:[0,1,1,1,1],tab:"extras",extra:!0,solid:!0,about:"A cool break between classes."},golf:{name:"Golf course",w:4,d:4,cost:900,res:"cha",time:15,count:[0,0,1,1,1],tab:"extras",extra:!0,about:"A quiet green beside the tower."},minar:{name:"Shaheed Minar",w:3,d:2,cost:200,res:"cha",time:8,count:[1,1,1,1,1],tab:"extras",extra:!0,solid:!0,about:"In memory of the language martyrs. It is never attacked."},plane:{name:"The Aeroplane",w:2,d:2,cost:350,res:"cha",time:8,count:[0,1,1,1,1],tab:"extras",extra:!0,solid:!0,about:"The red and yellow plane near the canal."},umbrella:{name:"Umbrella road",w:5,d:1,cost:250,res:"cha",time:6,count:[0,1,1,1,1],tab:"extras",extra:!0,about:"Shade in every colour."}},troops:Mt,RALLY:8,drills:[18,34,50,64,88].map((n,e)=>vc(n,{club:e+1,heavy:e<2?0:.3,support:e?.2:0})),rivals:["Practice Field","Riverside Tutorial","Lakeview College","Hilltop Polytechnic","Old Mill Institute","Banyan Academy","Harbour Tech","Krishnachura Campus","Northgate Institute","Monsoon Polytechnic","Skyline Academy","The Grand Faculty"]};for(let n in Ue.buildings){let e=Ue.buildings[n];e.crew?.gun&&(e.def=e.crew)}var $e={hp:(n,e)=>Math.round(Ue.buildings[n].hp*(1+.3*(e-1))),dmgMul:n=>1+.25*(n-1),troopMul:n=>1+.15*(n-1),cost:(n,e)=>Math.round(Ue.buildings[n].cost*Math.pow(n==="wall"?2:2.3,e-1)/5)*5,time:(n,e)=>Math.round(Ue.buildings[n].time*[1,3,9,240,1440][e-1]*(n==="ab4"&&e>3?4:1)),rate:(n,e)=>Ue.buildings[n].rate*Math.pow(1.6,e-1),holds:(n,e)=>Math.round($e.rate(n,e)*40),cap:n=>n.reduce((e,t)=>e+(t.type==="store"&&t.lvl?2500*Math.pow(1.8,t.lvl-1):0),2e3)|0,space:n=>n.reduce((e,t)=>e+(t.lvl?$e.beds(t.type,t.lvl):0),0),beds:(n,e)=>{let t=Ue.buildings[n].beds;return t?t[0]+t[1]*e:0},crew:(n,e)=>{let t=Ue.buildings[n].crew;return!t||!e?0:t.per?Math.floor($e.beds(n,e)/t.per):t.n[e-1]},fastTrain:n=>1-.08*n,cheapTrain:n=>1-.04*n,fastBuild:n=>1-.06*n,busStudents:n=>2*n,tough:n=>1+.04*n,perk:(n,e)=>({gym:`Recruits arrive ${8*e}% faster`,hyper:`Recruits cost ${4*e}% less`,innov:`Building work is ${6*e}% faster`,busyard:`${2*e} free students join every raid`,civil:`Every building and wall is ${4*e}% stronger`})[n],loot:n=>Math.round(250*Math.pow(1.38,n-1)/10)*10,maxLevel:n=>Ue.buildings[n].extra?1:Ue.MAX_LEVEL};var Et=(n,e)=>Math.hypot(n.x-e.x,n.y-e.y),Fo=n=>n&&n.hp>0;function Bm(n,e,t){if(e.cd-=t,e.stunT>n.t)return n.setState(e,"stunned");kx[e.d.brain](n,e,t)}var Pu=(n,e)=>n.units.filter(t=>t.side!==2&&t.side!==e.side&&t.hp>0),bc=(n,e,t,i)=>{let s=null,r=i;for(let a of n.units){if(a===e||a.side!==e.side||a.hp<=0||!t(a))continue;let o=Et(a,e);o<r&&(r=o,s=a)}return s};function zx(n,e){let t=e.side===0&&n.focus?.hp>0,i=t?Math.min(e.d.sight,1.2):e.side===1?Math.max(3.4,e.d.sight):e.d.sight,s=null,r=1e9;for(let a of n.units){if(a.side===2||a.side===e.side||a.hp<=0||!e.d.hits.includes(a.d.layer)||e.skip===a.id&&e.skipT>n.t)continue;let o=Et(e,a);if(o>i||e.side===1&&Et(a,e.home)>(e.alert?14:8))continue;let l=o-(a.d.taunt&&o<4?a.d.taunt:0);e.type==="drone"&&a.d.tags.includes("ranged")&&(l-=5),l<r&&(r=l,s=a)}return s}function Oo(n,e,t,i="move"){e.look>n.t||(e.look=n.t+.32+e.id%5*.03,e.foe=zx(n,e));let s=e.foe;return Fo(s)?Et(e,s)<=e.d.range+s.d.size?(n.setState(e,i==="move"?"attack":i),n.hitUnit(e,s),!0):n.chase(e,s,t)?(n.setState(e,i),!0):(e.skip=s.id,e.skipT=n.t+2,e.foe=null,!1):!1}var Om=["look","phone","stretch","look","wave",""],Ar=(n,e)=>{let t=Math.sin(n.id*12.99+e*78.23)*43758.5;return t-Math.floor(t)};function Bx(n,e,t){if(!(e.hear>n.t)){e.hear=n.t+.4+Ar(e,1)*.2;let i=null,s=13;for(let r of n.b)if(r.hp>0&&n.t-(r.hit??-9)<1.3){let a=Math.hypot(r.cx-e.home.x,r.cy-e.home.y);a<s&&(s=a,i=r)}i?(e.alert||(e.reactT=n.t+.35+Ar(e,2)*.9,e.yaw=Math.atan2(i.cx-e.x,i.cy-e.y),e.act="point",n.cryT>n.t||(n.cryT=n.t+2.5,n.emit("alarm",{x:e.x,y:e.y}))),e.alert=i,e.alertT=n.t+2.5):e.alertT>n.t||(e.alert=null)}if(e.alert){if(e.reactT>n.t)return n.setState(e,"idle");e.act="";let i=null,s=5;for(let r of n.units)if(r.side===0&&r.hp>0&&e.d.hits.includes(r.d.layer)){let a=n.gap(r,e.alert);a<s&&(s=a,i=r)}if(i&&n.walkTo(e,i,t,{reach:Math.max(.8,e.d.range*.8),cap:34}))return n.setState(e,"move")}if(e.restT>n.t)return n.setState(e,"idle");if(e.act="",!e.way||Et(e,e.way)<.6||e.wayT<n.t){let i=e.way;e.leg=(e.leg||0)+1;let s=Ar(e,e.leg)*6.28,r=1+Ar(e,e.leg+.5)*2.4;e.way=n.freeNear(e.home.x+Math.cos(s)*r,e.home.y+Math.sin(s)*r)||e.home,e.wayT=n.t+7,e.restT=n.t+(i?1.4:.2)+Ar(e,e.leg+.2)*3.2,e.act=Om[Ar(e,e.leg+.7)*Om.length|0];let a=bc(n,e,o=>!o.d.air&&o.type!=="robot"&&o.restT>n.t,1.8);return a&&(e.yaw=Math.atan2(a.x-e.x,a.y-e.y),a.yaw=Math.atan2(e.x-a.x,e.y-a.y),e.act="chat",a.act="listen",a.restT=e.restT),n.setState(e,"idle")}n.walkTo(e,e.way,t,{reach:.5,speed:.42+Ar(e,3)*.2})||(e.way=null),n.setState(e,"patrol")}function zo(n,e,t,i){if(e.side===1&&!e.d.air&&!n.opts.calm)return Bx(n,e,t);if(e.side===1){Et(e,e.home)>.8&&n.walkTo(e,e.home,t,{reach:.5})?n.setState(e,"move"):n.setState(e,e.d.air?"patrol":"idle");return}if((!e.target||e.target.hp<=0)&&(e.target=n.pick(e),e.path=null),!e.target)return n.setState(e,"idle");n.siege(e,e.target,t)?n.setState(e,i||"attack"):n.setState(e,i||"move")}var Uo=(n,e,t)=>{Oo(n,e,t)||zo(n,e,t)},kx={fighter:Uo,hero(n,e,t){let i=e.d.skill;e.skillT??=n.t+.6,e.skillT<=n.t&&!(e.silT>n.t)&&(n.skill(e,i)?(e.skillT=n.t+i.every*e.wait,e.castAt=n.t):e.skillT=n.t+.4);let s=e.type==="mysha"&&n.pair?.[0];if(s&&s!==e&&s.side===e.side&&Et(e,s)>2.6&&n.walkTo(e,s,t,{reach:1.5,speed:1.25}))return n.setState(e,"escort");Uo(n,e,t)},shadman(n,e,t){let i=e.d.slam;!(e.slamT>n.t)&&!(e.silT>n.t)&&(Pu(n,e).some(s=>!s.d.air&&Et(s,e)<=i.area*.75)||e.side===0&&n.b.some(s=>s.hp>0&&n.gap(e,s)<=e.d.range))&&(e.slamT=n.t+i.every*e.wait,e.slamAt=n.t,n.slam(e,i)),Uo(n,e,t)},associate(n,e,t){if(!Oo(n,e,t)){if(e.seek>n.t||(e.seek=n.t+.5,e.ward=bc(n,e,i=>i.d.tags.includes("student"),8)),Fo(e.ward)&&Et(e,e.ward)>1.8&&n.walkTo(e,e.ward,t,{reach:1.2}))return n.setState(e,"escort");zo(n,e,t)}},ta(n,e,t){let i=e.d.quiz,s=e.d.repair;if(!(e.quizT>n.t)&&!(e.silT>n.t)){let r=null,a=0,o=Pu(n,e).filter(c=>Et(c,e)<=i.range);for(let c of o){let h=o.filter(f=>Et(f,c)<=i.area).length;h>a&&(a=h,r=c)}let l=e.side===0&&n.b.filter(c=>c.def&&c.hp>0&&!(c.silT>n.t)&&n.gap(e,c)<=i.range).sort((c,h)=>n.gap(e,c)-n.gap(e,h))[0];l&&a<2?(e.quizT=n.t+i.every,n.quiz(e,l.cx,l.cy,l)):r&&(e.quizT=n.t+i.every,n.quiz(e,r.x,r.y))}if(e.fixT>n.t||(e.fixT=n.t+1,n.repair(e,s)),!Oo(n,e,t)){if(e.seek>n.t||(e.seek=n.t+.5,e.ward=bc(n,e,r=>r.d.tags.includes("lab")&&!r.d.air,9)||bc(n,e,r=>r.type!=="ta",9)),Fo(e.ward)&&Et(e,e.ward)>2.6&&n.walkTo(e,e.ward,t,{reach:1.8}))return n.setState(e,"support");zo(n,e,t)}},cr(n,e,t){let i=e.d.rage;if(!e.raged&&e.hp<e.max*i.below){if(e.raged=!0,n.luck()>=i.chance)return n.emit("brave",{x:e.x,y:e.y,id:e.id}),Uo(n,e,t);e.rageAt=n.t,e.teacher=n.units.filter(s=>s.type==="faculty").sort((s,r)=>Et(s,e)-Et(r,e))[0]||null,e.teacher&&(e.teacher.call=e),e.path=null,n.emit("rage",{x:e.x,y:e.y,id:e.id}),n.setState(e,"rage")}if(e.state==="rage"||e.state==="stunned"&&e.rageAt&&!e.clingT){let s=e.teacher,r=n.t-e.rageAt>(s?i.giveUp:.8);return s&&Et(e,s)<=.95?zm(n,e,s):r?zm(n,e,null):(s&&n.walkTo(e,s,t,{reach:.7,speed:i.dash,cap:60}),n.setState(e,"rage"))}if(e.clingT){if(e.clingT>n.t)return n.setState(e,"cling");e.clingT=0,e.hp=Math.min(e.max,e.hp+e.max*i.heal),e.teacher?.held===e&&(e.teacher.held=null),n.setState(e,"idle")}Uo(n,e,t)},faculty(n,e,t){let i=e.d.pacify;if(e.held&&(!Fo(e.held)||e.held.state!=="cling")&&(e.held=null),e.warnT){if(e.warnT>n.t)return n.setState(e,"warn");e.warnT=0,e.nextT=n.t+(e.help?.until>n.t?i.helpEvery:e.spot.helping===1?n.opts.home?i.homeEvery:i.raidEvery:i.every),n.setState(e,"pacify"),n.pacify(e,e.spot.x,e.spot.y,e.help?.until>n.t?e.help.side:e.spot.helping??-1);return}let s=r=>{e.spot={x:r.x,y:r.y,helping:r.helping},e.warnT=n.t+i.warn,e.yaw=Math.atan2(r.x-e.x,r.y-e.y),n.setState(e,"warn"),n.emit("warn",{x:e.x,y:e.y,yaw:e.yaw,r:i.area,time:i.warn})};if(e.help?.until>n.t){if(e.nextT>n.t)return n.setState(e,"intervene");let a=n.units.filter(o=>o.side!==2&&o.side!==e.help.side).concat(e.help.side===0?n.b.filter(o=>o.def&&o.hp>0).map(o=>({x:o.cx,y:o.cy})):[]).filter(o=>Et(o,e)<7).sort((o,l)=>Et(o,e)-Et(l,e))[0];if(a&&Et(a,e)<=2.2)return s(a);if(a&&!e.held&&n.walkTo(e,a,t,{reach:1.8,keys:!0})||e.held)return n.setState(e,"intervene")}if(Fo(e.call)&&e.call.state==="rage")return Et(e,e.call)>.8&&n.walkTo(e,e.call,t,{reach:.6,keys:!0}),n.setState(e,"intervene");if(e.call=null,e.seek>n.t||(e.seek=n.t+.5,e.fight=e.nextT>n.t?null:Hx(n,e)),e.fight){if(Et(e,e.fight)<=1.7){s(e.fight),e.fight=null;return}if(n.walkTo(e,e.fight,t,{reach:1.4,keys:!0,speed:n.opts.home?1.45:1}))return n.setState(e,"intervene");e.fight=null}if(e.nextT>n.t){let r=null,a=3.4;for(let o of n.units)if(o.side===0&&o.hp>0&&!o.d.air&&n.t-(o.busy??-9)<1.5){let l=Et(o,e);l<a&&(a=l,r=o)}if(r)return e.yaw=Math.atan2(r.x-e.x,r.y-e.y),n.setState(e,"warn")}if(!e.way||Et(e,e.way)<.7||e.wayT<n.t){e.leg=(e.leg||0)+1;let r=e.id*1.7+e.leg*2.1;e.way=n.freeNear(e.home.x+Math.cos(r)*3.5,e.home.y+Math.sin(r)*3.5)||e.home,e.wayT=n.t+6}n.walkTo(e,e.way,t,{reach:.5,keys:!0,speed:.55}),n.setState(e,"patrol")},robot(n,e,t){Oo(n,e,t)||zo(n,e,t,"siege")},drone(n,e,t){let i=e.d.payload;if(e.disT>n.t)return n.setState(e,"stunned");if(Oo(n,e,t,"strike")){Et(e,e.foe)<2&&!(e.dropT>n.t)&&!(e.silT>n.t)&&(e.dropT=n.t+i.every,n.payload(e,e.foe.x,e.foe.y));return}if(e.side===1&&Et(e,e.home)<3){let r=n.t*.7+e.id;return n.fly(e,e.home.x+Math.cos(r)*2,e.home.y+Math.sin(r)*2,t,.5),n.setState(e,"patrol")}zo(n,e,t,e.side?"patrol":"strike");let s=e.target;s&&s.hp>0&&e.side===0&&n.gap(e,s)<=e.d.range&&!(e.dropT>n.t)&&(e.dropT=n.t+i.every,n.payload(e,s.cx,s.cy,s))}};function zm(n,e,t){let i=e.d.rage;e.clingT=n.t+i.cling,e.shield=e.max*i.shield,e.shieldT=e.clingT,e.path=null,e.teacher=t;for(let s of Pu(n,e))Et(s,e)<=i.stunRange&&n.stun(s,i.stun);t&&(t.held=e,t.call=null,t.help={side:e.side,until:n.t+i.help},t.nextT=n.t,e.yaw=Math.atan2(t.x-e.x,t.y-e.y)),n.emit("appeal",{x:e.x,y:e.y,r:i.stunRange,teacher:!!t,id:e.id}),n.setState(e,"cling")}function Hx(n,e){let t=null,i=e.d.sight,s=n.units.filter(r=>r.side!==2&&r.hp>0&&!r.d.air);for(let r of s)if(r.side===0){for(let a of s)if(a.side===1&&Et(r,a)<2.2){let o={x:(r.x+a.x)/2,y:(r.y+a.y)/2},l=Et(o,e);l<i&&(i=l,t=o)}}if(!n.opts.calm||n.opts.home){for(let r of s)if(r.side===0&&n.t-(r.busy??-9)<1){let a=Et(r,e);a<i&&(i=a,t={x:r.x,y:r.y,helping:1})}}return t}var Lu={},km=(n,e)=>((Lu[n]||=new Set).add(e),()=>Lu[n].delete(e)),Kn=(n,e)=>{for(let t of Lu[n]||[])t(e)};function ys(n){return()=>{n|=0,n=n+1831565813|0;let e=Math.imul(n^n>>>15,1|n);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}function Hm(n){let e=ys(n*7919),t=Math.min(5,Math.ceil(n/2.4)),i=[],s=(Ue.GRID-34)/2,r=(d,p,y)=>i.push({type:d,x:p+s,y:y+s,lvl:t}),a=d=>{for(let p=d.length-1;p>0;p--){let y=e()*(p+1)|0;[d[p],d[y]]=[d[y],d[p]]}return d};r("ab4",14,14);let o=[],l=[];for(let d of[4,9,14,20,25])for(let p of[4,9,14,20,25])d===14&&p===14||n>2&&d===14&&p===4||(d>4&&d<25&&p>4&&p<25?o:l).push([d,p]);a(o),a(l);let c=[],h=["ab1","food","hall"],f=(d,p)=>{for(let y=0;y<p;y++)c.push(d)};f("sprinkler",Math.min(5,1+(n/2.5|0))),f("bowler",Math.min(3,n/3|0)),f("projector",Math.min(3,n/4|0)),n>1&&h.push("store","club"),n>2&&r("lab",14,5),n>4&&h.push("ab1","food"),n>7&&h.push("hall","store"),a(c).forEach((d,p)=>{let y=(p%3===2?l:o).pop();r(d,y[0]+1,y[1]+1)}),h.forEach(d=>{let p=o.length&&e()<.5?o.pop():l.pop();r(d,p[0],p[1])});let u=a([[-1,4],[-1,9],[-1,19],[-1,25],[30,4],[30,9],[30,19],[30,25]]);if(["gym","hyper","busyard","innov"].slice(0,Math.max(0,n-3)/2|0).forEach(d=>r(d,...u.pop())),n>1)for(let d=8;d<=24;d++)for(let[p,y]of[[d,8],[d,24],[8,d],[24,d]])n<5&&d>13&&d<19||i.some(g=>g.type==="wall"&&g.x===p+s&&g.y===y+s)||r("wall",p,y);return i}var Gm=n=>({tough:1+.14*Math.max(0,n-4),guards:vc(Math.round(2+n*2.6),{club:n<3?1:n<5?2:n<7?3:5,heavy:n<5?0:.3,support:n<3?0:.3}),faculty:n<2?0:n<7?1:n<11?2:3,guardLvl:Math.min(5,Math.ceil(n/2.4)),guardTiers:n>7?2:1,seed:n}),ma=class{constructor(e,t,i,s={}){this.G=Ue.GRID,this.t=0,this.over=!1,this.events=[],this.units=[],this.balls=[],this.opts=s,this.luck=s.luck||ys(77),this.army={...t},this.troopLvl=i,this.version=0,this.nextId=1,this.focus=null,this.rallyUntil=0,this.rallied=!1;let r=(s.tough||1)*$e.tough(Math.max(0,...e.filter(a=>a.type==="civil").map(a=>a.lvl)));this.b=e.filter(a=>a.lvl>0&&!Ue.buildings[a.type].extra).map((a,o)=>{let l=Ue.buildings[a.type],c=Math.round($e.hp(a.type,a.lvl)*r);return{i:o,type:a.type,x:a.x,y:a.y,lvl:a.lvl,w:l.w,d:l.d,hp:c,max:c,cx:a.x+l.w/2,cy:a.y+l.d/2,cd:0,def:l.def,...s.noCrew?{def:null}:{},...l.crew&&!s.noCrew?{def:{air:!0,min:0,...l.crew},crew:$e.crew(a.type,a.lvl),smart:(s.smart?.[a.type]||1)*(s.tough||1)}:{}}}),this.grid=new Int16Array(this.G*this.G).fill(-1),this.scenery=e.filter(a=>a.lvl>0&&Ue.buildings[a.type].solid).map(a=>({x:a.x,y:a.y,w:Ue.buildings[a.type].w,d:Ue.buildings[a.type].d}));for(let a of this.scenery)for(let o=a.x;o<a.x+a.w;o++)for(let l=a.y;l<a.y+a.d;l++)this.grid[l*this.G+o]=-2;for(let a of this.b)for(let o=a.x;o<a.x+a.w;o++)for(let l=a.y;l<a.y+a.d;l++)this.grid[l*this.G+o]=a.i;this.total=this.b.filter(a=>a.type!=="wall").length,this.station(s)}station({guards:e={},guardTiers:t=1,faculty:i=0,seed:s=1}){let r=this.b.find(l=>l.type==="ab4")||{cx:this.G/2,cy:this.G/2},a=ys(s*131+7);Object.entries(e).flatMap(([l,c])=>Array(c).fill(l)).concat(Array(i).fill("faculty")).forEach((l,c)=>{let h=c*2.4+a(),f=4.5+a()*4,u=this.freeNear(r.cx+Math.cos(h)*f,r.cy+Math.sin(h)*f);u&&this.spawn(l,{side:l==="faculty"?2:1,...u,tier:t[l]||+t||1})})}get percent(){return Math.floor(100*this.b.filter(e=>e.type!=="wall"&&e.hp<=0).length/this.total)}get flowers(){let e=this.percent;return(e>=50)+(e===100)+(this.b.some(t=>t.type==="ab4"&&t.hp<=0)?1:0)}get left(){return Object.values(this.army).reduce((e,t)=>e+t,0)}get raiders(){return this.units.filter(e=>e.side===0)}emit(e,t){this.events.push({k:e,...t}),Kn("unit:ability",{battle:this,ability:e,...t})}setState(e,t){if(e.state===t)return;let i=e.state;e.state=t,Kn("unit:state",{battle:this,unit:e,from:i,to:t})}cell(e,t){return e>=0&&t>=0&&e<this.G&&t<this.G?this.grid[(t|0)*this.G+(e|0)]:-3}freeNear(e,t){for(let i=0;i<7;i+=.5)for(let s=0;s<(i?12:1);s++){let r=s*Math.PI/6,a=Math.floor(e+Math.cos(r)*i)+.5,o=Math.floor(t+Math.sin(r)*i)+.5;if(this.cell(a,o)===-1)return{x:a,y:o}}return null}canDeploy(e,t){return!(e>=0&&t>=0&&e<this.G&&t<this.G)||this.scenery.some(i=>e>i.x-.3&&t>i.y-.3&&e<i.x+i.w+.3&&t<i.y+i.d+.3)?!1:!this.b.some(i=>i.hp>0&&e>i.x-1&&t>i.y-1&&e<i.x+i.w+1&&t<i.y+i.d+1)}spawn(e,{side:t=0,x:i,y:s,tier:r=1,lvl:a}={}){let o=No(e,r,$e.troopMul(a??(t===1?this.opts.guardLvl||1:this.troopLvl))),l=t===(this.opts.home?1:0)&&this.opts.combo||{},c=Mt[e].hero;o.hp=Math.round(o.hp*(c&&l.hp||1)),o.dmg*=(c?l.dmg:l.squad)||1;let h={id:this.nextId++,type:e,side:t,tier:r,d:Mt[e],x:i,y:s,home:{x:i,y:s},hp:o.hp,max:o.hp,dmg:o.dmg,rate:o.rate,wait:c&&l.skill||1,fast:l.fast||1,cd:0,state:"idle",target:null,foe:null,path:null,yaw:0,stunT:0,silT:0,slowT:0,markT:0,disT:0,hasteT:0,guardT:0,safeT:0,shield:0,shieldT:0};return this.units.push(h),this.events.push({k:"deploy",x:i,y:s,side:t}),Kn("unit:spawn",{battle:this,unit:h}),h}deploy(e,t,i){return this.over||!this.army[e]||!this.canDeploy(t,i)?!1:(this.army[e]--,this.spawn(e,{x:t,y:i,tier:this.opts.tiers?.[e]||1}),!0)}gap(e,t){return Math.hypot(Math.max(t.x-e.x,0,e.x-t.x-t.w),Math.max(t.y-e.y,0,e.y-t.y-t.d))}order(e){if(this.over||!e||e.hp<=0)return!1;this.focus=e;for(let t of this.units)t.side===0&&(t.target=null);return!0}rally(){return this.rallied||!this.units.some(e=>e.d.hero)?!1:(this.rallied=!0,this.rallyUntil=this.t+Ue.RALLY,!0)}get boost(){return this.t<this.rallyUntil?1.5:1}pick(e){if(this.focus&&this.focus.hp>0)return this.focus;let t=null,i=1e9,s=a=>a.def?.gun,r=e.d.prefers==="def"&&this.b.some(a=>s(a)&&a.hp>0);for(let a of this.b){if(a.hp<=0||a.type==="wall"||r&&!s(a))continue;let o=this.gap(e,a);o<i&&(i=o,t=a)}return t}search(e,t,{own:i=-9,smash:s=!1,keys:r=!1,cap:a=1e9}={}){let o=this.G,l=o*o,c=new Float32Array(l).fill(1e9),h=new Int16Array(l).fill(-1),f=new Uint8Array(l),u=Math.max(0,Math.min(o-1,e.x|0)),d=Math.max(0,Math.min(o-1,e.y|0)),p=d*o+u,y=w=>w===-1||w===i||s&&w>=0||r&&w>=0&&this.b[w].type==="wall",g=[[0,p]];c[p]=0;let x=-1,b=w=>{let v=g.push(w)-1;for(;v;){let m=v-1>>1;if(g[m][0]<=w[0])break;g[v]=g[m],v=m}g[v]=w},S=()=>{let w=g[0],v=g.pop();if(g.length){let m=0;for(;;){let M=2*m+1;if(M>=g.length||(M+1<g.length&&g[M+1][0]<g[M][0]&&M++,g[M][0]>=v[0]))break;g[m]=g[M],m=M}g[m]=v}return w};for(;g.length;){let w=S()[1];if(f[w])continue;if(f[w]=1,c[w]>a)break;let v=w%o,m=w/o|0;if(t(w,v+.5,m+.5)){x=w;break}for(let M=-1;M<2;M++)for(let I=-1;I<2;I++){if(!M&&!I)continue;let R=v+M,N=m+I;if(R<0||N<0||R>=o||N>=o)continue;let F=N*o+R,L=this.grid[F];if(!y(L)||M&&I&&(this.grid[m*o+R]!==-1||this.grid[N*o+v]!==-1))continue;let k=c[w]+(M&&I?1.42:1)+(s&&L>=0&&L!==i?9:0);k<c[F]&&(c[F]=k,h[F]=w,b([k,F]))}}if(x<0)return null;let _=[];for(let w=x;w>=0&&w!==p;w=h[w])_.push(w);return _.reverse()}ways(e,t){this.wayV!==this.version&&(this.wayV=this.version,this.wayMaps=new Map);let i=e.i+"|"+t,s=this.wayMaps.get(i);if(s)return s;let r=this.G,a=r*r,o=new Float32Array(a).fill(1e9),l=new Uint8Array(a),c=[[]];s=new Int16Array(a).fill(-2);let h=(f,u)=>{let d=f*4|0;(c[d]||=[]).push(u)};for(let f=0;f<a;f++)(this.grid[f]===e.i||this.grid[f]===-1&&this.gap({x:f%r+.5,y:(f/r|0)+.5},e)<=t)&&(o[f]=0,s[f]=-1,h(0,f));for(let f=0;f<c.length;f++){let u=c[f];if(u)for(let d=0;d<u.length;d++){let p=u[d];if(l[p])continue;l[p]=1;let y=p%r,g=p/r|0,x=this.grid[p],b=x>=0&&x!==e.i?9:0;for(let S=-1;S<2;S++)for(let _=-1;_<2;_++){if(!S&&!_)continue;let w=y+S,v=g+_;if(w<0||v<0||w>=r||v>=r)continue;let m=v*r+w;if(this.grid[m]===-2||S&&_&&(this.grid[g*r+w]!==-1||this.grid[v*r+y]!==-1))continue;let M=o[p]+(S&&_?1.42:1)+b;M<o[m]&&(o[m]=M,s[m]=p,h(M,m))}}}return this.wayMaps.set(i,s),s}route(e,t){let i=this.G,s=this.ways(t,e.d.range),r=[],a=Math.max(0,Math.min(i-1,e.y|0))*i+Math.max(0,Math.min(i-1,e.x|0));if(s[a]===-2)return[];for(;(a=s[a])>=0;)r.push(a);return r}clear(e,t,i,s){let r=Math.hypot(i-e,s-t)||1,a=Math.ceil(r/.4),o=-(s-t)/r*.22,l=(i-e)/r*.22;for(let c=1;c<=a;c++){let h=e+(i-e)*c/a,f=t+(s-t)*c/a;if(this.cell(h+o,f+l)!==-1||this.cell(h-o,f-l)!==-1)return!1}return!0}speed(e){return e.d.speed*e.fast*(e.side===0&&this.boost>1?1.3:1)*(e.slowT>this.t?.6:1)*(e.disT>this.t?.4:1)}fly(e,t,i,s,r=1){let a=t-e.x,o=i-e.y,l=Math.hypot(a,o)||1,c=Math.min(l,this.speed(e)*r*s);e.x+=a/l*c,e.y+=o/l*c,c>.001&&(e.yaw=Math.atan2(a,o))}follow(e,t,i,s,r){for(;e.path.length;){let l=e.path[0],c=l%this.G+.5,h=(l/this.G|0)+.5;if(this.grid[l]>=0&&!r||Math.hypot(c-e.x,h-e.y)>.12)break;e.path.shift()}for(let l=0;l<2&&e.path.length>1;l++){let c=e.path[1];if(this.grid[e.path[0]]>=0||!this.clear(e.x,e.y,c%this.G+.5,(c/this.G|0)+.5))break;e.path.shift()}if(!e.path.length)return s&&this.fly(e,s.x,s.y,t,i),null;let a=e.path[0],o=this.grid[a];return o>=0&&!r&&this.gap(e,this.b[o])<=Math.max(.7,Math.min(e.d.range,1.5))?this.b[o]:(this.fly(e,a%this.G+.5,(a/this.G|0)+.5,t,i),null)}walkTo(e,t,i,{reach:s=.6,keys:r=!1,speed:a=1,cap:o=40}={}){if(e.d.air)return this.fly(e,t.x,t.y,i,a),!0;if(Math.hypot(t.x-e.x,t.y-e.y)<=s)return!0;if(!e.path||e.goal!=="walk"||e.ver!==this.version||this.t>=e.replan&&Math.hypot(t.x-e.gx,t.y-e.gy)>.8){if(e.goal==="walk"&&this.t<e.noway)return!1;let c=Math.max(s,.75);if(e.path=this.search(e,(h,f,u)=>Math.hypot(f-t.x,u-t.y)<=c,{keys:r,cap:o}),e.goal="walk",e.ver=this.version,e.gx=t.x,e.gy=t.y,e.replan=this.t+.4,!e.path)return e.noway=this.t+1,!1}return this.follow(e,i,a,this.cell(t.x,t.y)===-1?t:null,r),!0}chase(e,t,i){return this.walkTo(e,t,i,{reach:Math.max(.4,e.d.range*.9),cap:e.d.sight+6})}siege(e,t,i){if(this.gap(e,t)<=e.d.range)return this.strike(e,t),!0;if(e.d.air)return this.fly(e,t.cx,t.cy,i),!1;(!e.path||e.goal!==t||e.ver!==this.version)&&(e.path=this.route(e,t),e.goal=t,e.ver=this.version);let s=this.follow(e,i,1,{x:t.cx,y:t.cy});return s&&this.strike(e,s),!!s}power(e){return e.dmg*(e.side===0?this.boost:1)}ready(e){return e.busy=this.t,e.cd>0||e.silT>this.t||e.disT>this.t?!1:(e.cd=e.rate/(e.hasteT>this.t?1.2:1),e.shots=(e.shots||0)+1,!0)}item(e){return e.d.items?.[(e.id+(e.shots||0))%e.d.items.length]}strike(e,t){e.yaw=Math.atan2(t.cx-e.x,t.cy-e.y),this.ready(e)&&(this.hurt(t,this.power(e)*(t.type==="wall"&&e.d.wallDmg||1)*(t.markT>this.t?Iu:1)),this.events.push({k:e.d.attack==="throw"?"throw":"hit",x:e.x,y:e.y,tx:t.cx,ty:t.cy,air:e.d.air,type:e.type,item:this.item(e),i:t.i}))}hitUnit(e,t){e.yaw=Math.atan2(t.x-e.x,t.y-e.y),this.ready(e)&&(this.hurtUnit(t,this.power(e)),e.d.slow&&(t.slowT=this.t+e.d.slow.time),t.d.air&&e.d.attack==="throw"&&(t.disT=Math.max(t.disT,this.t+.35)),this.events.push({k:e.d.attack==="throw"?"throw":"hit",x:e.x,y:e.y,tx:t.x,ty:t.y,air:e.d.air,tair:t.d.air,type:e.type,item:this.item(e),unit:1}))}hurt(e,t){if(!(e.hp<=0)&&(e.hp-=t,e.hit=this.t,e.hp<=0)){for(let i=0;i<this.grid.length;i++)this.grid[i]===e.i&&(this.grid[i]=-1);this.version++,this.events.push({k:"fall",x:e.cx,y:e.cy,w:e.w,d:e.d,i:e.i,type:e.type}),Kn("building:fall",{battle:this,building:e})}}hurtUnit(e,t){if(!(e.hp<=0||e.side===2)){if(t*=(e.markT>this.t?Iu:1)*(e.guardT>this.t?.8:1),e.shield>0&&e.shieldT>this.t){let i=Math.min(e.shield,t);e.shield-=i,t-=i}e.hp-=t,e.hitT=this.t,e.hp<=0&&(this.events.push({k:"out",x:e.x,y:e.y,air:e.d.air,unit:e}),Kn("unit:out",{battle:this,unit:e}))}}stun(e,t,i=!1){return e.side===2||e.hp<=0||e.d.steady&&!i||e.safeT>this.t?!1:(e.stunT=this.t+t,e.safeT=e.stunT+2,!0)}toss(e,t){let i=e.def,s=[];for(let a of this.units)if(a.side===0&&a.hp>0&&(i.air||!a.d.air)){let o=Math.hypot(a.x-e.cx,a.y-e.cy);o<=i.range&&o>=i.min&&s.push([o-(a.d.taunt||0),a])}if(s.sort((a,o)=>a[0]-o[0]),e.busy=s.length>0,e.hands||=Array.from({length:e.crew},(a,o)=>({cd:o*i.cd/e.crew,n:o,to:null})),e.bagT??=1.5,e.bagT-=t,e.silT>this.t)return;let r=$e.dmgMul(e.lvl)*e.smart;e.hands.forEach((a,o)=>{if(a.cd-=t,a.to=s.length?s[o%Math.min(3,s.length)][1]:null,a.cd>0||!a.to||a.to.hp<=0)return;a.cd=i.cd*(.9+a.n*7%5*.05),a.n++,a.at=this.t;let l=a.to,c=i.bag&&e.bagT<=0&&!l.d.air,h=c?i.bag.item||"bag":i.items[a.n%i.items.length],f=c?i.bag:i.splash?{dmg:i.dmg,area:i.splash}:null;c&&(e.bagT=i.bag.every),f?this.balls.push({x:l.x,y:l.y,t:this.t+.75,dmg:f.dmg*r,r:f.area,stun:f.stun,wet:f.wet,item:h}):(this.hurtUnit(l,i.dmg*r),i.wet&&this.soak(l,i.wet),i.dazzle&&this.stun(l,i.dazzle)),this.events.push({k:"toss",i:e.i,s:o,tx:l.x,ty:l.y,air:l.d.air,item:h,bag:!!f})})}soak(e,t){e.slowT=Math.max(e.slowT,this.t+t)}get pair(){let e=this.opts.home?1:0,t=r=>this.units.find(a=>a.type===r&&a.side===e&&a.hp>0),i=t("shadman"),s=t("mysha");return i&&s?[i,s]:null}ultimate(){let e=this.pair;if(!e||this.over||!(this.ult>=1))return!1;this.ult=0;let[t,i]=e,s=(t.x+i.x)/2,r=(t.y+i.y)/2,a=t.dmg/t.d.dmg,o=[],l=[];t.ultAt=i.ultAt=this.t;for(let c of this.units)c.side===2||c.hp<=0||Math.hypot(c.x-s,c.y-r)>xs.area||(c.side===t.side?(c.hp=Math.min(c.max,c.hp+c.max*xs.heal),c.stunT=0,l.push([c.x,c.y])):(o.push([c.x,c.y]),c.safeT=0,this.stun(c,xs.stun,!0),this.hurtUnit(c,xs.dmg*a)));if(!t.side)for(let c of this.b)c.hp>0&&this.gap({x:s,y:r},c)<=xs.area*.75&&(o.push([c.cx,c.cy]),this.hurt(c,xs.house*a));return this.emit("ultimate",{x:s,y:r,r:xs.area,hit:o,healed:l,pair:[[t.x,t.y],[i.x,i.y]]}),!0}skill(e,t){let i=this.power(e)/e.d.dmg,s=d=>Math.hypot(d.x-e.x,d.y-e.y),r=this.units.filter(d=>d.side!==2&&d.side!==e.side&&d.hp>0&&s(d)<=t.range),a=this.units.filter(d=>d.side===e.side&&d.hp>0&&s(d)<=t.range),o=d=>(this.emit("skill",{kind:t.kind,x:e.x,y:e.y,r:t.range,...d}),!0),l=(d,p=t.range)=>e.side?null:this.b.filter(y=>y.hp>0&&d(y)&&this.gap(e,y)<=p).sort((y,g)=>this.gap(e,y)-this.gap(e,g))[0];if(t.kind==="hack"){let d=l(p=>p.def&&!(p.silT>this.t));return d?(d.silT=this.t+t.time,o({i:d.i,to:[d.cx,d.cy]})):!1}if(t.kind==="kick"){let d=this.focus?.hp>0&&!e.side&&this.gap(e,this.focus)<=t.range?this.focus:l(y=>y.def)||l(y=>y.type!=="wall"),p=d?null:r[0];return!d&&!p?!1:(d?this.hurt(d,t.dmg*i):this.hurtUnit(p,t.dmg*i),e.yaw=Math.atan2((d?d.cx:p.x)-e.x,(d?d.cy:p.y)-e.y),o({to:d?[d.cx,d.cy]:[p.x,p.y]}))}if(t.kind==="shield"){if(!r.length&&!l(d=>1,2.5))return!1;for(let d of a)d.shield=Math.max(d.shieldT>this.t?d.shield:0,Math.min(d.max*t.share,400)),d.shieldT=this.t+t.time;return o({hit:a.map(d=>[d.x,d.y])})}if(t.kind==="heal"){let d=a.filter(p=>p.hp<p.max*.85);if(!d.length)return!1;for(let p of d)p.hp=Math.min(p.max,p.hp+Math.min(p.max*t.share,250));return o({hit:d.map(p=>[p.x,p.y])})}let c=r.sort((d,p)=>s(d)-s(p))[0];if(!c){let d=l(p=>p.type!=="wall",3);return d?(this.hurt(d,t.dmg*i*1.4),o({hit:[[d.cx,d.cy]]})):!1}let h=[],f=new Set,u=t.dmg*i;for(;c&&h.length<t.jumps;){f.add(c),h.push([c.x,c.y]),this.hurtUnit(c,u),this.stun(c,.4),u*=.85;let d=c;c=null;let p=t.reach;for(let y of this.units)if(y.side!==2&&y.side!==e.side&&y.hp>0&&!f.has(y)){let g=Math.hypot(y.x-d.x,y.y-d.y);g<p&&(p=g,c=y)}}return o({hit:h})}slam(e,t){let i=[],s=t.dmg*e.dmg/e.d.dmg*(e.side===0?this.boost:1);for(let r of this.units)r.side!==2&&r.side!==e.side&&r.hp>0&&!r.d.air&&Math.hypot(r.x-e.x,r.y-e.y)<=t.area&&(this.hurtUnit(r,s),this.stun(r,t.stun),i.push([r.x,.8,r.y]));if(e.side===0)for(let r of this.b)r.hp>0&&this.gap(e,r)<=t.area*.6&&(this.hurt(r,s),i.push([Math.max(r.x,Math.min(r.x+r.w,e.x)),.6,Math.max(r.y,Math.min(r.y+r.d,e.y))]));this.emit("slam",{x:e.x,y:e.y,r:t.area,hit:i})}push(e,t,i,s){if(e.d.steady||e.d.air||e.side===2)return;let r=Math.atan2(e.y-i,e.x-t)||e.id;for(let a=0;a<s;a+=.25){let o=e.x+Math.cos(r)*.25,l=e.y+Math.sin(r)*.25;if(this.cell(o,l)!==-1)break;e.x=o,e.y=l}e.path=null}pacify(e,t,i,s){let r=e.d.pacify;for(let a of this.units)a.side===2||a.side===s||Math.hypot(a.x-t,a.y-i)>r.area||(this.push(a,t,i,r.push),a.d.air?a.disT=this.t+r.disrupt:this.stun(a,r.detention));if(s===0)for(let a of this.b)a.def&&a.hp>0&&this.gap({x:t,y:i},a)<=r.area&&(a.silT=this.t+r.silence);this.emit("pacify",{x:t,y:i,r:r.area,helping:s})}quiz(e,t,i,s){let r=e.d.quiz;for(let a of this.units)a.side!==2&&a.side!==e.side&&a.hp>0&&Math.hypot(a.x-t,a.y-i)<=r.area&&(this.stun(a,r.stun),a.silT=this.t+r.silence);s&&(s.silT=this.t+r.silence),this.emit("quiz",{x:t,y:i,r:r.area,fx:e.x,fy:e.y})}repair(e,t){let i=0;for(let s of this.units)s.side===e.side&&s.hp>0&&s.hp<s.max&&s.d.tags.includes("lab")&&Math.hypot(s.x-e.x,s.y-e.y)<=t.range&&(s.hp=Math.min(s.max,s.hp+s.max*t.share),i=1,this.events.push({k:"repair",x:s.x,y:s.y,air:s.d.air}));if(e.side===1)for(let s of this.b)(s.type==="lab"||s.type==="innov")&&s.hp>0&&s.hp<s.max&&this.gap(e,s)<=t.range&&(s.hp=Math.min(s.max,s.hp+s.max*.015),i=1);return i}payload(e,t,i,s){let r=e.d.payload;for(let a of this.units)a.side!==2&&a.side!==e.side&&a.hp>0&&Math.hypot(a.x-t,a.y-i)<=r.area&&(this.stun(a,a.d.tags.includes("lab")?r.emp:r.stun,!0),a.markT=this.t+r.mark);s&&(s.markT=this.t+r.mark),this.emit("emp",{x:t,y:i,r:r.area,fx:e.x,fy:e.y})}spread(){let e=this.units,t=e.length;for(let i=0;i<t;i++){let s=e[i];if(!(s.hp<=0))for(let r=i+1;r<t;r++){let a=e[r],o=(s.d.size+a.d.size)*.95,l=a.x-s.x,c=a.y-s.y;if(l>o||l<-o||c>o||c<-o||a.hp<=0||s.d.air!==a.d.air)continue;let h=Math.hypot(l,c);if(h>=o)continue;let f=h>.01?1/h:0,u=s.id*2.4+a.id,d=f?l*f:Math.cos(u),p=f?c*f:Math.sin(u),y=(o-h)*.22,g=s.d.steady&&!a.d.steady?.2:1,x=a.d.steady&&!s.d.steady?.2:1;this.nudge(s,-d*y*g,-p*y*g),this.nudge(a,d*y*x,p*y*x)}}}nudge(e,t,i){if(e.state==="cling"||e.held)return;let s=e.x+t,r=e.y+i;(e.d.air?s>0&&r>0&&s<this.G&&r<this.G:this.cell(s,r)===-1)&&(e.x=s,e.y=r)}auras(){for(let e of this.units){let t=e.d.aura;if(!(!t||e.hp<=0||e.stunT>this.t||e.state==="rage"))for(let i of this.units)i!==e&&i.side===e.side&&i.d.tags.includes("student")&&Math.hypot(i.x-e.x,i.y-e.y)<=t.range&&(t.haste&&(i.hasteT=this.t+.4),t.armour&&(i.guardT=this.t+.4))}}step(e){if(!this.over){this.t+=e,this.auraT>this.t||(this.auraT=this.t+.25,this.auras());for(let t of this.units)t.hp>0&&Bm(this,t,e);this.spread();{let t=this.pair;t&&t.some(i=>this.t-(i.busy??-9)<2.5)&&(this.ult=Math.min(1,(this.ult||0)+e/xs.charge))}for(let t of this.b)!t.def||t.hp<=0||this.toss(t,e);this.balls=this.balls.filter(t=>{if(t.t>this.t)return!0;for(let i of this.units)i.side===0&&!i.d.air&&Math.hypot(i.x-t.x,i.y-t.y)<=t.r&&(this.hurtUnit(i,t.dmg),t.stun&&this.stun(i,t.stun),t.wet&&this.soak(i,t.wet));return this.events.push({k:"splash",x:t.x,y:t.y,r:t.r,item:t.item}),!1}),this.units=this.units.filter(t=>t.hp>0),(this.percent===100||this.t>=Ue.BATTLE_SECONDS||!this.left&&!this.units.some(t=>t.side===0))&&(this.over=!0)}}};var iu={};Nx(iu,{GLASS:()=>Ip,KIND:()=>x1,SCALE:()=>zp,SOLID:()=>ta,actor:()=>Jl,beam:()=>vw,bolt:()=>ia,boom:()=>na,bounce:()=>po,buildingAt:()=>jl,buildings:()=>Mn,burst:()=>Pn,cam:()=>qe,camera:()=>Vi,clampCam:()=>vo,classroom:()=>Hp,clearBuildings:()=>Zl,clearZones:()=>Vp,drawBall:()=>Op,drawPerson:()=>Si,dropBus:()=>Xp,flash:()=>Dp,groundAt:()=>$i,knock:()=>kp,linkWalls:()=>eu,paintRoads:()=>Kf,placeCamera:()=>nu,project:()=>Ln,puff:()=>Wt,reduced:()=>ql,refreshShadows:()=>dr,render:()=>Yp,renderer:()=>fn,resize:()=>qp,roadTiles:()=>Hi,scene:()=>it,setBuilding:()=>uo,showAim:()=>Kl,showArrows:()=>yo,showGhost:()=>xo,showPad:()=>go,showRange:()=>pr,soft:()=>hn,stats:()=>hr,throwItem:()=>_o,thumb:()=>Tw,topple:()=>Up,warm:()=>Bp,zone:()=>Kt});var I0=0,yd=1,P0=2;var Or=1,L0=2,Za=3,nr=0,mn=1,$n=2,zr=0,Ja=1,Ka=2,_d=3,vd=4,kh=5;var Br=100,N0=101,D0=102,U0=103,F0=104,O0=200,Hh=201,z0=202,B0=203,bd=204,wl=205,k0=206,H0=207,G0=208,V0=209,W0=210,$0=211,X0=212,q0=213,Y0=214,eh=0,th=1,nh=2,La=3,ih=4,sh=5,rh=6,ah=7,Md=0,Z0=1,J0=2,rs=0,wd=1,Sd=2,Td=3,Ed=4,Ad=5,Rd=6,ja=7;var Cd=300,Is=301,ir=302,Sl=303,Tl=304,Na=1e3,Qi=1001,oh=1002,Xt=1003,Gh=1004;var Id=1005;var Fn=1006,K0=1007;var kr=1008;var Xn=1009,Pd=1010,Ld=1011,Qa=1012,Vh=1013,Fi=1014,kn=1015,Oi=1016,Wh=1017,$h=1018,Hr=1020,Nd=35902,Dd=35899,Ud=1021,Fd=1022,zi=1023,ts=1026,as=1027,Xh=1028,qh=1029,sr=1030,Yh=1031;var Zh=1033,El=33776,Al=33777,Rl=33778,Cl=33779,Jh=35840,Kh=35841,jh=35842,Qh=35843,ef=36196,tf=37492,nf=37496,sf=37488,rf=37489,Il=37490,af=37491,of=37808,lf=37809,cf=37810,hf=37811,ff=37812,uf=37813,df=37814,pf=37815,mf=37816,gf=37817,xf=37818,yf=37819,_f=37820,vf=37821,bf=36492,Mf=36494,wf=36495,Sf=36283,Tf=36284,Pl=36285,Ef=36286;var Zo=2300,lh=2301,jc=2302,od=2303,ld=2400,cd=2401,hd=2402;var j0=3200;var Af=0,Q0=1,Ps="",_n="srgb",Jo="srgb-linear",Ko="linear",wt="srgb";var Qc=7680;var eg=519,tg=512,ng=513,ig=514,Od=515,sg=516,rg=517,zd=518,Bd=519,ag=35044,Ll=35048;var kd="300 es",yi=2e3,Da=2001;function Gx(n){for(let e=n.length-1;e>=0;--e)if(n[e]>=65535)return!0;return!1}var Vx={Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array};typeof Float16Array<"u"&&(Vx.Float16Array=Float16Array);function Wx(n){return ArrayBuffer.isView(n)&&!(n instanceof DataView)}function jo(n){return document.createElementNS("http://www.w3.org/1999/xhtml",n)}function og(){let n=jo("canvas");return n.style.display="block",n}var Vm={},Ua=null;function Hd(...n){let e="THREE."+n.shift();Ua?Ua("log",e,...n):console.log(e,...n)}function lg(n){let e=n[0];if(typeof e=="string"&&e.startsWith("TSL:")){let t=n[1];t&&t.isStackTrace?n[0]+=" "+t.getLocation():n[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return n}function Be(...n){n=lg(n);let e="THREE."+n.shift();if(Ua)Ua("warn",e,...n);else{let t=n[0];t&&t.isStackTrace?console.warn(t.getError(e)):console.warn(e,...n)}}function He(...n){n=lg(n);let e="THREE."+n.shift();if(Ua)Ua("error",e,...n);else{let t=n[0];t&&t.isStackTrace?console.error(t.getError(e)):console.error(e,...n)}}function es(...n){let e=n.join(" ");e in Vm||(Vm[e]=!0,Be(...n))}function cg(n,e,t){return new Promise(function(i,s){function r(){switch(n.clientWaitSync(e,n.SYNC_FLUSH_COMMANDS_BIT,0)){case n.WAIT_FAILED:s();break;case n.TIMEOUT_EXPIRED:setTimeout(r,t);break;default:i()}}setTimeout(r,t)})}var hg={[eh]:eh,[nh]:rh,[ih]:ih,[La]:sh,[th]:th,[rh]:nh,[ah]:ah,[sh]:La},ns=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let i=this._listeners;i[e]===void 0&&(i[e]=[]),i[e].indexOf(t)===-1&&i[e].push(t)}hasEventListener(e,t){let i=this._listeners;return i===void 0?!1:i[e]!==void 0&&i[e].indexOf(t)!==-1}removeEventListener(e,t){let i=this._listeners;if(i===void 0)return;let s=i[e];if(s!==void 0){let r=s.indexOf(t);r!==-1&&s.splice(r,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let i=t[e.type];if(i!==void 0){e.target=this;let s=i.slice(0);for(let r=0,a=s.length;r<a;r++)s[r].call(this,e);e.target=null}}},En=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];var Nu=Math.PI/180,ch=180/Math.PI;function eo(){let n=Math.random()*4294967295|0,e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,i=Math.random()*4294967295|0;return(En[n&255]+En[n>>8&255]+En[n>>16&255]+En[n>>24&255]+"-"+En[e&255]+En[e>>8&255]+"-"+En[e>>16&15|64]+En[e>>24&255]+"-"+En[t&63|128]+En[t>>8&255]+"-"+En[t>>16&255]+En[t>>24&255]+En[i&255]+En[i>>8&255]+En[i>>16&255]+En[i>>24&255]).toLowerCase()}function lt(n,e,t){return Math.max(e,Math.min(t,n))}function $x(n,e){return(n%e+e)%e}function Du(n,e,t){return(1-t)*n+t*e}function Rf(n){return Math.pow(2,Math.floor(Math.log2(n)))}function Gd(n){switch(n.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function Xx(n,e){if(e.constructor===Float32Array||typeof Float16Array<"u"&&e.constructor===Float16Array)return n;let t=Gd(e);if(t===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(n/t,-1)}function qx(n,e){if(e.constructor===Float32Array||typeof Float16Array<"u"&&e.constructor===Float16Array)return n;let t=Gd(e);if(t===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(n*t)}var xe=class{static{this.prototype.isVector2=!0}constructor(e=0,t=0){this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("THREE.Vector2: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,i=this.y,s=e.elements;return this.x=s[0]*t+s[3]*i+s[6],this.y=s[1]*t+s[4]*i+s[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=lt(this.x,e.x,t.x),this.y=lt(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=lt(this.x,e,t),this.y=lt(this.y,e,t),this}clampLength(e,t){let i=this.length();return this.divideScalar(i||1).multiplyScalar(lt(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let i=this.dot(e)/t;return Math.acos(lt(i,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,i=this.y-e.y;return t*t+i*i}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let i=Math.cos(t),s=Math.sin(t),r=this.x-e.x,a=this.y-e.y;return this.x=r*i-a*s+e.x,this.y=r*s+a*i+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},Vn=class{constructor(e=0,t=0,i=0,s=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=i,this._w=s}static slerpFlat(e,t,i,s,r,a,o){let l=i[s+0],c=i[s+1],h=i[s+2],f=i[s+3],u=r[a+0],d=r[a+1],p=r[a+2],y=r[a+3];if(f!==y||l!==u||c!==d||h!==p){let g=l*u+c*d+h*p+f*y;g<0&&(u=-u,d=-d,p=-p,y=-y,g=-g);let x=1-o;if(g<.9995){let b=Math.acos(g),S=Math.sin(b);x=Math.sin(x*b)/S,o=Math.sin(o*b)/S,l=l*x+u*o,c=c*x+d*o,h=h*x+p*o,f=f*x+y*o}else{l=l*x+u*o,c=c*x+d*o,h=h*x+p*o,f=f*x+y*o;let b=1/Math.sqrt(l*l+c*c+h*h+f*f);l*=b,c*=b,h*=b,f*=b}}e[t]=l,e[t+1]=c,e[t+2]=h,e[t+3]=f}static multiplyQuaternionsFlat(e,t,i,s,r,a){let o=i[s],l=i[s+1],c=i[s+2],h=i[s+3],f=r[a],u=r[a+1],d=r[a+2],p=r[a+3];return e[t]=o*p+h*f+l*d-c*u,e[t+1]=l*p+h*u+c*f-o*d,e[t+2]=c*p+h*d+o*u-l*f,e[t+3]=h*p-o*f-l*u-c*d,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,i,s){return this._x=e,this._y=t,this._z=i,this._w=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let i=e._x,s=e._y,r=e._z,a=e._order,o=Math.cos,l=Math.sin,c=o(i/2),h=o(s/2),f=o(r/2),u=l(i/2),d=l(s/2),p=l(r/2);switch(a){case"XYZ":this._x=u*h*f+c*d*p,this._y=c*d*f-u*h*p,this._z=c*h*p+u*d*f,this._w=c*h*f-u*d*p;break;case"YXZ":this._x=u*h*f+c*d*p,this._y=c*d*f-u*h*p,this._z=c*h*p-u*d*f,this._w=c*h*f+u*d*p;break;case"ZXY":this._x=u*h*f-c*d*p,this._y=c*d*f+u*h*p,this._z=c*h*p+u*d*f,this._w=c*h*f-u*d*p;break;case"ZYX":this._x=u*h*f-c*d*p,this._y=c*d*f+u*h*p,this._z=c*h*p-u*d*f,this._w=c*h*f+u*d*p;break;case"YZX":this._x=u*h*f+c*d*p,this._y=c*d*f+u*h*p,this._z=c*h*p-u*d*f,this._w=c*h*f-u*d*p;break;case"XZY":this._x=u*h*f-c*d*p,this._y=c*d*f-u*h*p,this._z=c*h*p+u*d*f,this._w=c*h*f+u*d*p;break;default:Be("Quaternion: .setFromEuler() encountered an unknown order: "+a)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let i=t/2,s=Math.sin(i);return this._x=e.x*s,this._y=e.y*s,this._z=e.z*s,this._w=Math.cos(i),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,i=t[0],s=t[4],r=t[8],a=t[1],o=t[5],l=t[9],c=t[2],h=t[6],f=t[10],u=i+o+f;if(u>0){let d=.5/Math.sqrt(u+1);this._w=.25/d,this._x=(h-l)*d,this._y=(r-c)*d,this._z=(a-s)*d}else if(i>o&&i>f){let d=2*Math.sqrt(1+i-o-f);this._w=(h-l)/d,this._x=.25*d,this._y=(s+a)/d,this._z=(r+c)/d}else if(o>f){let d=2*Math.sqrt(1+o-i-f);this._w=(r-c)/d,this._x=(s+a)/d,this._y=.25*d,this._z=(l+h)/d}else{let d=2*Math.sqrt(1+f-i-o);this._w=(a-s)/d,this._x=(r+c)/d,this._y=(l+h)/d,this._z=.25*d}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let i=e.dot(t)+1;return i<1e-8?(i=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=i):(this._x=0,this._y=-e.z,this._z=e.y,this._w=i)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=i),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(lt(this.dot(e),-1,1)))}rotateTowards(e,t){let i=this.angleTo(e);if(i===0)return this;let s=Math.min(1,t/i);return this.slerp(e,s),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let i=e._x,s=e._y,r=e._z,a=e._w,o=t._x,l=t._y,c=t._z,h=t._w;return this._x=i*h+a*o+s*c-r*l,this._y=s*h+a*l+r*o-i*c,this._z=r*h+a*c+i*l-s*o,this._w=a*h-i*o-s*l-r*c,this._onChangeCallback(),this}slerp(e,t){let i=e._x,s=e._y,r=e._z,a=e._w,o=this.dot(e);o<0&&(i=-i,s=-s,r=-r,a=-a,o=-o);let l=1-t;if(o<.9995){let c=Math.acos(o),h=Math.sin(c);l=Math.sin(l*c)/h,t=Math.sin(t*c)/h,this._x=this._x*l+i*t,this._y=this._y*l+s*t,this._z=this._z*l+r*t,this._w=this._w*l+a*t,this._onChangeCallback()}else this._x=this._x*l+i*t,this._y=this._y*l+s*t,this._z=this._z*l+r*t,this._w=this._w*l+a*t,this.normalize();return this}slerpQuaternions(e,t,i){return this.copy(e).slerp(t,i)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),i=Math.random(),s=Math.sqrt(1-i),r=Math.sqrt(i);return this.set(s*Math.sin(e),s*Math.cos(e),r*Math.sin(t),r*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},z=class{static{this.prototype.isVector3=!0}constructor(e=0,t=0,i=0){this.x=e,this.y=t,this.z=i}set(e,t,i){return i===void 0&&(i=this.z),this.x=e,this.y=t,this.z=i,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("THREE.Vector3: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(Wm.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(Wm.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,i=this.y,s=this.z,r=e.elements;return this.x=r[0]*t+r[3]*i+r[6]*s,this.y=r[1]*t+r[4]*i+r[7]*s,this.z=r[2]*t+r[5]*i+r[8]*s,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,i=this.y,s=this.z,r=e.elements,a=1/(r[3]*t+r[7]*i+r[11]*s+r[15]);return this.x=(r[0]*t+r[4]*i+r[8]*s+r[12])*a,this.y=(r[1]*t+r[5]*i+r[9]*s+r[13])*a,this.z=(r[2]*t+r[6]*i+r[10]*s+r[14])*a,this}applyQuaternion(e){let t=this.x,i=this.y,s=this.z,r=e.x,a=e.y,o=e.z,l=e.w,c=2*(a*s-o*i),h=2*(o*t-r*s),f=2*(r*i-a*t);return this.x=t+l*c+a*f-o*h,this.y=i+l*h+o*c-r*f,this.z=s+l*f+r*h-a*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,i=this.y,s=this.z,r=e.elements;return this.x=r[0]*t+r[4]*i+r[8]*s,this.y=r[1]*t+r[5]*i+r[9]*s,this.z=r[2]*t+r[6]*i+r[10]*s,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=lt(this.x,e.x,t.x),this.y=lt(this.y,e.y,t.y),this.z=lt(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=lt(this.x,e,t),this.y=lt(this.y,e,t),this.z=lt(this.z,e,t),this}clampLength(e,t){let i=this.length();return this.divideScalar(i||1).multiplyScalar(lt(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this.z=e.z+(t.z-e.z)*i,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let i=e.x,s=e.y,r=e.z,a=t.x,o=t.y,l=t.z;return this.x=s*l-r*o,this.y=r*a-i*l,this.z=i*o-s*a,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let i=e.dot(this)/t;return this.copy(e).multiplyScalar(i)}projectOnPlane(e){return Uu.copy(this).projectOnVector(e),this.sub(Uu)}reflect(e){return this.sub(Uu.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let i=this.dot(e)/t;return Math.acos(lt(i,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,i=this.y-e.y,s=this.z-e.z;return t*t+i*i+s*s}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,i){let s=Math.sin(t)*e;return this.x=s*Math.sin(i),this.y=Math.cos(t)*e,this.z=s*Math.cos(i),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,i){return this.x=e*Math.sin(t),this.y=i,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),i=this.setFromMatrixColumn(e,1).length(),s=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=i,this.z=s,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,i=Math.sqrt(1-t*t);return this.x=i*Math.cos(e),this.y=t,this.z=i*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},Uu=new z,Wm=new Vn,Ze=class{static{this.prototype.isMatrix3=!0}constructor(e,t,i,s,r,a,o,l,c){this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,i,s,r,a,o,l,c)}set(e,t,i,s,r,a,o,l,c){let h=this.elements;return h[0]=e,h[1]=s,h[2]=o,h[3]=t,h[4]=r,h[5]=l,h[6]=i,h[7]=a,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,i=e.elements;return t[0]=i[0],t[1]=i[1],t[2]=i[2],t[3]=i[3],t[4]=i[4],t[5]=i[5],t[6]=i[6],t[7]=i[7],t[8]=i[8],this}extractBasis(e,t,i){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),i.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let i=e.elements,s=t.elements,r=this.elements,a=i[0],o=i[3],l=i[6],c=i[1],h=i[4],f=i[7],u=i[2],d=i[5],p=i[8],y=s[0],g=s[3],x=s[6],b=s[1],S=s[4],_=s[7],w=s[2],v=s[5],m=s[8];return r[0]=a*y+o*b+l*w,r[3]=a*g+o*S+l*v,r[6]=a*x+o*_+l*m,r[1]=c*y+h*b+f*w,r[4]=c*g+h*S+f*v,r[7]=c*x+h*_+f*m,r[2]=u*y+d*b+p*w,r[5]=u*g+d*S+p*v,r[8]=u*x+d*_+p*m,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],i=e[1],s=e[2],r=e[3],a=e[4],o=e[5],l=e[6],c=e[7],h=e[8];return t*a*h-t*o*c-i*r*h+i*o*l+s*r*c-s*a*l}invert(){let e=this.elements,t=e[0],i=e[1],s=e[2],r=e[3],a=e[4],o=e[5],l=e[6],c=e[7],h=e[8],f=h*a-o*c,u=o*l-h*r,d=c*r-a*l,p=t*f+i*u+s*d;if(p===0)return this.set(0,0,0,0,0,0,0,0,0);let y=1/p;return e[0]=f*y,e[1]=(s*c-h*i)*y,e[2]=(o*i-s*a)*y,e[3]=u*y,e[4]=(h*t-s*l)*y,e[5]=(s*r-o*t)*y,e[6]=d*y,e[7]=(i*l-c*t)*y,e[8]=(a*t-i*r)*y,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,i,s,r,a,o){let l=Math.cos(r),c=Math.sin(r);return this.set(i*l,i*c,-i*(l*a+c*o)+a+e,-s*c,s*l,-s*(-c*a+l*o)+o+t,0,0,1),this}scale(e,t){return es("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(Fu.makeScale(e,t)),this}rotate(e){return es("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(Fu.makeRotation(-e)),this}translate(e,t){return es("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(Fu.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),i=Math.sin(e);return this.set(t,-i,0,i,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,i=e.elements;for(let s=0;s<9;s++)if(t[s]!==i[s])return!1;return!0}fromArray(e,t=0){for(let i=0;i<9;i++)this.elements[i]=e[i+t];return this}toArray(e=[],t=0){let i=this.elements;return e[t]=i[0],e[t+1]=i[1],e[t+2]=i[2],e[t+3]=i[3],e[t+4]=i[4],e[t+5]=i[5],e[t+6]=i[6],e[t+7]=i[7],e[t+8]=i[8],e}clone(){return new this.constructor().fromArray(this.elements)}},Fu=new Ze,$m=new Ze().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Xm=new Ze().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function Yx(){let n={enabled:!0,workingColorSpace:Jo,spaces:{},convert:function(s,r,a){return this.enabled===!1||r===a||!r||!a||(this.spaces[r].transfer===wt&&(s.r=Ss(s.r),s.g=Ss(s.g),s.b=Ss(s.b)),this.spaces[r].primaries!==this.spaces[a].primaries&&(s.applyMatrix3(this.spaces[r].toXYZ),s.applyMatrix3(this.spaces[a].fromXYZ)),this.spaces[a].transfer===wt&&(s.r=Ia(s.r),s.g=Ia(s.g),s.b=Ia(s.b))),s},workingToColorSpace:function(s,r){return this.convert(s,this.workingColorSpace,r)},colorSpaceToWorking:function(s,r){return this.convert(s,r,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){return s===Ps?Ko:this.spaces[s].transfer},getToneMappingMode:function(s){return this.spaces[s].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(s,r=this.workingColorSpace){return s.fromArray(this.spaces[r].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,r,a){return s.copy(this.spaces[a].fromXYZ).multiply(this.spaces[r].toXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace}},e=[.64,.33,.3,.6,.15,.06],t=[.2126,.7152,.0722],i=[.3127,.329];return n.define({[Jo]:{primaries:e,whitePoint:i,transfer:Ko,toXYZ:$m,fromXYZ:Xm,luminanceCoefficients:t,workingColorSpaceConfig:{unpackColorSpace:_n},outputColorSpaceConfig:{drawingBufferColorSpace:_n}},[_n]:{primaries:e,whitePoint:i,transfer:wt,toXYZ:$m,fromXYZ:Xm,luminanceCoefficients:t,outputColorSpaceConfig:{drawingBufferColorSpace:_n}}}),n}var pt=Yx();function Ss(n){return n<.04045?n*.0773993808:Math.pow(n*.9478672986+.0521327014,2.4)}function Ia(n){return n<.0031308?n*12.92:1.055*Math.pow(n,.41666)-.055}var ga,hh=class{static getDataURL(e,t="image/png"){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let i;if(e instanceof HTMLCanvasElement)i=e;else{ga===void 0&&(ga=jo("canvas")),ga.width=e.width,ga.height=e.height;let s=ga.getContext("2d");e instanceof ImageData?s.putImageData(e,0,0):s.drawImage(e,0,0,e.width,e.height),i=ga}return i.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){let t=jo("canvas");t.width=e.width,t.height=e.height;let i=t.getContext("2d");i.drawImage(e,0,0,e.width,e.height);let s=i.getImageData(0,0,e.width,e.height),r=s.data;for(let a=0;a<r.length;a++)r[a]=Ss(r[a]/255)*255;return i.putImageData(s,0,0),t}else if(e.data){let t=e.data.slice(0);for(let i=0;i<t.length;i++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[i]=Math.floor(Ss(t[i]/255)*255):t[i]=Ss(t[i]);return{data:t,width:e.width,height:e.height}}else return Be("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}},Zx=0,Fa=class{constructor(e=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:Zx++}),this.uuid=eo(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;return typeof HTMLVideoElement<"u"&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):typeof VideoFrame<"u"&&t instanceof VideoFrame?e.set(t.displayWidth,t.displayHeight,0):t!==null?e.set(t.width||0,t.height||0,t.depth||0):e.set(0,0,0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let i={uuid:this.uuid,url:""},s=this.data;if(s!==null){let r;if(Array.isArray(s)){r=[];for(let a=0,o=s.length;a<o;a++)s[a].isDataTexture?r.push(Ou(s[a].image)):r.push(Ou(s[a]))}else r=Ou(s);i.url=r}return t||(e.images[this.uuid]=i),i}};function Ou(n){return typeof HTMLImageElement<"u"&&n instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&n instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&n instanceof ImageBitmap?hh.getDataURL(n):n.data?{data:Array.from(n.data),width:n.width,height:n.height,type:n.data.constructor.name}:(Be("Texture: Unable to serialize Texture."),{})}var Jx=0,zu=new z,On=class n extends ns{constructor(e=n.DEFAULT_IMAGE,t=n.DEFAULT_MAPPING,i=Qi,s=Qi,r=Fn,a=kr,o=zi,l=Xn,c=n.DEFAULT_ANISOTROPY,h=Ps){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:Jx++}),this.uuid=eo(),this.name="",this.source=new Fa(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=i,this.wrapT=s,this.magFilter=r,this.minFilter=a,this.anisotropy=c,this.format=o,this.internalFormat=null,this.type=l,this.offset=new xe(0,0),this.repeat=new xe(1,1),this.center=new xe(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Ze,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(e&&e.depth&&e.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(zu).x}get height(){return this.source.getSize(zu).y}get depth(){return this.source.getSize(zu).z}get image(){return this.source.data}set image(e){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.normalized=e.normalized,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.mipmapsAutoUpdate=e.mipmapsAutoUpdate,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isPMREMTexture=e.isPMREMTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let i=e[t];if(i===void 0){Be(`Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let s=this[t];if(s===void 0){Be(`Texture.setValues(): property '${t}' does not exist.`);continue}s&&i&&s.isVector2&&i.isVector2||s&&i&&s.isVector3&&i.isVector3||s&&i&&s.isMatrix3&&i.isMatrix3?s.copy(i):this[t]=i}}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let i={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(i.userData=this.userData),t||(e.textures[this.uuid]=i),i}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==Cd)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case Na:e.x=e.x-Math.floor(e.x);break;case Qi:e.x=e.x<0?0:1;break;case oh:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case Na:e.y=e.y-Math.floor(e.y);break;case Qi:e.y=e.y<0?0:1;break;case oh:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};On.DEFAULT_IMAGE=null;On.DEFAULT_MAPPING=Cd;On.DEFAULT_ANISOTROPY=1;var Pt=class{static{this.prototype.isVector4=!0}constructor(e=0,t=0,i=0,s=1){this.x=e,this.y=t,this.z=i,this.w=s}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,i,s){return this.x=e,this.y=t,this.z=i,this.w=s,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("THREE.Vector4: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,i=this.y,s=this.z,r=this.w,a=e.elements;return this.x=a[0]*t+a[4]*i+a[8]*s+a[12]*r,this.y=a[1]*t+a[5]*i+a[9]*s+a[13]*r,this.z=a[2]*t+a[6]*i+a[10]*s+a[14]*r,this.w=a[3]*t+a[7]*i+a[11]*s+a[15]*r,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){let t=lt(e.w,-1,1);this.w=2*Math.acos(t);let i=Math.sqrt(1-t*t);return i<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/i,this.y=e.y/i,this.z=e.z/i),this}setAxisAngleFromRotationMatrix(e){let t,i,s,r,l=e.elements,c=l[0],h=l[4],f=l[8],u=l[1],d=l[5],p=l[9],y=l[2],g=l[6],x=l[10];if(Math.abs(h-u)<.01&&Math.abs(f-y)<.01&&Math.abs(p-g)<.01){if(Math.abs(h+u)<.1&&Math.abs(f+y)<.1&&Math.abs(p+g)<.1&&Math.abs(c+d+x-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;let S=(c+1)/2,_=(d+1)/2,w=(x+1)/2,v=(h+u)/4,m=(f+y)/4,M=(p+g)/4;return S>_&&S>w?S<.01?(i=0,s=.707106781,r=.707106781):(i=Math.sqrt(S),s=v/i,r=m/i):_>w?_<.01?(i=.707106781,s=0,r=.707106781):(s=Math.sqrt(_),i=v/s,r=M/s):w<.01?(i=.707106781,s=.707106781,r=0):(r=Math.sqrt(w),i=m/r,s=M/r),this.set(i,s,r,t),this}let b=Math.sqrt((g-p)*(g-p)+(f-y)*(f-y)+(u-h)*(u-h));return Math.abs(b)<.001&&(b=1),this.x=(g-p)/b,this.y=(f-y)/b,this.z=(u-h)/b,this.w=Math.acos((c+d+x-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=lt(this.x,e.x,t.x),this.y=lt(this.y,e.y,t.y),this.z=lt(this.z,e.z,t.z),this.w=lt(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=lt(this.x,e,t),this.y=lt(this.y,e,t),this.z=lt(this.z,e,t),this.w=lt(this.w,e,t),this}clampLength(e,t){let i=this.length();return this.divideScalar(i||1).multiplyScalar(lt(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this.z=e.z+(t.z-e.z)*i,this.w=e.w+(t.w-e.w)*i,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},fh=class extends ns{constructor(e=1,t=1,i={}){super(),i=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:Fn,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},i),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=i.depth,this.scissor=new Pt(0,0,e,t),this.scissorTest=!1,this.viewport=new Pt(0,0,e,t),this.textures=[];let s=i.count;for(let r=0;r<s;r++)this.textures[r]=new On({width:e,height:t,depth:i.depth}),this.textures[r].isRenderTargetTexture=!0,this.textures[r].renderTarget=this;this._setTextureOptions(i),this.depthBuffer=i.depthBuffer,this.stencilBuffer=i.stencilBuffer,this.resolveColorBuffer=i.resolveColorBuffer,this.resolveDepthBuffer=i.resolveDepthBuffer,this.resolveStencilBuffer=i.resolveStencilBuffer,this.storeMultisampledColorBuffer=i.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=i.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=i.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=i.depthTexture,this.samples=i.samples,this.multiview=i.multiview,this.useArrayDepthTexture=i.useArrayDepthTexture}_setTextureOptions(e={}){let t={minFilter:Fn,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.mipmapsAutoUpdate!==void 0&&(t.mipmapsAutoUpdate=e.mipmapsAutoUpdate),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let i=0;i<this.textures.length;i++)this.textures[i].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),e!==null&&e.renderTarget===null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,i=1){if(this.width!==e||this.height!==t||this.depth!==i){this.width=e,this.height=t,this.depth=i;for(let r=0,a=this.textures.length;r<a;r++){let o=this.textures[r],l=o.images?o.images[0]:o.image;l.width=e,l.height=t,l.depth=i,o.isData3DTexture!==!0&&(o.isArrayTexture=l.depth>1)}let s=this._depthTexture;this.textures.length===0&&s!==null&&s.renderTarget===this&&(s.image.width=e,s.image.height=t,s.image.depth=i),this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,i=e.textures.length;t<i;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;let s=Object.assign({},e.textures[t].image);this.textures[t].source=new Fa(s)}if(this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveColorBuffer=e.resolveColorBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,this.storeMultisampledColorBuffer=e.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=e.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=e.storeMultisampledStencilBuffer,e.depthTexture!==null)if(e.depthTexture.renderTarget===e){let t=e.depthTexture.clone();t.renderTarget=null,this.depthTexture=t}else this.depthTexture=e.depthTexture;else this.depthTexture=null;return this.samples=e.samples,this.multiview=e.multiview,this.useArrayDepthTexture=e.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}},ti=class extends fh{constructor(e=1,t=1,i={}){super(e,t,i),this.isWebGLRenderTarget=!0}},Qo=class extends On{constructor(e=null,t=1,i=1,s=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:i,depth:s},this.magFilter=Xt,this.minFilter=Xt,this.wrapR=Qi,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}};var uh=class extends On{constructor(e=null,t=1,i=1,s=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:i,depth:s},this.magFilter=Xt,this.minFilter=Xt,this.wrapR=Qi,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}};var mt=class n{static{this.prototype.isMatrix4=!0}constructor(e,t,i,s,r,a,o,l,c,h,f,u,d,p,y,g){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,i,s,r,a,o,l,c,h,f,u,d,p,y,g)}set(e,t,i,s,r,a,o,l,c,h,f,u,d,p,y,g){let x=this.elements;return x[0]=e,x[4]=t,x[8]=i,x[12]=s,x[1]=r,x[5]=a,x[9]=o,x[13]=l,x[2]=c,x[6]=h,x[10]=f,x[14]=u,x[3]=d,x[7]=p,x[11]=y,x[15]=g,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new n().fromArray(this.elements)}copy(e){let t=this.elements,i=e.elements;return t[0]=i[0],t[1]=i[1],t[2]=i[2],t[3]=i[3],t[4]=i[4],t[5]=i[5],t[6]=i[6],t[7]=i[7],t[8]=i[8],t[9]=i[9],t[10]=i[10],t[11]=i[11],t[12]=i[12],t[13]=i[13],t[14]=i[14],t[15]=i[15],this}copyPosition(e){let t=this.elements,i=e.elements;return t[12]=i[12],t[13]=i[13],t[14]=i[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,i){return this.determinantAffine()===0?(e.set(1,0,0),t.set(0,1,0),i.set(0,0,1),this):(e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),i.setFromMatrixColumn(this,2),this)}makeBasis(e,t,i){return this.set(e.x,t.x,i.x,0,e.y,t.y,i.y,0,e.z,t.z,i.z,0,0,0,0,1),this}extractRotation(e){if(e.determinantAffine()===0)return this.identity();let t=this.elements,i=e.elements,s=1/xa.setFromMatrixColumn(e,0).length(),r=1/xa.setFromMatrixColumn(e,1).length(),a=1/xa.setFromMatrixColumn(e,2).length();return t[0]=i[0]*s,t[1]=i[1]*s,t[2]=i[2]*s,t[3]=0,t[4]=i[4]*r,t[5]=i[5]*r,t[6]=i[6]*r,t[7]=0,t[8]=i[8]*a,t[9]=i[9]*a,t[10]=i[10]*a,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,i=e.x,s=e.y,r=e.z,a=Math.cos(i),o=Math.sin(i),l=Math.cos(s),c=Math.sin(s),h=Math.cos(r),f=Math.sin(r);if(e.order==="XYZ"){let u=a*h,d=a*f,p=o*h,y=o*f;t[0]=l*h,t[4]=-l*f,t[8]=c,t[1]=d+p*c,t[5]=u-y*c,t[9]=-o*l,t[2]=y-u*c,t[6]=p+d*c,t[10]=a*l}else if(e.order==="YXZ"){let u=l*h,d=l*f,p=c*h,y=c*f;t[0]=u+y*o,t[4]=p*o-d,t[8]=a*c,t[1]=a*f,t[5]=a*h,t[9]=-o,t[2]=d*o-p,t[6]=y+u*o,t[10]=a*l}else if(e.order==="ZXY"){let u=l*h,d=l*f,p=c*h,y=c*f;t[0]=u-y*o,t[4]=-a*f,t[8]=p+d*o,t[1]=d+p*o,t[5]=a*h,t[9]=y-u*o,t[2]=-a*c,t[6]=o,t[10]=a*l}else if(e.order==="ZYX"){let u=a*h,d=a*f,p=o*h,y=o*f;t[0]=l*h,t[4]=p*c-d,t[8]=u*c+y,t[1]=l*f,t[5]=y*c+u,t[9]=d*c-p,t[2]=-c,t[6]=o*l,t[10]=a*l}else if(e.order==="YZX"){let u=a*l,d=a*c,p=o*l,y=o*c;t[0]=l*h,t[4]=y-u*f,t[8]=p*f+d,t[1]=f,t[5]=a*h,t[9]=-o*h,t[2]=-c*h,t[6]=d*f+p,t[10]=u-y*f}else if(e.order==="XZY"){let u=a*l,d=a*c,p=o*l,y=o*c;t[0]=l*h,t[4]=-f,t[8]=c*h,t[1]=u*f+y,t[5]=a*h,t[9]=d*f-p,t[2]=p*f-d,t[6]=o*h,t[10]=y*f+u}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(Kx,e,jx)}lookAt(e,t,i){let s=this.elements;return jn.subVectors(e,t),jn.lengthSq()===0&&(jn.z=1),jn.normalize(),qs.crossVectors(i,jn),qs.lengthSq()===0&&(Math.abs(i.z)===1?jn.x+=1e-4:jn.z+=1e-4,jn.normalize(),qs.crossVectors(i,jn)),qs.normalize(),Mc.crossVectors(jn,qs),s[0]=qs.x,s[4]=Mc.x,s[8]=jn.x,s[1]=qs.y,s[5]=Mc.y,s[9]=jn.y,s[2]=qs.z,s[6]=Mc.z,s[10]=jn.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let i=e.elements,s=t.elements,r=this.elements,a=i[0],o=i[4],l=i[8],c=i[12],h=i[1],f=i[5],u=i[9],d=i[13],p=i[2],y=i[6],g=i[10],x=i[14],b=i[3],S=i[7],_=i[11],w=i[15],v=s[0],m=s[4],M=s[8],I=s[12],R=s[1],N=s[5],F=s[9],L=s[13],k=s[2],W=s[6],$=s[10],D=s[14],H=s[3],X=s[7],K=s[11],oe=s[15];return r[0]=a*v+o*R+l*k+c*H,r[4]=a*m+o*N+l*W+c*X,r[8]=a*M+o*F+l*$+c*K,r[12]=a*I+o*L+l*D+c*oe,r[1]=h*v+f*R+u*k+d*H,r[5]=h*m+f*N+u*W+d*X,r[9]=h*M+f*F+u*$+d*K,r[13]=h*I+f*L+u*D+d*oe,r[2]=p*v+y*R+g*k+x*H,r[6]=p*m+y*N+g*W+x*X,r[10]=p*M+y*F+g*$+x*K,r[14]=p*I+y*L+g*D+x*oe,r[3]=b*v+S*R+_*k+w*H,r[7]=b*m+S*N+_*W+w*X,r[11]=b*M+S*F+_*$+w*K,r[15]=b*I+S*L+_*D+w*oe,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],i=e[4],s=e[8],r=e[12],a=e[1],o=e[5],l=e[9],c=e[13],h=e[2],f=e[6],u=e[10],d=e[14],p=e[3],y=e[7],g=e[11],x=e[15],b=l*d-c*u,S=o*d-c*f,_=o*u-l*f,w=a*d-c*h,v=a*u-l*h,m=a*f-o*h;return t*(y*b-g*S+x*_)-i*(p*b-g*w+x*v)+s*(p*S-y*w+x*m)-r*(p*_-y*v+g*m)}determinantAffine(){let e=this.elements,t=e[0],i=e[4],s=e[8],r=e[1],a=e[5],o=e[9],l=e[2],c=e[6],h=e[10];return t*(a*h-o*c)-i*(r*h-o*l)+s*(r*c-a*l)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,i){let s=this.elements;return e.isVector3?(s[12]=e.x,s[13]=e.y,s[14]=e.z):(s[12]=e,s[13]=t,s[14]=i),this}invert(){let e=this.elements,t=e[0],i=e[1],s=e[2],r=e[3],a=e[4],o=e[5],l=e[6],c=e[7],h=e[8],f=e[9],u=e[10],d=e[11],p=e[12],y=e[13],g=e[14],x=e[15],b=t*o-i*a,S=t*l-s*a,_=t*c-r*a,w=i*l-s*o,v=i*c-r*o,m=s*c-r*l,M=h*y-f*p,I=h*g-u*p,R=h*x-d*p,N=f*g-u*y,F=f*x-d*y,L=u*x-d*g,k=b*L-S*F+_*N+w*R-v*I+m*M;if(k===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let W=1/k;return e[0]=(o*L-l*F+c*N)*W,e[1]=(s*F-i*L-r*N)*W,e[2]=(y*m-g*v+x*w)*W,e[3]=(u*v-f*m-d*w)*W,e[4]=(l*R-a*L-c*I)*W,e[5]=(t*L-s*R+r*I)*W,e[6]=(g*_-p*m-x*S)*W,e[7]=(h*m-u*_+d*S)*W,e[8]=(a*F-o*R+c*M)*W,e[9]=(i*R-t*F-r*M)*W,e[10]=(p*v-y*_+x*b)*W,e[11]=(f*_-h*v-d*b)*W,e[12]=(o*I-a*N-l*M)*W,e[13]=(t*N-i*I+s*M)*W,e[14]=(y*S-p*w-g*b)*W,e[15]=(h*w-f*S+u*b)*W,this}scale(e){let t=this.elements,i=e.x,s=e.y,r=e.z;return t[0]*=i,t[4]*=s,t[8]*=r,t[1]*=i,t[5]*=s,t[9]*=r,t[2]*=i,t[6]*=s,t[10]*=r,t[3]*=i,t[7]*=s,t[11]*=r,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],i=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],s=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,i,s))}makeTranslation(e,t,i){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,i,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),i=Math.sin(e);return this.set(1,0,0,0,0,t,-i,0,0,i,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),i=Math.sin(e);return this.set(t,0,i,0,0,1,0,0,-i,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),i=Math.sin(e);return this.set(t,-i,0,0,i,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let i=Math.cos(t),s=Math.sin(t),r=1-i,a=e.x,o=e.y,l=e.z,c=r*a,h=r*o;return this.set(c*a+i,c*o-s*l,c*l+s*o,0,c*o+s*l,h*o+i,h*l-s*a,0,c*l-s*o,h*l+s*a,r*l*l+i,0,0,0,0,1),this}makeScale(e,t,i){return this.set(e,0,0,0,0,t,0,0,0,0,i,0,0,0,0,1),this}makeShear(e,t,i,s,r,a){return this.set(1,i,r,0,e,1,a,0,t,s,1,0,0,0,0,1),this}compose(e,t,i){let s=this.elements,r=t._x,a=t._y,o=t._z,l=t._w,c=r+r,h=a+a,f=o+o,u=r*c,d=r*h,p=r*f,y=a*h,g=a*f,x=o*f,b=l*c,S=l*h,_=l*f,w=i.x,v=i.y,m=i.z;return s[0]=(1-(y+x))*w,s[1]=(d+_)*w,s[2]=(p-S)*w,s[3]=0,s[4]=(d-_)*v,s[5]=(1-(u+x))*v,s[6]=(g+b)*v,s[7]=0,s[8]=(p+S)*m,s[9]=(g-b)*m,s[10]=(1-(u+y))*m,s[11]=0,s[12]=e.x,s[13]=e.y,s[14]=e.z,s[15]=1,this}decompose(e,t,i){let s=this.elements;e.x=s[12],e.y=s[13],e.z=s[14];let r=this.determinantAffine();if(r===0)return i.set(1,1,1),t.identity(),this;let a=xa.set(s[0],s[1],s[2]).length(),o=xa.set(s[4],s[5],s[6]).length(),l=xa.set(s[8],s[9],s[10]).length();r<0&&(a=-a),Ii.copy(this);let c=1/a,h=1/o,f=1/l;return Ii.elements[0]*=c,Ii.elements[1]*=c,Ii.elements[2]*=c,Ii.elements[4]*=h,Ii.elements[5]*=h,Ii.elements[6]*=h,Ii.elements[8]*=f,Ii.elements[9]*=f,Ii.elements[10]*=f,t.setFromRotationMatrix(Ii),i.x=a,i.y=o,i.z=l,this}makePerspective(e,t,i,s,r,a,o=yi,l=!1){let c=this.elements,h=2*r/(t-e),f=2*r/(i-s),u=(t+e)/(t-e),d=(i+s)/(i-s),p,y;if(l)p=r/(a-r),y=a*r/(a-r);else if(o===yi)p=-(a+r)/(a-r),y=-2*a*r/(a-r);else if(o===Da)p=-a/(a-r),y=-a*r/(a-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=u,c[12]=0,c[1]=0,c[5]=f,c[9]=d,c[13]=0,c[2]=0,c[6]=0,c[10]=p,c[14]=y,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(e,t,i,s,r,a,o=yi,l=!1){let c=this.elements,h=2/(t-e),f=2/(i-s),u=-(t+e)/(t-e),d=-(i+s)/(i-s),p,y;if(l)p=1/(a-r),y=a/(a-r);else if(o===yi)p=-2/(a-r),y=-(a+r)/(a-r);else if(o===Da)p=-1/(a-r),y=-r/(a-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=0,c[12]=u,c[1]=0,c[5]=f,c[9]=0,c[13]=d,c[2]=0,c[6]=0,c[10]=p,c[14]=y,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(e){let t=this.elements,i=e.elements;for(let s=0;s<16;s++)if(t[s]!==i[s])return!1;return!0}fromArray(e,t=0){for(let i=0;i<16;i++)this.elements[i]=e[i+t];return this}toArray(e=[],t=0){let i=this.elements;return e[t]=i[0],e[t+1]=i[1],e[t+2]=i[2],e[t+3]=i[3],e[t+4]=i[4],e[t+5]=i[5],e[t+6]=i[6],e[t+7]=i[7],e[t+8]=i[8],e[t+9]=i[9],e[t+10]=i[10],e[t+11]=i[11],e[t+12]=i[12],e[t+13]=i[13],e[t+14]=i[14],e[t+15]=i[15],e}},xa=new z,Ii=new mt,Kx=new z(0,0,0),jx=new z(1,1,1),qs=new z,Mc=new z,jn=new z,qm=new mt,Ym=new Vn,Wn=class n{constructor(e=0,t=0,i=0,s=n.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=i,this._order=s}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,i,s=this._order){return this._x=e,this._y=t,this._z=i,this._order=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,i=!0){let s=e.elements,r=s[0],a=s[4],o=s[8],l=s[1],c=s[5],h=s[9],f=s[2],u=s[6],d=s[10];switch(t){case"XYZ":this._y=Math.asin(lt(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-h,d),this._z=Math.atan2(-a,r)):(this._x=Math.atan2(u,c),this._z=0);break;case"YXZ":this._x=Math.asin(-lt(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(o,d),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-f,r),this._z=0);break;case"ZXY":this._x=Math.asin(lt(u,-1,1)),Math.abs(u)<.9999999?(this._y=Math.atan2(-f,d),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-lt(f,-1,1)),Math.abs(f)<.9999999?(this._x=Math.atan2(u,d),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-a,c));break;case"YZX":this._z=Math.asin(lt(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-f,r)):(this._x=0,this._y=Math.atan2(o,d));break;case"XZY":this._z=Math.asin(-lt(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(u,c),this._y=Math.atan2(o,r)):(this._x=Math.atan2(-h,d),this._y=0);break;default:Be("Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,i===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,i){return qm.makeRotationFromQuaternion(e),this.setFromRotationMatrix(qm,t,i)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return Ym.setFromEuler(this),this.setFromQuaternion(Ym,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Wn.DEFAULT_ORDER="XYZ";var Oa=class{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}},Qx=0,Zm=new z,ya=new Vn,_s=new mt,wc=new z,Bo=new z,ey=new z,ty=new Vn,Jm=new z(1,0,0),Km=new z(0,1,0),jm=new z(0,0,1),Qm={type:"added"},ny={type:"removed"},_a={type:"childadded",child:null},Bu={type:"childremoved",child:null},ku=!0,Hu=!0,zn=class n extends ns{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:Qx++}),this.uuid=eo(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=n.DEFAULT_UP.clone();let e=new z,t=new Wn,i=new Vn,s=new z(1,1,1);function r(){i.setFromEuler(t,!1)}function a(){t.setFromQuaternion(i,void 0,!1)}t._onChange(r),i._onChange(a),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:i},scale:{configurable:!0,enumerable:!0,value:s},modelViewMatrix:{value:new mt},normalMatrix:{value:new Ze}}),this.matrix=new mt,this.matrixWorld=new mt,this.matrixAutoUpdate=ku,this.matrixWorldAutoUpdate=Hu,this.matrixWorldNeedsUpdate=!1,this.layers=new Oa,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return ya.setFromAxisAngle(e,t),this.quaternion.multiply(ya),this}rotateOnWorldAxis(e,t){return ya.setFromAxisAngle(e,t),this.quaternion.premultiply(ya),this}rotateX(e){return this.rotateOnAxis(Jm,e)}rotateY(e){return this.rotateOnAxis(Km,e)}rotateZ(e){return this.rotateOnAxis(jm,e)}translateOnAxis(e,t){return Zm.copy(e).applyQuaternion(this.quaternion),this.position.add(Zm.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(Jm,e)}translateY(e){return this.translateOnAxis(Km,e)}translateZ(e){return this.translateOnAxis(jm,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(_s.copy(this.matrixWorld).invert())}lookAt(e,t,i){e.isVector3?wc.copy(e):wc.set(e,t,i);let s=this.parent;this.updateWorldMatrix(!0,!1),Bo.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?_s.lookAt(Bo,wc,this.up):_s.lookAt(wc,Bo,this.up),this.quaternion.setFromRotationMatrix(_s),s&&(_s.extractRotation(s.matrixWorld),ya.setFromRotationMatrix(_s),this.quaternion.premultiply(ya.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(He("Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(Qm),_a.child=e,this.dispatchEvent(_a),_a.child=null):He("Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let i=0;i<arguments.length;i++)this.remove(arguments[i]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(ny),Bu.child=e,this.dispatchEvent(Bu),Bu.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),_s.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),_s.multiply(e.parent.matrixWorld)),e.applyMatrix4(_s),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(Qm),_a.child=e,this.dispatchEvent(_a),_a.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let i=0,s=this.children.length;i<s;i++){let a=this.children[i].getObjectByProperty(e,t);if(a!==void 0)return a}}getObjectsByProperty(e,t,i=[]){this[e]===t&&i.push(this);let s=this.children;for(let r=0,a=s.length;r<a;r++)s[r].getObjectsByProperty(e,t,i);return i}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Bo,e,ey),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Bo,ty,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(e){e(this);let t=this.children;for(let i=0,s=t.length;i<s;i++)t[i].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let i=0,s=t.length;i<s;i++)t[i].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let e=this.pivot;if(e!==null){let t=e.x,i=e.y,s=e.z,r=this.matrix.elements;r[12]+=t-r[0]*t-r[4]*i-r[8]*s,r[13]+=i-r[1]*t-r[5]*i-r[9]*s,r[14]+=s-r[2]*t-r[6]*i-r[10]*s}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let i=0,s=t.length;i<s;i++)t[i].updateMatrixWorld(e)}updateWorldMatrix(e,t,i=!1){let s=this.parent;if(e===!0&&s!==null&&s.updateWorldMatrix(!0,!1)===!0&&(i=!0),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||i)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,i=!0),t===!0){let r=this.children;for(let a=0,o=r.length;a<o;a++)r[a].updateWorldMatrix(!1,!0,i)}return i}toJSON(e){let t=e===void 0||typeof e=="string",i={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},i.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let s={};s.uuid=this.uuid,s.type=this.type,s.name=this.name,s.castShadow=this.castShadow,s.receiveShadow=this.receiveShadow,s.visible=this.visible,s.frustumCulled=this.frustumCulled,s.renderOrder=this.renderOrder,s.static=this.static,s.matrixAutoUpdate=this.matrixAutoUpdate,s.matrixWorldAutoUpdate=this.matrixWorldAutoUpdate,Object.keys(this.userData).length>0&&(s.userData=this.userData),s.layers=this.layers.mask,s.matrix=this.matrix.toArray(),s.up=this.up.toArray(),this.pivot!==null&&(s.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(s.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(s.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isMesh&&(s.count=this.count),this.isInstancedMesh&&(s.type="InstancedMesh",s.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(s.instanceColor=this.instanceColor.toJSON()),this.morphTexture!==null&&(s.morphTexture=this.morphTexture.toJSON(e))),this.isBatchedMesh&&(s.type="BatchedMesh",s.perObjectFrustumCulled=this.perObjectFrustumCulled,s.sortObjects=this.sortObjects,s.drawRanges=this._drawRanges,s.reservedRanges=this._reservedRanges,s.geometryInfo=this._geometryInfo.map(o=>({...o,boundingBox:o.boundingBox?o.boundingBox.toJSON():void 0,boundingSphere:o.boundingSphere?o.boundingSphere.toJSON():void 0})),s.instanceInfo=this._instanceInfo.map(o=>({...o})),s.availableInstanceIds=this._availableInstanceIds.slice(),s.availableGeometryIds=this._availableGeometryIds.slice(),s.nextIndexStart=this._nextIndexStart,s.nextVertexStart=this._nextVertexStart,s.geometryCount=this._geometryCount,s.maxInstanceCount=this._maxInstanceCount,s.maxVertexCount=this._maxVertexCount,s.maxIndexCount=this._maxIndexCount,s.geometryInitialized=this._geometryInitialized,s.matricesTexture=this._matricesTexture.toJSON(e),s.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(s.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(s.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(s.boundingBox=this.boundingBox.toJSON()));function r(o,l){return o[l.uuid]===void 0&&(o[l.uuid]=l.toJSON(e)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?s.background=this.background.toJSON():this.background.isTexture&&(s.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(s.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){s.geometry=r(e.geometries,this.geometry);let o=this.geometry.parameters;if(o!==void 0&&o.shapes!==void 0){let l=o.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let f=l[c];r(e.shapes,f)}else r(e.shapes,l)}}if(this.isSkinnedMesh&&(s.bindMode=this.bindMode,s.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(e.skeletons,this.skeleton),s.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let o=[];for(let l=0,c=this.material.length;l<c;l++)o.push(r(e.materials,this.material[l]));s.material=o}else s.material=r(e.materials,this.material);if(this.children.length>0){s.children=[];for(let o=0;o<this.children.length;o++)s.children.push(this.children[o].toJSON(e).object)}if(this.animations.length>0){s.animations=[];for(let o=0;o<this.animations.length;o++){let l=this.animations[o];s.animations.push(r(e.animations,l))}}if(t){let o=a(e.geometries),l=a(e.materials),c=a(e.textures),h=a(e.images),f=a(e.shapes),u=a(e.skeletons),d=a(e.animations),p=a(e.nodes);o.length>0&&(i.geometries=o),l.length>0&&(i.materials=l),c.length>0&&(i.textures=c),h.length>0&&(i.images=h),f.length>0&&(i.shapes=f),u.length>0&&(i.skeletons=u),d.length>0&&(i.animations=d),p.length>0&&(i.nodes=p)}return i.object=s,i;function a(o){let l=[];for(let c in o){let h=o[c];delete h.metadata,l.push(h)}return l}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.pivot=e.pivot!==null?e.pivot.clone():null,this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.static=e.static,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let i=0;i<e.children.length;i++){let s=e.children[i];this.add(s.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}static get DEFAULT_MATRIX_AUTO_UPDATE(){return es('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),ku}static set DEFAULT_MATRIX_AUTO_UPDATE(e){es('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),ku=e}static get DEFAULT_MATRIX_WORLD_AUTO_UPDATE(){return es('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),Hu}static set DEFAULT_MATRIX_WORLD_AUTO_UPDATE(e){es('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),Hu=e}};zn.DEFAULT_UP=new z(0,1,0);var Di=class extends zn{constructor(){super(),this.isGroup=!0,this.type="Group"}},iy={type:"move"},za=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new Di,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new Di,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new z,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new z),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new Di,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new z,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new z,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let i of e.hand.values())this._getHandJoint(t,i)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,i){let s=null,r=null,a=null,o=this._targetRay,l=this._grip,c=this._hand;if(e&&t.session.visibilityState!=="visible-blurred"){if(c&&e.hand){a=!0;for(let y of e.hand.values()){let g=t.getJointPose(y,i),x=this._getHandJoint(c,y);g!==null&&(x.matrix.fromArray(g.transform.matrix),x.matrix.decompose(x.position,x.quaternion,x.scale),x.matrixWorldNeedsUpdate=!0,x.jointRadius=g.radius),x.visible=g!==null}let h=c.joints["index-finger-tip"],f=c.joints["thumb-tip"],u=h.position.distanceTo(f.position),d=.02,p=.005;c.inputState.pinching&&u>d+p?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!c.inputState.pinching&&u<=d-p&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else l!==null&&e.gripSpace&&(r=t.getPose(e.gripSpace,i),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.quaternion,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:e,target:this})));o!==null&&(s=t.getPose(e.targetRaySpace,i),s===null&&r!==null&&(s=r),s!==null&&(o.matrix.fromArray(s.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.matrixWorldNeedsUpdate=!0,s.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(s.linearVelocity)):o.hasLinearVelocity=!1,s.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(s.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(iy)))}return o!==null&&(o.visible=s!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let i=new Di;i.matrixAutoUpdate=!1,i.visible=!1,e.joints[t.jointName]=i,e.add(i)}return e.joints[t.jointName]}},fg={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Pi={h:0,s:0,l:0},Rr={h:0,s:0,l:0};function Gu(n,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?n+(e-n)*6*t:t<1/2?e:t<2/3?n+(e-n)*6*(2/3-t):n}var Fe=class{constructor(e,t,i){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,i)}set(e,t,i){if(t===void 0&&i===void 0){let s=e;s&&s.isColor?this.copy(s):typeof s=="number"?this.setHex(s):typeof s=="string"&&this.setStyle(s)}else this.setRGB(e,t,i);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=_n){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,pt.colorSpaceToWorking(this,t),this}setRGB(e,t,i,s=pt.workingColorSpace){return this.r=e,this.g=t,this.b=i,pt.colorSpaceToWorking(this,s),this}setHSL(e,t,i,s=pt.workingColorSpace){if(e=$x(e,1),t=lt(t,0,1),i=lt(i,0,1),t===0)this.r=this.g=this.b=i;else{let r=i<=.5?i*(1+t):i+t-i*t,a=2*i-r;this.r=Gu(a,r,e+1/3),this.g=Gu(a,r,e),this.b=Gu(a,r,e-1/3)}return pt.colorSpaceToWorking(this,s),this}setStyle(e,t=_n){function i(r){r!==void 0&&parseFloat(r)<1&&Be("Color: Alpha component of "+e+" will be ignored.")}let s;if(s=/^(\w+)\(([^\)]*)\)/.exec(e)){let r,a=s[1],o=s[2];switch(a){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return i(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,t);if(r=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return i(r[4]),this.setRGB(Math.min(100,parseFloat(r[1]))/100,Math.min(100,parseFloat(r[2]))/100,Math.min(100,parseFloat(r[3]))/100,t);break;case"hsl":case"hsla":if(r=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return i(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,t);break;default:Be("Color: Unknown color model "+e)}}else if(s=/^\#([A-Fa-f\d]+)$/.exec(e)){let r=s[1],a=r.length;if(a===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,t);if(a===6)return this.setHex(parseInt(r,16),t);Be("Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=_n){let i=fg[e.toLowerCase()];return i!==void 0?this.setHex(i,t):Be("Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=Ss(e.r),this.g=Ss(e.g),this.b=Ss(e.b),this}copyLinearToSRGB(e){return this.r=Ia(e.r),this.g=Ia(e.g),this.b=Ia(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=_n){return pt.workingToColorSpace(An.copy(this),e),Math.round(lt(An.r*255,0,255))*65536+Math.round(lt(An.g*255,0,255))*256+Math.round(lt(An.b*255,0,255))}getHexString(e=_n){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=pt.workingColorSpace){pt.workingToColorSpace(An.copy(this),t);let i=An.r,s=An.g,r=An.b,a=Math.max(i,s,r),o=Math.min(i,s,r),l,c,h=(o+a)/2;if(o===a)l=0,c=0;else{let f=a-o;switch(c=h<=.5?f/(a+o):f/(2-a-o),a){case i:l=(s-r)/f+(s<r?6:0);break;case s:l=(r-i)/f+2;break;case r:l=(i-s)/f+4;break}l/=6}return e.h=l,e.s=c,e.l=h,e}getRGB(e,t=pt.workingColorSpace){return pt.workingToColorSpace(An.copy(this),t),e.r=An.r,e.g=An.g,e.b=An.b,e}getStyle(e=_n){pt.workingToColorSpace(An.copy(this),e);let t=An.r,i=An.g,s=An.b;return e!==_n?`color(${e} ${t.toFixed(3)} ${i.toFixed(3)} ${s.toFixed(3)})`:`rgb(${Math.round(t*255)},${Math.round(i*255)},${Math.round(s*255)})`}offsetHSL(e,t,i){return this.getHSL(Pi),this.setHSL(Pi.h+e,Pi.s+t,Pi.l+i)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,i){return this.r=e.r+(t.r-e.r)*i,this.g=e.g+(t.g-e.g)*i,this.b=e.b+(t.b-e.b)*i,this}lerpHSL(e,t){this.getHSL(Pi),e.getHSL(Rr),Pi.s===0&&(Pi.h=Rr.h),Rr.s===0&&(Rr.h=Pi.h);let i=Du(Pi.h,Rr.h,t),s=Du(Pi.s,Rr.s,t),r=Du(Pi.l,Rr.l,t);return this.setHSL(i,s,r),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,i=this.g,s=this.b,r=e.elements;return this.r=r[0]*t+r[3]*i+r[6]*s,this.g=r[1]*t+r[4]*i+r[7]*s,this.b=r[2]*t+r[5]*i+r[8]*s,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},An=new Fe;Fe.NAMES=fg;var el=class n{constructor(e,t=1,i=1e3){this.isFog=!0,this.name="",this.color=new Fe(e),this.near=t,this.far=i}clone(){return new n(this.color,this.near,this.far)}toJSON(){return{type:"Fog",name:this.name,color:this.color.getHex(),near:this.near,far:this.far}}},Nr=class extends zn{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Wn,this.environmentIntensity=1,this.environmentRotation=new Wn,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),this.background=e.background!==null?e.background.clone():null,this.environment=e.environment!==null?e.environment.clone():null,this.fog=e.fog!==null?e.fog.clone():null,this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),this.overrideMaterial=e.overrideMaterial!==null?e.overrideMaterial.clone():null,this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),t.object.backgroundBlurriness=this.backgroundBlurriness,t.object.backgroundIntensity=this.backgroundIntensity,t.object.backgroundRotation=this.backgroundRotation.toArray(),t.object.environmentIntensity=this.environmentIntensity,t.object.environmentRotation=this.environmentRotation.toArray(),t}},Li=new z,vs=new z,Vu=new z,bs=new z,va=new z,ba=new z,e0=new z,Wu=new z,$u=new z,Xu=new z,qu=new Pt,Yu=new Pt,Zu=new Pt,tl=class n{constructor(e=new z,t=new z,i=new z){this.a=e,this.b=t,this.c=i}static getNormal(e,t,i,s){s.subVectors(i,t),Li.subVectors(e,t),s.cross(Li);let r=s.lengthSq();return r>0?s.multiplyScalar(1/Math.sqrt(r)):s.set(0,0,0)}static getBarycoord(e,t,i,s,r){Li.subVectors(s,t),vs.subVectors(i,t),Vu.subVectors(e,t);let a=Li.dot(Li),o=Li.dot(vs),l=Li.dot(Vu),c=vs.dot(vs),h=vs.dot(Vu),f=a*c-o*o;if(f===0)return r.set(0,0,0),null;let u=1/f,d=(c*l-o*h)*u,p=(a*h-o*l)*u;return r.set(1-d-p,p,d)}static containsPoint(e,t,i,s){return this.getBarycoord(e,t,i,s,bs)===null?!1:bs.x>=0&&bs.y>=0&&bs.x+bs.y<=1}static getInterpolation(e,t,i,s,r,a,o,l){return this.getBarycoord(e,t,i,s,bs)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,bs.x),l.addScaledVector(a,bs.y),l.addScaledVector(o,bs.z),l)}static getInterpolatedAttribute(e,t,i,s,r,a){return qu.setScalar(0),Yu.setScalar(0),Zu.setScalar(0),qu.fromBufferAttribute(e,t),Yu.fromBufferAttribute(e,i),Zu.fromBufferAttribute(e,s),a.setScalar(0),a.addScaledVector(qu,r.x),a.addScaledVector(Yu,r.y),a.addScaledVector(Zu,r.z),a}static isFrontFacing(e,t,i,s){return Li.subVectors(i,t),vs.subVectors(e,t),Li.cross(vs).dot(s)<0}set(e,t,i){return this.a.copy(e),this.b.copy(t),this.c.copy(i),this}setFromPointsAndIndices(e,t,i,s){return this.a.copy(e[t]),this.b.copy(e[i]),this.c.copy(e[s]),this}setFromAttributeAndIndices(e,t,i,s){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,i),this.c.fromBufferAttribute(e,s),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return Li.subVectors(this.c,this.b),vs.subVectors(this.a,this.b),Li.cross(vs).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return n.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return n.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,i,s,r){return n.getInterpolation(e,this.a,this.b,this.c,t,i,s,r)}containsPoint(e){return n.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return n.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let i=this.a,s=this.b,r=this.c,a,o;va.subVectors(s,i),ba.subVectors(r,i),Wu.subVectors(e,i);let l=va.dot(Wu),c=ba.dot(Wu);if(l<=0&&c<=0)return t.copy(i);$u.subVectors(e,s);let h=va.dot($u),f=ba.dot($u);if(h>=0&&f<=h)return t.copy(s);let u=l*f-h*c;if(u<=0&&l>=0&&h<=0&&l-h>0)return a=l/(l-h),t.copy(i).addScaledVector(va,a);Xu.subVectors(e,r);let d=va.dot(Xu),p=ba.dot(Xu);if(p>=0&&d<=p)return t.copy(r);let y=d*c-l*p;if(y<=0&&c>=0&&p<=0)return o=c/(c-p),t.copy(i).addScaledVector(ba,o);let g=h*p-d*f;if(g<=0&&f-h>=0&&d-p>=0)return e0.subVectors(r,s),o=(f-h)/(f-h+(d-p)),t.copy(s).addScaledVector(e0,o);let x=1/(g+y+u);return a=y*x,o=u*x,t.copy(i).addScaledVector(va,a).addScaledVector(ba,o)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},_i=class{constructor(e=new z(1/0,1/0,1/0),t=new z(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,i=e.length;t<i;t+=3)this.expandByPoint(Ni.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,i=e.count;t<i;t++)this.expandByPoint(Ni.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,i=e.length;t<i;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let i=Ni.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(i),this.max.copy(e).add(i),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let i=e.geometry;if(i!==void 0){let r=i.getAttribute("position");if(t===!0&&r!==void 0&&e.isInstancedMesh!==!0&&e.isBatchedMesh!==!0)for(let a=0,o=r.count;a<o;a++)e.isMesh===!0?e.getVertexPosition(a,Ni):Ni.fromBufferAttribute(r,a),Ni.applyMatrix4(e.matrixWorld),this.expandByPoint(Ni);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),Sc.copy(e.boundingBox)):(i.boundingBox===null&&i.computeBoundingBox(),Sc.copy(i.boundingBox)),Sc.applyMatrix4(e.matrixWorld),this.union(Sc)}let s=e.children;for(let r=0,a=s.length;r<a;r++)this.expandByObject(s[r],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return e.isEmpty()?!1:(this.clampPoint(e.center,Ni),Ni.distanceToSquared(e.center)<=e.radius*e.radius)}intersectsPlane(e){let t,i;return e.normal.x>0?(t=e.normal.x*this.min.x,i=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,i=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,i+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,i+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,i+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,i+=e.normal.z*this.min.z),t<=-e.constant&&i>=-e.constant}intersectsTriangle(e){if(this.isEmpty()||(this.getCenter(ko),Tc.subVectors(this.max,ko),Ma.subVectors(e.a,ko),wa.subVectors(e.b,ko),Sa.subVectors(e.c,ko),!Ju(sy,Ma,wa,Sa,Tc)))return!1;Ys.subVectors(wa,Ma),Zs.subVectors(Sa,wa),Cr.subVectors(Ma,Sa);let t=[0,-Ys.z,Ys.y,0,-Zs.z,Zs.y,0,-Cr.z,Cr.y,Ys.z,0,-Ys.x,Zs.z,0,-Zs.x,Cr.z,0,-Cr.x,-Ys.y,Ys.x,0,-Zs.y,Zs.x,0,-Cr.y,Cr.x,0];return Ju(t,Ma,wa,Sa,Tc)?(Ec.crossVectors(Ys,Zs),t=[Ec.x,Ec.y,Ec.z],Ju(t,Ma,wa,Sa,Tc)):!1}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,Ni).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(Ni).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()?this:(Ms[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),Ms[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),Ms[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),Ms[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),Ms[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),Ms[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),Ms[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),Ms[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(Ms),this)}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}},Ms=[new z,new z,new z,new z,new z,new z,new z,new z],Ni=new z,Sc=new _i,Ma=new z,wa=new z,Sa=new z,Ys=new z,Zs=new z,Cr=new z,ko=new z,Tc=new z,Ec=new z,Ir=new z,sy=[1,0,0,0,1,0,0,0,1];function Ju(n,e,t,i,s){for(let r=0,a=n.length-3;r<=a;r+=3){Ir.fromArray(n,r);let o=s.x*Math.abs(Ir.x)+s.y*Math.abs(Ir.y)+s.z*Math.abs(Ir.z),l=e.dot(Ir),c=t.dot(Ir),h=i.dot(Ir);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>o)return!1}return!0}var tn=new z,Ac=new xe,ry=0,an=class extends ns{constructor(e,t,i=!1){if(super(),Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:ry++}),this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=i,this.usage=ag,this.updateRanges=[],this.gpuType=kn,this.version=0,this._normalizationScale=e!==void 0?Gd(e):void 0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this._normalizationScale=e._normalizationScale,this}copyAt(e,t,i){e*=this.itemSize,i*=t.itemSize;for(let s=0,r=this.itemSize;s<r;s++)this.array[e+s]=t.array[i+s];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,i=this.count;t<i;t++)Ac.fromBufferAttribute(this,t),Ac.applyMatrix3(e),this.setXY(t,Ac.x,Ac.y);else if(this.itemSize===3)for(let t=0,i=this.count;t<i;t++)tn.fromBufferAttribute(this,t),tn.applyMatrix3(e),this.setXYZ(t,tn.x,tn.y,tn.z);return this}applyMatrix4(e){for(let t=0,i=this.count;t<i;t++)tn.fromBufferAttribute(this,t),tn.applyMatrix4(e),this.setXYZ(t,tn.x,tn.y,tn.z);return this}applyNormalMatrix(e){for(let t=0,i=this.count;t<i;t++)tn.fromBufferAttribute(this,t),tn.applyNormalMatrix(e),this.setXYZ(t,tn.x,tn.y,tn.z);return this}transformDirection(e){for(let t=0,i=this.count;t<i;t++)tn.fromBufferAttribute(this,t),tn.transformDirection(e),this.setXYZ(t,tn.x,tn.y,tn.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let i=this.array[e*this.itemSize+t];return this.normalized&&(i=this._denormalize(i)),i}setComponent(e,t,i){return this.normalized&&(i=this._normalize(i)),this.array[e*this.itemSize+t]=i,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=this._denormalize(t)),t}setX(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=this._denormalize(t)),t}setY(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=this._denormalize(t)),t}setZ(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=this._denormalize(t)),t}setW(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,i){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),i=this._normalize(i)),this.array[e+0]=t,this.array[e+1]=i,this}setXYZ(e,t,i,s){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),i=this._normalize(i),s=this._normalize(s)),this.array[e+0]=t,this.array[e+1]=i,this.array[e+2]=s,this}setXYZW(e,t,i,s,r){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),i=this._normalize(i),s=this._normalize(s),r=this._normalize(r)),this.array[e+0]=t,this.array[e+1]=i,this.array[e+2]=s,this.array[e+3]=r,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return e.name=this.name,e.usage=this.usage,e.gpuType=this.gpuType,e}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(e){let t=this._normalizationScale;return t!==void 0?Math.max(e/t,-1):Xx(e,this.array)}_normalize(e){let t=this._normalizationScale;return t!==void 0?Math.round(e*t):qx(e,this.array)}};var Ba=class extends an{constructor(e,t,i){super(new Uint16Array(e),t,i)}};var ka=class extends an{constructor(e,t,i){super(new Uint32Array(e),t,i)}};var je=class extends an{constructor(e,t,i){super(new Float32Array(e),t,i)}},ay=new _i,Ho=new z,Ku=new z,Ts=class{constructor(e=new z,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let i=this.center;t!==void 0?i.copy(t):ay.setFromPoints(e).getCenter(i);let s=0;for(let r=0,a=e.length;r<a;r++)s=Math.max(s,i.distanceToSquared(e[r]));return this.radius=Math.sqrt(s),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return this.radius>=0&&e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){if(this.isEmpty()||e.isEmpty())return!1;let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let i=this.center.distanceToSquared(e);return t.copy(e),i>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;Ho.subVectors(e,this.center);let t=Ho.lengthSq();if(t>this.radius*this.radius){let i=Math.sqrt(t),s=(i-this.radius)*.5;this.center.addScaledVector(Ho,s/i),this.radius+=s}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(Ku.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(Ho.copy(e.center).add(Ku)),this.expandByPoint(Ho.copy(e.center).sub(Ku))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}},oy=0,xi=new mt,ju=new zn,Ta=new z,Qn=new _i,Go=new _i,Ki=new z,Rc=new z,Cc=new z,Gt=class n extends ns{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:oy++}),this.uuid=eo(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(Gx(e)?ka:Ba)(e,1):this.index=e,this}setIndirect(e,t=0){return this.indirect=e,this.indirectOffset=t,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,i=0){this.groups.push({start:e,count:t,materialIndex:i})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let i=this.attributes.normal;if(i!==void 0){let r=new Ze().getNormalMatrix(e);i.applyNormalMatrix(r),i.needsUpdate=!0}let s=this.attributes.tangent;return s!==void 0&&(s.transformDirection(e),s.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(e){return xi.makeRotationFromQuaternion(e),this.applyMatrix4(xi),this}rotateX(e){return xi.makeRotationX(e),this.applyMatrix4(xi),this}rotateY(e){return xi.makeRotationY(e),this.applyMatrix4(xi),this}rotateZ(e){return xi.makeRotationZ(e),this.applyMatrix4(xi),this}translate(e,t,i){return xi.makeTranslation(e,t,i),this.applyMatrix4(xi),this}scale(e,t,i){return xi.makeScale(e,t,i),this.applyMatrix4(xi),this}lookAt(e){return ju.lookAt(e),ju.updateMatrix(),this.applyMatrix4(ju.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Ta).negate(),this.translate(Ta.x,Ta.y,Ta.z),this}setFromPoints(e){let t=this.getAttribute("position");if(t===void 0){let i=[];for(let s=0,r=e.length;s<r;s++){let a=e[s];i.push(a.x,a.y,a.z||0)}this.setAttribute("position",new je(i,3))}else{let i=Math.min(e.length,t.count);for(let s=0;s<i;s++){let r=e[s];t.setXYZ(s,r.x,r.y,r.z||0)}e.length>t.count&&Be("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new _i);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){He("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new z(-1/0,-1/0,-1/0),new z(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let i=0,s=t.length;i<s;i++){let r=t[i];Qn.setFromBufferAttribute(r),this.morphTargetsRelative?(Rc.addVectors(this.boundingBox.min,Qn.min),Cc.addVectors(this.boundingBox.max,Qn.max),this.boundingBox.expandByPoint(Rc),this.boundingBox.expandByPoint(Cc)):(this.boundingBox.expandByPoint(Qn.min),this.boundingBox.expandByPoint(Qn.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&He('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new Ts);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){He("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new z,1/0);return}if(e){let i=this.boundingSphere.center;if(Qn.setFromBufferAttribute(e),t)for(let r=0,a=t.length;r<a;r++){let o=t[r];Go.setFromBufferAttribute(o),this.morphTargetsRelative?(Rc.addVectors(Qn.min,Go.min),Cc.addVectors(Qn.max,Go.max),Qn.expandByPoint(Rc),Qn.expandByPoint(Cc)):(Qn.expandByPoint(Go.min),Qn.expandByPoint(Go.max))}Qn.getCenter(i);let s=0;for(let r=0,a=e.count;r<a;r++)Ki.fromBufferAttribute(e,r),s=Math.max(s,i.distanceToSquared(Ki));if(t)for(let r=0,a=t.length;r<a;r++){let o=t[r],l=this.morphTargetsRelative;for(let c=0,h=o.count;c<h;c++)Ki.fromBufferAttribute(o,c),l&&(Ta.fromBufferAttribute(e,c),Ki.add(Ta)),s=Math.max(s,i.distanceToSquared(Ki))}this.boundingSphere.radius=Math.sqrt(s),isNaN(this.boundingSphere.radius)&&He('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){He("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let i=t.position,s=t.normal,r=t.uv,a=this.getAttribute("tangent");(a===void 0||a.count!==i.count)&&(a=new an(new Float32Array(4*i.count),4),this.setAttribute("tangent",a));let o=[],l=[],c=new Uint8Array(i.count);for(let I=0;I<i.count;I++)o[I]=new z,l[I]=new z;let h=new z,f=new z,u=new z,d=new xe,p=new xe,y=new xe,g=new z,x=new z;function b(I,R,N){c[I]=c[R]=c[N]=1,h.fromBufferAttribute(i,I),f.fromBufferAttribute(i,R),u.fromBufferAttribute(i,N),d.fromBufferAttribute(r,I),p.fromBufferAttribute(r,R),y.fromBufferAttribute(r,N),f.sub(h),u.sub(h),p.sub(d),y.sub(d);let F=1/(p.x*y.y-y.x*p.y);isFinite(F)&&(g.copy(f).multiplyScalar(y.y).addScaledVector(u,-p.y).multiplyScalar(F),x.copy(u).multiplyScalar(p.x).addScaledVector(f,-y.x).multiplyScalar(F),o[I].add(g),o[R].add(g),o[N].add(g),l[I].add(x),l[R].add(x),l[N].add(x))}let S=this.groups;S.length===0&&(S=[{start:0,count:e.count}]);for(let I=0,R=S.length;I<R;++I){let N=S[I],F=N.start,L=N.count;for(let k=F,W=Math.min(e.count,F+L);k<W;k+=3)b(e.getX(k+0),e.getX(k+1),e.getX(k+2))}let _=new z,w=new z,v=new z,m=new z;function M(I){v.fromBufferAttribute(s,I),m.copy(v);let R=o[I];_.copy(R),_.sub(v.multiplyScalar(v.dot(R))).normalize(),_.lengthSq()===0&&(Math.abs(m.x)<.9?_.set(1,0,0):_.set(0,1,0),_.crossVectors(m,_).normalize()),w.crossVectors(m,R);let F=w.dot(l[I])<0?-1:1;a.setXYZW(I,_.x,_.y,_.z,F)}for(let I=0,R=i.count;I<R;++I)c[I]&&M(I);this._transformed=!0}computeVertexNormals(){let e=this.index,t=this.getAttribute("position");if(t!==void 0){let i=this.getAttribute("normal");if(i===void 0||i.count!==t.count)i=new an(new Float32Array(t.count*3),3),this.setAttribute("normal",i);else for(let u=0,d=i.count;u<d;u++)i.setXYZ(u,0,0,0);let s=new z,r=new z,a=new z,o=new z,l=new z,c=new z,h=new z,f=new z;if(e)for(let u=0,d=e.count;u<d;u+=3){let p=e.getX(u+0),y=e.getX(u+1),g=e.getX(u+2);s.fromBufferAttribute(t,p),r.fromBufferAttribute(t,y),a.fromBufferAttribute(t,g),h.subVectors(a,r),f.subVectors(s,r),h.cross(f),o.fromBufferAttribute(i,p),l.fromBufferAttribute(i,y),c.fromBufferAttribute(i,g),o.add(h),l.add(h),c.add(h),i.setXYZ(p,o.x,o.y,o.z),i.setXYZ(y,l.x,l.y,l.z),i.setXYZ(g,c.x,c.y,c.z)}else for(let u=0,d=t.count;u<d;u+=3)s.fromBufferAttribute(t,u+0),r.fromBufferAttribute(t,u+1),a.fromBufferAttribute(t,u+2),h.subVectors(a,r),f.subVectors(s,r),h.cross(f),i.setXYZ(u+0,h.x,h.y,h.z),i.setXYZ(u+1,h.x,h.y,h.z),i.setXYZ(u+2,h.x,h.y,h.z);this.normalizeNormals(),i.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,i=e.count;t<i;t++)Ki.fromBufferAttribute(e,t),Ki.normalize(),e.setXYZ(t,Ki.x,Ki.y,Ki.z)}toNonIndexed(){function e(o,l){let c=o.array,h=o.itemSize,f=o.normalized,u=new c.constructor(l.length*h),d=0,p=0;for(let y=0,g=l.length;y<g;y++){o.isInterleavedBufferAttribute?d=l[y]*o.data.stride+o.offset:d=l[y]*h;for(let x=0;x<h;x++)u[p++]=c[d++]}return new an(u,h,f)}if(this.index===null)return Be("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let t=new n,i=this.index.array,s=this.attributes;for(let o in s){let l=s[o],c=e(l,i);t.setAttribute(o,c)}let r=this.morphAttributes;for(let o in r){let l=[],c=r[o];for(let h=0,f=c.length;h<f;h++){let u=c[h],d=e(u,i);l.push(d)}t.morphAttributes[o]=l}t.morphTargetsRelative=this.morphTargetsRelative;let a=this.groups;for(let o=0,l=a.length;o<l;o++){let c=a[o];t.addGroup(c.start,c.count,c.materialIndex)}return t}toJSON(){let e={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,e.name=this.name,Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(e[c]=l[c]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let i=this.attributes;for(let l in i){let c=i[l];e.data.attributes[l]=c.toJSON(e.data)}let s={},r=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let f=0,u=c.length;f<u;f++){let d=c[f];h.push(d.toJSON(e.data))}h.length>0&&(s[l]=h,r=!0)}r&&(e.data.morphAttributes=s,e.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(e.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(e.data.boundingSphere=o.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let i=e.index;i!==null&&this.setIndex(i.clone());let s=e.attributes;for(let c in s){let h=s[c];this.setAttribute(c,h.clone(t))}let r=e.morphAttributes;for(let c in r){let h=[],f=r[c];for(let u=0,d=f.length;u<d;u++)h.push(f[u].clone(t));this.morphAttributes[c]=h}this.morphTargetsRelative=e.morphTargetsRelative;let a=e.groups;for(let c=0,h=a.length;c<h;c++){let f=a[c];this.addGroup(f.start,f.count,f.materialIndex)}let o=e.boundingBox;o!==null&&(this.boundingBox=o.clone());let l=e.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this._transformed=e._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}};var Qu=new z,ly=new z,cy=new Ze,ei=class{constructor(e=new z(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,i,s){return this.normal.set(e,t,i),this.constant=s,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,i){let s=Qu.subVectors(i,t).cross(ly.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(s,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t,i=!0){let s=e.delta(Qu),r=this.normal.dot(s);if(r===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let a=-(e.start.dot(this.normal)+this.constant)/r;return i===!0&&(a<0||a>1)?null:t.copy(e.start).addScaledVector(s,a)}intersectsLine(e){let t=this.distanceToPoint(e.start),i=this.distanceToPoint(e.end);return t<0&&i>0||i<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let i=t||cy.getNormalMatrix(e),s=this.coplanarPoint(Qu).applyMatrix4(e),r=this.normal.applyMatrix3(i).normalize();return this.constant=-s.dot(r),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(e){return this.normal.fromArray(e.normal),this.constant=e.constant,this}},hy=0,Es=class extends ns{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:hy++}),this.uuid=eo(),this.name="",this.type="Material",this.blending=Ja,this.side=nr,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=bd,this.blendDst=wl,this.blendEquation=Br,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Fe(0,0,0),this.blendAlpha=0,this.depthFunc=La,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=eg,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Qc,this.stencilZFail=Qc,this.stencilZPass=Qc,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let i=e[t];if(i===void 0){Be(`Material: parameter '${t}' has value of undefined.`);continue}let s=this[t];if(s===void 0){Be(`Material: '${t}' is not a property of THREE.${this.type}.`);continue}s&&s.isColor?s.set(i):s&&s.isVector2&&i&&i.isVector2||s&&s.isEuler&&i&&i.isEuler||s&&s.isVector3&&i&&i.isVector3?s.copy(i):this[t]=i}}toJSON(e){let t=e===void 0||typeof e=="string";t&&(e={textures:{},images:{}});let i={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};i.uuid=this.uuid,i.type=this.type,i.blending=this.blending,i.side=this.side,i.shadowSide=this.shadowSide,i.vertexColors=this.vertexColors,i.opacity=this.opacity,i.transparent=this.transparent,i.blendSrc=this.blendSrc,i.blendDst=this.blendDst,i.blendEquation=this.blendEquation,i.blendSrcAlpha=this.blendSrcAlpha,i.blendDstAlpha=this.blendDstAlpha,i.blendEquationAlpha=this.blendEquationAlpha,i.blendColor=this.blendColor.getHex(),i.blendAlpha=this.blendAlpha,i.depthFunc=this.depthFunc,i.depthTest=this.depthTest,i.depthWrite=this.depthWrite,i.colorWrite=this.colorWrite,i.clipIntersection=this.clipIntersection,i.clipShadows=this.clipShadows,i.stencilWriteMask=this.stencilWriteMask,i.stencilFunc=this.stencilFunc,i.stencilRef=this.stencilRef,i.stencilFuncMask=this.stencilFuncMask,i.stencilFail=this.stencilFail,i.stencilZFail=this.stencilZFail,i.stencilZPass=this.stencilZPass,i.stencilWrite=this.stencilWrite,i.polygonOffset=this.polygonOffset,i.polygonOffsetFactor=this.polygonOffsetFactor,i.polygonOffsetUnits=this.polygonOffsetUnits,i.dithering=this.dithering,i.alphaTest=this.alphaTest,i.alphaHash=this.alphaHash,i.alphaToCoverage=this.alphaToCoverage,i.premultipliedAlpha=this.premultipliedAlpha,i.forceSinglePass=this.forceSinglePass,i.allowOverride=this.allowOverride,i.visible=this.visible,i.toneMapped=this.toneMapped,i.name=this.name,this.color&&this.color.isColor&&(i.color=this.color.getHex()),this.roughness!==void 0&&(i.roughness=this.roughness),this.metalness!==void 0&&(i.metalness=this.metalness),this.sheen!==void 0&&(i.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(i.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(i.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(i.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(i.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(i.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(i.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(i.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(i.shininess=this.shininess),this.clearcoat!==void 0&&(i.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(i.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(i.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(i.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(e).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(i.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(i.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(i.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,i.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(i.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(i.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(i.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(i.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(i.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(i.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(i.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(i.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(i.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(i.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(i.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(i.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(i.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(i.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(i.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(i.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(i.lightMap=this.lightMap.toJSON(e).uuid,i.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(i.aoMap=this.aoMap.toJSON(e).uuid,i.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(i.bumpMap=this.bumpMap.toJSON(e).uuid,i.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(i.normalMap=this.normalMap.toJSON(e).uuid,i.normalMapType=this.normalMapType,i.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(i.displacementMap=this.displacementMap.toJSON(e).uuid,i.displacementScale=this.displacementScale,i.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(i.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(i.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(i.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(i.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(i.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(i.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(i.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(i.combine=this.combine)),this.envMapRotation!==void 0&&(i.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(i.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(i.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(i.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(i.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(i.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(i.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(i.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(i.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&(i.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(i.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(i.size=this.size),this.sizeAttenuation!==void 0&&(i.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(i.clippingPlanes=this.clippingPlanes.map(r=>r.toJSON())),this.rotation!==void 0&&(i.rotation=this.rotation),this.depthPacking!==void 0&&(i.depthPacking=this.depthPacking),this.linewidth!==void 0&&(i.linewidth=this.linewidth),this.linecap!==void 0&&(i.linecap=this.linecap),this.linejoin!==void 0&&(i.linejoin=this.linejoin),this.dashSize!==void 0&&(i.dashSize=this.dashSize),this.gapSize!==void 0&&(i.gapSize=this.gapSize),this.scale!==void 0&&(i.scale=this.scale),this.wireframe!==void 0&&(i.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(i.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(i.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(i.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(i.flatShading=this.flatShading),this.fog!==void 0&&(i.fog=this.fog),Object.keys(this.userData).length>0&&(i.userData=this.userData);function s(r){let a=[];for(let o in r){let l=r[o];delete l.metadata,a.push(l)}return a}if(t){let r=s(e.textures),a=s(e.images);r.length>0&&(i.textures=r),a.length>0&&(i.images=a)}return i}fromJSON(e,t){if(e.uuid!==void 0&&(this.uuid=e.uuid),e.name!==void 0&&(this.name=e.name),e.color!==void 0&&this.color!==void 0&&this.color.setHex(e.color),e.roughness!==void 0&&(this.roughness=e.roughness),e.metalness!==void 0&&(this.metalness=e.metalness),e.sheen!==void 0&&(this.sheen=e.sheen),e.sheenColor!==void 0&&(this.sheenColor=new Fe().setHex(e.sheenColor)),e.sheenRoughness!==void 0&&(this.sheenRoughness=e.sheenRoughness),e.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(e.emissive),e.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(e.specular),e.specularIntensity!==void 0&&(this.specularIntensity=e.specularIntensity),e.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(e.specularColor),e.shininess!==void 0&&(this.shininess=e.shininess),e.clearcoat!==void 0&&(this.clearcoat=e.clearcoat),e.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=e.clearcoatRoughness),e.diffuseRoughness!==void 0&&(this.diffuseRoughness=e.diffuseRoughness),e.dispersion!==void 0&&(this.dispersion=e.dispersion),e.retroreflectivity!==void 0&&(this.retroreflectivity=e.retroreflectivity),e.iridescence!==void 0&&(this.iridescence=e.iridescence),e.iridescenceIOR!==void 0&&(this.iridescenceIOR=e.iridescenceIOR),e.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessMinimum),e.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=e.iridescenceThicknessMaximum),e.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=e.iridescenceThicknessRange[1]),e.transmission!==void 0&&(this.transmission=e.transmission),e.thickness!==void 0&&(this.thickness=e.thickness),e.attenuationDistance!==void 0&&(this.attenuationDistance=e.attenuationDistance===null?1/0:e.attenuationDistance),e.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(e.attenuationColor),e.anisotropy!==void 0&&(this.anisotropy=e.anisotropy),e.anisotropyRotation!==void 0&&(this.anisotropyRotation=e.anisotropyRotation),e.fog!==void 0&&(this.fog=e.fog),e.flatShading!==void 0&&(this.flatShading=e.flatShading),e.blending!==void 0&&(this.blending=e.blending),e.combine!==void 0&&(this.combine=e.combine),e.side!==void 0&&(this.side=e.side),e.shadowSide!==void 0&&(this.shadowSide=e.shadowSide),e.opacity!==void 0&&(this.opacity=e.opacity),e.transparent!==void 0&&(this.transparent=e.transparent),e.alphaTest!==void 0&&(this.alphaTest=e.alphaTest),e.alphaHash!==void 0&&(this.alphaHash=e.alphaHash),e.depthFunc!==void 0&&(this.depthFunc=e.depthFunc),e.depthTest!==void 0&&(this.depthTest=e.depthTest),e.depthWrite!==void 0&&(this.depthWrite=e.depthWrite),e.colorWrite!==void 0&&(this.colorWrite=e.colorWrite),e.clippingPlanes!==void 0&&(this.clippingPlanes=e.clippingPlanes.map(i=>new ei().fromJSON(i))),e.clipIntersection!==void 0&&(this.clipIntersection=e.clipIntersection),e.clipShadows!==void 0&&(this.clipShadows=e.clipShadows),e.depthPacking!==void 0&&(this.depthPacking=e.depthPacking),e.blendSrc!==void 0&&(this.blendSrc=e.blendSrc),e.blendDst!==void 0&&(this.blendDst=e.blendDst),e.blendEquation!==void 0&&(this.blendEquation=e.blendEquation),e.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=e.blendSrcAlpha),e.blendDstAlpha!==void 0&&(this.blendDstAlpha=e.blendDstAlpha),e.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=e.blendEquationAlpha),e.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(e.blendColor),e.blendAlpha!==void 0&&(this.blendAlpha=e.blendAlpha),e.stencilWriteMask!==void 0&&(this.stencilWriteMask=e.stencilWriteMask),e.stencilFunc!==void 0&&(this.stencilFunc=e.stencilFunc),e.stencilRef!==void 0&&(this.stencilRef=e.stencilRef),e.stencilFuncMask!==void 0&&(this.stencilFuncMask=e.stencilFuncMask),e.stencilFail!==void 0&&(this.stencilFail=e.stencilFail),e.stencilZFail!==void 0&&(this.stencilZFail=e.stencilZFail),e.stencilZPass!==void 0&&(this.stencilZPass=e.stencilZPass),e.stencilWrite!==void 0&&(this.stencilWrite=e.stencilWrite),e.wireframe!==void 0&&(this.wireframe=e.wireframe),e.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=e.wireframeLinewidth),e.wireframeLinecap!==void 0&&(this.wireframeLinecap=e.wireframeLinecap),e.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=e.wireframeLinejoin),e.rotation!==void 0&&(this.rotation=e.rotation),e.linewidth!==void 0&&(this.linewidth=e.linewidth),e.linecap!==void 0&&(this.linecap=e.linecap),e.linejoin!==void 0&&(this.linejoin=e.linejoin),e.dashSize!==void 0&&(this.dashSize=e.dashSize),e.gapSize!==void 0&&(this.gapSize=e.gapSize),e.scale!==void 0&&(this.scale=e.scale),e.polygonOffset!==void 0&&(this.polygonOffset=e.polygonOffset),e.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=e.polygonOffsetFactor),e.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=e.polygonOffsetUnits),e.dithering!==void 0&&(this.dithering=e.dithering),e.alphaToCoverage!==void 0&&(this.alphaToCoverage=e.alphaToCoverage),e.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=e.premultipliedAlpha),e.forceSinglePass!==void 0&&(this.forceSinglePass=e.forceSinglePass),e.allowOverride!==void 0&&(this.allowOverride=e.allowOverride),e.visible!==void 0&&(this.visible=e.visible),e.toneMapped!==void 0&&(this.toneMapped=e.toneMapped),e.userData!==void 0&&(this.userData=e.userData),e.vertexColors!==void 0&&(typeof e.vertexColors=="number"?this.vertexColors=e.vertexColors>0:this.vertexColors=e.vertexColors),e.size!==void 0&&(this.size=e.size),e.sizeAttenuation!==void 0&&(this.sizeAttenuation=e.sizeAttenuation),e.map!==void 0&&(this.map=t[e.map]||null),e.matcap!==void 0&&(this.matcap=t[e.matcap]||null),e.alphaMap!==void 0&&(this.alphaMap=t[e.alphaMap]||null),e.bumpMap!==void 0&&(this.bumpMap=t[e.bumpMap]||null),e.bumpScale!==void 0&&(this.bumpScale=e.bumpScale),e.normalMap!==void 0&&(this.normalMap=t[e.normalMap]||null),e.normalMapType!==void 0&&(this.normalMapType=e.normalMapType),e.normalScale!==void 0){let i=e.normalScale;Array.isArray(i)===!1&&(i=[i,i]),this.normalScale=new xe().fromArray(i)}return e.displacementMap!==void 0&&(this.displacementMap=t[e.displacementMap]||null),e.displacementScale!==void 0&&(this.displacementScale=e.displacementScale),e.displacementBias!==void 0&&(this.displacementBias=e.displacementBias),e.roughnessMap!==void 0&&(this.roughnessMap=t[e.roughnessMap]||null),e.metalnessMap!==void 0&&(this.metalnessMap=t[e.metalnessMap]||null),e.emissiveMap!==void 0&&(this.emissiveMap=t[e.emissiveMap]||null),e.emissiveIntensity!==void 0&&(this.emissiveIntensity=e.emissiveIntensity),e.specularMap!==void 0&&(this.specularMap=t[e.specularMap]||null),e.specularIntensityMap!==void 0&&(this.specularIntensityMap=t[e.specularIntensityMap]||null),e.specularColorMap!==void 0&&(this.specularColorMap=t[e.specularColorMap]||null),e.envMap!==void 0&&(this.envMap=t[e.envMap]||null),e.envMapRotation!==void 0&&this.envMapRotation.fromArray(e.envMapRotation),e.envMapIntensity!==void 0&&(this.envMapIntensity=e.envMapIntensity),e.reflectivity!==void 0&&(this.reflectivity=e.reflectivity),e.refractionRatio!==void 0&&(this.refractionRatio=e.refractionRatio),e.lightMap!==void 0&&(this.lightMap=t[e.lightMap]||null),e.lightMapIntensity!==void 0&&(this.lightMapIntensity=e.lightMapIntensity),e.aoMap!==void 0&&(this.aoMap=t[e.aoMap]||null),e.aoMapIntensity!==void 0&&(this.aoMapIntensity=e.aoMapIntensity),e.gradientMap!==void 0&&(this.gradientMap=t[e.gradientMap]||null),e.clearcoatMap!==void 0&&(this.clearcoatMap=t[e.clearcoatMap]||null),e.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=t[e.clearcoatRoughnessMap]||null),e.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=t[e.clearcoatNormalMap]||null),e.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new xe().fromArray(e.clearcoatNormalScale)),e.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=t[e.diffuseRoughnessMap]||null),e.iridescenceMap!==void 0&&(this.iridescenceMap=t[e.iridescenceMap]||null),e.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=t[e.iridescenceThicknessMap]||null),e.transmissionMap!==void 0&&(this.transmissionMap=t[e.transmissionMap]||null),e.thicknessMap!==void 0&&(this.thicknessMap=t[e.thicknessMap]||null),e.anisotropyMap!==void 0&&(this.anisotropyMap=t[e.anisotropyMap]||null),e.sheenColorMap!==void 0&&(this.sheenColorMap=t[e.sheenColorMap]||null),e.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=t[e.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,i=null;if(t!==null){let s=t.length;i=new Array(s);for(let r=0;r!==s;++r)i[r]=t[r].clone()}return this.clippingPlanes=i,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.allowOverride=e.allowOverride,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}};var ws=new z,ed=new z,Ic=new z,Pc=new z,Ha=class{constructor(e=new z,t=new z(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,ws)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let i=t.dot(this.direction);return i<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,i)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=ws.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(ws.copy(this.origin).addScaledVector(this.direction,t),ws.distanceToSquared(e))}distanceSqToSegment(e,t,i,s){ed.copy(e).add(t).multiplyScalar(.5),Ic.copy(t).sub(e).normalize(),Pc.copy(this.origin).sub(ed);let r=e.distanceTo(t)*.5,a=-this.direction.dot(Ic),o=Pc.dot(this.direction),l=-Pc.dot(Ic),c=Pc.lengthSq(),h=Math.abs(1-a*a),f,u,d,p;if(h>0)if(f=a*l-o,u=a*o-l,p=r*h,f>=0)if(u>=-p)if(u<=p){let y=1/h;f*=y,u*=y,d=f*(f+a*u+2*o)+u*(a*f+u+2*l)+c}else u=r,f=Math.max(0,-(a*u+o)),d=-f*f+u*(u+2*l)+c;else u=-r,f=Math.max(0,-(a*u+o)),d=-f*f+u*(u+2*l)+c;else u<=-p?(f=Math.max(0,-(-a*r+o)),u=f>0?-r:Math.min(Math.max(-r,-l),r),d=-f*f+u*(u+2*l)+c):u<=p?(f=0,u=Math.min(Math.max(-r,-l),r),d=u*(u+2*l)+c):(f=Math.max(0,-(a*r+o)),u=f>0?r:Math.min(Math.max(-r,-l),r),d=-f*f+u*(u+2*l)+c);else u=a>0?-r:r,f=Math.max(0,-(a*u+o)),d=-f*f+u*(u+2*l)+c;return i&&i.copy(this.origin).addScaledVector(this.direction,f),s&&s.copy(ed).addScaledVector(Ic,u),d}intersectSphere(e,t){if(e.radius<0)return null;ws.subVectors(e.center,this.origin);let i=ws.dot(this.direction),s=ws.dot(ws)-i*i,r=e.radius*e.radius;if(s>r)return null;let a=Math.sqrt(r-s),o=i-a,l=i+a;return l<0?null:o<0?this.at(l,t):this.at(o,t)}intersectsSphere(e){return e.radius<0?!1:this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let i=-(this.origin.dot(e.normal)+e.constant)/t;return i>=0?i:null}intersectPlane(e,t){let i=this.distanceToPlane(e);return i===null?null:this.at(i,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let i,s,r,a,o,l,c=1/this.direction.x,h=1/this.direction.y,f=1/this.direction.z,u=this.origin;return c>=0?(i=(e.min.x-u.x)*c,s=(e.max.x-u.x)*c):(i=(e.max.x-u.x)*c,s=(e.min.x-u.x)*c),h>=0?(r=(e.min.y-u.y)*h,a=(e.max.y-u.y)*h):(r=(e.max.y-u.y)*h,a=(e.min.y-u.y)*h),i>a||r>s||((r>i||isNaN(i))&&(i=r),(a<s||isNaN(s))&&(s=a),f>=0?(o=(e.min.z-u.z)*f,l=(e.max.z-u.z)*f):(o=(e.max.z-u.z)*f,l=(e.min.z-u.z)*f),i>l||o>s)||((o>i||i!==i)&&(i=o),(l<s||s!==s)&&(s=l),s<0)?null:this.at(i>=0?i:s,t)}intersectsBox(e){return this.intersectBox(e,ws)!==null}intersectTriangle(e,t,i,s,r){let a=this.origin,o=this.direction,l=o.x,c=o.y,h=o.z,f=e.x-a.x,u=e.y-a.y,d=e.z-a.z,p=t.x-a.x,y=t.y-a.y,g=t.z-a.z,x=i.x-a.x,b=i.y-a.y,S=i.z-a.z,_=Math.abs(l),w=Math.abs(c),v=Math.abs(h),m,M,I,R,N,F,L,k,W,$,D,H;if(_>=w&&_>=v?(I=l,F=f,W=p,H=x,l>=0?(m=c,M=h,R=u,N=d,L=y,k=g,$=b,D=S):(m=h,M=c,R=d,N=u,L=g,k=y,$=S,D=b)):w>=v?(I=c,F=u,W=y,H=b,c>=0?(m=h,M=l,R=d,N=f,L=g,k=p,$=S,D=x):(m=l,M=h,R=f,N=d,L=p,k=g,$=x,D=S)):(I=h,F=d,W=g,H=S,h>=0?(m=l,M=c,R=f,N=u,L=p,k=y,$=x,D=b):(m=c,M=l,R=u,N=f,L=y,k=p,$=b,D=x)),I===0)return null;let X=m/I,K=M/I,oe=1/I,Te=R-X*F,Ye=N-K*F,G=L-X*W,ie=k-K*W,ye=$-X*H,Ae=D-K*H,ve=ye*ie-Ae*G,et=Te*Ae-Ye*ye,Qt=G*Ye-ie*Te;if(s){if(ve<0||et<0||Qt<0)return null}else if((ve<0||et<0||Qt<0)&&(ve>0||et>0||Qt>0))return null;let Ge=ve+et+Qt;if(Ge===0)return null;let Tt=oe*(ve*F+et*W+Qt*H);return(Ge>0?Tt<0:Tt>0)?null:this.at(Tt/Ge,r)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},pn=class extends Es{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new Fe(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Wn,this.combine=Md,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}},t0=new mt,Pr=new Ha,Lc=new Ts,n0=new z,Nc=new z,Dc=new z,Uc=new z,i0=new z,s0=new z,r0=new z,Fc=new xe,Oc=new xe,zc=new xe,td=new Pt,Bc=new Pt,a0=new z,kc=new z,tt=class extends zn{constructor(e=new Gt,t=new pn){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0?this.morphTargetInfluences=e.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,e.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this.count=e.count,this}updateMorphTargets(){let t=this.geometry.morphAttributes,i=Object.keys(t);if(i.length>0){let s=t[i[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){let o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}getVertexPosition(e,t){return this.getVertexAttribute("position",e,t)}getVertexAttribute(e,t,i){let s=this.geometry,r=s.attributes[e],a=s.morphAttributes[e],o=s.morphTargetsRelative;i.fromBufferAttribute(r,t);let l=this.morphTargetInfluences;if(a&&l){Bc.setScalar(0);for(let c=0,h=a.length;c<h;c++){let f=l[c];f!==0&&(td.fromBufferAttribute(a[c],t),o?Bc.addScaledVector(td,f):Bc.addScaledVector(td.sub(i),f))}i.add(Bc)}return i}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let i=this.geometry,s=this.material,r=this.matrixWorld;s!==void 0&&(i.boundingSphere===null&&i.computeBoundingSphere(),Lc.copy(i.boundingSphere),Lc.applyMatrix4(r),Pr.copy(e.ray).recast(e.near),!(Lc.containsPoint(Pr.origin)===!1&&(Pr.intersectSphere(Lc,n0)===null||Pr.origin.distanceToSquared(n0)>(e.far-e.near)**2))&&(t0.copy(r).invert(),Pr.copy(e.ray).applyMatrix4(t0),!(i.boundingBox!==null&&Pr.intersectsBox(i.boundingBox)===!1)&&this._computeIntersections(e,t,Pr)))}_computeIntersections(e,t,i){let s,r=this.geometry,a=this.material,o=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,f=r.attributes.normal,u=r.groups,d=r.drawRange;if(o!==null)if(Array.isArray(a))for(let p=0,y=u.length;p<y;p++){let g=u[p],x=a[g.materialIndex],b=Math.max(g.start,d.start),S=Math.min(o.count,Math.min(g.start+g.count,d.start+d.count));for(let _=b,w=S;_<w;_+=3){let v=o.getX(_),m=o.getX(_+1),M=o.getX(_+2);s=Hc(this,x,e,i,c,h,f,v,m,M),s&&(s.faceIndex=Math.floor(_/3),s.face.materialIndex=g.materialIndex,t.push(s))}}else{let p=Math.max(0,d.start),y=Math.min(o.count,d.start+d.count);for(let g=p,x=y;g<x;g+=3){let b=o.getX(g),S=o.getX(g+1),_=o.getX(g+2);s=Hc(this,a,e,i,c,h,f,b,S,_),s&&(s.faceIndex=Math.floor(g/3),t.push(s))}}else if(l!==void 0)if(Array.isArray(a))for(let p=0,y=u.length;p<y;p++){let g=u[p],x=a[g.materialIndex],b=Math.max(g.start,d.start),S=Math.min(l.count,Math.min(g.start+g.count,d.start+d.count));for(let _=b,w=S;_<w;_+=3){let v=_,m=_+1,M=_+2;s=Hc(this,x,e,i,c,h,f,v,m,M),s&&(s.faceIndex=Math.floor(_/3),s.face.materialIndex=g.materialIndex,t.push(s))}}else{let p=Math.max(0,d.start),y=Math.min(l.count,d.start+d.count);for(let g=p,x=y;g<x;g+=3){let b=g,S=g+1,_=g+2;s=Hc(this,a,e,i,c,h,f,b,S,_),s&&(s.faceIndex=Math.floor(g/3),t.push(s))}}}};function fy(n,e,t,i,s,r,a,o){let l;if(e.side===mn?l=i.intersectTriangle(a,r,s,!0,o):l=i.intersectTriangle(s,r,a,e.side===nr,o),l===null)return null;kc.copy(o),kc.applyMatrix4(n.matrixWorld);let c=t.ray.origin.distanceTo(kc);return c<t.near||c>t.far?null:{distance:c,point:kc.clone(),object:n}}function Hc(n,e,t,i,s,r,a,o,l,c){n.getVertexAttribute("position",o,Nc),n.getVertexAttribute("position",l,Dc),n.getVertexAttribute("position",c,Uc);let h=fy(n,e,t,i,Nc,Dc,Uc,a0);if(h){let f=new z;tl.getBarycoord(a0,Nc,Dc,Uc,f),s&&(n.getVertexAttribute("uv",o,Fc),n.getVertexAttribute("uv",l,Oc),n.getVertexAttribute("uv",c,zc),h.uv=new xe().addScaledVector(Fc,f.x).addScaledVector(Oc,f.y).addScaledVector(zc,f.z)),r&&(n.getVertexAttribute("uv1",o,Fc),n.getVertexAttribute("uv1",l,Oc),n.getVertexAttribute("uv1",c,zc),h.uv1=new xe().addScaledVector(Fc,f.x).addScaledVector(Oc,f.y).addScaledVector(zc,f.z)),a&&(n.getVertexAttribute("normal",o,i0),n.getVertexAttribute("normal",l,s0),n.getVertexAttribute("normal",c,r0),h.normal=new z().addScaledVector(i0,f.x).addScaledVector(s0,f.y).addScaledVector(r0,f.z),h.normal.dot(i.direction)>0&&h.normal.multiplyScalar(-1));let u={a:o,b:l,c,normal:new z,materialIndex:0};tl.getNormal(Nc,Dc,Uc,u.normal),h.face=u,h.barycoord=f}return h}var nl=class extends On{constructor(e=null,t=1,i=1,s,r,a,o,l,c=Xt,h=Xt,f,u){super(null,a,o,l,c,h,s,r,f,u),this.isDataTexture=!0,this.image={data:e,width:t,height:i},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var is=class extends an{constructor(e,t,i,s=1){super(e,t,i),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=s}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}toJSON(){let e=super.toJSON();return e.meshPerAttribute=this.meshPerAttribute,e.isInstancedBufferAttribute=!0,e}},Ea=new mt,o0=new mt,Gc=[],l0=new _i,uy=new mt,Vo=new tt,Wo=new Ts,Ui=class extends tt{constructor(e,t,i){super(e,t),this.isInstancedMesh=!0,this.instanceMatrix=new is(new Float32Array(i*16),16),this.instanceColor=null,this.morphTexture=null,this.previousMorphTexture=null,this.count=i,this.boundingBox=null,this.boundingSphere=null;for(let s=0;s<i;s++)this.setMatrixAt(s,uy)}computeBoundingBox(){let e=this.geometry,t=this.count;this.boundingBox===null&&(this.boundingBox=new _i),e.boundingBox===null&&e.computeBoundingBox(),this.boundingBox.makeEmpty();for(let i=0;i<t;i++)this.getMatrixAt(i,Ea),l0.copy(e.boundingBox).applyMatrix4(Ea),this.boundingBox.union(l0)}computeBoundingSphere(){let e=this.geometry,t=this.count;this.boundingSphere===null&&(this.boundingSphere=new Ts),e.boundingSphere===null&&e.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let i=0;i<t;i++)this.getMatrixAt(i,Ea),Wo.copy(e.boundingSphere).applyMatrix4(Ea),this.boundingSphere.union(Wo)}copy(e,t){return super.copy(e,t),this.instanceMatrix.copy(e.instanceMatrix),this.morphTexture=e.morphTexture!==null?e.morphTexture.clone():null,this.instanceColor=e.instanceColor!==null?e.instanceColor.clone():null,this.count=e.count,this.boundingBox=e.boundingBox!==null?e.boundingBox.clone():null,this.boundingSphere=e.boundingSphere!==null?e.boundingSphere.clone():null,this}getColorAt(e,t){return this.instanceColor===null?t.setRGB(1,1,1):t.fromArray(this.instanceColor.array,e*3)}getMatrixAt(e,t){return t.fromArray(this.instanceMatrix.array,e*16)}getMorphAt(e,t){let i=t.morphTargetInfluences,s=this.morphTexture.source.data.data,r=i.length+1,a=e*r+1;for(let o=0;o<i.length;o++)i[o]=s[a+o]}raycast(e,t){let i=this.matrixWorld,s=this.count;if(Vo.geometry=this.geometry,Vo.material=this.material,Vo.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),Wo.copy(this.boundingSphere),Wo.applyMatrix4(i),e.ray.intersectsSphere(Wo)!==!1))for(let r=0;r<s;r++){this.getMatrixAt(r,Ea),o0.multiplyMatrices(i,Ea),Vo.matrixWorld=o0,Vo.raycast(e,Gc);for(let a=0,o=Gc.length;a<o;a++){let l=Gc[a];l.instanceId=r,l.object=this,t.push(l)}Gc.length=0}}setColorAt(e,t){return this.instanceColor===null&&(this.instanceColor=new is(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),t.toArray(this.instanceColor.array,e*3),this}setMatrixAt(e,t){return t.toArray(this.instanceMatrix.array,e*16),this}setMorphAt(e,t){let i=t.morphTargetInfluences,s=i.length+1;this.morphTexture===null&&(this.morphTexture=new nl(new Float32Array(s*this.count),s,this.count,Xh,kn));let r=this.morphTexture.source.data.data,a=0;for(let c=0;c<i.length;c++)a+=i[c];let o=this.geometry.morphTargetsRelative?1:1-a,l=s*e;return r[l]=o,r.set(i,l+1),this}updateMorphTargets(){}dispose(){super.dispose(),this.instanceMatrix.dispose(),this.instanceColor!==null&&this.instanceColor.dispose(),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null),this.previousMorphTexture!==null&&(this.previousMorphTexture.dispose(),this.previousMorphTexture=null)}},Lr=new Ts,dy=new xe(.5,.5),Vc=new z,Ks=class{constructor(e=new ei,t=new ei,i=new ei,s=new ei,r=new ei,a=new ei){this.planes=[e,t,i,s,r,a]}set(e,t,i,s,r,a){let o=this.planes;return o[0].copy(e),o[1].copy(t),o[2].copy(i),o[3].copy(s),o[4].copy(r),o[5].copy(a),this}copy(e){let t=this.planes;for(let i=0;i<6;i++)t[i].copy(e.planes[i]);return this}setFromProjectionMatrix(e,t=yi,i=!1){let s=this.planes,r=e.elements,a=r[0],o=r[1],l=r[2],c=r[3],h=r[4],f=r[5],u=r[6],d=r[7],p=r[8],y=r[9],g=r[10],x=r[11],b=r[12],S=r[13],_=r[14],w=r[15];if(s[0].setComponents(c-a,d-h,x-p,w-b).normalize(),s[1].setComponents(c+a,d+h,x+p,w+b).normalize(),s[2].setComponents(c+o,d+f,x+y,w+S).normalize(),s[3].setComponents(c-o,d-f,x-y,w-S).normalize(),i)s[4].setComponents(l,u,g,_).normalize(),s[5].setComponents(c-l,d-u,x-g,w-_).normalize();else if(s[4].setComponents(c-l,d-u,x-g,w-_).normalize(),t===yi)s[5].setComponents(c+l,d+u,x+g,w+_).normalize();else if(t===Da)s[5].setComponents(l,u,g,_).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),Lr.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),Lr.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(Lr)}intersectsSprite(e){Lr.center.set(0,0,0);let t=dy.distanceTo(e.center);return Lr.radius=.7071067811865476+t,Lr.applyMatrix4(e.matrixWorld),this.intersectsSphere(Lr)}intersectsSphere(e){let t=this.planes,i=e.center,s=-e.radius;for(let r=0;r<6;r++)if(t[r].distanceToPoint(i)<s)return!1;return!0}intersectsBox(e){let t=this.planes;for(let i=0;i<6;i++){let s=t[i];if(Vc.x=s.normal.x>0?e.max.x:e.min.x,Vc.y=s.normal.y>0?e.max.y:e.min.y,Vc.z=s.normal.z>0?e.max.z:e.min.z,s.distanceToPoint(Vc)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let i=0;i<6;i++)if(t[i].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},c0=new mt,dh=class n{constructor(){this.coordinateSystem=yi,this._frustums=[],this._count=0}setFromArrayCamera(e){let t=e.cameras,i=this._frustums;for(let s=0;s<t.length;s++){let r=t[s];c0.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),i[s]===void 0&&(i[s]=new Ks),i[s].setFromProjectionMatrix(c0,r.coordinateSystem,r.reversedDepth)}return this._count=t.length,this}getFrustum(e){return this._frustums[e]}intersectsObject(e){let t=this._frustums;for(let i=0;i<this._count;i++)if(t[i].intersectsObject(e))return!0;return!1}intersectsSprite(e){let t=this._frustums;for(let i=0;i<this._count;i++)if(t[i].intersectsSprite(e))return!0;return!1}intersectsSphere(e){let t=this._frustums;for(let i=0;i<this._count;i++)if(t[i].intersectsSphere(e))return!0;return!1}intersectsBox(e){let t=this._frustums;for(let i=0;i<this._count;i++)if(t[i].intersectsBox(e))return!0;return!1}containsPoint(e){let t=this._frustums;for(let i=0;i<this._count;i++)if(t[i].containsPoint(e))return!0;return!1}copy(e){this.coordinateSystem=e.coordinateSystem;let t=this._frustums,i=e._frustums;for(let s=0;s<e._count;s++)t[s]===void 0&&(t[s]=new Ks),t[s].copy(i[s]);return this._count=e._count,this}clone(){return new n().copy(this)}};var il=class extends Es{constructor(e){super(),this.isLineBasicMaterial=!0,this.type="LineBasicMaterial",this.color=new Fe(16777215),this.map=null,this.linewidth=1,this.linecap="round",this.linejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.linewidth=e.linewidth,this.linecap=e.linecap,this.linejoin=e.linejoin,this.fog=e.fog,this}},ph=new z,mh=new z,h0=new mt,$o=new Ha,Wc=new Ts,nd=new z,f0=new z,gh=class extends zn{constructor(e=new Gt,t=new il){super(),this.isLine=!0,this.type="Line",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0?this.morphTargetInfluences=e.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,e.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,i=[0];for(let s=1,r=t.count;s<r;s++)ph.fromBufferAttribute(t,s-1),mh.fromBufferAttribute(t,s),i[s]=i[s-1],i[s]+=ph.distanceTo(mh);e.setAttribute("lineDistance",new je(i,1))}else Be("Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let i=this.geometry,s=this.matrixWorld,r=e.params.Line.threshold,a=i.drawRange;if(i.boundingSphere===null&&i.computeBoundingSphere(),Wc.copy(i.boundingSphere),Wc.applyMatrix4(s),Wc.radius+=r,e.ray.intersectsSphere(Wc)===!1)return;h0.copy(s).invert(),$o.copy(e.ray).applyMatrix4(h0);let o=r/s.getMaxScaleOnAxis(),l=o*o,c=this.isLineSegments?2:1,h=i.index,u=i.attributes.position;if(h!==null){let d=Math.max(0,a.start),p=Math.min(h.count,a.start+a.count);for(let y=d,g=p-1;y<g;y+=c){let x=h.getX(y),b=h.getX(y+1),S=$c(this,e,$o,l,x,b,y);S&&t.push(S)}if(this.isLineLoop){let y=h.getX(p-1),g=h.getX(d),x=$c(this,e,$o,l,y,g,p-1);x&&t.push(x)}}else{let d=Math.max(0,a.start),p=Math.min(u.count,a.start+a.count);for(let y=d,g=p-1;y<g;y+=c){let x=$c(this,e,$o,l,y,y+1,y);x&&t.push(x)}if(this.isLineLoop){let y=$c(this,e,$o,l,p-1,d,p-1);y&&t.push(y)}}}updateMorphTargets(){let t=this.geometry.morphAttributes,i=Object.keys(t);if(i.length>0){let s=t[i[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){let o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}};function $c(n,e,t,i,s,r,a){let o=n.geometry.attributes.position;if(ph.fromBufferAttribute(o,s),mh.fromBufferAttribute(o,r),t.distanceSqToSegment(ph,mh,nd,f0)>i)return;nd.applyMatrix4(n.matrixWorld);let c=e.ray.origin.distanceTo(nd);if(!(c<e.near||c>e.far))return{distance:c,point:f0.clone().applyMatrix4(n.matrixWorld),index:a,face:null,faceIndex:null,barycoord:null,object:n}}var u0=new z,d0=new z,xh=class extends gh{constructor(e,t){super(e,t),this.isLineSegments=!0,this.type="LineSegments"}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,i=[];for(let s=0,r=t.count;s<r;s+=2)u0.fromBufferAttribute(t,s),d0.fromBufferAttribute(t,s+1),i[s]=s===0?0:i[s-1],i[s+1]=i[s]+u0.distanceTo(d0);e.setAttribute("lineDistance",new je(i,1))}else Be("LineSegments.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}};var sl=class extends On{constructor(e=[],t=Is,i,s,r,a,o,l,c,h){super(e,t,i,s,r,a,o,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},js=class extends On{constructor(e,t,i,s,r,a,o,l,c){super(e,t,i,s,r,a,o,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}};var As=class extends On{constructor(e,t,i=Fi,s,r,a,o=Xt,l=Xt,c,h=ts,f=1){if(h!==ts&&h!==as)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let u={width:e,height:t,depth:f};super(u,s,r,a,o,l,h,i,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new Fa(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return t.compareFunction=this.compareFunction,t}},rl=class extends As{constructor(e,t=Fi,i=Is,s,r,a=Xt,o=Xt,l,c=ts){let h={width:e,height:e,depth:1},f=[h,h,h,h,h,h];super(e,e,t,i,s,r,a,o,l,c),this.image=f,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(e){this.image=e}},al=class extends On{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}},Rs=class n extends Gt{constructor(e=1,t=1,i=1,s=1,r=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:t,depth:i,widthSegments:s,heightSegments:r,depthSegments:a};let o=this;s=Math.floor(s),r=Math.floor(r),a=Math.floor(a);let l=[],c=[],h=[],f=[],u=0,d=0;p("z","y","x",-1,-1,i,t,e,a,r,0),p("z","y","x",1,-1,i,t,-e,a,r,1),p("x","z","y",1,1,e,i,t,s,a,2),p("x","z","y",1,-1,e,i,-t,s,a,3),p("x","y","z",1,-1,e,t,i,s,r,4),p("x","y","z",-1,-1,e,t,-i,s,r,5),this.setIndex(l),this.setAttribute("position",new je(c,3)),this.setAttribute("normal",new je(h,3)),this.setAttribute("uv",new je(f,2));function p(y,g,x,b,S,_,w,v,m,M,I){let R=_/m,N=w/M,F=_/2,L=w/2,k=v/2,W=m+1,$=M+1,D=0,H=0,X=new z;for(let K=0;K<$;K++){let oe=K*N-L;for(let Te=0;Te<W;Te++){let Ye=Te*R-F;X[y]=Ye*b,X[g]=oe*S,X[x]=k,c.push(X.x,X.y,X.z),X[y]=0,X[g]=0,X[x]=v>0?1:-1,h.push(X.x,X.y,X.z),f.push(Te/m),f.push(1-K/M),D+=1}}for(let K=0;K<M;K++)for(let oe=0;oe<m;oe++){let Te=u+oe+W*K,Ye=u+oe+W*(K+1),G=u+(oe+1)+W*(K+1),ie=u+(oe+1)+W*K;l.push(Te,Ye,ie),l.push(Ye,G,ie),H+=6}o.addGroup(d,H,I),d+=H,u+=D}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}},ss=class n extends Gt{constructor(e=1,t=1,i=4,s=8,r=1){super(),this.type="CapsuleGeometry",this.parameters={radius:e,height:t,capSegments:i,radialSegments:s,heightSegments:r},t=Math.max(0,t),i=Math.max(1,Math.floor(i)),s=Math.max(3,Math.floor(s)),r=Math.max(1,Math.floor(r));let a=[],o=[],l=[],c=[],h=t/2,f=Math.PI/2*e,u=t,d=2*f+u,p=i*2+r,y=s+1,g=new z,x=new z;for(let b=0;b<=p;b++){let S=0,_=0,w=0,v=0;if(b<=i){let I=b/i,R=I*Math.PI/2;_=-h-e*Math.cos(R),w=e*Math.sin(R),v=-e*Math.cos(R),S=I*f}else if(b<=i+r){let I=(b-i)/r;_=-h+I*t,w=e,v=0,S=f+I*u}else{let I=(b-i-r)/i,R=I*Math.PI/2;_=h+e*Math.sin(R),w=e*Math.cos(R),v=e*Math.sin(R),S=f+u+I*f}let m=Math.max(0,Math.min(1,S/d)),M=0;b===0?M=-.5/s:b===p&&(M=.5/s);for(let I=0;I<=s;I++){let R=I/s,N=R*Math.PI*2,F=Math.sin(N),L=Math.cos(N);x.x=-w*L,x.y=_,x.z=w*F,o.push(x.x,x.y,x.z),g.set(-w*L,v,w*F),g.normalize(),l.push(g.x,g.y,g.z),c.push(R+M,m)}if(b>0){let I=(b-1)*y;for(let R=0;R<s;R++){let N=I+R,F=I+R+1,L=b*y+R,k=b*y+R+1;a.push(N,F,L),a.push(F,k,L)}}}this.setIndex(a),this.setAttribute("position",new je(o,3)),this.setAttribute("normal",new je(l,3)),this.setAttribute("uv",new je(c,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radius,e.height,e.capSegments,e.radialSegments,e.heightSegments)}},Cs=class n extends Gt{constructor(e=1,t=32,i=0,s=Math.PI*2){super(),this.type="CircleGeometry",this.parameters={radius:e,segments:t,thetaStart:i,thetaLength:s},t=Math.max(3,t);let r=[],a=[],o=[],l=[],c=new z,h=new xe;a.push(0,0,0),o.push(0,0,1),l.push(.5,.5);for(let f=0,u=3;f<=t;f++,u+=3){let d=i+f/t*s;c.x=e*Math.cos(d),c.y=e*Math.sin(d),a.push(c.x,c.y,c.z),o.push(0,0,1),h.x=(a[u]/e+1)/2,h.y=(a[u+1]/e+1)/2,l.push(h.x,h.y)}for(let f=1;f<=t;f++)r.push(f,f+1,0);this.setIndex(r),this.setAttribute("position",new je(a,3)),this.setAttribute("normal",new je(o,3)),this.setAttribute("uv",new je(l,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radius,e.segments,e.thetaStart,e.thetaLength)}},vn=class n extends Gt{constructor(e=1,t=1,i=1,s=32,r=1,a=!1,o=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:t,height:i,radialSegments:s,heightSegments:r,openEnded:a,thetaStart:o,thetaLength:l};let c=this;s=Math.floor(s),r=Math.floor(r);let h=[],f=[],u=[],d=[],p=0,y=[],g=i/2,x=0;b(),a===!1&&(e>0&&S(!0),t>0&&S(!1)),this.setIndex(h),this.setAttribute("position",new je(f,3)),this.setAttribute("normal",new je(u,3)),this.setAttribute("uv",new je(d,2));function b(){let _=new z,w=new z,v=0,m=(t-e)/i;for(let M=0;M<=r;M++){let I=[],R=M/r,N=R*(t-e)+e;for(let F=0;F<=s;F++){let L=F/s,k=L*l+o,W=Math.sin(k),$=Math.cos(k);w.x=N*W,w.y=-R*i+g,w.z=N*$,f.push(w.x,w.y,w.z),_.set(W,m,$).normalize(),u.push(_.x,_.y,_.z),d.push(L,1-R),I.push(p++)}y.push(I)}for(let M=0;M<s;M++)for(let I=0;I<r;I++){let R=y[I][M],N=y[I+1][M],F=y[I+1][M+1],L=y[I][M+1];(e>0||I!==0)&&(h.push(R,N,L),v+=3),(t>0||I!==r-1)&&(h.push(N,F,L),v+=3)}c.addGroup(x,v,0),x+=v}function S(_){let w=p,v=new xe,m=new z,M=0,I=_===!0?e:t,R=_===!0?1:-1;for(let F=1;F<=s;F++)f.push(0,g*R,0),u.push(0,R,0),d.push(.5,.5),p++;let N=p;for(let F=0;F<=s;F++){let k=F/s*l+o,W=Math.cos(k),$=Math.sin(k);m.x=I*$,m.y=g*R,m.z=I*W,f.push(m.x,m.y,m.z),u.push(0,R,0),v.x=W*.5+.5,v.y=$*.5*R+.5,d.push(v.x,v.y),p++}for(let F=0;F<s;F++){let L=w+F,k=N+F;_===!0?h.push(k,k+1,L):h.push(k+1,k,L),M+=3}c.addGroup(x,M,_===!0?1:2),x+=M}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},Ga=class n extends vn{constructor(e=1,t=1,i=32,s=1,r=!1,a=0,o=Math.PI*2){super(0,e,t,i,s,r,a,o),this.type="ConeGeometry",this.parameters={radius:e,height:t,radialSegments:i,heightSegments:s,openEnded:r,thetaStart:a,thetaLength:o}}static fromJSON(e){return new n(e.radius,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},yh=class n extends Gt{constructor(e=[],t=[],i=1,s=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:e,indices:t,radius:i,detail:s};let r=[],a=[];o(s),c(i),h(),this.setAttribute("position",new je(r,3)),this.setAttribute("normal",new je(r.slice(),3)),this.setAttribute("uv",new je(a,2)),s===0?this.computeVertexNormals():this.normalizeNormals();function o(b){let S=new z,_=new z,w=new z;for(let v=0;v<t.length;v+=3)d(t[v+0],S),d(t[v+1],_),d(t[v+2],w),l(S,_,w,b)}function l(b,S,_,w){let v=w+1,m=[];for(let M=0;M<=v;M++){m[M]=[];let I=b.clone().lerp(_,M/v),R=S.clone().lerp(_,M/v),N=v-M;for(let F=0;F<=N;F++)F===0&&M===v?m[M][F]=I:m[M][F]=I.clone().lerp(R,F/N)}for(let M=0;M<v;M++)for(let I=0;I<2*(v-M)-1;I++){let R=Math.floor(I/2);I%2===0?(u(m[M][R+1]),u(m[M+1][R]),u(m[M][R])):(u(m[M][R+1]),u(m[M+1][R+1]),u(m[M+1][R]))}}function c(b){let S=new z;for(let _=0;_<r.length;_+=3)S.x=r[_+0],S.y=r[_+1],S.z=r[_+2],S.normalize().multiplyScalar(b),r[_+0]=S.x,r[_+1]=S.y,r[_+2]=S.z}function h(){let b=new z;for(let S=0;S<r.length;S+=3){b.x=r[S+0],b.y=r[S+1],b.z=r[S+2];let _=g(b)/2/Math.PI+.5,w=x(b)/Math.PI+.5;a.push(_,1-w)}p(),f()}function f(){for(let b=0;b<a.length;b+=6){let S=a[b+0],_=a[b+2],w=a[b+4],v=Math.max(S,_,w),m=Math.min(S,_,w);v>.9&&m<.1&&(S<.2&&(a[b+0]+=1),_<.2&&(a[b+2]+=1),w<.2&&(a[b+4]+=1))}}function u(b){r.push(b.x,b.y,b.z)}function d(b,S){let _=b*3;S.x=e[_+0],S.y=e[_+1],S.z=e[_+2]}function p(){let b=new z,S=new z,_=new z,w=new z,v=new xe,m=new xe,M=new xe;for(let I=0,R=0;I<r.length;I+=9,R+=6){b.set(r[I+0],r[I+1],r[I+2]),S.set(r[I+3],r[I+4],r[I+5]),_.set(r[I+6],r[I+7],r[I+8]),v.set(a[R+0],a[R+1]),m.set(a[R+2],a[R+3]),M.set(a[R+4],a[R+5]),w.copy(b).add(S).add(_).divideScalar(3);let N=g(w);y(v,R+0,b,N),y(m,R+2,S,N),y(M,R+4,_,N)}}function y(b,S,_,w){w<0&&b.x===1&&(a[S]=b.x-1),_.x===0&&_.z===0&&(a[S]=w/2/Math.PI+.5)}function g(b){return Math.atan2(b.z,-b.x)}function x(b){return Math.atan2(-b.y,Math.sqrt(b.x*b.x+b.z*b.z))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.vertices,e.indices,e.radius,e.detail)}};var ni=class{constructor(){this.type="Curve",this.arcLengthDivisions=200,this.needsUpdate=!1,this.cacheArcLengths=null}getPoint(){Be("Curve: .getPoint() not implemented.")}getPointAt(e,t){let i=this.getUtoTmapping(e);return this.getPoint(i,t)}getPoints(e=5){let t=[];for(let i=0;i<=e;i++)t.push(this.getPoint(i/e));return t}getSpacedPoints(e=5){let t=[];for(let i=0;i<=e;i++)t.push(this.getPointAt(i/e));return t}getLength(){let e=this.getLengths();return e[e.length-1]}getLengths(e=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===e+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let t=[],i,s=this.getPoint(0),r=0;t.push(0);for(let a=1;a<=e;a++)i=this.getPoint(a/e),r+=i.distanceTo(s),t.push(r),s=i;return this.cacheArcLengths=t,t}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(e,t=null){let i=this.getLengths(),s=0,r=i.length,a;t?a=t:a=e*i[r-1];let o=0,l=r-1,c;for(;o<=l;)if(s=Math.floor(o+(l-o)/2),c=i[s]-a,c<0)o=s+1;else if(c>0)l=s-1;else{l=s;break}if(s=l,i[s]===a)return s/(r-1);let h=i[s],u=i[s+1]-h,d=(a-h)/u;return(s+d)/(r-1)}getTangent(e,t){let s=e-1e-4,r=e+1e-4;s<0&&(s=0),r>1&&(r=1);let a=this.getPoint(s),o=this.getPoint(r),l=t||(a.isVector2?new xe:new z);return l.copy(o).sub(a).normalize(),l}getTangentAt(e,t){let i=this.getUtoTmapping(e);return this.getTangent(i,t)}computeFrenetFrames(e,t=!1){let i=new z,s=[],r=[],a=[],o=new z,l=new mt;for(let d=0;d<=e;d++){let p=d/e;s[d]=this.getTangentAt(p,new z)}r[0]=new z,a[0]=new z;let c=Number.MAX_VALUE,h=Math.abs(s[0].x),f=Math.abs(s[0].y),u=Math.abs(s[0].z);h<=c&&(c=h,i.set(1,0,0)),f<=c&&(c=f,i.set(0,1,0)),u<=c&&i.set(0,0,1),o.crossVectors(s[0],i).normalize(),r[0].crossVectors(s[0],o),a[0].crossVectors(s[0],r[0]);for(let d=1;d<=e;d++){if(r[d]=r[d-1].clone(),a[d]=a[d-1].clone(),o.crossVectors(s[d-1],s[d]),o.length()>Number.EPSILON){o.normalize();let p=Math.acos(lt(s[d-1].dot(s[d]),-1,1));r[d].applyMatrix4(l.makeRotationAxis(o,p))}a[d].crossVectors(s[d],r[d])}if(t===!0){let d=Math.acos(lt(r[0].dot(r[e]),-1,1));d/=e,s[0].dot(o.crossVectors(r[0],r[e]))>0&&(d=-d);for(let p=1;p<=e;p++)r[p].applyMatrix4(l.makeRotationAxis(s[p],d*p)),a[p].crossVectors(s[p],r[p])}return{tangents:s,normals:r,binormals:a}}clone(){return new this.constructor().copy(this)}copy(e){return this.arcLengthDivisions=e.arcLengthDivisions,this.cacheArcLengths=null,this}toJSON(){let e={metadata:{version:4.7,type:"Curve",generator:"Curve.toJSON"}};return e.arcLengthDivisions=this.arcLengthDivisions,e.type=this.type,e}fromJSON(e){return this.arcLengthDivisions=e.arcLengthDivisions,this.cacheArcLengths=null,this}},Va=class extends ni{constructor(e=0,t=0,i=1,s=1,r=0,a=Math.PI*2,o=!1,l=0){super(),this.isEllipseCurve=!0,this.type="EllipseCurve",this.aX=e,this.aY=t,this.xRadius=i,this.yRadius=s,this.aStartAngle=r,this.aEndAngle=a,this.aClockwise=o,this.aRotation=l}getPoint(e,t=new xe){let i=t,s=Math.PI*2,r=this.aEndAngle-this.aStartAngle,a=Math.abs(r)<Number.EPSILON;for(;r<0;)r+=s;for(;r>s;)r-=s;r<Number.EPSILON&&(a?r=0:r=s),this.aClockwise===!0&&!a&&(r===s?r=-s:r=r-s);let o=this.aStartAngle+e*r,l=this.aX+this.xRadius*Math.cos(o),c=this.aY+this.yRadius*Math.sin(o);if(this.aRotation!==0){let h=Math.cos(this.aRotation),f=Math.sin(this.aRotation),u=l-this.aX,d=c-this.aY;l=u*h-d*f+this.aX,c=u*f+d*h+this.aY}return i.set(l,c)}copy(e){return super.copy(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}toJSON(){let e=super.toJSON();return e.aX=this.aX,e.aY=this.aY,e.xRadius=this.xRadius,e.yRadius=this.yRadius,e.aStartAngle=this.aStartAngle,e.aEndAngle=this.aEndAngle,e.aClockwise=this.aClockwise,e.aRotation=this.aRotation,e}fromJSON(e){return super.fromJSON(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}},_h=class extends Va{constructor(e,t,i,s,r,a){super(e,t,i,i,s,r,a),this.isArcCurve=!0,this.type="ArcCurve"}};function Vd(){let n=0,e=0,t=0,i=0;function s(r,a,o,l){n=r,e=o,t=-3*r+3*a-2*o-l,i=2*r-2*a+o+l}return{initCatmullRom:function(r,a,o,l,c){s(a,o,c*(o-r),c*(l-a))},initNonuniformCatmullRom:function(r,a,o,l,c,h,f){let u=(a-r)/c-(o-r)/(c+h)+(o-a)/h,d=(o-a)/h-(l-a)/(h+f)+(l-o)/f;u*=h,d*=h,s(a,o,u,d)},calc:function(r){let a=r*r,o=a*r;return n+e*r+t*a+i*o}}}var p0=new z,m0=new z,id=new Vd,sd=new Vd,rd=new Vd,vh=class extends ni{constructor(e=[],t=!1,i="centripetal",s=.5){super(),this.isCatmullRomCurve3=!0,this.type="CatmullRomCurve3",this.points=e,this.closed=t,this.curveType=i,this.tension=s}getPoint(e,t=new z){let i=t,s=this.points,r=s.length,a=(r-(this.closed?0:1))*e,o=Math.floor(a),l=a-o;this.closed?o+=o>0?0:(Math.floor(Math.abs(o)/r)+1)*r:l===0&&o===r-1&&(o=r-2,l=1);let c,h;this.closed||o>0?c=s[(o-1)%r]:(m0.subVectors(s[0],s[1]).add(s[0]),c=m0);let f=s[o%r],u=s[(o+1)%r];if(this.closed||o+2<r?h=s[(o+2)%r]:(p0.subVectors(s[r-1],s[r-2]).add(s[r-1]),h=p0),this.curveType==="centripetal"||this.curveType==="chordal"){let d=this.curveType==="chordal"?.5:.25,p=Math.pow(c.distanceToSquared(f),d),y=Math.pow(f.distanceToSquared(u),d),g=Math.pow(u.distanceToSquared(h),d);y<1e-4&&(y=1),p<1e-4&&(p=y),g<1e-4&&(g=y),id.initNonuniformCatmullRom(c.x,f.x,u.x,h.x,p,y,g),sd.initNonuniformCatmullRom(c.y,f.y,u.y,h.y,p,y,g),rd.initNonuniformCatmullRom(c.z,f.z,u.z,h.z,p,y,g)}else this.curveType==="catmullrom"&&(id.initCatmullRom(c.x,f.x,u.x,h.x,this.tension),sd.initCatmullRom(c.y,f.y,u.y,h.y,this.tension),rd.initCatmullRom(c.z,f.z,u.z,h.z,this.tension));return i.set(id.calc(l),sd.calc(l),rd.calc(l)),i}copy(e){super.copy(e),this.points=[];for(let t=0,i=e.points.length;t<i;t++){let s=e.points[t];this.points.push(s.clone())}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,i=this.points.length;t<i;t++){let s=this.points[t];e.points.push(s.toArray())}return e.closed=this.closed,e.curveType=this.curveType,e.tension=this.tension,e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,i=e.points.length;t<i;t++){let s=e.points[t];this.points.push(new z().fromArray(s))}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}};function g0(n,e,t,i,s){let r=(i-e)*.5,a=(s-t)*.5,o=n*n,l=n*o;return(2*t-2*i+r+a)*l+(-3*t+3*i-2*r-a)*o+r*n+t}function py(n,e){let t=1-n;return t*t*e}function my(n,e){return 2*(1-n)*n*e}function gy(n,e){return n*n*e}function qo(n,e,t,i){return py(n,e)+my(n,t)+gy(n,i)}function xy(n,e){let t=1-n;return t*t*t*e}function yy(n,e){let t=1-n;return 3*t*t*n*e}function _y(n,e){return 3*(1-n)*n*n*e}function vy(n,e){return n*n*n*e}function Yo(n,e,t,i,s){return xy(n,e)+yy(n,t)+_y(n,i)+vy(n,s)}var ol=class extends ni{constructor(e=new xe,t=new xe,i=new xe,s=new xe){super(),this.isCubicBezierCurve=!0,this.type="CubicBezierCurve",this.v0=e,this.v1=t,this.v2=i,this.v3=s}getPoint(e,t=new xe){let i=t,s=this.v0,r=this.v1,a=this.v2,o=this.v3;return i.set(Yo(e,s.x,r.x,a.x,o.x),Yo(e,s.y,r.y,a.y,o.y)),i}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},bh=class extends ni{constructor(e=new z,t=new z,i=new z,s=new z){super(),this.isCubicBezierCurve3=!0,this.type="CubicBezierCurve3",this.v0=e,this.v1=t,this.v2=i,this.v3=s}getPoint(e,t=new z){let i=t,s=this.v0,r=this.v1,a=this.v2,o=this.v3;return i.set(Yo(e,s.x,r.x,a.x,o.x),Yo(e,s.y,r.y,a.y,o.y),Yo(e,s.z,r.z,a.z,o.z)),i}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},ll=class extends ni{constructor(e=new xe,t=new xe){super(),this.isLineCurve=!0,this.type="LineCurve",this.v1=e,this.v2=t}getPoint(e,t=new xe){let i=t;return e===1?i.copy(this.v2):(i.copy(this.v2).sub(this.v1),i.multiplyScalar(e).add(this.v1)),i}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new xe){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Mh=class extends ni{constructor(e=new z,t=new z){super(),this.isLineCurve3=!0,this.type="LineCurve3",this.v1=e,this.v2=t}getPoint(e,t=new z){let i=t;return e===1?i.copy(this.v2):(i.copy(this.v2).sub(this.v1),i.multiplyScalar(e).add(this.v1)),i}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new z){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},cl=class extends ni{constructor(e=new xe,t=new xe,i=new xe){super(),this.isQuadraticBezierCurve=!0,this.type="QuadraticBezierCurve",this.v0=e,this.v1=t,this.v2=i}getPoint(e,t=new xe){let i=t,s=this.v0,r=this.v1,a=this.v2;return i.set(qo(e,s.x,r.x,a.x),qo(e,s.y,r.y,a.y)),i}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},wh=class extends ni{constructor(e=new z,t=new z,i=new z){super(),this.isQuadraticBezierCurve3=!0,this.type="QuadraticBezierCurve3",this.v0=e,this.v1=t,this.v2=i}getPoint(e,t=new z){let i=t,s=this.v0,r=this.v1,a=this.v2;return i.set(qo(e,s.x,r.x,a.x),qo(e,s.y,r.y,a.y),qo(e,s.z,r.z,a.z)),i}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},hl=class extends ni{constructor(e=[]){super(),this.isSplineCurve=!0,this.type="SplineCurve",this.points=e}getPoint(e,t=new xe){let i=t,s=this.points,r=(s.length-1)*e,a=Math.floor(r),o=r-a,l=s[a===0?a:a-1],c=s[a],h=s[a>s.length-2?s.length-1:a+1],f=s[a>s.length-3?s.length-1:a+2];return i.set(g0(o,l.x,c.x,h.x,f.x),g0(o,l.y,c.y,h.y,f.y)),i}copy(e){super.copy(e),this.points=[];for(let t=0,i=e.points.length;t<i;t++){let s=e.points[t];this.points.push(s.clone())}return this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,i=this.points.length;t<i;t++){let s=this.points[t];e.points.push(s.toArray())}return e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,i=e.points.length;t<i;t++){let s=e.points[t];this.points.push(new xe().fromArray(s))}return this}},x0=Object.freeze({__proto__:null,ArcCurve:_h,CatmullRomCurve3:vh,CubicBezierCurve:ol,CubicBezierCurve3:bh,EllipseCurve:Va,LineCurve:ll,LineCurve3:Mh,QuadraticBezierCurve:cl,QuadraticBezierCurve3:wh,SplineCurve:hl}),Sh=class extends ni{constructor(){super(),this.type="CurvePath",this.curves=[],this.autoClose=!1,this.cacheLengths=null}add(e){this.curves.push(e)}closePath(){let e=this.curves[0].getPoint(0),t=this.curves[this.curves.length-1].getPoint(1);if(!e.equals(t)){let i=e.isVector2===!0?"LineCurve":"LineCurve3";this.curves.push(new x0[i](t,e))}return this}getPoint(e,t){let i=e*this.getLength(),s=this.getCurveLengths(),r=0;for(;r<s.length;){if(s[r]>=i){let a=s[r]-i,o=this.curves[r],l=o.getLength(),c=l===0?0:1-a/l;return o.getPointAt(c,t)}r++}return null}getLength(){let e=this.getCurveLengths();return e[e.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let e=[],t=0;for(let i=0,s=this.curves.length;i<s;i++)t+=this.curves[i].getLength(),e.push(t);return this.cacheLengths=e,e}getSpacedPoints(e=40){let t=[];for(let i=0;i<=e;i++)t.push(this.getPoint(i/e));return this.autoClose&&t.push(t[0]),t}getPoints(e=12){let t=[],i;for(let s=0,r=this.curves;s<r.length;s++){let a=r[s],o=a.isEllipseCurve?e*2:a.isLineCurve||a.isLineCurve3?1:a.isSplineCurve?e*a.points.length:e,l=a.getPoints(o);for(let c=0;c<l.length;c++){let h=l[c];i&&i.equals(h)||(t.push(h),i=h)}}return this.autoClose&&t.length>1&&!t[t.length-1].equals(t[0])&&t.push(t[0]),t}copy(e){super.copy(e),this.curves=[];for(let t=0,i=e.curves.length;t<i;t++){let s=e.curves[t];this.curves.push(s.clone())}return this.autoClose=e.autoClose,this.cacheLengths=null,this}toJSON(){let e=super.toJSON();e.autoClose=this.autoClose,e.curves=[];for(let t=0,i=this.curves.length;t<i;t++){let s=this.curves[t];e.curves.push(s.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.autoClose=e.autoClose,this.curves=[];for(let t=0,i=e.curves.length;t<i;t++){let s=e.curves[t];this.curves.push(new x0[s.type]().fromJSON(s))}return this.cacheLengths=null,this}},fl=class extends Sh{constructor(e){super(),this.type="Path",this.currentPoint=new xe,e&&this.setFromPoints(e)}setFromPoints(e){this.moveTo(e[0].x,e[0].y);for(let t=1,i=e.length;t<i;t++)this.lineTo(e[t].x,e[t].y);return this}moveTo(e,t){return this.currentPoint.set(e,t),this}lineTo(e,t){let i=new ll(this.currentPoint.clone(),new xe(e,t));return this.curves.push(i),this.currentPoint.set(e,t),this}quadraticCurveTo(e,t,i,s){let r=new cl(this.currentPoint.clone(),new xe(e,t),new xe(i,s));return this.curves.push(r),this.currentPoint.set(i,s),this}bezierCurveTo(e,t,i,s,r,a){let o=new ol(this.currentPoint.clone(),new xe(e,t),new xe(i,s),new xe(r,a));return this.curves.push(o),this.currentPoint.set(r,a),this}splineThru(e){let t=[this.currentPoint.clone()].concat(e),i=new hl(t);return this.curves.push(i),this.currentPoint.copy(e[e.length-1]),this}arc(e,t,i,s,r,a){let o=this.currentPoint.x,l=this.currentPoint.y;return this.absarc(e+o,t+l,i,s,r,a),this}absarc(e,t,i,s,r,a){return this.absellipse(e,t,i,i,s,r,a),this}ellipse(e,t,i,s,r,a,o,l){let c=this.currentPoint.x,h=this.currentPoint.y;return this.absellipse(e+c,t+h,i,s,r,a,o,l),this}absellipse(e,t,i,s,r,a,o,l){let c=new Va(e,t,i,s,r,a,o,l);if(this.curves.length>0){let f=c.getPoint(0);f.equals(this.currentPoint)||this.lineTo(f.x,f.y)}this.curves.push(c);let h=c.getPoint(1);return this.currentPoint.copy(h),this}copy(e){return super.copy(e),this.currentPoint.copy(e.currentPoint),this}toJSON(){let e=super.toJSON();return e.currentPoint=this.currentPoint.toArray(),e}fromJSON(e){return super.fromJSON(e),this.currentPoint.fromArray(e.currentPoint),this}},Dr=class extends fl{constructor(e){super(e),this.uuid=eo(),this.type="Shape",this.holes=[]}getPointsHoles(e){let t=[];for(let i=0,s=this.holes.length;i<s;i++)t[i]=this.holes[i].getPoints(e);return t}extractPoints(e){return{shape:this.getPoints(e),holes:this.getPointsHoles(e)}}copy(e){super.copy(e),this.holes=[];for(let t=0,i=e.holes.length;t<i;t++){let s=e.holes[t];this.holes.push(s.clone())}return this}toJSON(){let e=super.toJSON();e.uuid=this.uuid,e.holes=[];for(let t=0,i=this.holes.length;t<i;t++){let s=this.holes[t];e.holes.push(s.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.uuid=e.uuid,this.holes=[];for(let t=0,i=e.holes.length;t<i;t++){let s=e.holes[t];this.holes.push(new fl().fromJSON(s))}return this}};function by(n,e,t=2){let i=e&&e.length,s=i?e[0]*t:n.length,r=ug(n,0,s,t,!0),a=[];if(!r||r.next===r.prev)return a;let o,l,c;if(i&&(r=Ey(n,e,r,t)),n.length>80*t){o=n[0],l=n[1];let h=o,f=l;for(let u=t;u<s;u+=t){let d=n[u],p=n[u+1];d<o&&(o=d),p<l&&(l=p),d>h&&(h=d),p>f&&(f=p)}c=Math.max(h-o,f-l),c=c!==0?32767/c:0}return ul(r,a,t,o,l,c,0),a}function ug(n,e,t,i,s){let r;if(s===Oy(n,e,t,i)>0)for(let a=e;a<t;a+=i)r=y0(a/i|0,n[a],n[a+1],r);else for(let a=t-i;a>=e;a-=i)r=y0(a/i|0,n[a],n[a+1],r);return r&&Wa(r,r.next)&&(pl(r),r=r.next),r}function Ur(n,e){if(!n)return n;e||(e=n);let t=n,i;do if(i=!1,!t.steiner&&(Wa(t,t.next)||$t(t.prev,t,t.next)===0)){if(pl(t),t=e=t.prev,t===t.next)break;i=!0}else t=t.next;while(i||t!==e);return e}function ul(n,e,t,i,s,r,a){if(!n)return;!a&&r&&Py(n,i,s,r);let o=n;for(;n.prev!==n.next;){let l=n.prev,c=n.next;if(r?wy(n,i,s,r):My(n)){e.push(l.i,n.i,c.i),pl(n),n=c.next,o=c.next;continue}if(n=c,n===o){a?a===1?(n=Sy(Ur(n),e),ul(n,e,t,i,s,r,2)):a===2&&Ty(n,e,t,i,s,r):ul(Ur(n),e,t,i,s,r,1);break}}}function My(n){let e=n.prev,t=n,i=n.next;if($t(e,t,i)>=0)return!1;let s=e.x,r=t.x,a=i.x,o=e.y,l=t.y,c=i.y,h=Math.min(s,r,a),f=Math.min(o,l,c),u=Math.max(s,r,a),d=Math.max(o,l,c),p=i.next;for(;p!==e;){if(p.x>=h&&p.x<=u&&p.y>=f&&p.y<=d&&Xo(s,o,r,l,a,c,p.x,p.y)&&$t(p.prev,p,p.next)>=0)return!1;p=p.next}return!0}function wy(n,e,t,i){let s=n.prev,r=n,a=n.next;if($t(s,r,a)>=0)return!1;let o=s.x,l=r.x,c=a.x,h=s.y,f=r.y,u=a.y,d=Math.min(o,l,c),p=Math.min(h,f,u),y=Math.max(o,l,c),g=Math.max(h,f,u),x=fd(d,p,e,t,i),b=fd(y,g,e,t,i),S=n.prevZ,_=n.nextZ;for(;S&&S.z>=x&&_&&_.z<=b;){if(S.x>=d&&S.x<=y&&S.y>=p&&S.y<=g&&S!==s&&S!==a&&Xo(o,h,l,f,c,u,S.x,S.y)&&$t(S.prev,S,S.next)>=0||(S=S.prevZ,_.x>=d&&_.x<=y&&_.y>=p&&_.y<=g&&_!==s&&_!==a&&Xo(o,h,l,f,c,u,_.x,_.y)&&$t(_.prev,_,_.next)>=0))return!1;_=_.nextZ}for(;S&&S.z>=x;){if(S.x>=d&&S.x<=y&&S.y>=p&&S.y<=g&&S!==s&&S!==a&&Xo(o,h,l,f,c,u,S.x,S.y)&&$t(S.prev,S,S.next)>=0)return!1;S=S.prevZ}for(;_&&_.z<=b;){if(_.x>=d&&_.x<=y&&_.y>=p&&_.y<=g&&_!==s&&_!==a&&Xo(o,h,l,f,c,u,_.x,_.y)&&$t(_.prev,_,_.next)>=0)return!1;_=_.nextZ}return!0}function Sy(n,e){let t=n;do{let i=t.prev,s=t.next.next;!Wa(i,s)&&pg(i,t,t.next,s)&&dl(i,s)&&dl(s,i)&&(e.push(i.i,t.i,s.i),pl(t),pl(t.next),t=n=s),t=t.next}while(t!==n);return Ur(t)}function Ty(n,e,t,i,s,r){let a=n;do{let o=a.next.next;for(;o!==a.prev;){if(a.i!==o.i&&Dy(a,o)){let l=mg(a,o);a=Ur(a,a.next),l=Ur(l,l.next),ul(a,e,t,i,s,r,0),ul(l,e,t,i,s,r,0);return}o=o.next}a=a.next}while(a!==n)}function Ey(n,e,t,i){let s=[];for(let r=0,a=e.length;r<a;r++){let o=e[r]*i,l=r<a-1?e[r+1]*i:n.length,c=ug(n,o,l,i,!1);c===c.next&&(c.steiner=!0),s.push(Ny(c))}s.sort(Ay);for(let r=0;r<s.length;r++)t=Ry(s[r],t);return t}function Ay(n,e){let t=n.x-e.x;if(t===0&&(t=n.y-e.y,t===0)){let i=(n.next.y-n.y)/(n.next.x-n.x),s=(e.next.y-e.y)/(e.next.x-e.x);t=i-s}return t}function Ry(n,e){let t=Cy(n,e);if(!t)return e;let i=mg(t,n);return Ur(i,i.next),Ur(t,t.next)}function Cy(n,e){let t=e,i=n.x,s=n.y,r=-1/0,a;if(Wa(n,t))return t;do{if(Wa(n,t.next))return t.next;if(s<=t.y&&s>=t.next.y&&t.next.y!==t.y){let f=t.x+(s-t.y)*(t.next.x-t.x)/(t.next.y-t.y);if(f<=i&&f>r&&(r=f,a=t.x<t.next.x?t:t.next,f===i))return a}t=t.next}while(t!==e);if(!a)return null;let o=a,l=a.x,c=a.y,h=1/0;t=a;do{if(i>=t.x&&t.x>=l&&i!==t.x&&dg(s<c?i:r,s,l,c,s<c?r:i,s,t.x,t.y)){let f=Math.abs(s-t.y)/(i-t.x);dl(t,n)&&(f<h||f===h&&(t.x>a.x||t.x===a.x&&Iy(a,t)))&&(a=t,h=f)}t=t.next}while(t!==o);return a}function Iy(n,e){return $t(n.prev,n,e.prev)<0&&$t(e.next,n,n.next)<0}function Py(n,e,t,i){let s=n;do s.z===0&&(s.z=fd(s.x,s.y,e,t,i)),s.prevZ=s.prev,s.nextZ=s.next,s=s.next;while(s!==n);s.prevZ.nextZ=null,s.prevZ=null,Ly(s)}function Ly(n){let e,t=1;do{let i=n,s;n=null;let r=null;for(e=0;i;){e++;let a=i,o=0;for(let c=0;c<t&&(o++,a=a.nextZ,!!a);c++);let l=t;for(;o>0||l>0&&a;)o!==0&&(l===0||!a||i.z<=a.z)?(s=i,i=i.nextZ,o--):(s=a,a=a.nextZ,l--),r?r.nextZ=s:n=s,s.prevZ=r,r=s;i=a}r.nextZ=null,t*=2}while(e>1);return n}function fd(n,e,t,i,s){return n=(n-t)*s|0,e=(e-i)*s|0,n=(n|n<<8)&16711935,n=(n|n<<4)&252645135,n=(n|n<<2)&858993459,n=(n|n<<1)&1431655765,e=(e|e<<8)&16711935,e=(e|e<<4)&252645135,e=(e|e<<2)&858993459,e=(e|e<<1)&1431655765,n|e<<1}function Ny(n){let e=n,t=n;do(e.x<t.x||e.x===t.x&&e.y<t.y)&&(t=e),e=e.next;while(e!==n);return t}function dg(n,e,t,i,s,r,a,o){return(s-a)*(e-o)>=(n-a)*(r-o)&&(n-a)*(i-o)>=(t-a)*(e-o)&&(t-a)*(r-o)>=(s-a)*(i-o)}function Xo(n,e,t,i,s,r,a,o){return!(n===a&&e===o)&&dg(n,e,t,i,s,r,a,o)}function Dy(n,e){return n.next.i!==e.i&&n.prev.i!==e.i&&!Uy(n,e)&&(dl(n,e)&&dl(e,n)&&Fy(n,e)&&($t(n.prev,n,e.prev)||$t(n,e.prev,e))||Wa(n,e)&&$t(n.prev,n,n.next)>0&&$t(e.prev,e,e.next)>0)}function $t(n,e,t){return(e.y-n.y)*(t.x-e.x)-(e.x-n.x)*(t.y-e.y)}function Wa(n,e){return n.x===e.x&&n.y===e.y}function pg(n,e,t,i){let s=qc($t(n,e,t)),r=qc($t(n,e,i)),a=qc($t(t,i,n)),o=qc($t(t,i,e));return!!(s!==r&&a!==o||s===0&&Xc(n,t,e)||r===0&&Xc(n,i,e)||a===0&&Xc(t,n,i)||o===0&&Xc(t,e,i))}function Xc(n,e,t){return e.x<=Math.max(n.x,t.x)&&e.x>=Math.min(n.x,t.x)&&e.y<=Math.max(n.y,t.y)&&e.y>=Math.min(n.y,t.y)}function qc(n){return n>0?1:n<0?-1:0}function Uy(n,e){let t=n;do{if(t.i!==n.i&&t.next.i!==n.i&&t.i!==e.i&&t.next.i!==e.i&&pg(t,t.next,n,e))return!0;t=t.next}while(t!==n);return!1}function dl(n,e){return $t(n.prev,n,n.next)<0?$t(n,e,n.next)>=0&&$t(n,n.prev,e)>=0:$t(n,e,n.prev)<0||$t(n,n.next,e)<0}function Fy(n,e){let t=n,i=!1,s=(n.x+e.x)/2,r=(n.y+e.y)/2;do t.y>r!=t.next.y>r&&t.next.y!==t.y&&s<(t.next.x-t.x)*(r-t.y)/(t.next.y-t.y)+t.x&&(i=!i),t=t.next;while(t!==n);return i}function mg(n,e){let t=ud(n.i,n.x,n.y),i=ud(e.i,e.x,e.y),s=n.next,r=e.prev;return n.next=e,e.prev=n,t.next=s,s.prev=t,i.next=t,t.prev=i,r.next=i,i.prev=r,i}function y0(n,e,t,i){let s=ud(n,e,t);return i?(s.next=i.next,s.prev=i,i.next.prev=s,i.next=s):(s.prev=s,s.next=s),s}function pl(n){n.next.prev=n.prev,n.prev.next=n.next,n.prevZ&&(n.prevZ.nextZ=n.nextZ),n.nextZ&&(n.nextZ.prevZ=n.prevZ)}function ud(n,e,t){return{i:n,x:e,y:t,prev:null,next:null,z:0,prevZ:null,nextZ:null,steiner:!1}}function Oy(n,e,t,i){let s=0;for(let r=e,a=t-i;r<t;r+=i)s+=(n[a]-n[r])*(n[r+1]+n[a+1]),a=r;return s}var dd=class{static triangulate(e,t,i=2){return by(e,t,i)}},Pa=class n{static area(e){let t=e.length,i=0;for(let s=t-1,r=0;r<t;s=r++)i+=e[s].x*e[r].y-e[r].x*e[s].y;return i*.5}static isClockWise(e){return n.area(e)<0}static triangulateShape(e,t){let i=[],s=[],r=[];_0(e),v0(i,e);let a=e.length;t.forEach(_0);for(let l=0;l<t.length;l++)s.push(a),a+=t[l].length,v0(i,t[l]);let o=dd.triangulate(i,s);for(let l=0;l<o.length;l+=3)r.push(o.slice(l,l+3));return r}};function _0(n){let e=n.length;e>2&&n[e-1].equals(n[0])&&n.pop()}function v0(n,e){for(let t=0;t<e.length;t++)n.push(e[t].x),n.push(e[t].y)}var Fr=class n extends yh{constructor(e=1,t=0){let i=(1+Math.sqrt(5))/2,s=[-1,i,0,1,i,0,-1,-i,0,1,-i,0,0,-1,i,0,1,i,0,-1,-i,0,1,-i,i,0,-1,i,0,1,-i,0,-1,-i,0,1],r=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];super(s,r,e,t),this.type="IcosahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new n(e.radius,e.detail)}},ml=class n extends Gt{constructor(e=[new xe(0,-.5),new xe(.5,0),new xe(0,.5)],t=12,i=0,s=Math.PI*2){super(),this.type="LatheGeometry",this.parameters={points:e,segments:t,phiStart:i,phiLength:s},t=Math.floor(t),s=lt(s,0,Math.PI*2);let r=[],a=[],o=[],l=[],c=[],h=1/t,f=new z,u=new xe,d=new z,p=new z,y=new z,g=0,x=0;for(let b=0;b<=e.length-1;b++)switch(b){case 0:g=e[b+1].x-e[b].x,x=e[b+1].y-e[b].y,d.x=x*1,d.y=-g,d.z=x*0,y.copy(d),d.normalize(),l.push(d.x,d.y,d.z);break;case e.length-1:y.normalize(),l.push(y.x,y.y,y.z);break;default:g=e[b+1].x-e[b].x,x=e[b+1].y-e[b].y,d.x=x*1,d.y=-g,d.z=x*0,p.copy(d),d.x+=y.x,d.y+=y.y,d.z+=y.z,d.normalize(),l.push(d.x,d.y,d.z),y.copy(p)}for(let b=0;b<=t;b++){let S=i+b*h*s,_=Math.sin(S),w=Math.cos(S);for(let v=0;v<=e.length-1;v++){f.x=e[v].x*_,f.y=e[v].y,f.z=e[v].x*w,a.push(f.x,f.y,f.z),u.x=b/t,u.y=v/(e.length-1),o.push(u.x,u.y);let m=l[3*v+0]*_,M=l[3*v+1],I=l[3*v+0]*w;c.push(m,M,I)}}for(let b=0;b<t;b++)for(let S=0;S<e.length-1;S++){let _=S+b*e.length,w=_,v=_+e.length,m=_+e.length+1,M=_+1;r.push(w,v,M),r.push(m,M,v)}this.setIndex(r),this.setAttribute("position",new je(a,3)),this.setAttribute("uv",new je(o,2)),this.setAttribute("normal",new je(c,3))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.points,e.segments,e.phiStart,e.phiLength)}};var vi=class n extends Gt{constructor(e=1,t=1,i=1,s=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:t,widthSegments:i,heightSegments:s};let r=e/2,a=t/2,o=Math.floor(i),l=Math.floor(s),c=o+1,h=l+1,f=e/o,u=t/l,d=[],p=[],y=[],g=[];for(let x=0;x<h;x++){let b=x*u-a;for(let S=0;S<c;S++){let _=S*f-r;p.push(_,-b,0),y.push(0,0,1),g.push(S/o),g.push(1-x/l)}}for(let x=0;x<l;x++)for(let b=0;b<o;b++){let S=b+c*x,_=b+c*(x+1),w=b+1+c*(x+1),v=b+1+c*x;d.push(S,_,v),d.push(_,w,v)}this.setIndex(d),this.setAttribute("position",new je(p,3)),this.setAttribute("normal",new je(y,3)),this.setAttribute("uv",new je(g,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.width,e.height,e.widthSegments,e.heightSegments)}},bi=class n extends Gt{constructor(e=.5,t=1,i=32,s=1,r=0,a=Math.PI*2){super(),this.type="RingGeometry",this.parameters={innerRadius:e,outerRadius:t,thetaSegments:i,phiSegments:s,thetaStart:r,thetaLength:a},i=Math.max(3,i),s=Math.max(1,s);let o=[],l=[],c=[],h=[],f=e,u=(t-e)/s,d=new z,p=new xe;for(let y=0;y<=s;y++){for(let g=0;g<=i;g++){let x=r+g/i*a;d.x=f*Math.cos(x),d.y=f*Math.sin(x),l.push(d.x,d.y,d.z),c.push(0,0,1),p.x=(d.x/t+1)/2,p.y=(d.y/t+1)/2,h.push(p.x,p.y)}f+=u}for(let y=0;y<s;y++){let g=y*(i+1);for(let x=0;x<i;x++){let b=x+g,S=b,_=b+i+1,w=b+i+2,v=b+1;o.push(S,_,v),o.push(_,w,v)}}this.setIndex(o),this.setAttribute("position",new je(l,3)),this.setAttribute("normal",new je(c,3)),this.setAttribute("uv",new je(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.innerRadius,e.outerRadius,e.thetaSegments,e.phiSegments,e.thetaStart,e.thetaLength)}},$a=class n extends Gt{constructor(e=new Dr([new xe(0,.5),new xe(-.5,-.5),new xe(.5,-.5)]),t=12){super(),this.type="ShapeGeometry",this.parameters={shapes:e,curveSegments:t};let i=[],s=[],r=[],a=[],o=0,l=0;if(Array.isArray(e)===!1)c(e);else for(let h=0;h<e.length;h++)c(e[h]),this.addGroup(o,l,h),o+=l,l=0;this.setIndex(i),this.setAttribute("position",new je(s,3)),this.setAttribute("normal",new je(r,3)),this.setAttribute("uv",new je(a,2));function c(h){let f=s.length/3,u=h.extractPoints(t),d=u.shape,p=u.holes;Pa.isClockWise(d)===!1&&(d=d.reverse());for(let g=0,x=p.length;g<x;g++){let b=p[g];Pa.isClockWise(b)===!0&&(p[g]=b.reverse())}let y=Pa.triangulateShape(d,p);for(let g=0,x=p.length;g<x;g++){let b=p[g];d=d.concat(b)}for(let g=0,x=d.length;g<x;g++){let b=d[g];s.push(b.x,b.y,0),r.push(0,0,1),a.push(b.x,b.y)}for(let g=0,x=y.length;g<x;g++){let b=y[g],S=b[0]+f,_=b[1]+f,w=b[2]+f;i.push(S,_,w),l+=3}}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON(),t=this.parameters.shapes;return zy(t,e)}static fromJSON(e,t){let i=[];for(let s=0,r=e.shapes.length;s<r;s++){let a=t[e.shapes[s]];i.push(a)}return new n(i,e.curveSegments)}};function zy(n,e){if(e.shapes=[],Array.isArray(n))for(let t=0,i=n.length;t<i;t++){let s=n[t];e.shapes.push(s.uuid)}else e.shapes.push(n.uuid);return e}var Vt=class n extends Gt{constructor(e=1,t=32,i=16,s=0,r=Math.PI*2,a=0,o=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:e,widthSegments:t,heightSegments:i,phiStart:s,phiLength:r,thetaStart:a,thetaLength:o},t=Math.max(3,Math.floor(t)),i=Math.max(2,Math.floor(i));let l=Math.min(a+o,Math.PI),c=0,h=[],f=new z,u=new z,d=[],p=[],y=[],g=[];for(let x=0;x<=i;x++){let b=[],S=x/i,_=a+S*o,w=e*Math.cos(_),v=Math.sqrt(e*e-w*w),m=0;x===0&&a===0?m=.5/t:x===i&&l===Math.PI&&(m=-.5/t);for(let M=0;M<=t;M++){let I=M/t,R=s+I*r;f.x=-v*Math.cos(R),f.y=w,f.z=v*Math.sin(R),p.push(f.x,f.y,f.z),u.copy(f).normalize(),y.push(u.x,u.y,u.z),g.push(I+m,1-S),b.push(c++)}h.push(b)}for(let x=0;x<i;x++)for(let b=0;b<t;b++){let S=h[x][b+1],_=h[x][b],w=h[x+1][b],v=h[x+1][b+1];(x!==0||a>0)&&d.push(S,_,v),(x!==i-1||l<Math.PI)&&d.push(_,w,v)}this.setIndex(d),this.setAttribute("position",new je(p,3)),this.setAttribute("normal",new je(y,3)),this.setAttribute("uv",new je(g,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radius,e.widthSegments,e.heightSegments,e.phiStart,e.phiLength,e.thetaStart,e.thetaLength)}};var Cn=class n extends Gt{constructor(e=1,t=.4,i=12,s=48,r=Math.PI*2,a=0,o=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:e,tube:t,radialSegments:i,tubularSegments:s,arc:r,thetaStart:a,thetaLength:o},i=Math.floor(i),s=Math.floor(s);let l=[],c=[],h=[],f=[],u=new z,d=new z,p=new z;for(let y=0;y<=i;y++){let g=a+y/i*o;for(let x=0;x<=s;x++){let b=x/s*r;d.x=(e+t*Math.cos(g))*Math.cos(b),d.y=(e+t*Math.cos(g))*Math.sin(b),d.z=t*Math.sin(g),c.push(d.x,d.y,d.z),u.x=e*Math.cos(b),u.y=e*Math.sin(b),p.subVectors(d,u).normalize(),h.push(p.x,p.y,p.z),f.push(x/s),f.push(y/i)}}for(let y=1;y<=i;y++)for(let g=1;g<=s;g++){let x=(s+1)*y+g-1,b=(s+1)*(y-1)+g-1,S=(s+1)*(y-1)+g,_=(s+1)*y+g;l.push(x,b,_),l.push(b,S,_)}this.setIndex(l),this.setAttribute("position",new je(c,3)),this.setAttribute("normal",new je(h,3)),this.setAttribute("uv",new je(f,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radius,e.tube,e.radialSegments,e.tubularSegments,e.arc,e.thetaStart,e.thetaLength)}};function Gr(n){let e={};for(let t in n){e[t]={};for(let i in n[t]){let s=n[t][i];if(b0(s))s.isRenderTargetTexture?(Be("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][i]=null):e[t][i]=s.clone();else if(Array.isArray(s))if(b0(s[0])){let r=[];for(let a=0,o=s.length;a<o;a++)r[a]=s[a].clone();e[t][i]=r}else e[t][i]=s.slice();else e[t][i]=s}}return e}function In(n){let e={};for(let t=0;t<n.length;t++){let i=Gr(n[t]);for(let s in i)e[s]=i[s]}return e}function b0(n){return n&&(n.isColor||n.isMatrix3||n.isMatrix4||n.isVector2||n.isVector3||n.isVector4||n.isTexture||n.isQuaternion)}function By(n){let e=[];for(let t=0;t<n.length;t++)e.push(n[t].clone());return e}function Wd(n){let e=n.getRenderTarget();return e===null?n.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:pt.workingColorSpace}var gg={clone:Gr,merge:In},ky=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,Hy=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,ii=class extends Es{constructor(e){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=ky,this.fragmentShader=Hy,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=Gr(e.uniforms),this.uniformsGroups=By(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.linewidth=e.linewidth,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this.defaultAttributeValues=Object.assign({},e.defaultAttributeValues),this.index0AttributeName=e.index0AttributeName,this.uniformsNeedUpdate=e.uniformsNeedUpdate,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let s in this.uniforms){let a=this.uniforms[s].value;a&&a.isTexture?t.uniforms[s]={type:"t",value:a.toJSON(e).uuid}:a&&a.isColor?t.uniforms[s]={type:"c",value:a.getHex()}:a&&a.isVector2?t.uniforms[s]={type:"v2",value:a.toArray()}:a&&a.isVector3?t.uniforms[s]={type:"v3",value:a.toArray()}:a&&a.isVector4?t.uniforms[s]={type:"v4",value:a.toArray()}:a&&a.isMatrix3?t.uniforms[s]={type:"m3",value:a.toArray()}:a&&a.isMatrix4?t.uniforms[s]={type:"m4",value:a.toArray()}:t.uniforms[s]={value:a}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let i={};for(let s in this.extensions)this.extensions[s]===!0&&(i[s]=!0);return Object.keys(i).length>0&&(t.extensions=i),t}fromJSON(e,t){if(super.fromJSON(e,t),e.uniforms!==void 0)for(let i in e.uniforms){let s=e.uniforms[i];switch(this.uniforms[i]={},s.type){case"t":this.uniforms[i].value=t[s.value]||null;break;case"c":this.uniforms[i].value=new Fe().setHex(s.value);break;case"v2":this.uniforms[i].value=new xe().fromArray(s.value);break;case"v3":this.uniforms[i].value=new z().fromArray(s.value);break;case"v4":this.uniforms[i].value=new Pt().fromArray(s.value);break;case"m3":this.uniforms[i].value=new Ze().fromArray(s.value);break;case"m4":this.uniforms[i].value=new mt().fromArray(s.value);break;default:this.uniforms[i].value=s.value}}if(e.defines!==void 0&&(this.defines=e.defines),e.vertexShader!==void 0&&(this.vertexShader=e.vertexShader),e.fragmentShader!==void 0&&(this.fragmentShader=e.fragmentShader),e.glslVersion!==void 0&&(this.glslVersion=e.glslVersion),e.extensions!==void 0)for(let i in e.extensions)this.extensions[i]=e.extensions[i];return e.lights!==void 0&&(this.lights=e.lights),e.clipping!==void 0&&(this.clipping=e.clipping),this}},Th=class extends ii{constructor(e){super(e),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}},Bn=class extends Es{constructor(e){super(),this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new Fe(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Fe(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Af,this.normalScale=new xe(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Wn,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={STANDARD:""},this.color.copy(e.color),this.roughness=e.roughness,this.metalness=e.metalness,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.roughnessMap=e.roughnessMap,this.metalnessMap=e.metalnessMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.envMapIntensity=e.envMapIntensity,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}};var Eh=class extends Es{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=j0,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},Ah=class extends Es{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}};function Aa(n,e){return!n||n.constructor===e?n:typeof e.BYTES_PER_ELEMENT=="number"?new e(n):Array.prototype.slice.call(n)}function Yc(n){return n!==void 0&&n.inTangents!==void 0&&n.outTangents!==void 0}var Qs=class{constructor(e,t,i,s){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=s!==void 0?s:new t.constructor(i),this.sampleValues=t,this.valueSize=i,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,i=this._cachedIndex,s=t[i],r=t[i-1];n:{e:{let a;t:{i:if(!(e<s)){for(let o=i+2;;){if(s===void 0){if(e<r)break i;return i=t.length,this._cachedIndex=i,this.copySampleValue_(i-1)}if(i===o)break;if(r=s,s=t[++i],e<s)break e}a=t.length;break t}if(!(e>=r)){let o=t[1];e<o&&(i=2,r=o);for(let l=i-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===l)break;if(s=r,r=t[--i-1],e>=r)break e}a=i,i=0;break t}break n}for(;i<a;){let o=i+a>>>1;e<t[o]?a=o:i=o+1}if(s=t[i],r=t[i-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(s===void 0)return i=t.length,this._cachedIndex=i,this.copySampleValue_(i-1)}this._cachedIndex=i,this.intervalChanged_(i,r,s)}return this.interpolate_(i,r,e,s)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,i=this.sampleValues,s=this.valueSize,r=e*s;for(let a=0;a!==s;++a)t[a]=i[r+a];return t}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},Rh=class extends Qs{constructor(e,t,i,s){super(e,t,i,s),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:ld,endingEnd:ld}}intervalChanged_(e,t,i){let s=this.parameterPositions,r=e-2,a=e+1,o=s[r],l=s[a];if(o===void 0)switch(this.getSettings_().endingStart){case cd:r=e,o=2*t-i;break;case hd:r=s.length-2,o=t+s[r]-s[r+1];break;default:r=e,o=i}if(l===void 0)switch(this.getSettings_().endingEnd){case cd:a=e,l=2*i-t;break;case hd:a=1,l=i+s[1]-s[0];break;default:a=e-1,l=t}let c=(i-t)*.5,h=this.valueSize;this._weightPrev=c/(t-o),this._weightNext=c/(l-i),this._offsetPrev=r*h,this._offsetNext=a*h}interpolate_(e,t,i,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=e*o,c=l-o,h=this._offsetPrev,f=this._offsetNext,u=this._weightPrev,d=this._weightNext,p=(i-t)/(s-t),y=p*p,g=y*p,x=-u*g+2*u*y-u*p,b=(1+u)*g+(-1.5-2*u)*y+(-.5+u)*p+1,S=(-1-d)*g+(1.5+d)*y+.5*p,_=d*g-d*y;for(let w=0;w!==o;++w)r[w]=x*a[h+w]+b*a[c+w]+S*a[l+w]+_*a[f+w];return r}},Ch=class extends Qs{constructor(e,t,i,s){super(e,t,i,s)}interpolate_(e,t,i,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=e*o,c=l-o,h=(i-t)/(s-t),f=1-h;for(let u=0;u!==o;++u)r[u]=a[c+u]*f+a[l+u]*h;return r}},Ih=class extends Qs{constructor(e,t,i,s){super(e,t,i,s)}interpolate_(e){return this.copySampleValue_(e-1)}},Ph=class extends Qs{interpolate_(e,t,i,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=e*o,c=l-o,h=this.inTangents,f=this.outTangents;if(!h||!f){let p=(i-t)/(s-t),y=1-p;for(let g=0;g!==o;++g)r[g]=a[c+g]*y+a[l+g]*p;return r}let u=o*2,d=e-1;for(let p=0;p!==o;++p){let y=a[c+p],g=a[l+p],x=d*u+p*2,b=f[x],S=f[x+1],_=e*u+p*2,w=h[_],v=h[_+1],m=Vy(i,t,b,w,s);r[p]=xg(m,y,S,v,g)}return r}};function xg(n,e,t,i,s){let r=1-n;return r*r*r*e+3*r*r*n*t+3*r*n*n*i+n*n*n*s}function Gy(n,e,t,i,s){let r=1-n;return 3*r*r*(t-e)+6*r*n*(i-t)+3*n*n*(s-i)}function Vy(n,e,t,i,s){let r=(n-e)/(s-e);for(let a=0;a<8;a++){let o=xg(r,e,t,i,s)-n;if(Math.abs(o)<1e-10)break;let l=Gy(r,e,t,i,s);if(Math.abs(l)<1e-10)break;r=Math.max(0,Math.min(1,r-o/l))}return r}var si=class{constructor(e,t,i,s){if(e===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(t===void 0||t.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+e);this.name=e,this.times=Aa(t,this.TimeBufferType),this.values=Aa(i,this.ValueBufferType),this.setInterpolation(s||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,i;if(t.toJSON!==this.toJSON)i=t.toJSON(e);else{i={name:e.name,times:Aa(e.times,Array),values:Aa(e.values,Array)};let s=e.getInterpolation();s!==e.DefaultInterpolation&&(i.interpolation=s),Yc(e.settings)&&(i.settings={inTangents:Aa(e.settings.inTangents,Array),outTangents:Aa(e.settings.outTangents,Array)})}return i.type=e.ValueTypeName,i}InterpolantFactoryMethodDiscrete(e){return new Ih(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new Ch(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new Rh(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodBezier(e){let t=new Ph(this.times,this.values,this.getValueSize(),e);return this.settings&&(t.inTangents=this.settings.inTangents,t.outTangents=this.settings.outTangents),t}setInterpolation(e){let t;switch(e){case Zo:t=this.InterpolantFactoryMethodDiscrete;break;case lh:t=this.InterpolantFactoryMethodLinear;break;case jc:t=this.InterpolantFactoryMethodSmooth;break;case od:t=this.InterpolantFactoryMethodBezier;break}if(t===void 0){let i="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(i);return Be("KeyframeTrack:",i),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return Zo;case this.InterpolantFactoryMethodLinear:return lh;case this.InterpolantFactoryMethodSmooth:return jc;case this.InterpolantFactoryMethodBezier:return od}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let i=0,s=t.length;i!==s;++i)t[i]+=e;Yc(this.settings)&&(M0(this.settings.inTangents,e),M0(this.settings.outTangents,e))}return this}scale(e){if(e!==1){let t=this.times;for(let i=0,s=t.length;i!==s;++i)t[i]*=e;Yc(this.settings)&&(w0(this.settings.inTangents,e),w0(this.settings.outTangents,e))}return this}trim(e,t){let i=this.times,s=i.length,r=0,a=s-1;for(;r!==s&&i[r]<e;)++r;for(;a!==-1&&i[a]>t;)--a;if(++a,r!==0||a!==s){r>=a&&(a=Math.max(a,1),r=a-1);let o=this.getValueSize();this.times=i.slice(r,a),this.values=this.values.slice(r*o,a*o)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(He("KeyframeTrack: Invalid value size in track.",this),e=!1);let i=this.times,s=this.values,r=i.length;r===0&&(He("KeyframeTrack: Track is empty.",this),e=!1);let a=null;for(let o=0;o!==r;o++){let l=i[o];if(typeof l=="number"&&isNaN(l)){He("KeyframeTrack: Time is not a valid number.",this,o,l),e=!1;break}if(a!==null&&a>l){He("KeyframeTrack: Out of order keys.",this,o,l,a),e=!1;break}a=l}if(s!==void 0&&Wx(s))for(let o=0,l=s.length;o!==l;++o){let c=s[o];if(isNaN(c)){He("KeyframeTrack: Value is not a valid number.",this,o,c),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),i=this.getValueSize(),s=this.getInterpolation()===jc,r=e.length-1,a=1;for(let o=1;o<r;++o){let l=!1,c=e[o],h=e[o+1];if(c!==h&&(o!==1||c!==e[0]))if(s)l=!0;else{let f=o*i,u=f-i,d=f+i;for(let p=0;p!==i;++p){let y=t[f+p];if(y!==t[u+p]||y!==t[d+p]){l=!0;break}}}if(l){if(o!==a){e[a]=e[o];let f=o*i,u=a*i;for(let d=0;d!==i;++d)t[u+d]=t[f+d]}++a}}if(r>0){e[a]=e[r];for(let o=r*i,l=a*i,c=0;c!==i;++c)t[l+c]=t[o+c];++a}return a!==e.length?(this.times=e.slice(0,a),this.values=t.slice(0,a*i)):(this.times=e,this.values=t),this}clone(){let e=this.times.slice(),t=this.values.slice(),i=this.constructor,s=new i(this.name,e,t);return s.createInterpolant=this.createInterpolant,Yc(this.settings)&&(s.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),s}};function M0(n,e){for(let t=0,i=n.length;t!==i;t+=2)n[t]+=e}function w0(n,e){for(let t=0,i=n.length;t!==i;t+=2)n[t]*=e}si.prototype.ValueTypeName="";si.prototype.TimeBufferType=Float32Array;si.prototype.ValueBufferType=Float32Array;si.prototype.DefaultInterpolation=lh;var er=class extends si{constructor(e,t,i){super(e,t,i)}};er.prototype.ValueTypeName="bool";er.prototype.ValueBufferType=Array;er.prototype.DefaultInterpolation=Zo;er.prototype.InterpolantFactoryMethodLinear=void 0;er.prototype.InterpolantFactoryMethodSmooth=void 0;var Lh=class extends si{constructor(e,t,i,s){super(e,t,i,s)}};Lh.prototype.ValueTypeName="color";var Nh=class extends si{constructor(e,t,i,s){super(e,t,i,s)}};Nh.prototype.ValueTypeName="number";var Dh=class extends Qs{constructor(e,t,i,s){super(e,t,i,s)}interpolate_(e,t,i,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=(i-t)/(s-t),c=e*o;for(let h=c+o;c!==h;c+=4)Vn.slerpFlat(r,0,a,c-o,a,c,l);return r}},gl=class extends si{constructor(e,t,i,s){super(e,t,i,s)}InterpolantFactoryMethodLinear(e){return new Dh(this.times,this.values,this.getValueSize(),e)}};gl.prototype.ValueTypeName="quaternion";gl.prototype.InterpolantFactoryMethodSmooth=void 0;var tr=class extends si{constructor(e,t,i){super(e,t,i)}};tr.prototype.ValueTypeName="string";tr.prototype.ValueBufferType=Array;tr.prototype.DefaultInterpolation=Zo;tr.prototype.InterpolantFactoryMethodLinear=void 0;tr.prototype.InterpolantFactoryMethodSmooth=void 0;var Uh=class extends si{constructor(e,t,i,s){super(e,t,i,s)}};Uh.prototype.ValueTypeName="vector";var Fh=class{constructor(e,t,i){let s=this,r=!1,a=0,o=0,l,c=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=i,this._abortController=null,this.itemStart=function(h){o++,r===!1&&s.onStart!==void 0&&s.onStart(h,a,o),r=!0},this.itemEnd=function(h){a++,s.onProgress!==void 0&&s.onProgress(h,a,o),a===o&&(r=!1,s.onLoad!==void 0&&s.onLoad())},this.itemError=function(h){s.onError!==void 0&&s.onError(h)},this.resolveURL=function(h){return h=h.normalize("NFC"),l?l(h):h},this.setURLModifier=function(h){return l=h,this},this.addHandler=function(h,f){return c.push(h,f),this},this.removeHandler=function(h){let f=c.indexOf(h);return f!==-1&&c.splice(f,2),this},this.getHandler=function(h){for(let f=0,u=c.length;f<u;f+=2){let d=c[f],p=c[f+1];if(d.global&&(d.lastIndex=0),d.test(h))return p}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},yg=new Fh,Oh=class{constructor(e){this.manager=e!==void 0?e:yg,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(e,t){let i=this;return new Promise(function(s,r){i.load(e,s,t,r)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}setPriority(e){return this.priority=e,this}setCache(e){return this.cache=e,this}abort(){return this}};Oh.DEFAULT_MATERIAL_NAME="__DEFAULT";var xl=class extends zn{static registerNode(e){this.prototype._lightNode=e}constructor(e,t=1){super(),this.isLight=!0,this.type="Light",this.color=new Fe(e),this.intensity=t}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,t}},Xa=class extends xl{constructor(e,t,i){super(e,i),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(zn.DEFAULT_UP),this.updateMatrix(),this.groundColor=new Fe(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}toJSON(e){let t=super.toJSON(e);return t.object.groundColor=this.groundColor.getHex(),t}},ad=new mt,S0=new z,T0=new z,zh=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.biasNode=null,this.filterNode=null,this.shadowNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new xe(512,512),this.mapType=Xn,this.map=null,this.mapPass=null,this.matrix=new mt,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new Ks,this._frameExtents=new xe(1,1),this._viewportCount=1,this._viewports=[new Pt(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera;S0.setFromMatrixPosition(e.matrixWorld),t.position.copy(S0),T0.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(T0),t.updateMatrixWorld(),this._updateMatrix(t,this.matrix,this._frustum)}_updateMatrix(e,t,i,s){ad.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),i.setFromProjectionMatrix(ad,e.coordinateSystem,e.reversedDepth);let r=this._frameExtents,a=s?s.z/r.x:1,o=s?s.w/r.y:1,l=s?s.x/r.x:0,c=s?s.y/r.y:0;e.coordinateSystem===Da||e.reversedDepth?t.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,1,0,0,0,0,1):t.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,.5,.5,0,0,0,1),t.multiply(ad)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.autoUpdate=e.autoUpdate,this.needsUpdate=e.needsUpdate,this.normalBias=e.normalBias,this.blurSamples=e.blurSamples,this.mapSize.copy(e.mapSize),this.mapType=e.mapType,this.biasNode=e.biasNode,this.filterNode=e.filterNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return e.intensity=this.intensity,e.bias=this.bias,e.normalBias=this.normalBias,e.radius=this.radius,e.autoUpdate=this.autoUpdate,e.blurSamples=this.blurSamples,e.mapSize=this.mapSize.toArray(),e.mapType=this.mapType,e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}},Zc=new z,Jc=new Vn,ji=new z,yl=class extends zn{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new mt,this.projectionMatrix=new mt,this.projectionMatrixInverse=new mt,this.coordinateSystem=yi,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorld.decompose(Zc,Jc,ji),ji.x===1&&ji.y===1&&ji.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Zc,Jc,ji.set(1,1,1)).invert()}updateWorldMatrix(e,t,i=!1){let s=super.updateWorldMatrix(e,t,i);return this.matrixWorld.decompose(Zc,Jc,ji),ji.x===1&&ji.y===1&&ji.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Zc,Jc,ji.set(1,1,1)).invert(),s}clone(){return new this.constructor().copy(this)}},Js=new z,E0=new xe,A0=new xe,Rn=class extends yl{constructor(e=50,t=1,i=.1,s=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=i,this.far=s,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=ch*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(Nu*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return ch*2*Math.atan(Math.tan(Nu*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,i){Js.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(Js.x,Js.y).multiplyScalar(-e/Js.z),Js.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),i.set(Js.x,Js.y).multiplyScalar(-e/Js.z)}getViewSize(e,t){return this.getViewBounds(e,E0,A0),t.subVectors(A0,E0)}setViewOffset(e,t,i,s,r,a){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=i,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(Nu*.5*this.fov)/this.zoom,i=2*t,s=this.aspect*i,r=-.5*s,a=this.view;if(this.view!==null&&this.view.enabled){let l=a.fullWidth,c=a.fullHeight;r+=a.offsetX*s/l,t-=a.offsetY*i/c,s*=a.width/l,i*=a.height/c}let o=this.filmOffset;o!==0&&(r+=e*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+s,t,t-i,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}};var _l=class extends yl{constructor(e=-1,t=1,i=1,s=-1,r=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=i,this.bottom=s,this.near=r,this.far=a,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,i,s,r,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=i,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),i=(this.right+this.left)/2,s=(this.top+this.bottom)/2,r=i-e,a=i+e,o=s+t,l=s-t;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,a=r+c*this.view.width,o-=h*this.view.offsetY,l=o-h*this.view.height}this.projectionMatrix.makeOrthographic(r,a,o,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},pd=class extends zh{constructor(){super(new _l(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},qa=class extends xl{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(zn.DEFAULT_UP),this.updateMatrix(),this.target=new zn,this.shadow=new pd}dispose(){super.dispose(),this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.shadow=this.shadow.toJSON(),t.object.target=this.target.uuid,t}};var vl=class extends Gt{constructor(){super(),this.isInstancedBufferGeometry=!0,this.type="InstancedBufferGeometry",this.instanceCount=1/0}copy(e){return super.copy(e),this.instanceCount=e.instanceCount,this}toJSON(){let e=super.toJSON();return e.instanceCount=this.instanceCount,e.isInstancedBufferGeometry=!0,e}};var Ra=-90,Ca=1,Ya=class extends zn{constructor(e,t,i){super(),this.type="CubeCamera",this.renderTarget=i,this.coordinateSystem=null,this.activeMipmapLevel=0;let s=new Rn(Ra,Ca,e,t);s.layers=this.layers,this.add(s);let r=new Rn(Ra,Ca,e,t);r.layers=this.layers,this.add(r);let a=new Rn(Ra,Ca,e,t);a.layers=this.layers,this.add(a);let o=new Rn(Ra,Ca,e,t);o.layers=this.layers,this.add(o);let l=new Rn(Ra,Ca,e,t);l.layers=this.layers,this.add(l);let c=new Rn(Ra,Ca,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[i,s,r,a,o,l]=t;for(let c of t)this.remove(c);if(e===yi)i.up.set(0,1,0),i.lookAt(1,0,0),s.up.set(0,1,0),s.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(e===Da)i.up.set(0,-1,0),i.lookAt(-1,0,0),s.up.set(0,-1,0),s.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);for(let c of t)this.add(c),c.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:i,activeMipmapLevel:s}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[r,a,o,l,c,h]=this.children,f=e.getRenderTarget(),u=e.getActiveCubeFace(),d=e.getActiveMipmapLevel(),p=e.xr.enabled;e.xr.enabled=!1;let y=i.texture.mipmapsAutoUpdate;i.texture.mipmapsAutoUpdate=!1;let g=!1;e.isWebGLRenderer===!0?g=e.state.buffers.depth.getReversed():g=e.reversedDepthBuffer,e.setRenderTarget(i,0,s),g&&e.autoClear===!1&&e.clearDepth(),e.render(t,r),e.setRenderTarget(i,1,s),g&&e.autoClear===!1&&e.clearDepth(),e.render(t,a),e.setRenderTarget(i,2,s),g&&e.autoClear===!1&&e.clearDepth(),e.render(t,o),e.setRenderTarget(i,3,s),g&&e.autoClear===!1&&e.clearDepth(),e.render(t,l),e.setRenderTarget(i,4,s),g&&e.autoClear===!1&&e.clearDepth(),e.render(t,c),i.texture.mipmapsAutoUpdate=y,e.setRenderTarget(i,5,s),g&&e.autoClear===!1&&e.clearDepth(),e.render(t,h),e.setRenderTarget(f,u,d),e.xr.enabled=p,i.texture.needsPMREMUpdate=!0}},Bh=class extends Rn{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e,this.perCameraFrustumCulled=!1}};var $d="\\[\\]\\.:\\/",Wy=new RegExp("["+$d+"]","g"),Xd="[^"+$d+"]",$y="[^"+$d.replace("\\.","")+"]",Xy=/((?:WC+[\/:])*)/.source.replace("WC",Xd),qy=/(WCOD+)?/.source.replace("WCOD",$y),Yy=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",Xd),Zy=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",Xd),Jy=new RegExp("^"+Xy+qy+Yy+Zy+"$"),Ky=["material","materials","bones","map"],Kc=["__proto__","constructor","prototype"],md=class{constructor(e,t,i){let s=i||Ut.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,s)}getValue(e,t){this.bind();let i=this._targetGroup.nCachedObjects_,s=this._bindings[i];s!==void 0&&s.getValue(e,t)}setValue(e,t){let i=this._bindings;for(let s=this._targetGroup.nCachedObjects_,r=i.length;s!==r;++s)i[s].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,i=e.length;t!==i;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,i=e.length;t!==i;++t)e[t].unbind()}},Ut=class n{constructor(e,t,i){this.path=t,this.parsedPath=i||n.parseTrackName(t),this.node=n.findNode(e,this.parsedPath.nodeName),this.rootNode=e,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(e,t,i){return e&&e.isAnimationObjectGroup?new n.Composite(e,t,i):new n(e,t,i)}static sanitizeNodeName(e){return e.replace(/\s/g,"_").replace(Wy,"")}static parseTrackName(e){let t=Jy.exec(e);if(t===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+e);let i={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},s=i.nodeName&&i.nodeName.lastIndexOf(".");if(s!==void 0&&s!==-1){let r=i.nodeName.substring(s+1);Ky.indexOf(r)!==-1&&(i.nodeName=i.nodeName.substring(0,s),i.objectName=r)}if(i.propertyName===null||i.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+e);return i}static findNode(e,t){if(t===void 0||t===""||t==="."||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let i=e.skeleton.getBoneByName(t);if(i!==void 0)return i}if(e.children){let i=function(r){for(let a=0;a<r.length;a++){let o=r[a];if(o.name===t||o.uuid===t)return o;let l=i(o.children);if(l)return l}return null},s=i(e.children);if(s)return s}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)e[t++]=i[s]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)i[s]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)i[s]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)i[s]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let e=this.node,t=this.parsedPath,i=t.objectName,s=t.propertyName,r=t.propertyIndex;if(e||(e=n.findNode(this.rootNode,t.nodeName),this.node=e),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!e){Be("PropertyBinding: No target node found for track: "+this.path+".");return}if(Kc.includes(i)||Kc.includes(t.objectIndex)||Kc.includes(s)||Kc.includes(r)){He("PropertyBinding: Can not bind to unsafe property for track: "+this.path+".");return}if(i){let c=t.objectIndex;switch(i){case"materials":if(!e.material){He("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.materials){He("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}e=e.material.materials;break;case"bones":if(!e.skeleton){He("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}e=e.skeleton.bones;for(let h=0;h<e.length;h++)if(e[h].name===c){c=h;break}break;case"map":if("map"in e){e=e.map;break}if(!e.material){He("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.map){He("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}e=e.material.map;break;default:if(e[i]===void 0){He("PropertyBinding: Can not bind to objectName of node undefined.",this);return}e=e[i]}if(c!==void 0){if(e[c]===void 0){He("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,e);return}e=e[c]}}let a=e[s];if(a===void 0){let c=t.nodeName;He("PropertyBinding: Trying to update property for track: "+c+"."+s+" but it wasn't found.",e);return}let o=this.Versioning.None;this.targetObject=e,e.isMaterial===!0?o=this.Versioning.NeedsUpdate:e.isObject3D===!0&&(o=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(r!==void 0){if(s==="morphTargetInfluences"){if(!e.geometry){He("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!e.geometry.morphAttributes){He("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}e.morphTargetDictionary[r]!==void 0&&(r=e.morphTargetDictionary[r])}if(a[r]===void 0){He("PropertyBinding: Trying to update property index for track: "+this.path+" but it wasn't found.",e);return}l=this.BindingType.ArrayElement,this.resolvedProperty=a,this.propertyIndex=r}else a.fromArray!==void 0&&a.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=a):Array.isArray(a)?(l=this.BindingType.EntireArray,this.resolvedProperty=a):this.propertyName=s;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][o]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};Ut.Composite=md;Ut.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};Ut.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};Ut.prototype.GetterByBindingType=[Ut.prototype._getValue_direct,Ut.prototype._getValue_array,Ut.prototype._getValue_arrayElement,Ut.prototype._getValue_toArray];Ut.prototype.SetterByBindingTypeAndVersioning=[[Ut.prototype._setValue_direct,Ut.prototype._setValue_direct_setNeedsUpdate,Ut.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[Ut.prototype._setValue_array,Ut.prototype._setValue_array_setNeedsUpdate,Ut.prototype._setValue_array_setMatrixWorldNeedsUpdate],[Ut.prototype._setValue_arrayElement,Ut.prototype._setValue_arrayElement_setNeedsUpdate,Ut.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[Ut.prototype._setValue_fromArray,Ut.prototype._setValue_fromArray_setNeedsUpdate,Ut.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var xS=new Float32Array(1);var R0=new mt,bl=class{constructor(e,t,i=0,s=1/0){this.ray=new Ha(e,t),this.near=i,this.far=s,this.camera=null,this.layers=new Oa,this.params={Mesh:{},Line:{threshold:1},LOD:{},Points:{threshold:1},Sprite:{}}}set(e,t){this.ray.set(e,t)}setFromCamera(e,t){t.isPerspectiveCamera?(this.ray.origin.setFromMatrixPosition(t.matrixWorld),this.ray.direction.set(e.x,e.y,.5).unproject(t).sub(this.ray.origin).normalize(),this.camera=t):t.isOrthographicCamera?(this.ray.origin.set(e.x,e.y,t.projectionMatrix.elements[14]).unproject(t),this.ray.direction.set(0,0,-1).transformDirection(t.matrixWorld),this.camera=t):He("Raycaster: Unsupported camera type: "+t.type)}setFromXRController(e){return R0.identity().extractRotation(e.matrixWorld),this.ray.origin.setFromMatrixPosition(e.matrixWorld),this.ray.direction.set(0,0,-1).applyMatrix4(R0),this}intersectObject(e,t=!0,i=[]){return gd(e,this,i,t),i.sort(C0),i}intersectObjects(e,t=!0,i=[]){for(let s=0,r=e.length;s<r;s++)gd(e[s],this,i,t);return i.sort(C0),i}};function C0(n,e){return n.distance-e.distance}function gd(n,e,t,i){let s=!0;if(n.layers.test(e.layers)&&n.raycast(e,t)===!1&&(s=!1),s===!0&&i===!0){let r=n.children;for(let a=0,o=r.length;a<o;a++)gd(r[a],e,t,!0)}}var xd=class{static{this.prototype.isMatrix2=!0}constructor(e,t,i,s){this.elements=[1,0,0,1],e!==void 0&&this.set(e,t,i,s)}identity(){return this.set(1,0,0,1),this}fromArray(e,t=0){for(let i=0;i<4;i++)this.elements[i]=e[i+t];return this}set(e,t,i,s){let r=this.elements;return r[0]=e,r[2]=t,r[1]=i,r[3]=s,this}};var Ml=class extends xh{constructor(e=10,t=10,i=4473924,s=8947848){i=new Fe(i),s=new Fe(s);let r=t/2,a=e/t,o=e/2,l=[],c=[];for(let u=0,d=0,p=-o;u<=t;u++,p+=a){l.push(-o,0,p,o,0,p),l.push(p,0,-o,p,0,o);let y=u===r?i:s;y.toArray(c,d),d+=3,y.toArray(c,d),d+=3,y.toArray(c,d),d+=3,y.toArray(c,d),d+=3}let h=new Gt;h.setAttribute("position",new je(l,3)),h.setAttribute("color",new je(c,3));let f=new il({vertexColors:!0,toneMapped:!1});super(h,f),this.type="GridHelper"}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose()}};function qd(n,e,t,i){let s=jy(i);switch(t){case Ud:return n*e;case Xh:return n*e/s.components*s.byteLength;case qh:return n*e/s.components*s.byteLength;case sr:return n*e*2/s.components*s.byteLength;case Yh:return n*e*2/s.components*s.byteLength;case Fd:return n*e*3/s.components*s.byteLength;case zi:return n*e*4/s.components*s.byteLength;case Zh:return n*e*4/s.components*s.byteLength;case El:case Al:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*8;case Rl:case Cl:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*16;case Kh:case Qh:return Math.max(n,16)*Math.max(e,8)/4;case Jh:case jh:return Math.max(n,8)*Math.max(e,8)/2;case ef:case tf:case sf:case rf:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*8;case nf:case Il:case af:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*16;case of:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*16;case lf:return Math.floor((n+4)/5)*Math.floor((e+3)/4)*16;case cf:return Math.floor((n+4)/5)*Math.floor((e+4)/5)*16;case hf:return Math.floor((n+5)/6)*Math.floor((e+4)/5)*16;case ff:return Math.floor((n+5)/6)*Math.floor((e+5)/6)*16;case uf:return Math.floor((n+7)/8)*Math.floor((e+4)/5)*16;case df:return Math.floor((n+7)/8)*Math.floor((e+5)/6)*16;case pf:return Math.floor((n+7)/8)*Math.floor((e+7)/8)*16;case mf:return Math.floor((n+9)/10)*Math.floor((e+4)/5)*16;case gf:return Math.floor((n+9)/10)*Math.floor((e+5)/6)*16;case xf:return Math.floor((n+9)/10)*Math.floor((e+7)/8)*16;case yf:return Math.floor((n+9)/10)*Math.floor((e+9)/10)*16;case _f:return Math.floor((n+11)/12)*Math.floor((e+9)/10)*16;case vf:return Math.floor((n+11)/12)*Math.floor((e+11)/12)*16;case bf:case Mf:case wf:return Math.ceil(n/4)*Math.ceil(e/4)*16;case Sf:case Tf:return Math.ceil(n/4)*Math.ceil(e/4)*8;case Pl:case Ef:return Math.ceil(n/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${t} format.`)}function jy(n){switch(n){case Xn:case Pd:return{byteLength:1,components:1};case Qa:case Ld:case Oi:return{byteLength:2,components:1};case Wh:case $h:return{byteLength:2,components:4};case Fi:case Vh:case kn:return{byteLength:4,components:1};case Nd:case Dd:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${n}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"188"}}));typeof window<"u"&&(window.__THREE__?Be("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="188");function kg(){let n=null,e=!1,t=null,i=null;function s(r,a){i=n.requestAnimationFrame(s),t(r,a)}return{start:function(){e!==!0&&t!==null&&n!==null&&(i=n.requestAnimationFrame(s),e=!0)},stop:function(){n!==null&&n.cancelAnimationFrame(i),e=!1},setAnimationLoop:function(r){t=r},setContext:function(r){n=r}}}function a_(n){let e=new WeakMap;function t(l,c){let h=l.array,f=l.usage,u=h.byteLength,d=n.createBuffer();n.bindBuffer(c,d),n.bufferData(c,h,f),l.onUploadCallback();let p;if(h instanceof Float32Array)p=n.FLOAT;else if(typeof Float16Array<"u"&&h instanceof Float16Array)p=n.HALF_FLOAT;else if(h instanceof Uint16Array)p=n.UNSIGNED_SHORT;else if(h instanceof Int16Array)p=n.SHORT;else if(h instanceof Uint32Array)p=n.UNSIGNED_INT;else if(h instanceof Int32Array)p=n.INT;else if(h instanceof Int8Array)p=n.BYTE;else if(h instanceof Uint8Array)p=n.UNSIGNED_BYTE;else if(h instanceof Uint8ClampedArray)p=n.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+h);return{buffer:d,type:p,bytesPerElement:h.BYTES_PER_ELEMENT,version:l.version,size:u}}function i(l,c,h){let f=c.array,u=c.updateRanges;if(n.bindBuffer(h,l),u.length===0)n.bufferSubData(h,0,f);else{u.sort(s);let d=0;for(let p=1;p<u.length;p++){let y=u[d],g=u[p];g.start<=y.start+y.count+1?y.count=Math.max(y.count,g.start+g.count-y.start):(++d,u[d]=g)}u.length=d+1;for(let p=0,y=u.length;p<y;p++){let g=u[p];n.bufferSubData(h,g.start*f.BYTES_PER_ELEMENT,f,g.start,g.count)}c.clearUpdateRanges()}c.onUploadCallback()}function s(l,c){return l.start-c.start}function r(l){return l.isInterleavedBufferAttribute&&(l=l.data),e.get(l)}function a(l){l.isInterleavedBufferAttribute&&(l=l.data);let c=e.get(l);c&&(n.deleteBuffer(c.buffer),e.delete(l))}function o(l,c){if(l.isInterleavedBufferAttribute&&(l=l.data),l.isGLBufferAttribute){let f=e.get(l);(!f||f.version<l.version)&&e.set(l,{buffer:l.buffer,type:l.type,bytesPerElement:l.elementSize,version:l.version});return}let h=e.get(l);if(h===void 0)e.set(l,t(l,c));else if(h.version<l.version){if(h.size!==l.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");i(h.buffer,l,c),h.version=l.version}}return{get:r,remove:a,update:o}}var o_=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,l_=`#ifdef USE_ALPHAHASH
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
#endif`,c_=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,h_=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,f_=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,u_=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,d_=`#ifdef USE_AOMAP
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
#endif`,p_=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,m_=`#ifdef USE_BATCHING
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
#endif`,g_=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,x_=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,y_=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,__=`float G_BlinnPhong_Implicit( ) {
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
} // validated`,v_=`#ifdef USE_IRIDESCENCE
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
#endif`,b_=`#ifdef USE_BUMPMAP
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
#endif`,M_=`#if NUM_CLIPPING_PLANES > 0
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
#endif`,w_=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,S_=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,T_=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,E_=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,A_=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,R_=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,C_=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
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
#endif`,I_=`#define PI 3.141592653589793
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
} // validated`,P_=`vec3 transformedNormal = objectNormal;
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
#endif`,L_=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,N_=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,D_=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,U_=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,F_="gl_FragColor = linearToOutputTexel( gl_FragColor );",O_=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,z_=`#ifdef USE_ENVMAP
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
#endif`,B_=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,k_=`#ifdef USE_ENVMAP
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
#endif`,H_=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,G_=`#ifdef USE_ENVMAP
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
#endif`,V_=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,W_=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,$_=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,X_=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,q_=`#ifdef USE_GRADIENTMAP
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
}`,Y_=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,Z_=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,J_=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,K_=`uniform bool receiveShadow;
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
#include <lightprobes_pars_fragment>`,j_=`#ifdef USE_ANISOTROPY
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
#endif`,Q_=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,ev=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,tv=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,nv=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,iv=`PhysicalMaterial material;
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
#endif`,sv=`uniform sampler2D dfgLUT;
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
}`,rv=`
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
#endif`,av=`#if defined( RE_IndirectDiffuse )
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
#endif`,ov=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,lv=`#if NUM_LIGHT_PROBE_GRIDS > 0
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
#endif`,cv=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,hv=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,fv=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,uv=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,dv=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,pv=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,mv=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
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
#endif`,gv=`#if defined( USE_POINTS_UV )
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
#endif`,xv=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,yv=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,_v=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,vv=`#if defined( USE_MORPHCOLORS )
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
#endif`,bv=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Mv=`#ifdef USE_MORPHTARGETS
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
#endif`,wv=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Sv=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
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
vec3 nonPerturbedNormal = normal;`,Tv=`#ifdef USE_NORMALMAP_OBJECTSPACE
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
#endif`,Ev=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Av=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Rv=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,Cv=`#ifdef USE_NORMALMAP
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
#endif`,Iv=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,Pv=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,Lv=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,Nv=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,Dv=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,Uv=`vec3 packNormalToRGB( const in vec3 normal ) {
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
}`,Fv=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,Ov=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,zv=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,Bv=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,kv=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,Hv=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,Gv=`#if NUM_SPOT_LIGHT_COORDS > 0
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
#endif`,Vv=`#if NUM_SPOT_LIGHT_COORDS > 0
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
#endif`,Wv=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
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
#endif`,$v=`float getShadowMask() {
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
}`,Xv=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,qv=`#ifdef USE_SKINNING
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
#endif`,Yv=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,Zv=`#ifdef USE_SKINNING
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
#endif`,Jv=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,Kv=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,jv=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,Qv=`#ifndef saturate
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
vec3 CustomToneMapping( vec3 color ) { return color; }`,eb=`#ifdef USE_TRANSMISSION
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
#endif`,tb=`#ifdef USE_TRANSMISSION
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
#endif`,nb=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,ib=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,sb=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,rb=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,ab=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,ob=`uniform sampler2D t2D;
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
}`,lb=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,cb=`uniform float backgroundBlurriness;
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
}`,hb=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,fb=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,ub=`#include <common>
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
}`,db=`#if DEPTH_PACKING == 3200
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
}`,pb=`#define DISTANCE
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
}`,mb=`#define DISTANCE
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
}`,gb=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,xb=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,yb=`uniform float scale;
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
}`,_b=`uniform vec3 diffuse;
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
}`,vb=`#include <common>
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
}`,bb=`uniform vec3 diffuse;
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
}`,Mb=`#define LAMBERT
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
}`,wb=`#define LAMBERT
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
}`,Sb=`#define MATCAP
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
}`,Tb=`#define MATCAP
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
}`,Eb=`#define NORMAL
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
}`,Ab=`#define NORMAL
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
}`,Rb=`#define PHONG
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
}`,Cb=`#define PHONG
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
}`,Ib=`#define STANDARD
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
}`,Pb=`#define STANDARD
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
}`,Lb=`#define TOON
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
}`,Nb=`#define TOON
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
}`,Db=`uniform float size;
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
}`,Ub=`uniform vec3 diffuse;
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
}`,Fb=`#include <common>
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
}`,Ob=`uniform vec3 color;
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
}`,zb=`uniform float rotation;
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
}`,Bb=`uniform vec3 diffuse;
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
}`,at={alphahash_fragment:o_,alphahash_pars_fragment:l_,alphamap_fragment:c_,alphamap_pars_fragment:h_,alphatest_fragment:f_,alphatest_pars_fragment:u_,aomap_fragment:d_,aomap_pars_fragment:p_,batching_pars_vertex:m_,batching_vertex:g_,begin_vertex:x_,beginnormal_vertex:y_,bsdfs:__,iridescence_fragment:v_,bumpmap_pars_fragment:b_,clipping_planes_fragment:M_,clipping_planes_pars_fragment:w_,clipping_planes_pars_vertex:S_,clipping_planes_vertex:T_,color_fragment:E_,color_pars_fragment:A_,color_pars_vertex:R_,color_vertex:C_,common:I_,defaultnormal_vertex:P_,displacementmap_pars_vertex:L_,displacementmap_vertex:N_,emissivemap_fragment:D_,emissivemap_pars_fragment:U_,colorspace_fragment:F_,colorspace_pars_fragment:O_,envmap_fragment:z_,envmap_common_pars_fragment:B_,envmap_pars_fragment:k_,envmap_pars_vertex:H_,envmap_physical_pars_fragment:j_,envmap_vertex:G_,fog_vertex:V_,fog_pars_vertex:W_,fog_fragment:$_,fog_pars_fragment:X_,gradientmap_pars_fragment:q_,lightmap_pars_fragment:Y_,lights_lambert_fragment:Z_,lights_lambert_pars_fragment:J_,lights_pars_begin:K_,lights_toon_fragment:Q_,lights_toon_pars_fragment:ev,lights_phong_fragment:tv,lights_phong_pars_fragment:nv,lights_physical_fragment:iv,lights_physical_pars_fragment:sv,lights_fragment_begin:rv,lights_fragment_maps:av,lights_fragment_end:ov,lightprobes_pars_fragment:lv,logdepthbuf_fragment:cv,logdepthbuf_pars_fragment:hv,logdepthbuf_pars_vertex:fv,logdepthbuf_vertex:uv,map_fragment:dv,map_pars_fragment:pv,map_particle_fragment:mv,map_particle_pars_fragment:gv,metalnessmap_fragment:xv,metalnessmap_pars_fragment:yv,morphinstance_vertex:_v,morphcolor_vertex:vv,morphnormal_vertex:bv,morphtarget_pars_vertex:Mv,morphtarget_vertex:wv,normal_fragment_begin:Sv,normal_fragment_maps:Tv,normal_pars_fragment:Ev,normal_pars_vertex:Av,normal_vertex:Rv,normalmap_pars_fragment:Cv,clearcoat_normal_fragment_begin:Iv,clearcoat_normal_fragment_maps:Pv,clearcoat_pars_fragment:Lv,iridescence_pars_fragment:Nv,opaque_fragment:Dv,packing:Uv,premultiplied_alpha_fragment:Fv,project_vertex:Ov,dithering_fragment:zv,dithering_pars_fragment:Bv,roughnessmap_fragment:kv,roughnessmap_pars_fragment:Hv,shadowmap_pars_fragment:Gv,shadowmap_pars_vertex:Vv,shadowmap_vertex:Wv,shadowmask_pars_fragment:$v,skinbase_vertex:Xv,skinning_pars_vertex:qv,skinning_vertex:Yv,skinnormal_vertex:Zv,specularmap_fragment:Jv,specularmap_pars_fragment:Kv,tonemapping_fragment:jv,tonemapping_pars_fragment:Qv,transmission_fragment:eb,transmission_pars_fragment:tb,uv_pars_fragment:nb,uv_pars_vertex:ib,uv_vertex:sb,worldpos_vertex:rb,background_vert:ab,background_frag:ob,backgroundCube_vert:lb,backgroundCube_frag:cb,cube_vert:hb,cube_frag:fb,depth_vert:ub,depth_frag:db,distance_vert:pb,distance_frag:mb,equirect_vert:gb,equirect_frag:xb,linedashed_vert:yb,linedashed_frag:_b,meshbasic_vert:vb,meshbasic_frag:bb,meshlambert_vert:Mb,meshlambert_frag:wb,meshmatcap_vert:Sb,meshmatcap_frag:Tb,meshnormal_vert:Eb,meshnormal_frag:Ab,meshphong_vert:Rb,meshphong_frag:Cb,meshphysical_vert:Ib,meshphysical_frag:Pb,meshtoon_vert:Lb,meshtoon_frag:Nb,points_vert:Db,points_frag:Ub,shadow_vert:Fb,shadow_frag:Ob,sprite_vert:zb,sprite_frag:Bb},Ul=class extends ti{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let i={width:e,height:e,depth:1},s=[i,i,i,i,i,i];this.texture=new sl(s),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let i={uniforms:{tEquirect:{value:null}},vertexShader:`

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
			`},s=new Rs(5,5,5),r=new ii({name:"CubemapFromEquirect",uniforms:Gr(i.uniforms),vertexShader:i.vertexShader,fragmentShader:i.fragmentShader,side:mn,blending:zr});r.uniforms.tEquirect.value=t;let a=new tt(s,r),o=t.minFilter;return t.minFilter===kr&&(t.minFilter=Fn),new Ya(1,10,this).update(e,a),t.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(e,t=!0,i=!0,s=!0){let r=e.getRenderTarget();for(let a=0;a<6;a++)e.setRenderTarget(this,a),e.clear(t,i,s);e.setRenderTarget(r)}},Pf=class{constructor(e,t){this._renderer=e,this._name=t,this._cubeCamera=new Ya(1,10,null),this._boxMesh=new tt(new Rs(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null}fromTexture(e,t){let i;return e.mapping===Is||e.mapping===ir?(this._cubemapMaterial===null&&(this._cubemapMaterial=vg(this._name)),i=this._cubemapMaterial,i.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=_g(this._name)),i=this._equirectMaterial),i.uniforms.envMap.value=e,this.render(t,0,i),t}render(e,t,i){let s=this._boxMesh,r=this._cubeCamera;s.material=i,r.renderTarget=e,r.activeMipmapLevel=t;let a=e.width>>t;e.viewport.set(0,0,a,a),r.update(this._renderer,s),e.viewport.set(0,0,e.width,e.height)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=vg(this._name),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=_g(this._name),this._compileMaterial(this._equirectMaterial))}dispose(){this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._boxMesh.geometry.dispose()}_compileMaterial(e){this._boxMesh.material=e,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}};function Lf(n,e,t){return new Ul(n,{minFilter:kr,generateMipmaps:e,type:Oi,colorSpace:Jo,depthBuffer:t})}function io(n,e,t){return new ii({name:n,uniforms:e,vertexShader:at.cube_vert,fragmentShader:t,side:mn,blending:zr,depthTest:!1,depthWrite:!1})}function _g(n){return io(n+"EquirectangularToCubemap",{envMap:{value:null}},`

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
	`)}function vg(n){return io(n+"CubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureLod( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ), 0.0 ).rgb, 1.0 );

		}
	`)}var kb=256,bg=256,Hb=512,Jd=class{constructor(e){this._cubeMapGenerator=new Pf(e,"BackgroundBlur"),this._sourceTarget=null,this._blurMaterial=null}fromTexture(e,t,i=null){let s=t*9-1,r=(s<0?Math.max(s+1,0):Math.pow(2,s))/64,a=Math.min(Math.max(Rf(6/r),16),kb),o=Math.min(2*a,bg),l=2/o,c=2/a,h=Math.max(Math.sqrt(Math.max(r*r-c*c/3-l*l/6,0)),.25*c);i!==null&&i.width!==a&&(i.dispose(),i=null),i===null&&(i=Lf(a,!1,!1),i.texture.minFilter=Fn);let f=this._getSourceTarget(e);this._blurMaterial===null&&(this._blurMaterial=Gb());let u=this._blurMaterial.uniforms;return u.envMap.value=f.texture,u.falloff.value=-.5/(h*h),u.level.value=Math.log2(f.width/o),u.sourceSize.value=o,u.radius.value=a>16?Math.ceil(4*h/l):0,this._cubeMapGenerator.render(i,0,this._blurMaterial),i}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._cubeMapGenerator.dispose()}_getSourceTarget(e){let t=e.image,s=e.mapping===Is||e.mapping===ir?t[0].width||t[0].image.width:t.width/8,r=Math.min(Math.max(Rf(s),bg),Hb);return this._sourceTarget!==null&&this._sourceTarget.width!==r&&(this._sourceTarget.dispose(),this._sourceTarget=null),this._sourceTarget===null&&(this._sourceTarget=Lf(r,!0,!1)),this._cubeMapGenerator.fromTexture(e,this._sourceTarget),this._sourceTarget}};function Gb(){return io("BackgroundBlur",{envMap:{value:null},falloff:{value:0},level:{value:0},sourceSize:{value:0},radius:{value:0}},`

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
	`)}var we={common:{diffuse:{value:new Fe(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Ze},alphaMap:{value:null},alphaMapTransform:{value:new Ze},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Ze}},envmap:{envMap:{value:null},envMapRotation:{value:new Ze},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Ze}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Ze}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Ze},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Ze},normalScale:{value:new xe(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Ze},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Ze}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Ze}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Ze}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Fe(16777215)}},lights:{ambientLightColor:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]},probesIntensity:{value:[]}},points:{diffuse:{value:new Fe(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Ze},alphaTest:{value:0},uvTransform:{value:new Ze}},sprite:{diffuse:{value:new Fe(16777215)},opacity:{value:1},center:{value:new xe(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Ze},alphaMap:{value:null},alphaMapTransform:{value:new Ze},alphaTest:{value:0}}},ls={basic:{uniforms:In([we.common,we.specularmap,we.envmap,we.aomap,we.lightmap,we.fog]),vertexShader:at.meshbasic_vert,fragmentShader:at.meshbasic_frag},lambert:{uniforms:In([we.common,we.specularmap,we.envmap,we.aomap,we.lightmap,we.emissivemap,we.bumpmap,we.normalmap,we.displacementmap,we.fog,we.lights,{emissive:{value:new Fe(0)},envMapIntensity:{value:1}}]),vertexShader:at.meshlambert_vert,fragmentShader:at.meshlambert_frag},phong:{uniforms:In([we.common,we.specularmap,we.envmap,we.aomap,we.lightmap,we.emissivemap,we.bumpmap,we.normalmap,we.displacementmap,we.fog,we.lights,{emissive:{value:new Fe(0)},specular:{value:new Fe(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:at.meshphong_vert,fragmentShader:at.meshphong_frag},standard:{uniforms:In([we.common,we.envmap,we.aomap,we.lightmap,we.emissivemap,we.bumpmap,we.normalmap,we.displacementmap,we.roughnessmap,we.metalnessmap,we.fog,we.lights,{emissive:{value:new Fe(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:at.meshphysical_vert,fragmentShader:at.meshphysical_frag},toon:{uniforms:In([we.common,we.aomap,we.lightmap,we.emissivemap,we.bumpmap,we.normalmap,we.displacementmap,we.gradientmap,we.fog,we.lights,{emissive:{value:new Fe(0)}}]),vertexShader:at.meshtoon_vert,fragmentShader:at.meshtoon_frag},matcap:{uniforms:In([we.common,we.bumpmap,we.normalmap,we.displacementmap,we.fog,{matcap:{value:null}}]),vertexShader:at.meshmatcap_vert,fragmentShader:at.meshmatcap_frag},points:{uniforms:In([we.points,we.fog]),vertexShader:at.points_vert,fragmentShader:at.points_frag},dashed:{uniforms:In([we.common,we.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:at.linedashed_vert,fragmentShader:at.linedashed_frag},depth:{uniforms:In([we.common,we.displacementmap]),vertexShader:at.depth_vert,fragmentShader:at.depth_frag},normal:{uniforms:In([we.common,we.bumpmap,we.normalmap,we.displacementmap,{opacity:{value:1}}]),vertexShader:at.meshnormal_vert,fragmentShader:at.meshnormal_frag},sprite:{uniforms:In([we.sprite,we.fog]),vertexShader:at.sprite_vert,fragmentShader:at.sprite_frag},background:{uniforms:{uvTransform:{value:new Ze},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:at.background_vert,fragmentShader:at.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Ze}},vertexShader:at.backgroundCube_vert,fragmentShader:at.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:at.cube_vert,fragmentShader:at.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:at.equirect_vert,fragmentShader:at.equirect_frag},distance:{uniforms:In([we.common,we.displacementmap,{referencePosition:{value:new z},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:at.distance_vert,fragmentShader:at.distance_frag},shadow:{uniforms:In([we.lights,we.fog,{color:{value:new Fe(0)},opacity:{value:1}}]),vertexShader:at.shadow_vert,fragmentShader:at.shadow_frag}};ls.physical={uniforms:In([ls.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Ze},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Ze},clearcoatNormalScale:{value:new xe(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Ze},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new Ze},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Ze},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Ze},sheen:{value:0},sheenColor:{value:new Fe(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Ze},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Ze},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Ze},transmissionSamplerSize:{value:new xe},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Ze},attenuationDistance:{value:0},attenuationColor:{value:new Fe(0)},specularColor:{value:new Fe(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Ze},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Ze},anisotropyVector:{value:new xe},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Ze}}]),vertexShader:at.meshphysical_vert,fragmentShader:at.meshphysical_frag};var Cf={r:0,b:0,g:0},Vb=new mt,Hg=new Ze;Hg.set(-1,0,0,0,1,0,0,0,1);function Wb(n,e,t,i,s,r){let a=new Fe(0),o=s===!0?0:1,l,c,h=null,f=0,u=null,d=new WeakMap,p=null;function y(w){let v=w.isScene===!0?w.background:null;if(v&&v.isTexture){let m=v.mapping;(m===Is||m===ir||m===Sl||m===Tl)&&w.backgroundBlurriness>0&&v.isPMREMTexture===!1?v=g(w):v=e.get(v)}return v}function g(w){let v=w.background,m=d.get(w);m===void 0&&(m={texture:null,version:0,blurriness:0,renderTarget:null,onTextureDispose:function(){m.texture.removeEventListener("dispose",m.onTextureDispose),m.texture=null,m.renderTarget.dispose(),m.renderTarget=null}},d.set(w,m));let M=w.backgroundBlurriness;if(m.texture!==v||m.version!==v.pmremVersion||m.blurriness!==M){let I=v.image;if(!(I&&(v.isCubeTexture===!0?I.length===6&&I.includes(void 0)===!1:I.height>0)))return null;p===null&&(p=new Jd(n)),m.renderTarget=p.fromTexture(v,M,m.renderTarget),m.texture!==v&&(m.texture!==null&&m.texture.removeEventListener("dispose",m.onTextureDispose),v.addEventListener("dispose",m.onTextureDispose),m.texture=v),m.version=v.pmremVersion,m.blurriness=M}return m.renderTarget.texture}function x(w){let v=!1,m=y(w);m===null?S(a,o):m&&m.isColor&&(S(m,1),v=!0);let M=n.xr.getEnvironmentBlendMode();M==="additive"?t.buffers.color.setClear(0,0,0,1,r):M==="alpha-blend"&&t.buffers.color.setClear(0,0,0,0,r),(n.autoClear||v)&&(t.buffers.depth.setTest(!0),t.buffers.depth.setMask(!0),t.buffers.color.setMask(!0),n.clear(n.autoClearColor,n.autoClearDepth,n.autoClearStencil))}function b(w,v){let m=y(v);m&&m.isCubeTexture?(c===void 0&&(c=new tt(new Rs(1,1,1),new ii({name:"BackgroundCubeMaterial",uniforms:Gr(ls.backgroundCube.uniforms),vertexShader:ls.backgroundCube.vertexShader,fragmentShader:ls.backgroundCube.fragmentShader,side:mn,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(M,I,R){this.matrixWorld.copyPosition(R.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),i.update(c)),c.material.uniforms.envMap.value=m,c.material.uniforms.backgroundBlurriness.value=v.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=v.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(Vb.makeRotationFromEuler(v.backgroundRotation)).transpose(),m.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(Hg),c.material.toneMapped=pt.getTransfer(m.colorSpace)!==wt,(h!==m||f!==m.version||u!==n.toneMapping)&&(c.material.needsUpdate=!0,h=m,f=m.version,u=n.toneMapping),c.layers.enableAll(),w.unshift(c,c.geometry,c.material,0,0,null)):m&&m.isTexture&&(l===void 0&&(l=new tt(new vi(2,2),new ii({name:"BackgroundMaterial",uniforms:Gr(ls.background.uniforms),vertexShader:ls.background.vertexShader,fragmentShader:ls.background.fragmentShader,side:nr,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),i.update(l)),l.material.uniforms.t2D.value=m,l.material.uniforms.backgroundIntensity.value=v.backgroundIntensity,l.material.toneMapped=pt.getTransfer(m.colorSpace)!==wt,m.matrixAutoUpdate===!0&&m.updateMatrix(),l.material.uniforms.uvTransform.value.copy(m.matrix),(h!==m||f!==m.version||u!==n.toneMapping)&&(l.material.needsUpdate=!0,h=m,f=m.version,u=n.toneMapping),l.layers.enableAll(),w.unshift(l,l.geometry,l.material,0,0,null))}function S(w,v){w.getRGB(Cf,Wd(n)),t.buffers.color.setClear(Cf.r,Cf.g,Cf.b,v,r)}function _(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),d=new WeakMap,p!==null&&(p.dispose(),p=null)}return{getClearColor:function(){return a},setClearColor:function(w,v=1){a.set(w),o=v,S(a,o)},getClearAlpha:function(){return o},setClearAlpha:function(w){o=w,S(a,o)},render:x,addToRenderList:b,dispose:_}}function $b(n,e){let t=n.getParameter(n.MAX_VERTEX_ATTRIBS),i={},s=u(null),r=s,a=!1;function o(N,F,L,k,W){let $=!1,D=f(N,k,L,F);r!==D&&(r=D,c(r.object)),$=d(N,k,L,W),$&&p(N,k,L,W),W!==null&&e.update(W,n.ELEMENT_ARRAY_BUFFER),($||a)&&(a=!1,_(N,F,L,k),W!==null&&n.bindBuffer(n.ELEMENT_ARRAY_BUFFER,e.get(W).buffer))}function l(){return n.createVertexArray()}function c(N){return n.bindVertexArray(N)}function h(N){return n.deleteVertexArray(N)}function f(N,F,L,k){let W=k.wireframe===!0,$=i[F.id];$===void 0&&($={},i[F.id]=$);let D=N.isInstancedMesh===!0?N.id:0,H=$[D];H===void 0&&(H={},$[D]=H);let X=H[L.id];X===void 0&&(X={},H[L.id]=X);let K=X[W];return K===void 0&&(K=u(l()),X[W]=K),K}function u(N){let F=[],L=[],k=[];for(let W=0;W<t;W++)F[W]=0,L[W]=0,k[W]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:F,enabledAttributes:L,attributeDivisors:k,object:N,attributes:{},index:null}}function d(N,F,L,k){let W=r.attributes,$=F.attributes,D=0,H=L.getAttributes();for(let X in H)if(H[X].location>=0){let oe=W[X],Te=$[X];if(Te===void 0&&(X==="instanceMatrix"&&N.instanceMatrix&&(Te=N.instanceMatrix),X==="instanceColor"&&N.instanceColor&&(Te=N.instanceColor)),oe===void 0||oe.attribute!==Te||Te&&oe.data!==Te.data)return!0;D++}return r.attributesNum!==D||r.index!==k}function p(N,F,L,k){let W={},$=F.attributes,D=0,H=L.getAttributes();for(let X in H)if(H[X].location>=0){let oe=$[X];oe===void 0&&(X==="instanceMatrix"&&N.instanceMatrix&&(oe=N.instanceMatrix),X==="instanceColor"&&N.instanceColor&&(oe=N.instanceColor));let Te={};Te.attribute=oe,oe&&oe.data&&(Te.data=oe.data),W[X]=Te,D++}r.attributes=W,r.attributesNum=D,r.index=k}function y(){let N=r.newAttributes;for(let F=0,L=N.length;F<L;F++)N[F]=0}function g(N){x(N,0)}function x(N,F){let L=r.newAttributes,k=r.enabledAttributes,W=r.attributeDivisors;L[N]=1,k[N]===0&&(n.enableVertexAttribArray(N),k[N]=1),W[N]!==F&&(n.vertexAttribDivisor(N,F),W[N]=F)}function b(){let N=r.newAttributes,F=r.enabledAttributes;for(let L=0,k=F.length;L<k;L++)F[L]!==N[L]&&(n.disableVertexAttribArray(L),F[L]=0)}function S(N,F,L,k,W,$,D){D===!0?n.vertexAttribIPointer(N,F,L,W,$):n.vertexAttribPointer(N,F,L,k,W,$)}function _(N,F,L,k){y();let W=k.attributes,$=L.getAttributes(),D=F.defaultAttributeValues;for(let H in $){let X=$[H];if(X.location>=0){let K=W[H];if(K===void 0&&(H==="instanceMatrix"&&N.instanceMatrix&&(K=N.instanceMatrix),H==="instanceColor"&&N.instanceColor&&(K=N.instanceColor)),K!==void 0){let oe=K.normalized,Te=K.itemSize,Ye=e.get(K);if(Ye===void 0)continue;let G=Ye.buffer,ie=Ye.type,ye=Ye.bytesPerElement,Ae=ie===n.INT||ie===n.UNSIGNED_INT||K.gpuType===Vh;if(K.isInterleavedBufferAttribute){let ve=K.data,et=ve.isInterleavedBuffer===!0?ve.stride:ve.itemSize,Qt=K.offset;if(ve.isInstancedInterleavedBuffer||ve.isInstancedBufferAttribute){for(let Ge=0;Ge<X.locationSize;Ge++)x(X.location+Ge,ve.meshPerAttribute);N.isInstancedMesh!==!0&&k._maxInstanceCount===void 0&&(k._maxInstanceCount=ve.meshPerAttribute*ve.count)}else for(let Ge=0;Ge<X.locationSize;Ge++)g(X.location+Ge);n.bindBuffer(n.ARRAY_BUFFER,G);for(let Ge=0;Ge<X.locationSize;Ge++)S(X.location+Ge,Te/X.locationSize,ie,oe,et*ye,(Qt+Te/X.locationSize*Ge)*ye,Ae)}else{if(K.isInstancedBufferAttribute){for(let ve=0;ve<X.locationSize;ve++)x(X.location+ve,K.meshPerAttribute);N.isInstancedMesh!==!0&&k._maxInstanceCount===void 0&&(k._maxInstanceCount=K.meshPerAttribute*K.count)}else for(let ve=0;ve<X.locationSize;ve++)g(X.location+ve);n.bindBuffer(n.ARRAY_BUFFER,G);for(let ve=0;ve<X.locationSize;ve++)S(X.location+ve,Te/X.locationSize,ie,oe,Te*ye,Te/X.locationSize*ve*ye,Ae)}}else if(D!==void 0){let oe=D[H];if(oe!==void 0)switch(oe.length){case 2:n.vertexAttrib2fv(X.location,oe);break;case 3:n.vertexAttrib3fv(X.location,oe);break;case 4:n.vertexAttrib4fv(X.location,oe);break;default:n.vertexAttrib1fv(X.location,oe)}}}}b()}function w(){I();for(let N in i){let F=i[N];for(let L in F){let k=F[L];for(let W in k){let $=k[W];for(let D in $)h($[D].object),delete $[D];delete k[W]}}delete i[N]}}function v(N){if(i[N.id]===void 0)return;let F=i[N.id];for(let L in F){let k=F[L];for(let W in k){let $=k[W];for(let D in $)h($[D].object),delete $[D];delete k[W]}}delete i[N.id]}function m(N){for(let F in i){let L=i[F];for(let k in L){let W=L[k];if(W[N.id]===void 0)continue;let $=W[N.id];for(let D in $)h($[D].object),delete $[D];delete W[N.id]}}}function M(N){for(let F in i){let L=i[F],k=N.isInstancedMesh===!0?N.id:0,W=L[k];if(W!==void 0){for(let $ in W){let D=W[$];for(let H in D)h(D[H].object),delete D[H];delete W[$]}delete L[k],Object.keys(L).length===0&&delete i[F]}}}function I(){R(),a=!0,r!==s&&(r=s,c(r.object))}function R(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:o,reset:I,resetDefaultState:R,dispose:w,releaseStatesOfGeometry:v,releaseStatesOfObject:M,releaseStatesOfProgram:m,initAttributes:y,enableAttribute:g,disableUnusedAttributes:b}}function Xb(n,e,t){let i;function s(l){i=l}function r(l,c){n.drawArrays(i,l,c),t.update(c,i,1)}function a(l,c,h){h!==0&&(n.drawArraysInstanced(i,l,c,h),t.update(c,i,h))}function o(l,c,h){if(h===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(i,l,0,c,0,h);let u=0;for(let d=0;d<h;d++)u+=c[d];t.update(u,i,1)}this.setMode=s,this.render=r,this.renderInstances=a,this.renderMultiDraw=o}function qb(n,e,t,i){let s;function r(){if(s!==void 0)return s;if(e.has("EXT_texture_filter_anisotropic")===!0){let m=e.get("EXT_texture_filter_anisotropic");s=n.getParameter(m.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function a(m){return!(m!==zi&&i.convert(m)!==n.getParameter(n.IMPLEMENTATION_COLOR_READ_FORMAT))}function o(m){let M=m===Oi&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(m!==Xn&&m!==kn&&!M&&i.convert(m)!==n.getParameter(n.IMPLEMENTATION_COLOR_READ_TYPE))}function l(m){if(m==="highp"){if(n.getShaderPrecisionFormat(n.VERTEX_SHADER,n.HIGH_FLOAT).precision>0&&n.getShaderPrecisionFormat(n.FRAGMENT_SHADER,n.HIGH_FLOAT).precision>0)return"highp";m="mediump"}return m==="mediump"&&n.getShaderPrecisionFormat(n.VERTEX_SHADER,n.MEDIUM_FLOAT).precision>0&&n.getShaderPrecisionFormat(n.FRAGMENT_SHADER,n.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=t.precision!==void 0?t.precision:"highp",h=l(c);h!==c&&(Be("WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);let f=t.reversedDepthBuffer===!0&&e.has("EXT_clip_control"),u=t.logarithmicDepthBuffer===!0&&f===!1;t.reversedDepthBuffer===!0&&f===!1&&Be("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer."),t.logarithmicDepthBuffer===!0&&f===!0&&Be("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");let d=n.getParameter(n.MAX_TEXTURE_IMAGE_UNITS),p=n.getParameter(n.MAX_VERTEX_TEXTURE_IMAGE_UNITS),y=n.getParameter(n.MAX_TEXTURE_SIZE),g=n.getParameter(n.MAX_CUBE_MAP_TEXTURE_SIZE),x=n.getParameter(n.MAX_VERTEX_ATTRIBS),b=n.getParameter(n.MAX_VERTEX_UNIFORM_VECTORS),S=n.getParameter(n.MAX_VARYING_VECTORS),_=n.getParameter(n.MAX_FRAGMENT_UNIFORM_VECTORS),w=n.getParameter(n.MAX_SAMPLES),v=n.getParameter(n.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:a,textureTypeReadable:o,precision:c,logarithmicDepthBuffer:u,reversedDepthBuffer:f,maxTextures:d,maxVertexTextures:p,maxTextureSize:y,maxCubemapSize:g,maxAttributes:x,maxVertexUniforms:b,maxVaryings:S,maxFragmentUniforms:_,maxSamples:w,samples:v}}function Yb(n){let e=this,t=null,i=0,s=!1,r=!1,a=new ei,o=new Ze,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(f,u){let d=f.length!==0||u||i!==0||s;return s=u,i=f.length,d},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(f,u){t=h(f,u,0)},this.setState=function(f,u,d){let p=f.clippingPlanes,y=f.clipIntersection,g=f.clipShadows,x=n.get(f);if(!s||p===null||p.length===0||r&&!g)r?h(null):c();else{let b=r?0:i,S=b*4,_=x.clippingState||null;l.value=_,_=h(p,u,S,d);for(let w=0;w!==S;++w)_[w]=t[w];x.clippingState=_,this.numIntersection=y?this.numPlanes:0,this.numPlanes+=b}};function c(){l.value!==t&&(l.value=t,l.needsUpdate=i>0),e.numPlanes=i,e.numIntersection=0}function h(f,u,d,p){let y=f!==null?f.length:0,g=null;if(y!==0){if(g=l.value,p!==!0||g===null){let x=d+y*4,b=u.matrixWorldInverse;o.getNormalMatrix(b),(g===null||g.length<x)&&(g=new Float32Array(x));for(let S=0,_=d;S!==y;++S,_+=4)a.copy(f[S]).applyMatrix4(b,o),a.normal.toArray(g,_),g[_+3]=a.constant}l.value=g,l.needsUpdate=!0}return e.numPlanes=y,e.numIntersection=0,g}}var Mg=256,Zb=3,Jb=20,Gg=256,Vg=16,Kb=3,jb=new z,Qb=new Fe,no=class n{constructor(e){this._renderer=e,this._cubeSize=0,this._sourceTarget=null,this._cubeMapGenerator=new Pf(e,"PMREM"),this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(e,t=0,i=.1,s=100,r={}){let{size:a=256,position:o=jb}=r,l=this._renderer;this._setSize(a);let c=this._allocateTarget(),h=this._getSourceTarget(!0);t>0&&(h.texture.mipmapsAutoUpdate=!1);let f=l.autoClear,u=l.autoClearColor,d=l.autoClearDepth,p=l.autoClearStencil,y=e.background;l.autoClear=!0,l.autoClearColor=!0,l.autoClearDepth=!0,l.autoClearStencil=!0,y===null&&(e.background=l.getClearColor(Qb));let g=new Ya(i,s,h);return g.position.copy(o),g.update(l,e),l.autoClear=f,l.autoClearColor=u,l.autoClearDepth=d,l.autoClearStencil=p,e.background=y,t>0&&(h.texture.mipmapsAutoUpdate=!0,this._blur(c,t)),this._applyPMREM(c),c}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubeMapGenerator.compileCubemapShader()}compileEquirectangularShader(){this._cubeMapGenerator.compileEquirectangularShader()}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._cubeMapGenerator.dispose()}static lodToRoughness(e,t){return t>0?1-Math.sqrt(1-e/t):0}_setSize(e){this._cubeSize=Math.max(Mg,Rf(e))}_fromTexture(e,t){e.mapping===Is||e.mapping===ir?this._setSize(e.image.length===0?Mg:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4);let i=t||this._allocateTarget();return this._cubeMapGenerator.fromTexture(e,this._getSourceTarget()),this._applyPMREM(i),i}_allocateTarget(){let e=this._cubeSize,t=Lf(e,!1,!1),i=Math.log2(e)-Zb;for(let s=0;s<=i;s++)t.texture.mipmaps.push({width:e>>s,height:e>>s});return t.texture.name="PMREM",t.texture.isPMREMTexture=!0,t}_getSourceTarget(e=!1){let t=this._cubeSize,i=this._sourceTarget;return(i===null||i.width!==t||e&&i.depthBuffer===!1)&&(i!==null&&i.dispose(),this._sourceTarget=Lf(t,!0,e)),this._sourceTarget}_applyPMREM(e){this._ggxMaterial===null&&(this._ggxMaterial=eM(),this._integrationMaterial=tM());let t=this._cubeSize,i=e.texture.mipmaps.length-1,s=this._ggxMaterial.uniforms;s.envMap.value=this._sourceTarget.texture;let r=this._integrationMaterial.uniforms;r.envMap.value=this._sourceTarget.texture,r.sourceLod.value=Math.log2(t/Vg);for(let a=0;a<=i;a++){let o=n.lodToRoughness(a,i);if(a>i-Kb)r.roughness.value=o,this._cubeMapGenerator.render(e,a,this._integrationMaterial);else{let l=o>0?Math.log2(t)+.5*Math.log2(6/(Gg*Math.pow(o,4)))+.5:0;s.roughness.value=o,s.lodBias.value=l,this._cubeMapGenerator.render(e,a,this._ggxMaterial)}}}_blur(e,t){this._blurMaterial===null&&(this._blurMaterial=nM());let i=this._blurMaterial,s=i.uniforms,r=this._sourceTarget;s.sigma.value=Math.min(t,Math.PI)/Math.SQRT2,s.envMap.value=r.texture,this._cubeMapGenerator.render(e,0,i),s.envMap.value=e.texture,this._cubeMapGenerator.render(r,0,i)}};function eM(){return io("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${Gg}u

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
	`)}function tM(){return io("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:Vg}},`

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
	`)}function nM(){return io("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${Jb}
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
	`)}function iM(n){let e=new WeakMap,t=new WeakMap,i=null;function s(u,d=!1){return u==null?null:d?a(u):r(u)}function r(u){if(u&&u.isTexture){let d=u.mapping;if(d===Sl||d===Tl)if(e.has(u)){let p=e.get(u).texture;return o(p,u.mapping)}else{let p=u.image;if(p&&p.height>0){let y=new Ul(p.height);return y.fromEquirectangularTexture(n,u),e.set(u,y),u.addEventListener("dispose",c),o(y.texture,u.mapping)}else return null}}return u}function a(u){if(u&&u.isTexture&&u.isPMREMTexture!==!0){let d=u.mapping,p=d===Sl||d===Tl,y=d===Is||d===ir;if(p||y){let g=t.get(u),x=g!==void 0?g.texture.pmremVersion:0;if(u.isRenderTargetTexture&&u.pmremVersion!==x)return i===null&&(i=new no(n)),g=p?i.fromEquirectangular(u,g):i.fromCubemap(u,g),g.texture.pmremVersion=u.pmremVersion,t.set(u,g),g.texture;if(g!==void 0)return g.texture;{let b=u.image;return p&&b&&b.height>0||y&&b&&l(b)?(i===null&&(i=new no(n)),g=p?i.fromEquirectangular(u):i.fromCubemap(u),g.texture.pmremVersion=u.pmremVersion,t.set(u,g),u.addEventListener("dispose",h),g.texture):null}}}return u}function o(u,d){return d===Sl?u.mapping=Is:d===Tl&&(u.mapping=ir),u}function l(u){let d=0,p=6;for(let y=0;y<p;y++)u[y]!==void 0&&d++;return d===p}function c(u){let d=u.target;d.removeEventListener("dispose",c);let p=e.get(d);p!==void 0&&(e.delete(d),p.dispose())}function h(u){let d=u.target;d.removeEventListener("dispose",h);let p=t.get(d);p!==void 0&&(t.delete(d),p.dispose())}function f(){e=new WeakMap,t=new WeakMap,i!==null&&(i.dispose(),i=null)}return{get:s,dispose:f}}function sM(n){let e={};function t(i){if(e[i]!==void 0)return e[i];let s=n.getExtension(i);return e[i]=s,s}return{has:function(i){return t(i)!==null},init:function(){t("EXT_color_buffer_float"),t("WEBGL_clip_cull_distance"),t("OES_texture_float_linear"),t("EXT_color_buffer_half_float"),t("WEBGL_multisampled_render_to_texture"),t("WEBGL_render_shared_exponent")},get:function(i){let s=t(i);return s===null&&es("WebGLRenderer: "+i+" extension not supported."),s}}}function rM(n,e,t,i){let s={},r=new WeakMap,a=new FinalizationRegistry(p=>delete s[p]);function o(p){l(p.target)}function l(p){p.index!==null&&e.remove(p.index);for(let g in p.attributes)e.remove(p.attributes[g]);p.removeEventListener("dispose",o),delete s[p.id],a.unregister(p);let y=r.get(p);y&&(e.remove(y),r.delete(p)),i.releaseStatesOfGeometry(p),p.isInstancedBufferGeometry===!0&&delete p._maxInstanceCount,t.memory.geometries--}function c(p,y){return s[y.id]!==void 0||(y.addEventListener("dispose",o),s[y.id]=new WeakRef(y),a.register(y,y.id,y),t.memory.geometries++),y}function h(p){let y=p.attributes;for(let g in y)e.update(y[g],n.ARRAY_BUFFER)}function f(p){let y=p.index,g=p.attributes.position,x=0;if(g===void 0)return;let b=y!==null?y.count:g.count-1,S=g.count>=65535?ka:Ba,_=new S(Math.ceil(b/3)*6,1),w=_.array;if(y!==null){let m=y.array;x=y.version;for(let M=0,I=0;M<b;M+=3){let R=m[M+0],N=m[M+1],F=m[M+2];w[I++]=R,w[I++]=N,w[I++]=N,w[I++]=F,w[I++]=F,w[I++]=R}}else{x=g.version;for(let m=0,M=0;m<b;m+=3){let I=m+0,R=m+1,N=m+2;w[M++]=I,w[M++]=R,w[M++]=R,w[M++]=N,w[M++]=N,w[M++]=I}}_.version=x;let v=r.get(p);v&&e.remove(v),r.set(p,_)}function u(p){let y=r.get(p);if(y){let g=p.index;g!==null&&y.version<g.version&&f(p)}else f(p);return r.get(p)}function d(){for(let p in s){let y=s[p].deref();y!==void 0&&l(y)}}return{get:c,update:h,getWireframeAttribute:u,dispose:d}}function aM(n,e,t){let i;function s(f){i=f}let r,a;function o(f){r=f.type,a=f.bytesPerElement}function l(f,u){n.drawElements(i,u,r,f*a),t.update(u,i,1)}function c(f,u,d){d!==0&&(n.drawElementsInstanced(i,u,r,f*a,d),t.update(u,i,d))}function h(f,u,d){if(d===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(i,u,0,r,f,0,d);let y=0;for(let g=0;g<d;g++)y+=u[g];t.update(y,i,1)}this.setMode=s,this.setIndex=o,this.render=l,this.renderInstances=c,this.renderMultiDraw=h}function oM(n){let e={geometries:0,textures:0},t={frame:0,calls:0,triangles:0,points:0,lines:0};function i(r,a,o){switch(t.calls++,a){case n.TRIANGLES:t.triangles+=o*(r/3);break;case n.LINES:t.lines+=o*(r/2);break;case n.LINE_STRIP:t.lines+=o*(r-1);break;case n.LINE_LOOP:t.lines+=o*r;break;case n.POINTS:t.points+=o*r;break;default:He("WebGLInfo: Unknown draw mode:",a);break}}function s(){t.calls=0,t.triangles=0,t.points=0,t.lines=0}return{memory:e,render:t,programs:null,autoReset:!0,reset:s,update:i}}function lM(n,e,t){let i=new WeakMap,s=new Pt;function r(a,o,l){let c=a.morphTargetInfluences,h=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,f=h!==void 0?h.length:0,u=i.get(o);if(u===void 0||u.count!==f){let I=function(){m.dispose(),i.delete(o),o.removeEventListener("dispose",I)};u!==void 0&&u.texture.dispose();let d=o.morphAttributes.position!==void 0,p=o.morphAttributes.normal!==void 0,y=o.morphAttributes.color!==void 0,g=o.morphAttributes.position||[],x=o.morphAttributes.normal||[],b=o.morphAttributes.color||[],S=0;d===!0&&(S=1),p===!0&&(S=2),y===!0&&(S=3);let _=o.attributes.position.count*S,w=1;_>e.maxTextureSize&&(w=Math.ceil(_/e.maxTextureSize),_=e.maxTextureSize);let v=new Float32Array(_*w*4*f),m=new Qo(v,_,w,f);m.type=kn,m.needsUpdate=!0;let M=S*4;for(let R=0;R<f;R++){let N=g[R],F=x[R],L=b[R],k=_*w*4*R;for(let W=0;W<N.count;W++){let $=W*M;d===!0&&(s.fromBufferAttribute(N,W),v[k+$+0]=s.x,v[k+$+1]=s.y,v[k+$+2]=s.z,v[k+$+3]=0),p===!0&&(s.fromBufferAttribute(F,W),v[k+$+4]=s.x,v[k+$+5]=s.y,v[k+$+6]=s.z,v[k+$+7]=0),y===!0&&(s.fromBufferAttribute(L,W),v[k+$+8]=s.x,v[k+$+9]=s.y,v[k+$+10]=s.z,v[k+$+11]=L.itemSize===4?s.w:1)}}u={count:f,texture:m,size:new xe(_,w)},i.set(o,u),o.addEventListener("dispose",I)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)l.getUniforms().setValue(n,"morphTexture",a.morphTexture,t);else{let d=0;for(let y=0;y<c.length;y++)d+=c[y];let p=o.morphTargetsRelative?1:1-d;l.getUniforms().setValue(n,"morphTargetBaseInfluence",p),l.getUniforms().setValue(n,"morphTargetInfluences",c)}l.getUniforms().setValue(n,"morphTargetsTexture",u.texture,t),l.getUniforms().setValue(n,"morphTargetsTextureSize",u.size)}return{update:r}}function cM(n,e,t,i,s){let r=new WeakMap;function a(c){let h=s.render.frame,f=c.geometry,u=e.get(c,f);if(r.get(u)!==h&&(e.update(u),r.set(u,h)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),r.get(c)!==h&&(t.update(c.instanceMatrix,n.ARRAY_BUFFER),c.instanceColor!==null&&t.update(c.instanceColor,n.ARRAY_BUFFER),r.set(c,h))),c.isSkinnedMesh){let d=c.skeleton;r.get(d)!==h&&(d.update(),r.set(d,h))}return u}function o(){r=new WeakMap}function l(c){let h=c.target;h.removeEventListener("dispose",l),i.releaseStatesOfObject(h),t.remove(h.instanceMatrix),h.instanceColor!==null&&t.remove(h.instanceColor)}return{update:a,dispose:o}}var hM={[wd]:"LINEAR_TONE_MAPPING",[Sd]:"REINHARD_TONE_MAPPING",[Td]:"CINEON_TONE_MAPPING",[Ed]:"ACES_FILMIC_TONE_MAPPING",[Rd]:"AGX_TONE_MAPPING",[ja]:"NEUTRAL_TONE_MAPPING",[Ad]:"CUSTOM_TONE_MAPPING"};function fM(n,e,t,i,s,r){let a=new ti(e,t,{type:n,depthBuffer:s,stencilBuffer:r,samples:i?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),o=null,l=null,c=null,h=new Gt;h.setAttribute("position",new je([-1,3,0,-1,-1,0,3,-1,0],3)),h.setAttribute("uv",new je([0,2,0,0,2,0],2));let f=new Th({uniforms:{tDiffuse:{value:null}},vertexShader:`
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
			}`,depthTest:!1,depthWrite:!1}),u=new tt(h,f),d=new _l(-1,1,1,-1,0,1),p=null,y=null,g=!1,x,b=null,S=[],_=!1,w=performance.now();this.setSize=function(v,m){a.setSize(v,m),o!==null&&o.setSize(v,m),l!==null&&l.setSize(v,m);for(let M=0;M<S.length;M++){let I=S[M];I.setSize&&I.setSize(v,m)}},this.setEffects=function(v){S=v,_=S.length>0&&S[0].isRenderPass===!0;let m=a.width,M=a.height;S.length>0&&o===null&&(o=new ti(m,M,{type:Oi,depthBuffer:!1,stencilBuffer:!1}),l=new ti(m,M,{type:Oi,depthBuffer:!1,stencilBuffer:!1}));let I=s===!0&&S.some(R=>R.needsDepthTexture===!0);I!==(a.depthTexture!==null)&&(I===!0&&c===null&&(c=new As(m,M),r===!0&&(c.format=as,c.type=Hr)),a.dispose(),a.depthTexture=I?c:null,a.resolveDepthBuffer=I,a.storeMultisampledDepthBuffer=I);for(let R=0;R<S.length;R++){let N=S[R];N.setSize&&N.setSize(m,M),I&&N.needsDepthTexture===!0&&N.setDepthTexture&&N.setDepthTexture(c)}},this.begin=function(v,m){if(g||v.toneMapping===rs&&S.length===0)return!1;if(b=m,m!==null){let M=m.width,I=m.height;(a.width!==M||a.height!==I)&&this.setSize(M,I)}return _===!1&&v.setRenderTarget(a),x=v.toneMapping,v.toneMapping=rs,!0},this.hasRenderPass=function(){return _},this.end=function(v){v.toneMapping=x,g=!0;let m=performance.now(),M=(m-w)/1e3;w=m;let I=a,R=o;for(let N=0;N<S.length;N++){let F=S[N];F.enabled!==!1&&(F.render(v,R,I,M),F.needsSwap!==!1&&(I=R,R=R===o?l:o))}if(p!==v.outputColorSpace||y!==v.toneMapping){p=v.outputColorSpace,y=v.toneMapping,f.defines={},pt.getTransfer(p)===wt&&(f.defines.SRGB_TRANSFER="");let N=hM[y];N&&(f.defines[N]=""),f.needsUpdate=!0}f.uniforms.tDiffuse.value=I.texture,v.setRenderTarget(b),v.render(u,d),b=null,g=!1},this.isCompositing=function(){return g},this.dispose=function(){a.dispose(),o!==null&&o.dispose(),l!==null&&l.dispose(),c!==null&&c.dispose(),h.dispose(),f.dispose()}}var Wg=new On,$g=new As(1,1),Xg=new rl(1),qg=new Qo,Yg=new uh,Zg=new sl,wg=[],Sg=[],Tg=new Float32Array(16),Eg=new Float32Array(9),Ag=new Float32Array(4);function so(n,e,t){let i=n[0];if(i<=0||i>0)return n;let s=e*t,r=wg[s];if(r===void 0&&(r=new Float32Array(s),wg[s]=r),e!==0){i.toArray(r,0);for(let a=1,o=0;a!==e;++a)o+=t,n[a].toArray(r,o)}return r}function on(n,e){if(n.length!==e.length)return!1;for(let t=0,i=n.length;t<i;t++)if(n[t]!==e[t])return!1;return!0}function ln(n,e){for(let t=0,i=e.length;t<i;t++)n[t]=e[t]}function Nf(n,e){let t=Sg[e];t===void 0&&(t=new Int32Array(e),Sg[e]=t);for(let i=0;i!==e;++i)t[i]=n.allocateTextureUnit();return t}function uM(n,e){let t=this.cache;t[0]!==e&&(n.uniform1f(this.addr,e),t[0]=e)}function dM(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(n.uniform2f(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(on(t,e))return;n.uniform2fv(this.addr,e),ln(t,e)}}function pM(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(n.uniform3f(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else if(e.r!==void 0)(t[0]!==e.r||t[1]!==e.g||t[2]!==e.b)&&(n.uniform3f(this.addr,e.r,e.g,e.b),t[0]=e.r,t[1]=e.g,t[2]=e.b);else{if(on(t,e))return;n.uniform3fv(this.addr,e),ln(t,e)}}function mM(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(n.uniform4f(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(on(t,e))return;n.uniform4fv(this.addr,e),ln(t,e)}}function gM(n,e){let t=this.cache,i=e.elements;if(i===void 0){if(on(t,e))return;n.uniformMatrix2fv(this.addr,!1,e),ln(t,e)}else{if(on(t,i))return;Ag.set(i),n.uniformMatrix2fv(this.addr,!1,Ag),ln(t,i)}}function xM(n,e){let t=this.cache,i=e.elements;if(i===void 0){if(on(t,e))return;n.uniformMatrix3fv(this.addr,!1,e),ln(t,e)}else{if(on(t,i))return;Eg.set(i),n.uniformMatrix3fv(this.addr,!1,Eg),ln(t,i)}}function yM(n,e){let t=this.cache,i=e.elements;if(i===void 0){if(on(t,e))return;n.uniformMatrix4fv(this.addr,!1,e),ln(t,e)}else{if(on(t,i))return;Tg.set(i),n.uniformMatrix4fv(this.addr,!1,Tg),ln(t,i)}}function _M(n,e){let t=this.cache;e=Number(e),t[0]!==e&&(n.uniform1i(this.addr,e),t[0]=e)}function vM(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(n.uniform2i(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(on(t,e))return;n.uniform2iv(this.addr,e),ln(t,e)}}function bM(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(n.uniform3i(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(on(t,e))return;n.uniform3iv(this.addr,e),ln(t,e)}}function MM(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(n.uniform4i(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(on(t,e))return;n.uniform4iv(this.addr,e),ln(t,e)}}function wM(n,e){let t=this.cache;t[0]!==e&&(n.uniform1ui(this.addr,e),t[0]=e)}function SM(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(n.uniform2ui(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(on(t,e))return;n.uniform2uiv(this.addr,e),ln(t,e)}}function TM(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(n.uniform3ui(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(on(t,e))return;n.uniform3uiv(this.addr,e),ln(t,e)}}function EM(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(n.uniform4ui(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(on(t,e))return;n.uniform4uiv(this.addr,e),ln(t,e)}}function Df(n){return n.version===0&&(n.compareFunction=Bd,n.needsUpdate=!0),n}function AM(n,e,t){let i=this.cache,s=t.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s);let r;this.type===n.SAMPLER_2D_SHADOW?r=Df($g):r=Wg,t.setTexture2D(e||r,s)}function RM(n,e,t){let i=this.cache,s=t.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s),t.setTexture3D(e||Yg,s)}function CM(n,e,t){let i=this.cache,s=t.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s);let r;this.type===n.SAMPLER_CUBE_SHADOW?r=Df(Xg):r=Zg,t.setTextureCube(e||r,s)}function IM(n,e,t){let i=this.cache,s=t.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s),t.setTexture2DArray(e||qg,s)}function PM(n){switch(n){case 5126:return uM;case 35664:return dM;case 35665:return pM;case 35666:return mM;case 35674:return gM;case 35675:return xM;case 35676:return yM;case 5124:case 35670:return _M;case 35667:case 35671:return vM;case 35668:case 35672:return bM;case 35669:case 35673:return MM;case 5125:return wM;case 36294:return SM;case 36295:return TM;case 36296:return EM;case 35678:case 36198:case 36298:case 36306:case 35682:return AM;case 35679:case 36299:case 36307:return RM;case 35680:case 36300:case 36308:case 36293:return CM;case 36289:case 36303:case 36311:case 36292:return IM}}function LM(n,e){n.uniform1fv(this.addr,e)}function NM(n,e){let t=so(e,this.size,2);n.uniform2fv(this.addr,t)}function DM(n,e){let t=so(e,this.size,3);n.uniform3fv(this.addr,t)}function UM(n,e){let t=so(e,this.size,4);n.uniform4fv(this.addr,t)}function FM(n,e){let t=so(e,this.size,4);n.uniformMatrix2fv(this.addr,!1,t)}function OM(n,e){let t=so(e,this.size,9);n.uniformMatrix3fv(this.addr,!1,t)}function zM(n,e){let t=so(e,this.size,16);n.uniformMatrix4fv(this.addr,!1,t)}function BM(n,e){n.uniform1iv(this.addr,e)}function kM(n,e){n.uniform2iv(this.addr,e)}function HM(n,e){n.uniform3iv(this.addr,e)}function GM(n,e){n.uniform4iv(this.addr,e)}function VM(n,e){n.uniform1uiv(this.addr,e)}function WM(n,e){n.uniform2uiv(this.addr,e)}function $M(n,e){n.uniform3uiv(this.addr,e)}function XM(n,e){n.uniform4uiv(this.addr,e)}function qM(n,e,t){let i=this.cache,s=e.length,r=Nf(t,s);on(i,r)||(n.uniform1iv(this.addr,r),ln(i,r));let a;this.type===n.SAMPLER_2D_SHADOW?a=Df($g):a=Wg;for(let o=0;o!==s;++o)t.setTexture2D(e[o]||a,r[o])}function YM(n,e,t){let i=this.cache,s=e.length,r=Nf(t,s);on(i,r)||(n.uniform1iv(this.addr,r),ln(i,r));for(let a=0;a!==s;++a)t.setTexture3D(e[a]||Yg,r[a])}function ZM(n,e,t){let i=this.cache,s=e.length,r=Nf(t,s);on(i,r)||(n.uniform1iv(this.addr,r),ln(i,r));let a;this.type===n.SAMPLER_CUBE_SHADOW?a=Df(Xg):a=Zg;for(let o=0;o!==s;++o)t.setTextureCube(e[o]||a,r[o])}function JM(n,e,t){let i=this.cache,s=e.length,r=Nf(t,s);on(i,r)||(n.uniform1iv(this.addr,r),ln(i,r));for(let a=0;a!==s;++a)t.setTexture2DArray(e[a]||qg,r[a])}function KM(n){switch(n){case 5126:return LM;case 35664:return NM;case 35665:return DM;case 35666:return UM;case 35674:return FM;case 35675:return OM;case 35676:return zM;case 5124:case 35670:return BM;case 35667:case 35671:return kM;case 35668:case 35672:return HM;case 35669:case 35673:return GM;case 5125:return VM;case 36294:return WM;case 36295:return $M;case 36296:return XM;case 35678:case 36198:case 36298:case 36306:case 35682:return qM;case 35679:case 36299:case 36307:return YM;case 35680:case 36300:case 36308:case 36293:return ZM;case 36289:case 36303:case 36311:case 36292:return JM}}var Kd=class{constructor(e,t,i){this.id=e,this.addr=i,this.cache=[],this.type=t.type,this.setValue=PM(t.type)}},jd=class{constructor(e,t,i){this.id=e,this.addr=i,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=KM(t.type)}},Qd=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,i){let s=this.seq;for(let r=0,a=s.length;r!==a;++r){let o=s[r];o.setValue(e,t[o.id],i)}}},Yd=/(\w+)(\])?(\[|\.)?/g;function Rg(n,e){n.seq.push(e),n.map[e.id]=e}function jM(n,e,t){let i=n.name,s=i.length;for(Yd.lastIndex=0;;){let r=Yd.exec(i),a=Yd.lastIndex,o=r[1],l=r[2]==="]",c=r[3];if(l&&(o=o|0),c===void 0||c==="["&&a+2===s){Rg(t,c===void 0?new Kd(o,n,e):new jd(o,n,e));break}else{let f=t.map[o];f===void 0&&(f=new Qd(o),Rg(t,f)),t=f}}}var to=class{constructor(e,t){this.seq=[],this.map={};let i=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let a=0;a<i;++a){let o=e.getActiveUniform(t,a),l=e.getUniformLocation(t,o.name);jM(o,l,this)}let s=[],r=[];for(let a of this.seq)a.type===e.SAMPLER_2D_SHADOW||a.type===e.SAMPLER_CUBE_SHADOW||a.type===e.SAMPLER_2D_ARRAY_SHADOW?s.push(a):r.push(a);s.length>0&&(this.seq=s.concat(r))}setValue(e,t,i,s){let r=this.map[t];r!==void 0&&r.setValue(e,i,s)}setOptional(e,t,i){let s=t[i];s!==void 0&&this.setValue(e,i,s)}static upload(e,t,i,s){for(let r=0,a=t.length;r!==a;++r){let o=t[r],l=i[o.id];l.needsUpdate!==!1&&o.setValue(e,l.value,s)}}static seqWithValue(e,t){let i=[];for(let s=0,r=e.length;s!==r;++s){let a=e[s];a.id in t&&i.push(a)}return i}};function Cg(n,e,t){let i=n.createShader(e);return n.shaderSource(i,t),n.compileShader(i),i}var QM=37297,e2=0;function t2(n,e){let t=n.split(`
`),i=[],s=Math.max(e-6,0),r=Math.min(e+6,t.length);for(let a=s;a<r;a++){let o=a+1;i.push(`${o===e?">":" "} ${o}: ${t[a]}`)}return i.join(`
`)}var Ig=new Ze;function n2(n){pt._getMatrix(Ig,pt.workingColorSpace,n);let e=`mat3( ${Ig.elements.map(t=>t.toFixed(4))} )`;switch(pt.getTransfer(n)){case Ko:return[e,"LinearTransferOETF"];case wt:return[e,"sRGBTransferOETF"];default:return Be("WebGLProgram: Unsupported color space: ",n),[e,"LinearTransferOETF"]}}function Pg(n,e,t){let i=n.getShaderParameter(e,n.COMPILE_STATUS),r=(n.getShaderInfoLog(e)||"").trim();if(i&&r==="")return"";let a=/ERROR: 0:(\d+)/.exec(r);if(a){let o=parseInt(a[1]);return t.toUpperCase()+`

`+r+`

`+t2(n.getShaderSource(e),o)}else return r}function i2(n,e){let t=n2(e);return[`vec4 ${n}( vec4 value ) {`,`	return ${t[1]}( vec4( ${t[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}var s2={[wd]:"Linear",[Sd]:"Reinhard",[Td]:"Cineon",[Ed]:"ACESFilmic",[Rd]:"AgX",[ja]:"Neutral",[Ad]:"Custom"};function r2(n,e){let t=s2[e];return t===void 0?(Be("WebGLProgram: Unsupported toneMapping:",e),"vec3 "+n+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+n+"( vec3 color ) { return "+t+"ToneMapping( color ); }"}var If=new z;function a2(){pt.getLuminanceCoefficients(If);let n=If.x.toFixed(4),e=If.y.toFixed(4),t=If.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${n}, ${e}, ${t} );`,"	return dot( weights, rgb );","}"].join(`
`)}function o2(n){return[n.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",n.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(Dl).join(`
`)}function l2(n){let e=[];for(let t in n){let i=n[t];i!==!1&&e.push("#define "+t+" "+i)}return e.join(`
`)}function c2(n,e){let t={},i=n.getProgramParameter(e,n.ACTIVE_ATTRIBUTES);for(let s=0;s<i;s++){let r=n.getActiveAttrib(e,s),a=r.name,o=1;r.type===n.FLOAT_MAT2&&(o=2),r.type===n.FLOAT_MAT3&&(o=3),r.type===n.FLOAT_MAT4&&(o=4),t[a]={type:r.type,location:n.getAttribLocation(e,a),locationSize:o}}return t}function Dl(n){return n!==""}function Lg(n,e){let t=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return n.replace(/NUM_SUN_LIGHTS/g,e.numSunLights).replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,t).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,e.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,e.numLightProbeGrids)}function Ng(n,e){return n.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}var h2=/^[ \t]*#include +<([\w\d./]+)>/gm;function ep(n){return n.replace(h2,f2)}function f2(n,e){let t=at[e];if(t===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+e+">");return ep(t)}var u2=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function Dg(n){return n.replace(u2,d2)}function d2(n,e,t,i){let s="";for(let r=parseInt(e);r<parseInt(t);r++)s+=i.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function Ug(n){let e=`precision ${n.precision} float;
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
	`;return n.precision==="highp"?e+=`
#define HIGH_PRECISION`:n.precision==="mediump"?e+=`
#define MEDIUM_PRECISION`:n.precision==="lowp"&&(e+=`
#define LOW_PRECISION`),e}var p2={[Or]:"SHADOWMAP_TYPE_PCF",[Za]:"SHADOWMAP_TYPE_VSM"};function m2(n){return p2[n.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var g2={[ir]:"ENVMAP_MODE_REFRACTION"};function x2(n){return n.envMap===!1?"ENVMAP_MODE_REFLECTION":g2[n.envMapMode]||"ENVMAP_MODE_REFLECTION"}var y2={[Md]:"ENVMAP_BLENDING_MULTIPLY",[Z0]:"ENVMAP_BLENDING_MIX",[J0]:"ENVMAP_BLENDING_ADD"};function _2(n){return n.envMap===!1?"ENVMAP_BLENDING_NONE":y2[n.combine]||"ENVMAP_BLENDING_NONE"}function v2(n,e,t,i){let s=n.getContext(),r=t.defines,a=t.vertexShader,o=t.fragmentShader,l=m2(t),c=t.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",h=x2(t),f=_2(t),u=o2(t),d=l2(r),p=s.createProgram(),y,g,x=t.glslVersion?"#version "+t.glslVersion+`
`:"";t.isRawShaderMaterial?(y=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,d].filter(Dl).join(`
`),y.length>0&&(y+=`
`),g=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,d].filter(Dl).join(`
`),g.length>0&&(g+=`
`)):(y=[Ug(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,d,t.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",t.batching?"#define USE_BATCHING":"",t.batchingColor?"#define USE_BATCHING_COLOR":"",t.instancing?"#define USE_INSTANCING":"",t.instancingColor?"#define USE_INSTANCING_COLOR":"",t.instancingMorph?"#define USE_INSTANCING_MORPH":"",t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.map?"#define USE_MAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+h:"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.displacementMap?"#define USE_DISPLACEMENTMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.mapUv?"#define MAP_UV "+t.mapUv:"",t.alphaMapUv?"#define ALPHAMAP_UV "+t.alphaMapUv:"",t.lightMapUv?"#define LIGHTMAP_UV "+t.lightMapUv:"",t.aoMapUv?"#define AOMAP_UV "+t.aoMapUv:"",t.emissiveMapUv?"#define EMISSIVEMAP_UV "+t.emissiveMapUv:"",t.bumpMapUv?"#define BUMPMAP_UV "+t.bumpMapUv:"",t.normalMapUv?"#define NORMALMAP_UV "+t.normalMapUv:"",t.displacementMapUv?"#define DISPLACEMENTMAP_UV "+t.displacementMapUv:"",t.metalnessMapUv?"#define METALNESSMAP_UV "+t.metalnessMapUv:"",t.roughnessMapUv?"#define ROUGHNESSMAP_UV "+t.roughnessMapUv:"",t.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+t.anisotropyMapUv:"",t.clearcoatMapUv?"#define CLEARCOATMAP_UV "+t.clearcoatMapUv:"",t.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+t.clearcoatNormalMapUv:"",t.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+t.clearcoatRoughnessMapUv:"",t.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+t.diffuseRoughnessMapUv:"",t.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+t.iridescenceMapUv:"",t.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+t.iridescenceThicknessMapUv:"",t.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+t.sheenColorMapUv:"",t.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+t.sheenRoughnessMapUv:"",t.specularMapUv?"#define SPECULARMAP_UV "+t.specularMapUv:"",t.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+t.specularColorMapUv:"",t.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+t.specularIntensityMapUv:"",t.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+t.transmissionMapUv:"",t.thicknessMapUv?"#define THICKNESSMAP_UV "+t.thicknessMapUv:"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexNormals?"#define HAS_NORMAL":"",t.vertexColors?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.flatShading?"#define FLAT_SHADED":"",t.skinning?"#define USE_SKINNING":"",t.morphTargets?"#define USE_MORPHTARGETS":"",t.morphNormals&&t.flatShading===!1?"#define USE_MORPHNORMALS":"",t.morphColors?"#define USE_MORPHCOLORS":"",t.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+t.morphTextureStride:"",t.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+t.morphTargetsCount:"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.sizeAttenuation?"#define USE_SIZEATTENUATION":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(Dl).join(`
`),g=[Ug(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,d,t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",t.map?"#define USE_MAP":"",t.matcap?"#define USE_MATCAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+c:"",t.envMap?"#define "+h:"",t.envMap?"#define "+f:"",t.envMapPMREM?"#define ENVMAP_MAX_LOD "+t.envMapMaxLod+".0":"",t.envMapPMREM?"#define ENVMAP_SIZE "+t.envMapSize+".0":"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoat?"#define USE_CLEARCOAT":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",t.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",t.dispersion?"#define USE_DISPERSION":"",t.retroreflection?"#define USE_RETROREFLECTION":"",t.iridescence?"#define USE_IRIDESCENCE":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaTest?"#define USE_ALPHATEST":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.sheen?"#define USE_SHEEN":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors||t.instancingColor?"#define USE_COLOR":"",t.vertexAlphas||t.batchingColor?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.gradientMap?"#define USE_GRADIENTMAP":"",t.flatShading?"#define FLAT_SHADED":"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",t.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",t.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",t.toneMapping!==rs?"#define TONE_MAPPING":"",t.toneMapping!==rs?at.tonemapping_pars_fragment:"",t.toneMapping!==rs?r2("toneMapping",t.toneMapping):"",t.dithering?"#define DITHERING":"",t.opaque?"#define OPAQUE":"",at.colorspace_pars_fragment,i2("linearToOutputTexel",t.outputColorSpace),a2(),t.useDepthPacking?"#define DEPTH_PACKING "+t.depthPacking:"",`
`].filter(Dl).join(`
`)),a=ep(a),a=Lg(a,t),a=Ng(a,t),o=ep(o),o=Lg(o,t),o=Ng(o,t),a=Dg(a),o=Dg(o),t.isRawShaderMaterial!==!0&&(x=`#version 300 es
`,y=[u,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+y,g=["#define varying in",t.glslVersion===kd?"":"layout(location = 0) out highp vec4 pc_fragColor;",t.glslVersion===kd?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+g);let b=x+y+a,S=x+g+o,_=Cg(s,s.VERTEX_SHADER,b),w=Cg(s,s.FRAGMENT_SHADER,S);s.attachShader(p,_),s.attachShader(p,w),t.index0AttributeName!==void 0?s.bindAttribLocation(p,0,t.index0AttributeName):t.hasPositionAttribute===!0&&s.bindAttribLocation(p,0,"position"),s.linkProgram(p);function v(R){if(n.debug.checkShaderErrors){let N=s.getProgramInfoLog(p)||"",F=s.getShaderInfoLog(_)||"",L=s.getShaderInfoLog(w)||"",k=N.trim(),W=F.trim(),$=L.trim(),D=!0,H=!0;if(s.getProgramParameter(p,s.LINK_STATUS)===!1)if(D=!1,typeof n.debug.onShaderError=="function")n.debug.onShaderError(s,p,_,w);else{let X=Pg(s,_,"vertex"),K=Pg(s,w,"fragment");He("WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(p,s.VALIDATE_STATUS)+`

Material Name: `+R.name+`
Material Type: `+R.type+`

Program Info Log: `+k+`
`+X+`
`+K)}else k!==""?Be("WebGLProgram: Program Info Log:",k):(W===""||$==="")&&(H=!1);H&&(R.diagnostics={runnable:D,programLog:k,vertexShader:{log:W,prefix:y},fragmentShader:{log:$,prefix:g}})}s.deleteShader(_),s.deleteShader(w),m=new to(s,p),M=c2(s,p)}let m;this.getUniforms=function(){return m===void 0&&v(this),m};let M;this.getAttributes=function(){return M===void 0&&v(this),M};let I=t.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return I===!1&&(I=s.getProgramParameter(p,QM)),I},this.destroy=function(){i.releaseStatesOfProgram(this),s.deleteProgram(p),this.program=void 0},this.type=t.shaderType,this.name=t.shaderName,this.id=e2++,this.cacheKey=e,this.usedTimes=1,this.program=p,this.vertexShader=_,this.fragmentShader=w,this}var b2=0,tp=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e,t,i){let s=this._getShaderCacheForMaterial(e);return s.has(t)===!1&&(s.add(t),t.usedTimes++),s.has(i)===!1&&(s.add(i),i.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let i of t)i.usedTimes--,i.usedTimes===0&&this.shaderCache.delete(i.code);return this.materialCache.delete(e),this}getVertexShaderStage(e){return this._getShaderStage(e.vertexShader)}getFragmentShaderStage(e){return this._getShaderStage(e.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,i=t.get(e);return i===void 0&&(i=new Set,t.set(e,i)),i}_getShaderStage(e){let t=this.shaderCache,i=t.get(e);return i===void 0&&(i=new np(e),t.set(e,i)),i}},np=class{constructor(e){this.id=b2++,this.code=e,this.usedTimes=0}};function M2(n){return n===sr||n===Il||n===Pl}function w2(n,e,t,i,s,r){let a=new Oa,o=new tp,l=new Set,c=[],h=new Map,f=i.logarithmicDepthBuffer,u={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function d(m){return l.add(m),m===0?"uv":`uv${m}`}function p(m,M,I,R,N,F){let L=R.fog,k=N.geometry,W=m.isMeshStandardMaterial||m.isMeshLambertMaterial||m.isMeshPhongMaterial?R.environment:null,$=m.isMeshStandardMaterial||m.isMeshLambertMaterial&&!m.envMap||m.isMeshPhongMaterial&&!m.envMap,D=e.get(m.envMap||W,$),H=u[m.type],X=i.precision;m.precision!==null&&(X=i.getMaxPrecision(m.precision),X!==m.precision&&Be("WebGLProgram.getParameters:",m.precision,"not supported, using",X,"instead."));let K=k.morphAttributes.position||k.morphAttributes.normal||k.morphAttributes.color,oe=K!==void 0?K.length:0,Te=0;k.morphAttributes.position!==void 0&&(Te=1),k.morphAttributes.normal!==void 0&&(Te=2),k.morphAttributes.color!==void 0&&(Te=3);let Ye,G,ie,ye;if(H){let Me=ls[H];Ye=Me.vertexShader,G=Me.fragmentShader}else{Ye=m.vertexShader,G=m.fragmentShader;let Me=o.getVertexShaderStage(m),rt=o.getFragmentShaderStage(m);o.update(m,Me,rt),ie=Me.id,ye=rt.id}let Ae=n.getRenderTarget(),ve=n.state.buffers.depth.getReversed(),et=N.isInstancedMesh===!0,Qt=N.isBatchedMesh===!0,Ge=!!m.map,Tt=!!m.matcap,zt=!!D,ut=zt&&D.isPMREMTexture===!0,xn=!!m.aoMap,Zt=!!m.lightMap,di=!!m.bumpMap&&m.wireframe===!1,Bt=!!m.normalMap,Ai=!!m.displacementMap,yn=!!m.emissiveMap,Zn=!!m.metalnessMap,pi=!!m.roughnessMap,mi=m.anisotropy>0,V=m.clearcoat>0,gi=m.diffuseRoughness>0,kt=m.dispersion>0,Ht=m.retroreflectivity>0,de=m.iridescence>0,sn=m.sheen>0,Ve=m.transmission>0,Ke=mi&&!!m.anisotropyMap,P=V&&!!m.clearcoatMap,E=V&&!!m.clearcoatNormalMap,q=V&&!!m.clearcoatRoughnessMap,se=gi&&!!m.diffuseRoughnessMap,te=de&&!!m.iridescenceMap,fe=de&&!!m.iridescenceThicknessMap,pe=sn&&!!m.sheenColorMap,Q=sn&&!!m.sheenRoughnessMap,ee=!!m.specularMap,ue=!!m.specularColorMap,Re=!!m.specularIntensityMap,U=Ve&&!!m.transmissionMap,j=Ve&&!!m.thicknessMap,re=!!m.gradientMap,he=!!m.alphaMap,_e=m.alphaTest>0,be=!!m.alphaHash,We=!!m.extensions,ae=rs;m.toneMapped&&(Ae===null||Ae.isXRRenderTarget===!0)&&(ae=n.toneMapping);let nt=ut?D.isCompressedCubeTexture?D.image[0].mipmaps:D.mipmaps:null,Le={shaderID:H,shaderType:m.type,shaderName:m.name,vertexShader:Ye,fragmentShader:G,defines:m.defines,customVertexShaderID:ie,customFragmentShaderID:ye,isRawShaderMaterial:m.isRawShaderMaterial===!0,glslVersion:m.glslVersion,precision:X,batching:Qt,batchingColor:Qt&&N._colorsTexture!==null,instancing:et,instancingColor:et&&N.instanceColor!==null,instancingMorph:et&&N.morphTexture!==null,outputColorSpace:Ae===null?n.outputColorSpace:Ae.isXRRenderTarget===!0?Ae.texture.colorSpace:pt.workingColorSpace,alphaToCoverage:!!m.alphaToCoverage,map:Ge,matcap:Tt,envMap:zt,envMapMode:zt&&D.mapping,envMapPMREM:ut,envMapMaxLod:ut?nt.length-1:null,envMapSize:ut?nt[0].width:null,aoMap:xn,lightMap:Zt,bumpMap:di,normalMap:Bt,displacementMap:Ai,emissiveMap:yn,normalMapObjectSpace:Bt&&m.normalMapType===Q0,normalMapTangentSpace:Bt&&m.normalMapType===Af,packedNormalMap:Bt&&m.normalMapType===Af&&M2(m.normalMap.format),metalnessMap:Zn,roughnessMap:pi,anisotropy:mi,anisotropyMap:Ke,clearcoat:V,clearcoatMap:P,clearcoatNormalMap:E,clearcoatRoughnessMap:q,diffuseRoughness:gi,diffuseRoughnessMap:se,dispersion:kt,retroreflection:Ht,iridescence:de,iridescenceMap:te,iridescenceThicknessMap:fe,sheen:sn,sheenColorMap:pe,sheenRoughnessMap:Q,specularMap:ee,specularColorMap:ue,specularIntensityMap:Re,transmission:Ve,transmissionMap:U,thicknessMap:j,gradientMap:re,opaque:m.transparent===!1&&m.blending===Ja&&m.alphaToCoverage===!1,alphaMap:he,alphaTest:_e,alphaHash:be,combine:m.combine,mapUv:Ge&&d(m.map.channel),aoMapUv:xn&&d(m.aoMap.channel),lightMapUv:Zt&&d(m.lightMap.channel),bumpMapUv:di&&d(m.bumpMap.channel),normalMapUv:Bt&&d(m.normalMap.channel),displacementMapUv:Ai&&d(m.displacementMap.channel),emissiveMapUv:yn&&d(m.emissiveMap.channel),metalnessMapUv:Zn&&d(m.metalnessMap.channel),roughnessMapUv:pi&&d(m.roughnessMap.channel),anisotropyMapUv:Ke&&d(m.anisotropyMap.channel),clearcoatMapUv:P&&d(m.clearcoatMap.channel),clearcoatNormalMapUv:E&&d(m.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:q&&d(m.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:se&&d(m.diffuseRoughnessMap.channel),iridescenceMapUv:te&&d(m.iridescenceMap.channel),iridescenceThicknessMapUv:fe&&d(m.iridescenceThicknessMap.channel),sheenColorMapUv:pe&&d(m.sheenColorMap.channel),sheenRoughnessMapUv:Q&&d(m.sheenRoughnessMap.channel),specularMapUv:ee&&d(m.specularMap.channel),specularColorMapUv:ue&&d(m.specularColorMap.channel),specularIntensityMapUv:Re&&d(m.specularIntensityMap.channel),transmissionMapUv:U&&d(m.transmissionMap.channel),thicknessMapUv:j&&d(m.thicknessMap.channel),alphaMapUv:he&&d(m.alphaMap.channel),vertexTangents:!!k.attributes.tangent&&(Bt||mi),vertexNormals:!!k.attributes.normal,vertexColors:m.vertexColors,vertexAlphas:m.vertexColors===!0&&!!k.attributes.color&&k.attributes.color.itemSize===4,pointsUvs:N.isPoints===!0&&!!k.attributes.uv&&(Ge||he),fog:!!L,useFog:m.fog===!0,fogExp2:!!L&&L.isFogExp2,flatShading:m.wireframe===!1&&(m.flatShading===!0||k.attributes.normal===void 0&&Bt===!1&&(m.isMeshLambertMaterial||m.isMeshPhongMaterial||m.isMeshStandardMaterial||m.isMeshPhysicalMaterial)),sizeAttenuation:m.sizeAttenuation===!0,logarithmicDepthBuffer:f,reversedDepthBuffer:ve,skinning:N.isSkinnedMesh===!0,hasPositionAttribute:k.attributes.position!==void 0,morphTargets:k.morphAttributes.position!==void 0,morphNormals:k.morphAttributes.normal!==void 0,morphColors:k.morphAttributes.color!==void 0,morphTargetsCount:oe,morphTextureStride:Te,numSunLights:M.sun.length,numDirLights:M.directional.length,numPointLights:M.point.length,numSpotLights:M.spot.length,numSpotLightMaps:M.spotLightMap.length,numRectAreaLights:M.rectArea.length,numHemiLights:M.hemi.length,numSunLightShadows:M.sunShadowMap.length,numDirLightShadows:M.directionalShadowMap.length,numPointLightShadows:M.pointShadowMap.length,numSpotLightShadows:M.spotShadowMap.length,numSpotLightShadowsWithMaps:M.numSpotLightShadowsWithMaps,numLightProbeGrids:F.filter(Me=>Me.texture!==null).length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:m.dithering,shadowMapEnabled:n.shadowMap.enabled&&I.length>0,shadowMapType:n.shadowMap.type,toneMapping:ae,decodeVideoTexture:Ge&&m.map.isVideoTexture===!0&&pt.getTransfer(m.map.colorSpace)===wt,decodeVideoTextureEmissive:yn&&m.emissiveMap.isVideoTexture===!0&&pt.getTransfer(m.emissiveMap.colorSpace)===wt,premultipliedAlpha:m.premultipliedAlpha,doubleSided:m.side===$n,flipSided:m.side===mn,useDepthPacking:m.depthPacking>=0,depthPacking:m.depthPacking||0,index0AttributeName:m.index0AttributeName,extensionClipCullDistance:We&&m.extensions.clipCullDistance===!0&&t.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(We&&m.extensions.multiDraw===!0||Qt)&&t.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:t.has("KHR_parallel_shader_compile"),customProgramCacheKey:m.customProgramCacheKey()};return Le.vertexUv1s=l.has(1),Le.vertexUv2s=l.has(2),Le.vertexUv3s=l.has(3),l.clear(),Le}function y(m){let M=[];if(m.shaderID?M.push(m.shaderID):(M.push(m.customVertexShaderID),M.push(m.customFragmentShaderID)),m.defines!==void 0)for(let I in m.defines)M.push(I),M.push(m.defines[I]);return m.isRawShaderMaterial===!1&&(g(M,m),x(M,m)),M.push(m.customProgramCacheKey),M.join()}function g(m,M){m.push(M.precision),m.push(M.outputColorSpace),m.push(M.envMapMode),m.push(M.envMapPMREM),m.push(M.envMapMaxLod),m.push(M.envMapSize),m.push(M.mapUv),m.push(M.alphaMapUv),m.push(M.lightMapUv),m.push(M.aoMapUv),m.push(M.bumpMapUv),m.push(M.normalMapUv),m.push(M.displacementMapUv),m.push(M.emissiveMapUv),m.push(M.metalnessMapUv),m.push(M.roughnessMapUv),m.push(M.anisotropyMapUv),m.push(M.clearcoatMapUv),m.push(M.clearcoatNormalMapUv),m.push(M.clearcoatRoughnessMapUv),m.push(M.diffuseRoughnessMapUv),m.push(M.iridescenceMapUv),m.push(M.iridescenceThicknessMapUv),m.push(M.sheenColorMapUv),m.push(M.sheenRoughnessMapUv),m.push(M.specularMapUv),m.push(M.specularColorMapUv),m.push(M.specularIntensityMapUv),m.push(M.transmissionMapUv),m.push(M.thicknessMapUv),m.push(M.combine),m.push(M.fogExp2),m.push(M.sizeAttenuation),m.push(M.morphTargetsCount),m.push(M.numSunLights),m.push(M.numDirLights),m.push(M.numPointLights),m.push(M.numSpotLights),m.push(M.numSpotLightMaps),m.push(M.numHemiLights),m.push(M.numRectAreaLights),m.push(M.numSunLightShadows),m.push(M.numDirLightShadows),m.push(M.numPointLightShadows),m.push(M.numSpotLightShadows),m.push(M.numSpotLightShadowsWithMaps),m.push(M.numLightProbeGrids),m.push(M.shadowMapType),m.push(M.toneMapping),m.push(M.numClippingPlanes),m.push(M.numClipIntersection),m.push(M.depthPacking)}function x(m,M){a.disableAll(),M.instancing&&a.enable(0),M.instancingColor&&a.enable(1),M.instancingMorph&&a.enable(2),M.matcap&&a.enable(3),M.envMap&&a.enable(4),M.normalMapObjectSpace&&a.enable(5),M.normalMapTangentSpace&&a.enable(6),M.clearcoat&&a.enable(7),M.iridescence&&a.enable(8),M.alphaTest&&a.enable(9),M.vertexColors&&a.enable(10),M.vertexAlphas&&a.enable(11),M.vertexUv1s&&a.enable(12),M.vertexUv2s&&a.enable(13),M.vertexUv3s&&a.enable(14),M.vertexTangents&&a.enable(15),M.anisotropy&&a.enable(16),M.alphaHash&&a.enable(17),M.batching&&a.enable(18),M.dispersion&&a.enable(19),M.retroreflection&&a.enable(24),M.diffuseRoughness&&a.enable(25),M.batchingColor&&a.enable(20),M.gradientMap&&a.enable(21),M.packedNormalMap&&a.enable(22),M.vertexNormals&&a.enable(23),m.push(a.mask),a.disableAll(),M.fog&&a.enable(0),M.useFog&&a.enable(1),M.flatShading&&a.enable(2),M.logarithmicDepthBuffer&&a.enable(3),M.reversedDepthBuffer&&a.enable(4),M.skinning&&a.enable(5),M.morphTargets&&a.enable(6),M.morphNormals&&a.enable(7),M.morphColors&&a.enable(8),M.premultipliedAlpha&&a.enable(9),M.shadowMapEnabled&&a.enable(10),M.doubleSided&&a.enable(11),M.flipSided&&a.enable(12),M.useDepthPacking&&a.enable(13),M.dithering&&a.enable(14),M.transmission&&a.enable(15),M.sheen&&a.enable(16),M.opaque&&a.enable(17),M.pointsUvs&&a.enable(18),M.decodeVideoTexture&&a.enable(19),M.decodeVideoTextureEmissive&&a.enable(20),M.alphaToCoverage&&a.enable(21),M.numLightProbeGrids>0&&a.enable(22),M.hasPositionAttribute&&a.enable(23),m.push(a.mask)}function b(m){let M=u[m.type],I;if(M){let R=ls[M];I=gg.clone(R.uniforms)}else I=m.uniforms;return I}function S(m,M){let I=h.get(M);return I!==void 0?++I.usedTimes:(I=new v2(n,M,m,s),c.push(I),h.set(M,I)),I}function _(m){if(--m.usedTimes===0){let M=c.indexOf(m);c[M]=c[c.length-1],c.pop(),h.delete(m.cacheKey),m.destroy()}}function w(m){o.remove(m)}function v(){o.dispose()}return{getParameters:p,getProgramCacheKey:y,getUniforms:b,acquireProgram:S,releaseProgram:_,releaseShaderCache:w,programs:c,dispose:v}}function S2(){let n=new WeakMap;function e(a){return n.has(a)}function t(a){let o=n.get(a);return o===void 0&&(o={},n.set(a,o)),o}function i(a){n.delete(a)}function s(a,o,l){n.get(a)[o]=l}function r(){n=new WeakMap}return{has:e,get:t,remove:i,update:s,dispose:r}}function T2(n,e){return n.groupOrder!==e.groupOrder?n.groupOrder-e.groupOrder:n.renderOrder!==e.renderOrder?n.renderOrder-e.renderOrder:n.material.id!==e.material.id?n.material.id-e.material.id:n.materialVariant!==e.materialVariant?n.materialVariant-e.materialVariant:n.z!==e.z?n.z-e.z:n.id-e.id}function Fg(n,e){return n.groupOrder!==e.groupOrder?n.groupOrder-e.groupOrder:n.renderOrder!==e.renderOrder?n.renderOrder-e.renderOrder:n.z!==e.z?e.z-n.z:n.id-e.id}function Og(){let n=[],e=0,t=[],i=[],s=[];function r(){e=0,t.length=0,i.length=0,s.length=0}function a(u){let d=0;return u.isInstancedMesh&&(d+=2),u.isSkinnedMesh&&(d+=1),d}function o(u,d,p,y,g,x){let b=n[e];return b===void 0?(b={id:u.id,object:u,geometry:d,material:p,materialVariant:a(u),groupOrder:y,renderOrder:u.renderOrder,z:g,group:x},n[e]=b):(b.id=u.id,b.object=u,b.geometry=d,b.material=p,b.materialVariant=a(u),b.groupOrder=y,b.renderOrder=u.renderOrder,b.z=g,b.group=x),e++,b}function l(u,d,p,y,g,x,b){b.reversedDepth===!0&&(g=-g);let S=o(u,d,p,y,g,x);p.transmission>0?i.push(S):p.transparent===!0?s.push(S):t.push(S)}function c(u,d,p,y,g,x){let b=o(u,d,p,y,g,x);p.transmission>0?i.unshift(b):p.transparent===!0?s.unshift(b):t.unshift(b)}function h(u,d){t.length>1&&t.sort(u||T2),i.length>1&&i.sort(d||Fg),s.length>1&&s.sort(d||Fg)}function f(){for(let u=e,d=n.length;u<d;u++){let p=n[u];if(p.id===null)break;p.id=null,p.object=null,p.geometry=null,p.material=null,p.group=null}}return{opaque:t,transmissive:i,transparent:s,init:r,push:l,unshift:c,finish:f,sort:h}}function E2(){let n=new WeakMap;function e(i,s){let r=n.get(i),a;return r===void 0?(a=new Og,n.set(i,[a])):s>=r.length?(a=new Og,r.push(a)):a=r[s],a}function t(){n=new WeakMap}return{get:e,dispose:t}}function A2(){let n={};return{get:function(e){if(n[e.id]!==void 0)return n[e.id];let t;switch(e.type){case"SunLight":case"DirectionalLight":t={direction:new z,color:new Fe};break;case"SpotLight":t={position:new z,direction:new z,color:new Fe,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":t={position:new z,color:new Fe,distance:0,decay:0};break;case"HemisphereLight":t={direction:new z,skyColor:new Fe,groundColor:new Fe};break;case"RectAreaLight":t={color:new Fe,position:new z,halfWidth:new z,halfHeight:new z};break}return n[e.id]=t,t}}}function R2(){let n={};return{get:function(e){if(n[e.id]!==void 0)return n[e.id];let t;switch(e.type){case"SunLight":case"DirectionalLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new xe};break;case"SpotLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new xe};break;case"PointLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new xe,shadowCameraNear:1,shadowCameraFar:1e3};break}return n[e.id]=t,t}}}var C2=0;function I2(n,e){return(e.castShadow?2:0)-(n.castShadow?2:0)+(e.map?1:0)-(n.map?1:0)}function P2(n){let e=new A2,t=R2(),i={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1},ambient:[0,0,0],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0},s=new z,r=new mt,a=new mt;function o(c){let h=0,f=0,u=0,d=0,p=0,y=0,g=0,x=0,b=0,S=0,_=0,w=0,v=0,m=0,M=0,I=0;c.sort(I2);for(let N=0,F=c.length;N<F;N++){let L=c[N],k=L.color,W=L.intensity,$=L.distance,D=null;if(L.shadow&&L.shadow.map&&(L.shadow.map.texture.format===sr?D=L.shadow.map.texture:D=L.shadow.map.depthTexture||L.shadow.map.texture),L.isAmbientLight)h+=k.r*W,f+=k.g*W,u+=k.b*W;else if(L.isSunLight){let H=e.get(L);if(H.color.copy(L.color).multiplyScalar(L.intensity),L.castShadow){let X=L.shadow,K=t.get(L);K.shadowIntensity=X.intensity,K.shadowBias=X.bias,K.shadowNormalBias=X.normalBias,K.shadowRadius=X.radius,K.shadowMapSize.copy(X.mapSize).multiply(X.getFrameExtents()),i.sunShadow[p]=K,i.sunShadowMap[p]=D;let oe=X.getViewportCount();for(let Te=0;Te<oe;Te++)i.sunShadowMatrix[y+Te]=X.getMatrix(Te),i.sunShadowCascade[y+Te]=X._cascadeData[Te];y+=oe,p++}i.sun[d]=H,d++}else if(L.isDirectionalLight){let H=e.get(L);if(H.color.copy(L.color).multiplyScalar(L.intensity),L.castShadow){let X=L.shadow,K=t.get(L);K.shadowIntensity=X.intensity,K.shadowBias=X.bias,K.shadowNormalBias=X.normalBias,K.shadowRadius=X.radius,K.shadowMapSize=X.mapSize,i.directionalShadow[g]=K,i.directionalShadowMap[g]=D,i.directionalShadowMatrix[g]=L.shadow.matrix,w++}i.directional[g]=H,g++}else if(L.isSpotLight){let H=e.get(L);H.position.setFromMatrixPosition(L.matrixWorld),H.color.copy(k).multiplyScalar(W),H.distance=$,H.coneCos=Math.cos(L.angle),H.penumbraCos=Math.cos(L.angle*(1-L.penumbra)),H.decay=L.decay,i.spot[b]=H;let X=L.shadow;if(L.map&&(i.spotLightMap[M]=L.map,M++,X.updateMatrices(L),L.castShadow&&I++),i.spotLightMatrix[b]=X.matrix,L.castShadow){let K=t.get(L);K.shadowIntensity=X.intensity,K.shadowBias=X.bias,K.shadowNormalBias=X.normalBias,K.shadowRadius=X.radius,K.shadowMapSize=X.mapSize,i.spotShadow[b]=K,i.spotShadowMap[b]=D,m++}b++}else if(L.isRectAreaLight){let H=e.get(L);H.color.copy(k).multiplyScalar(W),H.halfWidth.set(L.width*.5,0,0),H.halfHeight.set(0,L.height*.5,0),i.rectArea[S]=H,S++}else if(L.isPointLight){let H=e.get(L);if(H.color.copy(L.color).multiplyScalar(L.intensity),H.distance=L.distance,H.decay=L.decay,L.castShadow){let X=L.shadow,K=t.get(L);K.shadowIntensity=X.intensity,K.shadowBias=X.bias,K.shadowNormalBias=X.normalBias,K.shadowRadius=X.radius,K.shadowMapSize=X.mapSize,K.shadowCameraNear=X.camera.near,K.shadowCameraFar=X.camera.far,i.pointShadow[x]=K,i.pointShadowMap[x]=D,i.pointShadowMatrix[x]=L.shadow.matrix,v++}i.point[x]=H,x++}else if(L.isHemisphereLight){let H=e.get(L);H.skyColor.copy(L.color).multiplyScalar(W),H.groundColor.copy(L.groundColor).multiplyScalar(W),i.hemi[_]=H,_++}}S>0&&(n.has("OES_texture_float_linear")===!0?(i.rectAreaLTC1=we.LTC_FLOAT_1,i.rectAreaLTC2=we.LTC_FLOAT_2):(i.rectAreaLTC1=we.LTC_HALF_1,i.rectAreaLTC2=we.LTC_HALF_2)),i.ambient[0]=h,i.ambient[1]=f,i.ambient[2]=u;let R=i.hash;(R.sunLength!==d||R.directionalLength!==g||R.pointLength!==x||R.spotLength!==b||R.rectAreaLength!==S||R.hemiLength!==_||R.numSunShadows!==p||R.numDirectionalShadows!==w||R.numPointShadows!==v||R.numSpotShadows!==m||R.numSpotMaps!==M)&&(i.sun.length=d,i.directional.length=g,i.spot.length=b,i.rectArea.length=S,i.point.length=x,i.hemi.length=_,i.sunShadow.length=p,i.sunShadowMap.length=p,i.sunShadowMatrix.length=y,i.sunShadowCascade.length=y,i.directionalShadow.length=w,i.directionalShadowMap.length=w,i.directionalShadowMatrix.length=w,i.pointShadow.length=v,i.pointShadowMap.length=v,i.pointShadowMatrix.length=v,i.spotShadow.length=m,i.spotShadowMap.length=m,i.spotLightMatrix.length=m+M-I,i.spotLightMap.length=M,i.numSpotLightShadowsWithMaps=I,R.sunLength=d,R.directionalLength=g,R.pointLength=x,R.spotLength=b,R.rectAreaLength=S,R.hemiLength=_,R.numSunShadows=p,R.numDirectionalShadows=w,R.numPointShadows=v,R.numSpotShadows=m,R.numSpotMaps=M,i.version=C2++)}function l(c,h){let f=0,u=0,d=0,p=0,y=0,g=0,x=h.matrixWorldInverse;for(let b=0,S=c.length;b<S;b++){let _=c[b];if(_.isSunLight){let w=i.sun[f];w.direction.setFromMatrixPosition(_.matrixWorld),w.direction.transformDirection(x),f++}else if(_.isDirectionalLight){let w=i.directional[u];w.direction.setFromMatrixPosition(_.matrixWorld),s.setFromMatrixPosition(_.target.matrixWorld),w.direction.sub(s),w.direction.transformDirection(x),u++}else if(_.isSpotLight){let w=i.spot[p];w.position.setFromMatrixPosition(_.matrixWorld),w.position.applyMatrix4(x),w.direction.setFromMatrixPosition(_.matrixWorld),s.setFromMatrixPosition(_.target.matrixWorld),w.direction.sub(s),w.direction.transformDirection(x),p++}else if(_.isRectAreaLight){let w=i.rectArea[y];w.position.setFromMatrixPosition(_.matrixWorld),w.position.applyMatrix4(x),a.identity(),r.copy(_.matrixWorld),r.premultiply(x),a.extractRotation(r),w.halfWidth.set(_.width*.5,0,0),w.halfHeight.set(0,_.height*.5,0),w.halfWidth.applyMatrix4(a),w.halfHeight.applyMatrix4(a),y++}else if(_.isPointLight){let w=i.point[d];w.position.setFromMatrixPosition(_.matrixWorld),w.position.applyMatrix4(x),d++}else if(_.isHemisphereLight){let w=i.hemi[g];w.direction.setFromMatrixPosition(_.matrixWorld),w.direction.transformDirection(x),g++}}}return{setup:o,setupView:l,state:i}}function zg(n){let e=new P2(n),t=[],i=[],s=[];function r(f){h.camera=f,t.length=0,i.length=0,s.length=0}function a(f){f.isLightProbeGrid?s.push(f):t.push(f)}function o(f){i.push(f)}function l(){e.setup(t),s.sort((f,u)=>f.priority-u.priority||f.id-u.id)}function c(f){e.setupView(t,f)}let h={lightsArray:t,shadowsArray:i,lightProbeGridArray:s,camera:null,lights:e,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:h,setupLights:l,setupLightsView:c,pushLight:a,pushShadow:o}}function L2(n){let e=new WeakMap;function t(s,r=0){let a=e.get(s),o;return a===void 0?(o=new zg(n),e.set(s,[o])):r>=a.length?(o=new zg(n),a.push(o)):o=a[r],o}function i(){e=new WeakMap}return{get:t,dispose:i}}var N2=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,D2=`uniform sampler2D shadow_pass;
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
}`,U2=[new z(1,0,0),new z(-1,0,0),new z(0,1,0),new z(0,-1,0),new z(0,0,1),new z(0,0,-1)],F2=[new z(0,-1,0),new z(0,-1,0),new z(0,0,1),new z(0,0,-1),new z(0,-1,0),new z(0,-1,0)],Bg=new mt,Nl=new z,Zd=new z;function O2(n,e,t){let i=new Ks,s=new xe,r=new xe,a=new Pt,o=new Eh,l=new Ah,c={},h=t.maxTextureSize,f={[nr]:mn,[mn]:nr,[$n]:$n},u=new ii({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new xe},radius:{value:4}},vertexShader:N2,fragmentShader:D2}),d=u.clone();d.defines.HORIZONTAL_PASS=1;let p=new Gt;p.setAttribute("position",new an(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let y=new tt(p,u),g=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=Or;let x=this.type;this.render=function(v,m,M){if(g.enabled===!1||g.autoUpdate===!1&&g.needsUpdate===!1||v.length===0)return;this.type===L0&&(Be("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=Or);let I=n.getRenderTarget(),R=n.getActiveCubeFace(),N=n.getActiveMipmapLevel(),F=n.state;F.setBlending(zr),F.buffers.depth.getReversed()===!0?F.buffers.color.setClear(0,0,0,0):F.buffers.color.setClear(1,1,1,1),F.buffers.depth.setTest(!0),F.setScissorTest(!1);let L=x!==this.type;L&&m.traverse(function(k){k.material&&(Array.isArray(k.material)?k.material.forEach(W=>W.needsUpdate=!0):k.material.needsUpdate=!0)});for(let k=0,W=v.length;k<W;k++){let $=v[k],D=$.shadow;if(D===void 0){Be("WebGLShadowMap:",$,"has no shadow.");continue}if(D.autoUpdate===!1&&D.needsUpdate===!1)continue;s.copy(D.mapSize);let H=D.getFrameExtents();s.multiply(H),r.copy(D.mapSize),(s.x>h||s.y>h)&&(s.x>h&&(r.x=Math.floor(h/H.x),s.x=r.x*H.x,D.mapSize.x=r.x),s.y>h&&(r.y=Math.floor(h/H.y),s.y=r.y*H.y,D.mapSize.y=r.y));let X=n.state.buffers.depth.getReversed();if(D.camera._reversedDepth=X,D.map===null||L===!0){if(D.map!==null&&(D.map.depthTexture!==null&&(D.map.depthTexture.dispose(),D.map.depthTexture=null),D.map.dispose()),this.type===Za){if($.isPointLight){Be("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}D.map=new ti(s.x,s.y,{format:sr,type:Oi,minFilter:Fn,magFilter:Fn,generateMipmaps:!1}),D.map.texture.name=$.name+".shadowMap",D.map.depthTexture=new As(s.x,s.y,kn),D.map.depthTexture.name=$.name+".shadowMapDepth",D.map.depthTexture.format=ts,D.map.depthTexture.compareFunction=null,D.map.depthTexture.minFilter=Xt,D.map.depthTexture.magFilter=Xt}else $.isPointLight?(D.map=new Ul(s.x),D.map.depthTexture=new rl(s.x,Fi)):(D.map=new ti(s.x,s.y),D.map.depthTexture=new As(s.x,s.y,Fi)),D.map.depthTexture.name=$.name+".shadowMap",D.map.depthTexture.format=ts,this.type===Or?(D.map.depthTexture.compareFunction=X?zd:Od,D.map.depthTexture.minFilter=Fn,D.map.depthTexture.magFilter=Fn):(D.map.depthTexture.compareFunction=null,D.map.depthTexture.minFilter=Xt,D.map.depthTexture.magFilter=Xt);D.camera.updateProjectionMatrix()}D.map.isWebGLCubeRenderTarget!==!0&&(D.map.width!==s.x||D.map.height!==s.y)&&D.map.setSize(s.x,s.y);let K=D.map.isWebGLCubeRenderTarget?6:D.getViewportCount();$.isPointLight!==!0&&D.updateMatrices($,M);let oe=(D.camera.layers.mask&4294967294)!==0?D.camera.layers:M.layers;for(let Te=0;Te<K;Te++){let Ye=D.getCamera(Te);if($.isPointLight){let G=D.camera,ie=D.matrix,ye=$.distance||G.far;ye!==G.far&&(G.far=ye,G.updateProjectionMatrix()),Nl.setFromMatrixPosition($.matrixWorld),G.position.copy(Nl),Zd.copy(G.position),Zd.add(U2[Te]),G.up.copy(F2[Te]),G.lookAt(Zd),G.updateMatrixWorld(),ie.makeTranslation(-Nl.x,-Nl.y,-Nl.z),Bg.multiplyMatrices(G.projectionMatrix,G.matrixWorldInverse),D._frustum.setFromProjectionMatrix(Bg,G.coordinateSystem,G.reversedDepth)}if(D.map.isWebGLCubeRenderTarget)n.setRenderTarget(D.map,Te),n.clear();else{Te===0&&(n.setRenderTarget(D.map),n.clear());let G=D.getViewport(Te);a.set(r.x*G.x,r.y*G.y,r.x*G.z,r.y*G.w),F.viewport(a)}i=D.getFrustum(Te),_(m,M,Ye,$,oe,this.type)}D.isPointLightShadow!==!0&&this.type===Za&&b(D,M),D.needsUpdate=!1}x=this.type,g.needsUpdate=!1,n.setRenderTarget(I,R,N)};function b(v,m){let M=e.update(y);u.defines.VSM_SAMPLES!==v.blurSamples&&(u.defines.VSM_SAMPLES=v.blurSamples,d.defines.VSM_SAMPLES=v.blurSamples,u.needsUpdate=!0,d.needsUpdate=!0),v.mapPass===null?v.mapPass=new ti(s.x,s.y,{format:sr,type:Oi}):(v.mapPass.width!==v.map.width||v.mapPass.height!==v.map.height)&&v.mapPass.setSize(v.map.width,v.map.height),u.uniforms.shadow_pass.value=v.map.depthTexture,u.uniforms.resolution.value.set(v.map.width,v.map.height),u.uniforms.radius.value=v.radius,n.setRenderTarget(v.mapPass),n.clear(),n.renderBufferDirect(m,null,M,u,y,null),d.uniforms.shadow_pass.value=v.mapPass.texture,d.uniforms.resolution.value.set(v.map.width,v.map.height),d.uniforms.radius.value=v.radius,n.setRenderTarget(v.map),n.clear(),n.renderBufferDirect(m,null,M,d,y,null)}function S(v,m,M,I){let R=null,N=M.isPointLight===!0?v.customDistanceMaterial:v.customDepthMaterial;if(N!==void 0)R=N;else if(R=M.isPointLight===!0?l:o,n.localClippingEnabled&&m.clipShadows===!0&&Array.isArray(m.clippingPlanes)&&m.clippingPlanes.length!==0||m.displacementMap&&m.displacementScale!==0||m.alphaMap&&m.alphaTest>0||m.map&&m.alphaTest>0||m.alphaToCoverage===!0){let F=R.uuid,L=m.uuid,k=c[F];k===void 0&&(k={},c[F]=k);let W=k[L];W===void 0&&(W=R.clone(),k[L]=W,m.addEventListener("dispose",w)),R=W}if(R.visible=m.visible,R.wireframe=m.wireframe,I===Za?R.side=m.shadowSide!==null?m.shadowSide:m.side:R.side=m.shadowSide!==null?m.shadowSide:f[m.side],R.alphaMap=m.alphaMap,R.alphaTest=m.alphaToCoverage===!0?.5:m.alphaTest,R.map=m.map,R.clipShadows=m.clipShadows,R.clippingPlanes=m.clippingPlanes,R.clipIntersection=m.clipIntersection,R.displacementMap=m.displacementMap,R.displacementScale=m.displacementScale,R.displacementBias=m.displacementBias,R.wireframeLinewidth=m.wireframeLinewidth,R.linewidth=m.linewidth,M.isPointLight===!0&&R.isMeshDistanceMaterial===!0){let F=n.properties.get(R);F.light=M}return R}function _(v,m,M,I,R,N){if(v.visible===!1)return;if(v.layers.test(R)&&(v.isMesh||v.isLine||v.isPoints)&&(v.castShadow||v.receiveShadow&&N===Za)&&(!v.frustumCulled||v.intersectsFrustum(i))){v.modelViewMatrix.multiplyMatrices(M.matrixWorldInverse,v.matrixWorld);let k=e.update(v),W=v.material;if(Array.isArray(W)){let $=k.groups;for(let D=0,H=$.length;D<H;D++){let X=$[D],K=W[X.materialIndex];if(K&&K.visible){let oe=S(v,K,I,N);v.onBeforeShadow(n,v,m,M,k,oe,X),n.renderBufferDirect(M,null,k,oe,v,X),v.onAfterShadow(n,v,m,M,k,oe,X)}}}else if(W.visible){let $=S(v,W,I,N);v.onBeforeShadow(n,v,m,M,k,$,null),n.renderBufferDirect(M,null,k,$,v,null),v.onAfterShadow(n,v,m,M,k,$,null)}}let L=v.children;for(let k=0,W=L.length;k<W;k++)_(L[k],m,M,I,R,N)}function w(v){v.target.removeEventListener("dispose",w);for(let M in c){let I=c[M],R=v.target.uuid;R in I&&(I[R].dispose(),delete I[R])}}}function z2(n,e){function t(){let U=!1,j=new Pt,re=null,he=new Pt(0,0,0,0);return{setMask:function(_e){re!==_e&&!U&&(n.colorMask(_e,_e,_e,_e),re=_e)},setLocked:function(_e){U=_e},setClear:function(_e,be,We,ae,nt){nt===!0&&(_e*=ae,be*=ae,We*=ae),j.set(_e,be,We,ae),he.equals(j)===!1&&(n.clearColor(_e,be,We,ae),he.copy(j))},reset:function(){U=!1,re=null,he.set(-1,0,0,0)}}}function i(){let U=!1,j=!1,re=null,he=null,_e=null;return{setReversed:function(be){if(j!==be){let We=e.get("EXT_clip_control");be?We.clipControlEXT(We.LOWER_LEFT_EXT,We.ZERO_TO_ONE_EXT):We.clipControlEXT(We.LOWER_LEFT_EXT,We.NEGATIVE_ONE_TO_ONE_EXT),j=be;let ae=_e;_e=null,this.setClear(ae)}},getReversed:function(){return j},setTest:function(be){be?ve(n.DEPTH_TEST):et(n.DEPTH_TEST)},setMask:function(be){re!==be&&!U&&(n.depthMask(be),re=be)},setFunc:function(be){if(j&&(be=hg[be]),he!==be){switch(be){case eh:n.depthFunc(n.NEVER);break;case th:n.depthFunc(n.ALWAYS);break;case nh:n.depthFunc(n.LESS);break;case La:n.depthFunc(n.LEQUAL);break;case ih:n.depthFunc(n.EQUAL);break;case sh:n.depthFunc(n.GEQUAL);break;case rh:n.depthFunc(n.GREATER);break;case ah:n.depthFunc(n.NOTEQUAL);break;default:n.depthFunc(n.LEQUAL)}he=be}},setLocked:function(be){U=be},setClear:function(be){_e!==be&&(_e=be,j&&(be=1-be),n.clearDepth(be))},reset:function(){U=!1,re=null,he=null,_e=null,j=!1}}}function s(){let U=!1,j=null,re=null,he=null,_e=null,be=null,We=null,ae=null,nt=null;return{setTest:function(Le){U||(Le?ve(n.STENCIL_TEST):et(n.STENCIL_TEST))},setMask:function(Le){j!==Le&&!U&&(n.stencilMask(Le),j=Le)},setFunc:function(Le,Me,rt){(re!==Le||he!==Me||_e!==rt)&&(n.stencilFunc(Le,Me,rt),re=Le,he=Me,_e=rt)},setOp:function(Le,Me,rt){(be!==Le||We!==Me||ae!==rt)&&(n.stencilOp(Le,Me,rt),be=Le,We=Me,ae=rt)},setLocked:function(Le){U=Le},setClear:function(Le){nt!==Le&&(n.clearStencil(Le),nt=Le)},reset:function(){U=!1,j=null,re=null,he=null,_e=null,be=null,We=null,ae=null,nt=null}}}let r=new t,a=new i,o=new s,l={},c=new WeakMap,h={},f={},u={},d=new WeakMap,p=[],y=null,g=!1,x=null,b=null,S=null,_=null,w=null,v=null,m=null,M=new Fe(0,0,0),I=0,R=!1,N=null,F=null,L=null,k=null,W=null,$=n.getParameter(n.MAX_COMBINED_TEXTURE_IMAGE_UNITS),D=!1,H=0,X=n.getParameter(n.VERSION);X.indexOf("WebGL")!==-1?(H=parseFloat(/^WebGL (\d)/.exec(X)[1]),D=H>=1):X.indexOf("OpenGL ES")!==-1&&(H=parseFloat(/^OpenGL ES (\d)/.exec(X)[1]),D=H>=2);let K=null,oe={},Te=n.getParameter(n.SCISSOR_BOX),Ye=n.getParameter(n.VIEWPORT),G=new Pt().fromArray(Te),ie=new Pt().fromArray(Ye);function ye(U,j,re,he){let _e=new Uint8Array(4),be=n.createTexture();n.bindTexture(U,be),n.texParameteri(U,n.TEXTURE_MIN_FILTER,n.NEAREST),n.texParameteri(U,n.TEXTURE_MAG_FILTER,n.NEAREST);for(let We=0;We<re;We++)U===n.TEXTURE_3D||U===n.TEXTURE_2D_ARRAY?n.texImage3D(j,0,n.RGBA,1,1,he,0,n.RGBA,n.UNSIGNED_BYTE,_e):n.texImage2D(j+We,0,n.RGBA,1,1,0,n.RGBA,n.UNSIGNED_BYTE,_e);return be}let Ae={};Ae[n.TEXTURE_2D]=ye(n.TEXTURE_2D,n.TEXTURE_2D,1),Ae[n.TEXTURE_CUBE_MAP]=ye(n.TEXTURE_CUBE_MAP,n.TEXTURE_CUBE_MAP_POSITIVE_X,6),Ae[n.TEXTURE_2D_ARRAY]=ye(n.TEXTURE_2D_ARRAY,n.TEXTURE_2D_ARRAY,1,1),Ae[n.TEXTURE_3D]=ye(n.TEXTURE_3D,n.TEXTURE_3D,1,1),r.setClear(0,0,0,1),a.setClear(1),o.setClear(0),ve(n.DEPTH_TEST),a.setFunc(La),Bt(!1),Ai(yd),ve(n.CULL_FACE),Zt(zr);function ve(U){h[U]!==!0&&(n.enable(U),h[U]=!0)}function et(U){h[U]!==!1&&(n.disable(U),h[U]=!1)}function Qt(U,j){return U===n.FRAMEBUFFER?u[n.DRAW_FRAMEBUFFER]===j&&u[n.READ_FRAMEBUFFER]===j?!1:(n.bindFramebuffer(n.FRAMEBUFFER,j),u[n.DRAW_FRAMEBUFFER]=j,u[n.READ_FRAMEBUFFER]=j,!0):u[U]===j?!1:(n.bindFramebuffer(U,j),u[U]=j,!0)}function Ge(U){return U===n.FRAMEBUFFER&&(U=n.DRAW_FRAMEBUFFER),u[U]||null}function Tt(U,j){let re=p,he=!1;if(U){re=d.get(j),re===void 0&&(re=[],d.set(j,re));let _e=U.textures;if(re.length!==_e.length||re[0]!==n.COLOR_ATTACHMENT0){for(let be=0,We=_e.length;be<We;be++)re[be]=n.COLOR_ATTACHMENT0+be;re.length=_e.length,he=!0}}else re[0]!==n.BACK&&(re[0]=n.BACK,he=!0);he&&n.drawBuffers(re)}function zt(U){return y!==U?(n.useProgram(U),y=U,!0):!1}let ut={[Br]:n.FUNC_ADD,[N0]:n.FUNC_SUBTRACT,[D0]:n.FUNC_REVERSE_SUBTRACT};ut[U0]=n.MIN,ut[F0]=n.MAX;let xn={[O0]:n.ZERO,[Hh]:n.ONE,[z0]:n.SRC_COLOR,[bd]:n.SRC_ALPHA,[W0]:n.SRC_ALPHA_SATURATE,[G0]:n.DST_COLOR,[k0]:n.DST_ALPHA,[B0]:n.ONE_MINUS_SRC_COLOR,[wl]:n.ONE_MINUS_SRC_ALPHA,[V0]:n.ONE_MINUS_DST_COLOR,[H0]:n.ONE_MINUS_DST_ALPHA,[$0]:n.CONSTANT_COLOR,[X0]:n.ONE_MINUS_CONSTANT_COLOR,[q0]:n.CONSTANT_ALPHA,[Y0]:n.ONE_MINUS_CONSTANT_ALPHA};function Zt(U,j,re,he,_e,be,We,ae,nt,Le){if(U===zr){g===!0&&(et(n.BLEND),g=!1);return}if(g===!1&&(ve(n.BLEND),g=!0),U!==kh){if(U!==x||Le!==R){if((b!==Br||w!==Br)&&(n.blendEquation(n.FUNC_ADD),b=Br,w=Br),Le)switch(U){case Ja:n.blendFuncSeparate(n.ONE,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA);break;case Ka:n.blendFunc(n.ONE,n.ONE);break;case _d:n.blendFuncSeparate(n.ZERO,n.ONE_MINUS_SRC_COLOR,n.ZERO,n.ONE);break;case vd:n.blendFuncSeparate(n.DST_COLOR,n.ONE_MINUS_SRC_ALPHA,n.ZERO,n.ONE);break;default:He("WebGLState: Invalid blending: ",U);break}else switch(U){case Ja:n.blendFuncSeparate(n.SRC_ALPHA,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA);break;case Ka:n.blendFuncSeparate(n.SRC_ALPHA,n.ONE,n.ONE,n.ONE);break;case _d:He("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case vd:He("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:He("WebGLState: Invalid blending: ",U);break}S=null,_=null,v=null,m=null,M.set(0,0,0),I=0,x=U,R=Le}return}_e=_e||j,be=be||re,We=We||he,(j!==b||_e!==w)&&(n.blendEquationSeparate(ut[j],ut[_e]),b=j,w=_e),(re!==S||he!==_||be!==v||We!==m)&&(n.blendFuncSeparate(xn[re],xn[he],xn[be],xn[We]),S=re,_=he,v=be,m=We),(ae.equals(M)===!1||nt!==I)&&(n.blendColor(ae.r,ae.g,ae.b,nt),M.copy(ae),I=nt),x=U,R=!1}function di(U,j){U.side===$n?et(n.CULL_FACE):ve(n.CULL_FACE);let re=U.side===mn;j&&(re=!re),Bt(re),U.blending===Ja&&U.transparent===!1?Zt(zr):Zt(U.blending,U.blendEquation,U.blendSrc,U.blendDst,U.blendEquationAlpha,U.blendSrcAlpha,U.blendDstAlpha,U.blendColor,U.blendAlpha,U.premultipliedAlpha),a.setFunc(U.depthFunc),a.setTest(U.depthTest),a.setMask(U.depthWrite),r.setMask(U.colorWrite);let he=U.stencilWrite;o.setTest(he),he&&(o.setMask(U.stencilWriteMask),o.setFunc(U.stencilFunc,U.stencilRef,U.stencilFuncMask),o.setOp(U.stencilFail,U.stencilZFail,U.stencilZPass)),Zn(U.polygonOffset,U.polygonOffsetFactor,U.polygonOffsetUnits),U.alphaToCoverage===!0?ve(n.SAMPLE_ALPHA_TO_COVERAGE):et(n.SAMPLE_ALPHA_TO_COVERAGE)}function Bt(U){N!==U&&(U?n.frontFace(n.CW):n.frontFace(n.CCW),N=U)}function Ai(U){U!==I0?(ve(n.CULL_FACE),U!==F&&(U===yd?n.cullFace(n.BACK):U===P0?n.cullFace(n.FRONT):n.cullFace(n.FRONT_AND_BACK))):et(n.CULL_FACE),F=U}function yn(U){U!==L&&(D&&n.lineWidth(U),L=U)}function Zn(U,j,re){U?(ve(n.POLYGON_OFFSET_FILL),(k!==j||W!==re)&&(k=j,W=re,a.getReversed()&&(j=-j,re=-re),n.polygonOffset(j,re))):et(n.POLYGON_OFFSET_FILL)}function pi(U){U?ve(n.SCISSOR_TEST):et(n.SCISSOR_TEST)}function mi(U){U===void 0&&(U=n.TEXTURE0+$-1),K!==U&&(n.activeTexture(U),K=U)}function V(U,j,re){re===void 0&&(K===null?re=n.TEXTURE0+$-1:re=K);let he=oe[re];he===void 0&&(he={type:void 0,texture:void 0},oe[re]=he),(he.type!==U||he.texture!==j)&&(K!==re&&(n.activeTexture(re),K=re),n.bindTexture(U,j||Ae[U]),he.type=U,he.texture=j)}function gi(){let U=oe[K];U!==void 0&&U.type!==void 0&&(n.bindTexture(U.type,null),U.type=void 0,U.texture=void 0)}function kt(){try{n.compressedTexImage2D(...arguments)}catch(U){He("WebGLState:",U)}}function Ht(){try{n.compressedTexImage3D(...arguments)}catch(U){He("WebGLState:",U)}}function de(){try{n.texSubImage2D(...arguments)}catch(U){He("WebGLState:",U)}}function sn(){try{n.texSubImage3D(...arguments)}catch(U){He("WebGLState:",U)}}function Ve(){try{n.compressedTexSubImage2D(...arguments)}catch(U){He("WebGLState:",U)}}function Ke(){try{n.compressedTexSubImage3D(...arguments)}catch(U){He("WebGLState:",U)}}function P(){try{n.texStorage2D(...arguments)}catch(U){He("WebGLState:",U)}}function E(){try{n.texStorage3D(...arguments)}catch(U){He("WebGLState:",U)}}function q(){try{n.texImage2D(...arguments)}catch(U){He("WebGLState:",U)}}function se(){try{n.texImage3D(...arguments)}catch(U){He("WebGLState:",U)}}function te(U){return f[U]!==void 0?f[U]:n.getParameter(U)}function fe(U,j){f[U]!==j&&(n.pixelStorei(U,j),f[U]=j)}function pe(U){G.equals(U)===!1&&(n.scissor(U.x,U.y,U.z,U.w),G.copy(U))}function Q(U){ie.equals(U)===!1&&(n.viewport(U.x,U.y,U.z,U.w),ie.copy(U))}function ee(U,j){let re=c.get(j);re===void 0&&(re=new WeakMap,c.set(j,re));let he=re.get(U);he===void 0&&(he=n.getUniformBlockIndex(j,U.name),n.uniformBlockBinding(j,he,he),re.set(U,he))}function ue(U,j,re){let _e=c.get(j).get(U);l[_e]!==re&&(n.bindBufferBase(n.UNIFORM_BUFFER,_e,re),l[_e]=re)}function Re(){n.disable(n.BLEND),n.disable(n.CULL_FACE),n.disable(n.DEPTH_TEST),n.disable(n.POLYGON_OFFSET_FILL),n.disable(n.SCISSOR_TEST),n.disable(n.STENCIL_TEST),n.disable(n.SAMPLE_ALPHA_TO_COVERAGE),n.blendEquation(n.FUNC_ADD),n.blendFunc(n.ONE,n.ZERO),n.blendFuncSeparate(n.ONE,n.ZERO,n.ONE,n.ZERO),n.blendColor(0,0,0,0),n.colorMask(!0,!0,!0,!0),n.clearColor(0,0,0,0),n.depthMask(!0),n.depthFunc(n.LESS),a.setReversed(!1),n.clearDepth(1),n.stencilMask(4294967295),n.stencilFunc(n.ALWAYS,0,4294967295),n.stencilOp(n.KEEP,n.KEEP,n.KEEP),n.clearStencil(0),n.cullFace(n.BACK),n.frontFace(n.CCW),n.polygonOffset(0,0),n.activeTexture(n.TEXTURE0),n.bindFramebuffer(n.FRAMEBUFFER,null),n.bindFramebuffer(n.DRAW_FRAMEBUFFER,null),n.bindFramebuffer(n.READ_FRAMEBUFFER,null),n.useProgram(null),n.lineWidth(1),n.scissor(0,0,n.canvas.width,n.canvas.height),n.viewport(0,0,n.canvas.width,n.canvas.height),n.pixelStorei(n.PACK_ALIGNMENT,4),n.pixelStorei(n.UNPACK_ALIGNMENT,4),n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,!1),n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,n.BROWSER_DEFAULT_WEBGL),n.pixelStorei(n.PACK_ROW_LENGTH,0),n.pixelStorei(n.PACK_SKIP_PIXELS,0),n.pixelStorei(n.PACK_SKIP_ROWS,0),n.pixelStorei(n.UNPACK_ROW_LENGTH,0),n.pixelStorei(n.UNPACK_IMAGE_HEIGHT,0),n.pixelStorei(n.UNPACK_SKIP_PIXELS,0),n.pixelStorei(n.UNPACK_SKIP_ROWS,0),n.pixelStorei(n.UNPACK_SKIP_IMAGES,0),h={},f={},K=null,oe={},u={},l={},d=new WeakMap,p=[],y=null,g=!1,x=null,b=null,S=null,_=null,w=null,v=null,m=null,M=new Fe(0,0,0),I=0,R=!1,N=null,F=null,L=null,k=null,W=null,G.set(0,0,n.canvas.width,n.canvas.height),ie.set(0,0,n.canvas.width,n.canvas.height),r.reset(),a.reset(),o.reset()}return{buffers:{color:r,depth:a,stencil:o},enable:ve,disable:et,bindFramebuffer:Qt,getBoundFramebuffer:Ge,drawBuffers:Tt,useProgram:zt,setBlending:Zt,setMaterial:di,setFlipSided:Bt,setCullFace:Ai,setLineWidth:yn,setPolygonOffset:Zn,setScissorTest:pi,activeTexture:mi,bindTexture:V,unbindTexture:gi,compressedTexImage2D:kt,compressedTexImage3D:Ht,texImage2D:q,texImage3D:se,pixelStorei:fe,getParameter:te,updateUBOMapping:ee,uniformBlockBinding:ue,texStorage2D:P,texStorage3D:E,texSubImage2D:de,texSubImage3D:sn,compressedTexSubImage2D:Ve,compressedTexSubImage3D:Ke,scissor:pe,viewport:Q,reset:Re}}function B2(n,e,t,i,s,r,a){let o=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new xe,h=new WeakMap,f=new Set,u,d=new WeakMap,p=new Set,y=new FinalizationRegistry(P=>p.delete(P)),g=!1;try{g=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function x(P,E){return g?new OffscreenCanvas(P,E):jo("canvas")}function b(P,E,q){let se=1,te=Ke(P);if((te.width>q||te.height>q)&&(se=q/Math.max(te.width,te.height)),se<1)if(typeof HTMLImageElement<"u"&&P instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&P instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&P instanceof ImageBitmap||typeof VideoFrame<"u"&&P instanceof VideoFrame){let fe=Math.floor(se*te.width),pe=Math.floor(se*te.height);u===void 0&&(u=x(fe,pe));let Q=E?x(fe,pe):u;return Q.width=fe,Q.height=pe,Q.getContext("2d").drawImage(P,0,0,fe,pe),Be("WebGLRenderer: Texture has been resized from ("+te.width+"x"+te.height+") to ("+fe+"x"+pe+")."),Q}else return"data"in P&&Be("WebGLRenderer: Image in DataTexture is too big ("+te.width+"x"+te.height+")."),P;return P}function S(P){return P.type===kn&&(e.has("OES_texture_float_linear")===!1||e.has("EXT_color_buffer_float")===!1)?!1:P.generateMipmaps}function _(P){n.generateMipmap(P)}function w(P){return P.isWebGLCubeRenderTarget?n.TEXTURE_CUBE_MAP:P.isWebGL3DRenderTarget?n.TEXTURE_3D:P.isWebGLArrayRenderTarget||P.isCompressedArrayTexture?n.TEXTURE_2D_ARRAY:n.TEXTURE_2D}function v(P,E,q,se,te,fe=!1){if(P!==null){if(n[P]!==void 0)return n[P];Be("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+P+"'")}let pe;se&&(pe=e.get("EXT_texture_norm16"),pe||Be("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let Q=E;if(E===n.RED&&(q===n.FLOAT&&(Q=n.R32F),q===n.HALF_FLOAT&&(Q=n.R16F),q===n.UNSIGNED_BYTE&&(Q=n.R8),q===n.UNSIGNED_SHORT&&pe&&(Q=pe.R16_EXT),q===n.SHORT&&pe&&(Q=pe.R16_SNORM_EXT)),E===n.RED_INTEGER&&(q===n.UNSIGNED_BYTE&&(Q=n.R8UI),q===n.UNSIGNED_SHORT&&(Q=n.R16UI),q===n.UNSIGNED_INT&&(Q=n.R32UI),q===n.BYTE&&(Q=n.R8I),q===n.SHORT&&(Q=n.R16I),q===n.INT&&(Q=n.R32I)),E===n.RG&&(q===n.FLOAT&&(Q=n.RG32F),q===n.HALF_FLOAT&&(Q=n.RG16F),q===n.UNSIGNED_BYTE&&(Q=n.RG8),q===n.UNSIGNED_SHORT&&pe&&(Q=pe.RG16_EXT),q===n.SHORT&&pe&&(Q=pe.RG16_SNORM_EXT)),E===n.RG_INTEGER&&(q===n.UNSIGNED_BYTE&&(Q=n.RG8UI),q===n.UNSIGNED_SHORT&&(Q=n.RG16UI),q===n.UNSIGNED_INT&&(Q=n.RG32UI),q===n.BYTE&&(Q=n.RG8I),q===n.SHORT&&(Q=n.RG16I),q===n.INT&&(Q=n.RG32I)),E===n.RGB_INTEGER&&(q===n.UNSIGNED_BYTE&&(Q=n.RGB8UI),q===n.UNSIGNED_SHORT&&(Q=n.RGB16UI),q===n.UNSIGNED_INT&&(Q=n.RGB32UI),q===n.BYTE&&(Q=n.RGB8I),q===n.SHORT&&(Q=n.RGB16I),q===n.INT&&(Q=n.RGB32I)),E===n.RGBA_INTEGER&&(q===n.UNSIGNED_BYTE&&(Q=n.RGBA8UI),q===n.UNSIGNED_SHORT&&(Q=n.RGBA16UI),q===n.UNSIGNED_INT&&(Q=n.RGBA32UI),q===n.BYTE&&(Q=n.RGBA8I),q===n.SHORT&&(Q=n.RGBA16I),q===n.INT&&(Q=n.RGBA32I)),E===n.RGB&&(q===n.UNSIGNED_SHORT&&pe&&(Q=pe.RGB16_EXT),q===n.SHORT&&pe&&(Q=pe.RGB16_SNORM_EXT),q===n.UNSIGNED_INT_5_9_9_9_REV&&(Q=n.RGB9_E5),q===n.UNSIGNED_INT_10F_11F_11F_REV&&(Q=n.R11F_G11F_B10F)),E===n.RGBA){let ee=fe?Ko:pt.getTransfer(te);q===n.FLOAT&&(Q=n.RGBA32F),q===n.HALF_FLOAT&&(Q=n.RGBA16F),q===n.UNSIGNED_BYTE&&(Q=ee===wt?n.SRGB8_ALPHA8:n.RGBA8),q===n.UNSIGNED_SHORT&&pe&&(Q=pe.RGBA16_EXT),q===n.SHORT&&pe&&(Q=pe.RGBA16_SNORM_EXT),q===n.UNSIGNED_SHORT_4_4_4_4&&(Q=n.RGBA4),q===n.UNSIGNED_SHORT_5_5_5_1&&(Q=n.RGB5_A1)}return(Q===n.R16F||Q===n.R32F||Q===n.RG16F||Q===n.RG32F||Q===n.RGBA16F||Q===n.RGBA32F)&&e.get("EXT_color_buffer_float"),Q}function m(P,E){let q;return P?E===null||E===Fi||E===Hr?q=n.DEPTH24_STENCIL8:E===kn?q=n.DEPTH32F_STENCIL8:E===Qa&&(q=n.DEPTH24_STENCIL8,Be("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):E===null||E===Fi||E===Hr?q=n.DEPTH_COMPONENT24:E===kn?q=n.DEPTH_COMPONENT32F:E===Qa&&(q=n.DEPTH_COMPONENT16),q}function M(P,E){return S(P)===!0||P.isFramebufferTexture&&P.minFilter!==Xt&&P.minFilter!==Fn?Math.log2(Math.max(E.width,E.height))+1:P.mipmaps.length>0?P.mipmaps.length:P.isCompressedTexture&&Array.isArray(P.image)?E.mipmaps.length:1}function I(P){let E=new WeakRef(P);i.get(P).__ref=E,p.add(E),y.register(P,E,E)}function R(P){let E=i.get(P).__ref;E!==void 0&&(p.delete(E),y.unregister(E))}function N(P){L(P.target)}function F(P){k(P.target)}function L(P){P.removeEventListener("dispose",N),R(P),$(P),P.isVideoTexture&&h.delete(P),P.isHTMLTexture&&f.delete(P)}function k(P){P.removeEventListener("dispose",F),R(P),H(P)}function W(){for(let P of p){let E=P.deref();E!==void 0&&(E.isRenderTarget===!0?k(E):L(E))}p.clear(),f.clear()}function $(P){let E=i.get(P);if(E.__webglInit===void 0)return;let q=P.source,se=d.get(q);if(se){let te=se[E.__cacheKey];te.usedTimes--,te.usedTimes===0&&D(P),Object.keys(se).length===0&&d.delete(q)}i.remove(P)}function D(P){let E=i.get(P);n.deleteTexture(E.__webglTexture);let q=P.source,se=d.get(q);delete se[E.__cacheKey],a.memory.textures--}function H(P){let E=i.get(P);E.__depthDisposeCallback&&E.__depthDisposeCallback();let q=P.depthTexture;if(q&&q.renderTarget===P&&L(q),P.isWebGLCubeRenderTarget)for(let te=0;te<6;te++){if(Array.isArray(E.__webglFramebuffer[te]))for(let fe=0;fe<E.__webglFramebuffer[te].length;fe++)n.deleteFramebuffer(E.__webglFramebuffer[te][fe]);else n.deleteFramebuffer(E.__webglFramebuffer[te]);E.__webglDepthbuffer&&n.deleteRenderbuffer(E.__webglDepthbuffer[te])}else{if(Array.isArray(E.__webglFramebuffer))for(let te=0;te<E.__webglFramebuffer.length;te++)n.deleteFramebuffer(E.__webglFramebuffer[te]);else n.deleteFramebuffer(E.__webglFramebuffer);if(E.__webglDepthbuffer&&n.deleteRenderbuffer(E.__webglDepthbuffer),E.__webglMultisampledFramebuffer&&n.deleteFramebuffer(E.__webglMultisampledFramebuffer),E.__webglColorRenderbuffer)for(let te=0;te<E.__webglColorRenderbuffer.length;te++)E.__webglColorRenderbuffer[te]&&n.deleteRenderbuffer(E.__webglColorRenderbuffer[te]);E.__webglDepthRenderbuffer&&n.deleteRenderbuffer(E.__webglDepthRenderbuffer)}let se=P.textures;for(let te=0,fe=se.length;te<fe;te++){let pe=i.get(se[te]);pe.__webglTexture&&(n.deleteTexture(pe.__webglTexture),a.memory.textures--),i.remove(se[te])}i.remove(P)}let X=0;function K(){X=0}function oe(){return X}function Te(P){X=P}function Ye(){let P=X;return P>=s.maxTextures&&Be("WebGLTextures: Trying to use "+(P+1)+" texture units while this GPU supports only "+s.maxTextures),X+=1,P}function G(P){let E=[];return E.push(P.wrapS),E.push(P.wrapT),E.push(P.wrapR||0),E.push(P.magFilter),E.push(P.minFilter),E.push(P.anisotropy),E.push(P.internalFormat),E.push(P.format),E.push(P.type),E.push(P.generateMipmaps),E.push(P.mipmapsAutoUpdate),E.push(P.premultiplyAlpha),E.push(P.flipY),E.push(P.unpackAlignment),E.push(P.colorSpace),E.join()}function ie(P,E){let q=i.get(P);if(P.isVideoTexture&&sn(P),P.isRenderTargetTexture===!1&&P.isExternalTexture!==!0&&P.version>0&&q.__version!==P.version){let se=P.image;if(se===null)Be("WebGLRenderer: Texture marked for update but no image data found.");else if(se.complete===!1)Be("WebGLRenderer: Texture marked for update but image is incomplete");else{Zt(q,P,E);return}}else P.isExternalTexture&&(q.__webglTexture=P.sourceTexture?P.sourceTexture:null);t.bindTexture(n.TEXTURE_2D,q.__webglTexture,n.TEXTURE0+E)}function ye(P,E){let q=i.get(P);if(P.isRenderTargetTexture===!1&&P.version>0&&q.__version!==P.version){Zt(q,P,E);return}else P.isExternalTexture&&(q.__webglTexture=P.sourceTexture?P.sourceTexture:null);t.bindTexture(n.TEXTURE_2D_ARRAY,q.__webglTexture,n.TEXTURE0+E)}function Ae(P,E){let q=i.get(P);if(P.isRenderTargetTexture===!1&&P.version>0&&q.__version!==P.version){Zt(q,P,E);return}t.bindTexture(n.TEXTURE_3D,q.__webglTexture,n.TEXTURE0+E)}function ve(P,E){let q=i.get(P);if(P.version>0&&q.__version!==P.version){di(q,P,E);return}t.bindTexture(n.TEXTURE_CUBE_MAP,q.__webglTexture,n.TEXTURE0+E)}let et={[Na]:n.REPEAT,[Qi]:n.CLAMP_TO_EDGE,[oh]:n.MIRRORED_REPEAT},Qt={[Xt]:n.NEAREST,[Gh]:n.NEAREST_MIPMAP_NEAREST,[Id]:n.NEAREST_MIPMAP_LINEAR,[Fn]:n.LINEAR,[K0]:n.LINEAR_MIPMAP_NEAREST,[kr]:n.LINEAR_MIPMAP_LINEAR},Ge={[tg]:n.NEVER,[Bd]:n.ALWAYS,[ng]:n.LESS,[Od]:n.LEQUAL,[ig]:n.EQUAL,[zd]:n.GEQUAL,[sg]:n.GREATER,[rg]:n.NOTEQUAL};function Tt(P,E){let q=E.magFilter,se=E.minFilter;if(E.type===kn&&E.format!==ts&&E.format!==as&&e.has("OES_texture_float_linear")===!1&&((q!==Xt||se!==Xt&&se!==Gh)&&es("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device. Falling back to nearest filtering."),q=Xt,se=se!==Xt&&se!==Fn&&E.mipmaps.length>0?Gh:Xt),n.texParameteri(P,n.TEXTURE_WRAP_S,et[E.wrapS]),n.texParameteri(P,n.TEXTURE_WRAP_T,et[E.wrapT]),(P===n.TEXTURE_3D||P===n.TEXTURE_2D_ARRAY)&&n.texParameteri(P,n.TEXTURE_WRAP_R,et[E.wrapR]),n.texParameteri(P,n.TEXTURE_MAG_FILTER,Qt[q]),n.texParameteri(P,n.TEXTURE_MIN_FILTER,Qt[se]),E.compareFunction&&(n.texParameteri(P,n.TEXTURE_COMPARE_MODE,n.COMPARE_REF_TO_TEXTURE),n.texParameteri(P,n.TEXTURE_COMPARE_FUNC,Ge[E.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(E.magFilter===Xt||E.minFilter!==Id&&E.minFilter!==kr||E.type===kn&&e.has("OES_texture_float_linear")===!1)return;if(E.anisotropy>1||i.get(E).__currentAnisotropy){let te=e.get("EXT_texture_filter_anisotropic");n.texParameterf(P,te.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(E.anisotropy,s.getMaxAnisotropy())),i.get(E).__currentAnisotropy=E.anisotropy}}}function zt(P,E){let q=!1;P.__webglInit===void 0&&(P.__webglInit=!0,E.addEventListener("dispose",N),I(E));let se=E.source,te=d.get(se);te===void 0&&(te={},d.set(se,te));let fe=G(E);if(fe!==P.__cacheKey){te[fe]===void 0&&(te[fe]={texture:n.createTexture(),usedTimes:0},a.memory.textures++,q=!0),te[fe].usedTimes++;let pe=te[P.__cacheKey];pe!==void 0&&(te[P.__cacheKey].usedTimes--,pe.usedTimes===0&&D(E)),P.__cacheKey=fe,P.__webglTexture=te[fe].texture}return q}function ut(P,E,q){return Math.floor(Math.floor(P/q)/E)}function xn(P,E,q,se){let fe=P.updateRanges;if(fe.length===0)t.texSubImage2D(n.TEXTURE_2D,0,0,0,E.width,E.height,q,se,E.data);else{fe.sort((Re,U)=>Re.start-U.start);let pe=0;for(let Re=1;Re<fe.length;Re++){let U=fe[pe],j=fe[Re],re=U.start+U.count,he=ut(j.start,E.width,4),_e=ut(U.start,E.width,4);j.start<=re+1&&he===_e&&ut(j.start+j.count-1,E.width,4)===he?U.count=Math.max(U.count,j.start+j.count-U.start):(++pe,fe[pe]=j)}fe.length=pe+1;let Q=t.getParameter(n.UNPACK_ROW_LENGTH),ee=t.getParameter(n.UNPACK_SKIP_PIXELS),ue=t.getParameter(n.UNPACK_SKIP_ROWS);t.pixelStorei(n.UNPACK_ROW_LENGTH,E.width);for(let Re=0,U=fe.length;Re<U;Re++){let j=fe[Re],re=Math.floor(j.start/4),he=Math.ceil(j.count/4),_e=re%E.width,be=Math.floor(re/E.width),We=he,ae=1;t.pixelStorei(n.UNPACK_SKIP_PIXELS,_e),t.pixelStorei(n.UNPACK_SKIP_ROWS,be),t.texSubImage2D(n.TEXTURE_2D,0,_e,be,We,ae,q,se,E.data)}P.clearUpdateRanges(),t.pixelStorei(n.UNPACK_ROW_LENGTH,Q),t.pixelStorei(n.UNPACK_SKIP_PIXELS,ee),t.pixelStorei(n.UNPACK_SKIP_ROWS,ue)}}function Zt(P,E,q){let se=n.TEXTURE_2D;(E.isDataArrayTexture||E.isCompressedArrayTexture)&&(se=n.TEXTURE_2D_ARRAY),E.isData3DTexture&&(se=n.TEXTURE_3D);let te=zt(P,E),fe=E.source;t.bindTexture(se,P.__webglTexture,n.TEXTURE0+q);let pe=i.get(fe);if(fe.version!==pe.__version||te===!0){if(t.activeTexture(n.TEXTURE0+q),(typeof ImageBitmap<"u"&&E.image instanceof ImageBitmap)===!1){let ae=pt.getPrimaries(pt.workingColorSpace),nt=E.colorSpace===Ps?null:pt.getPrimaries(E.colorSpace),Le=E.colorSpace===Ps||ae===nt?n.NONE:n.BROWSER_DEFAULT_WEBGL;t.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,E.flipY),t.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,E.premultiplyAlpha),t.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,Le)}t.pixelStorei(n.UNPACK_ALIGNMENT,E.unpackAlignment);let ee=b(E.image,!1,s.maxTextureSize);ee=Ve(E,ee);let ue=r.convert(E.format,E.colorSpace),Re=r.convert(E.type),U=v(E.internalFormat,ue,Re,E.normalized,E.colorSpace,E.isVideoTexture);Tt(se,E);let j,re=E.mipmaps,he=E.isVideoTexture!==!0,_e=pe.__version===void 0||te===!0,be=fe.dataReady,We=M(E,ee);if(E.isDepthTexture)U=m(E.format===as,E.type),_e&&(he?t.texStorage2D(n.TEXTURE_2D,1,U,ee.width,ee.height):t.texImage2D(n.TEXTURE_2D,0,U,ee.width,ee.height,0,ue,Re,null));else if(E.isDataTexture)if(re.length>0){he&&_e&&t.texStorage2D(n.TEXTURE_2D,We,U,re[0].width,re[0].height);for(let ae=0,nt=re.length;ae<nt;ae++)j=re[ae],he?be&&t.texSubImage2D(n.TEXTURE_2D,ae,0,0,j.width,j.height,ue,Re,j.data):t.texImage2D(n.TEXTURE_2D,ae,U,j.width,j.height,0,ue,Re,j.data);E.generateMipmaps=!1}else he?(_e&&t.texStorage2D(n.TEXTURE_2D,We,U,ee.width,ee.height),be&&xn(E,ee,ue,Re)):t.texImage2D(n.TEXTURE_2D,0,U,ee.width,ee.height,0,ue,Re,ee.data);else if(E.isCompressedTexture)if(E.isCompressedArrayTexture){he&&_e&&t.texStorage3D(n.TEXTURE_2D_ARRAY,We,U,re[0].width,re[0].height,ee.depth);for(let ae=0,nt=re.length;ae<nt;ae++)if(j=re[ae],E.format!==zi)if(ue!==null)if(he){if(be)if(E.layerUpdates.size>0){let Le=qd(j.width,j.height,E.format,E.type);for(let Me of E.layerUpdates){let rt=j.data.subarray(Me*Le/j.data.BYTES_PER_ELEMENT,(Me+1)*Le/j.data.BYTES_PER_ELEMENT);t.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY,ae,0,0,Me,j.width,j.height,1,ue,rt)}}else t.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY,ae,0,0,0,j.width,j.height,ee.depth,ue,j.data)}else t.compressedTexImage3D(n.TEXTURE_2D_ARRAY,ae,U,j.width,j.height,ee.depth,0,j.data,0,0);else Be("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else he?be&&t.texSubImage3D(n.TEXTURE_2D_ARRAY,ae,0,0,0,j.width,j.height,ee.depth,ue,Re,j.data):t.texImage3D(n.TEXTURE_2D_ARRAY,ae,U,j.width,j.height,ee.depth,0,ue,Re,j.data);E.layerUpdates.size>0&&E.clearLayerUpdates()}else{he&&_e&&t.texStorage2D(n.TEXTURE_2D,We,U,re[0].width,re[0].height);for(let ae=0,nt=re.length;ae<nt;ae++)j=re[ae],E.format!==zi?ue!==null?he?be&&t.compressedTexSubImage2D(n.TEXTURE_2D,ae,0,0,j.width,j.height,ue,j.data):t.compressedTexImage2D(n.TEXTURE_2D,ae,U,j.width,j.height,0,j.data):Be("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):he?be&&t.texSubImage2D(n.TEXTURE_2D,ae,0,0,j.width,j.height,ue,Re,j.data):t.texImage2D(n.TEXTURE_2D,ae,U,j.width,j.height,0,ue,Re,j.data)}else if(E.isDataArrayTexture)if(he){if(_e&&t.texStorage3D(n.TEXTURE_2D_ARRAY,We,U,ee.width,ee.height,ee.depth),be)if(E.layerUpdates.size>0){let ae=qd(ee.width,ee.height,E.format,E.type);for(let nt of E.layerUpdates){let Le=ee.data.subarray(nt*ae/ee.data.BYTES_PER_ELEMENT,(nt+1)*ae/ee.data.BYTES_PER_ELEMENT);t.texSubImage3D(n.TEXTURE_2D_ARRAY,0,0,0,nt,ee.width,ee.height,1,ue,Re,Le)}E.clearLayerUpdates()}else t.texSubImage3D(n.TEXTURE_2D_ARRAY,0,0,0,0,ee.width,ee.height,ee.depth,ue,Re,ee.data)}else t.texImage3D(n.TEXTURE_2D_ARRAY,0,U,ee.width,ee.height,ee.depth,0,ue,Re,ee.data);else if(E.isData3DTexture)he?(_e&&t.texStorage3D(n.TEXTURE_3D,We,U,ee.width,ee.height,ee.depth),be&&t.texSubImage3D(n.TEXTURE_3D,0,0,0,0,ee.width,ee.height,ee.depth,ue,Re,ee.data)):t.texImage3D(n.TEXTURE_3D,0,U,ee.width,ee.height,ee.depth,0,ue,Re,ee.data);else if(E.isFramebufferTexture){if(_e)if(he)t.texStorage2D(n.TEXTURE_2D,We,U,ee.width,ee.height);else{let ae=ee.width,nt=ee.height;for(let Le=0;Le<We;Le++)t.texImage2D(n.TEXTURE_2D,Le,U,ae,nt,0,ue,Re,null),ae>>=1,nt>>=1}}else if(E.isHTMLTexture){if(typeof n.texElementSubImage2D=="function"){let ae=n.canvas;if(ae.getAttribute("content")!=="drawable"&&ae.setAttribute("content","drawable"),ee.hasAttribute("drawable")||ee.setAttribute("drawable",""),ee.parentNode!==ae){ae.appendChild(ee),f.add(E),ae.onpaint=rt=>{let en=rt.changedElements;for(let Ri of f)en.includes(Ri.image)&&(Ri.needsUpdate=!0)},ae.requestPaint();return}let nt;try{nt=ae.getElementImageDefaultSize(ee)}catch(rt){if(rt.name!=="InvalidStateError")throw rt;ae.requestPaint();return}let Le=Math.ceil(nt.width),Me=Math.ceil(nt.height);if(Le===0||Me===0)return;(_e||P.__width!==Le||P.__height!==Me)&&(t.texImage2D(n.TEXTURE_2D,0,n.RGBA8,Le,Me,0,n.RGBA,n.UNSIGNED_BYTE,null),P.__width=Le,P.__height=Me),n.texElementSubImage2D(n.TEXTURE_2D,0,0,0,ee,{width:Le,height:Me}),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_MIN_FILTER,n.LINEAR),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_S,n.CLAMP_TO_EDGE),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_T,n.CLAMP_TO_EDGE)}}else if(re.length>0){if(he&&_e){let ae=Ke(re[0]);t.texStorage2D(n.TEXTURE_2D,We,U,ae.width,ae.height)}for(let ae=0,nt=re.length;ae<nt;ae++)j=re[ae],he?be&&t.texSubImage2D(n.TEXTURE_2D,ae,0,0,ue,Re,j):t.texImage2D(n.TEXTURE_2D,ae,U,ue,Re,j);E.generateMipmaps=!1}else if(he){if(_e){let ae=Ke(ee);t.texStorage2D(n.TEXTURE_2D,We,U,ae.width,ae.height)}be&&t.texSubImage2D(n.TEXTURE_2D,0,0,0,ue,Re,ee)}else t.texImage2D(n.TEXTURE_2D,0,U,ue,Re,ee);S(E)&&E.mipmapsAutoUpdate===!0&&_(se),pe.__version=fe.version,E.onUpdate&&E.onUpdate(E)}P.__version=E.version}function di(P,E,q){if(E.image.length!==6)return;let se=zt(P,E),te=E.source;t.bindTexture(n.TEXTURE_CUBE_MAP,P.__webglTexture,n.TEXTURE0+q);let fe=i.get(te);if(te.version!==fe.__version||se===!0){t.activeTexture(n.TEXTURE0+q);let pe=pt.getPrimaries(pt.workingColorSpace),Q=E.colorSpace===Ps?null:pt.getPrimaries(E.colorSpace),ee=E.colorSpace===Ps||pe===Q?n.NONE:n.BROWSER_DEFAULT_WEBGL;t.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,E.flipY),t.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,E.premultiplyAlpha),t.pixelStorei(n.UNPACK_ALIGNMENT,E.unpackAlignment),t.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,ee);let ue=E.isCompressedTexture||E.image[0].isCompressedTexture,Re=E.image[0]&&E.image[0].isDataTexture,U=[];for(let Me=0;Me<6;Me++)!ue&&!Re?U[Me]=b(E.image[Me],!0,s.maxCubemapSize):U[Me]=Re?E.image[Me].image:E.image[Me],U[Me]=Ve(E,U[Me]);let j=U[0],re=r.convert(E.format,E.colorSpace),he=r.convert(E.type),_e=v(E.internalFormat,re,he,E.normalized,E.colorSpace),be=E.isVideoTexture!==!0,We=fe.__version===void 0||se===!0,ae=te.dataReady,nt=M(E,j);Tt(n.TEXTURE_CUBE_MAP,E);let Le;if(E.isDepthTexture){if(_e=m(E.format===as,E.type),We)if(be)t.texStorage2D(n.TEXTURE_CUBE_MAP,1,_e,j.width,j.height);else for(let Me=0;Me<6;Me++)t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Me,0,_e,j.width,j.height,0,re,he,null)}else if(ue){be&&We&&t.texStorage2D(n.TEXTURE_CUBE_MAP,nt,_e,j.width,j.height);for(let Me=0;Me<6;Me++){Le=U[Me].mipmaps;for(let rt=0;rt<Le.length;rt++){let en=Le[rt];E.format!==zi?re!==null?be?ae&&t.compressedTexSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Me,rt,0,0,en.width,en.height,re,en.data):t.compressedTexImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Me,rt,_e,en.width,en.height,0,en.data):Be("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):be?ae&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Me,rt,0,0,en.width,en.height,re,he,en.data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Me,rt,_e,en.width,en.height,0,re,he,en.data)}}}else{if(Le=E.mipmaps,be&&We){Le.length>0&&nt++;let Me=Ke(U[0]);t.texStorage2D(n.TEXTURE_CUBE_MAP,nt,_e,Me.width,Me.height)}for(let Me=0;Me<6;Me++)if(Re){be?ae&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Me,0,0,0,U[Me].width,U[Me].height,re,he,U[Me].data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Me,0,_e,U[Me].width,U[Me].height,0,re,he,U[Me].data);for(let rt=0;rt<Le.length;rt++){let Ri=Le[rt].image[Me].image;be?ae&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Me,rt+1,0,0,Ri.width,Ri.height,re,he,Ri.data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Me,rt+1,_e,Ri.width,Ri.height,0,re,he,Ri.data)}}else{be?ae&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Me,0,0,0,re,he,U[Me]):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Me,0,_e,re,he,U[Me]);for(let rt=0;rt<Le.length;rt++){let en=Le[rt];be?ae&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Me,rt+1,0,0,re,he,en.image[Me]):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Me,rt+1,_e,re,he,en.image[Me])}}}S(E)&&E.mipmapsAutoUpdate===!0&&_(n.TEXTURE_CUBE_MAP),fe.__version=te.version,E.onUpdate&&E.onUpdate(E)}P.__version=E.version}function Bt(P,E,q,se,te,fe){let pe=r.convert(q.format,q.colorSpace),Q=r.convert(q.type),ee=v(q.internalFormat,pe,Q,q.normalized,q.colorSpace),ue=i.get(E),Re=i.get(q);if(Re.__renderTarget=E,!ue.__hasExternalTextures){let U=Math.max(1,E.width>>fe),j=Math.max(1,E.height>>fe);te===n.TEXTURE_3D||te===n.TEXTURE_2D_ARRAY?t.texImage3D(te,fe,ee,U,j,E.depth,0,pe,Q,null):t.texImage2D(te,fe,ee,U,j,0,pe,Q,null)}t.bindFramebuffer(n.FRAMEBUFFER,P),de(E)?o.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,se,te,Re.__webglTexture,0,Ht(E)):(te===n.TEXTURE_2D||te>=n.TEXTURE_CUBE_MAP_POSITIVE_X&&te<=n.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&n.framebufferTexture2D(n.FRAMEBUFFER,se,te,Re.__webglTexture,fe),t.bindFramebuffer(n.FRAMEBUFFER,null)}function Ai(P,E,q){if(n.bindRenderbuffer(n.RENDERBUFFER,P),E.depthBuffer){let se=E.depthTexture,te=se&&se.isDepthTexture?se.type:null,fe=m(E.stencilBuffer,te),pe=E.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;de(E)?o.renderbufferStorageMultisampleEXT(n.RENDERBUFFER,Ht(E),fe,E.width,E.height):q?n.renderbufferStorageMultisample(n.RENDERBUFFER,Ht(E),fe,E.width,E.height):n.renderbufferStorage(n.RENDERBUFFER,fe,E.width,E.height),n.framebufferRenderbuffer(n.FRAMEBUFFER,pe,n.RENDERBUFFER,P)}else{let se=E.textures;for(let te=0;te<se.length;te++){let fe=se[te],pe=r.convert(fe.format,fe.colorSpace),Q=r.convert(fe.type),ee=v(fe.internalFormat,pe,Q,fe.normalized,fe.colorSpace);de(E)?o.renderbufferStorageMultisampleEXT(n.RENDERBUFFER,Ht(E),ee,E.width,E.height):q?n.renderbufferStorageMultisample(n.RENDERBUFFER,Ht(E),ee,E.width,E.height):n.renderbufferStorage(n.RENDERBUFFER,ee,E.width,E.height)}}n.bindRenderbuffer(n.RENDERBUFFER,null)}function yn(P,E,q){let se=E.isWebGLCubeRenderTarget===!0;if(t.bindFramebuffer(n.FRAMEBUFFER,P),!(E.depthTexture&&E.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let te=i.get(E.depthTexture);te.__renderTarget=E;let fe=se?E.depthTexture.image[0]:E.depthTexture.image;(!te.__webglTexture||fe.width!==E.width||fe.height!==E.height)&&(fe.width=E.width,fe.height=E.height,E.depthTexture.needsUpdate=!0),se?ve(E.depthTexture,0):ie(E.depthTexture,0);let pe=te.__webglTexture,Q=Ht(E),ee=se?n.TEXTURE_CUBE_MAP_POSITIVE_X+q:n.TEXTURE_2D,ue=E.depthTexture.format===as?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;if(E.depthTexture.format===ts)de(E)?o.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,ue,ee,pe,0,Q):n.framebufferTexture2D(n.FRAMEBUFFER,ue,ee,pe,0);else if(E.depthTexture.format===as)de(E)?o.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,ue,ee,pe,0,Q):n.framebufferTexture2D(n.FRAMEBUFFER,ue,ee,pe,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function Zn(P){let E=i.get(P),q=P.isWebGLCubeRenderTarget===!0;if(E.__boundDepthTexture!==P.depthTexture){let se=P.depthTexture;if(E.__depthDisposeCallback&&E.__depthDisposeCallback(),se){let te=()=>{delete E.__boundDepthTexture,delete E.__depthDisposeCallback,se.removeEventListener("dispose",te)};se.addEventListener("dispose",te),E.__depthDisposeCallback=te}E.__boundDepthTexture=se}if(P.depthTexture&&!E.__autoAllocateDepthBuffer)if(q)for(let se=0;se<6;se++)yn(E.__webglFramebuffer[se],P,se);else P.texture.mipmaps.length>0?yn(E.__webglFramebuffer[0],P,0):yn(E.__webglFramebuffer,P,0);else if(q){E.__webglDepthbuffer=[];for(let se=0;se<6;se++)if(t.bindFramebuffer(n.FRAMEBUFFER,E.__webglFramebuffer[se]),E.__webglDepthbuffer[se]===void 0)E.__webglDepthbuffer[se]=n.createRenderbuffer(),Ai(E.__webglDepthbuffer[se],P,!1);else{let te=P.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,fe=E.__webglDepthbuffer[se];n.bindRenderbuffer(n.RENDERBUFFER,fe),n.framebufferRenderbuffer(n.FRAMEBUFFER,te,n.RENDERBUFFER,fe)}}else if(P.texture.mipmaps.length>0?t.bindFramebuffer(n.FRAMEBUFFER,E.__webglFramebuffer[0]):t.bindFramebuffer(n.FRAMEBUFFER,E.__webglFramebuffer),E.__webglDepthbuffer===void 0)E.__webglDepthbuffer=n.createRenderbuffer(),Ai(E.__webglDepthbuffer,P,!1);else{let te=P.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,fe=E.__webglDepthbuffer;n.bindRenderbuffer(n.RENDERBUFFER,fe),n.framebufferRenderbuffer(n.FRAMEBUFFER,te,n.RENDERBUFFER,fe)}t.bindFramebuffer(n.FRAMEBUFFER,null)}function pi(P,E,q){let se=i.get(P);E!==void 0&&Bt(se.__webglFramebuffer,P,P.texture,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,0),q!==void 0&&Zn(P)}function mi(P){let E=P.texture,q=i.get(P),se=i.get(E);P.addEventListener("dispose",F),I(P);let te=P.textures,fe=P.isWebGLCubeRenderTarget===!0,pe=te.length>1;if(pe||(se.__webglTexture===void 0&&(se.__webglTexture=n.createTexture()),se.__version=E.version,a.memory.textures++),fe){q.__webglFramebuffer=[];for(let Q=0;Q<6;Q++)if(E.mipmaps.length>0){q.__webglFramebuffer[Q]=[];for(let ee=0;ee<E.mipmaps.length;ee++)q.__webglFramebuffer[Q][ee]=n.createFramebuffer()}else q.__webglFramebuffer[Q]=n.createFramebuffer()}else{if(E.mipmaps.length>0){q.__webglFramebuffer=[];for(let Q=0;Q<E.mipmaps.length;Q++)q.__webglFramebuffer[Q]=n.createFramebuffer()}else q.__webglFramebuffer=n.createFramebuffer();if(pe)for(let Q=0,ee=te.length;Q<ee;Q++){let ue=i.get(te[Q]);ue.__webglTexture===void 0&&(ue.__webglTexture=n.createTexture(),a.memory.textures++)}if(P.samples>0&&de(P)===!1){q.__webglMultisampledFramebuffer=n.createFramebuffer(),q.__webglColorRenderbuffer=[],t.bindFramebuffer(n.FRAMEBUFFER,q.__webglMultisampledFramebuffer);for(let Q=0;Q<te.length;Q++){let ee=te[Q];q.__webglColorRenderbuffer[Q]=n.createRenderbuffer(),n.bindRenderbuffer(n.RENDERBUFFER,q.__webglColorRenderbuffer[Q]);let ue=r.convert(ee.format,ee.colorSpace),Re=r.convert(ee.type),U=v(ee.internalFormat,ue,Re,ee.normalized,ee.colorSpace,P.isXRRenderTarget===!0),j=Ht(P);n.renderbufferStorageMultisample(n.RENDERBUFFER,j,U,P.width,P.height),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+Q,n.RENDERBUFFER,q.__webglColorRenderbuffer[Q])}n.bindRenderbuffer(n.RENDERBUFFER,null),P.depthBuffer&&(q.__webglDepthRenderbuffer=n.createRenderbuffer(),Ai(q.__webglDepthRenderbuffer,P,!0)),t.bindFramebuffer(n.FRAMEBUFFER,null)}}if(fe){t.bindTexture(n.TEXTURE_CUBE_MAP,se.__webglTexture),Tt(n.TEXTURE_CUBE_MAP,E);for(let Q=0;Q<6;Q++)if(E.mipmaps.length>0)for(let ee=0;ee<E.mipmaps.length;ee++)Bt(q.__webglFramebuffer[Q][ee],P,E,n.COLOR_ATTACHMENT0,n.TEXTURE_CUBE_MAP_POSITIVE_X+Q,ee);else Bt(q.__webglFramebuffer[Q],P,E,n.COLOR_ATTACHMENT0,n.TEXTURE_CUBE_MAP_POSITIVE_X+Q,0);S(E)?_(n.TEXTURE_CUBE_MAP):E.mipmaps.length>0&&n.texParameteri(n.TEXTURE_CUBE_MAP,n.TEXTURE_MAX_LEVEL,E.mipmaps.length-1),t.unbindTexture()}else if(pe){for(let Q=0,ee=te.length;Q<ee;Q++){let ue=te[Q],Re=i.get(ue),U=n.TEXTURE_2D;(P.isWebGL3DRenderTarget||P.isWebGLArrayRenderTarget)&&(U=P.isWebGL3DRenderTarget?n.TEXTURE_3D:n.TEXTURE_2D_ARRAY),t.bindTexture(U,Re.__webglTexture),Tt(U,ue),Bt(q.__webglFramebuffer,P,ue,n.COLOR_ATTACHMENT0+Q,U,0),S(ue)&&_(U)}t.unbindTexture()}else{let Q=n.TEXTURE_2D;if((P.isWebGL3DRenderTarget||P.isWebGLArrayRenderTarget)&&(Q=P.isWebGL3DRenderTarget?n.TEXTURE_3D:n.TEXTURE_2D_ARRAY),t.bindTexture(Q,se.__webglTexture),Tt(Q,E),E.mipmaps.length>0)for(let ee=0;ee<E.mipmaps.length;ee++)Bt(q.__webglFramebuffer[ee],P,E,n.COLOR_ATTACHMENT0,Q,ee);else Bt(q.__webglFramebuffer,P,E,n.COLOR_ATTACHMENT0,Q,0);S(E)?_(Q):E.mipmaps.length>0&&n.texParameteri(Q,n.TEXTURE_MAX_LEVEL,E.mipmaps.length-1),t.unbindTexture()}P.depthBuffer&&Zn(P)}function V(P){let E=P.textures;for(let q=0,se=E.length;q<se;q++){let te=E[q];if(S(te)&&te.mipmapsAutoUpdate===!0){let fe=w(P),pe=i.get(te).__webglTexture;t.bindTexture(fe,pe),_(fe),t.unbindTexture()}}}let gi=[];function kt(P){if(P.samples>0){if(de(P)===!1){let E=P.textures,q=P.width,se=P.height,te=n.COLOR_BUFFER_BIT,fe=P.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,pe=i.get(P),Q=E.length>1;if(Q)for(let ue=0;ue<E.length;ue++)t.bindFramebuffer(n.FRAMEBUFFER,pe.__webglMultisampledFramebuffer),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+ue,n.RENDERBUFFER,null),t.bindFramebuffer(n.FRAMEBUFFER,pe.__webglFramebuffer),n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0+ue,n.TEXTURE_2D,null,0);t.bindFramebuffer(n.READ_FRAMEBUFFER,pe.__webglMultisampledFramebuffer),P.texture.mipmaps.length>0?t.bindFramebuffer(n.DRAW_FRAMEBUFFER,pe.__webglFramebuffer[0]):t.bindFramebuffer(n.DRAW_FRAMEBUFFER,pe.__webglFramebuffer);for(let ue=0;ue<E.length;ue++){if(P.resolveDepthBuffer&&(P.depthBuffer&&(te|=n.DEPTH_BUFFER_BIT),P.stencilBuffer&&P.resolveStencilBuffer&&(te|=n.STENCIL_BUFFER_BIT)),Q){n.framebufferRenderbuffer(n.READ_FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.RENDERBUFFER,pe.__webglColorRenderbuffer[ue]);let Re=i.get(E[ue]).__webglTexture;n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,Re,0)}n.blitFramebuffer(0,0,q,se,0,0,q,se,te,n.NEAREST),l===!0&&(gi.length=0,gi.push(n.COLOR_ATTACHMENT0+ue),P.depthBuffer&&P.storeMultisampledDepthBuffer===!1&&gi.push(fe),n.invalidateFramebuffer(n.READ_FRAMEBUFFER,gi))}if(t.bindFramebuffer(n.READ_FRAMEBUFFER,null),t.bindFramebuffer(n.DRAW_FRAMEBUFFER,null),Q)for(let ue=0;ue<E.length;ue++){t.bindFramebuffer(n.FRAMEBUFFER,pe.__webglMultisampledFramebuffer),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+ue,n.RENDERBUFFER,pe.__webglColorRenderbuffer[ue]);let Re=i.get(E[ue]).__webglTexture;t.bindFramebuffer(n.FRAMEBUFFER,pe.__webglFramebuffer),n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0+ue,n.TEXTURE_2D,Re,0)}t.bindFramebuffer(n.DRAW_FRAMEBUFFER,pe.__webglMultisampledFramebuffer)}else if(P.depthBuffer&&P.storeMultisampledDepthBuffer===!1&&l){let E=P.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;n.invalidateFramebuffer(n.DRAW_FRAMEBUFFER,[E])}}}function Ht(P){return Math.min(s.maxSamples,P.samples)}function de(P){let E=i.get(P);return P.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&E.__useRenderToTexture!==!1}function sn(P){let E=a.render.frame;h.get(P)!==E&&(h.set(P,E),P.update())}function Ve(P,E){let q=P.colorSpace,se=P.format,te=P.type;return P.isCompressedTexture===!0||P.isVideoTexture===!0||q!==Jo&&q!==Ps&&(pt.getTransfer(q)===wt?(se!==zi||te!==Xn)&&Be("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):He("WebGLTextures: Unsupported texture color space:",q)),E}function Ke(P){return typeof HTMLImageElement<"u"&&P instanceof HTMLImageElement?(c.width=P.naturalWidth||P.width,c.height=P.naturalHeight||P.height):typeof VideoFrame<"u"&&P instanceof VideoFrame?(c.width=P.displayWidth,c.height=P.displayHeight):(c.width=P.width,c.height=P.height),c}this.allocateTextureUnit=Ye,this.resetTextureUnits=K,this.getTextureUnits=oe,this.setTextureUnits=Te,this.setTexture2D=ie,this.setTexture2DArray=ye,this.setTexture3D=Ae,this.setTextureCube=ve,this.rebindTextures=pi,this.setupRenderTarget=mi,this.updateRenderTargetMipmap=V,this.updateMultisampleRenderTarget=kt,this.setupDepthRenderbuffer=Zn,this.setupFrameBufferTexture=Bt,this.useMultisampledRTT=de,this.dispose=W}function k2(n,e){function t(i,s=Ps){let r,a=pt.getTransfer(s);if(i===Xn)return n.UNSIGNED_BYTE;if(i===Wh)return n.UNSIGNED_SHORT_4_4_4_4;if(i===$h)return n.UNSIGNED_SHORT_5_5_5_1;if(i===Nd)return n.UNSIGNED_INT_5_9_9_9_REV;if(i===Dd)return n.UNSIGNED_INT_10F_11F_11F_REV;if(i===Pd)return n.BYTE;if(i===Ld)return n.SHORT;if(i===Qa)return n.UNSIGNED_SHORT;if(i===Vh)return n.INT;if(i===Fi)return n.UNSIGNED_INT;if(i===kn)return n.FLOAT;if(i===Oi)return n.HALF_FLOAT;if(i===Ud)return n.ALPHA;if(i===Fd)return n.RGB;if(i===zi)return n.RGBA;if(i===ts)return n.DEPTH_COMPONENT;if(i===as)return n.DEPTH_STENCIL;if(i===Xh)return n.RED;if(i===qh)return n.RED_INTEGER;if(i===sr)return n.RG;if(i===Yh)return n.RG_INTEGER;if(i===Zh)return n.RGBA_INTEGER;if(i===El||i===Al||i===Rl||i===Cl)if(a===wt)if(r=e.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(i===El)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(i===Al)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(i===Rl)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(i===Cl)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=e.get("WEBGL_compressed_texture_s3tc"),r!==null){if(i===El)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(i===Al)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(i===Rl)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(i===Cl)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(i===Jh||i===Kh||i===jh||i===Qh)if(r=e.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(i===Jh)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(i===Kh)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(i===jh)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(i===Qh)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(i===ef||i===tf||i===nf||i===sf||i===rf||i===Il||i===af)if(r=e.get("WEBGL_compressed_texture_etc"),r!==null){if(i===ef||i===tf)return a===wt?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(i===nf)return a===wt?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(i===sf)return r.COMPRESSED_R11_EAC;if(i===rf)return r.COMPRESSED_SIGNED_R11_EAC;if(i===Il)return r.COMPRESSED_RG11_EAC;if(i===af)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(i===of||i===lf||i===cf||i===hf||i===ff||i===uf||i===df||i===pf||i===mf||i===gf||i===xf||i===yf||i===_f||i===vf)if(r=e.get("WEBGL_compressed_texture_astc"),r!==null){if(i===of)return a===wt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(i===lf)return a===wt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(i===cf)return a===wt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(i===hf)return a===wt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(i===ff)return a===wt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(i===uf)return a===wt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(i===df)return a===wt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(i===pf)return a===wt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(i===mf)return a===wt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(i===gf)return a===wt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(i===xf)return a===wt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(i===yf)return a===wt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(i===_f)return a===wt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(i===vf)return a===wt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(i===bf||i===Mf||i===wf)if(r=e.get("EXT_texture_compression_bptc"),r!==null){if(i===bf)return a===wt?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(i===Mf)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(i===wf)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(i===Sf||i===Tf||i===Pl||i===Ef)if(r=e.get("EXT_texture_compression_rgtc"),r!==null){if(i===Sf)return r.COMPRESSED_RED_RGTC1_EXT;if(i===Tf)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(i===Pl)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(i===Ef)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return i===Hr?n.UNSIGNED_INT_24_8:n[i]!==void 0?n[i]:null}return{convert:t}}var H2=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,G2=`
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

}`,ip=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){let i=new al(e.texture);(e.depthNear!==t.depthNear||e.depthFar!==t.depthFar)&&(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=i}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,i=new ii({vertexShader:H2,fragmentShader:G2,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new tt(new vi(20,20),i)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},sp=class extends ns{constructor(e,t){super();let i=this,s=null,r=1,a=null,o="local-floor",l=1,c=null,h=null,f=null,u=null,d=null,p=null,y=typeof XRWebGLBinding<"u",g=new ip,x={},b=t.getContextAttributes(),S=null,_=null,w=[],v=[],m=new xe,M=null,I=null,R=new Rn;R.viewport=new Pt;let N=new Rn;N.viewport=new Pt;let F=[R,N],L=new Bh,k=null,W=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(G){let ie=w[G];return ie===void 0&&(ie=new za,w[G]=ie),ie.getTargetRaySpace()},this.getControllerGrip=function(G){let ie=w[G];return ie===void 0&&(ie=new za,w[G]=ie),ie.getGripSpace()},this.getHand=function(G){let ie=w[G];return ie===void 0&&(ie=new za,w[G]=ie),ie.getHandSpace()};function $(G){let ie=v.indexOf(G.inputSource);if(ie===-1)return;let ye=w[ie];ye!==void 0&&(ye.update(G.inputSource,G.frame,c||a),ye.dispatchEvent({type:G.type,data:G.inputSource}))}function D(){s.removeEventListener("select",$),s.removeEventListener("selectstart",$),s.removeEventListener("selectend",$),s.removeEventListener("squeeze",$),s.removeEventListener("squeezestart",$),s.removeEventListener("squeezeend",$),s.removeEventListener("end",D),s.removeEventListener("inputsourceschange",H);for(let G=0;G<w.length;G++){let ie=v[G];ie!==null&&(v[G]=null,w[G].disconnect(ie))}k=null,W=null,g.reset();for(let G in x)delete x[G];if(e.setRenderTarget(S),d=null,u=null,f=null,s=null,_=null,Ye.stop(),i.isPresenting=!1,e.setPixelRatio(M),e.setSize(m.width,m.height,!1),I!==null){let G=I.camera;G.fov=I.fov,G.zoom=I.zoom,G.updateProjectionMatrix(),I=null}i.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(G){r=G,i.isPresenting===!0&&Be("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(G){o=G,i.isPresenting===!0&&Be("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(G){c=G},this.getBaseLayer=function(){return u!==null?u:d},this.getBinding=function(){return f===null&&y&&(f=new XRWebGLBinding(s,t)),f},this.getFrame=function(){return p},this.getSession=function(){return s},this.setSession=async function(G){if(s=G,s!==null){if(S=e.getRenderTarget(),s.addEventListener("select",$),s.addEventListener("selectstart",$),s.addEventListener("selectend",$),s.addEventListener("squeeze",$),s.addEventListener("squeezestart",$),s.addEventListener("squeezeend",$),s.addEventListener("end",D),s.addEventListener("inputsourceschange",H),b.xrCompatible!==!0&&await t.makeXRCompatible(),M=e.getPixelRatio(),e.getSize(m),y&&"createProjectionLayer"in XRWebGLBinding.prototype){let ye=null,Ae=null,ve=null;b.depth&&(ve=b.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,ye=b.stencil?as:ts,Ae=b.stencil?Hr:Fi);let et={colorFormat:t.RGBA8,depthFormat:ve,scaleFactor:r};f=this.getBinding(),u=f.createProjectionLayer(et),s.updateRenderState({layers:[u]}),e.setPixelRatio(1),e.setSize(u.textureWidth,u.textureHeight,!1),_=new ti(u.textureWidth,u.textureHeight,{format:zi,type:Xn,depthTexture:new As(u.textureWidth,u.textureHeight,Ae,void 0,void 0,void 0,void 0,void 0,void 0,ye),stencilBuffer:b.stencil,colorSpace:e.outputColorSpace,samples:b.antialias?4:0,resolveDepthBuffer:u.ignoreDepthValues===!1,resolveStencilBuffer:u.ignoreDepthValues===!1,storeMultisampledDepthBuffer:u.ignoreDepthValues===!1,storeMultisampledStencilBuffer:u.ignoreDepthValues===!1})}else{let ye={antialias:b.antialias,alpha:!0,depth:b.depth,stencil:b.stencil,framebufferScaleFactor:r};d=new XRWebGLLayer(s,t,ye),s.updateRenderState({baseLayer:d}),e.setPixelRatio(1),e.setSize(d.framebufferWidth,d.framebufferHeight,!1),_=new ti(d.framebufferWidth,d.framebufferHeight,{format:zi,type:Xn,colorSpace:e.outputColorSpace,stencilBuffer:b.stencil,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}_.isXRRenderTarget=!0,this.setFoveation(l),c=null,a=await s.requestReferenceSpace(o),Ye.setContext(s),Ye.start(),i.isPresenting=!0,i.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(s!==null)return s.environmentBlendMode},this.getDepthTexture=function(){return g.getDepthTexture()};function H(G){for(let ie=0;ie<G.removed.length;ie++){let ye=G.removed[ie],Ae=v.indexOf(ye);Ae>=0&&(v[Ae]=null,w[Ae].disconnect(ye))}for(let ie=0;ie<G.added.length;ie++){let ye=G.added[ie],Ae=v.indexOf(ye);if(Ae===-1){for(let et=0;et<w.length;et++)if(et>=v.length){v.push(ye),Ae=et;break}else if(v[et]===null){v[et]=ye,Ae=et;break}if(Ae===-1)break}let ve=w[Ae];ve&&ve.connect(ye)}}function X(G,ie){ie===null?G.matrixWorld.copy(G.matrix):G.matrixWorld.multiplyMatrices(ie.matrixWorld,G.matrix),G.matrixWorldInverse.copy(G.matrixWorld).invert()}this.updateCamera=function(G){if(s===null)return;let ie=G.near,ye=G.far;g.texture!==null&&(g.depthNear>0&&(ie=g.depthNear),g.depthFar>0&&(ye=g.depthFar)),L.near=N.near=R.near=ie,L.far=N.far=R.far=ye,(k!==L.near||W!==L.far)&&(s.updateRenderState({depthNear:L.near,depthFar:L.far}),k=L.near,W=L.far),L.layers.mask=G.layers.mask|6,R.layers.mask=L.layers.mask&-5,N.layers.mask=L.layers.mask&-3;let Ae=G.parent,ve=L.cameras;X(L,Ae);for(let et=0;et<ve.length;et++)X(ve[et],Ae);L.projectionMatrix.copy(R.projectionMatrix),L.projectionMatrixInverse.copy(R.projectionMatrixInverse),I===null&&G.isPerspectiveCamera&&(I={camera:G,fov:G.fov,zoom:G.zoom}),K(G,L,Ae)};function K(G,ie,ye){ye===null?G.matrix.copy(ie.matrixWorld):(G.matrix.copy(ye.matrixWorld),G.matrix.invert(),G.matrix.multiply(ie.matrixWorld)),G.matrix.decompose(G.position,G.quaternion,G.scale),G.updateMatrixWorld(!0),G.projectionMatrix.copy(ie.projectionMatrix),G.projectionMatrixInverse.copy(ie.projectionMatrixInverse),G.isPerspectiveCamera&&(G.fov=ch*2*Math.atan(1/G.projectionMatrix.elements[5]),G.zoom=1)}this.getCamera=function(){return L},this.getFoveation=function(){if(!(u===null&&d===null))return l},this.setFoveation=function(G){l=G,u!==null&&(u.fixedFoveation=G),d!==null&&d.fixedFoveation!==void 0&&(d.fixedFoveation=G)},this.hasDepthSensing=function(){return g.texture!==null},this.getDepthSensingMesh=function(){return g.getMesh(L)},this.getCameraTexture=function(G){return x[G]};let oe=null;function Te(G,ie){if(h=ie.getViewerPose(c||a),p=ie,h!==null){let ye=h.views;d!==null&&(e.setRenderTargetFramebuffer(_,d.framebuffer),e.setRenderTarget(_));let Ae=!1;ye.length!==L.cameras.length&&(L.cameras.length=0,Ae=!0);for(let Ge=0;Ge<ye.length;Ge++){let Tt=ye[Ge],zt=null;if(d!==null)zt=d.getViewport(Tt);else{let xn=f.getViewSubImage(u,Tt);zt=xn.viewport,Ge===0&&(e.setRenderTargetTextures(_,xn.colorTexture,xn.depthStencilTexture),e.setRenderTarget(_))}let ut=F[Ge];ut===void 0&&(ut=new Rn,ut.layers.enable(Ge),ut.viewport=new Pt,F[Ge]=ut),ut.matrix.fromArray(Tt.transform.matrix),ut.matrix.decompose(ut.position,ut.quaternion,ut.scale),ut.projectionMatrix.fromArray(Tt.projectionMatrix),ut.projectionMatrixInverse.copy(ut.projectionMatrix).invert(),ut.viewport.set(zt.x,zt.y,zt.width,zt.height),Ge===0&&(L.matrix.copy(ut.matrix),L.matrix.decompose(L.position,L.quaternion,L.scale)),Ae===!0&&L.cameras.push(ut)}let ve=s.enabledFeatures;if(ve&&ve.includes("depth-sensing")&&s.depthUsage=="gpu-optimized"&&y){f=i.getBinding();let Ge=f.getDepthInformation(ye[0]);Ge&&Ge.isValid&&Ge.texture&&g.init(Ge,s.renderState)}if(ve&&ve.includes("camera-access")&&y){e.state.unbindTexture(),f=i.getBinding();for(let Ge=0;Ge<ye.length;Ge++){let Tt=ye[Ge].camera;if(Tt){let zt=x[Tt];zt||(zt=new al,x[Tt]=zt);let ut=f.getCameraImage(Tt);zt.sourceTexture=ut}}}}for(let ye=0;ye<w.length;ye++){let Ae=v[ye],ve=w[ye];Ae!==null&&ve!==void 0&&ve.update(Ae,ie,c||a)}oe&&oe(G,ie),ie.detectedPlanes&&i.dispatchEvent({type:"planesdetected",data:ie}),p=null}let Ye=new kg;Ye.setAnimationLoop(Te),this.setAnimationLoop=function(G){oe=G},this.dispose=function(){}}},V2=new mt,Jg=new Ze;Jg.set(-1,0,0,0,1,0,0,0,1);function W2(n,e){function t(g,x){g.matrixAutoUpdate===!0&&g.updateMatrix(),x.value.copy(g.matrix)}function i(g,x){x.color.getRGB(g.fogColor.value,Wd(n)),x.isFog?(g.fogNear.value=x.near,g.fogFar.value=x.far):x.isFogExp2&&(g.fogDensity.value=x.density)}function s(g,x,b,S,_){x.isNodeMaterial?x.uniformsNeedUpdate=!1:x.isMeshBasicMaterial?r(g,x):x.isMeshLambertMaterial?(r(g,x),x.envMap&&(g.envMapIntensity.value=x.envMapIntensity)):x.isMeshToonMaterial?(r(g,x),f(g,x)):x.isMeshPhongMaterial?(r(g,x),h(g,x),x.envMap&&(g.envMapIntensity.value=x.envMapIntensity)):x.isMeshStandardMaterial?(r(g,x),u(g,x),x.isMeshPhysicalMaterial&&d(g,x,_)):x.isMeshMatcapMaterial?(r(g,x),p(g,x)):x.isMeshDepthMaterial?r(g,x):x.isMeshDistanceMaterial?(r(g,x),y(g,x)):x.isMeshNormalMaterial?r(g,x):x.isLineBasicMaterial?(a(g,x),x.isLineDashedMaterial&&o(g,x)):x.isPointsMaterial?l(g,x,b,S):x.isSpriteMaterial?c(g,x):x.isShadowMaterial?(g.color.value.copy(x.color),g.opacity.value=x.opacity):x.isShaderMaterial&&(x.uniformsNeedUpdate=!1)}function r(g,x){g.opacity.value=x.opacity,x.color&&g.diffuse.value.copy(x.color),x.emissive&&g.emissive.value.copy(x.emissive).multiplyScalar(x.emissiveIntensity),x.map&&(g.map.value=x.map,t(x.map,g.mapTransform)),x.alphaMap&&(g.alphaMap.value=x.alphaMap,t(x.alphaMap,g.alphaMapTransform)),x.bumpMap&&(g.bumpMap.value=x.bumpMap,t(x.bumpMap,g.bumpMapTransform),g.bumpScale.value=x.bumpScale,x.side===mn&&(g.bumpScale.value*=-1)),x.normalMap&&(g.normalMap.value=x.normalMap,t(x.normalMap,g.normalMapTransform),g.normalScale.value.copy(x.normalScale),x.side===mn&&g.normalScale.value.negate()),x.displacementMap&&(g.displacementMap.value=x.displacementMap,t(x.displacementMap,g.displacementMapTransform),g.displacementScale.value=x.displacementScale,g.displacementBias.value=x.displacementBias),x.emissiveMap&&(g.emissiveMap.value=x.emissiveMap,t(x.emissiveMap,g.emissiveMapTransform)),x.specularMap&&(g.specularMap.value=x.specularMap,t(x.specularMap,g.specularMapTransform)),x.alphaTest>0&&(g.alphaTest.value=x.alphaTest);let b=e.get(x),S=b.envMap,_=b.envMapRotation;S&&(g.envMap.value=S,g.envMapRotation.value.setFromMatrix4(V2.makeRotationFromEuler(_)).transpose(),S.isCubeTexture&&S.isRenderTargetTexture===!1&&g.envMapRotation.value.premultiply(Jg),g.reflectivity.value=x.reflectivity,g.ior.value=x.ior,g.refractionRatio.value=x.refractionRatio),x.lightMap&&(g.lightMap.value=x.lightMap,g.lightMapIntensity.value=x.lightMapIntensity,t(x.lightMap,g.lightMapTransform)),x.aoMap&&(g.aoMap.value=x.aoMap,g.aoMapIntensity.value=x.aoMapIntensity,t(x.aoMap,g.aoMapTransform))}function a(g,x){g.diffuse.value.copy(x.color),g.opacity.value=x.opacity,x.map&&(g.map.value=x.map,t(x.map,g.mapTransform))}function o(g,x){g.dashSize.value=x.dashSize,g.totalSize.value=x.dashSize+x.gapSize,g.scale.value=x.scale}function l(g,x,b,S){g.diffuse.value.copy(x.color),g.opacity.value=x.opacity,g.size.value=x.size*b,g.scale.value=S*.5,x.map&&(g.map.value=x.map,t(x.map,g.uvTransform)),x.alphaMap&&(g.alphaMap.value=x.alphaMap,t(x.alphaMap,g.alphaMapTransform)),x.alphaTest>0&&(g.alphaTest.value=x.alphaTest)}function c(g,x){g.diffuse.value.copy(x.color),g.opacity.value=x.opacity,g.rotation.value=x.rotation,x.map&&(g.map.value=x.map,t(x.map,g.mapTransform)),x.alphaMap&&(g.alphaMap.value=x.alphaMap,t(x.alphaMap,g.alphaMapTransform)),x.alphaTest>0&&(g.alphaTest.value=x.alphaTest)}function h(g,x){g.specular.value.copy(x.specular),g.shininess.value=Math.max(x.shininess,1e-4)}function f(g,x){x.gradientMap&&(g.gradientMap.value=x.gradientMap)}function u(g,x){g.metalness.value=x.metalness,x.metalnessMap&&(g.metalnessMap.value=x.metalnessMap,t(x.metalnessMap,g.metalnessMapTransform)),g.roughness.value=x.roughness,x.roughnessMap&&(g.roughnessMap.value=x.roughnessMap,t(x.roughnessMap,g.roughnessMapTransform)),x.envMap&&(g.envMapIntensity.value=x.envMapIntensity)}function d(g,x,b){g.ior.value=x.ior,x.diffuseRoughness>0&&(g.diffuseRoughness.value=x.diffuseRoughness,x.diffuseRoughnessMap&&(g.diffuseRoughnessMap.value=x.diffuseRoughnessMap,t(x.diffuseRoughnessMap,g.diffuseRoughnessMapTransform))),x.sheen>0&&(g.sheenColor.value.copy(x.sheenColor).multiplyScalar(x.sheen),g.sheenRoughness.value=x.sheenRoughness,x.sheenColorMap&&(g.sheenColorMap.value=x.sheenColorMap,t(x.sheenColorMap,g.sheenColorMapTransform)),x.sheenRoughnessMap&&(g.sheenRoughnessMap.value=x.sheenRoughnessMap,t(x.sheenRoughnessMap,g.sheenRoughnessMapTransform))),x.clearcoat>0&&(g.clearcoat.value=x.clearcoat,g.clearcoatRoughness.value=x.clearcoatRoughness,x.clearcoatMap&&(g.clearcoatMap.value=x.clearcoatMap,t(x.clearcoatMap,g.clearcoatMapTransform)),x.clearcoatRoughnessMap&&(g.clearcoatRoughnessMap.value=x.clearcoatRoughnessMap,t(x.clearcoatRoughnessMap,g.clearcoatRoughnessMapTransform)),x.clearcoatNormalMap&&(g.clearcoatNormalMap.value=x.clearcoatNormalMap,t(x.clearcoatNormalMap,g.clearcoatNormalMapTransform),g.clearcoatNormalScale.value.copy(x.clearcoatNormalScale),x.side===mn&&g.clearcoatNormalScale.value.negate())),x.dispersion>0&&(g.dispersion.value=x.dispersion),x.retroreflectivity>0&&(g.retroreflectivity.value=x.retroreflectivity),x.iridescence>0&&(g.iridescence.value=x.iridescence,g.iridescenceIOR.value=x.iridescenceIOR,g.iridescenceThicknessMinimum.value=x.iridescenceThicknessMinimum,g.iridescenceThicknessMaximum.value=x.iridescenceThicknessMaximum,x.iridescenceMap&&(g.iridescenceMap.value=x.iridescenceMap,t(x.iridescenceMap,g.iridescenceMapTransform)),x.iridescenceThicknessMap&&(g.iridescenceThicknessMap.value=x.iridescenceThicknessMap,t(x.iridescenceThicknessMap,g.iridescenceThicknessMapTransform))),x.transmission>0&&(g.transmission.value=x.transmission,g.transmissionSamplerMap.value=b.texture,g.transmissionSamplerSize.value.set(b.width,b.height),x.transmissionMap&&(g.transmissionMap.value=x.transmissionMap,t(x.transmissionMap,g.transmissionMapTransform)),g.thickness.value=x.thickness,x.thicknessMap&&(g.thicknessMap.value=x.thicknessMap,t(x.thicknessMap,g.thicknessMapTransform)),g.attenuationDistance.value=x.attenuationDistance,g.attenuationColor.value.copy(x.attenuationColor)),x.anisotropy>0&&(g.anisotropyVector.value.set(x.anisotropy*Math.cos(x.anisotropyRotation),x.anisotropy*Math.sin(x.anisotropyRotation)),x.anisotropyMap&&(g.anisotropyMap.value=x.anisotropyMap,t(x.anisotropyMap,g.anisotropyMapTransform))),g.specularIntensity.value=x.specularIntensity,g.specularColor.value.copy(x.specularColor),x.specularColorMap&&(g.specularColorMap.value=x.specularColorMap,t(x.specularColorMap,g.specularColorMapTransform)),x.specularIntensityMap&&(g.specularIntensityMap.value=x.specularIntensityMap,t(x.specularIntensityMap,g.specularIntensityMapTransform))}function p(g,x){x.matcap&&(g.matcap.value=x.matcap)}function y(g,x){let b=e.get(x).light;g.referencePosition.value.setFromMatrixPosition(b.matrixWorld),g.nearDistance.value=b.shadow.camera.near,g.farDistance.value=b.shadow.camera.far}return{refreshFogUniforms:i,refreshMaterialUniforms:s}}function $2(n,e,t,i){let s={},r={};function a(b,S){let _=S.program;i.uniformBlockBinding(b,_,s[b.id])}function o(b,S){let _=s[b.id];_===void 0&&(p(b),_=l(b),s[b.id]=_,b.addEventListener("dispose",g));let w=S.program;i.updateUBOMapping(b,w);let v=e.render.frame;r[b.id]!==v&&(c(b),r[b.id]=v)}function l(b){let S=n.createBuffer(),_=b.__size,w=b.usage;return n.bindBuffer(n.UNIFORM_BUFFER,S),n.bufferData(n.UNIFORM_BUFFER,_,w),n.bindBuffer(n.UNIFORM_BUFFER,null),S}function c(b){let S=s[b.id],_=b.uniforms,w=b.__cache;n.bindBuffer(n.UNIFORM_BUFFER,S);for(let v=0,m=_.length;v<m;v++){let M=_[v];if(Array.isArray(M))for(let I=0,R=M.length;I<R;I++)h(M[I],v,I,w);else h(M,v,0,w)}n.bindBuffer(n.UNIFORM_BUFFER,null)}function h(b,S,_,w){if(u(b,S,_,w)===!0){let v=b.__offset,m=b.value;if(Array.isArray(m)){let M=0;for(let I=0;I<m.length;I++){let R=m[I],N=y(R,!0);f(R,b.__data,M),M+=N.storage/Float32Array.BYTES_PER_ELEMENT}}else f(m,b.__data,0);n.bufferSubData(n.UNIFORM_BUFFER,v,b.__data)}}function f(b,S,_){typeof b=="number"||typeof b=="boolean"?S[_]=b:b.isMatrix3?(S[_]=b.elements[0],S[_+1]=b.elements[1],S[_+2]=b.elements[2],S[_+3]=0,S[_+4]=b.elements[3],S[_+5]=b.elements[4],S[_+6]=b.elements[5],S[_+7]=0,S[_+8]=b.elements[6],S[_+9]=b.elements[7],S[_+10]=b.elements[8],S[_+11]=0):ArrayBuffer.isView(b)?S.set(b.subarray(0,S.length-_),_):b.toArray(S,_)}function u(b,S,_,w){let v=b.value,m=S+"_"+_;if(Array.isArray(v)){w[m]===void 0&&(w[m]=[]);let M=w[m],I=!1;for(let R=0;R<v.length;R++)d(v[R],M,R)===!0&&(I=!0);return I}return d(v,w,m)}function d(b,S,_){if(S[_]===void 0)return typeof b=="number"||typeof b=="boolean"?S[_]=b:ArrayBuffer.isView(b)?S[_]=b.slice():S[_]=b.clone(),!0;{let w=S[_];if(typeof b=="number"||typeof b=="boolean"){if(w!==b)return S[_]=b,!0}else{if(ArrayBuffer.isView(b))return!0;if(w.equals(b)===!1)return w.copy(b),!0}}return!1}function p(b){let S=b.uniforms,_=0,w=16;for(let m=0,M=S.length;m<M;m++){let I=Array.isArray(S[m])?S[m]:[S[m]];for(let R=0,N=I.length;R<N;R++){let F=I[R],L=Array.isArray(F.value)?F.value:[F.value],k=Array.isArray(S[m])||Array.isArray(F.value),W=_;for(let D=0,H=L.length;D<H;D++){let X=L[D],K=y(X,k),oe=_%w,Te=oe%K.boundary,Ye=oe+Te;_+=Te,Ye!==0&&w-Ye<K.storage&&(_+=w-Ye),D===0&&(W=_),_+=K.storage}let $=F.type==="int"?Int32Array:F.type==="uint"?Uint32Array:Float32Array;F.__data=new $((_-W)/Float32Array.BYTES_PER_ELEMENT),F.__offset=W}}let v=_%w;return v>0&&(_+=w-v),b.__size=_,b.__cache={},this}function y(b,S){let _={boundary:0,storage:0};return typeof b=="number"||typeof b=="boolean"?(_.boundary=4,_.storage=4):b.isVector2?(_.boundary=8,_.storage=8):b.isVector3||b.isColor?(_.boundary=16,_.storage=12):b.isVector4?(_.boundary=16,_.storage=16):b.isMatrix3?(_.boundary=16,_.storage=48):b.isMatrix4?(_.boundary=16,_.storage=64):b.isTexture?Be("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(b)?(_.boundary=16,_.storage=b.byteLength):Be("WebGLRenderer: Unsupported uniform value type.",b),S===!0&&(_.boundary=16,_.storage=Math.ceil(_.storage/16)*16),_}function g(b){let S=b.target;S.removeEventListener("dispose",g),n.deleteBuffer(s[S.id]),delete s[S.id],delete r[S.id]}function x(){for(let b in s)n.deleteBuffer(s[b]);s={},r={}}return{bind:a,update:o,dispose:x}}var X2=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),os=null;function q2(){return os===null&&(os=new nl(X2,16,16,sr,Oi),os.name="DFG_LUT",os.minFilter=Fn,os.magFilter=Fn,os.wrapS=Qi,os.wrapT=Qi,os.generateMipmaps=!1,os.needsUpdate=!0),os}var Fl=class{constructor(e={}){let{canvas:t=og(),context:i=null,depth:s=!0,stencil:r=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:f=!1,reversedDepthBuffer:u=!1,outputBufferType:d=Xn}=e;this.isWebGLRenderer=!0;let p;if(i!==null){if(typeof WebGLRenderingContext<"u"&&i instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");p=i.getContextAttributes().alpha}else p=a;let y=d,g=new Set([Zh,Yh,qh]),x=new Set([Xn,Fi,Qa,Hr,Wh,$h]),b=new Uint32Array(4),S=new Int32Array(4),_={textures:[],min:[],max:[],resolution:[],intensity:[]},w=null,v=null,m=[],M=[],I=null;this.domElement=t,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=rs,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let R=this,N=!1,F=null,L=null,k=null,W=null;this._outputColorSpace=_n;let $=0,D=0,H=null,X=-1,K=null,oe=new Pt,Te=new Pt,Ye=null,G=new Fe(0),ie=0,ye=t.width,Ae=t.height,ve=1,et=null,Qt=null,Ge=new Pt(0,0,ye,Ae),Tt=new Pt(0,0,ye,Ae),zt=!1,ut=new Ks,xn=new dh,Zt=!1,di=!1,Bt=new mt,Ai=new z,yn=new Pt,Zn={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},pi=!1;function mi(){return H===null?ve:1}let V=i;function gi(A,B){return t.getContext(A,B)}let kt,Ht,de,sn,Ve,Ke,P,E,q,se,te,fe,pe,Q,ee,ue,Re,U,j,re,he,_e,be;try{let A={alpha:!0,depth:s,stencil:r,antialias:o,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:f};if("setAttribute"in t&&t.setAttribute("data-engine",`three.js r${"188"}`),t.addEventListener("webglcontextlost",nt,!1),t.addEventListener("webglcontextrestored",Le,!1),t.addEventListener("webglcontextcreationerror",Me,!1),V===null){let B="webgl2";if(V=gi(B,A),V===null)throw gi(B)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}We()}catch(A){throw t.removeEventListener("webglcontextlost",nt,!1),t.removeEventListener("webglcontextrestored",Le,!1),t.removeEventListener("webglcontextcreationerror",Me,!1),He("WebGLRenderer: "+A.message),A}function We(){kt=new sM(V),kt.init(),he=new k2(V,kt),Ht=new qb(V,kt,e,he),de=new z2(V,kt),Ht.reversedDepthBuffer&&u&&de.buffers.depth.setReversed(!0),L=V.createFramebuffer(),k=V.createFramebuffer(),W=V.createFramebuffer(),sn=new oM(V),Ve=new S2,Ke=new B2(V,kt,de,Ve,Ht,he,sn),P=new iM(R),E=new a_(V),_e=new $b(V,E),q=new rM(V,E,sn,_e),se=new cM(V,q,E,_e,sn),U=new lM(V,Ht,Ke),ee=new Yb(Ve),te=new w2(R,P,kt,Ht,_e,ee),fe=new W2(R,Ve),pe=new E2,Q=new L2(kt),Re=new Wb(R,P,de,se,p,l),ue=new O2(R,se,Ht),be=new $2(V,sn,Ht,de),j=new Xb(V,kt,sn),re=new aM(V,kt,sn),sn.programs=te.programs,R.capabilities=Ht,R.extensions=kt,R.properties=Ve,R.renderLists=pe,R.shadowMap=ue,R.state=de,R.info=sn}y!==Xn&&(I=new fM(y,t.width,t.height,o,s,r));let ae=new sp(R,V);this.xr=ae,this.getContext=function(){return V},this.getContextAttributes=function(){return V.getContextAttributes()},this.forceContextLoss=function(){let A=kt.get("WEBGL_lose_context");A&&A.loseContext()},this.forceContextRestore=function(){let A=kt.get("WEBGL_lose_context");A&&A.restoreContext()},this.getPixelRatio=function(){return ve},this.setPixelRatio=function(A){A===void 0||A===ve||(ve=A,this.setSize(ye,Ae,!1))},this.getSize=function(A){return A.set(ye,Ae)},this.setSize=function(A,B,J=!0){if(ae.isPresenting){Be("WebGLRenderer: Can't change size while VR device is presenting.");return}ye=A,Ae=B,t.width=Math.floor(A*ve),t.height=Math.floor(B*ve),J===!0&&(t.style.width=A+"px",t.style.height=B+"px"),I!==null&&I.setSize(t.width,t.height),this.setViewport(0,0,A,B)},this.getDrawingBufferSize=function(A){return A.set(ye*ve,Ae*ve).floor()},this.setDrawingBufferSize=function(A,B,J){ye=A,Ae=B,ve=J,t.width=Math.floor(A*J),t.height=Math.floor(B*J),I!==null&&I.setSize(t.width,t.height),this.setViewport(0,0,A,B)},this.setEffects=function(A){if(y===Xn){He("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(A){for(let B=0;B<A.length;B++)if(A[B].isOutputPass===!0){Be("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}I.setEffects(A||[])},this.getCurrentViewport=function(A){return A.copy(oe)},this.getViewport=function(A){return A.copy(Ge)},this.setViewport=function(A,B,J,Y){A.isVector4?Ge.set(A.x,A.y,A.z,A.w):Ge.set(A,B,J,Y),de.viewport(oe.copy(Ge).multiplyScalar(mi()).round())},this.getScissor=function(A){return A.copy(Tt)},this.setScissor=function(A,B,J,Y){A.isVector4?Tt.set(A.x,A.y,A.z,A.w):Tt.set(A,B,J,Y),de.scissor(Te.copy(Tt).multiplyScalar(mi()).round())},this.getScissorTest=function(){return zt},this.setScissorTest=function(A){de.setScissorTest(zt=A)},this.setOpaqueSort=function(A){et=A},this.setTransparentSort=function(A){Qt=A},this.getClearColor=function(A){return A.copy(Re.getClearColor())},this.setClearColor=function(){Re.setClearColor(...arguments)},this.getClearAlpha=function(){return Re.getClearAlpha()},this.setClearAlpha=function(){Re.setClearAlpha(...arguments)},this.clear=function(A=!0,B=!0,J=!0){let Y=0;if(A){let Z=!1;if(H!==null){let me=H.texture.format;Z=g.has(me)}if(Z){let me=H.texture.type,Ce=x.has(me),ge=Re.getClearColor(),Se=Re.getClearAlpha(),Oe=ge.r,Xe=ge.g,dt=ge.b;Ce?(b[0]=Oe,b[1]=Xe,b[2]=dt,b[3]=Se,V.clearBufferuiv(V.COLOR,0,b)):(S[0]=Oe,S[1]=Xe,S[2]=dt,S[3]=Se,V.clearBufferiv(V.COLOR,0,S))}else Y|=V.COLOR_BUFFER_BIT}B&&(Y|=V.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),J&&(Y|=V.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),Y!==0&&V.clear(Y)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(A){A.setRenderer(this),F=A},this.dispose=function(){t.removeEventListener("webglcontextlost",nt,!1),t.removeEventListener("webglcontextrestored",Le,!1),t.removeEventListener("webglcontextcreationerror",Me,!1),I!==null&&I.dispose(),Re.dispose(),pe.dispose(),Q.dispose(),Ke.dispose(),Ve.dispose(),P.dispose(),se.dispose(),q.dispose(),_e.dispose(),be.dispose(),te.dispose(),ae.dispose(),ae.removeEventListener("sessionstart",vm),ae.removeEventListener("sessionend",bm),wr.stop()};function nt(A){A.preventDefault(),Hd("WebGLRenderer: Context Lost."),N=!0}function Le(){Hd("WebGLRenderer: Context Restored."),N=!1;let A=sn.autoReset,B=ue.enabled,J=ue.autoUpdate,Y=ue.needsUpdate,Z=ue.type;We(),sn.autoReset=A,ue.enabled=B,ue.autoUpdate=J,ue.needsUpdate=Y,ue.type=Z}function Me(A){He("WebGLRenderer: A WebGL context could not be created. Reason: ",A.statusMessage)}function rt(A){let B=A.target;B.removeEventListener("dispose",rt),en(B)}function en(A){Ri(A),Ve.remove(A)}function Ri(A){let B=Ve.get(A).programs;B!==void 0&&(B.forEach(function(J){te.releaseProgram(J)}),(A.isShaderMaterial||A.isNodeMaterial)&&te.releaseShaderCache(A))}this.renderBufferDirect=function(A,B,J,Y,Z,me){B===null&&(B=Zn);let Ce=Z.isMesh&&Z.matrixWorld.determinantAffine()<0,ge=Cx(A,B,J,Y,Z);de.setMaterial(Y,Ce);let Se=J.index,Oe=1;if(Y.wireframe===!0){if(Se=q.getWireframeAttribute(J),Se===void 0)return;Oe=2}let Xe=J.drawRange,dt=J.attributes.position,Pe=Xe.start*Oe,ct=(Xe.start+Xe.count)*Oe;me!==null&&(Pe=Math.max(Pe,me.start*Oe),ct=Math.min(ct,(me.start+me.count)*Oe)),Se!==null?(Pe=Math.max(Pe,0),ct=Math.min(ct,Se.count)):dt!=null&&(Pe=Math.max(Pe,0),ct=Math.min(ct,dt.count));let Jt=ct-Pe;if(Jt<0||Jt===1/0)return;_e.setup(Z,Y,ge,J,Se);let Nt,It=j;if(Se!==null&&(Nt=E.get(Se),It=re,It.setIndex(Nt)),Z.isMesh)Y.wireframe===!0?(de.setLineWidth(Y.wireframeLinewidth*mi()),It.setMode(V.LINES)):It.setMode(V.TRIANGLES);else if(Z.isLine){let wn=Y.linewidth;wn===void 0&&(wn=1),de.setLineWidth(wn*mi()),Z.isLineSegments?It.setMode(V.LINES):Z.isLineLoop?It.setMode(V.LINE_LOOP):It.setMode(V.LINE_STRIP)}else Z.isPoints?It.setMode(V.POINTS):Z.isSprite&&It.setMode(V.TRIANGLES);if(Z.isBatchedMesh)if(kt.get("WEBGL_multi_draw"))It.renderMultiDraw(Z._multiDrawStarts,Z._multiDrawCounts,Z._multiDrawCount);else{let wn=Z._multiDrawStarts,Ie=Z._multiDrawCounts,Un=Z._multiDrawCount,yt=Se?E.get(Se).bytesPerElement:1,Sr=Ve.get(Y).currentProgram.getUniforms();for(let Sn=0;Sn<Un;Sn++)Sr.setValue(V,"_gl_DrawID",Sn),It.render(wn[Sn]/yt,Ie[Sn])}else if(Z.isInstancedMesh)It.renderInstances(Pe,Jt,Z.count);else if(J.isInstancedBufferGeometry){let wn=J._maxInstanceCount!==void 0?J._maxInstanceCount:1/0,Ie=Math.min(J.instanceCount,wn);It.renderInstances(Pe,Jt,Ie)}else It.render(Pe,Jt)};function _m(A,B,J,Y){F!==null&&A.isNodeMaterial&&F.setObject(Y,A),Zt===!0&&ee.setState(A,J,!1),A.transparent===!0&&A.side===$n&&A.forceSinglePass===!1?(A.side=mn,A.needsUpdate=!0,Lo(A,B,Y),A.side=nr,A.needsUpdate=!0,Lo(A,B,Y),A.side=$n):Lo(A,B,Y)}this.compile=function(A,B,J=null){J===null&&(J=A),F!==null&&F.renderStart(A,B,J),v=Q.get(J),v.init(B),M.push(v),J.traverseVisible(function(Z){Z.isLight&&Z.layers.test(B.layers)&&(v.pushLight(Z),Z.castShadow&&v.pushShadow(Z))}),A!==J&&A.traverseVisible(function(Z){Z.isLight&&Z.layers.test(B.layers)&&(v.pushLight(Z),Z.castShadow&&v.pushShadow(Z))}),v.setupLights(),F!==null&&F.updateLights(v.state.lightsArray),di=this.localClippingEnabled,Zt=ee.init(this.clippingPlanes,di),Zt===!0&&ee.setGlobalState(this.clippingPlanes,B),F!==null&&ue.render(v.state.shadowsArray,J,B);let Y=new Set;return A.traverse(function(Z){if(!(Z.isMesh||Z.isPoints||Z.isLine||Z.isSprite))return;let me=Z.material;if(me)if(Array.isArray(me))for(let Ce=0;Ce<me.length;Ce++){let ge=me[Ce];_m(ge,J,B,Z),Y.add(ge)}else _m(me,J,B,Z),Y.add(me)}),v=M.pop(),F!==null&&F.renderEnd(),Y},this.compileAsync=function(A,B,J=null){let Y=this.compile(A,B,J);return new Promise(Z=>{function me(){if(Y.forEach(function(Ce){let Se=Ve.get(Ce).currentProgram;(Se===void 0||Se.isReady())&&Y.delete(Ce)}),Y.size===0){Z(A);return}setTimeout(me,10)}kt.get("KHR_parallel_shader_compile")!==null?me():setTimeout(me,10)})};let Ru=null;function Ax(A){Ru&&Ru(A)}function vm(){wr.stop()}function bm(){wr.start()}let wr=new kg;wr.setAnimationLoop(Ax),typeof self<"u"&&wr.setContext(self),this.setAnimationLoop=function(A){Ru=A,ae.setAnimationLoop(A),A===null?wr.stop():wr.start()},ae.addEventListener("sessionstart",vm),ae.addEventListener("sessionend",bm),this.render=function(A,B){if(B!==void 0&&B.isCamera!==!0){He("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(N===!0)return;F!==null&&F.renderStart(A,B);let J=ae.enabled===!0&&ae.isPresenting===!0,Y=I!==null&&(H===null||J)&&I.begin(R,H);if(A.matrixWorldAutoUpdate===!0&&A.updateMatrixWorld(),B.parent===null&&B.matrixWorldAutoUpdate===!0&&B.updateMatrixWorld(),ae.enabled===!0&&ae.isPresenting===!0&&(I===null||I.isCompositing()===!1)&&(ae.cameraAutoUpdate===!0&&ae.updateCamera(B),B=ae.getCamera()),A.isScene===!0&&A.onBeforeRender(R,A,B,H),v=Q.get(A,M.length),v.init(B),v.state.textureUnits=Ke.getTextureUnits(),M.push(v),Bt.multiplyMatrices(B.projectionMatrix,B.matrixWorldInverse),B.isArrayCamera?xn.setFromArrayCamera(B):ut.setFromProjectionMatrix(Bt,yi,B.reversedDepth),di=this.localClippingEnabled,Zt=ee.init(this.clippingPlanes,di),w=pe.get(A,m.length),w.init(),m.push(w),this.info.render.frame++,ae.enabled===!0&&ae.isPresenting===!0){let Ce=R.xr.getDepthSensingMesh();Ce!==null&&Cu(Ce,B,-1/0,R.sortObjects)}Cu(A,B,0,R.sortObjects),w.finish(),F!==null&&F.updateLights(v.state.lightsArray),R.sortObjects===!0&&w.sort(et,Qt),pi=ae.enabled===!1||ae.isPresenting===!1||ae.hasDepthSensing()===!1,pi&&Re.addToRenderList(w,A),this.info.autoReset===!0&&this.info.reset(),Zt===!0&&ee.beginShadows();let Z=v.state.shadowsArray;if(ue.render(Z,A,B),Zt===!0&&ee.endShadows(),(Y&&I.hasRenderPass())===!1){let Ce=w.opaque,ge=w.transmissive;if(v.setupLights(),B.isArrayCamera){let Se=B.cameras;if(ge.length>0)for(let Oe=0,Xe=Se.length;Oe<Xe;Oe++){let dt=Se[Oe];wm(Ce,ge,A,dt)}pi&&Re.render(A);for(let Oe=0,Xe=Se.length;Oe<Xe;Oe++){let dt=Se[Oe];Mm(w,A,dt,dt.viewport)}}else ge.length>0&&wm(Ce,ge,A,B),pi&&Re.render(A),Mm(w,A,B)}H!==null&&D===0&&(Ke.updateMultisampleRenderTarget(H),Ke.updateRenderTargetMipmap(H)),Y&&I.end(R),A.isScene===!0&&A.onAfterRender(R,A,B),_e.resetDefaultState(),X=-1,K=null,M.pop(),M.length>0?(v=M[M.length-1],Ke.setTextureUnits(v.state.textureUnits),Zt===!0&&ee.setGlobalState(R.clippingPlanes,v.state.camera)):v=null,m.pop(),m.length>0?w=m[m.length-1]:w=null,F!==null&&F.renderEnd()};function Cu(A,B,J,Y){if(A.visible===!1)return;if(A.layers.test(B.layers)){if(A.isGroup)J=A.renderOrder;else if(A.isLOD)A.autoUpdate===!0&&A.update(B);else if(A.isLight)v.pushLight(A),A.castShadow&&v.pushShadow(A);else if(A.isSprite){let Ce=B.isArrayCamera?xn:ut;if(!A.frustumCulled||A.intersectsFrustum(Ce)){Y&&yn.setFromMatrixPosition(A.matrixWorld).applyMatrix4(Bt);let ge=se.update(A),Se=A.material;Se.visible&&w.push(A,ge,Se,J,yn.z,null,B)}}else if(A.isMesh||A.isLine||A.isPoints){let Ce=B.isArrayCamera?xn:ut;if(!A.frustumCulled||A.intersectsFrustum(Ce)){let ge=se.update(A),Se=A.material;if(Y&&(A.boundingSphere!==void 0?(A.boundingSphere===null&&A.computeBoundingSphere(),yn.copy(A.boundingSphere.center)):(ge.boundingSphere===null&&ge.computeBoundingSphere(),yn.copy(ge.boundingSphere.center)),yn.applyMatrix4(A.matrixWorld).applyMatrix4(Bt)),Array.isArray(Se)){let Oe=ge.groups;for(let Xe=0,dt=Oe.length;Xe<dt;Xe++){let Pe=Oe[Xe],ct=Se[Pe.materialIndex];ct&&ct.visible&&w.push(A,ge,ct,J,yn.z,Pe,B)}}else Se.visible&&w.push(A,ge,Se,J,yn.z,null,B)}}}let me=A.children;for(let Ce=0,ge=me.length;Ce<ge;Ce++)Cu(me[Ce],B,J,Y)}function Mm(A,B,J,Y){let{opaque:Z,transmissive:me,transparent:Ce}=A;v.setupLightsView(J),Zt===!0&&ee.setGlobalState(R.clippingPlanes,J),Y&&de.viewport(oe.copy(Y)),Z.length>0&&pc(Z,B,J),me.length>0&&pc(me,B,J),Ce.length>0&&pc(Ce,B,J),de.buffers.depth.setTest(!0),de.buffers.depth.setMask(!0),de.buffers.color.setMask(!0),de.setPolygonOffset(!1)}function wm(A,B,J,Y){if((J.isScene===!0?J.overrideMaterial:null)!==null)return;if(v.state.transmissionRenderTarget[Y.id]===void 0){let Pe=kt.has("EXT_color_buffer_half_float")||kt.has("EXT_color_buffer_float");v.state.transmissionRenderTarget[Y.id]=new ti(1,1,{generateMipmaps:!0,type:Pe?Oi:Xn,minFilter:kr,samples:Math.max(4,Ht.samples),stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:pt.workingColorSpace})}let me=v.state.transmissionRenderTarget[Y.id],Ce=Y.viewport||oe;me.setSize(Ce.z*R.transmissionResolutionScale,Ce.w*R.transmissionResolutionScale);let ge=R.getRenderTarget(),Se=R.getActiveCubeFace(),Oe=R.getActiveMipmapLevel();R.setRenderTarget(me),R.getClearColor(G),ie=R.getClearAlpha(),ie<1&&R.setClearColor(16777215,.5),R.clear(),pi&&Re.render(J);let Xe=R.toneMapping;R.toneMapping=rs;let dt=Y.viewport;if(Y.viewport!==void 0&&(Y.viewport=void 0),v.setupLightsView(Y),Zt===!0&&ee.setGlobalState(R.clippingPlanes,Y),pc(A,J,Y),Ke.updateMultisampleRenderTarget(me),Ke.updateRenderTargetMipmap(me),kt.has("WEBGL_multisampled_render_to_texture")===!1){let Pe=!1;for(let ct=0,Jt=B.length;ct<Jt;ct++){let Nt=B[ct],{object:It,geometry:wn,material:Ie,group:Un}=Nt;if(Ie.side===$n&&It.layers.test(Y.layers)){let yt=Ie.side;Ie.side=mn,Ie.needsUpdate=!0,Sm(It,J,Y,wn,Ie,Un),Ie.side=yt,Ie.needsUpdate=!0,Pe=!0}}Pe===!0&&(Ke.updateMultisampleRenderTarget(me),Ke.updateRenderTargetMipmap(me))}R.setRenderTarget(ge,Se,Oe),R.setClearColor(G,ie),dt!==void 0&&(Y.viewport=dt),R.toneMapping=Xe}function pc(A,B,J){let Y=B.isScene===!0?B.overrideMaterial:null;for(let Z=0,me=A.length;Z<me;Z++){let Ce=A[Z],{object:ge,geometry:Se,group:Oe}=Ce,Xe=Ce.material;Xe.allowOverride===!0&&Y!==null&&(Xe=Y),ge.layers.test(J.layers)&&Sm(ge,B,J,Se,Xe,Oe)}}function Sm(A,B,J,Y,Z,me){F!==null&&Z.isNodeMaterial&&F.setObject(A,Z),A.onBeforeRender(R,B,J,Y,Z,me),A.modelViewMatrix.multiplyMatrices(J.matrixWorldInverse,A.matrixWorld),A.normalMatrix.getNormalMatrix(A.modelViewMatrix),Z.onBeforeRender(R,B,J,Y,A,me),Z.transparent===!0&&Z.side===$n&&Z.forceSinglePass===!1?(Z.side=mn,Z.needsUpdate=!0,R.renderBufferDirect(J,B,Y,Z,A,me),Z.side=nr,Z.needsUpdate=!0,R.renderBufferDirect(J,B,Y,Z,A,me),Z.side=$n):R.renderBufferDirect(J,B,Y,Z,A,me),A.onAfterRender(R,B,J,Y,Z,me)}function Tm(A){let B=0;for(let J of A)J.texture!==null&&B++;return B}function Lo(A,B,J){B.isScene!==!0&&(B=Zn);let Y=Ve.get(A),Z=v.state.lights,me=v.state.shadowsArray,Ce=Z.state.version,ge=te.getParameters(A,Z.state,me,B,J,v.state.lightProbeGridArray),Se=te.getProgramCacheKey(ge),Oe=Y.programs;Y.environment=A.isMeshStandardMaterial||A.isMeshLambertMaterial||A.isMeshPhongMaterial?B.environment:null,Y.fog=B.fog;let Xe=A.isMeshStandardMaterial||A.isMeshLambertMaterial&&!A.envMap||A.isMeshPhongMaterial&&!A.envMap;Y.envMap=P.get(A.envMap||Y.environment,Xe),Y.envMapRotation=Y.environment!==null&&A.envMap===null?B.environmentRotation:A.envMapRotation,Oe===void 0&&(A.addEventListener("dispose",rt),Oe=new Map,Y.programs=Oe,Y.programVariants=new Map);let dt=Oe.get(Se);if(dt!==void 0){if(Y.currentProgram===dt&&Y.lightsStateVersion===Ce)return Am(A,ge),dt}else ge.uniforms=te.getUniforms(A),F!==null&&A.isNodeMaterial&&F.build(A,J,ge),A.onBeforeCompile(ge,R),dt=te.acquireProgram(ge,Se),Oe.set(Se,dt),Y.uniforms=ge.uniforms;let Pe=Y.uniforms;return(!A.isShaderMaterial&&!A.isRawShaderMaterial||A.clipping===!0)&&(Pe.clippingPlanes=ee.uniform),Am(A,ge),Y.needsLights=Px(A),Y.lightsStateVersion=Ce,Y.needsLights&&(Pe.ambientLightColor.value=Z.state.ambient,Pe.sunLights.value=Z.state.sun,Pe.sunLightShadows.value=Z.state.sunShadow,Pe.directionalLights.value=Z.state.directional,Pe.directionalLightShadows.value=Z.state.directionalShadow,Pe.spotLights.value=Z.state.spot,Pe.spotLightShadows.value=Z.state.spotShadow,Pe.rectAreaLights.value=Z.state.rectArea,Pe.ltc_1.value=Z.state.rectAreaLTC1,Pe.ltc_2.value=Z.state.rectAreaLTC2,Pe.pointLights.value=Z.state.point,Pe.pointLightShadows.value=Z.state.pointShadow,Pe.hemisphereLights.value=Z.state.hemi,Pe.sunShadowMatrix.value=Z.state.sunShadowMatrix,Pe.sunShadowCascade.value=Z.state.sunShadowCascade,Pe.directionalShadowMatrix.value=Z.state.directionalShadowMatrix,Pe.spotLightMatrix.value=Z.state.spotLightMatrix,Pe.spotLightMap.value=Z.state.spotLightMap,Pe.pointShadowMatrix.value=Z.state.pointShadowMatrix),Y.numLightProbeGrids=Tm(v.state.lightProbeGridArray),Y.currentProgram=dt,Y.uniformsList=null,dt}function Rx(A,B,J,Y,Z){let me=Ve.get(A),Ce=me.currentProgram.id+","+Y+","+Z,ge=me.programVariants.get(Ce);return ge===void 0?(ge=Lo(A,B,J),me.programVariants.set(Ce,ge)):(me.currentProgram=ge,me.uniformsList=null,me.outputColorSpace=Y,me.toneMapping=Z),ge}function Em(A){if(A.uniformsList===null){let B=A.currentProgram.getUniforms();A.uniformsList=to.seqWithValue(B.seq,A.uniforms)}return A.uniformsList}function Am(A,B){let J=Ve.get(A);J.outputColorSpace=B.outputColorSpace,J.batching=B.batching,J.batchingColor=B.batchingColor,J.instancing=B.instancing,J.instancingColor=B.instancingColor,J.instancingMorph=B.instancingMorph,J.skinning=B.skinning,J.morphTargets=B.morphTargets,J.morphNormals=B.morphNormals,J.morphColors=B.morphColors,J.morphTargetsCount=B.morphTargetsCount,J.numClippingPlanes=B.numClippingPlanes,J.numIntersection=B.numClipIntersection,J.vertexAlphas=B.vertexAlphas,J.vertexTangents=B.vertexTangents,J.toneMapping=B.toneMapping}function Cx(A,B,J,Y,Z){B.isScene!==!0&&(B=Zn),Ke.resetTextureUnits();let me=B.fog,Ce=Y.isMeshStandardMaterial||Y.isMeshLambertMaterial||Y.isMeshPhongMaterial?B.environment:null,ge=H===null?R.outputColorSpace:H.isXRRenderTarget===!0?H.texture.colorSpace:pt.workingColorSpace,Se=Y.isMeshStandardMaterial||Y.isMeshLambertMaterial&&!Y.envMap||Y.isMeshPhongMaterial&&!Y.envMap,Oe=P.get(Y.envMap||Ce,Se),Xe=Y.vertexColors===!0&&!!J.attributes.color&&J.attributes.color.itemSize===4,dt=!!J.attributes.tangent&&(!!Y.normalMap||Y.anisotropy>0),Pe=!!J.morphAttributes.position,ct=!!J.morphAttributes.normal,Jt=!!J.morphAttributes.color,Nt=rs;Y.toneMapped&&(H===null||H.isXRRenderTarget===!0)&&(Nt=R.toneMapping);let It=J.morphAttributes.position||J.morphAttributes.normal||J.morphAttributes.color,wn=It!==void 0?It.length:0,Ie=Ve.get(Y),Un=v.state.lights;if(Zt===!0&&(di===!0||A!==K)){let Dt=A===K&&Y.id===X;ee.setState(Y,A,Dt)}let yt=!1,Sr=!1;Y.version===Ie.__version?Ie.needsLights&&Ie.lightsStateVersion!==Un.state.version||Z.isBatchedMesh&&Ie.batching===!1||!Z.isBatchedMesh&&Ie.batching===!0||Z.isBatchedMesh&&Ie.batchingColor===!0&&Z._colorsTexture===null||Z.isBatchedMesh&&Ie.batchingColor===!1&&Z._colorsTexture!==null||Z.isInstancedMesh&&Ie.instancing===!1||!Z.isInstancedMesh&&Ie.instancing===!0||Z.isSkinnedMesh&&Ie.skinning===!1||!Z.isSkinnedMesh&&Ie.skinning===!0||Z.isInstancedMesh&&Ie.instancingColor===!0&&Z.instanceColor===null||Z.isInstancedMesh&&Ie.instancingColor===!1&&Z.instanceColor!==null||Z.isInstancedMesh&&Ie.instancingMorph===!0&&Z.morphTexture===null||Z.isInstancedMesh&&Ie.instancingMorph===!1&&Z.morphTexture!==null||Ie.envMap!==Oe||Y.fog===!0&&Ie.fog!==me||Ie.numClippingPlanes!==void 0&&(Ie.numClippingPlanes!==ee.numPlanes||Ie.numIntersection!==ee.numIntersection)||Ie.vertexAlphas!==Xe||Ie.vertexTangents!==dt||Ie.morphTargets!==Pe||Ie.morphNormals!==ct||Ie.morphColors!==Jt||Ie.morphTargetsCount!==wn||Ie.numLightProbeGrids!==Tm(v.state.lightProbeGridArray)?yt=!0:(Ie.outputColorSpace!==ge||Ie.toneMapping!==Nt)&&(Sr=!0):(yt=!0,Ie.__version=Y.version);let Sn=Ie.currentProgram;(yt===!0||Sr===!0)&&(Sn=Sr===!0?Rx(Y,B,Z,ge,Nt):Lo(Y,B,Z),F&&Y.isNodeMaterial&&F.onUpdateProgram(Y,Sn,Ie));let mc=!1,Xs=!1,Tr=!1,xt=Sn.getUniforms(),dn=Ie.uniforms;if(de.useProgram(Sn.program)&&(mc=!0,Xs=!0,Tr=!0),Y.id!==X&&(X=Y.id,Xs=!0),mc||K!==A){de.buffers.depth.getReversed()&&A.reversedDepth!==!0&&(A._reversedDepth=!0,A.updateProjectionMatrix()),xt.setValue(V,"projectionMatrix",A.projectionMatrix),xt.setValue(V,"viewMatrix",A.matrixWorldInverse);let rn=xt.map.cameraPosition;rn!==void 0&&rn.setValue(V,Ai.setFromMatrixPosition(A.matrixWorld)),Ht.logarithmicDepthBuffer&&xt.setValue(V,"logDepthBufFC",2/(Math.log(A.far+1)/Math.LN2)),(Y.isMeshPhongMaterial||Y.isMeshToonMaterial||Y.isMeshLambertMaterial||Y.isMeshBasicMaterial||Y.isMeshStandardMaterial||Y.isShaderMaterial)&&xt.setValue(V,"isOrthographic",A.isOrthographicCamera===!0),K!==A&&(K=A,Xs=!0,Tr=!0)}if(Ie.needsLights&&(Un.state.sunShadowMap.length>0&&xt.setValue(V,"sunShadowMap",Un.state.sunShadowMap,Ke),Un.state.directionalShadowMap.length>0&&xt.setValue(V,"directionalShadowMap",Un.state.directionalShadowMap,Ke),Un.state.spotShadowMap.length>0&&xt.setValue(V,"spotShadowMap",Un.state.spotShadowMap,Ke),Un.state.pointShadowMap.length>0&&xt.setValue(V,"pointShadowMap",Un.state.pointShadowMap,Ke)),Z.isSkinnedMesh){xt.setOptional(V,Z,"bindMatrix"),xt.setOptional(V,Z,"bindMatrixInverse");let Dt=Z.skeleton;Dt&&(Dt.boneTexture===null&&Dt.computeBoneTexture(),xt.setValue(V,"boneTexture",Dt.boneTexture,Ke))}Z.isBatchedMesh&&(xt.setOptional(V,Z,"batchingTexture"),xt.setValue(V,"batchingTexture",Z._matricesTexture,Ke),xt.setOptional(V,Z,"batchingIdTexture"),xt.setValue(V,"batchingIdTexture",Z._indirectTexture,Ke),xt.setOptional(V,Z,"batchingColorTexture"),Z._colorsTexture!==null&&xt.setValue(V,"batchingColorTexture",Z._colorsTexture,Ke));let Ci=J.morphAttributes;if((Ci.position!==void 0||Ci.normal!==void 0||Ci.color!==void 0)&&U.update(Z,J,Sn),(Xs||Ie.receiveShadow!==Z.receiveShadow)&&(Ie.receiveShadow=Z.receiveShadow,xt.setValue(V,"receiveShadow",Z.receiveShadow)),(Y.isMeshStandardMaterial||Y.isMeshLambertMaterial||Y.isMeshPhongMaterial)&&Y.envMap===null&&B.environment!==null&&(dn.envMapIntensity.value=B.environmentIntensity),dn.dfgLUT!==void 0&&(dn.dfgLUT.value=q2()),Xs){if(xt.setValue(V,"toneMappingExposure",R.toneMappingExposure),Ie.needsLights&&Ix(dn,Tr),me&&Y.fog===!0&&fe.refreshFogUniforms(dn,me),fe.refreshMaterialUniforms(dn,Y,ve,Ae,v.state.transmissionRenderTarget[A.id]),Ie.needsLights&&Ie.numLightProbeGrids>0){let Dt=_,rn=0;for(let Ji of v.state.lightProbeGridArray)Ji.texture!==null&&(Dt.textures[rn]=Ji.texture,Dt.min[rn]=Ji.boundingBox.min,Dt.max[rn]=Ji.boundingBox.max,Dt.resolution[rn]=Ji.resolution,Dt.intensity[rn]=Ji.intensity,rn++);for(let Ji in Dt)Dt[Ji].length=rn;dn.probesSH.value=Dt.textures,dn.probesMin.value=Dt.min,dn.probesMax.value=Dt.max,dn.probesResolution.value=Dt.resolution,dn.probesIntensity.value=Dt.intensity}to.upload(V,Em(Ie),dn,Ke)}if(Y.isShaderMaterial&&Y.uniformsNeedUpdate===!0&&(to.upload(V,Em(Ie),dn,Ke),Y.uniformsNeedUpdate=!1),Y.isSpriteMaterial&&xt.setValue(V,"center",Z.center),xt.setValue(V,"modelViewMatrix",Z.modelViewMatrix),xt.setValue(V,"normalMatrix",Z.normalMatrix),xt.setValue(V,"modelMatrix",Z.matrixWorld),Y.uniformsGroups!==void 0){let Dt=Y.uniformsGroups;for(let rn=0,Ji=Dt.length;rn<Ji;rn++){let Cm=Dt[rn];be.update(Cm,Sn),be.bind(Cm,Sn)}}return Sn}function Ix(A,B){A.ambientLightColor.needsUpdate=B,A.sunLights.needsUpdate=B,A.sunLightShadows.needsUpdate=B,A.directionalLights.needsUpdate=B,A.directionalLightShadows.needsUpdate=B,A.pointLights.needsUpdate=B,A.pointLightShadows.needsUpdate=B,A.spotLights.needsUpdate=B,A.spotLightShadows.needsUpdate=B,A.rectAreaLights.needsUpdate=B,A.hemisphereLights.needsUpdate=B}function Px(A){return A.isMeshLambertMaterial||A.isMeshToonMaterial||A.isMeshPhongMaterial||A.isMeshStandardMaterial||A.isShadowMaterial||A.isShaderMaterial&&A.lights===!0}this.getActiveCubeFace=function(){return $},this.getActiveMipmapLevel=function(){return D},this.getRenderTarget=function(){return H},this.setRenderTargetTextures=function(A,B,J){let Y=Ve.get(A);Y.__autoAllocateDepthBuffer=A.resolveDepthBuffer===!1,Y.__autoAllocateDepthBuffer===!1&&(Y.__useRenderToTexture=!1),Ve.get(A.texture).__webglTexture=B,Ve.get(A.depthTexture).__webglTexture=Y.__autoAllocateDepthBuffer?void 0:J,Y.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(A,B){let J=Ve.get(A);J.__webglFramebuffer=B,J.__useDefaultFramebuffer=B===void 0},this.setRenderTarget=function(A,B=0,J=0){H=A,$=B,D=J;let Y=null,Z=!1,me=!1;if(A){let ge=Ve.get(A);if(ge.__useDefaultFramebuffer!==void 0){de.bindFramebuffer(V.FRAMEBUFFER,ge.__webglFramebuffer),oe.copy(A.viewport),Te.copy(A.scissor),Ye=A.scissorTest,de.viewport(oe),de.scissor(Te),de.setScissorTest(Ye),X=-1;return}else if(ge.__webglFramebuffer===void 0)Ke.setupRenderTarget(A);else if(ge.__hasExternalTextures)Ke.rebindTextures(A,Ve.get(A.texture).__webglTexture,Ve.get(A.depthTexture).__webglTexture);else if(A.depthBuffer){let Xe=A.depthTexture;if(ge.__boundDepthTexture!==Xe){if(Xe!==null&&Ve.has(Xe)&&(A.width!==Xe.image.width||A.height!==Xe.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");Ke.setupDepthRenderbuffer(A)}}let Se=A.texture;(Se.isData3DTexture||Se.isDataArrayTexture||Se.isCompressedArrayTexture)&&(me=!0);let Oe=Ve.get(A).__webglFramebuffer;A.isWebGLCubeRenderTarget?(Array.isArray(Oe[B])?Y=Oe[B][J]:Y=Oe[B],Z=!0):A.samples>0&&Ke.useMultisampledRTT(A)===!1?Y=Ve.get(A).__webglMultisampledFramebuffer:Array.isArray(Oe)?Y=Oe[J]:Y=Oe,oe.copy(A.viewport),Te.copy(A.scissor),Ye=A.scissorTest}else oe.copy(Ge).multiplyScalar(ve).round(),Te.copy(Tt).multiplyScalar(ve).round(),Ye=zt;if(J!==0&&(Y=L),de.bindFramebuffer(V.FRAMEBUFFER,Y)&&de.drawBuffers(A,Y),de.viewport(oe),de.scissor(Te),de.setScissorTest(Ye),Z){let ge=Ve.get(A.texture);V.framebufferTexture2D(V.FRAMEBUFFER,V.COLOR_ATTACHMENT0,V.TEXTURE_CUBE_MAP_POSITIVE_X+B,ge.__webglTexture,J)}else if(me){let ge=B;for(let Se=0;Se<A.textures.length;Se++){let Oe=Ve.get(A.textures[Se]);V.framebufferTextureLayer(V.FRAMEBUFFER,V.COLOR_ATTACHMENT0+Se,Oe.__webglTexture,J,ge)}}else if(A!==null&&J!==0){let ge=Ve.get(A.texture);V.framebufferTexture2D(V.FRAMEBUFFER,V.COLOR_ATTACHMENT0,V.TEXTURE_2D,ge.__webglTexture,J)}X=-1};function Rm(A){let B=Ve.get(A);return(B.__readFormat!==A.format||B.__readType!==A.type)&&(B.__readFormat=A.format,B.__readType=A.type,B.__formatReadable=Ht.textureFormatReadable(A.format),B.__typeReadable=Ht.textureTypeReadable(A.type)),B}this.readRenderTargetPixels=function(A,B,J,Y,Z,me,Ce,ge=0){if(!(A&&A.isWebGLRenderTarget)){He("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let Se=Ve.get(A).__webglFramebuffer;if(A.isWebGLCubeRenderTarget&&Ce!==void 0&&(Se=Se[Ce]),Array.isArray(Se)&&(Se=Se[0]),Se){let Oe=de.getBoundFramebuffer(V.READ_FRAMEBUFFER);de.bindFramebuffer(V.READ_FRAMEBUFFER,Se);try{let Xe=A.textures[ge],dt=Xe.format,Pe=Xe.type;A.textures.length>1&&V.readBuffer(V.COLOR_ATTACHMENT0+ge);let ct=Rm(Xe);if(ct.__formatReadable===!1){He("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(ct.__typeReadable===!1){He("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}B>=0&&B<=A.width-Y&&J>=0&&J<=A.height-Z&&V.readPixels(B,J,Y,Z,he.convert(dt),he.convert(Pe),me)}finally{de.bindFramebuffer(V.READ_FRAMEBUFFER,Oe)}}},this.readRenderTargetPixelsAsync=async function(A,B,J,Y,Z,me,Ce,ge=0){if(!(A&&A.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Se=Ve.get(A).__webglFramebuffer;if(A.isWebGLCubeRenderTarget&&Ce!==void 0&&(Se=Se[Ce]),Array.isArray(Se)&&(Se=Se[0]),Se)if(B>=0&&B<=A.width-Y&&J>=0&&J<=A.height-Z){let Oe=de.getBoundFramebuffer(V.READ_FRAMEBUFFER);de.bindFramebuffer(V.READ_FRAMEBUFFER,Se);let Xe=A.textures[ge],dt=Xe.format,Pe=Xe.type;A.textures.length>1&&V.readBuffer(V.COLOR_ATTACHMENT0+ge);let ct=Rm(Xe);if(ct.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(ct.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let Jt=V.createBuffer();V.bindBuffer(V.PIXEL_PACK_BUFFER,Jt),V.bufferData(V.PIXEL_PACK_BUFFER,me.byteLength,V.STREAM_READ),V.readPixels(B,J,Y,Z,he.convert(dt),he.convert(Pe),0),V.bindBuffer(V.PIXEL_PACK_BUFFER,null),de.bindFramebuffer(V.READ_FRAMEBUFFER,Oe);let Nt=V.fenceSync(V.SYNC_GPU_COMMANDS_COMPLETE,0);return V.flush(),await cg(V,Nt,4),V.bindBuffer(V.PIXEL_PACK_BUFFER,Jt),V.getBufferSubData(V.PIXEL_PACK_BUFFER,0,me),V.bindBuffer(V.PIXEL_PACK_BUFFER,null),V.deleteBuffer(Jt),V.deleteSync(Nt),me}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(A,B=null,J=0){let Y=Math.pow(2,-J),Z=Math.floor(A.image.width*Y),me=Math.floor(A.image.height*Y),Ce=B!==null?B.x:0,ge=B!==null?B.y:0;Ke.setTexture2D(A,0),de.activeTexture(V.TEXTURE0),V.copyTexSubImage2D(V.TEXTURE_2D,J,0,0,Ce,ge,Z,me),de.unbindTexture()},this.copyTextureToTexture=function(A,B,J=null,Y=null,Z=0,me=0){let Ce,ge,Se,Oe,Xe,dt,Pe,ct,Jt,Nt=A.isCompressedTexture?A.mipmaps[me]:A.image;if(J!==null)Ce=J.max.x-J.min.x,ge=J.max.y-J.min.y,Se=J.isBox3?J.max.z-J.min.z:1,Oe=J.min.x,Xe=J.min.y,dt=J.isBox3?J.min.z:0;else{let xt=Math.pow(2,-Z);Ce=Math.floor(A.width*xt),ge=Math.floor(A.height*xt),A.isDataArrayTexture?Se=Nt.depth:A.isData3DTexture?Se=Math.floor(Nt.depth*xt):Se=1,Oe=0,Xe=0,dt=0}Y!==null?(Pe=Y.x,ct=Y.y,Jt=Y.z):(Pe=0,ct=0,Jt=0);let It=he.convert(B.format),wn=he.convert(B.type),Ie;B.isData3DTexture?(Ke.setTexture3D(B,0),Ie=V.TEXTURE_3D):B.isDataArrayTexture||B.isCompressedArrayTexture?(Ke.setTexture2DArray(B,0),Ie=V.TEXTURE_2D_ARRAY):(Ke.setTexture2D(B,0),Ie=V.TEXTURE_2D),de.activeTexture(V.TEXTURE0),de.pixelStorei(V.UNPACK_FLIP_Y_WEBGL,B.flipY),de.pixelStorei(V.UNPACK_PREMULTIPLY_ALPHA_WEBGL,B.premultiplyAlpha),de.pixelStorei(V.UNPACK_ALIGNMENT,B.unpackAlignment);let Un=de.getParameter(V.UNPACK_ROW_LENGTH),yt=de.getParameter(V.UNPACK_IMAGE_HEIGHT),Sr=de.getParameter(V.UNPACK_SKIP_PIXELS),Sn=de.getParameter(V.UNPACK_SKIP_ROWS),mc=de.getParameter(V.UNPACK_SKIP_IMAGES);de.pixelStorei(V.UNPACK_ROW_LENGTH,Nt.width),de.pixelStorei(V.UNPACK_IMAGE_HEIGHT,Nt.height),de.pixelStorei(V.UNPACK_SKIP_PIXELS,Oe),de.pixelStorei(V.UNPACK_SKIP_ROWS,Xe),de.pixelStorei(V.UNPACK_SKIP_IMAGES,dt);let Xs=A.isDataArrayTexture||A.isData3DTexture,Tr=B.isDataArrayTexture||B.isData3DTexture;if(A.isDepthTexture){let xt=Ve.get(A),dn=Ve.get(B),Ci=Ve.get(xt.__renderTarget),Dt=Ve.get(dn.__renderTarget);de.bindFramebuffer(V.READ_FRAMEBUFFER,Ci.__webglFramebuffer),de.bindFramebuffer(V.DRAW_FRAMEBUFFER,Dt.__webglFramebuffer);for(let rn=0;rn<Se;rn++)Xs&&(V.framebufferTextureLayer(V.READ_FRAMEBUFFER,V.COLOR_ATTACHMENT0,Ve.get(A).__webglTexture,Z,dt+rn),V.framebufferTextureLayer(V.DRAW_FRAMEBUFFER,V.COLOR_ATTACHMENT0,Ve.get(B).__webglTexture,me,Jt+rn)),V.blitFramebuffer(Oe,Xe,Oe+Ce,Xe+ge,Pe,ct,Pe+Ce,ct+ge,V.DEPTH_BUFFER_BIT,V.NEAREST);de.bindFramebuffer(V.READ_FRAMEBUFFER,null),de.bindFramebuffer(V.DRAW_FRAMEBUFFER,null)}else if(Z!==0||A.isRenderTargetTexture||Ve.has(A)){let xt=Ve.get(A),dn=Ve.get(B);de.bindFramebuffer(V.READ_FRAMEBUFFER,k),de.bindFramebuffer(V.DRAW_FRAMEBUFFER,W);for(let Ci=0;Ci<Se;Ci++)Xs?V.framebufferTextureLayer(V.READ_FRAMEBUFFER,V.COLOR_ATTACHMENT0,xt.__webglTexture,Z,dt+Ci):V.framebufferTexture2D(V.READ_FRAMEBUFFER,V.COLOR_ATTACHMENT0,V.TEXTURE_2D,xt.__webglTexture,Z),Tr?V.framebufferTextureLayer(V.DRAW_FRAMEBUFFER,V.COLOR_ATTACHMENT0,dn.__webglTexture,me,Jt+Ci):V.framebufferTexture2D(V.DRAW_FRAMEBUFFER,V.COLOR_ATTACHMENT0,V.TEXTURE_2D,dn.__webglTexture,me),Z!==0?V.blitFramebuffer(Oe,Xe,Oe+Ce,Xe+ge,Pe,ct,Pe+Ce,ct+ge,V.COLOR_BUFFER_BIT,V.NEAREST):Tr?V.copyTexSubImage3D(Ie,me,Pe,ct,Jt+Ci,Oe,Xe,Ce,ge):V.copyTexSubImage2D(Ie,me,Pe,ct,Oe,Xe,Ce,ge);de.bindFramebuffer(V.READ_FRAMEBUFFER,null),de.bindFramebuffer(V.DRAW_FRAMEBUFFER,null)}else Tr?A.isDataTexture||A.isData3DTexture?V.texSubImage3D(Ie,me,Pe,ct,Jt,Ce,ge,Se,It,wn,Nt.data):B.isCompressedArrayTexture?V.compressedTexSubImage3D(Ie,me,Pe,ct,Jt,Nt.width,Nt.height,Se,It,Nt.data):V.texSubImage3D(Ie,me,Pe,ct,Jt,Ce,ge,Se,It,wn,Nt):A.isDataTexture?V.texSubImage2D(V.TEXTURE_2D,me,Pe,ct,Ce,ge,It,wn,Nt.data):A.isCompressedTexture?V.compressedTexSubImage2D(V.TEXTURE_2D,me,Pe,ct,Nt.width,Nt.height,It,Nt.data):V.texSubImage2D(V.TEXTURE_2D,me,Pe,ct,Ce,ge,It,wn,Nt);de.pixelStorei(V.UNPACK_ROW_LENGTH,Un),de.pixelStorei(V.UNPACK_IMAGE_HEIGHT,yt),de.pixelStorei(V.UNPACK_SKIP_PIXELS,Sr),de.pixelStorei(V.UNPACK_SKIP_ROWS,Sn),de.pixelStorei(V.UNPACK_SKIP_IMAGES,mc),me===0&&B.generateMipmaps===!0&&B.mipmapsAutoUpdate===!0&&V.generateMipmap(Ie),de.unbindTexture()},this.initRenderTarget=function(A){Ve.get(A).__webglFramebuffer===void 0&&Ke.setupRenderTarget(A)},this.initTexture=function(A){A.isCubeTexture?Ke.setTextureCube(A,0):A.isData3DTexture?Ke.setTexture3D(A,0):A.isDataArrayTexture||A.isCompressedArrayTexture?Ke.setTexture2DArray(A,0):Ke.setTexture2D(A,0),de.unbindTexture()},this.resetState=function(){$=0,D=0,H=null,de.reset(),_e.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return yi}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorSpace=pt._getDrawingBufferColorSpace(e),t.unpackColorSpace=pt._getUnpackColorSpace()}};var T={y:0,pitch:1,roll:2,fwd:3,tx:4,ty:5,tz:6,hx:7,hy:8,hz:9,aLx:10,aLz:11,aRx:12,aRz:13,eL:14,eR:15,tL:16,tR:17,kL:18,kR:19,sq:20},op=21,C=new Float32Array(op),{sin:ke,cos:Uf,max:rr,min:rp,abs:Vr,PI:ap}=Math,zl=n=>rr(0,rp(1,n)),Ol=n=>(n=zl(n),n*n*(3-2*n)),Mi=()=>({p:new Float32Array(op),ph:Math.random()*6,hurt:0,born:9,first:1,lean:0});var Bl=1,lp=2,cp=3;function jg(n,e){let{t,dt:i}=e,s=e.state||"",r=e.speed||0,a=Ol((r-.9)/1.3),o=r>.08;C.fill(0),C[T.sq]=1,n.ph+=r*i*(5.6-a*1.2)/(e.size||1);let l=ke(n.ph),c=Uf(n.ph),h=n.id||=Math.random()*9,f=y=>{let g=ke(h*91.7+y*37.3)*43758.5;return g-Math.floor(g)};if(o){let y=(.52+a*.42)*(.82+f(1)*.36);C[T.tL]=-l*y,C[T.tR]=l*y,C[T.kL]=.12+rr(0,c)*(.75+a*.75),C[T.kR]=.12+rr(0,-c)*(.75+a*.75),C[T.y]=Vr(c)*(.025+a*.05)-.02,C[T.tx]=.05+a*.24,C[T.ty]=l*(.12+a*.16),C[T.tz]=c*.04,C[T.hx]=-C[T.tx]*.7,C[T.hy]=-C[T.ty]*.8,C[T.aLx]=l*y*.95,C[T.aRx]=-l*y*.95,C[T.aLz]=-.12,C[T.aRz]=.12,C[T.eL]=-.3-a*1.05,C[T.eR]=-.3-a*1.05;let g=.7+f(2)*.6;C[T.aLx]*=g,C[T.aRx]*=1.35-g*.35,C[T.tx]+=(f(3)-.5)*.1,C[T.roll]=c*(.015+f(4)*.035)*(1-a),C[T.hy]+=ke(t*(.5+f(5)*.5)+h*3)*.5*(1-a),C[T.hz]=l*.05*f(6)}else{let y=ke(t*2.1+h),g=ke(t*.7+h*2);C[T.tx]=y*.02,C[T.tz]=g*.07,C[T.roll]=-g*.03,C[T.ty]=ke(t*.38+h)*.14,C[T.hx]=-y*.02,C[T.hy]=ke(t*.45+h*3)*.45,C[T.hz]=g*.05,C[T.aLz]=-.16-y*.03,C[T.aRz]=.16+y*.03,C[T.eL]=-.28,C[T.eR]=-.34,C[T.tL]=-.03,C[T.tR]=.03,C[T.kL]=.06,C[T.kR]=.06,C[T.y]=y*.006-.008}let u=o?13:9;if(e.hit>=0&&!s){let y=e.hit,g=y<.14?1:1-Ol((y-.14)/.22),x=Ol((y-.88)/.12),b=Ol((y-.5)/.34)*(1-x),S=rr(g,x),_=y>.45?1:0,w=((e.shots||0)+_)%2===0;if(u=30,C[T.tL]=-.42,C[T.tR]=.34,C[T.kL]=.5,C[T.kR]=.3,C[T.y]=-.045-b*.02,C[T.hy]=0,C[T.tx]=.14+S*.1-b*.1,e.kind===lp)C[T.aLx]=C[T.aRx]=-1.1-b*1.7+S*.35,C[T.eL]=C[T.eR]=-.5-b*.5+S*.4,C[T.tx]=.05+S*.5-b*.28,C[T.fwd]=S*.14,C[T.kL]=C[T.kR]=.2+S*.35,C[T.y]=b*.05-S*.08;else if(e.kind===cp)C[T.ty]=.95*b-S*.95,C[T.hy]=-C[T.ty]*.85,C[T.aRx]=-.75-b*.5-S*.75,C[T.aLx]=-.8-S*.6,C[T.aRz]=.15+b*.75-S*.6,C[T.aLz]=.35+b*.35,C[T.eR]=-.55-b*.7+S*.45,C[T.eL]=-1,C[T.tx]=.22+S*.06,C[T.tL]=-.45-S*.2,C[T.kL]=.55;else if(e.kind===Bl)C[T.aRx]=-.5-b*2.5-S*1.05,C[T.eR]=-.8-b*.9+S*.75,C[T.aRz]=.15,C[T.aLx]=-.3-b*1.1+S*.8,C[T.eL]=-.5,C[T.ty]=-b*.6+S*.5,C[T.hy]=-C[T.ty]*.9,C[T.fwd]=S*.06,C[T.tx]=-b*.16+S*.24;else{let v=w?"R":"L",m=w?"L":"R",M=w?1:-1;C[T["a"+m+"x"]]=-.75,C[T["e"+m]]=-1.85,C[T["a"+v+"x"]]=-.75+b*1.15-S*.85,C[T["e"+v]]=-1.85+S*1.8,C[T["a"+v+"z"]]=M*(.1+b*.3),C[T["a"+m+"z"]]=-M*.1,C[T.ty]=M*(S*.62-b*.45),C[T.hy]=-C[T.ty]*.9,C[T.fwd]=S*.17-b*.05}}if(s==="chat")C[T.aRx]=-.72+ke(t*3.1+h)*.32,C[T.aRz]=.28+ke(t*1.9+h)*.16,C[T.eR]=-1.15+ke(t*4.3+h)*.45,C[T.aLx]=-.35+ke(t*2.3+h*2)*.22,C[T.eL]=-.9,C[T.hx]=ke(t*3.7+h)*.09,C[T.hy]=ke(t*1.1+h)*.16,C[T.ty]=ke(t*1.5+h)*.12,u=9;else if(s==="listen")C[T.aLx]=-.72,C[T.aRx]=-.66,C[T.aLz]=.3,C[T.aRz]=-.3,C[T.eL]=-1.75,C[T.eR]=-1.65,C[T.hx]=rr(0,ke(t*1.6+h))*Vr(ke(t*6))*.2,C[T.hz]=ke(t*.8+h)*.12,C[T.hy]=0,u=7;else if(s==="laugh"){let y=Vr(ke(t*8.5+h));C[T.tx]=.1-y*.12,C[T.hx]=-.32+y*.14,C[T.y]=y*.025,C[T.aLx]=-.75,C[T.eL]=-1.8,C[T.aLz]=.2,C[T.aRx]=-.3,C[T.eR]=-.7,u=14}else if(s==="phone")C[T.aRx]=-.85,C[T.aRz]=-.1,C[T.eR]=-1.5+ke(t*9+h)*.05,C[T.hx]=.44,C[T.hy]=-.1,C[T.tx]=.05,u=7;else if(s==="look"){let y=ke(t*.95+h*2);C[T.hy]=y*1.05,C[T.ty]=y*.3,C[T.hx]=-.06,C[T.aLz]=-.62,C[T.eL]=-1.35,C[T.aLx]=.28,u=6}else if(s==="wave")C[T.aRx]=-2.75,C[T.aRz]=.3+ke(t*9)*.3,C[T.eR]=-.3+ke(t*9)*.25,C[T.hx]=-.12,C[T.hz]=ke(t*2)*.1,C[T.y]+=Vr(ke(t*4.5))*.02,u=13;else if(s==="stretch"){let y=.5+.5*ke(t*1.4+h);C[T.aLx]=C[T.aRx]=-2.3-y*.7,C[T.aLz]=.15,C[T.aRz]=-.15,C[T.eL]=C[T.eR]=-.5+y*.35,C[T.tx]=-.05-y*.14,C[T.hx]=-.2*y,C[T.sq]=1+y*.025,u=6}else s==="point"?(C[T.aRx]=-1.5,C[T.eR]=-.05,C[T.aRz]=.1,C[T.tx]=.1,C[T.ty]=-.15,C[T.aLz]=-.4,u=20):s==="sad"&&(C[T.hx]=.5+ke(t*1.2+h)*.05,C[T.hy]=ke(t*1.7+h)*.2,C[T.tx]=.2,C[T.aLx]=C[T.aRx]=-.12,C[T.eL]=C[T.eR]=-.12,C[T.kL]=C[T.kR]=.14,C[T.y]=-.02,u=5);if(s==="panic")C[T.aLx]=-2.75+ke(t*19)*.4,C[T.aRx]=-2.75-ke(t*19)*.4,C[T.aLz]=-.35,C[T.aRz]=.35,C[T.eL]=C[T.eR]=-.35,C[T.hx]=-.25,C[T.hy]=ke(t*13)*.35,C[T.tx]=.12,u=18;else if(s==="cling"){let y=ke(t*11);C[T.y]=-.19,C[T.tL]=-.1,C[T.tR]=.02,C[T.kL]=1.55,C[T.kR]=1.5,C[T.tx]=.34+y*.05,C[T.hx]=-.62,C[T.hy]=ke(t*6)*.2,C[T.aLx]=-1.85+y*.1,C[T.aRx]=-1.85-y*.1,C[T.aLz]=.2,C[T.aRz]=-.2,C[T.eL]=C[T.eR]=-.15,u=12}else if(s==="warn")C[T.aRx]=-1.5,C[T.eR]=-.12+ke(t*13)*.16,C[T.aLz]=-.75,C[T.aLx]=.25,C[T.eL]=-1.5,C[T.tx]=.13,C[T.ty]=.22,C[T.hy]=-.2,C[T.tL]=-.22,C[T.tR]=.2,u=14;else if(s==="push")C[T.aLx]=C[T.aRx]=-1.55,C[T.aLz]=-.25,C[T.aRz]=.25,C[T.eL]=C[T.eR]=-.05,C[T.tx]=.22,C[T.tL]=-.5,C[T.tR]=.4,C[T.kL]=.5,u=26;else if(s==="daze")C[T.roll]=ke(t*5+h)*.09,C[T.pitch]=Uf(t*4.2+h)*.05,C[T.hx]=.28+Uf(t*5)*.22,C[T.hz]=ke(t*5)*.32,C[T.aLz]=-.18,C[T.aRz]=.18,C[T.aLx]=C[T.aRx]=-.1,C[T.eL]=C[T.eR]=-.12,C[T.tx]=.16,C[T.kL]=.32,C[T.kR]=.26,C[T.tL]=-.2,C[T.tR]=-.08,C[T.y]=-.03,u=10;else if(s==="zap"){let y=ke(t*71+h),g=ke(t*57+h*2);C[T.aLx]=-.5+y*.3,C[T.aRx]=-.5-g*.3,C[T.aLz]=-1.15,C[T.aRz]=1.15,C[T.eL]=C[T.eR]=-.7,C[T.tL]=-.25,C[T.tR]=.2,C[T.kL]=C[T.kR]=.35,C[T.tx]=-.12+y*.06,C[T.hx]=-.25,C[T.hz]=g*.18,C[T.y]=.03+Vr(y)*.05,u=34}else if(s==="castup")C[T.aLx]=C[T.aRx]=-2.8,C[T.aLz]=-.35,C[T.aRz]=.35,C[T.eL]=C[T.eR]=-.12,C[T.hx]=-.25,C[T.tx]=-.1,C[T.y]=.05,u=26;else if(s==="cast")C[T.aLx]=C[T.aRx]=-1.55,C[T.aLz]=.15,C[T.aRz]=-.15,C[T.eL]=C[T.eR]=0,C[T.tx]=.2,C[T.tL]=-.4,C[T.tR]=.4,C[T.kR]=.3,u=30;else if(s==="slam")C[T.aLx]=C[T.aRx]=-.95,C[T.aLz]=.2,C[T.aRz]=-.2,C[T.eL]=C[T.eR]=-.15,C[T.tx]=.75,C[T.hx]=-.35,C[T.tL]=-.8,C[T.tR]=.35,C[T.kL]=1.1,C[T.kR]=1,C[T.y]=-.13,u=34;else if(s==="kick")C[T.tR]=-1.15,C[T.kR]=.15,C[T.tL]=.18,C[T.kL]=.25,C[T.tx]=-.14,C[T.aLx]=-.9,C[T.aRx]=.8,C[T.aLz]=-.5,C[T.aRz]=.45,C[T.ty]=-.25,u=30;else if(s==="shoot")C[T.aLx]=-2.7,C[T.aRx]=-2.85,C[T.eL]=-.5,C[T.eR]=-.2,C[T.y]=.2,C[T.tL]=-.15,C[T.tR]=.12,C[T.kL]=.3,C[T.kR]=.3,C[T.hx]=-.3,C[T.tx]=-.05,u=13;else if(s==="chest")C[T.aLx]=C[T.aRx]=-1.45,C[T.eL]=C[T.eR]=-.1,C[T.tx]=.2,u=28;else if(s==="dribble")C[T.aRx]=-.55,C[T.aRz]=.3,C[T.eR]=-.75+ke(t*15)*.4,C[T.aLx]=-.5,C[T.aLz]=-.55,C[T.eL]=-.8,C[T.tx]+=.12,u=18;else if(s==="guard")C[T.aLx]=C[T.aRx]=-.9,C[T.aLz]=-1.1,C[T.aRz]=1.1,C[T.eL]=C[T.eR]=-.35,C[T.tx]=.14,C[T.y]-=.04,u=14;else if(s==="cheer"){let y=Vr(ke(t*6.2+h));C[T.y]=y*.3,C[T.aLx]=C[T.aRx]=-2.8+ke(t*12+h)*.25,C[T.aLz]=-.32,C[T.aRz]=.32,C[T.eL]=C[T.eR]=-.3,C[T.tL]=C[T.tR]=-.3*y,C[T.kL]=C[T.kR]=.6*y+.1,C[T.hx]=-.25,C[T.tx]=-.08,C[T.sq]=.94+y*.1,u=20}else(s==="desk"||s==="handup")&&(C[T.tL]=C[T.tR]=-1.5,C[T.kL]=C[T.kR]=1.5,C[T.y]=-.2,C[T.tx]=.12+ke(t*.6+h)*.04,C[T.hy]=ke(t*.5+h*3)*.3,C[T.hx]=ke(t*.4+h)*.16,C[T.aLx]=C[T.aRx]=-.75,C[T.eL]=-.95,C[T.eR]=-.95+ke(t*7+h)*.08*(ke(t*.5+h)>0),C[T.aLz]=.15,C[T.aRz]=-.15,s==="handup"&&(C[T.aRx]=-2.95,C[T.eR]=-.1,C[T.aRz]=ke(t*7)*.12,C[T.hx]=-.15),u=9);if(n.hurt>0){n.hurt-=i*4.5;let y=rr(0,n.hurt);C[T.tx]-=y*.45,C[T.hx]-=y*.3,C[T.fwd]-=y*.08,C[T.ty]+=y*.25,u=rr(u,24)}let d=n.p,p=n.first?1:1-Math.exp(-i*u);n.first=0;for(let y=0;y<op;y++)d[y]+=(C[y]-d[y])*p;if(n.born<.45){n.born+=i;let y=zl(n.born/.26),g=zl((n.born-.26)/.19);n.drop=(1-y*y)*2.1,d[T.sq]=y<1?1.1:1-ke(g*ap)*.24}else n.drop=0;return n}function Qg(n,e){let{t,dt:i}=e,s=n.p,r=1-Math.exp(-i*6),a=n.id||=Math.random()*9;return s[T.pitch]+=(rp(.42,(e.speed||0)*.15)-s[T.pitch])*r,s[T.roll]+=(rr(-.5,rp(.5,(e.turn||0)*-.16))-s[T.roll])*r,s[T.y]=ke(t*2.6+a)*.09,e.jam&&(s[T.roll]+=ke(t*31)*.08,s[T.pitch]+=Uf(t*27)*.06),n.hurt>0&&(n.hurt-=i*4.5,s[T.roll]+=n.hurt*.08),s[T.sq]=1,n.spin=(n.spin||0)+i*(e.jam?16:46),n.drop=0,n}function e1(n,e,t){let i=n.p,s=zl(e/.42),r=e>.42?Vr(ke(zl((e-.42)/.26)*ap))*.1:0,a=1-Math.exp(-t*14);i[T.pitch]=-Ol(s*1.05)*1.52,i[T.y]=ke(s*ap)*.42+r+s*.13,i[T.fwd]=0;let o={[T.tx]:-.1,[T.hx]:-.2,[T.hy]:.5,[T.aLx]:-.5,[T.aLz]:-1.35,[T.aRx]:-.3,[T.aRz]:1.2,[T.eL]:-.3,[T.eR]:-.6,[T.tL]:-.35,[T.tR]:.05,[T.kL]:.7,[T.kR]:.1,[T.sq]:1};for(let l in o)i[l]+=(o[l]-i[l])*a;return n}function Ff(n,e=!1){let t=n[0].index!==null,i=new Set(Object.keys(n[0].attributes)),s=new Set(Object.keys(n[0].morphAttributes)),r={},a={},o=n[0].morphTargetsRelative,l=new Gt;l.morphTargetsRelative=o;let c=0;for(let h=0;h<n.length;++h){let f=n[h],u=0,d=0;if(t!==(f.index!==null))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them."),null;for(let p in f.attributes){if(!i.has(p))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+'. All geometries must have compatible attributes; make sure "'+p+'" attribute exists among all geometries, or in none of them.'),null;r[p]===void 0&&(r[p]=[]),r[p].push(f.attributes[p]),u++}if(u!==i.size)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". Make sure all geometries have the same number of attributes."),null;if(o!==f.morphTargetsRelative)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". .morphTargetsRelative must be consistent throughout all geometries."),null;for(let p in f.morphAttributes){if(!s.has(p))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+".  .morphAttributes must be consistent throughout all geometries."),null;if(f.morphAttributes[p].length!==n[0].morphAttributes[p].length)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+'. All geometries must have the same number of morph targets for the "'+p+'" morph attribute.'),null;a[p]===void 0&&(a[p]=[]),a[p].push(f.morphAttributes[p]),d++}if(d!==s.size)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". Make sure all geometries have the same number of morph attributes."),null;if(e){let p;if(t)p=f.index.count;else if(f.attributes.position!==void 0)p=f.attributes.position.count;else return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". The geometry must have either an index or a position attribute"),null;l.addGroup(c,p,h),c+=p}}if(t){let h=0,f=[];for(let u=0;u<n.length;++u){let d=n[u].index;for(let p=0;p<d.count;++p)f.push(d.getX(p)+h);h+=n[u].attributes.position.count}l.setIndex(f)}for(let h in r){let f=t1(r[h]);if(!f)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+h+" attribute."),null;l.setAttribute(h,f)}for(let h in a){let f=a[h][0].length;if(f!==0){l.morphAttributes=l.morphAttributes||{},l.morphAttributes[h]=[];for(let u=0;u<f;++u){let d=[];for(let y=0;y<a[h].length;++y)d.push(a[h][y][u]);let p=t1(d);if(!p)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+h+" morphAttribute."),null;l.morphAttributes[h].push(p)}}}return l}function t1(n){let e,t,i,s=-1,r=0;for(let c=0;c<n.length;++c){let h=n[c];if(e===void 0&&(e=h.array.constructor),e!==h.array.constructor)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes."),null;if(t===void 0&&(t=h.itemSize),t!==h.itemSize)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes."),null;if(i===void 0&&(i=h.normalized),i!==h.normalized)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes."),null;let f=h.isInterleavedBufferAttribute?kn:h.gpuType;if(s===-1&&(s=f),s!==f)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes."),null;r+=h.count*t}let a=new e(r),o=new an(a,t,i),l=0;for(let c=0;c<n.length;++c){let h=n[c];if(h.isInterleavedBufferAttribute){let f=l/t;for(let u=0,d=h.count;u<d;u++)for(let p=0;p<t;p++){let y=h.getComponent(u,p);o.setComponent(u+f,p,y)}}else a.set(h.array,l);l+=h.count*t}return s!==void 0&&(o.gpuType=s),o}var Y2=new Float64Array(1),mE=new Int32Array(Y2.buffer);var Of=new Fe,Z2=new mt,J2=new Vn,K2=new Wn,j2=new z,Q2=new z(1,1,1),or=class{constructor(){this.solid=[],this.glass=[]}add(e,t,i,s,r,a={}){e.index&&(e=e.toNonIndexed()),e.deleteAttribute("uv"),e.applyMatrix4(Z2.compose(j2.set(t,i,s),J2.setFromEuler(K2.set(a.rx||0,a.ry||0,a.rz||0)),Q2));let o=e.attributes.position,l=new Float32Array(o.count*3);e.computeBoundingBox();let c=e.boundingBox.min.y,h=Math.max(.001,e.boundingBox.max.y-c);Of.set(r);for(let b=0;b<o.count;b++){let S=a.flat?1:.8+.2*Math.min(1,(o.getY(b)-c)/h*1.4);l[b*3]=Of.r*S,l[b*3+1]=Of.g*S,l[b*3+2]=Of.b*S}e.setAttribute("color",new an(l,3));let f=e.boundingBox,u=f.getCenter(new z),d=f.getSize(new z).multiplyScalar(.5),p=Math.max(d.x,d.y,d.z)*2,y=Math.min(d.x,d.y,d.z)*2,g=a.flat||a.glass?0:this.ink?1:p<.26?0:y<.12?.55:1,x=new Float32Array(o.count*3);if(g)for(let b=0;b<o.count;b++){let S=(o.getX(b)-u.x)/(d.x||1),_=(o.getY(b)-u.y)/(d.y||1),w=(o.getZ(b)-u.z)/(d.z||1),v=g/(Math.hypot(S,_,w)||1);x[b*3]=S*v,x[b*3+1]=_*v,x[b*3+2]=w*v}return e.setAttribute("aO",new an(x,3)),(a.glass?this.glass:this.solid).push(e),this}box(e,t,i,s,r,a,o,l){return this.add(new Rs(s,r,a),e,t+r/2,i,o,l)}cyl(e,t,i,s,r,a,o={}){return this.add(new vn(o.top??s,s,r,o.seg||20),e,t+r/2,i,a,o)}ball(e,t,i,s,r,a={}){return this.add(a.low?new Fr(s,1):new Vt(s,14,10),e,t,i,r,a)}taper(e,t,i,s,r,a,o,l,c,h){let f=new Rs(s,l,r).toNonIndexed(),u=f.attributes.position;for(let d=0;d<u.count;d++)u.getY(d)>0&&u.setXYZ(d,u.getX(d)*a/s,u.getY(d),u.getZ(d)*o/r);return f.computeVertexNormals(),this.add(f,e,t+l/2,i,c,h)}block(e,t,i,s,r,a,o,l={}){this.box(e,r,t,i-.08,a*o,s-.08,l.wall||"#f3ecd9");let c=Math.max(1,Math.round(i/(l.gap||.5))),h=Math.max(1,Math.round(s/(l.gap||.5))),f="#24414f";for(let u=0;u<a;u++){let d=r+u*o;this.box(e,d,t,i+.06,o*(l.ledge||.22),s+.06,l.bands?l.bands[u%l.bands.length]:"#fff");for(let p=0;p<c;p++)this.box(e-i/2+i*(p+.5)/c,d+o*.38,t,i/c*.56,o*.42,s-.02,f,{glass:1,flat:1});for(let p=0;p<h;p++)this.box(e,d+o*.38,t-s/2+s*(p+.5)/h,i-.02,o*.42,s/h*.56,f,{glass:1,flat:1})}return this.box(e,r+a*o,t,i+.1,.13,s+.1,l.top||"#fff")}dark(e,t,i,s,r,a,o,l={}){this.box(e,t,i,s,r,a,"#22323c",{glass:1,flat:1});for(let c=1;c<3;c++)this.box(e,t+r*c/3,i,s+.02,.025,a+.02,"#4d6470",{flat:1});for(let c=0;c<=o;c++)this.box(e-s/2+.14+(s-.28)*c/o,t,i+a/2,.2,r*(l.pier||.55),.12,ar);for(let c of[-.3,.3])this.box(e+s/2,t,i+c*a,.12,r*(l.pier||.55),.2,ar);return this}gable(e,t,i,s,r,a,o){return this.box(e,t-.1,i,s,.12,r,o).taper(e,t+.02,i,s,r,s,.03,a,o)}minibus(e,t,i,s=0){let r=Math.cos(i),a=Math.sin(i),o=(c,h)=>[e+c*r+h*a,t-c*a+h*r],l=(c,h,f,u,d,p,y,g={})=>{let[x,b]=o(c,f);this.box(x,s+h,b,u,d,p,y,{ry:i,...g})};l(0,.1,0,.5,.24,1.35,"#f3f6f2"),l(0,.1,0,.52,.1,1.36,cs),l(0,.34,0,.49,.2,1.32,"#25455a",{glass:1,flat:1}),l(0,.54,0,.5,.06,1.35,qt);for(let c of[-.22,.22])for(let h of[-.42,.42]){let[f,u]=o(c,h);this.ball(f,s+.1,u,.1,"#20262a",{low:1})}return this}sign(e,t,i,s,r,a=ri){return this.box(e,t,i,s,r,.06,a,{flat:1})}text(e,t,i,s,r,a,o={}){let l={A:"757755",B:"656656",1:"262227",3:"717317",4:"555711"},c={A:[2,5,7,5,5],B:[6,5,6,5,6],1:[2,6,2,2,7],3:[7,1,3,1,7],4:[5,5,7,1,1],D:[6,5,5,5,6],I:[7,2,2,2,7],U:[5,5,5,5,7],V:[5,5,5,5,2],G:[3,4,5,5,3],Y:[5,5,2,2,2],M:[5,7,7,5,5]},h=e.length*4-1;return[...e].forEach((f,u)=>c[f].forEach((d,p)=>{for(let y=0;y<3;y++)if(d>>2-y&1){let g=(u*4+y-h/2+.5)*r;this.box(o.side?t:t+g,i+(4-p)*r,o.side?s-g:s,o.side?r*.7:r,r,o.side?r:r*.7,a,{flat:1})}})),this}floors(e,t,i,s,r,a,o,l={}){let c=l.wall||"#f3f2ec",h=l.slab||"#ffffff";this.box(e,r,t,i-.1,a*o,s-.1,l.back||"#c9cfd2");for(let u=0;u<a;u++){let d=r+u*o,p=l.glassC||(u%3===1?"#3f7f9c":"#2f6884");this.box(e,d+o*.28,t,i-.02,o*.55,s-.02,p,{glass:1,flat:1}),this.box(e,d,t,i+.05,o*.3,s+.05,l.bands?l.bands[u%l.bands.length]:h)}this.box(e,r+a*o,t,i+.1,.12,s+.1,h);let f=l.fin??.5;if(f){for(let u=-i/2;u<=i/2+.01;u+=i/Math.round(i/f))for(let d of[-1,1])this.box(e+u,r,t+d*s/2,.09,a*o,.09,c);for(let u=-s/2;u<=s/2+.01;u+=s/Math.round(s/f))for(let d of[-1,1])this.box(e+d*i/2,r,t+u,.09,a*o,.09,c)}return this}roofKit(e,t,i,s=1){return this.box(e,t,i,.5*s,.22,.4*s,"#9aa6ab").cyl(e+.5*s,t,i+.1,.16*s,.32,"#30414a",{seg:12})}bush(e,t,i=.22,s="#3f8f3a"){return this.ball(e,i*.7,t,i,s,{low:1}).ball(e+i*.7,i*.5,t+i*.3,i*.7,"#57a844",{low:1})}tree(e,t,i=1,s="#3d8b3d"){return this.cyl(e,0,t,.07*i,.7*i,"#7a5434",{seg:7}).ball(e,.95*i,t,.42*i,s,{low:1}).ball(e+.2*i,1.18*i,t-.1*i,.3*i,"#5aa845",{low:1}).ball(e-.22*i,1.08*i,t+.15*i,.27*i,"#4c9a40",{low:1})}build(){let e=Ff(this.solid);return this.glass.length?Ff([e,Ff(this.glass)],!0):(e.addGroup(0,e.attributes.position.count,0),e)}},qt="#f6f5f0",ri="#2375c9",cs="#36a853",Yn="#ffc42e",ar="#b8553a",Wr="#33424c",ew={rocks(n){n.ball(0,.1,0,.3,"#8f8a86").ball(.3,.06,.1,.2,"#a39d97",{low:1}).ball(-.25,.05,.18,.17,"#7b7674",{low:1}).ball(.08,.05,.3,.13,"#aaa49c",{low:1}).cyl(-.1,0,-.28,.1,.16,"#5f9a1f",{top:.01,seg:5}).cyl(.05,0,-.3,.09,.2,"#7ab52a",{top:.01,seg:5})},tuft(n){for(let e=0;e<7;e++){let t=e*.9,i=.05+e%3*.05;n.cyl(Math.cos(t)*i,0,Math.sin(t)*i,.045,.2+e%4*.06,e%2?"#5d9a16":"#79b81f",{top:.005,seg:4,rx:Math.sin(t)*.5,rz:-Math.cos(t)*.5,flat:1})}},ab4(n,e,t){let i=[2,4,6,8,11][e-1],s=[1,2,3,4,6][e-1],r=.46,a=t?{slab:"#e9d9c8",wall:"#e0cdb8",glassC:"#7a4b52"}:{};n.box(0,0,0,4.8,.1,4.8,"#d9d5c8"),n.floors(-.2,-1.55,4.1,1.35,.1,Math.max(1,i-1),r,a),n.floors(-1.55,.55,1.35,3.1,.1,i,r,a);let o=.1+i*r;n.box(-1.55,o,.55,1,.3,2.6,qt).box(-1.55,o+.3,.1,1.5,.1,1.7,qt),n.roofKit(.6,.1+Math.max(1,i-1)*r+.1,-1.6,1.2);for(let[f,u,d,p]of[[-1.95,o+.4,-.55,"#e2372f"],[-1.95,o+.5,-.55,"#2f6fd0"],[-1.95,o+.6,-.53,"#ffc42e"],[-1.18,o+.3,1.65,"#2f9a63"],[-1.18,o+.4,1.65,"#e2372f"]])n.box(f,u,d,.34,.1,.26,p);e>2&&n.box(-.72,.1,-.72,.5,(i+.6)*r,.5,"#dfe5e8").box(-.44,.2,-.44,.1,i*r,.1,"#2f6884",{glass:1});let l=.65,c=.75;n.cyl(l,.1,c,1.32,s*r,"#c9cfd2",{seg:32});for(let f=0;f<s;f++)n.cyl(l,.1+f*r+r*.28,c,1.4,r*.55,t?"#7a4b52":"#2f6884",{seg:32,glass:1,flat:1}).cyl(l,.1+f*r,c,1.46,r*.3,qt,{seg:32});for(let f=0;f<16;f++)n.box(l+Math.cos(f*Math.PI/8)*1.43,.1,c+Math.sin(f*Math.PI/8)*1.43,.1,s*r,.1,qt);let h=.1+s*r;n.cyl(l,h,c,1.62,.12,"#7d4a2e",{seg:36,top:1.8}).cyl(l,h+.12,c,1.8,.1,"#94593a",{seg:36}).cyl(l,h+.22,c,1.55,.08,"#d8d2c6",{seg:36}),n.box(l+.95,.1,c+.95,1.1,.5,.16,"#7d4a2e",{ry:Math.PI/4});for(let f=0;f<3;f++)n.box(l+1.2+f*.1,0,c+1.2+f*.1,1.3,.1-f*.02,.3,"#c9c3b4",{ry:Math.PI/4});if(!t){if(n.box(-1.55,o+.12,2.02,1.35,.72,.1,ri).text("AB4",-1.55,o+.23,2.09,.1,"#ffffff"),e>3)for(let f=0;f<6;f++){let u=f*Math.PI/3;n.ball(l+Math.cos(u)*.42,h+.42,c+Math.sin(u)*.42,.26,Yn,{low:1})}e>3&&n.cyl(l,h+.3,c,.2,.4,"#ee8322",{top:.32,seg:14})}if(e>1)for(let[f,u]of[[2.1,-.4],[-.4,2.1],[2.15,2.15]])n.bush(f,u,.2)},ab1(n,e,t){let i=[2,3,4,5,6][e-1],s=.46,r={wall:ar,bands:["#f4ead2"],ledge:.36,gap:.42,top:"#f4ead2"};n.box(0,0,0,3.8,.08,2.8,"#c9a08c"),n.block(-.75,-.55,2.1,1.45,.08,i,s,r).block(.75,-.55,.9,1.45,.08,Math.max(1,i-1),s,r).block(1.45,-.55,.5,1.45,.08,Math.max(1,i-2),s,r).block(-1.3,.55,1,1.1,.08,i,s,r);let a=.08+i*s;n.box(-.9,a+.1,-.6,.9,.3,.7,"#f4ead2").roofKit(-.1,a+.12,-.7),n.box(.55,.1,.75,1.5,.02,1.2,"#2aa198",{flat:1}).box(.55,.11,.75,.5,.02,.5,"#d8574a",{flat:1}),t||n.sign(-1.3,a-.06,1.14,.95,.44).text("AB1",-1.3,a,1.19,.068,"#ffffff"),n.bush(1.6,1.1,.18).bush(1.65,.5,.15)},lab(n,e,t){let i=[1,2,2,3,4][e-1],s=.5,r=["#b8506e","#1f8f86","#2458a8"];n.box(0,0,0,4.8,.07,1.8,"#d9b8a6"),n.block(0,-.25,4.6,1.1,.07,i,s,{wall:"#efe6d2",ledge:.34,gap:.46});let a=.07+i*s;for(let o=0;o<6;o++){let l=-2+o*.8+(o>2?.02:0);for(let c=0;c<3;c++)n.box(l-.12+c*.12,.3,.34,.05,a-.28,.06,r[o%3],{flat:1});for(let c=.36;c<a;c+=.12)n.box(l,c,.34,.34,.04,.05,r[o%3],{flat:1})}if(n.box(0,a+.13,-.25,4.3,.06,.8,"#7c4a3c"),e>2&&n.box(-1.2,a+.18,-.3,.9,.28,.5,qt),e>3)for(let o=0;o<4;o++)n.box(.1+o*.48,a+.24,-.25,.4,.04,.5,"#1d3557",{rx:.3,glass:1});for(let o=0;o<4;o++)n.box(.4,.07,.78-o*.1,1.2-o*.06,.06+o*.06,.1,o%2?"#f6f4ef":"#a34a4a");n.cyl(-1.4,.07,.66,.24,.1,qt,{seg:18}).cyl(-1.4,.1,.66,.2,.08,"#3f7fe0",{seg:18,flat:1}).cyl(-1.4,.15,.66,.05,.14,"#2aa198",{seg:8}).ball(-1.4,.36,.66,.11,"#fff"),t||n.sign(1.85,a-.1,.4,.85,.44).text("AB3",1.85,a-.04,.45,.064,"#ffffff"),n.bush(-2.1,.7,.13).bush(1.4,.72,.12).bush(2.1,.7,.14)},club(n,e,t){let i=.85+e*.17,s=["#2fae6a","#35b8e0","#ffc42e","#e2577d"];n.box(0,0,0,3.8,.1,2.8,"#d9d5c8").box(-.1,.1,-.1,3.3,i,2.3,"#2b2f3a").box(-.1,.1+i*.46,-.1,3.42,.16,2.42,qt).box(-.1,.1+i,-.1,3.45,.12,2.45,"#c9d3d8");for(let r=0;r<8;r++)n.box(-1.6+r*.43,.1,1.07,.09,i,.09,r%2?"#c98b52":"#8a969d");for(let r=0;r<5;r++)n.box(1.57,.1,-1.05+r*.48,.09,i,.09,r%2?"#c98b52":"#8a969d");n.taper(-.1,.22+i,-.1,2.9,1.95,.3,.2,.55+e*.09,"#bfe6f2",{glass:1,flat:1});for(let r of[-1,1])for(let a of[-1,1])for(let o=0;o<22;o++){let l=o/21;n.box(-.1+r*(1.45-l*1.3),.18+i+l*(.55+e*.09),-.1+a*(.97-l*.87),.1,.08,.08,qt,{flat:1})}n.box(-.1,.1,1.1,1.3,i*.44,.08,"#dff7ff",{flat:1});for(let r=0;r<4;r++)n.box(-.55+r*.3,.16,1.13,.26,i*.33,.06,s[r],{flat:1});n.box(-.1,.1,1.25,1.6,.02,.3,"#cf2a35");for(let r=0;r<e;r++)n.cyl(-1.65+r*.3,.1,1.32,.018,1.1,"#ccc",{seg:5}).box(-1.56+r*.3,.95,1.32,.17,.24,.02,s[r%4],{flat:1})},store(n,e){n.box(0,0,0,3.8,.1,2.8,"#d9d5c8");let t=[1,2,2,3,3][e-1],i=.8+e*.1,s=["#d63c3c","#2464b4","#f2f4f4",cs];n.block(-1.15,-.15,1.35,2.3,.1,t,.46,{wall:"#eef0ee",gap:.45}).box(-1.15,.1+t*.46+.1,-.15,1.45,.2,2.4,ri),n.box(.7,.1,-.05,2.2,.02,2.4,"#8d9499");for(let r=0;r<4;r++)for(let a of[-1.15,1.05])n.box(-.28+r*.65,.1,a,.09,i,.09,s[r%4]);for(let r of[-.28,1.67])n.box(r,.1+i-.12,-.05,.07,.07,2.2,"#c4342c");n.gable(.7,.12+i,-.05,2.25,2.55,.38+e*.03,"#2b78c8");for(let r=0;r<e;r++)n.box(-.05+r%3*.55,.12,-.6+(r/3|0)*.7,.38,.3,.36,["#d98c3a","#4f8fc0","#c5723a"][r%3]);e>2&&n.cyl(1.4,.12,.4,.2,.5,"#8a979d",{seg:14}),e>4&&n.cyl(.4,.12,.55,.16,.42,Yn,{seg:12})},hall(n,e){let t=[3,4,5,7,9][e-1],i=.38;n.box(0,0,0,2.8,.08,2.8,"#d9d5c8"),n.block(0,-.2,1.7,1.9,.08,t,i,{wall:"#7cc4a0",bands:["#2f9a63","#bfe6cf"],gap:.42,top:"#2f9a63"});for(let r of[-1.02,1.02])n.block(r,-.2,.4,2,.08,t,i,{wall:"#d4d98a",bands:["#eef0c0"],gap:.5,top:"#eef0c0"});let s=.08+t*i;n.box(-.3,s+.1,-.4,.8,.3,.7,"#e9ecd2").cyl(.5,s+.12,.2,.2,.34,"#2c3e48",{seg:14});for(let r of[-.4,.4])n.box(r,.08,1.1,.14,.5,.14,ar);n.box(0,.55,.98,1,.3,.5,ar).box(0,.62,1.22,.6,.16,.06,"#24414f",{glass:1,flat:1}),n.bush(1.15,1.15,.16).bush(-1.1,1.2,.18)},rasg(n,e){let t=[3,4,6,8,10][e-1],i=.36;n.box(0,0,0,2.8,.08,2.8,"#d9d5c8"),n.block(0,-.35,2.5,1.7,.08,t,i,{wall:"#fbf6f0",bands:["#e5d3b0","#fffaf0"],gap:.4,top:"#e5d3b0"});let s=.08+t*i;n.sign(0,s-.16,.55,1.6,.3,"#a02a63").box(-.5,s+.1,-.4,.7,.28,.6,"#efe2cc").cyl(.6,s+.12,-.3,.2,.34,"#2c3e48",{seg:14});for(let r of[-.45,.45])n.box(r,.08,.95,.13,.48,.13,"#b98472");n.box(0,.56,.8,1.1,.14,.55,"#b98472");for(let r=0;r<3;r++)for(let a=0;a<4;a++)n.box(-.2+r*.2,.08,.75+a*.18,.2,.015,.18,(r+a)%2?"#4a5568":"#f4f4f0",{flat:1});n.bush(1.1,1.1,.17).bush(-1.1,1.05,.19).bush(-.8,1.25,.13)},food(n,e){n.box(0,0,0,2.8,.08,2.8,"#d8b8a4").dark(-.1,.08,-.75,2.4,.95,1,4).box(-.1,1.03,-.75,2.6,.1,1.2,"#2b78c8").box(-.1,1.13,-.95,2.4,.07,.6,"#3f8fd8"),n.box(-.1,.7,-.2,1.5,.26,.06,qt,{flat:1}).box(-.1,.77,-.16,1.1,.1,.03,ri,{flat:1}),n.cyl(.9,1.13,-.7,.2,.28,"#f0a02c",{seg:14}).add(new Cn(.12,.035,6,12),1.12,1.28,-.7,"#f0a02c");let t=["#ffc42e","#2b9fd8","#36a853","#e2577d","#f08a2c"],i=[[.75,.65],[-.65,.7],[.1,1.05],[1.1,.1],[-1.1,.2]];for(let s=0;s<e;s++){let[r,a]=i[s];n.cyl(r,.08,a,.025,.75,"#2464b4",{seg:6}).cyl(r,.74,a,.42,.2,t[s],{top:.02,seg:8}).cyl(r,.08,a,.16,.26,"#8a5a36",{seg:10})}},cafe(n,e){let t=1+e*.1,i=2.9,s=1.5,r=-.3;n.box(0,0,0,3.8,.08,2.8,"#d9d5c8").box(0,.08,r,i+.1,.14,s+.1,"#cfc7b4").taper(0,.2,r,i,s,i+.75,s+.65,t,"#17346b",{glass:1,flat:1});for(let a=0;a<=5;a++){let o=a/5-.5,l=.325;n.box(o*(i+.37),.2,r+s/2+l/2+.01,.04,Math.hypot(t,l),.04,"#4b78c8",{rx:Math.atan2(l,t),flat:1})}n.box(0,.2+t,r,i+.85,.16,s+.75,qt).box(0,.36+t,r,i+.5,.05,s+.4,"#c5ccca"),n.box(0,.08,r+s/2+.22,.95,t*.84,.3,qt);for(let a of[-.4,.4])n.box(a,.08,r+s/2+.38,.13,t*.7,.03,cs,{flat:1});n.box(0,.08,r+s/2+.38,.62,t*.62,.03,"#e0762c",{flat:1}).box(0,.08,r+s/2+.4,.34,t*.42,.03,"#24414f",{glass:1,flat:1}),n.sign(0,.3+t,r+s/2+.42,1.4,.3,cs).box(0,.4+t,r+s/2+.46,1,.1,.02,qt,{flat:1});for(let a of[-1,1])n.box(a*.95,.05,r+s/2+.32,.09,t+.15,.09,qt,{rx:.12,rz:a*-.3});if(e>1)for(let a=0;a<e;a++)n.cyl(-1.45+a*.6+(a>1?.55:0),.08,1.2,.13,.2,"#a8683c",{seg:10});n.bush(-1.7,1,.16).bush(1.7,1.05,.18)},gym(n,e,t){let i=[1,2,2,3,3][e-1],s=.58,r=i*s;n.box(0,0,0,3.8,.08,2.8,"#cfd2cc").box(0,.08,-.15,3.3,.42,2.1,"#2447c4");for(let a=0;a<8;a++)n.box(-1.42+a*.405,.2,.92,.17,.15,.03,["#fff","#5fc4e8","#59c47a","#ffc42e"][a%4],{flat:1});for(let a=0;a<5;a++)n.box(1.67,.2,-.95+a*.4,.03,.15,.17,["#59c47a","#fff","#5fc4e8"][a%3],{flat:1});n.box(0,.5,-.15,3.2,r,2,"#1d2830",{glass:1,flat:1});for(let a=0;a<=i;a++)n.box(0,.48+a*s,-.15,3.34,.11,2.14,"#ee6f2d");for(let a=0;a<5;a++)n.box(-1.6+a*.8,.5,.86,.07,r,.06,qt);n.box(0,.6+r,-.15,3.4,.1,2.2,"#dfe3e5");for(let a of[-.65,.65])n.cyl(a,.72+r,-.2,.3,.16,"#262b30",{seg:16});n.box(0,.77+r,-.2,1.9,.07,.07,"#aab4ba"),e>3&&n.box(-1.2,.7+r,-.6,.5,.22,.4,"#9aa6ab"),t||n.sign(0,.62+r,.98,1.15,.42,"#ee6f2d").text("GYM",0,.67+r,1.02,.064,"#ffffff"),n.box(.9,.08,.96,.5,.4,.06,"#24414f",{glass:1,flat:1})},hyper(n,e){let t=.75+e*.08;n.box(0,0,0,2.8,.08,1.8,"#d8b8a4").dark(0,.08,-.25,2.6,t,1.1,5).gable(0,.2+t,-.25,2.75,1.35,.24,"#2b78c8").sign(0,t*.72,.38,1.6,.28,"#d63c3c").box(0,t*.72+.09,.42,1.2,.1,.02,qt,{flat:1});for(let i=0;i<e;i++)n.box(-1.1+i*.5,.08,.65,.32,.22,.26,["#e8b04a","#59a85a","#d8574a","#4f8fc0","#e2577d"][i])},innov(n,e){let t=.72+e*.09;n.box(0,0,0,3.8,.08,1.8,"#c9a99c").dark(0,.08,-.2,3.5,t,1.15,5).box(0,.08+t,-.2,3.65,.12,1.3,qt).sign(-.4,t*.74,.42,1.8,.28).box(-.4,t*.74+.09,.46,1.35,.1,.02,qt,{flat:1});for(let i=0;i<e;i++)n.box(-1.4+i*.55,.3+t,-.25,.44,.04,.75,"#1d3557",{rx:.35,glass:1});n.cyl(1.5,.2+t,-.3,.03,.55,Wr,{seg:6}).ball(1.5,.78+t,-.3,.1,"#ff5a3c",{low:1}),n.box(1.35,.08,.62,.26,.28,.2,"#f08a2c").box(1.35,.38,.62,.2,.15,.16,"#e8ecee").box(1.35,.42,.71,.14,.05,.02,"#35d0e8",{flat:1})},busyard(n,e){n.box(0,0,0,3.8,.06,2.8,"#c9995f");let t=["#c4342c","#f2f4f4"];for(let i=0;i<4;i++)for(let s of[-1.15,.35])n.box(-1.6+i*1.07,.06,s,.09,.95,.09,t[i%2]);n.gable(0,1.08,-.4,3.65,1.85,.34,"#2b78c8");for(let i=0;i<Math.min(3,1+(e/2|0));i++)n.minibus(-1.1+i*1.07,-.35,0,.06);n.minibus(.3,.95,Math.PI/2,.06);for(let i=0;i<e;i++)n.cyl(-1.65+i*.2,.06,1.2,.07,.1,"#26333b",{seg:10});n.cyl(1.6,.06,1.1,.03,.7,"#ccc",{seg:6}).cyl(1.6,.72,1.1,.16,.03,ri,{seg:16})},civil(n,e){let t=[1,2,2,3,4][e-1],i=.5,s=t*i;n.box(0,0,0,2.8,.08,1.8,"#d9d5c8").block(-.35,-.2,1.9,1.2,.08,t,i,{wall:"#f0eee6",gap:.4});for(let r=0;r<7;r++)n.box(-1.22+r*.29,.08,.44,.06,s+.12,.16,r%2?"#2464b4":qt);n.box(-.35,.2+s,-.2,1.4,.08,.8,"#c5ccca"),n.box(.98,.08,-.35,.5,.3,.5,"#9aa0a4").cyl(1,.5,-.35,.24,.42,"#f2a81d",{top:.14,seg:12,rz:-.5});for(let r=0;r<Math.min(e+1,5);r++)n.box(.8+r%2*.3,.08+(r/2|0)*.17,.4,.26,.16,.3,r%2?"#b9b5a8":"#c9c5b8")},gate(n,e){let t=.95+e*.07,i="#aeb8be",s=(r,a,o)=>{n.cyl(r,0,0,a,o,"#cfd6da",{seg:28}).cyl(r,.05,0,a+.02,o-.1,"#4d7f94",{seg:28,glass:1,flat:1});for(let l of[.35,1.2,2.6,4.3])[ri,i,cs].forEach((c,h)=>n.box(r+Math.cos(l)*a*.97,o*h/3,Math.sin(l)*a*.97,.14,o/3,a*.5,c,{ry:-l,flat:1}));n.cyl(r,o*.5,0,a+.06,.07,qt,{seg:28}).cyl(r,o,0,a+.1,.09,qt,{seg:28})};s(0,.82,t);for(let r of[-1,1]){s(r*3,.36,t*.92);for(let a=0;a<6;a++){let o=a/5,l=r*(.75+o*2.6),c=Math.sin(o*Math.PI*.85+.35)*.24;n.box(l,t+.12,0,.54,.13,.95-o*.2,ri).box(l,t+.25,0,.54,.1+c*.3,.95-o*.2,i).box(l,t+.35+c*.3,0,.54,.05+c,.8-o*.2,cs)}for(let a of[1,2.55])n.box(r*a,0,.55,.1,.62,.1,a>2?cs:ri);for(let a=0;a<6;a++)n.box(r*(2.5-.02*a),.06,.5-a*.1,.025,.5,.025,"#1f7f8c");n.box(r*2.45,.48,.25,.03,.04,.55,"#1f7f8c")}n.cyl(0,t+.09,0,.6,.3,ri,{seg:24}).cyl(0,t+.39,0,.64,.16,i,{seg:24}).cyl(0,t+.55,0,.55,.14,cs,{seg:24}).text("VIU",0,t+.1,.98,.15,"#ffffff").box(0,t+.02,.9,1.85,.92,.07,ri);for(let r=0;r<3;r++)n.box(0,0,.85-r*.06,1-r*.1,.05+r*.05,.12,"#c9cdd0");for(let r=0;r<e;r++)n.cyl(-.4+r*.2,t+.69,0,.014,.5,"#ddd",{seg:5}).box(-.33+r*.2,t+1.03,0,.13,.15,.02,[Yn,cs,ri,"#e2577d","#fff"][r],{flat:1});for(let r of[-1,1])for(let a=0;a<3;a++)n.ball(r*(.95+a*.12),.08,.85,.07,a%2?ri:cs,{low:1})},minar(n){n.box(0,0,0,2.8,.05,1.8,"#5fa948");for(let e=0;e<4;e++)n.box(0,.05+e*.08,-.05-e*.06,2.5-e*.14,.08,1.35-e*.22,e%2?"#2a2c31":"#1c1e22");n.add(new vn(.34,.34,.05,28),0,.95,-.32,"#c01f2e",{rx:Math.PI/2,flat:1}),[[-.95,.62],[-.5,.85],[0,1.15],[.5,.85],[.95,.62]].forEach(([e,t],i)=>{let s=i===2?.2:.15;for(let r of[-s,0,s])n.box(e+r,.37,-.22,.045,t,.05,"#f7f7f4");n.box(e,.37+t,i===2?-.16:-.2,s*2+.05,.05,i===2?.16:.08,"#f7f7f4")});for(let e=0;e<6;e++)n.ball(-.5+e*.2,.14,.62,.06,e%2?"#ff9ac0":Yn,{low:1})},plane(n){n.box(0,0,0,1.8,.05,1.8,"#5fa948").cyl(0,.05,0,.62,.14,"#eef0f0",{seg:28}).cyl(0,.19,0,.34,.1,"#dfe3e5",{seg:24});for(let r of[-1,1])n.box(r*.1,.28,0,.1,.75,.1,qt,{rz:r*.08});let e=1.18,t=Math.PI/2,i="#cf2f24",s="#f2b02c";n.add(new vn(.17,.19,.34,14),0,e,.5,i,{rx:t}).add(new vn(.19,.15,.55,14),0,e,.06,i,{rx:t}).add(new vn(.15,.06,.7,14),0,e,-.55,s,{rx:t}).ball(0,e,.68,.11,s).box(0,e-.28,.77,.04,.56,.02,Wr,{rz:.5}).ball(0,e+.16,.12,.13,"#4d7484",{low:1}),n.box(0,e-.07,.2,1.75,.04,.36,i);for(let r of[-1,1])n.box(r*.52,e-.075,.2,.24,.055,.37,s);n.box(0,e+.02,-.8,.62,.03,.2,i).box(0,e+.03,-.82,.035,.3,.2,s),n.bush(.72,.7,.12).bush(-.72,.7,.13)},umbrella(n){n.box(0,0,0,4.9,.05,.92,"#cfc9bd");let e=["#e0402f","#f08a2c","#ffc42e","#36a853","#2b9fd8","#e24f9a"];for(let t=0;t<6;t++)for(let i of[-1,1])n.cyl(-2.3+t*.92,.05,i*.42,.022,1.15,"#2458c0",{seg:6});for(let t=0;t<11;t++)for(let i of[-1,1])n.cyl(-2.25+t*.45,1.08+(t+(i>0))%2*.08,i*.22,.25,.11,e[(t+(i>0?2:0))%6],{top:.02,seg:8,flat:1})},sprinkler(n,e){let t=s1(e),i="#b9793f",s="#8a552a";n.box(0,0,0,1.75,.08,1.75,"#cfc9bd"),n.box(0,.08,0,1.18,.3,1.18,ar).box(0,.38,0,1.26,.06,1.26,"#f4ead2");for(let[l,c]of[[-1,-1],[1,-1],[-1,1],[1,1]])n.box(l*.5,.44,c*.5,.13,t-.44,.13,s);let r=(t+.44)/2,a=Math.hypot(1,t-.5),o=Math.atan2(t-.5,1);for(let l of[-1,1])for(let c of[-1,1])n.box(0,r-.03,l*.5,a,.06,.05,i,{rz:c*o}).box(l*.5,r-.03,0,.05,.06,a,i,{rx:c*o});n.box(0,t,0,1.62,.1,1.62,i);for(let l=-3;l<4;l++)n.box(l*.22,t+.1,0,.02,.012,1.6,s,{flat:1});n.box(0,t+.02,.82,1.62,.2,.04,"#1f9e6d").box(.82,t+.02,0,.04,.2,1.62,"#1f9e6d");for(let[l,c]of[[-1,-1],[1,-1],[-1,1],[1,1]])n.box(l*.75,t+.1,c*.75,.08,.42,.08,s);for(let l of[-1,1])n.box(0,t+.44,l*.75,1.5,.06,.06,Yn).box(l*.75,t+.44,0,.06,.06,1.5,Yn);n.cyl(-.48,t+.1,-.48,.22,.5,"#2375c9",{seg:18}).cyl(-.48,t+.28,-.48,.235,.04,"#1a5796",{seg:18}).cyl(-.48,t+.58,-.48,.19,.03,"#9fe3ff",{seg:18,flat:1}),e>2&&n.cyl(0,t+.1,-.56,.17,.4,"#2375c9",{seg:16}).cyl(0,t+.48,-.56,.145,.03,"#9fe3ff",{seg:16,flat:1});for(let l=0;l<Math.min(3,1+e/2|0);l++)n.cyl(-.6+l*.02,t+.1,.02+l*.28,.07,.16,["#e2372f","#ffc42e","#1f9e6d"][l],{top:.1,seg:12}).cyl(-.6+l*.02,t+.25,.02+l*.28,.085,.02,"#9fe3ff",{seg:12,flat:1});for(let l of[-1,1])n.box(.66+l*.13,.08,.72,.04,t,.04,i,{rx:0});for(let l=.25;l<t;l+=.2)n.box(.66,l,.72,.28,.035,.035,i);n.cyl(-.75,t+.5,-.75,.025,.85,"#eee",{seg:6}).box(-.53,t+1.05,-.75,.42,.26,.02,e>3?Yn:"#e2372f",{flat:1})},bowler(n,e){n.box(0,0,0,1.75,.07,1.75,"#d9b98a"),n.box(0,.34,-.1,1.25,.34,.62,"#d63c3c").box(0,.4,.22,1.18,.07,.02,Yn,{flat:1}).box(0,.54,.22,1.18,.05,.02,"#fff",{flat:1}).box(0,.68,-.1,1.36,.06,.74,"#f4ead2");for(let t of[-.42,.42])for(let i of[.27,-.47])n.cyl(t,.1,i,.24,.07,"#2a2320",{rx:Math.PI/2,seg:18}).add(new vn(.17,.17,.09,18),t,.27,i,"#f4ead2",{rx:Math.PI/2}).add(new vn(.05,.05,.12,10),t,.27,i,"#d63c3c",{rx:Math.PI/2});for(let t=0;t<16;t++)n.ball(-.46+t%6*.11,.79+(t/6|0)*.085,-.2+t*7%3*.1,.062,t%3?"#e8a13c":"#d98a26",{low:1});n.box(-.18,.74,-.1,.76,.34,.5,"#cfeffb",{glass:1,flat:1}),n.cyl(.42,.74,-.08,.15,.17,"#9aa5ab",{top:.18,seg:16}).cyl(.42,.9,-.08,.15,.02,"#7a3f16",{seg:16,flat:1});for(let[t,i]of[[-1,-1],[1,-1],[-1,1],[1,1]])n.box(t*.6,.74,i*.3-.1,.04,.66,.04,"#f4f1e6");for(let t=0;t<7;t++)n.box(-.63+t*.21,1.4,-.1,.21,.08,.98,t%2?"#fff":"#e2372f",{flat:1}).box(-.63+t*.21,1.26,.39,.2,.16,.03,t%2?"#fff":"#e2372f",{flat:1});n.box(0,1.48,-.1,1,.07,.6,"#ffc42e");for(let t=0;t<e;t++)n.ball(-.36+t*.18,1.62,-.1,.08,"#e8a13c",{low:1});for(let t of[-.62,.1])n.cyl(t,.07,.72,.1,.2,["#2375c9","#1f9e6d"][t>0|0],{top:.12,seg:12})},projector(n,e){n.box(0,0,0,1.8,.07,1.8,"#4f9a3c").box(0,.07,0,.86,.025,1.7,"#d8c08a");for(let r of[-.42,.42])n.box(0,.095,r,.8,.008,.035,"#fff",{flat:1});for(let r of[-.09,0,.09])n.cyl(r,.09,-.62,.022,.42,"#f3d9a0",{seg:6});n.box(0,.51,-.62,.24,.025,.03,"#d63c3c",{flat:1});let t=1.42+e*.05,i="#e9eef0",s=["#2f6fd0","#2f6fd0","#1f9e6d","#d63c3c","#ffc42e"][e-1];for(let[r,a]of[[-1,-1],[1,-1],[-1,1]])n.box(r*.84,.07,a*.84,.07,t,.07,s);n.box(0,t+.03,-.84,1.75,.06,.06,s).box(-.84,t+.03,0,.06,.06,1.75,s);for(let r=1;r<8;r++){let a=-.84+r*.21;n.box(a,.07,-.84,.014,t,.014,i,{flat:1}).box(-.84,.07,a,.014,t,.014,i,{flat:1})}for(let r=.27;r<t;r+=.2)n.box(0,r,-.84,1.68,.014,.014,i,{flat:1}).box(-.84,r,0,.014,.014,1.68,i,{flat:1});n.box(.62,.07,-.52,.34,.2,.3,"#8a552a");for(let r=0;r<3+e;r++)n.ball(.53+r%3*.09,.3+(r/3|0)*.07,-.58+r%2*.11,.055,"#c4202e",{low:1})},wall(n,e,t){let i=t||3,s=3+(e>2),r=.115,a=s*r,o=[["#b5523a","#c4634a","#a8472f"],["#a8412c","#bb5138","#963824"],["#a03a2a","#b34a36","#8c3022"],["#8f3428","#a34434","#7c2a20"],["#7f2c26","#96392f","#6d221e"]][e-1],l=["#d8c9b0","#e6dcc8","#f3ecdd","#9fb4c0","#ffd257"][e-1],c=(f,u,d,p)=>{let y=(u+d)/2,g=d-u,x=(b,S,_,w,v,m,M)=>f?n.box(0,S,b,v,w,_,m,M):n.box(b,S,0,_,w,v,m,M);x(y,0,g,a,.24,"#dccdb4",{flat:1});for(let b=0;b<s;b++)for(let S=-4;S<5;S++){let _=Math.max(u+.012,S*.33+(b%2?.165:0)+.014),w=Math.min(d-.012,S*.33+.33+(b%2?.165:0)-.014);w-_>.04&&x((_+w)/2,b*r+.008,w-_,r-.022,.29,o[(S*5+b*3+40)%3],{flat:1})}x(y,a+(p||0),g,.06,.36,l)},h=i===3||i===19?0:(i&15)===12?1:-1;if(h>=0?c(h,-.5,.5):(i&1&&c(0,0,.5),i&2&&c(0,-.5,0),i&4&&c(1,0,.5,.003),i&8&&c(1,-.5,0,.003)),h<0||i&16){for(let f=0;f<=s;f++)n.box(0,f*r,0,.4,r-.014,.4,o[f%3],{flat:1});n.box(0,0,0,.36,a+r,.36,"#dccdb4",{flat:1}).box(0,a+r,0,.48,.07,.48,l),e>2&&n.ball(0,a+r+.15,0,.1,e>4?Yn:"#f3ecdd",{low:1})}},field(n){n.box(0,0,0,5.8,.05,3.8,"#58a83c");for(let i=0;i<6;i++)i%2&&n.box(-2.4+i*.96,.05,0,.96,.005,3.6,"#66b847",{flat:1});let e="#fff",t=(i,s,r,a)=>n.box(i,.055,s,r,.01,a,e,{flat:1});t(0,1.6,5.2,.05),t(0,-1.6,5.2,.05),t(2.6,0,.05,3.2),t(-2.6,0,.05,3.2),t(0,0,.05,3.2),n.add(new bi(.5,.55,28),0,.065,0,e,{rx:-Math.PI/2,flat:1});for(let i of[-1,1]){t(i*2.1,0,.04,1.4);for(let s of[-.5,.5])n.box(i*2.62,.05,s,.06,.72,.06,e).box(i*2.86,.05,s,.03,.5,.03,e);n.box(i*2.62,.74,0,.06,.06,1.06,e);for(let s=0;s<7;s++)n.box(i*2.86,.05,-.48+s*.16,.012,.5,.012,"#eef4f8",{flat:1});for(let s=1;s<5;s++)n.box(i*2.86,.05+s*.12,0,.012,.012,1,"#eef4f8",{flat:1})}for(let i=0;i<7;i++)n.cyl(-2.7+i*.9,.05,-1.8,.015,.9,"#eee",{seg:5}).box(-2.6+i*.9,.6,-1.8,.18,.32,.02,["#d7c8f0",Yn,"#8ec5f0"][i%3],{flat:1})},court(n){n.box(0,0,0,4.8,.06,2.8,"#2a9d8f").box(0,.06,0,4.15,.006,2.2,"#e8734a",{flat:1});let e="#ffffff",t=(i,s,r,a)=>n.box(i,.068,s,r,.008,a,e,{flat:1});t(0,1.1,4.2,.045),t(0,-1.1,4.2,.045),t(2.08,0,.045,2.2),t(-2.08,0,.045,2.2),t(0,0,.045,2.2),n.add(new bi(.36,.405,28),0,.078,0,e,{rx:-Math.PI/2,flat:1});for(let i of[-1,1]){n.box(i*1.72,.066,0,.72,.006,.8,"#2a7fd0",{flat:1}),t(i*1.36,0,.04,.8),t(i*1.72,.4,.72,.04),t(i*1.72,-.4,.72,.04),n.add(new bi(1,1.04,30,1,i>0?Math.PI/2:-Math.PI/2,Math.PI),i*1.98,.076,0,e,{rx:-Math.PI/2,flat:1}),n.cyl(i*2.24,.05,0,.06,1.75,"#2d3a55",{seg:8}).box(i*2.12,1.66,0,.26,.06,.06,"#2d3a55").box(i*1.99,1.5,0,.05,.62,.92,"#ffffff").box(i*1.962,1.6,0,.012,.24,.32,"#ee2f3c",{flat:1}).box(i*1.955,1.625,0,.012,.18,.25,"#ffffff",{flat:1}).box(i*2.24,.05,0,.24,.5,.24,"#ffc42e"),n.add(new Cn(.15,.022,6,18),i*1.79,1.6,0,"#ff5a1f",{rx:Math.PI/2});for(let s=0;s<9;s++){let r=s*.698;n.box(i*1.79+Math.cos(r)*.125,1.36,Math.sin(r)*.125,.014,.24,.014,"#ffffff",{flat:1})}}for(let i of[-1,0,1])n.box(i*1.1,.05,-1.27,.8,.16,.16,"#ffc42e")},garden(n){n.box(0,0,0,2.8,.05,2.8,"#4f9c3c").cyl(0,.05,.1,1.1,.03,"#c98f7a",{seg:28});for(let e=0;e<8;e++){let t=e*Math.PI/4+Math.PI/8;n.cyl(Math.cos(t)*.92,.06,.1+Math.sin(t)*.92,.03,.72,"#a3242c",{seg:6})}n.cyl(0,.06,.1,.05,1,"#a3242c",{seg:8}).cyl(0,.78,.1,1.2,.32,"#e58a8f",{top:.2,seg:8}).cyl(0,1.14,.1,.34,.14,"#d4666e",{top:.02,seg:8});for(let[e,t]of[[-.45,.55],[.45,.55],[0,-.45]])n.box(e,.22,t,.36,.04,.2,"#2b78c8").box(e,.08,t,.06,.15,.1,Wr).box(e,.15,t+.19,.36,.03,.08,"#8a5a36").box(e,.15,t-.19,.36,.03,.08,"#8a5a36");for(let[e,t,i]of[[-1.05,-1.05,1.5],[1.05,-1.05,1.6],[-1.15,1.1,.8]])n.tree(e,t,i);n.bush(1.15,1.15,.18)},pool(n){n.box(0,0,0,3.8,.12,1.8,"#e6e0d0").box(-.2,.1,0,3,.04,1.2,"#35b8e0",{glass:1,flat:1});for(let e of[-.2,.2])n.box(-.2,.13,e,2.9,.02,.03,"#fff",{flat:1});for(let e=0;e<3;e++)n.box(1.6,.12,-.55+e*.55,.3,.1,.3,e%2?"#fff":ri);n.cyl(1.6,.12,.75,.02,.8,"#fff",{seg:6}).cyl(1.6,.85,.75,.4,.18,"#f08a2c",{top:.02,seg:8})},golf(n){n.box(0,0,0,3.8,.05,3.8,"#6cb84a").cyl(-.6,.04,-.6,1.1,.03,"#86d15c",{seg:28}).cyl(.9,.04,.8,.8,.03,"#86d15c",{seg:24}).cyl(1,.045,-.9,.45,.03,"#efdca4",{seg:18}).cyl(-.9,.045,1.1,.4,.03,"#efdca4",{seg:18});for(let[e,t]of[[-.6,-.6],[.9,.8]])n.cyl(e,.05,t,.02,1,"#fff",{seg:6}).box(e+.17,.82,t,.32,.22,.02,"#d63c3c",{flat:1});n.tree(1.5,1.6,.9).tree(-1.55,-1.6,1.1).bush(1.6,-1.6)},scaffold(n,e,t){n.box(0,0,0,e-.4,.35,t-.4,"#c9b78c");for(let i=0;i<=e;i++)for(let s of[-1,1])n.cyl(-e/2+.15+i*(e-.3)/e,0,s*(t/2-.15),.04,1.7,"#c08b3e",{seg:6});for(let i=0;i<=t;i++)for(let s of[-1,1])n.cyl(s*(e/2-.15),0,-t/2+.15+i*(t-.3)/t,.04,1.7,"#c08b3e",{seg:6});for(let i of[.6,1.2])for(let s of[-1,1])n.box(0,i,s*(t/2-.15),e-.2,.05,.1,"#d8a758").box(s*(e/2-.15),i,0,.1,.05,t-.2,"#d8a758");n.box(-.3,.35,0,.7,.3,.4,ar).cyl(e/2-.7,.35,0,.16,.3,"#8e9aa0",{seg:10})},rubble(n,e,t){for(let i=0;i<e*t*2.4;i++){let s=.18+i*.37%.3;n.box((i*.618%1-.5)*(e-.5),0,(i*.7549%1-.5)*(t-.5),s,s*.6,s*.8,["#a9a294","#8c867a","#c4bcab","#7f8a90"][i%4],{ry:i*1.3})}},cliff(n){n.taper(0,0,0,5.6,4.6,4.7,3.7,2.1,"#8a5a34").taper(.2,2.1,-.1,4.8,3.8,3.9,3,1.9,"#a06a3c").taper(.1,4,0,4.2,3.3,3.9,3,.35,"#7fae22");for(let e=0;e<7;e++)n.taper(-2.4+e*.8,0,2.05-e%2*.15,.7,.7,.35,.3,1.2+e*.7%1.5,e%2?"#7a4d2c":"#b07a48");for(let e=0;e<5;e++)n.taper(2.4,0,-1.6+e*.8,.7,.7,.3,.3,1.1+e*.9%1.6,e%2?"#b07a48":"#7a4d2c")},lighthouse(n){n.ball(0,.1,0,1.5,"#8f8a86",{low:1}).ball(1.1,0,.6,.8,"#a39d97",{low:1}).cyl(0,.8,0,.85,1.4,"#f6f2e6",{top:.74}).cyl(0,2.2,0,.74,1.3,"#c4303a",{top:.64}).cyl(0,3.5,0,.64,1.3,"#f6f2e6",{top:.55}).cyl(0,4.8,0,.85,.14,"#3a3547").cyl(0,4.94,0,.42,.7,"#ffe27a").cyl(0,5.64,0,.6,.5,"#c4303a",{top:.04})},hut(n){n.box(0,0,0,2.2,.3,1.8,"#b98a54");for(let e of[-.95,.95])for(let t of[-.75,.75])n.cyl(e,.3,t,.07,1.3,"#7a5230",{seg:6});n.box(0,.3,-.5,1.8,.9,.5,"#e07a2a").box(0,1.2,-.3,1.9,.08,.9,"#f6e2b4").taper(0,1.6,0,2.7,2.3,.4,.3,.9,"#d8a44a")},parasol(n,e){let t=["#e2446b","#2f8cff","#ffc42e","#f6f5f0"][e-1];n.cyl(0,0,0,.035,1.05,"#efe6d2",{seg:6}).cyl(0,.9,0,.62,.3,t,{top:.03,seg:8}).box(.6,.02,.25,.42,.05,.95,["#fff","#ffc42e","#35b8e0","#e2446b"][e-1])},boat(n){n.taper(0,0,0,.7,2,1,2.8,.5,"#c4303a").box(0,.5,-.3,.8,.35,1,"#f6f2e6").cyl(0,.5,.3,.04,2.1,"#7a5230",{seg:6}).taper(0,.9,.95,.05,1.1,.05,.06,1.6,"#fff6dc")},trophy(n){n.cyl(0,0,0,.34,.16,"#3a1444").cyl(0,.16,0,.07,.5,"#e6930f",{seg:8});for(let e=0;e<6;e++){let t=e*1.047;n.ball(Math.cos(t)*.27,.92+Math.sin(t)*.27,0,.17,e%2?"#ffd43b":"#ffe98a",{low:1})}n.cyl(0,.84,.06,.15,.16,"#f0862a",{seg:12}).ball(0,.92,.08,.15,"#f0862a",{low:1})},bus(n){n.box(0,.18,0,1,.5,2.7,"#1f7a4a").box(0,.68,0,.98,.42,2.66,"#25455a",{glass:1,flat:1}).box(0,1.08,0,1,.12,2.7,"#f3f6f2").box(0,.5,0,1.03,.1,2.72,Yn);for(let e of[-.5,.5])for(let t of[-.85,.85])n.add(new vn(.2,.2,.14,14),e,.2,t,"#20262a",{rz:Math.PI/2});for(let e of[-.32,.32])n.box(e,.3,1.36,.16,.1,.04,"#fff6c0",{flat:1});for(let e=0;e<5;e++)for(let t of[-.5,.5])n.box(t,.68,-1.1+e*.55,.02,.42,.07,qt)},car(n,e){n.box(0,.12,0,.72,.28,1.5,["#d63c3c","#f2c230","#e8ebee","#2f6fb5","#4a4f57"][e-1]).box(0,.4,-.08,.62,.26,.8,"#23333d",{glass:1,flat:1}).box(0,.65,-.08,.6,.04,.72,["#d63c3c","#f2c230","#e8ebee","#2f6fb5","#4a4f57"][e-1]);for(let t of[-.35,.35])for(let i of[-.48,.48])n.add(new vn(.14,.14,.1,12),t,.14,i,"#20262a",{rz:Math.PI/2})},palm(n){n.cyl(0,0,0,.09,2.3,"#9a7a52",{top:.055,seg:7});for(let e=0;e<9;e++){let t=e*Math.PI*2/9,i=e%2?.35:.05;n.box(Math.cos(t)*.42,2.3-i*.3,-Math.sin(t)*.42,.85,.03,.2,e%2?"#3f8f3a":"#5aa845",{ry:t,rz:0,flat:1}).box(Math.cos(t)*.95,2.13-i*.5,-Math.sin(t)*.95,.4,.03,.13,"#4c9a40",{ry:t,flat:1})}n.ball(0,2.25,0,.12,"#c98a2f",{low:1})},classroom(n,e){let t=[["#e8eef6","#2f6fd0","#c9d6e6"],["#fbeedd","#c0563a","#e8d2b4"],["#e6f5ee","#1f8f86","#c4e2d4"]][e-1];n.box(0,-.2,.6,12,.2,10.4,"#8a5a3c");for(let i=0;i<12;i++)for(let s=0;s<10;s++)n.box(-5.5+i,0,-4.1+s,.97,.03,.97,(i+s)%2?"#e9d8bd":"#dcc7a6",{flat:1});n.box(0,0,-4.7,12.2,4.2,.2,t[0]).box(-6.1,0,.6,.2,4.2,10.6,t[0]).box(0,0,-4.57,12,.7,.08,t[1]).box(-5.97,0,.6,.08,.7,10.4,t[1]).box(0,4.2,-4.7,12.4,.14,.34,"#fff").box(-6.1,4.2,.6,.34,.14,10.8,"#fff"),n.box(.6,1.15,-4.55,7.3,2.5,.1,"#7a4b2c").box(.6,1,-4.45,7.3,.1,.24,"#a5693f");for(let i=0;i<4;i++)n.box(-1+i*.5,1.1,-4.42,.22,.06,.07,["#fff","#ffd43b","#ff8fb5","#fff"][i]);for(let i=0;i<3;i++){let s=-2.4+i*3;n.box(-5.96,1.3,s,.08,1.9,1.9,"#fff").box(-5.92,1.4,s,.06,1.7,1.7,"#9fd8f5",{flat:1}).box(-5.9,1.4,s,.08,1.7,.08,"#fff").box(-5.9,2.2,s,.08,.08,1.7,"#fff").box(-5.86,1.2,s,.3,.1,2.1,"#e8d2b4")}n.box(-3.7,0,-3.1,1.9,.95,.9,"#a5693f").box(-3.7,.95,-3.1,2.1,.08,1.05,"#c98a58").box(-4.2,1.03,-3.1,.3,.22,.4,"#2f6fd0").box(-3.3,1.03,-3,.4,.05,.3,"#fff").cyl(-3,1.03,-3.3,.09,.16,"#e2372f",{seg:10});for(let i=0;i<3;i++)for(let s=0;s<4;s++){let r=-3.3+s*2.2,a=-.5+i*1.75,o=a-.72;n.box(r,.78,o,1.35,.07,.62,"#c98a58").box(r,.5,o-.24,1.25,.28,.05,"#a5693f");for(let l of[-.58,.58])n.box(r+l,0,o,.07,.78,.5,"#5a6470");n.box(r,.38,a+.06,.56,.07,.5,t[1]).box(r,.45,a+.34,.56,.5,.06,t[1]);for(let l of[-.22,.22])n.box(r+l,0,a+.08,.06,.38,.42,"#5a6470");e===1?n.box(r,.85,o-.05,.5,.03,.34,"#3a3f4a").box(r,.88,o-.21,.5,.34,.03,"#3a3f4a",{rx:-.15}).box(r,.91,o-.18,.44,.27,.02,"#6fd0ff",{flat:1,rx:-.15}):e===2?n.box(r-.25,.85,o,.34,.05,.28,["#e2372f","#2f9a63","#2f6fd0"][(s+i)%3]).box(r+.2,.85,o+.04,.3,.03,.24,"#fff"):n.cyl(r-.3,.85,o,.1,.22,"#7fd8ff",{top:.05,seg:12}).cyl(r+.3,.85,o-.05,.09,.2,"#ff7aa8",{top:.05,seg:12}).box(r,.85,o+.06,.28,.03,.22,"#fff")}if(e===3){n.box(5.2,0,-3.6,1.1,1.9,.8,"#fff");for(let i=0;i<3;i++)n.cyl(4.9+i*.3,1.9,-3.6,.1,.3,["#7fd8ff","#ffd43b","#7dff9a"][i],{top:.06,seg:12})}else{n.box(5.2,0,-3.8,1.1,2.2,.6,"#a5693f");for(let i=0;i<3;i++)for(let s=0;s<6;s++)n.box(4.78+s*.17,.2+i*.68,-3.5,.13,.46,.12,["#e2372f","#2f6fd0","#ffc42e","#2f9a63","#8a35d6","#fff"][(s+i*2)%6])}},bigtree(n){n.tree(0,0,2)},bushy(n){n.bush(0,0,.5)},fence(n){n.box(0,0,0,1,.5,.14,"#e9e4d6").box(0,.5,0,1.02,.07,.2,ar)}},s1=n=>1.25+n*.1,n1={sprinkler:n=>{let e=s1(n)+.11;return[[.4,e,.38],[-.2,e,.45],[.42,e,-.35]]},bowler:()=>[[-.35,.07,.74],[.74,.07,.1]],projector:()=>[[.12,.1,-.25]],gate:()=>[[-1.2,.02,1.25],[1.2,.02,1.25]]};function hp(n,e){if(n1[n])return n1[n](e);let t=[2,4,6,8,11][e-1],i=n==="hall",s={ab4:.1+t*.46,ab1:.08+(e+1)*.46,lab:.07+[1,2,2,3,4][e-1]*.5,hall:.08+[3,4,5,7,9][e-1]*.38,rasg:.08+[3,4,6,8,10][e-1]*.36}[n],r=s+.13;if(n==="ab4"){let a=.1+[1,2,3,4,6][e-1]*.46+.3,o=l=>[.65+Math.cos(l)*1.2,a,.75+Math.sin(l)*1.2];return[[-1.5,s+.4,.15],o(.15),o(1.45),[-1.45,s+.3,1.35],o(-1.1),o(2.7)]}return n==="ab1"?[[-1.3,r,.8],[-1.05,r,-.05],[.75,r-(e>0?.46:0),-.4],[-1.6,r,.2]]:n==="lab"?[[-.4,r+.05,.05],[2,r+.05,.05],[-2,r+.05,.05],[.9,r+.05,.1]]:i?[[1.02,r,.5],[-1.02,r,.5],[0,r,.5],[1.02,r,-.7],[-1.02,r,-.7]]:[[.95,r,.2],[-.95,r,.25],[.1,r,.25]]}var zf={};function fs(n,e=1,t=!1,i){let s=n+e+t+(i||"");if(!zf[s]){let r=new or;ew[n](r,e,i??t),zf[s]=r.build(),zf[s].computeBoundingBox()}return zf[s]}var fp=(n,e,t)=>fs(n,e,!1,t),us=(n,e,t)=>fs(n,Math.max(1,e),t).boundingBox.max.y,tw={red:"#e0182d",purple:"#8a35d6"},r1=(n,e,t,i,s,r,a,o,l)=>[{j:"torso",g:n,parent:-1,p:[0,l.hip,0]},{j:"head",g:e,parent:0,p:[0,l.neck,0]},{j:"aL",g:t,parent:0,p:[-l.sh,l.shY,0]},{j:"aR",g:i,parent:0,p:[l.sh,l.shY,0]},{j:"eL",g:s,parent:2,p:[0,-l.arm,0]},{j:"eR",g:r,parent:3,p:[0,-l.arm,0]},{j:"tL",g:a,parent:-1,p:[-l.leg,l.hip,0]},{j:"tR",g:a,parent:-1,p:[l.leg,l.hip,0]},{j:"kL",g:o,parent:6,p:[0,-l.thigh,0]},{j:"kR",g:o,parent:7,p:[0,-l.thigh,0]}],ai=()=>{let n=new or;return n.ink=!0,n},Hl=(n,e,t,i,s,r={})=>n.add(new ss(t,i,3,9),r.x||0,e,r.z||0,s,r),bn=(n,e=0)=>{let t=n.build();return t.translate(0,-e,0),t},kl=(n,e=14)=>new ml(n.map(([t,i])=>new xe(t,i)),e),Ft=(n,e,t,i)=>(n.scale(e,t,i),n);function qn({shirt:n,pants:e,hair:t,skin:i="#cf9465",long:s,cap:r,bag:a,tie:o,item:l,ribbon:c,marker:h,tunic:f,jacket:u,glasses:d,old:p,big:y,tail:g,band:x,sport:b,number:S,hero:_,pads:w}){let v=s?1.02:y?1.26:1.14,m=.56,M=.98,I=ai(),R=tw[c],N=.118,F=u||n,L=f?"#7a3b52":"#f3f1ec",k=new Fe(t).lerp(new Fe("#6b4a3c"),.3).getStyle();if(I.add(Ft(kl([[0,-.02],[.13,-.01],[.142,.06],[.13,.15],[.148,.27],[.165,.35],[.14,.405],[.06,.435],[0,.44]]),v*1.06,1,.8),0,.54,0,F),I.add(Ft(kl([[0,-.07],[.115,-.06],[.14,0],[.138,.07],[0,.08]]),v*1.05,1,.86),0,.55,0,e),Hl(I,.985,.045,.05,i),f||I.add(Ft(new Cn(.142,.014,5,16),v*1.05,.74,1),0,.615,0,"#2a1c18",{rx:Math.PI/2,flat:1}),f&&I.add(Ft(kl([[.2,0],[.205,.02],[.15,.24],[0,.25]],14),v,1,.78),0,.36,0,n).add(Ft(kl([[.204,0],[.206,.022]],14),v*1.01,1,.79),0,.362,0,"#ffe3f0",{flat:1}),u)I.box(0,.7,N+.004,.085,.27,.02,n,{flat:1,rx:-.06}).box(-.055,.8,N+.008,.03,.16,.02,u,{rz:-.25,flat:1}).box(.055,.8,N+.008,.03,.16,.02,u,{rz:.25,flat:1});else for(let G of[-1,1])I.box(G*.035,.925,.07,.06,.032,.03,f?"#ffe3f0":"#ffffff",{rz:G*.55,flat:1});if(S)for(let G of[-1,1])I.box(0,.7,G*(N+.004),.035,.15,.014,"#fff",{flat:1}).box(G*-.03,.82,G*(N+.004),.04,.03,.014,"#fff",{flat:1});if(_){let G=_.trim||"#ffc21f";_.cape&&(I.taper(0,.2,-.215,.56,.045,.36,.05,.76,_.cape,{rx:.1}).box(0,.235,-.262,.56,.035,.05,G,{flat:1,rx:.1}),{S:"111100111001111",A:"010101111101101",M:"101111111101101",P:"111101111100100"}[_.letter].split("").forEach((ie,ye)=>{if(+ie){let Ae=.74-(ye/3|0)*.058;I.box((1-ye%3)*.058,Ae,-.225-(.95-Ae)*.1,.06,.06,.02,G,{flat:1})}}));for(let ie of[-1,1])I.ball(ie*.2*(y?1.12:1),.915,0,.062,G,{low:1});I.box(0,.59,.135,.1,.06,.03,G,{flat:1})}if(o&&I.box(0,.7,N+.014,.04,.22,.016,o,{flat:1,rx:-.06}).box(0,.905,.085,.05,.036,.03,o,{flat:1}),a){I.add(new ss(.105,.13,4,10),0,.77,-.155,a).box(0,.67,-.265,.13,.1,.03,new Fe(a).multiplyScalar(.8).getStyle(),{flat:1});for(let G of[-.085,.085])I.box(G*v,.72,N-.002,.03,.21,.024,a,{flat:1,rx:-.08})}if(h==="lanyard"){for(let G of[-1,1])I.box(G*.035,.78,N+.012,.02,.15,.014,"#1565d8",{flat:1,rz:G*-.28});I.box(0,.66,N+.02,.09,.11,.016,"#fff",{flat:1}).box(0,.735,N+.024,.09,.03,.018,"#1565d8",{flat:1})}R&&I.box(0,.62,N+.008,.07,.36,.022,R,{flat:1,rz:-.62}).box(0,.62,-N-.004,.07,.36,.022,R,{flat:1,rz:.62});let W=ai(),$=1.155;W.add(Ft(new Vt(.158,18,14),.94,1.06,.98),0,$,0,i).add(Ft(new Vt(.1,12,8),1.05,.8,.95),0,$-.1,.045,i).ball(0,$-.03,.158,.022,i,{low:1});for(let G of[-1,1])W.ball(G*.15,$-.02,-.005,.032,i,{low:1});for(let G of[-1,1])W.add(Ft(new Vt(.034,10,8),1,1.15,.5),G*.06,$+.005,.143,"#fff",{flat:1}).add(Ft(new Vt(.021,8,8),1,1.2,.5),G*.057,$+.003,.158,"#22130c",{flat:1}).box(G*.061,$+.052,.147,.062,.016,.02,p?"#8d8d8d":"#22130c",{rz:G*(s?-.08:.12),flat:1});W.box(0,$-.088,.137,.06,.014,.02,s?"#c04462":"#7a3a2a",{flat:1});for(let G of[-1,1])W.box(G*.032,$-.083,.135,.018,.014,.02,s?"#c04462":"#7a3a2a",{flat:1,rz:G*.6});let D=(G,ie,ye,Ae)=>W.add(Ft(new Vt(G,18,10,0,7,0,ye),.98,1.04,1.04),0,$+.012,-.014,Ae,{rx:ie});if(r)D(.172,-.12,1.5,r),W.add(Ft(new vn(.13,.14,.018,16),1,1,.8),0,$+.05,.16,r,{rx:.12}).ball(0,$+.19,-.03,.02,"#fff",{low:1}).add(Ft(new Vt(.12,12,8),1.15,.8,.7),0,$-.05,-.09,t);else if(s){D(.176,-.42,1.5,t),W.add(Ft(new Vt(.125,14,10),1.12,1,.6),0,$-.04,-.095,t),g?W.ball(0,$+.07,-.2,.05,k,{low:1}).add(new ss(.055,.2,4,10),0,$-.08,-.235,t,{rx:.18}):W.add(Ft(new ss(.095,.07,4,12),1.2,1,.55),0,$-.125,-.12,t).add(Ft(new ss(.03,.1,3,8),1,1,.7),.045,$-.1,-.168,k,{flat:1}),W.add(new Cn(.176,.019,6,24,Math.PI),0,$+.01,-.01,x||"#ffc42e",{rx:-.22,flat:1});for(let G of[-1,1])W.add(Ft(new ss(.032,.13,3,8),1,1,1.3),G*.148,$-.07,.02,t,{rz:G*.06}).ball(G*.155,$-.1,.03,.016,Yn,{low:1,flat:1});W.add(Ft(new Vt(.09,12,8),1.2,.32,.7),.035,$+.135,.062,t,{rx:.5,rz:-.3}),W.add(Ft(new Vt(.09,12,6),1.15,.5,1.2),-.03,$+.155,-.05,t,{rx:-.25})}else if(D(.17,-.36,p?1.25:1.42,t),W.add(Ft(new Vt(.12,12,8),1.2,.85,.62),0,$-.03,-.09,t),!p){for(let[G,ie,ye,Ae]of[[-.075,.092,.042,.5],[-.01,.112,.05,.25],[.07,.095,.044,-.2]])W.add(Ft(new Vt(ye,10,8),1.25,.72,1),G,$+.128,ie,t,{rz:Ae,rx:.4});W.add(Ft(new Vt(.09,12,6),1.2,.5,1.15),.03,$+.152,-.03,t,{rz:-.12}).add(Ft(new Vt(.06,10,8),1.2,.6,1),-.06,$+.15,-.06,t,{rz:.3})}if(_){if(_.spikes)for(let[G,ie,ye,Ae]of[[-.09,.06,.5,.13],[-.03,.09,.18,.17],[.04,.085,-.15,.16],[.1,.05,-.5,.12],[0,-.02,0,.15],[-.07,-.06,.35,.12],[.07,-.06,-.35,.12]])W.add(new Ga(.052,Ae,7),G,$+.2,ie,_.spikes===1?t:_.spikes,{rz:ye,rx:.25});if(_.band&&W.add(new Cn(.163,.02,6,24),0,$+.088,-.004,_.band,{rx:Math.PI/2-.12,flat:1}).box(0,$+.108,.165,.06,.05,.02,"#ffc21f",{flat:1}),_.shades){for(let G of[-1,1])W.box(G*.058,$-.028,.172,.1,.058,.016,"#12141c",{flat:1}).box(G*.04,$+.004,.182,.03,.012,.006,"#7fdcff",{flat:1,rz:.5});W.box(0,$+.014,.172,.2,.012,.018,"#ffc21f",{flat:1})}if(_.visor&&W.box(0,$-.022,.166,.25,.07,.03,_.visor,{flat:1}).box(-.05,$-.008,.183,.07,.014,.006,"#ffffff",{flat:1}),_.phones){W.add(new Cn(.19,.018,6,20,Math.PI),0,$+.02,0,"#22262e",{flat:1});for(let G of[-1,1])W.cyl(G*.185,$-.055,0,.055,.05,_.phones,{rz:Math.PI/2,seg:12})}if(_.crown)for(let G=0;G<5;G++){let ie=(G-2)*.42;W.add(new Ga(.03,.1,5),Math.sin(ie)*.15,$+.16,Math.cos(ie)*.13,"#ffc21f")}}if(p&&W.add(Ft(new Vt(.05,10,6),1.1,.3,.5),0,$-.066,.145,"#dcdcdc",{flat:1}),d){for(let G of[-1,1])W.add(new Cn(.04,.009,6,14),G*.058,$+.003,.164,"#1d2230",{flat:1});W.box(0,$+.001,.17,.04,.01,.01,"#1d2230",{flat:1})}let H=y?1.42:s?1.16:1.3,X=(G,ie,ye)=>kl([[0,.012],[G*.75,.005],[G,-.03],[(G+ie)/2,-ye*.55],[ie,-ye],[0,-ye-.012]].reverse(),10),K=()=>{let G=ai();return G.add(X(.058*H,.045*H,.2),0,.012,0,b==="hoop"?i:F),b==="hoop"&&G.ball(0,-.012,0,.062*H,F,{low:1}),R&&G.cyl(0,-.12,0,.056*H,.05,R,{seg:12,flat:1}),G},oe=G=>{let ie=ai();return ie.add(X(.043*H,.032*H,.17),0,.008,0,u||i).add(Ft(new Vt(.06,10,8),.9,1.08,1),0,-.2,.008,i),G==="bat"&&ie.cyl(0,-.42,.03,.022,.24,"#2a2320",{seg:8}).box(0,-.98,.03,.13,.58,.055,"#e6bf80").box(0,-.62,.06,.1,.08,.01,"#d63c3c",{flat:1}),G==="shield"&&ie.cyl(0,-.2,.1,.26,.05,"#1c4fd6",{rx:Math.PI/2,seg:20}).cyl(0,-.2,.135,.2,.03,"#e9f1ff",{rx:Math.PI/2,seg:20,flat:1}).cyl(0,-.2,.155,.1,.03,"#ffc21f",{rx:Math.PI/2,seg:16,flat:1}),G==="staff"&&ie.box(0,-.5,.045,.032,.95,.032,"#ffc21f").ball(0,.5,.045,.09,"#7dff9a",{flat:1}).add(new Cn(.12,.018,6,18),0,.5,.045,"#ffffff",{flat:1}),G==="pen"&&ie.box(0,-.32,.05,.035,.26,.035,"#ffc42e",{rx:-.9}).box(0,-.33,.165,.024,.045,.024,"#222",{flat:1,rx:-.9}),G==="phone"&&ie.box(0,-.28,.045,.075,.14,.02,"#15181d").box(0,-.272,.058,.06,.12,.008,"#7fd4ff",{flat:1}),G==="chalk"&&ie.box(0,-.27,.045,.03,.1,.03,"#fff"),G==="whistle"&&ie.box(0,-.24,.06,.2,.016,.27,"#8a5a33").box(0,-.224,.06,.17,.008,.23,"#fff",{flat:1}),G==="flag"&&ie.box(0,-.4,.045,.026,1.35,.026,"#e8e2d2").box(0,.56,.26,.02,.36,.44,Yn).box(0,.68,.26,.024,.1,.44,"#1f9e4a",{flat:1}),ie},Te=ai().add(X(.078*H,.056*H,.26),0,.01,0,e),Ye=ai().add(X(.057*H,.042*H,.23),0,.008,0,b?i:e);return b&&(Ye.cyl(0,-.225,0,.05*H,b==="foot"?.15:.07,b==="foot"?n:"#ffffff",{top:.056*H,seg:10}),Te.cyl(0,-.2,0,.088*H,.13,e,{top:.08*H,seg:10})),Ye.add(Ft(new Vt(.084,12,8),.86,.72,1.42),0,-.25,.036,L).box(0,-.306,.036,.128,.026,.22,f?"#4d2434":"#3b3f48",{flat:1}),w&&Ye.box(0,-.21,.06,.13,.25,.05,"#ffffff").box(0,-.1,.09,.12,.02,.02,"#2f6fd0",{flat:1}),r1(bn(I,m),bn(W,M),bn(K()),bn(K()),bn(oe()),bn(oe(l)),bn(Te),bn(Ye),{hip:m,neck:M-m,sh:.182*v,shY:.9-m,arm:.2,leg:.088,thigh:.26})}var nw={},iw=n=>{let e=n?"#f5b921":"#e4e0d4",t="#ff8a1f",i=ai();i.taper(0,.5,0,.56,.42,.84,.54,.62,e).box(0,.42,0,.42,.14,.36,"#22282e").box(0,.54,.255,.56,.5,.05,"#0b7f8c",{rx:.1}).box(.02,.7,.3,.24,.17,.04,"#c3cbd0",{rx:.1}).box(-.2,.58,.285,.12,.12,.05,"#1c1f24",{flat:1,rx:.1}).box(.22,.58,.285,.1,.1,.05,"#1c1f24",{flat:1,rx:.1});for(let h=0;h<7;h++)i.box(-.24+h*.08,.98,.325,.045,.05,.04,"#16181c",{flat:1});i.box(-.2,.78,.31,.05,.05,.03,"#4cff6a",{flat:1}).box(-.2,.88,.32,.05,.05,.03,"#ff4b3a",{flat:1}).box(0,.55,-.34,.54,.5,.2,"#33404a").box(0,.68,-.45,.38,.1,.03,t,{flat:1});for(let h of[-.17,.17])i.cyl(h,1.02,-.34,.05,.26,"#444c52",{seg:10});for(let h of[-1,1])i.ball(h*.46,1.02,0,.2,t);let r=ai();r.cyl(0,1.1,0,.11,.1,"#444").box(0,1.18,.02,.56,.3,.38,e).box(0,1.44,-.02,.4,.05,.28,t);for(let h of[-.14,.14])r.cyl(h,1.27,.23,.11,.1,"#d5dbde",{rx:Math.PI/2,seg:16}).cyl(h,1.27,.28,.075,.05,"#22e6ff",{rx:Math.PI/2,seg:16,flat:1});r.cyl(.2,1.48,0,.02,.26,"#777",{seg:6}).ball(.2,1.77,0,.06,"#ff4b3a",{low:1}).box(0,1.2,.215,.3,.03,.02,"#1c1f24",{flat:1});let a=()=>Hl(ai(),-.12,.09,.16,"#6d7a83"),o=()=>Hl(ai(),-.06,.11,.1,"#33404a").box(0,-.42,.02,.34,.28,.36,e).box(0,-.35,.02,.36,.08,.38,t,{flat:1}).box(-.1,-.5,.12,.1,.12,.14,"#33404a").box(.1,-.5,.12,.1,.12,.14,"#33404a"),l=Hl(ai(),-.08,.11,.08,"#33404a"),c=Hl(ai(),-.03,.1,.06,"#6d7a83").box(0,-.21,.05,.3,.15,.48,"#22282e").box(0,-.15,.29,.24,.08,.03,t,{flat:1});return r1(bn(i,.42),bn(r,1.1),bn(a()),bn(a()),bn(o()),bn(o()),bn(l),bn(c),{hip:.42,neck:.68,sh:.5,shY:.56,arm:.27,leg:.19,thigh:.2})},sw=n=>{let e=ai(),t=n?"#f5b921":"#f3f5f5";e.box(0,-.09,0,.36,.17,.48,t).box(0,.07,0,.24,.04,.3,"#0b7f8c").box(0,.1,0,.1,.03,.1,"#1c1f24",{flat:1}).ball(0,-.1,.23,.1,"#1f8fbf").ball(0,-.1,.3,.05,"#ff3b30",{low:1,flat:1}).box(0,-.27,-.02,.2,.14,.2,"#ff8a1f").box(0,.02,0,1.02,.06,.09,Wr,{ry:.78}).box(0,.02,0,1.02,.06,.09,Wr,{ry:-.78});for(let s of[-.36,.36])e.box(s,-.08,.36,.07,.08,.07,"#4cff6a",{flat:1}).box(s,-.08,-.36,.07,.08,.07,"#ff4b3a",{flat:1}),e.box(s*.5,-.33,0,.03,.22,.03,Wr).box(s*.5,-.35,0,.04,.03,.42,Wr);let i=new or().box(0,0,0,.56,.02,.06,"#8fa0a8",{flat:1}).box(0,0,0,.06,.02,.56,"#8fa0a8",{flat:1}).build();return[{j:"fly",g:bn(e),parent:-1,p:[0,0,0]},...[[-.36,-.36],[.36,-.36],[-.36,.36],[.36,.36]].map(([s,r],a)=>({j:a%3?"spin":"spun",g:i,parent:0,p:[s,.09,r]}))]},hs="#3a261b",i1={student_m:[{big:1,shirt:"#12b886",pants:"#28488c",hair:hs,bag:"#e2577d"},{shirt:"#f2efe4",jacket:"#174f8f",pants:"#22262e",bag:"#22262e"}],student_f:[{shirt:"#ec5a9a",pants:"#f0e3ee",hair:"#4a2d1e",long:1,tail:1,tunic:1,item:"pen"},{shirt:"#a3216a",pants:"#2b2036",bag:"#ffc42e"}],associate:[{big:1,shirt:"#f6f5ee",pants:"#2a2f3a",hair:hs},{shirt:"#ffe9ea",cap:"#d9283a"}],ta:[{shirt:"#dfe6f5",pants:"#3a3550",hair:"#4a2d1e",glasses:1,item:"chalk"},{jacket:"#4a3b78"}],cr:[{shirt:"#ffb21f",pants:"#22335c",hair:hs,item:"phone",bag:"#22335c"},{shirt:"#ff8a1f",tie:"#22335c"}],antor:[{hero:{cape:"#0f8f86",letter:"A",trim:"#7dffe6",visor:"#22e6d0",phones:"#22d3b8",spikes:1},shirt:"#22d3b8",jacket:"#233043",pants:"#1a2230",hair:"#17100c",item:"phone"}],mishal:[{hero:{cape:"#ffffff",letter:"M",trim:"#ff6a00",band:"#ffffff",spikes:"#3a1c0e"},shirt:"#ff7a1a",pants:"#ffffff",hair:"#3a1c0e",sport:"foot",number:1}],sohan:[{big:1,hero:{cape:"#1c4fd6",letter:"S",trim:"#e9f1ff",band:"#1c4fd6"},shirt:"#8fa6bf",jacket:"#5d7390",pants:"#26385a",hair:"#120c0a",item:"shield"}],mysha:[{long:1,band:"#ff6fb5",hero:{cape:"#ff5fae",letter:"M",trim:"#ffffff",crown:1},shirt:"#ffb3d9",jacket:"#ffffff",pants:"#7a2f8f",hair:"#2a1410",item:"staff"}],protoy:[{hero:{cape:"#6a1fd0",letter:"P",trim:"#ffe14a",visor:"#ffe14a",spikes:"#8f5bff"},shirt:"#ffe14a",jacket:"#3b1a78",pants:"#1d1238",hair:"#22123f"}],shadman:[{big:1,hero:{cape:"#d81f2f",letter:"S",band:"#d81f2f",spikes:1,shades:1},shirt:"#f4f4f4",jacket:"#1c1f2e",pants:"#1c1f2e",hair:"#1d130e"}],captain:[{big:1,shirt:"#2375c9",pants:"#22262e",hair:hs,tie:Yn,item:"flag"}],faculty:[{shirt:"#fff",jacket:"#6d4a2f",pants:"#4a3a2c",hair:"#c9c9c9",tie:"#9c1c2e",glasses:1,old:1,item:"whistle"}]},lr=(n,e=1)=>e>1&&Mt[n].tiers.length>1?n+e:n,Bf={s0:()=>qn({shirt:"#ff5a36",pants:"#2c4f94",hair:hs,bag:"#444"}),s1:()=>qn({shirt:"#e8368f",pants:"#3b4a8c",hair:"#432618",long:1,band:"#ffd43b"}),s2:()=>qn({shirt:"#2f9bff",pants:"#343a4a",hair:hs}),s3:()=>qn({shirt:"#ffb81c",pants:"#6a3fa0",hair:"#432618",long:1,band:"#ff4d6d",bag:"#2375c9"}),guard:()=>qn({big:1,shirt:"#3f74b8",pants:"#1d2740",cap:"#1d2740",hair:"#241812",tie:"#1d2740"}),vendor:()=>qn({big:1,shirt:"#ffffff",jacket:"#1f9e6d",pants:"#5a3a86",cap:"#f4ead2",hair:"#241812"}),batsman:()=>qn({big:1,shirt:"#f7f5ee",pants:"#f7f5ee",cap:"#1f4fb0",hair:"#241812",item:"bat",pads:1}),foot0:()=>qn({shirt:"#ffcc1a",pants:"#1f9e4a",hair:hs,sport:"foot",number:1}),foot1:()=>qn({shirt:"#ee2f3c",pants:"#ffffff",hair:"#241812",sport:"foot",number:1}),keep0:()=>qn({big:1,shirt:"#2fd0c8",pants:"#22262e",hair:hs,sport:"foot",number:1}),keep1:()=>qn({big:1,shirt:"#a35bff",pants:"#22262e",hair:hs,sport:"foot",number:1}),hoop0:()=>qn({big:1,shirt:"#1f6bff",pants:"#1f6bff",hair:"#241812",sport:"hoop",number:1}),hoop1:()=>qn({big:1,shirt:"#ff7a1a",pants:"#ff7a1a",hair:hs,sport:"hoop",number:1})};for(let n in Mt)Mt[n].tiers.forEach((e,t)=>Bf[lr(n,t+1)]=()=>n==="robot"?iw(e.marker):n==="drone"?sw(e.marker):qn({...i1[n][0],...t?i1[n][1]:{},ribbon:Mt[n].ribbon,marker:e.marker}));function up(n){return nw[n]||=Bf[n]()}var Ee=Ue.GRID,Ot=Ee/2,Xf=11,qf=Ee+Xf*2,Hn=z,ql=matchMedia("(prefers-reduced-motion: reduce)").matches,fn=new Fl({canvas:document.getElementById("view"),antialias:!0,powerPreference:"high-performance"});fn.toneMapping=ja;fn.toneMappingExposure=1;fn.shadowMap.enabled=!0;fn.shadowMap.type=Or;fn.shadowMap.autoUpdate=!1;var it=new Nr;it.background=new Fe("#a9d8ee");it.fog=new el("#a9d8ee",95,190);var Vi=new Rn(26,1,5,260);{let n=new Nr,e=new Vt(10,24,16),t=e.attributes.position,i=new Float32Array(t.count*3),s=new Fe("#5f9a54"),r=new Fe("#ffffff"),a=new Fe("#4a9be0"),o=new Fe;for(let c=0;c<t.count;c++){let h=t.getY(c)/10;h<0?o.copy(s):h<.3?o.copy(r):o.lerpColors(r,a,(h-.3)/.7),o.toArray(i,c*3)}e.setAttribute("color",new an(i,3)),n.add(new tt(e,new pn({vertexColors:!0,side:mn})));let l=new no(fn);it.environment=l.fromScene(n,.03).texture,it.environmentIntensity=.35,l.dispose()}it.add(new Xa("#dcecff","#8f9a78",1.5));var Wi=new qa("#fff0d2",2.7);Wi.position.set(Ot-20,31.8,Ot+17.6);Wi.target.position.set(Ot,0,Ot);it.add(Wi,Wi.target);Wi.castShadow=!0;var Cp=Math.min(innerWidth,innerHeight)<600;Wi.shadow.mapSize.setScalar(Cp?2048:4096);Object.assign(Wi.shadow.camera,{left:-Ee*.97,right:Ee*.97,top:Ee*.91,bottom:-Ee*.91,near:1,far:100});Wi.shadow.bias=-4e-4;Wi.shadow.normalBias=.035;Wi.shadow.radius=3.5;Wi.shadow.intensity=.72;var ta=new Bn({vertexColors:!0,roughness:.82}),Ip=new Bn({vertexColors:!0,roughness:.12,metalness:.35,envMapIntensity:3}),Pp=ta.clone(),Lp=Ip.clone();Pp.emissive.set("#ff5a3c");Lp.emissive.set("#ff5a3c");Pp.emissiveIntensity=Lp.emissiveIntensity=.35;var ds={uPx:{value:2},uRes:{value:new xe(1,1)},uT:{value:0}},h1=n=>new ii({side:mn,uniforms:ds,vertexShader:`attribute vec3 aO; attribute vec3 color; varying vec3 vK; uniform float uPx, uT; uniform vec2 uRes; void main() { vK = color; vec3 q = position; vec4 p = vec4(q, 1.), n = vec4(aO, 0.);
  #ifdef USE_INSTANCING
  ${n?"float s = max(0., q.y - .6) * .035; p.x += sin(uT * 1.3 + instanceMatrix[3].x + instanceMatrix[3].z) * s; p.z += cos(uT * 1.1 + instanceMatrix[3].z) * s;":""} p = instanceMatrix * p; n = instanceMatrix * n;
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * p; vec2 d = (projectionMatrix * modelViewMatrix * n).xy * uRes; float l = length(d); if (l > .0001) gl_Position.xy += d / l * min(1., length(aO)) * uPx * 2. / uRes * gl_Position.w; }`,fragmentShader:"varying vec3 vK; void main() { gl_FragColor = vec4(sqrt(vK * .1 + vec3(.004, .004, .008)), 1.); }"}),ea=h1(!1),rw=h1(!0),Yl=[ta,Ip],aw=[Pp,Lp],xp=new Bn({vertexColors:!0,transparent:!0,opacity:.8}),a1=new Bn({color:"#ff5b4a",transparent:!0,opacity:.75}),Np=(n,e=n)=>{let t=document.createElement("canvas");return t.width=n,t.height=e,t};{let n=Np(1024),e=n.getContext("2d"),t=ys(9),i=1024,s=(o,l,c,h)=>{for(let f of[0,i,-i])for(let u of[0,i,-i])o+f>-c&&o+f<i+c&&l+u>-c&&l+u<i+c&&h(o+f,l+u)};e.fillStyle="#8cc34e",e.fillRect(0,0,i,i);for(let o=0;o<46;o++){let l=110+t()*190;s(t()*i,t()*i,l,(c,h)=>{let f=e.createRadialGradient(c,h,0,c,h,l);f.addColorStop(0,o%2?"rgba(166,214,100,.3)":"rgba(112,170,62,.22)"),f.addColorStop(1,"rgba(0,0,0,0)"),e.fillStyle=f,e.fillRect(c-l,h-l,l*2,l*2)})}e.lineCap="round";for(let o=0;o<520;o++){let l=t()*i,c=t()*i,h=2+(t()*3|0);e.strokeStyle=o%2?"rgba(88,140,46,.3)":"rgba(168,212,104,.26)",e.lineWidth=1.8;for(let f=0;f<h;f++){let u=l+(t()-.5)*18,d=c+(t()-.5)*8,p=5+t()*6,y=(t()-.5)*4;s(u,d,14,(g,x)=>{e.beginPath(),e.moveTo(g,x),e.lineTo(g+y,x-p),e.stroke()})}}let r=new js(n);r.colorSpace=_n,r.wrapS=r.wrapT=Na,r.repeat.setScalar(38),r.anisotropy=8;let a=new tt(new vi(420,420),new Bn({map:r,roughness:1}));a.rotation.x=-Math.PI/2,a.position.set(Ot,0,Ot),a.receiveShadow=!0,it.add(a)}var $r=Cp?1792:3072,f1=Np($r),le=f1.getContext("2d"),Jf=new js(f1);Jf.colorSpace=_n;Jf.anisotropy=fn.capabilities.getMaxAnisotropy();{let n=new tt(new vi(qf,qf),new Bn({map:Jf,transparent:!0,roughness:.95,depthWrite:!1}));n.rotation.x=-Math.PI/2,n.position.set(Ot,.015,Ot),n.receiveShadow=!0,n.renderOrder=-1,it.add(n)}var Gi=Ee+7.5,o1=4.6;function l1(n,e){let t=n(-o1),i=n(Ee+o1),s=3*e;le.moveTo(t,n(Gi)),le.lineTo(t,t+s),le.arcTo(t,t,t+s,t,s),le.lineTo(i-s,t),le.arcTo(i,t,i,t+s,s),le.lineTo(i,n(Gi))}var Hi=[];function Kf(n,e=!0){let t=n.filter(_=>_.type!=="wall"),i=Ee*Ee,s=new Uint8Array(i),r=new Uint8Array(i),a=(_,w)=>_>=0&&w>=0&&_<Ee&&w<Ee?w*Ee+_:-1;for(let _ of n){let w=Ue.buildings[_.type];for(let v=_.x;v<_.x+w.w;v++)for(let m=_.y;m<_.y+w.d;m++)s[m*Ee+v]=_.type==="wall"||_.type==="gate"&&(v-_.x===1||v-_.x===5)?2:1}for(let _ of t){let w=Ue.buildings[_.type];if(!w.def)for(let v=_.x-1;v<=_.x+w.w;v++)for(let m=_.y-1;m<=_.y+w.d;m++){let M=a(v,m);M>=0&&!s[M]&&(r[M]=1)}}let o=(_,w)=>{let v=new Int32Array(i).fill(-2),m=_.slice();m.forEach(M=>v[M]=-1);for(let M=0;M<m.length;M++){let I=m[M];if(w(I)){for(let F=I;F>=0;F=v[F])r[F]=1;return}let R=I%Ee,N=I/Ee|0;for(let[F,L]of[[1,0],[-1,0],[0,1],[0,-1]]){let k=a(R+F,N+L);k>=0&&v[k]===-2&&s[k]!==1&&(v[k]=I,m.push(k))}}},l=t.find(_=>_.type==="ab4");if(l){let _=()=>{let v=new Set,m=[a(l.x-1,l.y-1)];for(v.add(m[0]);m.length;){let M=m.pop(),I=M%Ee,R=M/Ee|0;for(let[N,F]of[[1,0],[-1,0],[0,1],[0,-1]]){let L=a(I+N,R+F);L>=0&&r[L]&&!v.has(L)&&(v.add(L),m.push(L))}}return v},w=n.find(v=>v.type==="gate"&&v.y>l.y);if(e&&w){let v=a(Ot|0,Ee-1),m=F=>F>=0&&!s[F],M=w.y+2;for(let F of[1,5])for(let L=w.y-1;L<=M;L++){let k=a(w.x+F,L);k>=0&&s[k]!==1&&(r[k]=1)}for(let F of[w.y-1,M]){let L=[1,2,3,4,5].map(k=>a(w.x+k,F));L.every(m)&&L.forEach(k=>r[k]=1)}let I=a(w.x+1,M),R=a(w.x+1,w.y-1),N=_();m(v)&&m(I)&&o([v],F=>F===I),m(R)&&!N.has(R)&&o([R],F=>N.has(F)&&F!==R)}else if(e){let v=a(Ot|0,Ee-1);if(!s[v]){let m=_();o([v],M=>m.has(M))}}for(let v of t){if(Ue.buildings[v.type].def)continue;let m=_(),M=[a(v.x-1,v.y-1),a(v.x,v.y-1),a(v.x-1,v.y)].find(I=>I>=0&&r[I]);M!==void 0&&!m.has(M)&&o([M],I=>m.has(I))}}Hi=[];for(let _=0;_<i;_++)r[_]&&Hi.push(_);let c=$r/qf,h=_=>(_+Xf)*c;le.clearRect(0,0,$r,$r),le.lineCap=le.lineJoin="round";let f=(_,w)=>{le.strokeStyle=w,le.lineWidth=_*c,le.beginPath(),le.moveTo(0,h(Gi)),le.lineTo($r,h(Gi)),l1(h,c),e&&(le.moveTo(h((Ot|0)+.5),h(Ee-.5)),le.lineTo(h((Ot|0)+.5),h(Gi))),le.stroke()},u=(_,w)=>_>=0&&w>=0&&_<Ee&&w<Ee&&r[w*Ee+_],d=(_,w)=>{le.strokeStyle=w,le.lineWidth=_*c,le.beginPath();for(let m of Hi){let M=m%Ee,I=m/Ee|0,R=h(M+.5),N=h(I+.5);le.moveTo(R,N),le.lineTo(R+.01,N),u(M+1,I)&&(le.moveTo(R,N),le.lineTo(h(M+1.5),N)),u(M,I+1)&&(le.moveTo(R,N),le.lineTo(R,h(I+1.5)))}le.stroke(),le.fillStyle=w;let v=(1-_)/2;for(let m of Hi){let M=m%Ee,I=m/Ee|0;u(M+1,I)&&u(M,I+1)&&u(M+1,I+1)&&le.fillRect(h(M+v),h(I+v),(2-2*v)*c,(2-2*v)*c)}},p=[];for(let _=0;_<Ee;_++)for(let w=0;w<Ee;w++)if(!u(_,w))for(let v of[-1,1])for(let m of[-1,1])u(_-v,w)&&u(_,w-m)&&u(_-v,w-m)&&p.push([_+.5-v*.5,w+.5-m*.5,v,m]);let y=(_,w,v)=>{f(v,w),d(_,w);let m=(1-_)/2,M=.3;le.fillStyle=w;for(let[I,R,N,F]of p){let L=h(I-m*N),k=h(R-m*F);le.beginPath(),le.moveTo(L,k),le.lineTo(h(I+M*N),k),le.arcTo(L,k,L,h(R+M*F),(M+m)*c),le.closePath(),le.fill()}},g="#545a63";y(1.12,"rgba(48,78,26,.28)",3.3),y(1.01,"#a9a79c",3.05),y(.985,"#dedbd0",3.02),y(.885,"#3f444c",2.88),y(.86,g,2.84);let x=ys(5);for(let _ of Hi){let w=h(_%Ee+.5),v=h((_/Ee|0)+.5);for(let m=0;m<3;m++)le.fillStyle=x()>.5?"rgba(20,14,32,.16)":"rgba(120,108,140,.1)",le.beginPath(),le.ellipse(w+(x()-.5)*.5*c,v+(x()-.5)*.5*c,(.06+x()*.14)*c,(.03+x()*.07)*c,x()*3,0,7),le.fill()}le.strokeStyle="#efe9da",le.lineCap="butt",le.lineWidth=.07*c,le.setLineDash([.4*c,.32*c]),le.beginPath(),le.moveTo(0,h(Gi)),le.lineTo($r,h(Gi)),l1(h,c),le.stroke(),le.setLineDash([]),le.lineWidth=.042*c;let b=(_,w)=>!!u(_+1,w)+!!u(_-1,w)+!!u(_,w+1)+!!u(_,w-1),S="rgba(232,228,222,.88)";for(let _ of Hi){let w=_%Ee,v=_/Ee|0,m=u(w+1,v)&&u(w-1,v),M=u(w,v+1)&&u(w,v-1),I=h(w+.5),R=h(v+.5),N=b(w,v);if(le.fillStyle=le.strokeStyle=S,N===4&&![[1,1],[1,-1],[-1,1],[-1,-1]].some(([L,k])=>u(w+L,v+k))){le.save(),le.beginPath(),le.rect(I-.36*c,R-.36*c,.72*c,.72*c),le.clip(),le.lineWidth=.05*c,le.strokeRect(I-.34*c,R-.34*c,.68*c,.68*c),le.beginPath();for(let L=-4;L<=4;L++)le.moveTo(I+(L*.17-.36)*c,R+.36*c),le.lineTo(I+(L*.17+.36)*c,R-.36*c);le.stroke(),le.restore();continue}if(N!==2)continue;if(m?b(w+1,v)>2||b(w-1,v)>2:M&&(b(w,v+1)>2||b(w,v-1)>2))for(let L=-2;L<=2;L++)m?le.fillRect(I-.17*c,R+(L*.15-.045)*c,.34*c,.09*c):le.fillRect(I+(L*.15-.045)*c,R-.17*c,.09*c,.34*c);else if(m||M){le.beginPath();for(let L of[-.25,.25])m?(le.moveTo(I+(L-.13)*c,R),le.lineTo(I+(L+.13)*c,R)):(le.moveTo(I,R+(L-.13)*c),le.lineTo(I,R+(L+.13)*c));le.stroke()}}for(let _ of n){let w=Ue.buildings[_.type],v=h(_.x),m=h(_.y),M=w.w*c,I=w.d*c;if(_.type==="wall"){le.fillStyle="rgba(60,50,30,.3)",le.fillRect(v-2,m-2,M+4,I+4);continue}if(_.type!=="gate"){le.fillStyle="#8f8b7e",le.beginPath(),le.roundRect(v-.02*c,m-.02*c,M+.04*c,I+.04*c,.24*c),le.fill(),le.fillStyle="#e4dfd0",le.beginPath(),le.roundRect(v+.02*c,m+.02*c,M-.04*c,I-.04*c,.22*c),le.fill(),le.strokeStyle="rgba(120,112,96,.28)",le.lineWidth=2,le.beginPath();for(let R=.5;R<w.w;R+=.5)le.moveTo(v+R*c,m+4),le.lineTo(v+R*c,m+I-4);for(let R=.5;R<w.d;R+=.5)le.moveTo(v+4,m+R*c),le.lineTo(v+M-4,m+R*c);le.stroke()}}lw((_,w)=>!u(_,w)&&!s[w*Ee+_]),Jf.needsUpdate=!0}var u1={value:0},d1=ta.clone();d1.onBeforeCompile=n=>{n.uniforms.uT=u1,n.vertexShader=`uniform float uT;
`+n.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
#ifdef USE_INSTANCING
 float sway = max(0., position.y - .6) * .035; transformed.x += sin(uT * 1.3 + instanceMatrix[3].x + instanceMatrix[3].z) * sway; transformed.z += cos(uT * 1.1 + instanceMatrix[3].z) * sway;
#endif`)};var wi=new mt,AE=new mt,Ds=new Vn,Us=new Hn,Fs=new Hn,jf=new Hn(0,1,0),ow=new Hn(1,0,0),Ls=new Fe;function Bi(n,e,t=1){let i=new Ui(fs(n,t),d1,e.length);return e.forEach(([s,r,a,o,l=0],c)=>i.setMatrixAt(c,wi.compose(Us.set(s,l,r),Ds.setFromAxisAngle(jf,o),Fs.setScalar(a)))),i.castShadow=i.receiveShadow=!0,i.frustumCulled=!1,it.add(i),(n!=="bigtree"||!Cp)&&p1(i,rw),i}function p1(n,e=ea){let t=new Ui(n.geometry,e,n.instanceMatrix.count);return t.instanceMatrix=n.instanceMatrix,t.frustumCulled=!1,t.count=n.count,it.add(t),t}var dp=null;function lw(n){if(!dp){let e=ys(41);dp=Object.entries({rocks:12,bushy:26,tuft:90}).map(([i,s])=>{let r=Array.from({length:s},()=>[1+e()*(Ee-2),1+e()*(Ee-2),i==="bushy"?.32+e()*.3:.65+e()*.6,e()*6]),a=Bi(i,r);return{t:i,spots:r,m:a}})}for(let{t:e,spots:t,m:i}of dp)t.forEach(([s,r,a,o],l)=>{let c=e==="tuft"?.25:.7,h=[[-c,-c],[c,-c],[-c,c],[c,c]].every(([f,u])=>{let d=s+f|0,p=r+u|0;return d>=0&&p>=0&&d<Ee&&p<Ee&&n(d,p)});if(h&&e!=="tuft"){let f=$r/qf,u=(s+Xf)*f,d=(r+Xf)*f,p=le.createRadialGradient(u,d,0,u,d,.75*a*f);p.addColorStop(0,"rgba(74,112,40,.45)"),p.addColorStop(.6,"rgba(84,126,46,.25)"),p.addColorStop(1,"rgba(90,130,50,0)"),le.fillStyle=p,le.fillRect(u-f,d-f,2*f,2*f)}i.setMatrixAt(l,wi.compose(Us.set(s,0,r),Ds.setFromAxisAngle(jf,o),Fs.setScalar(h?a:0)))}),i.instanceMatrix.needsUpdate=!0;dr()}{let n=ys(77),e=[],t=[],i=[],s=-20.5,r=32,a=(u,d)=>((u-s)/12)**2+((d-r)/12.6)**2<1.1;for(let u=0;u<=Ee/2.5;u++)Math.abs(u*2.5-.5-Ot)>3&&e.push([u*2.5-.5,Ee+2.1+u%2*.4,.95+n()*.3,n()*6]);for(let u=0;u<Ee/2.5;u++)e.push([Ee+1.9+u%2*.4,u*2.5,.95+n()*.35,n()*6]);let o=[];for(let u=0;u<17;u++)for(let d of[0,1]){let p=-13+u*3.7+d*1.7,y=10.2+d*4+n()*.8,g=.8+d*.42+n()*.22;p<Ee+6&&o.push([p,-y,g,(n()-.5)*.5]),p<17&&p>-9&&o.push([-y,p,g,Math.PI/2+(n()-.5)*.5])}for(let[u,d,p]of o)for(let y=0;y<2;y++)t.push([u+(n()-.5)*2.4,d+(n()-.5)*1.8,.55+n()*.4,n()*6,4.2*p]);Bi("cliff",o);for(let u=0;u<560;u++){let d=n()*6.283,p=24+Math.pow(n(),.7)*75,y=Ot+Math.cos(d)*p*1.15,g=Ot+Math.sin(d)*p;y>-7.5&&g>-7.5&&g<Ee+5||y>Ee+4&&g<Ee+12||Math.abs(g-Gi)<3.2||a(y,g)||g<-7&&g>-17||y<-7&&y>-17&&g<19||g>Gi&&g<Gi+14&&u%3||(u%5?t:i).push([y,g,.75+n()*.75,n()*6])}for(let u=0;u<40;u++){let d=u%2;i.push(d?[n()*Ee,-1.6-n()*.7,.4+n()*.4,n()*6]:[-1.6-n()*.7,n()*Ee,.4+n()*.4,n()*6])}let l=u=>Math.sin(u*.23)*1.1+Math.sin(u*.61)*.4,c=(u,d,p,y,g)=>{let x=new Dr;x.moveTo(170,100);for(let S=-100;S<=36;S+=2)x[S===-100?"moveTo":"lineTo"](u+l(S)*d,-S);x.quadraticCurveTo(u+1,-(43-(u-Ee)*.1),170,-(44-(u-Ee)*.3)),x.lineTo(170,100);let b=new tt(new $a(x),new Bn({color:p,roughness:g,metalness:g<.5?.1:0,envMapIntensity:g<.5?2.4:1}));b.rotation.x=-Math.PI/2,b.position.y=y,b.receiveShadow=!0,it.add(b)};c(Ee+7,.35,"#c9a254",.011,1),c(Ee+7.35,.35,"#f0d196",.018,1),c(Ee+15.2,1,"#d9b873",.025,.9),c(Ee+16,1,"#f4fbf6",.032,.8),c(Ee+16.5,1.05,"#5cc7cf",.04,.2),c(Ee+20,1.3,"#2b9fc0",.048,.16),c(Ee+27,1.6,"#1b7ea8",.056,.16);for(let u=1;u<=4;u++)Bi("parasol",Array.from({length:6},(d,p)=>[Ee+9.4+n()*4.4,-4+p*6.6+u*1.6,1+n()*.25,n()*6]),u);for(let u=0;u<9;u++)e.push([Ee+8.3+n()*1.2,-6+u*5+n()*2,1+n()*.4,n()*6]);Bi("hut",[[Ee+11.5,6,1.3,-.8],[Ee+11,29,1.2,-1.1]]),Bi("boat",[[Ee+22,12,1.2,.5],[Ee+25,30,1.1,2.2],[s-2,r+3,.9,1]]);let h=(u,d,p,y)=>{let g=new tt(new Cs(1,48),new Bn({color:d,roughness:y,metalness:.1,envMapIntensity:y<.5?2.4:1}));g.rotation.x=-Math.PI/2,g.scale.set(11.4*u,12*u,1),g.position.set(s,p,r),g.receiveShadow=!0,it.add(g)};h(1.08,"#6d5a34",.012,1),h(1.04,"#d8c48e",.018,1),h(1,"#2f9fc4",.025,.16),h(.72,"#1f83ac",.032,.16),Bi("lighthouse",[[-12.4,27.5,1.15,0]]),Bi("rocks",Array.from({length:22},(u,d)=>{let p=d*.286;return[s+Math.cos(p)*11.8,r+Math.sin(p)*12.4,.8+n()*1.1,n()*6]})),Bi("palm",e),Bi("bigtree",t),Bi("bushy",i);let f=[];for(let u=-1;u<Ee+1;u++)f.push([u+.5,-1,1,0],[-1,u+.5,1,Math.PI/2],[Ee+1,u+.5,1,Math.PI/2]),Math.abs(u-Ot)>1&&f.push([u+.5,Ee+1,1,0]);Bi("fence",f)}var cw=[["bus",1,3.2,.75],["car",1,5.2,.7],["car",3,4.6,.7],["bus",1,3.6,-.75],["car",4,5.6,-.7],["car",2,4.2,-.7]].map(([n,e,t,i],s)=>{let r=new tt(fs(n,e),Yl);return r.position.set(-40+s*21,0,Gi+i),r.rotation.y=i>0?Math.PI/2:-Math.PI/2,r.add(new tt(r.geometry,ea)),it.add(r),{m:r,v:i>0?t:-t}}),Mn=new Map,Qf=new Di;it.add(Qf);var oo=[];function dr(){fn.shadowMap.needsUpdate=!0}var yp=new Map;function eu(n){yp.clear();let e=new Set;for(let t of n)if(t.type==="wall"||t.type==="gate"){let i=Ue.buildings[t.type];for(let s=0;s<i.w;s++)for(let r=0;r<i.d;r++)e.add(t.x+s+","+(t.y+r))}for(let t of n)if(t.type==="wall"){let i=(s,r)=>e.has(t.x+s+","+(t.y+r));yp.set(t.x+","+t.y,(i(1,0)&&1)|(i(-1,0)&&2)|(i(0,1)&&4)|(i(0,-1)&&8)|((t.x+t.y)%4?0:16))}}function uo(n,e,t={}){let i=Ue.buildings[e.type],s=e.dead?"rubble":e.lvl?e.type:"scaffold",r=s==="wall"?yp.get(e.x+","+e.y)||0:void 0,a=s+e.lvl+!!t.rival,o=a+(r??""),l=Mn.get(n),c=l;if(!l||l.sig!==o){let u=s==="rubble"?fp("rubble",i.w,i.d):s==="scaffold"?fp("scaffold",i.w,i.d):fs(e.type,e.lvl,!!t.rival,r);l?(c.mesh.geometry=c.line.geometry=u,c.base!==a&&_p(c.mesh)):(c={mesh:new tt(u,Yl)},c.mesh.castShadow=c.mesh.receiveShadow=!0,c.mesh.add(c.line=new tt(u,ea)),Qf.add(c.mesh),Mn.set(n,c)),c.h=u.boundingBox.max.y,c.sig=o,c.base=a,c.mesh.scale.setScalar(1),t.pop&&_p(c.mesh),dr()}let h=e.x+i.w/2,f=e.y+i.d/2;return(c.mesh.position.x!==h||c.mesh.position.z!==f)&&(c.mesh.position.set(h,0,f),dr()),c.box=new _i(new Hn(e.x,0,e.y),new Hn(e.x+i.w,c.h*.92,e.y+i.d)),c.b=e,c}function Zl(n){for(let[e,t]of Mn)(!n||!n.has(e))&&(Qf.remove(t.mesh),Mn.delete(e),dr())}function _p(n){ql||oo.push({t:0,d:.5,f:e=>{let t=1+Math.sin(e*Math.PI*2.5)*.14*(1-e);n.scale.set(2-t,t,2-t),dr()},end:()=>{n.scale.setScalar(1),dr()}})}var po=n=>n&&_p(n.mesh);function Dp(n){n.mesh.material=aw,n.flash=.08,n.jolt=Math.min(1,(n.jolt||0)*.6+.5)}function Up(n,e){let t=Mn.get(n);if(!t)return;let i=t.mesh,s=i.position.x,r=i.position.z,a=e.type==="wall",o=(Math.random()-.5)*.22,l=t.h;t.jolt=0,oo.push({t:0,d:a?.28:.75,f:(c,h)=>{let f=c*c*(a?1:1.15-.15*c);if(i.position.set(s+Math.sin(c*60)*.07*(1-c),-l*.96*Math.min(1,f),r),i.rotation.set(o*f,0,-o*f),!a&&h.n!==(h.n=c*14|0))for(let u=0;u<3;u++){let d=e.x+Math.random()*e.w,p=e.y+Math.random()*e.d;hn(d,.2,p,{s:.45,s1:1.4,d:.95,vx:(d-s)*.8,vz:(p-r)*.8,vy:.5,a:.55,c:"#cbbfa6",c1:"#e6dcc6"})}},end:()=>{i.position.set(s,0,r),i.rotation.set(0,0,0),Mn.get(n)===t&&(a?(Qf.remove(i),Mn.delete(n),dr()):uo(n,{...e,dead:!0}))}})}var mo=new Ml(Ee,Ee,"#ffffff","#ffffff");mo.position.set(Ot,.03,Ot);mo.material.transparent=!0;mo.material.opacity=.22;mo.visible=!1;it.add(mo);var fr=new tt(void 0,xp),Xr=new tt(new vi(1,1),new pn({transparent:!0,opacity:.55,depthWrite:!1}));Xr.rotation.x=-Math.PI/2;fr.visible=Xr.visible=!1;it.add(fr,Xr);var Gf=new tt(new bi(.985,1,72),new pn({color:"#fff",transparent:!0,opacity:.9,depthWrite:!1})),Vf=new tt(new Cs(1,60),new pn({color:"#fff",transparent:!0,opacity:.13,depthWrite:!1}));for(let n of[Gf,Vf])n.rotation.x=-Math.PI/2,n.visible=!1,it.add(n);var lo=new tt(new bi(.94,1,64,1),new pn({color:"#ffffff",transparent:!0,opacity:.85,depthWrite:!1}));lo.rotation.x=-Math.PI/2;lo.visible=!1;it.add(lo);function pr(n,e,t,i="#fff"){if(Gf.material.color.set(i),Vf.material.color.set(i),Gf.visible=Vf.visible=!!t,t)for(let s of[Gf,Vf])s.position.set(n,.05,e),s.scale.setScalar(t)}function go(n,e){if(Xr.visible=!!n,n){let t=Ue.buildings[n.type];Xr.position.set(n.x+t.w/2,.04,n.y+t.d/2),Xr.scale.set(t.w+.3,t.d+.3,1),Xr.material.color.set(e)}}function xo(n,e){if(mo.visible=fr.visible=!!n,!n)return;let t=Ue.buildings[n.type];fr.geometry=fs(n.type,Math.max(1,n.lvl)),fr.material=[e?xp:a1,e?xp:a1],fr.position.set(n.x+t.w/2,.12,n.y+t.d/2),go(n,e?"#ffffff":"#ff3b2f"),pr(fr.position.x,fr.position.z,t.def?.range)}var qr=(()=>{let n=new Dr;[[-.34,0],[-.34,.55],[-.72,.55],[0,1.25],[.72,.55],[.34,.55],[.34,0]].forEach(([i,s],r)=>n[r?"lineTo":"moveTo"](i,s));let e=new $a(n).rotateX(-Math.PI/2),t=new Di;for(let i=0;i<4;i++){let s=new tt(e,new pn({color:"#45dcd8",toneMapped:!1,transparent:!0,opacity:.95,depthWrite:!1,depthTest:!1})),r=new tt(e,new pn({color:"#0b4a55",transparent:!0,opacity:.6,depthWrite:!1,depthTest:!1}));r.scale.setScalar(1.14),r.position.set(0,-.02,.05),r.renderOrder=6,s.renderOrder=7,s.add(r),s.rotation.y=i*Math.PI/2,t.add(s)}return t.visible=!1,it.add(t),t})();function yo(n,e){if(qr.visible=!!n,!n)return;let t=Ue.buildings[n.type];qr.userData={x:n.x+t.w/2,z:n.y+t.d/2,w:t.w/2,d:t.d/2},qr.children.forEach(i=>i.material.color.set(e?"#ff5a4a":"#45dcd8"))}function hw(n){if(!qr.visible)return;let e=qr.userData,t=.12+(ql?0:Math.sin(n*5)*.1);qr.position.set(e.x,.1,e.z),[[0,-e.d-t],[-e.w-t,0],[0,e.d+t],[e.w+t,0]].forEach(([i,s],r)=>qr.children[r].position.set(i,0,s))}function Jl(n,e=1,t=1){let i=new tt(fs(n,e),Yl);i.add(new tt(i.geometry,ea)),i.scale.setScalar(t),it.add(i);let s=new tt(new vi(1,1),new pn({color:"#120c1c",transparent:!0,opacity:.32,depthWrite:!1}));s.rotation.x=-Math.PI/2,s.position.y=.03;let r=i.geometry.boundingBox||(i.geometry.computeBoundingBox(),i.geometry.boundingBox);return s.scale.set((r.max.x-r.min.x)*1.12,(r.max.z-r.min.z)*1.08,1),i.add(s),{m:i,gone(){it.remove(i)}}}function Kl(n,e){lo.visible=!!n,n&&(lo.position.set(n.cx,.08,n.cy),lo.scale.setScalar(Math.max(n.w,n.d)*.72*(1+Math.sin(e*7)*.06)))}var ao=new Wn(0,0,0,"YXZ"),m1={torso:["tx","ty","tz"],head:["hx","hy","hz"],aL:["aLx",0,"aLz"],aR:["aRx",0,"aRz"],eL:["eL"],eR:["eR"],tL:["tL"],tR:["tR"],kL:["kL"],kR:["kR"]},vp=class{constructor(e,t){this.n=0,this.max=t;let i=new Map;this.parts=up(e).map(s=>{let r=i.get(s.g);return r||i.set(s.g,r={g:s.g,k:0}),{...s,e:r,slot:r.k++,r:(m1[s.j]||[]).map(a=>a?T[a]:-1),w:new mt}}),this.meshes=[...i.values()].map(s=>{let r=new Ui(s.g,ta,t*s.k);return r.instanceMatrix.setUsage(Ll),r.frustumCulled=!1,r.receiveShadow=!0,it.add(r),s.m=r,s.o=p1(r),s})}add(e,t,i,s,r,a){if(this.n>=this.max)return;let o=a.p,l=o[T.sq],c=1/Math.sqrt(l),h=o[T.fwd]*r;ao.set(o[T.pitch],s,o[T.roll]),wi.compose(Us.set(e+Math.sin(s)*h,t+(o[T.y]+(a.drop||0))*r,i+Math.cos(s)*h),Ds.setFromEuler(ao),Fs.set(r*c,r*l,r*c));for(let f of this.parts){let u=f.r;f.j==="spin"||f.j==="spun"?ao.set(0,(a.spin||0)*(f.j==="spin"?1:-1),0):ao.set(u[0]>=0&&u.length?o[u[0]]:0,u[1]>=0?o[u[1]]:0,u[2]>=0?o[u[2]]:0),f.w.makeRotationFromEuler(ao).setPosition(f.p[0],f.p[1],f.p[2]).premultiply(f.parent<0?wi:this.parts[f.parent].w),f.e.m.setMatrixAt(this.n*f.e.k+f.slot,f.w)}this.n++}end(){for(let e of this.meshes)e.m.count=e.o.count=this.n*e.k,e.m.visible=e.o.visible=this.n>0,this.n&&(e.m.instanceMatrix.needsUpdate=!0);this.n=0}},fw=new Set(["captain","shadman","antor","mishal","sohan","mysha","protoy"]),bp={},Fp=n=>bp[n]||=new vp(n,fw.has(n)?3:n.startsWith("faculty")?6:140),g1=(n,e,t)=>{let i=new Ui(n.rotateX(-Math.PI/2),new pn({transparent:!0,depthWrite:!1,...t}),e);return i.frustumCulled=!1,i.count=0,it.add(i),i},Yf=g1(new Cs(.32,14),420,{color:"#1c3312",opacity:.3}),fo=0,Yr=g1(new bi(.345,.4,28),420,{opacity:.8}),uw=["#2f9bff","#ff3b30","#ffe14a"];Yr.setColorAt(0,Ls.set("#fff"));var Zr=0,Mp=Object.fromEntries(Object.entries({foot:n=>{n.ball(0,0,0,.1,"#ffffff",{low:1});for(let[e,t,i]of[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]])n.ball(e*.068,t*.068,i*.068,.042,"#1d2230",{low:1,flat:1});return n},hoop:n=>n.add(new Vt(.115,14,10),0,0,0,"#ff7a1f").add(new Cn(.113,.007,5,20),0,0,0,"#3a1a10",{flat:1}).add(new Cn(.113,.007,5,20),0,0,0,"#3a1a10",{flat:1,ry:Math.PI/2})}).map(([n,e])=>{let t=new Ui(e(new or).build(),ta,4);return t.frustumCulled=!1,t.count=0,it.add(t),[n,t]}));function Op(n,e,t,i,s,r){let a=Mp[n];a.count>=4||(a.setMatrixAt(a.count++,wi.compose(Us.set(e,t,i),Ds.setFromEuler(ao.set(s,r,0)),Fs.setScalar(n==="foot"?1.35:1.1))),a.instanceMatrix.needsUpdate=!0,fo<420&&Yf.setMatrixAt(fo++,wi.compose(Us.set(e,.1,i),Ds.identity(),Fs.setScalar(.34*Math.max(.4,1-t*.35)))))}var zp={robot:.86,captain:1.06,shadman:1.22,antor:1.12,mishal:1.12,sohan:1.28,mysha:1.1,protoy:1.13,faculty:1,cr:.97,drone:.8},x1={robot:lp,student_f:Bl,ta:Bl};function Bp(n){for(let e of n){let t=Fp(e);for(let i of t.meshes)i.m.visible=i.o.visible=!0,i.m.count=i.o.count=1,i.m.setMatrixAt(0,wi.makeScale(0,0,0)),i.m.instanceMatrix.needsUpdate=!0}fn.compile(it,Vi)}function Si(n,e,t,i,s,r,a){r*=zp[n]||.93;let o=a.r,l=n==="drone";a.dead===void 0?(a.size=r,a.kind=a.bat?cp:a.throws?Bl:x1[n]||0,l?Qg(o,a):jg(o,a)):e1(o,a.dead,a.dt),Fp(y1(n,a.tier)).add(e,s,t,i,r,o);let c=(n==="robot"?1.6:1.05)*r*(a.fade??1);fo<420&&Yf.setMatrixAt(fo++,wi.compose(Us.set(e,.035+(a.floor||0),t),Ds.identity(),Fs.setScalar(c))),a.team>=0&&Zr<420&&(Yr.setMatrixAt(Zr,wi.compose(Us.set(e,.045,t),Ds.identity(),Fs.setScalar(c*(o.born<.3?1.6:1)))),Yr.setColorAt(Zr++,Ls.set(uw[a.team])))}var Jr=[];function kp(n,e,t,i,s,r,a,o=0){Jr.length>60&&Jr.shift(),Jr.push({type:n,tier:e,x:t,z:i,yaw:s,s:r,r:a||Mi(),t:0,y:o,spin:(Math.random()-.5)*9})}function dw(n){for(let e=Jr.length-1;e>=0;e--){let t=Jr[e];t.t+=n;let i=t.type==="drone"?0:Math.min(t.t,.42)*1.5*t.s,s=t.type==="drone"?.55:2.6,r=Math.max(0,t.t-s+.5);if(t.t>=s){t.type==="drone"&&na(t.x,.2,t.z,.7),Jr.splice(e,1);continue}t.type==="drone"?(t.y=Math.max(.1,1.7-5.6*t.t*t.t),t.yaw+=t.spin*n,t.r.p[T.pitch]=t.t*1.4,t.r.p[T.roll]=t.t*t.spin*.3,t.r.spin=(t.r.spin||0)+n*14,t.r.drop=0,Fp(y1("drone",t.tier)).add(t.x,t.y,t.z,t.yaw,t.s*zp.drone,t.r),Math.random()<n*40&&Wt(t.x,t.y,t.z,{s:.12,s1:.4,d:.6,c:"#2a2530",vy:.6})):Si(t.type,t.x-Math.sin(t.yaw)*i,t.z-Math.cos(t.yaw)*i,t.yaw,-r*.5,t.s,{r:t.r,tier:t.tier,dead:t.t,dt:n,fade:1-r*2})}}var y1=(n,e)=>e>1?lr(n,e):n;function Hp(n,e){let t=Jl("classroom",{ab4:1,ab1:2,ab3:3}[n]),i=it.background,s=document.createElement("canvas");t.m.position.set(e,0,e),t.m.children.at(-1).visible=!1,it.background=new Fe("#2a1238"),s.width=1024,s.height=340;let r=s.getContext("2d"),a=new js(s);a.colorSpace=_n,a.anisotropy=4;let o=new tt(new vi(6.95,2.26),new pn({map:a,toneMapped:!1}));return o.position.set(e+.6,2.4,e-4.49),it.add(o),{write(l,c){r.fillStyle="#1f5a45",r.fillRect(0,0,1024,340),r.strokeStyle="#ffffff14",r.lineWidth=26;for(let u=0;u<4;u++)r.beginPath(),r.moveTo(40,70+u*74),r.lineTo(980,40+u*84),r.stroke();r.fillStyle="#ffe27a",r.textAlign="center",r.font='700 40px "Barlow Condensed","Arial Narrow",sans-serif',r.fillText(c,512,56),r.fillStyle="#fff";let h=74,f;do{r.font=`700 ${h}px "Barlow Condensed","Arial Narrow",sans-serif`,f=[""];for(let u of l.split(" ")){let d=(f.at(-1)+" "+u).trim();r.measureText(d).width>930?f.push(u):f[f.length-1]=d}h-=6}while(f.length>2&&h>40);f.forEach((u,d)=>r.fillText(u,512,205+(d-(f.length-1)/2)*(h+14))),a.needsUpdate=!0},gone(){t.gone(),it.remove(o),o.geometry.dispose(),o.material.dispose(),a.dispose(),it.background=i}}}var Xl={};for(let[n,e]of Object.entries({balloon:t=>t.ball(0,0,0,.13,"#3fb4f0",{low:1}).cyl(0,.1,0,.02,.07,"#1f7fc4",{top:.045,seg:6}),bucket:t=>t.cyl(0,-.16,0,.13,.3,"#e2372f",{top:.19,seg:14}).cyl(0,.12,0,.17,.04,"#9fe3ff",{seg:14,flat:1}).ball(.08,.22,0,.1,"#8fdcf5",{low:1}).ball(-.09,.27,.05,.08,"#c9f1ff",{low:1}),fuchka:t=>t.ball(0,0,0,.13,"#e8a13c",{low:1}).ball(0,.08,.03,.07,"#7a3f16",{low:1}),cricket:t=>t.ball(0,0,0,.1,"#c4202e",{low:1}).add(new Cn(.1,.012,5,14),0,0,0,"#fff",{flat:1}),pencil:t=>t.box(0,-.2,0,.07,.34,.07,"#ffc42e",{flat:1}).box(0,.14,0,.05,.08,.05,"#2a2320"),pen:t=>t.box(0,-.18,0,.07,.34,.07,"#1f5fe0",{flat:1}).box(0,.1,0,.08,.1,.08,"#fff",{flat:1}),notebook:t=>t.box(0,-.17,0,.27,.34,.07,"#e2372f").box(.02,-.15,0,.25,.3,.09,"#fff",{flat:1}),eraser:t=>t.box(0,-.08,0,.22,.13,.12,"#ff9ec2").box(0,.02,0,.23,.06,.13,"#2b6fd6"),chalk:t=>t.box(0,-.12,0,.07,.22,.07,"#fff",{flat:1}),book:t=>t.box(0,-.2,0,.3,.4,.1,"#2f6fd0").box(.03,-.18,0,.27,.36,.07,"#fff",{flat:1}),paper:t=>t.ball(0,0,0,.13,"#fbfbf4",{low:1}),pillow:t=>t.ball(0,0,0,.2,"#bfe3ff",{low:1}).box(0,-.1,0,.46,.2,.14,"#e9f5ff"),sandal:t=>t.box(0,-.2,0,.15,.42,.05,"#8a4a2a").box(0,.02,.05,.17,.06,.07,"#ffc42e",{flat:1}),bag:t=>t.box(0,-.25,0,.44,.5,.26,"#d6336c").box(0,-.22,.16,.3,.24,.1,"#ff7aa8").box(-.12,-.2,-.16,.07,.42,.06,"#5a1230").box(.12,-.2,-.16,.07,.42,.06,"#5a1230")})){let t=new Ui(e(new or).build(),ta,80);t.frustumCulled=!1,t.count=0,it.add(t),Xl[n]={m:t,list:[]}}function _o(n,e,t,i=.55,s){let r=Xl[n]?.list;r&&r.length<80&&r.push({a:e,b:t,arc:i,t:0,d:s||Math.max(.16,Math.hypot(e[0]-t[0],e[2]-t[2])/12),r:Math.random()*6})}var pw=new Wn;function mw(n){for(let{m:e,list:t}of Object.values(Xl)){let i=0;for(let s=t.length-1;s>=0;s--){let r=t[s];r.t+=n;let a=r.t/r.d;if(a>=1){t.splice(s,1);continue}wi.compose(Us.set(r.a[0]+(r.b[0]-r.a[0])*a,r.a[1]+(r.b[1]-r.a[1])*a+Math.sin(a*Math.PI)*r.arc,r.a[2]+(r.b[2]-r.a[2])*a),Ds.setFromEuler(pw.set(r.t*14+r.r,r.r,r.t*9)),Fs.setScalar(1.15)),e.setMatrixAt(i++,wi)}e.count=i,e.visible=i>0,i&&(e.instanceMatrix.needsUpdate=!0)}}var gw=()=>new pn({transparent:!0,depthWrite:!1,side:$n}),Gp=Array.from({length:14},()=>{let n=new tt(void 0,gw());return n.visible=!1,it.add(n),{m:n,t:9,d:1}}),xw={wave:new bi(.8,1,48).rotateX(-Math.PI/2),disc:new Cs(1,48).rotateX(-Math.PI/2),cone:new Cs(1,28,Math.PI*1.5-.6,1.2).rotateX(-Math.PI/2)};function Kt(n,e,t,i,s,r=.6,a=0){let o=Gp.reduce((l,c)=>c.t/c.d>l.t/l.d?c:l);Object.assign(o,{kind:n,r:i,d:r,t:0}),o.m.geometry=xw[n],o.m.material.color.set(s),o.m.position.set(e,.06+Math.random()*.02,t),o.m.rotation.y=a}function yw(n){for(let e of Gp){e.t+=n;let t=e.t/e.d;e.m.visible=t<1,!(t>=1)&&(e.m.scale.setScalar(e.kind==="wave"?e.r*(.15+.85*(1-(1-t)**3)):e.r),e.m.material.opacity=e.kind==="wave"?.85*(1-t):e.kind==="cone"?.42+.24*Math.sin(e.t*26):.42*(1-t))}}function Vp(){Jr.length=0;for(let n of Gp)n.t=99;for(let n in Xl)Xl[n].list.length=0}var Wp=700,Ns=new Ui(new Fr(1,0),new Bn({roughness:.8,flatShading:!0}),Wp),ur=[];Ns.frustumCulled=!1;for(let n=0;n<Wp;n++)Ns.setColorAt(n,Ls.set("#fff"));Ns.count=0;it.add(Ns);var tu=460,co=[],Kr=new vl;{let n=new vi(2,2);Kr.index=n.index,Kr.setAttribute("position",n.attributes.position),Kr.setAttribute("uv",n.attributes.uv)}var wp=new is(new Float32Array(tu*4),4),Sp=new is(new Float32Array(tu*4),4),Tp=new is(new Float32Array(tu*2),2);for(let[n,e]of[["iA",wp],["iC",Sp],["iR",Tp]])e.setUsage(Ll),Kr.setAttribute(n,e);{let n=Np(128),e=n.getContext("2d"),t=ys(3);for(let s=0;s<26;s++){let r=t()*6.3,a=t()*30,o=64+Math.cos(r)*a,l=64+Math.sin(r)*a,c=15+t()*17,h=255-(l-34)*1.5|0,f=e.createRadialGradient(o-4,l-5,0,o,l,c);f.addColorStop(0,`rgba(${h},${h},${h},.75)`),f.addColorStop(.65,`rgba(${h-25},${h-25},${h-20},.42)`),f.addColorStop(1,"rgba(120,120,130,0)"),e.fillStyle=f,e.beginPath(),e.arc(o,l,c,0,7),e.fill()}let i=new tt(Kr,new ii({transparent:!0,depthWrite:!1,blending:kh,blendSrc:Hh,blendDst:wl,uniforms:{m:{value:new js(n)}},vertexShader:"attribute vec4 iA, iC; attribute vec2 iR; varying vec2 vU; varying vec4 vC; varying float vG; void main() { vU = uv; vC = iC; vG = iR.y; float c = cos(iR.x), s = sin(iR.x); vec4 p = viewMatrix * vec4(iA.xyz, 1.); p.xy += mat2(c, s, -s, c) * position.xy * iA.w; p.z += iA.w * .4; gl_Position = projectionMatrix * p; }",fragmentShader:"uniform sampler2D m; varying vec2 vU; varying vec4 vC; varying float vG; void main() { vec4 t = texture2D(m, vU); float a = t.a * vC.a; gl_FragColor = vec4(mix(t.rgb, vec3(1.), vG * .6) * pow(vC.rgb, vec3(.4545)) * a, a * (1. - vG * .85)); }"}));i.frustumCulled=!1,i.renderOrder=5,it.add(i),Kr.instanceCount=0}function hn(n,e,t,i={}){co.length>=tu&&co.shift(),co.push({x:n,y:e,z:t,vx:i.vx||0,vy:i.vy??.5,vz:i.vz||0,s:i.s||.3,s1:i.s1||.8,d:i.d||.8,t:-(i.wait||0),a:i.a??.8,g:i.glow||0,r:Math.random()*6.3,w:(Math.random()-.5)*1.6,c:new Fe(i.c||"#e8e0d0"),c1:i.c1&&new Fe(i.c1)})}function _w(n){let e=0;for(let t=0;t<co.length;t++){let i=co[t];if(i.t+=n,i.t>=i.d){co.splice(t--,1);continue}if(i.t<0)continue;let s=i.t/i.d,r=1-(1-s)**2,a=Math.exp(-n*1.8);i.vx*=a,i.vz*=a,i.x+=i.vx*n,i.y+=i.vy*n,i.z+=i.vz*n,i.r+=i.w*n,i.c1?Ls.lerpColors(i.c,i.c1,Math.min(1,s*1.6)):Ls.copy(i.c),wp.setXYZW(e,i.x,i.y,i.z,i.s+(i.s1-i.s)*r),Sp.setXYZW(e,Ls.r,Ls.g,Ls.b,i.a*Math.min(1,s*9)*(1-s*s)),Tp.setXY(e++,i.r,i.g*(i.c1?1-s:1))}Kr.instanceCount=e,e&&(wp.needsUpdate=Sp.needsUpdate=Tp.needsUpdate=!0)}function na(n,e,t,i=1){let s=Math.random;hn(n,e+.5*i,t,{s:.5*i,s1:2.6*i,d:.2,a:1,glow:1,c:"#fff2c0",vy:0});for(let r=0;r<9;r++){let a=s()*6.3,o=(1+s()*2.2)*i;hn(n,e+s()*.6*i,t,{vx:Math.cos(a)*o,vz:Math.sin(a)*o,vy:1+s()*2.2,s:.3*i,s1:(.8+s()*.5)*i,d:.42+s()*.3,a:.95,glow:.9,c:"#ffc23a",c1:"#c8301a",wait:s()*.08})}for(let r=0;r<12;r++){let a=s()*6.3,o=(.5+s()*1.5)*i;hn(n+Math.cos(a)*.3*i,e+.3,t+Math.sin(a)*.3*i,{vx:Math.cos(a)*o,vz:Math.sin(a)*o,vy:.9+s()*1.7,s:.4*i,s1:(1.1+s()*.9)*i,d:.8+s()*.8,a:.72,c:"#2a2432",c1:"#5d5566",wait:.05+s()*.18})}Pn(n,e+.3,t,Math.round(12*i),{v:4.4*i,up:7.5,g:13,s:.11*i,d:.95,w:i,c:["#2b2430","#5a4c42","#8c7f72","#ff8a1f"]}),qe.shake=Math.max(qe.shake,.8*i)}function Wt(n,e,t,i={}){if(i.s1>(i.s||.15))return hn(n,e,t,{...i,vy:i.vy??.3,s1:i.s1*1.5,s:(i.s||.15)*1.4});ur.length<Wp&&ur.push({x:n,y:e,z:t,vx:i.vx||0,vy:i.vy||0,vz:i.vz||0,g:i.g||0,s:i.s||.15,s1:i.s1??0,d:i.d||.5,t:-(i.wait||0),c:i.c||"#fff",to:i.to,arc:i.arc||0,x0:n,y0:e,z0:t})}function Pn(n,e,t,i,s){for(let r=0;r<i;r++){let a=Math.random()*6.28,o=(s.v||2)*(.4+Math.random());Wt(n+(Math.random()-.5)*(s.w||.3),e+Math.random()*(s.h||.2),t+(Math.random()-.5)*(s.w||.3),{vx:Math.cos(a)*o,vz:Math.sin(a)*o,vy:(s.up??2)*Math.random(),g:s.g??5,s:(s.s||.16)*(.6+Math.random()*.7),s1:s.s1,d:(s.d||.7)*(.7+Math.random()*.6),c:Array.isArray(s.c)?s.c[r%s.c.length]:s.c})}}var _1=Array.from({length:6},()=>{let n=new tt(new vn(.09,.42,1,14,1,!0).translate(0,-.5,0),new pn({color:"#fff3a0",transparent:!0,depthWrite:!1,side:$n,blending:Ka}));return n.visible=!1,it.add(n),{m:n,t:9}});function vw(n,e){let t=_1.reduce((s,r)=>r.t>s.t?r:s);t.t=0,t.m.position.set(...n);let i=new Hn(n[0]-e[0],n[1]-e[1],n[2]-e[2]);t.m.scale.set(1,i.length(),1),t.m.quaternion.setFromUnitVectors(jf,i.normalize())}var $p=900,ho=new Gt,Ep=new Float32Array($p*18),Wf=new Float32Array($p*18),$l=[];for(let[n,e]of[["position",Ep],["color",Wf]])ho.setAttribute(n,new an(e,3).setUsage(Ll));{let n=new tt(ho,new pn({vertexColors:!0,transparent:!0,depthWrite:!1,depthTest:!1,toneMapped:!1,side:$n,blending:Ka}));n.frustumCulled=!1,n.renderOrder=8,it.add(n),ho.setDrawRange(0,0)}function ia(n,e,t={}){$l.length<24&&$l.push({a:new Hn(...n),b:new Hn(...e),t:-(t.wait||0),d:t.d||.3,w:t.w||.09,j:t.j??.16,at:-1,p:null})}var pp=new Hn,cn=new Hn,c1=new Hn;function bw(n){let e=0,t=(i,s,r,a,o,l)=>{if(e>=$p)return;pp.subVectors(s,i),c1.subVectors(Vi.position,i),cn.crossVectors(pp,c1).setLength(r);let c=e++*18,h=[i.x-cn.x,i.y-cn.y,i.z-cn.z,i.x+cn.x,i.y+cn.y,i.z+cn.z,s.x+cn.x,s.y+cn.y,s.z+cn.z];for(let u=0;u<9;u++)Ep[c+u]=h[u];let f=[i.x-cn.x,i.y-cn.y,i.z-cn.z,s.x+cn.x,s.y+cn.y,s.z+cn.z,s.x-cn.x,s.y-cn.y,s.z-cn.z];for(let u=0;u<9;u++)Ep[c+9+u]=f[u];for(let u=0;u<6;u++)Wf[c+u*3]=a,Wf[c+u*3+1]=o,Wf[c+u*3+2]=l};for(let i=$l.length-1;i>=0;i--){let s=$l[i];if(s.t+=n,s.t>=s.d){$l.splice(i,1);continue}if(s.t<0)continue;let r=ql?0:s.t/.055|0;if(r!==s.at){s.at=r;let o=s.a.distanceTo(s.b),l=Math.max(3,Math.min(14,o/.45|0));s.p=Array.from({length:l+1},(c,h)=>{let f=h/l,u=s.j*Math.min(o,4)*Math.sin(f*Math.PI)*.5+(h&&h<l?.05:0),d=()=>(Math.random()-.5)*2*u;return new Hn().lerpVectors(s.a,s.b,f).add(pp.set(d(),d(),d()))})}let a=1-(s.t/s.d)**2;for(let o=1;o<s.p.length;o++){let l=s.p[o-1],c=s.p[o];t(l,c,s.w*2.6,.05*a,.22*a,.5*a),t(l,c,s.w*1.2,.15*a,.5*a,.9*a),t(l,c,s.w*.45,.9*a,a,a)}}ho.setDrawRange(0,e*6),e&&(ho.attributes.position.needsUpdate=ho.attributes.color.needsUpdate=!0)}var Xp=(()=>{let n=new tt(fs("bus"),Yl);return n.add(new tt(n.geometry,ea)),n.visible=!1,it.add(n),(e,t,i)=>{n.visible=!0;let s=e<Ot?-1:1;n.rotation.y=-s*Math.PI/2,oo.push({t:0,d:2.6,f:(r,a)=>{let o=r<.35?1-Math.pow(1-r/.35,3):1;n.position.set(e+s*(1-o)*26+(r>.75?s*Math.pow((r-.75)/.25,2)*26:0),0,t),r>.35&&!a.done&&(a.done=1,i()),(r<.3||r>.8)&&Wt(n.position.x+s,.2,t,{s:.12,s1:.35,d:.5,c:"#d8d2c0"})},end:()=>n.visible=!1})}})(),qe={x:Ot,z:Ot,zoom:1,yaw:Math.PI/4,tx:Ot,tz:Ot,tzoom:1,tyaw:Math.PI/4,vx:0,vz:0,shake:0},jr=1,Qr=1,ki=0,Ap=9,v1=()=>Math.min(devicePixelRatio||1,2),Rp=()=>Math.min(Ap,Math.max(v1(),1.5));function qp(){jr=innerWidth,Qr=innerHeight,fn.setPixelRatio(ki=Math.min(Rp(),ki||v1())),fn.setSize(jr,Qr,!1),Vi.aspect=jr/Qr,Vi.updateProjectionMatrix()}function vo(){qe.room||(qe.tzoom=Math.max(.5,Math.min(2.6,qe.tzoom)),qe.tx=Math.max(-1,Math.min(Ee+1,qe.tx)),qe.tz=Math.max(-1,Math.min(Ee+3,qe.tz)))}function nu(n=1){qe.glide=Math.max(0,(qe.glide||0)-n),qe.drag&&(qe.glide=0);let e=1-Math.exp(-n*(qe.glide?2.4+(1-Math.min(1,qe.glide))*10:13));if(!qe.drag){qe.tx+=qe.vx*n,qe.tz+=qe.vz*n;let a=Math.exp(-n*5);qe.vx*=a,qe.vz*=a}vo(),qe.x+=(qe.tx-qe.x)*e,qe.z+=(qe.tz-qe.z)*e,qe.zoom+=(qe.tzoom-qe.zoom)*e,qe.yaw+=(qe.tyaw-qe.yaw)*e,qe.shake*=Math.exp(-n*7);let t=52/qe.zoom*Math.max(1,Math.min(1.5,.95/(jr/Qr))),i=.66-(qe.zoom-1)*.05,s=Math.cos(i)*t,r=ql?0:qe.shake*Math.sin(performance.now()*.06)*.25;it.fog.near=t*1.7,it.fog.far=t*3.4,Vi.position.set(qe.x+Math.sin(qe.yaw)*s+r,Math.sin(i)*t,qe.z+Math.cos(qe.yaw)*s-r),Vi.lookAt(qe.x+r,0,qe.z),Vi.updateMatrixWorld()}var Zf=new bl,Mw=new xe,ww=new ei(jf.clone(),0),$f=new Hn,b1=(n,e)=>Zf.setFromCamera(Mw.set(n/jr*2-1,1-e/Qr*2),Vi);function $i(n,e){return b1(n,e),Zf.ray.intersectPlane(ww,$f)?{x:$f.x,y:$f.z}:{x:qe.tx,y:qe.tz}}function jl(n,e,t=()=>!0){b1(n,e);let i=null,s=1e9;for(let[r,a]of Mn){if(!t(a.b))continue;let o=Zf.ray.intersectBox(a.box,$f);if(o){let l=o.distanceTo(Zf.ray.origin);l<s&&(s=l,i={key:r,b:a.b})}}return i}var kf=new Hn;function Ln(n,e,t){return kf.set(n,e,t).project(Vi),[(kf.x+1)/2*jr,(1-kf.y)/2*Qr,kf.z]}var Gl=0,Vl=0,mp=0,Hf=0,hr={ms:16,get dpr(){return ki}};function Sw(n){if(hr.ms+=(n*1e3-hr.ms)*.05,document.hidden)return void(mp=Gl=Vl=0);if(++mp<90)return;let e=t=>{ki=t,fn.setPixelRatio(ki),fn.setSize(jr,Qr,!1),Gl=Vl=mp=0};if(Hf){let t=hr.ms>18.5&&hr.ms>Hf*1.2;if(Hf=0,t)return Ap=Math.max(.75,ki-.25),e(Ap)}Gl=hr.ms>24?Gl+n:0,Vl=hr.ms<18.5?Vl+n:0,Gl>2&&ki>.75?e(Math.max(.75,ki-.25)):Vl>1.5&&ki<Rp()&&(Hf=hr.ms,e(Math.min(Rp(),ki+.25)))}function Yp(n,e){Sw(n),hw(e),u1.value=ds.uT.value=e,fn.getDrawingBufferSize(ds.uRes.value),ds.uPx.value=ki*Math.max(.45,Math.min(1.5,.75*qe.zoom));for(let i of cw)i.m.position.x+=i.v*n,Math.abs(i.m.position.x-Ot)>64&&(i.m.position.x=Ot-Math.sign(i.v)*64);for(let i=oo.length-1;i>=0;i--){let s=oo[i];s.t+=n;let r=Math.min(1,s.t/s.d);s.f(r,s),r>=1&&(oo.splice(i,1),s.end?.())}for(let i of Mn.values())i.flash>0&&(i.flash-=n)<=0&&(i.mesh.material=Yl);let t=0;for(let i=ur.length-1;i>=0;i--){let s=ur[i];if(s.t+=n,s.t>=s.d){ur[i]=ur[ur.length-1],ur.pop();continue}if(s.t<0)continue;let r=s.t/s.d;s.to?(s.x=s.x0+(s.to[0]-s.x0)*r,s.y=s.y0+(s.to[1]-s.y0)*r+Math.sin(r*Math.PI)*s.arc,s.z=s.z0+(s.to[2]-s.z0)*r):(s.vy-=s.g*n,s.x+=s.vx*n,s.y=Math.max(.05,s.y+s.vy*n),s.z+=s.vz*n);let a=s.to?s.s:s.s+(s.s1-s.s)*r;Ns.setMatrixAt(t,wi.compose(Us.set(s.x,s.y,s.z),Ds.setFromAxisAngle(ow,s.to?0:s.t*11+i),Fs.setScalar(a))),Ns.setColorAt(t++,Ls.set(s.c))}Ns.count=t,Ns.instanceMatrix.needsUpdate=!0,Ns.instanceColor.needsUpdate=!0;for(let i of _1)i.t+=n,i.m.visible=i.t<.3,i.m.material.opacity=.85*(1-i.t/.3);dw(n),_w(n);for(let i of Mn.values())if(i.jolt>0){i.jolt=Math.max(0,i.jolt-n*4);let s=i.jolt*i.jolt*.07;i.mesh.rotation.z=Math.sin(e*60)*s*.35,i.mesh.rotation.x=Math.cos(e*53)*s*.35}for(let i in bp)bp[i].end();Yf.count=fo,Yf.instanceMatrix.needsUpdate=!0,fo=0,Yr.count=Zr,Yr.visible=Zr>0,Zr&&(Yr.instanceMatrix.needsUpdate=Yr.instanceColor.needsUpdate=!0),Zr=0,mw(n),yw(n),bw(n),fn.render(it,Vi);for(let i in Mp)Mp[i].count=0}var cr,ro,Wl,gp={};function Tw(n,e=1,t=!1){let i=n+e+t;if(gp[i])return gp[i];if(!cr){cr=new Fl({alpha:!0,antialias:!0,preserveDrawingBuffer:!0}),cr.setSize(256,256),cr.toneMapping=ja,cr.toneMappingExposure=1,ro=new Nr,ro.add(new Xa("#ffffff","#d8dcc8",2.5));let p=new qa("#fff0d0",3);p.position.set(-4,9,7),ro.add(p),Wl=new Rn(24,1,.1,100)}let s=new Di,r=[new Bn({vertexColors:!0,roughness:.8}),new Bn({vertexColors:!0,roughness:.4})],a,o,l=!1;if(Bf[n]){l=!0;let p=n.replace(/\d$/,""),y=p==="drone",g=p==="robot",x=[],b=Mi(),S=b.p;S[T.sq]=1,y?S[T.pitch]=.15:Object.entries({tx:.06,ty:.3,hy:-.12,hx:-.02,hz:.06,aLx:.15,aLz:-.42,eL:-1,aRx:-.62,aRz:.22,eR:-1.55,tL:-.1,tR:.2,kR:.15}).forEach(([_,w])=>S[T[_]]=w);for(let _ of up(n)){let w=new tt(_.g,r[0]);w.add(new tt(_.g,ea)),w.position.set(..._.p);let v=(m1[_.j]||[]).map(m=>m?S[T[m]]:0);w.rotation.set(v[0]||0,v[1]||0,v[2]||0,"YXZ"),(_.parent<0?s:x[_.parent]).add(w),x.push(w)}s.rotation.y=y?.6:.12,y&&(s.rotation.x=.35),a=y?0:g?2.1:t?1.36:1.9,o=y?.6:g?.82:t?.74:.43}else{let p=new tt(fs(n,e),r);p.add(new tt(p.geometry,ea));let y=Ue.buildings[n];s.add(p),a=p.geometry.boundingBox.max.y,o=Math.hypot(y.w,y.d,a)*.52}ro.add(s);let c=a/2,h=o/Math.sin(.209);l?Wl.position.set(0,c+h*.03,h):Wl.position.set(h*.57,c+h*.58,h*.57),Wl.lookAt(0,c,0);let f=t?512:256;cr.setSize(f,f);let u=ds.uRes.value.clone(),d=ds.uPx.value;return ds.uRes.value.set(f,f),ds.uPx.value=t?3.4:l?2.4:1.5,cr.render(ro,Wl),ds.uRes.value.copy(u),ds.uPx.value=d,ro.remove(s),r.forEach(p=>p.dispose()),gp[i]=cr.domElement.toDataURL()}var bo=[[9,66],[17,43],[27,63],[33,33],[43,52],[50,24],[57,45],[66,64],[70,31],[79,50],[86,27],[93,56]],Os=(n=>()=>(n=n*16807%2147483647)/2147483647)(77),sa=2e3,Zp=900,M1=([n,e])=>[n/100*sa,e/100*Zp],Ew=(n,e,t=1)=>`<g transform="translate(${n} ${e}) scale(${t})"><ellipse cx="6" cy="4" rx="22" ry="7" fill="#1c3a08" opacity=".35"/><path d="M-3 0h6l-1-22h-4z" fill="#5a3a22"/><circle cy="-32" r="19" fill="#3c7a1c"/><circle cx="-6" cy="-38" r="12" fill="#5fa32a"/></g>`,Aw=(n,e,t=1)=>`<g transform="translate(${n} ${e}) scale(${t})"><ellipse cx="10" cy="2" rx="22" ry="6" fill="#1c3a08" opacity=".35"/><path d="M-3 0Q4-26 0-50h5Q10-24 5 0z" fill="#7a5230"/>${[-150,-115,-65,-30,10,170].map(i=>`<path d="M2-50q18-14 34 2q-18-4-34-2z" fill="${i%20?"#4f9424":"#6fb52e"}" transform="rotate(${i} 2 -50)"/>`).join("")}</g>`;function w1(){let n="";for(let a=0;a<120;a++){let o=Os()*sa,l=50+Os()*560,c=640+Math.sin(o/170)*45+Math.sin(o/61)*14;l>c-60||bo.some(h=>{let[f,u]=M1(h);return Math.hypot(f-o,(u-l)*1.3)<105})||(n+=l>c-130||a%5===0?Aw(o,l,.8+Os()*.5):Ew(o,l,.7+Os()*.6))}let e=(a,o=1)=>{let l=`M0 0H${sa}V${640+a}`;for(let c=sa;c>=0;c-=20)l+=`L${c} ${(640+Math.sin(c/170)*45+Math.sin(c/61)*14*o+a).toFixed(0)}`;return l+"Z"},t="",i=null;for(let a of bo){let[o,l]=M1(a);t+=i?`C${(i[0]+o)/2} ${i[1]} ${(i[0]+o)/2} ${l} ${o} ${l}`:`M-40 ${l+40}L${o} ${l}`,i=[o,l]}let s=(a,o,l)=>`<path d="M${a} ${o}q${l*.3} -46 ${l*.55} -30t${l*.45} 26l-14 60q-${l*.3} 34 -${l*.5} 10t-${l*.42} -4z" fill="#8a4e22"/><path d="M${a} ${o}q${l*.3} -46 ${l*.55} -30t${l*.45} 26q-${l*.3} 22 -${l*.5} 8t-${l*.5} -4z" fill="#9ccb2c"/><path d="M${a+l*.25} ${o+10}l8 42M${a+l*.5} ${o+12}l-4 46M${a+l*.75} ${o+8}l4 40" stroke="#5e3112" stroke-width="7" fill="none"/>`,r=(a,o,l,c)=>`<g transform="translate(${a} ${o})"><g class="boat" style="animation-delay:-${c}s"><path d="M-44 0h92l-16 24h-62z" fill="${l}" stroke="#26132c" stroke-width="4"/><path d="M-14 0v-20h34v20z" fill="#fff" stroke="#26132c" stroke-width="4"/><path d="M4-20v-46l34 40z" fill="#ffc42e" stroke="#26132c" stroke-width="4"/><path d="M-60 30q30 -8 60 0t64 0" stroke="#fff" stroke-width="5" opacity=".6" fill="none"/></g></g>`;return`<svg viewBox="0 0 ${sa} ${Zp}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="sea" x2="0" y2="1"><stop stop-color="#2fa9cf"/><stop offset="1" stop-color="#0b4f86"/></linearGradient><linearGradient id="land" x2="0" y2="1"><stop stop-color="#5f971a"/><stop offset="1" stop-color="#a9d232"/></linearGradient></defs><rect width="${sa}" height="${Zp}" fill="url(#sea)"/>
<path d="${e(66,.6)}" fill="#7ad0dc" opacity=".45"/><path d="${e(40)}" fill="#bfeae2" opacity=".6"/><path d="${e(26)}" fill="#f0d48c"/><path d="${e(-8)}" fill="#c9a254"/><path d="${e(-14)}" fill="url(#land)"/>
${Array.from({length:26},()=>`<ellipse cx="${Os()*sa|0}" cy="${Os()*560|0}" rx="${60+Os()*120|0}" ry="${20+Os()*34|0}" fill="${Os()>.5?"#c2e04c":"#4f8414"}" opacity=".3"/>`).join("")}${s(120,110,240)}${s(760,90,320)}${s(1440,95,260)}${s(1080,470,200)}
<path d="M1235 0q-50 190 20 330t-40 430" stroke="#e9cf86" stroke-width="58" fill="none"/><path d="M1235 0q-50 190 20 330t-40 430" stroke="#39aed0" stroke-width="42" fill="none"/>
<path d="${t}" fill="none" stroke="#2a2014" stroke-width="36" stroke-linecap="round"/><path d="${t}" fill="none" stroke="#f0dfb4" stroke-width="31" stroke-linecap="round"/><path d="${t}" fill="none" stroke="#3a3547" stroke-width="24" stroke-linecap="round"/><path d="${t}" fill="none" stroke="#efe9da" stroke-width="3" stroke-dasharray="18 14"/>${n}${r(420,800,"#c4202e",0)}${r(1080,840,"#2375c9",2)}${r(1690,780,"#1f9e6d",4)}</svg>`}var Mo=n=>`<svg class="sky" viewBox="0 0 400 90" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path fill="${n}" d="M0 90V62h18V44h26v18h14V30h8v-8h20v8h8v32h16V52h12l10-9 10 9h12v10h12V20h30v-9h22v51h14V36h28v26h16V50q12-14 24 0v12h14V26h10v-6h22v6h10v36h16V46h24v16h20v28z"/></svg>`;var Xi=Ue.GRID,mr=Ue.buildings,su=Xi/2,Jp=[{id:"castle",name:"Strong heart",about:"A wall around AB4, with your defences close to it."},{id:"trap",name:"One way in",about:"The wall has one opening. Every defence waits there."},{id:"crowd",name:"Student shield",about:"AB1, AB3 and the halls stand around AB4, so everyone throws together."}],Ql=["projector","bowler","sprinkler"],ru=["hall","rasg","ab1","lab"],Rw={castle:[...Ql,"lab",...ru,"club","store","food","cafe"],trap:[...Ql,...ru,"club","store","food","cafe"],crowd:["ab1","hall","lab","rasg",...Ql,"club","store","food","cafe"]};function S1(n,e){let t=new Uint8Array(Xi*Xi).fill(1),i=[],s=n.filter(v=>v.type==="wall"),r=n.find(v=>v.type==="ab4"),a=n.find(v=>v.type==="gate");if(!r)return null;let o=(v,m,M,I,R,N)=>{if(v<1||m<1||v+M>Xi-1||m+I>Xi-1)return!1;for(let F=v-R;F<v+M+R;F++)for(let L=m-R;L<m+I+R;L++){let k=t[L*Xi+F],W=F<v||F>=v+M||L<m||L>=m+I;if(k!==1&&!(N&&k===2&&W))return!1}return!0},l=(v,m,M)=>{let I=mr[v.type];for(let R=m;R<m+I.w;R++)for(let N=M;N<M+I.d;N++)t[N*Xi+R]=v.type==="wall"?2:0;i.push({id:v.id,type:v.type,lvl:v.lvl,x:m,y:M})},c=(v,m,M,I)=>{let R=mr[v.type];for(let N of[1,0]){let F=null,L=1e9;for(let k=1;k<Xi-R.w;k++)for(let W=1;W<Xi-R.d;W++){let $=Math.hypot(k+R.w/2-m,W+R.d/2-M);$<L&&o(k,W,R.w,R.d,N,I)&&(L=$,F=[k,W])}if(F)return l(v,...F),!0}return!1};l(r,su-3+1,su-3+1);let h=su+.5,f=su+.5,u=e==="trap"?3:0,d=e==="crowd"?0:Math.min(24,Math.floor((s.length+u+4)/4)),p=[],y=[...s],g=[];if(d>=9){let v=Math.round(h-d/2),m=v,M=v+d-1,I=v+(d>>1);for(let R=0;R<d;R++)for(let[N,F]of[[v+R,M],[v+R,m],[v,m+R],[M,m+R]])!(u&&F===M&&Math.abs(N-I)<2)&&!p.some(L=>L[0]===N&&L[1]===F)&&p.push([N,F]);for(let R=2;R<d/2-1;R++)g.push([I-R,M+1],[I+R,M+1]);for(let[R,N]of p)y.length&&l(y.pop(),R,N);if(u)for(let R=M-1;R<=M+2;R++)for(let N=I-1;N<=I+1;N++)t[R*Xi+N]=3}let x=f+Math.max(d/2,5);a&&c(a,h,e==="trap"&&d>=9?x+4:x+3);let b=v=>{let m=Rw[e].indexOf(v.type);return m>=0?m:mr[v.type].extra?60:30},S=n.filter(v=>v!==r&&v!==a&&v.type!=="wall").sort((v,m)=>b(v)-b(m)||mr[m.type].w*mr[m.type].d-mr[v.type].w*mr[v.type].d),_=0;for(let v of S){let m=Ql.includes(v.type),M=_++*2.4+.6,I=m&&e==="trap"?[h+(_%2?4:-4),x-1]:m?[h+Math.cos(M)*5,f+Math.sin(M)*5]:e==="crowd"&&ru.includes(v.type)?[h+Math.cos(M)*4,f+Math.sin(M)*4]:[h,f];if(!c(v,...I,m))return null}let w=i.filter(v=>Ql.includes(v.type)||ru.includes(v.type)||v.type==="ab4");for(let[v,m]of g)y.length&&o(v,m,1,1,0)&&l(y.pop(),v,m);for(let v of w){let m=mr[v.type],M=v.y+m.d+1,I=v.y-2,R=v.y+m.d/2>=f?M:I;for(let N=v.x;N<v.x+m.w&&y.length;N++)o(N,R,1,1,0)&&l(y.pop(),N,R)}for(;y.length;)if(!c(y.pop(),h,Xi-3))return null;return i}var zs={ab4:{name:"Computer class",board:'print("Hello VIU")',events:["powercut","robot"]},ab1:{name:"English class",board:"My university",events:["paper","party"]},ab3:{name:"Science lab",board:"Today: a safe mix",events:["boom","robot"]}},ra={start:3.6,end:13.5,pay:150,wait:4*6e4,boost:1.25,boostTime:10*6e4},Kp=n=>n==="lab"?"ab3":n,T1=(n,e)=>{let t=zs[n].events;return t[(t.indexOf(e)+1)%t.length]};var{hypot:oa,abs:wo,max:Cw,min:la,sin:aa,atan2:au,PI:ou,random:oi,sign:jp}=Math,ec=(n,e,t)=>Cw(e,la(t,n)),li=(n,e)=>oa(n.x-e.x,n.z-e.z),Qp={field:{side:"foot",L:2.62,Z:1.42,top:1.55,spots:[[-2.4,0],[-1.35,-.75],[-1.1,.8],[.15,-.1]],ball:"foot"},court:{side:"hoop",L:1.98,Z:1.05,top:1.6,spots:[[-1.3,0],[-.7,-.75],[-.3,.7]],ball:"hoop"}},lu=class{constructor(e){this.kind=e,this.k=Qp[e],this.foot=e==="field",this.score=[0,0],this.pause=0,this.cheer=-1,this.b={x:0,y:.1,z:0,vx:0,vz:0,roll:0},this.owner=null,this.fly=null,this.last=null,this.free=0,this.p=[0,1].flatMap(t=>this.k.spots.map(([i,s],r)=>({s:t,i:r,d:t?-1:1,hx:t?-i:i,hz:t?-s:s,x:t?-i:i,z:t?-s:s,vx:0,vz:0,yaw:t?-ou/2:ou/2,r:Mi(),act:"",actT:0,hold:0,shots:0,keeper:this.foot&&r===0,wob:oi()*6}))),this.take(this.p[this.k.spots.length-1])}take(e){this.owner=this.last=e,this.fly=null,e.hold=.7+oi()*1.3,this.b.vx=this.b.vz=0}act(e,t,i){e.act=t,e.actT=i}arc(e,t,i,s){let r=this.b;this.fly={x:r.x,y:r.y,z:r.z,to:e,d:t,h:i,t:0,then:s},this.owner=null}pass(e){let t=null,i=-9;for(let r of this.p)if(r.s===e.s&&r!==e&&!(r.keeper&&!e.keeper)){let a=li(e,r),o=la(...this.p.filter(c=>c.s!==e.s).map(c=>li(c,r))),l=(r.x-e.x)*e.d*.5+o*.9-wo(a-1.4)*.5+oi()*.6;l>i&&(i=l,t=r)}if(!t)return;e.yaw=au(t.x-e.x,t.z-e.z),this.last=e,this.free=.22;let s=li(e,t);if(this.foot){this.act(e,"kick",.3);let r=1.6+s*1.35,a=s||1;this.b.vx=(t.x+t.vx*.3-this.b.x)/a*r,this.b.vz=(t.z+t.vz*.3-this.b.z)/a*r,this.owner=null}else this.act(e,"chest",.3),this.arc([t.x+t.vx*.25,.62,t.z+t.vz*.25],.22+s*.14,.18,()=>{let r=this.p.reduce((a,o)=>li(o,this.b)<li(a,this.b)?o:a);li(r,this.b)<.6?this.take(r):this.drop()})}drop(){this.b.vx=(oi()-.5)*1.6,this.b.vz=(oi()-.5)*1.6,this.fly=null,this.owner=null,this.free=0}shoot(e){let{L:t}=this.k,i=this.b;if(this.last=e,e.yaw=e.d*ou/2,this.foot){this.act(e,"kick",.35);let s=(oi()-.5)*1.25,r=oa(e.d*t-i.x,s-i.z)||1;i.vx=(e.d*t-i.x)/r*5.4,i.vz=(s-i.z)/r*5.4,i.shot=oi()<.5,this.free=.16,this.owner=null}else{this.act(e,"shoot",.75);let s=oi()<.6,r=s?0:.16;this.b.y=1.1,this.arc([e.d*(t-.3)-e.d*r,1.62,r*(oi()-.5)],.72,.75,()=>{s?(this.goal(e.s),this.fly={x:i.x,y:1.6,z:i.z,to:[i.x,.1,i.z],d:.38,h:0,t:0,then:()=>{this.fly=null}}):this.arc([i.x-e.d*(.4+oi()*.9),.1,(oi()-.5)*1.7],.55,.3,()=>this.drop())})}}goal(e){this.score[e]++,this.cheer=e,this.pause=2.3}restart(){this.pause=0;let e=1-this.cheer;this.cheer=-1;let t=this.p.find(i=>i.s===e&&i.i===this.k.spots.length-1);this.foot?this.b.x=this.b.z=0:(this.b.x=t.x,this.b.z=t.z),this.b.vx=this.b.vz=0,this.b.y=.1,this.take(t)}update(e,t){e=la(e,.05);let{L:i,Z:s,top:r}=this.k,a=this.b,o=this.p;this.free-=e,this.pause>0&&(this.pause-=e)<=0&&this.restart();let l=this.pause<=0,c=this.owner,h=[0,1].map(f=>o.filter(u=>u.s===f&&!u.keeper).reduce((u,d)=>!u||li(d,a)<li(u,a)?d:u,null));for(let f of o){let u,d,p=r,y=ec(a.x*f.d*.55+(c?c.s===f.s?.55:-.35:0),-1.1,1.3);u=f.hx+f.d*y,d=f.hz*.8+a.z*.25+aa(t*.6+f.wob)*.22,l?f.keeper?(u=-f.d*(i-.2),d=ec(a.z*.6,-.42,.42),f===c&&(u+=f.d*.3),p=1.5):f===c?(u=f.d*(i-(this.foot?.6:.75)),d=ec(aa(t*1.3+f.wob)*s*.7,-s,s),p=r*.82):f===h[f.s]&&!(c&&c.s===f.s)&&(u=c?a.x-f.d*.12:a.x+a.vx*.15,d=a.z+(c?0:a.vz*.15),p=r*1.06):(u=f.s===this.cheer?f.x:f.hx,d=f.s===this.cheer?f.z:f.hz,p=1),u=ec(u,-i-.1,i+.1),d=ec(d,-s,s);let g=u-f.x,x=d-f.z,b=oa(g,x),S=f.act==="shoot"?0:la(p,b*3.4),_=1-Math.exp(-e*6);f.vx+=((b>.02?g/b*S:0)-f.vx)*_,f.vz+=((b>.02?x/b*S:0)-f.vz)*_;for(let v of o)if(v!==f){let m=f.x-v.x,M=f.z-v.z,I=oa(m,M);I<.36&&I>.001&&(f.x+=m/I*(.36-I)*.3,f.z+=M/I*(.36-I)*.3)}f.x+=f.vx*e,f.z+=f.vz*e,f.speed=oa(f.vx,f.vz),(f.act!=="shoot"&&(f.actT-=e)<=0||f.act==="shoot"&&(f.actT-=e)<=0)&&(f.act="");let w=f.speed>.25?au(f.vx,f.vz):au(a.x-f.x,a.z-f.z);f.act||(w-=f.yaw,f.yaw+=au(aa(w),Math.cos(w))*la(1,e*9))}if(this.fly){let f=this.fly;f.t+=e;let u=la(1,f.t/f.d);a.x=f.x+(f.to[0]-f.x)*u,a.z=f.z+(f.to[2]-f.z)*u,a.y=f.y+(f.to[1]-f.y)*u+aa(u*ou)*f.h,a.roll+=e*8,u>=1&&(this.fly=null,f.then?.())}else if(this.owner&&l){let f=this.owner,u=aa(f.yaw),d=Math.cos(f.yaw),p=1-Math.exp(-e*16),y=f.x+u*.24,g=f.z+d*.24,x=.09;if(this.foot){let _=.05*aa(t*9);y+=u*_,g+=d*_}else y=f.x+u*.2-d*.17,g=f.z+d*.2+u*.17,x=.1+wo(aa(t*7.5))*.48;a.x+=(y-a.x)*p,a.z+=(g-a.z)*p,a.y=(this.foot,x),a.roll+=f.speed*e*9,f.hold-=e;let b=i-f.x*f.d,S=o.filter(_=>_.s!==f.s&&!_.keeper).reduce((_,w)=>li(w,f)<li(_,f)?w:_);!f.keeper&&b<(this.foot?1.75:1.45)&&b>(this.foot?0:.4)&&f.hold<1.1?this.shoot(f):f.hold<=0?this.pass(f):li(S,f)<.4&&oi()<e*1.1&&(oi()<.45?this.take(S):this.pass(f))}else if(!this.owner){let f=Math.exp(-e*(this.foot?.9:1.8));a.vx*=f,a.vz*=f,a.x+=a.vx*e,a.z+=a.vz*e,a.y+=(.09-a.y)*la(1,e*12),a.roll+=oa(a.vx,a.vz)*e*9;let u=s+.22;if(wo(a.z)>u&&(a.z=jp(a.z)*u,a.vz*=-.5),this.foot&&l&&wo(a.x)>i)if(wo(a.z)<.46)this.goal(a.x>0?0:1),a.vx*=.25,a.vz*=.25;else{let d=o.find(p=>p.keeper&&p.d===-jp(a.x));a.x=d.x,a.z=d.z,this.take(d)}if(wo(a.x)>i+.3&&(a.x=jp(a.x)*(i+.3),a.vx=0),l&&this.owner===null){for(let d of o)if(li(d,a)<.27&&(this.free<=0||d!==this.last)&&!(d.keeper&&a.shot&&oa(a.vx,a.vz)>2.5)){a.shot=!1,this.take(d),d.keeper&&(d.hold=.8);break}}}return this}state(e){return this.pause>0&&e.s===this.cheer?"cheer":e.act||(!this.foot&&e===this.owner?"dribble":!this.foot&&this.owner&&this.owner.s!==e.s&&li(e,this.owner)<.7?"guard":"")}};var E1={ab4:[[17,17]],hall:[[7,7],[11,7],[7,11]],ab1:[[15,7],[20,7],[11,11]],lab:[[25,7]],store:[[7,15],[7,19],[7,23]],club:[[17,12]],food:[[24,11],[24,17],[24,23]],pool:[[28,11]],golf:[[29,15]],garden:[[12,24],[28,23]],field:[[22,27]],court:[[5,32]],sprinkler:[[31,8],[13,15],[17,24],[8,29],[26,14]],projector:[[13,18],[17,27],[31,27]],bowler:[[13,21],[13,29],[30,20]],gate:[[17,36]],minar:[[13,33]],cafe:[[25,33]],busyard:[[33,23]],gym:[[32,4]],hyper:[[28,3]],innov:[[21,3]],rasg:[[34,15]],civil:[[33,20]],plane:[[16,3]],umbrella:[[24,21]]};function A1(n=Date.now()){let e=1,t=[],i=(a,o,l)=>t.push({id:e++,type:a,x:o,y:l,lvl:$e.maxLevel(a),until:0,last:n-6e5});for(let a in E1)for(let[o,l]of E1[a])i(a,o,l);for(let a=2;a<=37;a++)i("wall",a,2),(a<17||a>23)&&i("wall",a,37),a>2&&a<37&&(i("wall",2,a),i("wall",37,a));let s=$e.cap(t),r={};for(let a=1;a<=12;a++)r[a]=3;return{v:3,heroes:["antor","mishal","sohan","mysha","protoy"],ideas:s,cha:s,next:e,flowers:r,goal:99,drillAt:0,trained:999,drills:9,collected:!0,mute:!1,tiers:{student_m:2,student_f:2,associate:2,cr:2,ta:2,robot:2,drone:2},army:{student_m:26,student_f:32,associate:6,cr:4,ta:4,robot:6,drone:7},queue:[],trainEnd:0,buildings:t}}var gr=(n,e,t=0,i=1e15)=>Number.isFinite(n)?Math.min(i,Math.max(t,n)):e,Iw=n=>n&&typeof n=="object"&&!Array.isArray(n)?n:{},cu=n=>Array.isArray(n)?n:[];function R1(n,e){let t=Ue.buildings,i=new Set,s={},r=1;for(let o of n.buildings)Number.isInteger(o?.id)&&(r=Math.max(r,o.id+1));n.buildings=n.buildings.filter(o=>o&&t[o.type]&&Number.isInteger(o.x)&&Number.isInteger(o.y)&&o.x>=0&&o.y>=0&&o.x+t[o.type].w<=Ue.GRID&&o.y+t[o.type].d<=Ue.GRID&&(s[o.type]=(s[o.type]||0)+1)<=Math.max(...t[o.type].count)),n.buildings.some(o=>o.type==="ab4")||(n.buildings=e.buildings);for(let o of n.buildings)(!Number.isInteger(o.id)||i.has(o.id))&&(o.id=r++),i.add(o.id),o.lvl=Math.round(gr(o.lvl,1,0,$e.maxLevel(o.type))),o.until=gr(o.until,0),o.last=gr(o.last,Date.now()),o.type==="ab4"&&!o.lvl&&(o.lvl=1);n.next=Math.max(gr(n.next,1),r);let a=$e.cap(n.buildings);for(let o of["ideas","cha"])n[o]=gr(n[o],e[o],0,a);for(let o of["drillAt","trained","drills","goal","trainEnd"])n[o]=gr(n[o],0);for(let o of["army","flowers","tiers"])n[o]=Iw(n[o]);for(let o in n.army)Mt[o]?n.army[o]=Math.round(gr(n.army[o],0,0,500)):delete n.army[o];for(let o in n.flowers)Ue.rivals[o-1]?n.flowers[o]=Math.round(gr(n.flowers[o],0,0,3)):delete n.flowers[o];for(let o in n.tiers)Mt[o]?.tiers?.[n.tiers[o]-1]||delete n.tiers[o];if(n.queue=cu(n.queue).filter(o=>Mt[o]&&!Mt[o].hero),n.done!==void 0&&(n.done=cu(n.done).filter(Number.isInteger)),n.heroes!==void 0&&(n.heroes=cu(n.heroes).filter(o=>Mt[o]?.buy)),n.team!==void 0){let o=cu(n.team).filter(l=>l==="shadman"||n.heroes?.includes(l)).slice(0,3);o.length?n.team=o:delete n.team}return n.player!==void 0&&(n.player=String(n.player).slice(0,20)),n.cut&&!(Ue.rivals[n.cut.n-1]&&n.cut.army&&Number.isFinite(n.cut.percent))&&(n.cut=null),n}var Ti=location.hash==="#max";addEventListener("hashchange",()=>location.reload());var{cam:De,thumb:ms}=iu,ht=n=>document.querySelector(n),ft=Ue.GRID,cc="daffodil-rumble-3d",Lt=()=>Date.now(),ot=Ue.buildings,vt=Ue.troops,fa=ht("#view"),im=ht("#over"),ce=im.getContext("2d"),Yt=n=>Math.floor(n).toLocaleString("en"),Co=n=>n>=3600?`${n/3600|0}h ${n%3600/60|0}m`:n>=60?`${n/60|0}m ${n%60|0}s`:`${Math.ceil(n)}s`,Ct=(n,e=32)=>`<svg viewBox="0 0 ${e} ${e}" aria-hidden="true">${n}</svg>`,Bs='fill="none" stroke-linecap="round" stroke-linejoin="round"',sm=(n,e,t)=>[0,60,120,180,240,300].map((i,s)=>`<ellipse cx="16" cy="7.5" rx="4.6" ry="7" fill="${s%2?n:e}" transform="rotate(${i} 16 16)"/>`).join("")+`<circle cx="16" cy="16" r="5.4" fill="${t}"/><circle cx="16" cy="16" r="2.8" fill="#00000055"/>`,At={ideas:Ct('<path d="M16 3a10 10 0 0 0-6 18c1 1 1.500 2 1.500 3.500h9c0-1.500.5-2.500 1.500-3.500A10 10 0 0 0 16 3z" fill="#ffd43b" stroke="#5a3a00" stroke-width="2"/><path d="M12 27h8M13 30h6" stroke="#dfe6ea" stroke-width="2.500" stroke-linecap="round"/><path d="M11 12a5 5 0 0 1 4-4" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>'),cha:Ct('<path d="M22 14h3a4 4 0 0 1 0 8h-3" stroke="#5a2408" stroke-width="5" fill="none"/><path d="M22 14h3a4 4 0 0 1 0 8h-3" stroke="#fff" stroke-width="2.500" fill="none"/><path d="M5 11h18l-1.500 13a4 4 0 0 1-4 3.500h-7a4 4 0 0 1-4-3.500z" fill="#fff" stroke="#5a2408" stroke-width="2"/><ellipse cx="14" cy="12" rx="8" ry="2.500" fill="#c65a22"/><path d="M11 7q-2-2 0-4M16 7q-2-2 0-4" stroke="#fff" stroke-width="2" fill="none"/>'),raid:Ct(`<circle cx="16" cy="16" r="10" ${Bs} stroke="#ffd43b" stroke-width="3.500"/><path d="M16 2v9M16 21v9M2 16h9M21 16h9" ${Bs} stroke="#fff" stroke-width="3"/><circle cx="16" cy="16" r="2.500" fill="#ff4b6e"/>`),shop:Ct('<path d="M4 14v14h24V14" fill="#fff"/><path d="M3 5h26l2 9H1z" fill="#ffc42e"/><path d="M8 5h5l-1 9H6zM18 5h5l3 9h-6z" fill="#e2446b"/><path d="M7 18h8v10H7z" fill="#5d2468"/><path d="M18 18h7v5h-7z" fill="#5ab4dd"/>'),squad:Ct('<circle cx="16" cy="9" r="5.500" fill="#ffd9b8"/><path d="M6 28c0-8 4-12 10-12s10 4 10 12z" fill="#ffc42e"/><circle cx="6.500" cy="13" r="3.800" fill="#ffd9b8"/><path d="M0 28c0-6 2-9 6-9 1 0 2 .3 2.500.8C6.500 22 6 25 6 28z" fill="#fff"/><circle cx="25.500" cy="13" r="3.800" fill="#ffd9b8"/><path d="M32 28c0-6-2-9-6-9-1 0-2 .3-2.500.8C25.500 22 26 25 26 28z" fill="#fff"/>'),star:Ct(sm("#ffe27a","#ffc42e","#f0862a")),on:Ct(`<path d="M4 12v8h6l8 7V5l-8 7z" fill="#fff"/><path d="M22 11q4 5 0 10M26 7q7 9 0 18" ${Bs} stroke="#ffd43b" stroke-width="2.500"/>`),off:Ct(`<path d="M4 12v8h6l8 7V5l-8 7z" fill="#cbb6d2"/><path d="M22 12l8 8M30 12l-8 8" ${Bs} stroke="#ff6a8a" stroke-width="3"/>`),book:Ct('<path d="M16 8C12 5 7 5 3 6v19c4-1 9-1 13 2 4-3 9-3 13-2V6c-4-1-9-1-13 2z" fill="#fff" stroke="#3a1444" stroke-width="1.5"/><path d="M16 8v19M6 11c3-.5 5 0 7 1M6 16c3-.5 5 0 7 1M19 12c2-1 4-1.500 7-1M19 17c2-1 4-1.500 7-1" fill="none" stroke="#c2186b" stroke-width="2" stroke-linecap="round"/>'),heart:Ct('<path d="M16 28C6 20 2 15 2 10a7 7 0 0 1 14-2 7 7 0 0 1 14 2c0 5-4 10-14 18z" fill="#fff"/><path d="M18 9l-7 9h5l-2 7 8-10h-5z" fill="#ff3d8b"/>'),bus:Ct('<path d="M3 7a3 3 0 0 1 3-3h20a3 3 0 0 1 3 3v17H3z" fill="#2aa35f"/><path d="M6 8h9v7H6zM17 8h9v7h-9z" fill="#dff3fb"/><path d="M3 18h26v2H3z" fill="#ffc42e"/><circle cx="9" cy="25" r="3.500" fill="#1d1a20" stroke="#fff" stroke-width="1.500"/><circle cx="23" cy="25" r="3.500" fill="#1d1a20" stroke="#fff" stroke-width="1.500"/>'),rally:Ct('<path d="M4 13v7h5l12 7V6L9 13z" fill="#fff"/><path d="M9 20l2 8h4l-2-7" fill="#ffc42e"/><path d="M25 11l4-3M26 16.500h5M25 22l4 3" stroke="#ffd43b" stroke-width="3" stroke-linecap="round"/>'),home:Ct('<path d="M16 3L2 16h4v12h7v-8h6v8h7V16h4z" fill="#fff" stroke="#1d1a20" stroke-width="1.500"/>'),gear:Ct(`<g stroke="#fff" stroke-width="6">${[0,45,90,135].map(n=>`<path d="M16 3v26" transform="rotate(${n} 16 16)"/>`).join("")}</g><circle cx="16" cy="16" r="9.500" fill="#fff"/><circle cx="16" cy="16" r="4.500" fill="#5d2468"/>`),info:Ct('<path d="M4 6h24v16H15l-6 6v-6H4z" fill="#35c3d6" stroke="#0d4a55" stroke-width="2"/><path d="M9 11h14M9 16h9" stroke="#fff" stroke-width="2.500"/>'),up:Ct('<path d="M16 3l11 12h-6v13H11V15H5z" fill="#5fd33a" stroke="#174d0a" stroke-width="2" stroke-linejoin="round"/>'),cup:Ct('<path d="M9 4h14v8a7 7 0 01-14 0z" fill="#ffc42e" stroke="#7a4a00" stroke-width="1.500"/><path d="M9 6H4c0 5 2 7 6 8M23 6h5c0 5-2 7-6 8" fill="none" stroke="#ffc42e" stroke-width="2.500"/><path d="M14 19h4v5h4v4H10v-4h4z" fill="#f0861f" stroke="#7a4a00" stroke-width="1.500"/>'),build:Ct(`<path d="M5 27L18 14" ${Bs} stroke="#d99a4e" stroke-width="5"/><path d="M13 6l6-3 9 9-3 6-4-4-3 2-5-5 2-3z" fill="#dfe6ea" stroke="#3a3547" stroke-width="1.500"/>`),move:Ct(`<path d="M16 3v26M3 16h26M16 3l-4 5M16 3l4 5M16 29l-4-5M16 29l4-5M3 16l5-4M3 16l5 4M29 16l-5-4M29 16l-5 4" ${Bs} stroke="#3a3547" stroke-width="3.500"/>`),clock:Ct(`<circle cx="16" cy="18" r="11" fill="#fff" stroke="#174d0a" stroke-width="2.500"/><path d="M13 3h6M16 4v4M16 18l5-5" ${Bs} stroke="#174d0a" stroke-width="3"/>`),bed:Ct('<path d="M3 15L16 4l13 11v13H3z" fill="#fff"/><path d="M12 18h8v10h-8z" fill="#5d2468"/>'),badge:Ct(`<circle cx="16" cy="16" r="14" fill="#ffc42e" stroke="#7a4a00" stroke-width="2"/><g transform="translate(3.200 3.200) scale(.8)">${sm("#fff","#ffe9b0","#f0862a")}</g>`),shield:Ct('<path d="M16 3l11 4v9c0 7-5 11-11 13C10 27 5 23 5 16V7z" fill="#35c3d6" stroke="#0d4a55" stroke-width="2"/><path d="M16 6v20c5-2 8-5 8-10V9z" fill="#fff" opacity=".35"/>'),flag:Ct('<path d="M7 3v27" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M9 4h17l-5 6 5 6H9z" fill="#fff"/>'),tick:Ct(`<path d="M5 17l8 8L28 7" ${Bs} stroke="#fff" stroke-width="5"/>`),no:Ct(`<path d="M7 7l18 18M25 7L7 25" ${Bs} stroke="#fff" stroke-width="5"/>`),arrow:Ct('<path d="M4 12h13V5l12 11-12 11v-7H4z" fill="#ffc42e" stroke="#3a1444" stroke-width="2"/>')},vu=n=>"data:image/svg+xml,"+encodeURIComponent(n.replace("<svg",'<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"')),Pw=[vu(Ct(sm("#8d7a95","#77667f","#5d4d66"))),vu(At.star)],lm=n=>`<span class="fl">${[1,2,3].map(e=>`<img src="${Pw[+(e<=n)]}" alt="">`).join("")}</span>`,To={};for(let n of["ideas","cha"])To[n]=new Image,To[n].src=vu(At[n]);function J1(){let n=Lt(),e=(t,i,s,r)=>({id:t,type:i,x:s,y:r,lvl:1,until:0,last:n-6e5});return{v:3,tiers:{},ideas:900,cha:700,next:20,flowers:{},goal:0,drillAt:0,trained:0,drills:0,mute:!1,army:{},queue:[],trainEnd:0,buildings:[e(1,"ab4",17,17),e(2,"ab1",11,18),e(3,"food",24,17),e(4,"hall",12,23),e(5,"club",17,12),e(6,"sprinkler",23,23)]}}var O;{let n=localStorage.getItem(cc);try{O=JSON.parse(n)}catch{}if(!Array.isArray(O?.buildings)||!O.buildings.length){if(n)try{localStorage.setItem(cc+"-broken",n)}catch{}O=J1()}}if(!O.v){for(let e of O.buildings)e.x+=3,e.y+=3;let n=O.goal;O.goal+=(n>5)+(n>8)+(n>11),O.v=2}if(O.v<3){let n={fresher:"student_m",cricketer:"student_f"},e={};for(let t in O.army)e[n[t]||t]=O.army[t];O.army=e,O.queue=O.queue.map(t=>n[t]||t),O.tiers={},O.v=3}{let n=O.buildings.filter(e=>!ot[e.type]);n.length&&(O.buildings=O.buildings.filter(e=>ot[e.type]),O.cha+=300*n.length)}O=R1(O,J1());Ti&&(O=A1());var C1=!1,K1=!1;function fi(){if(!(Ti||K1))try{localStorage.setItem(cc,JSON.stringify(O))}catch{C1||(C1=!0,St("Progress cannot be saved in this browser window"))}}var Zi=n=>!!O.heroes?.includes(n),Gs=()=>O.team||=["shadman",...pa.filter(Zi)].slice(0,Do),cm=()=>Zi("protoy")?1.15:1,Dn=n=>O.buildings.filter(e=>e.type===n),_t=n=>Math.max(0,...Dn(n).map(e=>e.lvl)),hc=()=>$e.cap(O.buildings),Eo=()=>$e.space(O.buildings)+(Zi("sohan")?10:0),j1=()=>O.buildings.filter(n=>n.until).length,Ws=()=>Object.entries(O.army).reduce((n,[e,t])=>n+t*vt[e].space,0),hm=()=>O.queue.reduce((n,e)=>n+vt[e].space,0),fc=()=>Object.values(O.flowers).reduce((n,e)=>n+e,0),Ao=n=>ot[n].count[_t("ab4")-1],I1=()=>1+_t("lab"),ic=n=>Math.round(vt[n].cost*$e.cheapTrain(_t("hyper"))),ua=n=>O.tiers[n]||1,sc=n=>ms(lr(n,vt[n].hero?1:ua(n))),uc=n=>vt[n].time*1e3*$e.fastTrain(_t("gym"))*(Zi("mysha")?.8:1),Ro=(n,e)=>$e.time(n,e)*1e3*$e.fastBuild(_t("innov"))*(Zi("antor")?.9:1),Q1=()=>1+(Zi("mishal")?.1:0)+.05*O.buildings.filter(n=>ot[n.type].extra&&n.lvl).length,fm=n=>$e.rate(n.type,n.lvl)*Q1(),um=n=>!n.lvl||n.until?0:Math.min($e.holds(n.type,n.lvl),(Lt()-n.last)/6e4*fm(n)),br=(n,e)=>{let t=Math.max(0,Math.min(e,hc()-O[n]));return O[n]+=t,t},dc=[["We are safe at home, but the raids left us with almost nothing. Let us rebuild VIU! First, tap the food court or AB1 to collect what they made.",()=>O.collected],["We need more room. Open the shop and build the engineering complex.",()=>Dn("store").length],["Time to gather a squad. Open Squad and recruit 15 students.",()=>O.trained>=15],["Your squad is ready. Open Raid and win a daffodil at Practice Field.",()=>O.flowers[1]>0],["Upgrade AB4 to level 2. You will see it gain new floors.",()=>_t("ab4")>=2],["Build 10 pieces of brick wall to slow raiders down.",()=>Dn("wall").length>=10],["Raiders will come one day. Build the main gate in the Defence shop, and guards will watch the entrance.",()=>_t("gate")>=1],["Upgrade the auditorium to unlock the CR and the Student Associate.",()=>_t("club")>=2],["Build the AB3 labs. Research makes the whole squad stronger.",()=>_t("lab")>=1],["Try the defence drill in Raid. Can our campus hold?",()=>O.drills>0],["Build the gym, so your squad trains faster.",()=>_t("gym")>=1],["Win 9 daffodils in total.",()=>fc()>=9],["Upgrade AB4 to level 3.",()=>_t("ab4")>=3],["Build the football ground from Extras in the shop. Two teams will start to play.",()=>Dn("field").some(n=>n.lvl)],["Build the Shaheed Minar beside your gate.",()=>_t("minar")>=1],["Win 20 daffodils in total.",()=>fc()>=20],["Take AB4 all the way to level 5.",()=>_t("ab4")>=5],["Beat The Grand Faculty.",()=>O.flowers[12]>0]],Lw=["Morning cha","More room","Gather a squad","First daffodil","The tower grows","Good fences","Guard duty","New faces","Open the labs","Hold the campus","Warm up","Nine in bloom","Taller still","Time to play","We remember","Twenty in bloom","The full tower","The Grand Faculty"],ex=["Collect ideas or cha","Build the engineering complex","Recruit 15 students","Win a daffodil at Practice Field","Upgrade AB4 to level 2","Build 10 pieces of brick wall","Build the main gate","Upgrade the auditorium to level 2","Build the AB3 labs","Win the defence drill","Build the gym","Win 9 daffodils","Upgrade AB4 to level 3","Build the football ground","Build the Shaheed Minar","Win 20 daffodils","Upgrade AB4 to level 5","Win a daffodil at The Grand Faculty"],tx=n=>150+n*150,nx=()=>dc.findIndex((n,e)=>!O.done.includes(e)),_r=n=>!O.done.includes(n)&&!!dc[n]?.[1](),ix=()=>dc.map((n,e)=>e).filter(n=>!O.done.includes(n)).slice(0,5),dm=()=>ix().filter(_r);O.done||(O.done=dc.map((n,e)=>e).filter(n=>n<O.goal));var un;function ze(n,e=.08,t="triangle",i=.05,s=n,r=0){if(!(O.mute||!navigator.userActivation?.hasBeenActive))try{un=un||new AudioContext,un.state==="suspended"&&un.resume();let a=un.createOscillator(),o=un.createGain(),l=un.currentTime+r;a.type=t,a.frequency.setValueAtTime(n,l),a.frequency.exponentialRampToValueAtTime(s,l+e),o.gain.setValueAtTime(1e-4,un.currentTime),o.gain.setValueAtTime(i,l),o.gain.exponentialRampToValueAtTime(.001,l+e),a.connect(o).connect(un.destination),a.start(l),a.stop(l+e)}catch{}}var hu;function ci(n=.2,e=600,t=.2){if(!(O.mute||!navigator.userActivation?.hasBeenActive))try{if(un=un||new AudioContext,!hu){hu=un.createBuffer(1,un.sampleRate,un.sampleRate);let o=hu.getChannelData(0);for(let l=0;l<o.length;l++)o[l]=Math.random()*2-1}let i=un.currentTime,s=un.createBufferSource(),r=un.createBiquadFilter(),a=un.createGain();s.buffer=hu,r.type="lowpass",r.frequency.setValueAtTime(e,i),r.frequency.exponentialRampToValueAtTime(60,i+t),a.gain.setValueAtTime(n*.3,i),a.gain.exponentialRampToValueAtTime(.001,i+t),s.connect(r).connect(a).connect(un.destination),s.start(i,Math.random()*.3),s.stop(i+t),t>.15&&ze(95,t*.8,"sine",n*.22,34)}catch{}}var bu=!1;function sx(){bu=navigator.maxTouchPoints>0&&innerHeight>innerWidth&&innerWidth<=640,ht("#turn").hidden=!bu}async function Nw(){try{await document.documentElement.requestFullscreen({navigationUI:"hide"}),await screen.orientation.lock("landscape")}catch{}sx()}{let n=ht("#turn button");n.hidden=!(document.documentElement.requestFullscreen&&screen.orientation?.lock),n.onclick=Nw}var bt="home",Je=null,Vs="campus",st=null,Ne=null,ne=null,Nn=null,Mr=!0,P1={},L1,Yi=[];function St(n){let e=ht("#toast");e.textContent=n,e.classList.add("on"),clearTimeout(L1),L1=setTimeout(()=>e.classList.remove("on"),2400)}function rx(n,e){let t=[...n.childNodes],i=[...e.childNodes];if(t.length!==i.length||t.some((s,r)=>s.nodeName!==i[r].nodeName))return n.replaceChildren(...i);t.forEach((s,r)=>{let a=i[r];if(s.nodeType!==1){s.data!==a.data&&(s.data=a.data);return}if(s.dataset?.do!==a.dataset?.do)return s.replaceWith(a);for(let{name:o}of[...s.attributes])a.hasAttribute(o)||s.removeAttribute(o);for(let{name:o,value:l}of a.attributes)s.getAttribute(o)!==l&&s.setAttribute(o,l);rx(s,a)})}function nn(n,e){if(P1[n]===e)return;P1[n]=e;let t=ht(n),i=t.querySelector(".cards,.squad")?.scrollLeft,s=t.contains(document.activeElement)?document.activeElement.dataset.do:0,r=document.createElement("template");r.innerHTML=e,rx(t,r.content);let a=t.querySelector(".cards,.squad");a&&i&&(a.scrollLeft=i),s&&[...t.querySelectorAll("[data-do]")].find(o=>o.dataset.do===s)?.focus({preventScroll:!0})}var Dw="student_f2",ps=(n,e,t,i={})=>`<button class="gsq sh ${i.cls||""}" data-do="${n}" ${i.dis?"disabled":""}>${At[e]}<span>${t}</span>${i.cost?`<em>${At[i.res]}${Yt(i.cost)}</em>`:""}</button>`,Mu=n=>Math.max(5,Math.ceil((n.until-Lt())/1e3*3)),ca=(n,e,t,i="",s="")=>`<button class="sq sh ${i}" data-do="${n}" aria-label="${t}">${At[e]}${i.includes("big")?`<span>${t}</span>`:""}${s}</button>`,Uw=(n,e,t="",i)=>`<button class="btn sh ${t}" data-do="${n}" ${i?"disabled":""}>${e}</button>`,fu=n=>`<span data-until="${n}"></span>`,xu=(n,e)=>`<div class="sheetbox">${Mo("#1d0a26")}<div class="plaque sh"><span>${n}</span></div><button class="x sh" data-do="close" aria-label="Close">${At.no}</button><div class="in">${e}</div></div>`,uu=n=>`<div class="slab">${Mo("#1d0a26")}</div><div class="top"><div class="plaque sh"><span>${n}</span></div><button class="x sh" data-do="close" aria-label="Close">${At.no}</button></div>`,ax=n=>$e.loot(n)*cm()*((ne?.paid??O.flowers[n])===3?.4:1),Gn=null,gs={antor:["I am ANTOR. No machine can hide from me.","I switch off a defence, then you walk past it.","Your builders work faster with my tools."],mishal:["I am MISHAL. Give me a ball and one clear shot!","I kick the ball at their defences first.","After the raid, football on the ground?"],sohan:["I am SOHAN. Stand behind me.","My shield covers everyone who stays close.","I made room for 10 more students in the halls."],mysha:["I am MYSHA. Nobody gets left behind.","I only go where SHADMAN goes.","Stay near me and I will heal you.","New recruits are ready sooner now."],protoy:["I am PROTOY. Blink and you will miss me.","My lightning jumps from one guard to the next.","We bring home more from every raid now."],shadman:["I am SHADMAN. I protect this campus. I join every raid, and I guard our home.","Send me in first. I slam the ground and stun the guards.","AB4 is our heart. Keep it strong!","Bring MYSHA with me. Together we are much stronger.","Good work today. Now let us win more daffodils."]};function Fw(n,e){let t=r=>{let[a,o]=Ln(r.x,.8,r.z);return Math.hypot(a-n,o-e)},i=gn.filter(r=>gs[r.type]&&r.x!==void 0).sort((r,a)=>t(r)-t(a))[0];if(!i||t(i)>38*Math.max(.8,De.zoom))return!1;let s=gs[i.type];return Gn={t:i.type,s:s[1+Math.random()*(s.length-1)|0]},st=null,i.rest=4,i.act="wave",i.look=De.yaw??Math.PI/4,pm.set(i.type,performance.now()+4e3),ze(392,.1,"square",.03),ze(587,.14,"square",.03,587,.1),!0}var pm=new Map;function em(n,e,t=Dw,i="Nila"){ht("#talk").hidden=!1,nn("#talk",`<img src="${ms(t)}" alt="${i}"><div>${n}<small>${e}</small></div>`)}function Io(){document.body.className=bt+(Je?" busy":"")+(Qe?" story":"")+(bt==="home"&&!Je&&(st||Ne)?" sel":"");let n=ht("#talk");if(nn("#class",bt==="class"&&ui?`<button class="x sh" data-do="leaveclass" aria-label="Leave the class">${At.no}</button>`:""),bt==="class"){for(let a of["#hud","#side","#dock","#ticker","#bar"])nn(a,"");n.hidden=!0,ht("#skip").hidden=!0;return}if(bt==="battle"){let a=ne.sim,o=(c,h)=>`<div class="squad">${c.map(f=>`<button class="unit sh" data-do="pick:${f}" aria-pressed="${Nn===f}" aria-label="${vt[f].name}, ${a.army[f]} left" ${a.army[f]?"":"disabled"}><i>${vt[f].hero?vt[f].name:ua(f)>1?"Senior":"Level 1"}</i><img src="${sc(f)}" alt=""><b>${a.army[f]}/${ne.brought[f]}</b></button>`).join("")}${h?`<button class="unit sh" data-do="pick:bus" aria-pressed="${Nn==="bus"}" aria-label="Bus: drop everyone at one spot"><i>Everyone</i>${At.bus}<b>Bus</b></button>`:""}</div>`;if(nn("#bar",""),Qe){nn("#hud",""),nn("#side",""),nn("#ticker",""),nn("#dock",Qe.cards?o(Qe.cards):""),ht("#skip").hidden=!1,n.hidden=!Qe.line,Qe.line&&em(Qe.line,"Tap to continue");return}ht("#skip").hidden=!0,n.hidden=!0,nn("#ticker","");let l=ax(ne.n)*(1-a.percent/100);nn("#hud",`<div class="place sh">${ne.drill?"Our campus":Ue.rivals[ne.n-1]}<small>${("0"+(Math.max(0,Ue.BATTLE_SECONDS-a.t)/60|0)).slice(-2)}:${("0"+Math.ceil(Math.max(0,Ue.BATTLE_SECONDS-a.t)%60)%60).slice(-2)}</small></div><button class="gsq sh homeb" data-do="end" aria-label="${a.t?"End the raid":"Go home"}">${At.home}</button><div class="res stand sh">${ne.drill?"":`<div class="meter loot"><i style="width:${100-a.percent}%"></i><b class="sh">${Yt(l)}</b>${At.ideas}</div>`}<p>${100-a.percent}% standing</p>${ne.drill?"":lm(a.flowers)}</div>`),nn("#side",ne.done||!a.army?"":(a.pair?`<button class="sq sh ultb ${a.ult>=1?"ready":""}" data-do="ult" style="--q:${Math.floor((a.ult||0)*20)*5}%" aria-label="Ultimate of SHADMAN and MYSHA${a.ult>=1?", ready":""}">${At.heart}</button>`:"")+(ne.drill||a.rallied||!a.raiders.some(c=>c.d.hero)?"":ca("rally","rally","Rally: your heroes boost everyone","gold ready"))),nn("#dock",ne.drill?"":o(Object.keys(vt).filter(c=>ne.brought[c]),!ne.bus));return}ht("#skip").hidden=!0;let e=a=>`<div class="meter ${a}"><i data-i="${a}"></i><b class="sh" data-n="${a}"></b>${At[a]}</div>`,t=dm().length,i=nx();nn("#hud",`<div class="who sh"><h1>${Ti?"Finished campus":`<button data-do="name" aria-label="Change your name">${_u().replace(/[&<>"']/g,a=>`&#${a.charCodeAt(0)};`)||"Add your name"}</button>`}<small>AB4 level ${_t("ab4")}</small></h1><p>${At.star}<b>${fc()}</b></p><p>${At.bed}<b>${Ws()}/${Eo()}</b></p></div><div class="res sh"><div class="two">${e("cha")}${e("ideas")}</div><div class="chip">${At.build}${Ue.BUILDERS-j1()}/${Ue.BUILDERS}</div>${Ei.shown&&!Ti?`<button class="chip cup" data-do="ranks">${At.cup}Leaderboard</button>`:""}</div>`),ox(0),nn("#side",Ne?"":(Ti?Uw("leave","My campus","sun"):ca("open:goals","badge","Objectives",t?"ready":"",t?`<em>${t}</em>`:""))+ca("open:drill","shield","Defence drill","",(O.drillAt>Lt(),""))+ca("open:raid","raid","Raid","mid")),nn("#dock",Ne?"":ca("open:set","gear","Settings")+ca("open:squad","squad","Squad","",hm()?`<em>${O.queue.length}</em>`:"")+ca("open:shop","shop","Shop","mid")),nn("#ticker",Ne||st||i<0?"":`<button class="sh ${_r(i)?"got":""}" data-do="open:goals"><i>!</i><span>${_r(i)?"Objective complete: ":"Objective: "}<b>${ex[i]}</b></span></button>`);let s="";if(Ne)s=`<h2 class="sh">${ot[Ne.type].name}</h2><div>${ps("place","build",Ne.id?"Place":"Build",{dis:!da(Ne),cost:Ne.id?0:ot[Ne.type].cost,res:ot[Ne.type].res})}${ps("cancel","no",Ne.many?"Done":"Cancel",{cls:"red"})}</div>`;else if(st&&!Je){let a=st,o=ot[a.type],l=a.lvl+1,c=$e.maxLevel(a.type),h=a.lvl&&!a.until&&l<=c,f=a.type!=="ab4"&&l>_t("ab4");s=`<h2 class="sh">${o.name}${a.lvl&&c>1?` Level ${a.lvl}`:""}</h2>${h&&f?`<p class="sh">Needs AB4 level ${l}</p>`:""}<div>${ps("open:info","info","Info")}${a.until?ps("finishb","clock","Finish",{cls:"green",cost:Mu(a),res:"ideas"}):h?ps("upgrade","up","Upgrade",{dis:f,cost:$e.cost(a.type,l),res:o.res}):""}${a.lvl&&(o.beds||a.type==="club")?ps("open:squad","squad","Recruit"):""}${a.lvl&&a.type==="ab4"?ps("open:heroes","star","Heroes"):""}${a.lvl&&zs[Kp(a.type)]?ps("class:"+a.type,"book","Class"):""}${a.lvl&&a.type==="lab"?ps("open:promote","up","Promote"):""}${ps("move","move","Move")}</div>`}nn("#bar",s);let r=s&&(Ne?"place":"b"+st.id);if(r!==nn.who){nn.who=r;let a=ht("#bar>div");a&&(a.classList.remove("in"),a.offsetWidth,a.classList.add("in"))}if(!O.met&&!Ti&&Mr&&!Je&&!Ne&&!st&&!Gn&&(O.met=1,Gn={t:"shadman",s:gs.shadman[0]}),Gn&&!Je&&!Ne&&!st)return em(Gn.s,`${vt[Gn.t].name}, campus hero`,Gn.t,vt[Gn.t].name);n.hidden=!(Mr&&i>=0&&!Je&&!Ne&&!st),n.hidden||em(dc[i][0],_r(i)?"Done. Tap the gold badge to collect your reward.":"Tap to continue")}var wu=()=>{let n=Math.max(0,O.trainEnd-Lt());return O.queue.slice(1).forEach(e=>n+=uc(e)),Math.max(5,Math.ceil(n/1e3*6))},yr=0,du={},yu=[];function ox(n){for(let e of["ideas","cha"]){let t=du[e]??O[e],i=O[e]-t;du[e]=Math.abs(i)<1?O[e]:t+i*(1-Math.exp(-n*7));let s=ht(`[data-n=${e}]`),r=ht(`[data-i=${e}]`);if(!s)continue;let a=Yt(Math.round(du[e]));s.textContent!==a&&(s.textContent=a),r.style.width=Math.min(98.5,du[e]/hc()*98.5).toFixed(1)+"%"}}var Ow=(n,e,t)=>lx(n,...Ln(...e),t);function lx(n,e,t,i){let s=ht(`.meter.${n} svg`)?.getBoundingClientRect();if(s)for(let r=0;r<i;r++)yu.push({r:n,x:e,y:t,u:s.x+s.width/2,v:s.y+s.height/2,a:(Math.random()-.5)*170,b:-30-Math.random()*80,t:-r*.05})}function zw(n){for(let e=yu.length-1;e>=0;e--){let t=yu[e];if(t.t+=n,t.t<0)continue;let i=t.t/.75;if(i>=1){yu.splice(e,1),ht(`.meter.${t.r}`)?.animate?.([{transform:"scale(1.09)"},{transform:"none"}],160),ze(880+Math.random()*200,.05,"triangle",.025);continue}let s=i*i*(3-2*i),r=Math.sin(i*Math.PI),a=34-s*6;ce.drawImage(To[t.r],t.x+(t.u-t.x)*s+t.a*r*(1-i)-a/2,t.y+(t.v-t.y)*s+t.b*r-a/2,a,a)}}function So({act:n,title:e,off:t,img:i,corner:s="",cost:r,res:a,note:o,foot:l="",fl:c=""}){return`<${n?"button":"div"} class="card ${t?"off":""}" ${n?`data-do="${n}" ${t?"disabled":""}`:""}><h3 class="sh">${e}</h3><div class="pic"><img src="${i}" alt=""><b class="sh">${s}</b>${c}</div>${r!==void 0?`<div class="cost sh">${At[a]}${Yt(r)}</div>`:""}${o?`<small>${o}</small>`:""}${l}</${n?"button":"div"}>`}function ks(){let n=ht("#panel");if(!Je||Ne||bt!=="home"){n.hidden=!0,ks.was=null;return}n.hidden=!1,ks.was!==Je&&(ks.was=Je,n.className=(Je==="raid"?"map":"cardy")+" in",clearTimeout(ks.t),ks.t=setTimeout(()=>n.classList.remove("in"),750));let e;if(Je==="shop"){let s=Object.entries(ot).filter(([r,a])=>r!=="ab4"&&a.tab===Vs).sort(([r],[a])=>(Dn(r).length>=Ao(r))-(Dn(a).length>=Ao(a)));e=uu("Shop")+`<div class="tabs" role="tablist">${[["campus","Campus"],["defence","Defence"],["extras","Extras"],["setups","Setups"]].map(([r,a])=>`<button class="sh" role="tab" aria-selected="${Vs===r}" data-do="tab:${r}">${a}</button>`).join("")}</div>${Vs==="setups"?`<div class="note"><p>Ready-made campuses from the buildings you own. Moving is free, and you can undo it.</p></div><div class="cards setups">${O.before?So({act:"setup:back",title:"My old campus",img:O1(O.before.map(r=>({...r,type:O.buildings.find(a=>a.id===r.id)?.type})).filter(r=>r.type)),note:"Undo. Put everything back where it was."}):""}${Jp.map(r=>{let a=gm(r.id);return So({act:"setup:"+r.id,title:r.name,off:!a,img:O1(a||[]),note:r.about})}).join("")}</div>`:`<div class="cards">${s.map(([r,a])=>{let o=Dn(r).length,l=Ao(r),c=o>=l,h=a.count.findIndex(f=>f>o);return So({act:"buy:"+r,title:a.name,off:c,img:ms(r),corner:`${o}/${l}`,cost:a.cost,res:a.res,note:c?h<0?"All built":`Needs AB4 level ${h+1}`:a.extra?"All production +5%":$e.perk(r,1)?$e.perk(r,1):a.time?`Takes ${Co(Ro(r,1)/1e3)}`:"Instant"})}).join("")}</div>`}`}else if(Je==="squad"||Je==="promote"){let s={};O.queue.forEach(l=>s[l]=(s[l]||0)+1);let r=_t("club"),a=Object.entries(vt).filter(([l])=>Um(l)),o=(l,c)=>`${Math.round((c/l-1)*100)}%`;e=uu(`Squad ${Ws()}/${Eo()}`)+`<div class="tabs" role="tablist">${[["squad","Recruit"],["promote","Promote"]].map(([l,c])=>`<button class="sh" role="tab" aria-selected="${Je===l}" data-do="show:${l}">${c}</button>`).join("")}</div>`,Je==="squad"?e+=`<div class="note">${O.queue.length?`<div class="queue sh"><button class="qb clear" data-do="clearq">${At.no}<span>Clear</span></button><button class="qb fin" data-do="finishq" aria-label="Finish now for ${wu()} ideas">${At.tick}<span>Finish</span></button>${Object.entries(s).map(([l,c],h)=>`<button data-do="unqueue:${l}" aria-label="Remove one ${vt[l].name}"><img src="${sc(l)}" alt=""><b>\xD7${c}</b>${l===O.queue[0]?fu(O.trainEnd):""}</button>`).join("")}</div><p>Finish now: ${Yt(wu())} ideas. Tap a face to remove one.</p>`:`<p>${Ws()>=Eo()?"Your halls are full. Time to raid.":"Pick who to recruit. Your heroes and the captain always come along for free."}</p>`}</div><div class="cards">${a.map(([l,c])=>So({act:"train:"+l,title:c.name,off:r<c.unlock,img:sc(l),corner:r<c.unlock?"":`\xD7${O.army[l]||0}`,cost:ic(l),res:"cha",note:r<c.unlock?`Needs auditorium level ${c.unlock}`:`${c.about}. ${c.space} ${c.space>1?"beds":"bed"}.`})).join("")}</div>`:e+=`<div class="note"><p>A promotion counts for everyone of that kind, now and later.</p></div><div class="cards">${a.map(([l,c])=>{let h=ua(l),f=h>=Dm(l),u=c.tiers[f?h-1:h],d=No(l,1),p=No(l,2),y=r<c.unlock?`Needs auditorium level ${c.unlock}`:_t("lab")<u.need?`Needs AB3 labs level ${u.need}`:"";return So({act:"promote:"+l,title:c.name,off:f||!!y,img:ms(lr(l,2)),corner:u.name,cost:f?void 0:u.cost,res:"ideas",note:f?"Promoted":y||`+${o(d.hp,p.hp)} health, +${o(d.dmg,p.dmg)} damage, faster hits`})}).join("")}</div>`}else if(Je==="heroes"){let s=Gs(),r=yc(s),a=s.includes("mysha");e=uu(`Team ${s.length}/${Do}`)+`<div class="note"><p>${r?`<b class="combo">${r.name}</b> ${Nm(r)}.`:"Pick three heroes for the raid. Every team of three has its own combo."}${a?" SHADMAN and MYSHA have their ultimate.":""}</p></div><div class="cards heroes">${["shadman",...pa].map(o=>{let l=vt[o],c=l.buy,h=!c||Zi(o),f=!h&&_t("ab4")<c.need,u=s.includes(o);return So({act:(h?"join:":"hire:")+o,title:l.name,off:f,img:sc(o),corner:h?u?'<i class="intm">In team</i>':"Tap to add":"",cost:h?void 0:c.price,res:c?.res,note:f?`Needs AB4 level ${c.need}`:`<span>${l.about.replace("The campus hero. ","")}${o==="mysha"?". Only goes with SHADMAN":""}</span><b>${l.perk}</b>`})}).join("")}</div>`}else if(Je==="raid"){let s=Math.min(12,1+Math.max(0,...Object.keys(O.flowers).filter(u=>O.flowers[u]>0).map(Number))),r=O.drillAt>Lt();(!yr||yr>s)&&(yr=s);let a=yr,[o,l]=bo[a-1],c=O.best?.[a]??[0,50,75,100][O.flowers[a]||0],h=!Ws(),f=Yt($e.loot(a)*cm()*(O.flowers[a]===3?.4:1));e=`<aside class="drill"><div class="plaque sh"><span>Defence</span></div><img src="${ms("ab4",_t("ab4"))}" alt=""><p>Raiders attack your own campus. Hold them off for a reward. No losses.</p><button class="slant sh" data-do="drill" ${r?"disabled":""}>${r?fu(O.drillAt):"Start drill"}</button></aside>
<div class="world"><div class="plaque sh"><span>Raid</span></div><div class="land"><div class="sheet">${ks.svg||=w1()}${bo.map(([u,d],p)=>{let y=p+1,g=y>s;return`<button class="spot ${g?"lock":""}" style="left:${u}%;top:${d}%" data-do="spot:${y}" aria-pressed="${y===a}" ${g?"disabled":""} aria-label="${Ue.rivals[p]}${g?", locked":""}"><img src="${ms("ab4",Math.min(5,Math.ceil(y/2.4)))}" alt=""><b class="sh">${Ue.rivals[p]}</b>${g?"":lm(O.flowers[y]||0)}</button>`}).join("")}
<div class="deal ${o>72?"left":""} ${l>45?"up":""}" style="left:${o}%;top:${l}%">${Mo("#1d0a26")}<h2 class="sh">${Ue.rivals[a-1]}</h2><dl><dt>Best raid</dt><dd>${c}%</dd><dt>Available loot</dt><dd>${At.ideas}${f}</dd><dd class="two">${At.cha}${f}</dd><dt>Your squad</dt><dd>${Ws()}/${Eo()}</dd></dl><button class="slant sh" data-do="${h?"show:squad":"raid:"+a}">${h?"Recruit first":"Raid"}</button></div></div></div></div><button class="x sh" data-do="close" aria-label="Close">${At.no}</button>`}else if(Je==="goals"){let s=Vs==="claimed",r=s?O.done:ix();e=`${uu("Objectives")}<div class="tabs"><button class="sh" data-do="tab:active" aria-selected="${!s}">Active</button><button class="sh" data-do="tab:claimed" aria-selected="${s}">Claimed</button></div><div class="goals">${r.map(a=>`<button class="goal ${s?"old":_r(a)?"got":""}" data-do="claim:${a}" ${s||!_r(a)?"disabled":""}><span><b class="sh">${Lw[a]}</b>${ex[a]}</span><em class="sh">${s?"Claimed":`<small>${_r(a)?"Tap to claim":"Reward"}</small>${Yt(tx(a))}${At.ideas}${At.cha}`}</em></button>`).join("")||`<p>${s?"Rewards you claim are kept here.":"You finished every objective."}</p>`}</div>`}else if(Je==="drill"){let s=O.drillAt>Lt();e=xu("Defence",`<div class="stage"><figure><img src="${ms("ab4",_t("ab4"))}" alt=""></figure></div><p>Raiders attack your own campus. Keep more than half of it standing to win ${Yt(200*_t("ab4")**2)} ideas and cha. You lose nothing.</p>${s?`<p>Next drill in ${fu(O.drillAt)}</p>`:""}<button class="slant sh" data-do="drill" ${s?"disabled":""}>Start drill</button><button class="slant sh blue" data-do="setups">Suggested setups</button>`)}else if(Je==="set")e=xu("Settings",`<button class="slant sh ${O.mute?"off":""}" data-do="mute">Sound: ${O.mute?"off":"on"}</button><button class="slant sh" data-do="replay">Watch the opening again</button>${Ei.shown?`<button class="slant sh blue" data-do="account">${Ei.user?"My account":"Log in or create account"}</button>`:""}<p class="dim">${Ei.user?.ok&&!Ei.user.stale?"Your campus is saved online by itself.":"Your campus saves by itself on this device."}</p>`);else if(st){let s=st,r=ot[s.type],a=s.lvl+1,o=$e.maxLevel(s.type),l=s.lvl&&a<=o,c=s.type!=="ab4"&&a>_t("ab4"),h=r.about;if(s.lvl&&r.makes&&(h=`Makes ${Yt(fm(s))} ${r.makes} a minute${l?`. Next level: ${Yt($e.rate(s.type,a)*Q1())}`:""}.`),s.lvl&&r.beds&&(h=`Houses ${$e.beds(s.type,s.lvl)}${l?`. Next level: ${$e.beds(s.type,a)}`:""}.`),s.lvl&&$e.perk(s.type,1)&&(h=`${$e.perk(s.type,s.lvl)}${l?`. Next level: ${$e.perk(s.type,a).match(/\d+%?/)[0]}`:""}.`),r.extra&&(h+=" All production +5%."),s.lvl&&r.crew){let f=$e.crew(s.type,s.lvl),u=d=>Math.round(r.crew.dmg*$e.dmgMul(d));h=`${h===r.about?"":h+" "}${r.crew.says?r.crew.says(f):`${f} students throw things from the roof`}, ${u(s.lvl)} damage each time.${l&&r.crew.gun?` Next level: ${u(a)}.`:""}`}if(s.lvl&&s.type==="ab4"&&(h=`${Yt($e.hp(s.type,s.lvl))} health. ${h.replace(r.about,"")}`),s.type==="club"&&l){let f=Object.values(vt).filter(u=>u.unlock===a);h=f.length?`Level ${a} unlocks the ${f.map(u=>u.name).join(" and the ")}.`:h}e=xu(r.name,`<div class="stage"><figure><img src="${ms(s.type,Math.max(1,s.lvl))}" alt=""><figcaption class="sh">${s.lvl?o>1?`Level ${s.lvl}`:"":"Building"}</figcaption></figure>${l?At.arrow+`<figure><img src="${ms(s.type,a)}" alt=""><figcaption class="sh">Level ${a}</figcaption></figure>`:""}</div><p>${h}</p>${h===r.about?"":`<p class="dim">${r.about}</p>`}${s.until?`<p>Ready in ${fu(s.until)}</p>`:l&&c?`<p>Upgrade AB4 to level ${a} first.</p>`:l&&r.time?`<p>Building takes ${Co(Ro(s.type,a)/1e3)}</p>`:!l&&o>1&&s.lvl?"<p>Top level reached.</p>":""}`)}let t=ht("#panel .land")?.scrollLeft;nn("#panel",e);let i=ht("#panel .land");i&&(t===void 0||ks.spot!==yr&&t===void 0?i.scrollLeft=bo[yr-1][0]/100*i.scrollWidth-i.clientWidth/2:i.scrollLeft=t),ks.spot=yr}var N1={0:["@food"],1:["open:shop","buy:store","place"],2:["open:squad","train:student_m"],3:["open:raid","raid:1"],4:["@ab4","upgrade"],5:["open:shop","tab:defence","buy:wall","place"],6:["open:shop","tab:defence","buy:gate","place"],7:["@club","upgrade"],8:["open:shop","buy:lab","place"],9:["open:drill","drill"],10:["open:shop","buy:gym","place"]};function cx(n){let e=N1[n];if(!e)return null;let t=Ws()+hm()>=Eo(),i=h=>O.ideas>=Mu(h),s=h=>{let f=O.buildings.find(u=>ot[u.type].makes===h&&u.lvl&&!u.until&&um(u)>$e.holds(u.type,u.lvl)*.04);return f?["@"+f.type]:null},r=()=>O.queue.length&&(t||n===2&&O.trained+O.queue.length>=15)?O.ideas>=wu()?["open:squad","finishq"]:null:t?["open:raid","raid:1"]:O.cha>=ic("student_m")?N1[2]:s("cha");if(n===2)return r();if(n===3)return Ws()?e:r();let a=e[0][0]==="@"&&e[1]==="upgrade"&&e[0].slice(1),o=e.find(h=>h.startsWith("buy:"))?.slice(4),l=a||o;if(!l||Ne)return e;let c=Dn(l).find(h=>h.until);return c&&l!=="wall"?i(c)?["@"+l,"finishb"]:null:O[ot[l].res]>=$e.cost(l,a?Dn(l)[0].lvl+1:1)?e:s(ot[l].res)}function hx(){let n=ht("#arrow"),e=nx(),t=dm()[0],i=bt==="home"&&!Ti?t!==void 0&&!Ne?["open:goals","claim:"+t]:cx(e):null,s=null,r=null;if(i)for(let u of i){if(u[0]==="@"){let p=!Je&&!Ne&&Dn(u.slice(1))[0];if(p&&st!==p){let y=ot[p.type],[g,x]=Ln(p.x+y.w/2,us(p.type,p.lvl)+.4,p.y+y.d/2);r={x:g,y:x-(y.makes?44:0),width:0,height:0,right:g}}continue}let d=document.querySelector(`[data-do="${u}"]:not(:disabled)`);d&&d.offsetParent!==null&&d.getAttribute("aria-selected")!=="true"&&!((Je||Ne)&&u.startsWith("open"))&&!(st&&!Ne&&!Je&&i[0][0]==="@"&&u!=="upgrade"&&u!=="finishb")&&(s=d,r=d.getBoundingClientRect())}if(Qe?.at){let[u,d]=Ln(Qe.at[0],0,Qe.at[1]);r=null,ht("#hand").hidden=!1,ht("#hand").style.transform=`translate(${u}px,${d}px)`}else ht("#hand").hidden=!0;if(Qe?.cardAt&&(s=ht("#dock .unit"),r=s?.getBoundingClientRect()),n.hidden=!r||r.x+r.width/2>innerWidth||r.x<-20,n.hidden)return;let a=s&&!Je&&s.closest("#side,#dock")&&!s.classList.contains("unit"),o=a&&r.x<innerWidth/2,l=!!s?.closest(".tabs"),c=s?.dataset.do==="place",h=!c&&s?.closest("#bar")&&ht("#bar h2"),f=a&&!o||l||c;n.className=o?"side":f?"right":"",n.style.left=(o?r.right+8:l?r.x+48:f?r.x-8:r.x+r.width/2)+"px",n.style.top=(a||f?r.y+r.height/2:h?h.getBoundingClientRect().y-4:s?.classList.contains("card")?r.y+r.height*.5:r.y-6)+"px"}var fx=["localhost","127.0.0.1"].includes(location.hostname),rm=fx&&new URLSearchParams(location.search).get("cloud")?.match(/^\d+$/)?.[0],tm=rm&&`http://127.0.0.1:${rm}`,mm=new gc(rm?{apiKey:"test",projectId:"test",owner:"owner",auth:tm,token:tm,db:tm}:Ti?{}:Pm,localStorage),Ei=Lm(mm,{store:localStorage,name:()=>_u(),card:()=>({name:_u(),flowers:fc(),build:O.buildings.reduce((n,e)=>n+(e.type==="wall"?0:e.lvl),0),ab4:_t("ab4")}),hidden:()=>!!O.hideMe,hide(n){O.hideMe=n,fi()},needs:()=>!Ti&&(!_u()||F1()),heroes:()=>F1()?pa.map(n=>({id:n,name:vt[n].name,about:vt[n].about,perk:vt[n].perk,img:sc(n)})):[],start(n,e){if(O.player=n,O.picked=!0,pa.includes(e)&&!Zi(e)){let t=Gs();(O.heroes||=[]).push(e),O.team=_c(t,e),Gn={t:e,s:gs[e][0]}}fi(),Rt()},setName(n){O.player=n,fi(),Rt()},read:()=>JSON.stringify(O),started:()=>O.done.length>0||O.trained>0||O.buildings.length>6,idle:()=>bt==="home"&&!Ne&&!Je&&!Qe,toast:St,adopt(n){if(n!==null){let e;try{e=JSON.parse(n).buildings?.length}catch{}if(!e)return St("That save could not be opened.")}K1=!0,n===null?localStorage.removeItem(cc):localStorage.setItem(cc,n),location.reload()},info(n){try{let e=JSON.parse(n),t=Object.values(e.flowers||{}).reduce((i,s)=>i+s,0);return`AB4 level ${Math.max(1,...e.buildings.filter(i=>i.type==="ab4").map(i=>+i.lvl||1))}, ${t} daffodil${t===1?"":"s"}`}catch{return""}},frame:(n,e,t)=>{let i=xu(n,e);return t?i:i.replace(/<button class="x sh".*?<\/button>/,"")}});Ei.shown=mm.ready||fx;function ux(){let n=Lt();for(let e of O.buildings)e.last>n&&(e.last=n),e.until&&(e.until=Math.min(e.until,n+(e.span||Ro(e.type,e.lvl+1))));O.queue.length&&(O.trainEnd=Math.min(O.trainEnd,n+uc(O.queue[0]))),O.drillAt=Math.min(O.drillAt,n+3e5);for(let e in O.study||{})O.study[e]=Math.min(O.study[e],n)}document.addEventListener("visibilitychange",()=>{document.hidden||ux()});function Rt(){Io(),ks(),hx(),document.querySelectorAll("[data-until]").forEach(n=>n.textContent=Co(Math.max(0,(n.dataset.until-Lt())/1e3))),dx()}function dx(){if(bt!=="home")return;if(Ne)return yo(Ne,!da(Ne)),xo(Ne,da(Ne));yo(st),xo(null),go(st,"#fff3b0");let n=st&&ot[st.type];pr(st?st.x+n.w/2:0,st?st.y+n.d/2:0,(n?.def||n?.crew)?.range)}function $s(n){let e=new Set(O.buildings.map(t=>t.id));Zl(e),eu(O.buildings);for(let t of O.buildings)uo(t.id,t,{pop:n===t.id});Kf(O.buildings)}function xr(n,e){return O[e]<n?(St(n>hc()?"Upgrade the engineering complex to hold that much":`You need ${Yt(n-O[e])} more ${e}`),ze(160,.15,"square",.03),!1):(O[e]-=n,!0)}function da(n){let e=ot[n.type];return n.x<1||n.y<1||n.x+e.w>ft-1||n.y+e.d>ft-1?!1:!O.buildings.some(t=>{if(t.id===n.id)return!1;let i=ot[t.type];return n.x<t.x+i.w&&n.x+e.w>t.x&&n.y<t.y+i.d&&n.y+e.d>t.y})}function D1(n){let e=ot[n.type];if(n.x===void 0){let t={x:De.tx,y:De.tz},i=1e9,s=e.w>1?1:0;for(let r of[s,0]){for(let a=1;a<ft-e.w;a++)for(let o=1;o<ft-e.d;o++){let l=Math.hypot(a+e.w/2-t.x,o+e.d/2-t.y);l<i&&da({...n,x:a,y:o})&&!(r&&O.buildings.some(c=>{let h=ot[c.type];return a-r<c.x+h.w&&a+e.w+r>c.x&&o-r<c.y+h.d&&o+e.d+r>c.y}))&&(i=l,n.x=a,n.y=o)}if(n.x!==void 0)break}n.x===void 0&&(n.x=1,n.y=1)}Ne=n,st=null,Je=null,De.tx=n.x+e.w/2,De.tz=n.y+e.d/2}function am(n){let e=ot[n.type];Pn(n.x+e.w/2,us(n.type,n.lvl)*.8,n.y+e.d/2,34,{v:3.5,up:6,g:7,s:.11,d:1.1,w:e.w,c:["#ffc42e","#ff5a9e","#35b8e0","#7bd14a","#fff"]})}var U1=n=>n.time&&j1()>=Ue.BUILDERS?(St("Both builders are busy. Wait for one to finish."),!1):!0,F1=()=>!O.picked&&!O.heroes?.length,_u=()=>O.player||Ei.user?.name||"",Po={name(){Ei.rename()},ranks(){Je=null,Ei.ranks()},account(){Je=null,Rt(),Ei.open()},open(n){n==="promote"&&(n="squad",Vs="promote"),n==="goals"&&(Vs="active"),n==="shop"&&(Vs="campus"),Je=Je===n?null:n,n!=="info"&&(st=null),Mr=!1,ze(480,.06)},show(n){Je=n;let e=ht(".cards");e&&(e.scrollLeft=0)},close(){if(Je==="info"){Je=null;return}Je=null,st=null},tab(n){Vs=n;let e=ht(".cards");e&&(e.scrollLeft=0)},mute(){O.mute=!O.mute},claim(n){if(n=+n,!_r(n))return;let e=tx(n),t=ht(`[data-do="claim:${n}"] em`)?.getBoundingClientRect(),i=br("ideas",e),s=br("cha",e);if(O.done.push(n),Mr=!0,St(i<e||s<e?`Reward claimed: ${Yt(i)} ideas and ${Yt(s)} cha. Your stores are full.`:"Reward claimed!"),t)for(let r of["ideas","cha"])lx(r,t.x+t.width/2,t.y+t.height/2,8);[523,659,784].forEach((r,a)=>ze(r,.18,"triangle",.07,r,a*.09)),dm().length||(Je=null)},finishb(){let n=st;if(n?.until&&Mu(n)>hc())return St(`Too much work to finish now. You can when ${Co(hc()/3)} are left.`);!n?.until||!xr(Mu(n),"ideas")||(n.until=Lt(),ym())},replay(){Je=null,Au(()=>Sx())},skip(){wx()},buy(n){let e=ot[n];if(!(Dn(n).length>=Ao(n)||!U1(e))){if(O[e.res]<e.cost)return xr(e.cost,e.res);D1({type:n,lvl:1,many:n==="wall"})}},place(){let n=Ne;if(!n||!da(n))return;if(n.id){let i=O.buildings.find(s=>s.id===n.id);return i.x=n.x,i.y=n.y,Ne=null,st=i,$s(i.id),ze(300,.1)}let e=ot[n.type];if(Dn(n.type).length>=Ao(n.type)||!xr(e.cost,e.res)){Ne=null;return}let t=O.next++;if(O.buildings.push({id:t,type:n.type,x:n.x,y:n.y,lvl:e.time?0:1,until:e.time?Lt()+Ro(n.type,1):0,span:Ro(n.type,1),last:Lt()}),$s(t),ze(200,.12,"square",.04,320),Pn(n.x+e.w/2,.2,n.y+e.d/2,14,{w:e.w,c:"#e0d6bd",s:.16,s1:.4,up:1,g:0,v:1.2}),n.many&&Dn(n.type).length<Ao(n.type)&&O[e.res]>=e.cost){let[i,s]=n.dir||[1,0];for(let[r,a]of[[i,s],[s,i],[-s,-i],[-i,-s]])if(da({...n,x:n.x+r,y:n.y+a})){n.x+=r,n.y+=a,n.dir=[r,a];break}}else Ne=null},cancel(){let n=O.buildings.find(e=>e.id===Ne?.id);Ne=null,st=n||null},move(){let n=st;n&&D1({id:n.id,type:n.type,lvl:n.lvl,x:n.x,y:n.y})},upgrade(){let n=st;if(!n||n.until||n.lvl>=$e.maxLevel(n.type)||n.type!=="ab4"&&n.lvl>=_t("ab4"))return;let e=ot[n.type];U1(e)&&(px(n,!0),xr($e.cost(n.type,n.lvl+1),e.res)&&(e.time?(n.span=Ro(n.type,n.lvl+1),n.until=Lt()+n.span,po(Mn.get(n.id))):(n.lvl++,$s(n.id),am(n)),ze(260,.15,"square",.04,520)))},train(n){let e=vt[n];if(!(_t("club")<e.unlock)){if(Ws()+hm()+e.space>Eo())return St("Your halls are full. Raid, or build another hall.");xr(ic(n),"cha")&&(O.queue.length||(O.trainEnd=Lt()+uc(n)),O.queue.push(n),ze(420,.05))}},hire(n){let e=vt[n],t=e?.buy;if(!t||Zi(n)||_t("ab4")<t.need||!xr(t.price,t.res))return;let i=Gs();(O.heroes||=[]).push(n),i.length<Do&&!(n==="mysha"&&!i.includes("shadman"))&&(O.team=_c(i,n)),Je=null,st=null,Gn={t:n,s:gs[n][0]},Kn("hero:hired",{type:n});for(let s of Dn("ab4"))am(s);[392,523,659,784].forEach((s,r)=>ze(s,.2,"triangle",.07,s,r*.1))},join(n){if(n!=="shadman"&&!Zi(n))return;let e=Gs();O.team=_c(e,n),n==="mysha"&&!e.includes("shadman")&&O.team.includes("mysha")?St("MYSHA only goes with SHADMAN, so he joins too."):n==="shadman"&&e.includes("mysha")&&!O.team.includes("mysha")&&St("MYSHA stays home when SHADMAN is not going."),ze(O.team.includes(n)?520:320,.1,"triangle",.06,O.team.includes(n)?780:240)},setups(){Je="shop",Vs="setups",st=null},setup(n){let e=n==="back"?O.before:gm(n);if(!e)return St("There is no room for this setup.");let t=new Map(e.map(s=>[s.id,s])),i=O.buildings.map(({id:s,x:r,y:a})=>({id:s,x:r,y:a}));if(n==="back"){let s=O.buildings.map(a=>({...a,...t.has(a.id)?{x:t.get(a.id).x,y:t.get(a.id).y}:{}})),r=new Set;for(let a of s)for(let o=a.x;o<a.x+ot[a.type].w;o++)for(let l=a.y;l<a.y+ot[a.type].d;l++){let c=l*ft+o;if(r.has(c))return St("A new building stands on an old place, so the old campus does not fit.");r.add(c)}}for(let s of O.buildings){let r=t.get(s.id);r&&(s.x=r.x,s.y=r.y)}O.before=n==="back"?null:i,Je=null,st=null,gn=[],Su.clear(),$s(),xm();for(let s of O.buildings)s.type!=="wall"&&po(Mn.get(s.id));St(n==="back"?"Your old campus is back.":`${Jp.find(s=>s.id===n).name} is ready. You can undo it in Shop, Setups.`),[330,440,554].forEach((s,r)=>ze(s,.14,"triangle",.06,s,r*.07))},class(n){let e=Dn(n).find(s=>s.lvl),t=Kp(n),i=(O.study?.[t]||0)+ra.wait-Lt();if(!(!e||!zs[t])){if(i>0)return St(`The next class here starts in ${Co(i/1e3)}.`);Bw(n,t)}},leaveclass(){ui&&!ui.over&&(ui.over=!0,rc())},ult(){ne.sim.ultimate()||St("SHADMAN and MYSHA need a little more time.")},promote(n){let e=ua(n)+1,t=vt[n].tiers[e-1];!t||_t("lab")<t.need||!xr(t.cost,"ideas")||(O.tiers[n]=e,St(`${vt[n].name}: now ${t.name}`),Kn("unit:promoted",{type:n,tier:e}),[440,554,659].forEach((i,s)=>ze(i,.16,"triangle",.06,i,s*.08)))},clearq(){for(let n of O.queue)O.cha+=ic(n);O.queue=[],ze(240,.12,"square",.03,160)},finishq(){let n=wu();if(!(!O.queue.length||!xr(n,"ideas"))){for(let e of O.queue)O.army[e]=(O.army[e]||0)+1,O.trained++,Kn("unit:trained",{type:e,tier:ua(e)});O.queue=[],[523,784].forEach((e,t)=>ze(e,.12,"triangle",.06,e,t*.07))}},spot(n){yr=+n,ze(420,.05)},unqueue(n){let e=O.queue.lastIndexOf(n);e<0||(O.queue.splice(e,1),O.cha+=ic(n),e===0&&O.queue.length&&(O.trainEnd=Lt()+uc(O.queue[0])))},raid(n){if(n=+n,!Ws())return Je="squad",St("Recruit a squad first");B1(()=>{let e=Hm(n);return{n,paid:O.flowers[n]||0,map:e,sim:new ma(e,{...O.army,student_m:(O.army.student_m||0)+$e.busStudents(_t("busyard")),captain:1,...Object.fromEntries(Gs().map(t=>[t,1]))},I1(),{...Gm(n),luck:Math.random,tiers:O.tiers,combo:yc(Gs())})}})},drill(){if(O.drillAt>Lt())return;let n=_t("ab4"),e=Ue.drills[n-1];B1(()=>{let t=O.buildings.map(a=>({...a})),i=new ma(t,e,n,{home:!0,luck:Math.random,guards:{...Fm(O.army,2+n*2),shadman:1,...Gs().includes("mysha")?{mysha:1}:{}},combo:yc(Gs()),smart:Vw(),guardTiers:O.tiers,guardLvl:I1(),faculty:n>1?1:0,seed:Math.random()*1e4|0}),s=Object.entries(e).flatMap(([a,o])=>Array(o).fill(a)),r=Math.random()*4|0;return{drill:!0,map:t,sim:i,wave:s.map((a,o)=>{let l=6+Math.random()*(ft-12);return{t:a,at:1+o*.5,p:[[l,.5],[.5,l],[l,ft-.5],[ft-.5,l]][(r+(o>s.length/2?1:0))%4]}})}})},pick(n){Nn=n},rally(){ne.sim.rally()?(St("Rally! Everyone is faster and stronger."),[392,523,659,784].forEach((n,e)=>ze(n,.16,"square",.04,n,e*.07))):ne.sim.rallied||St("Send a hero or the captain in first")},leave(){location.hash=""},end(){if(!Qe&&!(!ne||ne.done)){if(!ne.drill&&!ne.sim.t)return rc();_x()}},home(){rc()}};document.addEventListener("click",n=>{if(n.target.closest("#talk"))return Qe?Qe.next?.():(Gn?Gn=null:Mr=!1,Rt());let t=n.target.closest("[data-do]");if(!t){n.target.id==="panel"&&(Po.close(),Rt());return}if(t.disabled)return;let[i,s]=t.dataset.do.split(":");Po[i](s),bt==="home"&&fi(),Rt()});document.addEventListener("wheel",n=>{let e=n.target.closest?.(".cards,.squad");e&&!n.deltaX&&(e.scrollLeft+=n.deltaY)},{passive:!0});addEventListener("keydown",n=>{n.key!=="Escape"||bt!=="home"||(Ne?Ne=null:Po.close(),Rt())});function px(n,e){let t=ot[n.type];if(!t.makes)return 0;let i=um(n);if(i<1)return 0;let s=br(t.makes,i);if(s<1)return e||St(`No room for more ${t.makes}. Spend some, or upgrade the engineering complex.`),0;n.last=Lt()-(i-s)/fm(n)*6e4,O.collected=!0;let r=us(n.type,n.lvl);return Yi.push({p:[n.x+t.w/2,r+.6,n.y+t.d/2],s:`+${Yt(s)}`,r:t.makes,t:0}),Ow(t.makes,[n.x+t.w/2,r+.7,n.y+t.d/2],7),ze(620,.1,"triangle",.06,930),s}var ui=null,qi=null,jt=500;function Bw(n,e){Je=null,st=null,Gn=null,Rt(),Au(()=>{bt="class",gn=[],oc.length=0,Yi=[];let t=[];for(let l=0;l<3;l++)for(let c=0;c<4;c++)t.push([-3.3+c*2.2,-.5+l*1.75]);let i=Gs().slice(0,3),s=[1,2,0],r=T1(e,O.event?.[e]);(O.event||={})[e]=r,ui={t:n,k:e,e:r,at:0,once:new Set,says:[],dark:0,people:t.map(([l,c],h)=>{let f=h<4&&i[s.indexOf(h)];return{type:f||(h%3===1?"s"+h%4:["student_m","student_f","s0","s1"][h*7%4]),x:l,z:c,r:Mi(),hero:!!f,n:h*1.7}}),tr:Mi(),gr:Mi()},qi=Hp(e,jt),qi.write(zs[e].board,zs[e].name),pr(),yo(null),xo(null),go(null);let a=innerHeight<480,o=a?2.5:innerWidth<900?2.4:2.7;Object.assign(De,{room:!0,tx:jt-.1,tz:jt+(a?-1.1:-.8),x:jt,z:jt+1,tzoom:o,zoom:o*.75,tyaw:.5,yaw:.5,glide:1.4,vx:0,vz:0}),Rt()})}function kw(){ui&&(ui=null,fn.toneMappingExposure=1,qi?.gone(),qi=null,De.room=!1,De.tyaw=De.yaw=Math.PI/4)}var pu=(n,e=1.2)=>[jt+n.x,e,jt+n.z],hi={x:1.1,z:-2.75},Hw={powercut(n,e,t,i){if(t(0,()=>{n.goal=1,qi.write("",""),ze(220,.5,"sawtooth",.04,50),i(n.people[9],"Oh no! Power cut!")}),t(1.6,()=>i(n.people[1],"I did not save my code!")),t(3.4,()=>i(hi,"Phones out. We keep going!")),t(6.6,()=>{n.goal=0,qi.write("Welcome back, light!","Computer class"),[392,523,784].forEach((s,r)=>ze(s,.2,"triangle",.06,s,r*.08)),i(n.people[6],"Yes! It is back!")}),e>.4&&e<6.4&&Math.random()<.3){let s=n.people[Math.random()*12|0];hn(...pu({x:s.x,z:s.z-.55},1.1),{s:.5,s1:.8,d:.5,a:.5,glow:1,c:"#8fd6ff",vy:0})}return{all:s=>e<1.2?"panic":e<3.2?"look":e<6.6?"phone":e<9?"cheer":"desk",teacher:e<3?"look":e<6.6?"chat":"wave"}},robot(n,e,t,i){t(0,()=>{i({x:5,z:2.6},"Beep. Is this my class?",2.2),ze(700,.1,"square",.03),ze(900,.1,"square",.03,900,.15)}),t(1.4,()=>i(n.people[7],"A robot!")),t(4.6,()=>{qi.write("New student: ROBOT",zs[n.k].name),i(hi,"Welcome! Everyone, say hello.")}),t(6.2,()=>i(n.people[1],"Hello, friend!"));let s=Math.min(1,e/4.2),r=5.1-Math.max(0,s-.72)/.28*1.9,a=3.9-Math.min(1,s/.72)*6.4,o=e>4.2;return Si("robot",jt+r,jt+a,o?.15:s<.72?Math.PI:-Math.PI/2,0,1.15,{r:n.gr,t:n.now,dt:n.dt,speed:o?0:1.7,state:o&&e<9?"wave":"",hit:-1,tier:1}),{all:l=>e<1.3?"desk":e<4.4?"look":e<8.6?l.n%3<2?"wave":"cheer":"desk",teacher:e<1.5?"chat":o?"wave":"point",tx:-1.4}},paper(n,e,t,i){t(0,()=>i(hi,"I will write this on the board.",2)),t(1.5,()=>i(n.people[4],"Now! Paper fight!"));let s=e>1.7&&e<6.6;if(s&&(n.toss=(n.toss||0)-n.dt)<0){n.toss=.1;let r=n.people[Math.random()*12|0],a=n.people[Math.random()*12|0];r!==a&&(_o("paper",pu(r,1.6),pu(a,1.3),1,.5),r.busy=n.at+.55,Pn(...pu(a,1.3),2,{c:["#fff"],v:1.2,up:1.5,s:.06,d:.4}),ze(420+Math.random()*300,.05,"triangle",.02,260))}return t(6.8,()=>{qi.write("Clean up time!","English class"),i(hi,"What is going on here?!"),ze(180,.35,"sawtooth",.05,120)}),t(8.4,()=>i(n.people[1],"Sorry, sir!")),{all:r=>e<1.5?"desk":s?r.busy>n.at?"throw":r.n%3<1.4?"laugh":"cheer":e<6.8?"cheer":e<9?"sad":"desk",teacher:e<6.7?"handup":"warn",back:e<6.6}},party(n,e,t,i){return t(0,()=>i(hi,"No class today. I have a surprise!")),t(2,()=>{qi.write("Happy birthday!","Class party"),[523,523,587,523,698,659].forEach((s,r)=>ze(s,.24,"triangle",.06,s,r*.26)),i(n.people[1],"Cha for everyone!")}),e>2&&e<9&&Math.random()<n.dt*34&&Wt(jt-4.5+Math.random()*9.5,4.2,jt-3.5+Math.random()*7,{vx:(Math.random()-.5)*1.4,vz:(Math.random()-.5)*1.4,vy:-.4,g:1.3,s:.1,s1:.1,d:2,c:["#ffd43b","#ff5fae","#5fe0ff","#7dff9a","#fff"][Math.random()*5|0]}),{all:s=>e<1.6?"desk":e<9?Math.sin(n.at*.8+s.n)>-.2?"cheer":"laugh":"wave",teacher:e<2?"chat":"cheer"}},boom(n,e,t,i){let s=[jt+.4,1,jt-3.6];return t(0,()=>i(hi,"One small drop of the blue one...",2.4)),e<3&&Math.random()<n.dt*16&&Wt(s[0]+1,1.5+Math.random()*.3,s[2]+.8,{vy:1,s:.07,s1:.14,d:.6,c:["#7fd8ff","#7dff9a","#ff7aa8"][Math.random()*3|0]}),t(3,()=>{De.shake=1.2;let[r,a,o]=[s[0]+1,1.5,s[2]+.8];na(r,a,o,1.6),hn(r,a,o,{s:.6,s1:5,d:.5,a:.95,glow:1,c:"#c8ffe0",vy:0});for(let l=0;l<60;l++){let c=Math.random()*6.28,h=1.5+Math.random()*5;Wt(r,a,o,{vx:Math.cos(c)*h,vz:Math.sin(c)*h+1,vy:2+Math.random()*4,g:7,s:.13,s1:.2,d:1.2,c:["#5fe0ff","#7dff9a","#ff7aa8","#ffd43b"][l%4]})}qi.write("B O O M","Science lab"),ci(.9,500,.7)}),e>3&&e<6&&Math.random()<n.dt*14&&hn(jt-2+Math.random()*6,.6+Math.random(),jt-3.4+Math.random()*2.5,{s:.8,s1:2.2,d:1.8,vy:.5,a:.4,c:"#8fe6c8",c1:"#d8fff0"}),t(4.6,()=>i(n.people[5],"Again! Again!")),t(6.2,()=>i(hi,"That was... the plan. Yes.")),t(8.4,()=>qi.write("We learned: less blue","Science lab")),{all:r=>e<3?"look":e<4.4?"panic":e<7.6?"cheer":e<9?"laugh":"desk",teacher:e<3?"point":e<5.6?"daze":"wave",still:e<6}}};function Gw(n,e){let t=ui;t.at+=n,t.dt=n,t.now=e;let i=t.at-ra.start,s=(c,h,f=2.6)=>{t.says.push({p:c,s:h,at:t.at,end:t.at+f}),ze(480,.05,"triangle",.04)};t.once.has("hi")||(t.once.add("hi"),s(hi,`Welcome to ${zs[t.k].name==="Science lab"?"the science lab":zs[t.k].name}.`));let r=(c,h)=>{i>=c&&!t.once.has(c)&&(t.once.add(c),h())},a=i>0?Hw[t.e](t,i,r,s):null;t.says=t.says.filter(c=>c.end>t.at),t.dark+=((t.goal||0)-t.dark)*Math.min(1,n*9),fn.toneMappingExposure=1-t.dark*.74;for(let c of t.people){let h=a?a.all(c):Math.sin(e*.5+c.n*2.3)>.8?"handup":"desk",f=h==="throw";Si(c.type,jt+c.x,jt+c.z,Math.PI+(f?Math.sin(c.n*5+e)*1.4:0),0,1.15,{r:c.r,t:e,dt:n,speed:0,throws:1,hit:f?1-Math.min(1,Math.max(0,(c.busy-t.at)/.55)):-1,state:f?"":h,tier:1,floor:.06})}let o=Math.sin(e*.3),l=a&&(a.still||a.back||a.tx!==void 0);if(t.tx=(t.tx??hi.x)+((a?.tx??(l?1.1:1.1+o*.8))-(t.tx??hi.x))*Math.min(1,n*2.5),t.tyaw=(t.tyaw||0)+((a?.back?Math.PI:o*.3)-(t.tyaw||0))*Math.min(1,n*7),hi.x=t.tx,Si("faculty",jt+t.tx,jt+hi.z,t.tyaw,0,1.3,{r:t.tr,t:e,dt:n,speed:0,state:a?.teacher||"chat",tier:1,floor:.06}),t.at>ra.end&&!t.over){t.over=!0;let c=t.k,h=br("ideas",ra.pay*_t("ab4"));(O.study||={})[c]=Lt(),(O.smart||={})[t.t]=Lt()+ra.boostTime,fi(),rc(),setTimeout(()=>St(`Class finished: +${Yt(h)} ideas. ${ot[t.t].name} students throw harder for 10 minutes.`),1700)}}var Vw=()=>Object.fromEntries(Object.entries(O.smart||{}).filter(([,n])=>n>Lt()).map(([n])=>[n,ra.boost])),tc={};function gm(n){let e=O.buildings.map(t=>`${t.id}.${t.lvl}`).join();if(tc.key!==e){for(let t in tc)delete tc[t];tc.key=e}return tc[n]??=S1(O.buildings,n)}var Ww={ab4:"#ffffff",wall:"#c8603f",gate:"#ffc42e",sprinkler:"#35b8e0",projector:"#4fae3c",bowler:"#ff9a2e",ab1:"#c08cff",lab:"#c08cff",hall:"#5fe0a0",rasg:"#5fe0a0"},O1=n=>vu(`<svg viewBox="0 0 ${ft} ${ft}"><rect width="${ft}" height="${ft}" rx="3" fill="#5f9f3c"/>${n.map(e=>`<rect x="${e.x+.1}" y="${e.y+.1}" width="${ot[e.type].w-.2}" height="${ot[e.type].d-.2}" rx=".4" fill="${Ww[e.type]||"#4a5a78"}"/>`).join("")}</svg>`),z1=["Tap AB4, then Heroes, to buy heroes and pick your team of three.","Every team of three heroes has its own combo.","MYSHA only goes with SHADMAN. Together they have an ultimate.","Go to a class in AB1, AB3 or AB4. Something always happens there.","Look in Shop, Setups for a ready-made campus.","Students on the AB4 roof throw the hardest.","A CR with low health may run to a teacher for help.","Robots break walls. Send them in before your students.","Pens and notebooks can knock a drone off course.","A pop quiz makes everyone on a Chatro Tower stop throwing for a moment.","Teachers stop fights on both sides. Nobody can hurt them.","Tap a building in a raid to see how far it attacks. Your squad goes for it too.","Bus yards bring extra students to every raid.","Promote your students to Senior in the Squad screen.","Upgrade AB4 to build more of everything."];function mx(){let n=ht("#load");n.dataset.ready||(n.dataset.ready=1,n.querySelector(".art").innerHTML=Mo("#2b0f38")+["robot","captain","shadman","student_f","ta"].map((t,i)=>`<img src="${ms(t,1,!0)}" class="a${i}" alt="">`).join("")),n.querySelector("p").textContent=z1[Math.random()*z1.length|0];let e=n.querySelector("i");e.style.animation="none",e.offsetWidth,e.style.animation="",n.classList.add("on")}function Au(n){mx(),setTimeout(()=>{n(),setTimeout(()=>ht("#load").classList.remove("on"),260)},900)}function B1(n){Je=null,st=null,Rt(),Au(()=>{let e=n();gx(e),St(e.drill?"Raiders are coming":"Tap grass to send people in")})}function gx(n){ne={...n,acc:0,drops:[],brought:{...n.sim.army}},bt="battle",Yi=[],xo(null),vx(),go(null),yo(null),Vp(),Zl(),Kn("battle:start",{battle:ne.sim,drill:!!n.drill}),eu(ne.sim.b);for(let e of ne.sim.b)uo(e.i,e,{rival:!n.drill});{let e=n.sim,t=new Set(e.units.map(i=>lr(i.type,i.tier)));for(let i in e.army)e.army[i]&&t.add(lr(i,e.opts.tiers?.[i]||1));Bp(t)}if(n.drill||Qe)for(let e of ne.map)e.lvl&&ot[e.type].extra&&uo("x"+(e.id??e.type),e);Kf(ne.map.filter(e=>e.lvl),!!n.drill),Nn=Object.keys(vt).find(e=>ne.brought[e]),Object.assign(De,{tx:ft/2,tz:ft/2+1,tzoom:.86,x:ft/2-5,z:ft/2-5,zoom:.6,glide:1.6,vx:0,vz:0}),Rt()}function xx(){bt==="battle"&&!ne.drill&&!Qe&&!ne.done&&ne.sim.t&&(O.cut={n:ne.n,percent:ne.sim.percent,flowers:ne.sim.flowers,army:{...ne.sim.army}})}function yx({n,percent:e,flowers:t,army:i}){let s=O.flowers[n]||0,r=$e.loot(n)*cm()*e/100*(s===3?.4:1),a=br("ideas",r),o=br("cha",r);for(let l in O.army)O.army[l]=Math.min(O.army[l],i[l]??0);return O.flowers[n]=Math.max(s,t),(O.best||={})[n]=Math.max(O.best[n]||0,e),O.cut=null,{loot:r,a,c:o}}function _x(){let{sim:n,n:e,drill:t}=ne;if(ne.done)return;ne.done=!0,Kn("battle:end",{battle:n,drill:!!t,percent:n.percent}),Kl(null),Io();let i,s;if(t){let a=_t("ab4"),o=n.over&&n.percent<50,l=o?200*a*a:0;O.drillAt=Lt()+3e5,o&&(O.drills++,br("ideas",l),br("cha",l)),i=o?"Campus held!":n.over?"Overrun":"Drill ended",s=`<strong class="sh">${100-n.percent}%</strong><small class="sh">still standing</small><p>${o?`You earned ${Yt(l)} ideas and cha.`:n.over?`They took ${n.percent}% of campus. Move defences closer together, or add walls to slow them down.`:"Stay until the last raider is out to earn the reward."}</p>`}else{let a=n.flowers,{loot:o,a:l,c}=yx({n:e,percent:n.percent,flowers:a,army:n.army});i=a?"Raid won!":"Raid lost",s=`${lm(a)}<strong class="sh">${n.percent}%</strong><small class="sh">knocked down</small><ul class="sh"><li>${At.ideas}${Yt(l)}</li><li>${At.cha}${Yt(c)}</li></ul><p>${a?"":"Knock down half, or the main tower, to win a daffodil."}${l<o-1||c<o-1?" Your stores are full.":""}</p>`,[523,659,784].slice(0,a).forEach((h,f)=>ze(h,.3,"triangle",.07,h,f*.18))}fi();let r=ne;setTimeout(()=>{ne===r&&(ht("#modal").innerHTML=`<div class="win" role="dialog" aria-modal="true" aria-label="${i}"><div class="face"><u></u>${Mo("#1d0a26")}</div><div class="plaque sh"><span>${i}</span></div><div class="in">${s}</div><button class="gsq green" data-do="home" aria-label="Back to campus">${At.home}</button></div>`,ht("#modal").hidden=!1,ht("#modal button").focus())},n.over?700:0)}function rc(){ht("#modal").hidden=!0,Au(()=>{ne=null,bt="home",kw(),ht("#modal").hidden=!0,Kl(null),Zl(),$s(),gn=[],xm(),Rt()})}function xm(){Object.assign(De,{tx:ft/2,tz:ft/2,tzoom:Ti?.86:innerWidth<640?1.15:1.4,x:ft/2,z:ft/2,zoom:.72,glide:1.4,vx:0,vz:0})}function $w(n,e,t){let i=ne.sim;return i.deploy(n,e,t)?(i.army[n]||(Nn=Object.keys(i.army).find(s=>i.army[s])||Nn),!0):!1}function vx(){let n=ne.drill&&ne.sim.b.find(e=>e.type==="ab4"&&e.hp>0);n?pr(n.cx,n.cy,n.def?.range):pr()}function Xw(n){ne.reach={b:n,end:performance.now()+5e3},pr(n.cx,n.cy,n.def?.range,ne.drill?"#5fd0ff":"#ff4b3a");let e=n.type==="ab4"?"AB4":ot[n.type].name;return n.def?`${e} attacks anyone inside the circle`:`${e} does not attack`}function bx(n,e,t){if(t){let o=null,l=30*Math.max(.8,De.zoom);for(let c of ne.sim.units)if(gs[c.type]&&c.rx!==void 0){let[h,f]=Ln(c.rx,.8,c.rz),u=Math.hypot(h-n,f-e);u<l&&(l=u,o=c)}if(o&&(pm.set(o.type,performance.now()+2500),ne.drill||Nn===null||!ne.sim.army[Nn]))return}if(Qe){let o=$i(n,e);t&&Qe.tap&&(ne.sim.canDeploy(o.x,o.y)?Qe.tap(o.x,o.y):St("Choose open ground, away from buildings"));return}if(ne.done)return;let i=ne.sim,s=t&&jl(n,e,o=>o.hp>0&&o.type!=="wall"),r=s&&Xw(s.b);if(ne.drill)return r&&St(r);if(s&&!i.raiders.length)return ze(600,.06,"square",.02,700),St(r);if(s){i.order(s.b),St(`Everyone to the ${ot[s.b.type].name.replace("AB4 Knowledge","main").toLowerCase().replace("ab","AB")}`),ze(700,.07,"square",.03,500);return}let a=$i(n,e);if(!i.canDeploy(a.x,a.y)){t&&St("Choose open ground, away from buildings");return}if(Nn==="bus")return ne.bus=!0,Nn=null,ze(150,.5,"sawtooth",.03,90),Xp(a.x,a.y,()=>{Object.entries(i.army).flatMap(([l,c])=>Array(c).fill(l)).sort((l,c)=>(vt[c].weight==="heavy")-(vt[l].weight==="heavy")).forEach((l,c)=>ne?.drops.push({t:l,at:c*.05,x:a.x,y:a.y}))}),Io();Nn&&i.army[Nn]?($w(Nn,a.x,a.y),Io()):t&&i.left===0&&St("Everyone is in. Tap a building to give the order.")}var ha=(n,e,t,i)=>{Yi.filter(s=>s.t<.8).length<5&&Yi.push({p:[n,e,t],s:i,t:0})},k1=0,H1=0;function qw(n){let e=Math.random;for(let t of n){let i=t.air?1.9:.5;if(t.k==="deploy"){if(t.side||!ne.sim.t&&ne.drill)continue;for(let s=0;s<5;s++){let r=s*1.26;hn(t.x,.12,t.y,{vx:Math.cos(r)*1.6,vz:Math.sin(r)*1.6,vy:.2,s:.15,s1:.5,d:.5,wait:.24,a:.7,c:"#e9dcae"})}ze(300,.07,"triangle",.04,520)}else if(t.k==="hit"||t.k==="throw"){let s=t.i===void 0?null:Mn.get(t.i),r=t.tair?1.9:.8;if(t.k==="throw")_o(t.item,[t.x,.95,t.y],[t.tx,r,t.ty]);else{let a=t.tx-t.x,o=t.ty-t.y,l=Math.hypot(a,o)||1,c=Math.min(l,.5)/l;Pn(t.x+a*c,t.air?1.6:.7,t.y+o*c,3,{c:t.type==="drone"?["#7ff0ff","#fff"]:["#fff","#ffd43b"],v:1.5,up:2,s:.07,d:.3}),performance.now()-k1>90&&(k1=performance.now(),ci(t.unit?.1:.13,t.unit?1100:600,.07))}s&&Dp(s)}else if(t.k==="warn")Kt("cone",t.x,t.y,t.r+.6,"#ff9d1c",t.time,t.yaw),ha(t.x,1.9,t.y,"Stop fighting!"),ze(1150,.22,"square",.025,1e3);else if(t.k==="pacify"){let s=ne.sim.units.filter(r=>r.side===2).sort((r,a)=>Math.hypot(r.x-t.x,r.y-t.y)-Math.hypot(a.x-t.x,a.y-t.y))[0];s&&(s.pushT=ne.sim.t),De.shake=Math.max(De.shake,.3),Kt("wave",t.x,t.y,t.r,"#fff3a0",.55),Kt("disc",t.x,t.y,t.r,"#ffb01f",.9),Pn(t.x,.1,t.y,16,{c:"#f4ecd2",v:4,up:1,g:0,s:.12,s1:.3,d:.5}),ze(220,.25,"sawtooth",.04,90)}else if(t.k==="rage")ha(t.x,1.9,t.y,"I am telling the teacher!"),ze(600,.3,"sawtooth",.03,1100);else if(t.k==="brave")ha(t.x,1.9,t.y,"I can keep going!");else if(t.k==="appeal")Kt("wave",t.x,t.y,t.r,"#6fd0ff",.7),ha(t.x,1.9,t.y,t.teacher?"Please help us!":"Somebody help!"),ze(760,.3,"triangle",.05,420);else if(t.k==="quiz")_o("notebook",[t.fx,1,t.fy],[t.x,.4,t.y]),Kt("wave",t.x,t.y,t.r,"#b15cff",.7),Kt("disc",t.x,t.y,t.r,"#8a35d6",1.1),ha(t.x,1.9,t.y,"Pop quiz!"),ze(880,.1,"square",.025),ze(880,.1,"square",.025,880,.14);else if(t.k==="emp")Wt(t.fx,1.5,t.fy,{to:[t.x,.15,t.y],d:.22,s:.16,c:"#ff8a1f"}),Kt("wave",t.x,t.y,t.r,"#35e0ff",.5),Kt("disc",t.x,t.y,t.r,"#35e0ff",.7),ze(1400,.2,"sine",.03,200);else if(t.k==="repair")Pn(t.x,t.air?1.8:1.1,t.y,3,{c:["#5fff7a","#d8ffe0"],v:.6,up:2,g:-1,s:.08,d:.6});else if(t.k==="fall"){let s=t.type!=="wall";if(Up(t.i,ne.sim.b[t.i]),Pn(t.x,.4,t.y,s?30:7,{w:t.w,h:s?1.6:.4,v:s?3.4:2.2,up:s?8:4,g:11,s:s?.17:.12,d:1.1,c:["#d9d0bb","#b9b1a0","#5a4c5e","#c0563a"]}),s){for(let r=0,a=Math.max(2,t.w*t.d/6|0);r<a;r++)na(t.x+(e()-.5)*t.w*.7,.4,t.y+(e()-.5)*t.d*.7,.8+e()*.5);if(ci(.9,420,.8),!ne.drill){for(let a=0;a<9;a++)Wt(t.x,1.2,t.y,{vx:(e()-.5)*5,vz:(e()-.5)*5,vy:5+e()*4,g:12,s:.12,d:1,c:a%2?"#ffd43b":"#ff9a2e"});let r=Math.round(ax(ne.n)/ne.sim.total);Qe||Yi.push({p:[t.x,2,t.y],s:`+${Yt(r)}`,r:"ideas",t:0})}}else ci(.2,700,.18)}else if(t.k==="out"){let s=t.unit;kp(s.type,s.tier,s.rx??s.x,s.rz??s.y,s.ry??s.yaw,1.3,s.rig,s.d.altitude),Pn(t.x,.8,t.y,5,{c:["#fff","#ffe14a"],v:2,up:3,s:.08,d:.4}),Wt(t.x,.2,t.y,{s:.3,s1:.8,d:.6,c:"#e6dcc0"}),s.type==="robot"?(na(t.x,.4,t.y,.8),ci(.5,500,.4)):ci(.09,900,.1)}else if(t.k==="alarm")ha(t.x,1.9,t.y,["Hey! Stop!","We are under attack!","Over there!","Protect the campus!"][e()*4|0]),ze(720,.12,"square",.02,980);else if(t.k==="toss"){let s=ne.sim.b[t.i],r=hp(s.type,s.lvl)[t.s]||[0,2,0],a=[s.cx+r[0],r[1]+1,s.cy+r[2]],o=[t.tx,t.air?1.9:.7,t.ty],l=Math.hypot(a[0]-o[0],a[2]-o[2]),c=t.bag?.75:Math.max(.28,l/13);if(_o(t.item,a,o,t.bag?2.2:.5+l*.1,c),!t.bag)for(let h=0;h<(t.item==="balloon"?7:3);h++)Wt(...o,{vx:(e()-.5)*3,vz:(e()-.5)*3,vy:1.5,g:8,s:.06,d:.3,c:t.item==="balloon"?["#8fdcf5","#e6f9ff","#3fb4f0"][h%3]:t.item==="cricket"?"#ffe27a":h%2?"#fff":"#ffd43b",wait:c});performance.now()-H1>160&&(H1=performance.now(),ze(t.bag?210:520+e()*200,.07,"triangle",.02,t.bag?120:340))}else if(t.k==="ultimate"){De.shake=1;for(let[r,a,o]of[[t.r,"#ff5fae",.8],[t.r*.7,"#ffd21f",.6],[t.r*.4,"#fff",.45]])Kt("wave",t.x,t.y,r,a,o);Kt("disc",t.x,t.y,t.r,"#ff7ac0",.9);let s=[t.x,4.6,t.y];for(let[r,a]of t.pair)ia([r,1.6,a],s,{w:.14,d:.6}),hn(r,1,a,{s:.6,s1:2.4,d:.5,a:.9,glow:1,c:"#ffd0ea",vy:0});hn(...s,{s:.8,s1:4.2,d:.6,a:.95,glow:1,c:"#ffe27a",vy:0});for(let[r,a]of t.hit.slice(0,16))ia(s,[r,.6,a],{w:.11,d:.5,wait:.18});for(let r=0;r<46;r++){let a=e()*6.28,o=2+e()*6;Wt(t.x,1+e()*3,t.y,{vx:Math.cos(a)*o,vz:Math.sin(a)*o,vy:2+e()*5,g:9,s:.14,d:1.1,c:["#ff5fae","#ffd21f","#fff"][r%3],wait:.1})}for(let[r,a]of t.healed.slice(0,24))Wt(r,1.2,a,{s:.1,d:.9,vy:1.4,c:"#7dff9a"});Yi.push({p:[t.x,5,t.y],s:"TOGETHER!",t:0,big:1}),[392,523,659,1047].forEach((r,a)=>ze(r,.3,"sawtooth",.04,r*1.02,a*.06)),ci(.9,500,.7)}else if(t.k==="skill"){let s=[t.x,1.1,t.y],r=(a,o,l,c,h=1.2)=>hn(a,o,l,{s:.3,s1:h,d:.35,a:.8,glow:1,c,vy:0});if(t.kind==="hack"){let a=ne.sim.b[t.i],o=us(a.type,a.lvl,!ne.drill)*.7;for(let l=0;l<9;l++)Wt(...s,{to:[t.to[0],o,t.to[1]],d:.25+l*.05,s:.1,c:l%2?"#22e6d0":"#fff"});Kt("wave",...t.to,Math.max(a.w,a.d)*.8,"#22e6d0",.7),ha(t.to[0],o+1.4,t.to[1],"Hacked!"),ze(1200,.08,"square",.025,300),ze(900,.08,"square",.025,200,.1)}else if(t.kind==="kick"){for(let a=0;a<10;a++)Wt(...s,{to:[t.to[0],.9,t.to[1]],d:.2+a*.02,s:a?.22-a*.015:.24,c:a?["#ff8a1f","#ffd21f","#ff4b1f"][a%3]:"#fff"});na(t.to[0],.8,t.to[1],1.1),De.shake=Math.max(De.shake,.22),ci(.3,520,.25)}else if(t.kind==="shield"){Kt("wave",t.x,t.y,t.r,"#6fb4ff",.6),Kt("disc",t.x,t.y,t.r,"#4a9bff",.8);for(let[a,o]of t.hit.slice(0,20))r(a,.8,o,"#8fc7ff");ze(300,.3,"sine",.05,620)}else if(t.kind==="heal"){Kt("wave",t.x,t.y,t.r,"#7dff9a",.7);for(let[a,o]of t.hit.slice(0,20))for(let l=0;l<3;l++)Wt(a+(e()-.5)*.5,.3+l*.25,o+(e()-.5)*.5,{s:.09,d:.7,vy:1.3,c:l%2?"#fff":"#5fe887"});ze(660,.18,"sine",.05,880),ze(880,.2,"sine",.04,1180,.12)}else{let a=s;t.hit.forEach(([o,l],c)=>{let h=[o,.85,l];ia(a,h,{w:.09,d:.34,wait:c*.05}),hn(...h,{s:.25,s1:.9,d:.3,a:.85,glow:1,c:"#c79bff",vy:0,wait:c*.05}),a=h}),ci(.16,2400,.16),ze(1500,.14,"sawtooth",.02,260)}}else if(t.k==="slam"){Kt("wave",t.x,t.y,t.r,"#ffd21f",.55),Kt("disc",t.x,t.y,t.r,"#ffb01f",.5),Pn(t.x,.1,t.y,18,{c:["#fff","#ffd21f","#8a7a68"],v:4.5,up:3,g:9,s:.1,d:.5}),hn(t.x,.5,t.y,{s:.5,s1:2.2,d:.3,a:.8,glow:1,c:"#ffe27a",vy:0});for(let s of t.hit.slice(0,6))ia([t.x,1,t.y],s,{w:.07,d:.3});t.hit.length||ia([t.x,3.5,t.y],[t.x,.2,t.y],{w:.08,d:.3}),De.shake=Math.max(De.shake,.3),ci(.26,420,.28)}else t.k==="splash"&&t.item==="bucket"?(Kt("disc",t.x,t.y,t.r,"#6fd0ff",.8),Kt("wave",t.x,t.y,t.r,"#e6f9ff",.5),Pn(t.x,.3,t.y,22,{c:["#8fdcf5","#e6f9ff","#3fb4f0"],v:3.4,up:4.5,g:10,s:.12,d:.6}),ci(.2,1100,.14)):t.k==="splash"&&t.item==="bag"?(Kt("disc",t.x,t.y,1.7,"#ff7aa8",.4),Pn(t.x,.3,t.y,14,{c:["#fff","#2f6fd0","#ffc42e","#d6336c"],v:3,up:4,g:9,s:.11,d:.6}),Wt(t.x,.1,t.y,{s:.4,s1:1,d:.5,c:"#e9dcc4"}),ci(.2,480,.18)):t.k==="splash"&&(Pn(t.x,.2,t.y,14,{c:["#e8a13c","#7a3f16","#5fae48","#d63c3c"],v:3,up:4,g:9,s:.1,d:.5}),Kt("disc",t.x,t.y,t.r,"#c9731f",.5),Wt(t.x,.1,t.y,{s:.4,s1:1,d:.5,c:"#e9c48c"}),ci(.18,700,.14))}}var vr=new Map,gt=null,om=0;fa.addEventListener("pointerdown",n=>{if(bt!=="class"){if(fa.setPointerCapture(n.pointerId),vr.set(n.pointerId,{x:n.clientX,y:n.clientY}),De.vx=De.vz=0,vr.size>1){gt=null,De.drag=!0;let[e,t]=[...vr.values()];om=Math.hypot(e.x-t.x,e.y-t.y);return}if(gt={x:n.clientX,y:n.clientY,at:performance.now(),n:0,t:performance.now(),turn:n.button===2},Ne){let e=$i(n.clientX,n.clientY),t=ot[Ne.type];e.x>Ne.x-1&&e.y>Ne.y-1&&e.x<Ne.x+t.w+1&&e.y<Ne.y+t.d+1&&(gt.ghost=[e.x-Ne.x,e.y-Ne.y])}else if(bt==="home"&&st&&!Je&&jl(n.clientX,n.clientY)?.key===st.id){let e=$i(n.clientX,n.clientY);gt.lift=[e.x-st.x,e.y-st.y]}}});fa.addEventListener("pointermove",n=>{let e=vr.get(n.pointerId);if(!e)return;let t=e.x,i=e.y;if(e.x=n.clientX,e.y=n.clientY,vr.size>1){if(Qe)return;let[h,f]=[...vr.values()],u=Math.hypot(h.x-f.x,h.y-f.y);De.tzoom*=u/(om||u),om=u,vo();return}if(!gt||(!gt.moved&&Math.hypot(e.x-gt.x,e.y-gt.y)>8&&(gt.moved=!0),!gt.moved)||Qe)return;if(gt.lift&&st){let{tx:h,tz:f}=De;Po.move(),De.tx=h,De.tz=f,gt.ghost=gt.lift,gt.lift=null,gt.auto=!0}if(gt.turn){De.tyaw-=(e.x-t)*.006;return}if(gt.ghost){let h=$i(e.x,e.y);Ne.x=Math.round(h.x-gt.ghost[0]),Ne.y=Math.round(h.y-gt.ghost[1]),Io(),dx();return}if(gt.n)return;De.drag=!0;let s=$i(t,i),r=$i(e.x,e.y),a=s.x-r.x,o=s.y-r.y,l=performance.now(),c=Math.max(.008,(l-gt.t)/1e3);gt.t=l,De.tx+=a,De.tz+=o,De.x+=a,De.z+=o,De.vx=De.vx*.6+a/c*.4,De.vz=De.vz*.6+o/c*.4,vo(),nu(0)});function Mx(n){if(!vr.delete(n.pointerId))return;vr.size||(De.drag=!1);let e=gt;if(gt=null,e?.auto&&Ne?.id)return da(Ne)&&(Po.place(),fi()),Rt();if(e?.moved&&performance.now()-e.t>80&&(De.vx=De.vz=0),!e||e.moved||n.type==="pointercancel"||e.turn)return;if(Qe?.line)return Qe.next?.();if(bt==="battle"){e.n||bx(n.clientX,n.clientY,!0);return}if(Ne){let s=$i(n.clientX,n.clientY),r=ot[Ne.type];return Ne.x=Math.round(s.x-r.w/2),Ne.y=Math.round(s.y-r.d/2),Rt()}if(Gn)return Gn=null,Rt();if(Fw(n.clientX,n.clientY))return Je=null,Rt();let t=jl(n.clientX,n.clientY),i=t&&O.buildings.find(s=>s.id===t.key);if(Mr=!1,i&&px(i))return fi(),po(Mn.get(i.id)),Rt();st=i||null,Je=null,i&&(po(Mn.get(i.id)),ze(340,.05)),Rt()}fa.addEventListener("pointerup",Mx);fa.addEventListener("pointercancel",Mx);fa.addEventListener("contextmenu",n=>n.preventDefault());fa.addEventListener("wheel",n=>{if(n.preventDefault(),Qe||bt==="class")return;let e=$i(n.clientX,n.clientY),t=Math.exp(-n.deltaY*.0011),i=De.tzoom;De.tzoom*=t,vo();let s=1-i/De.tzoom;De.tx+=(e.x-De.tx)*s,De.tz+=(e.y-De.tz)*s},{passive:!1});var Qe=null,G1=[["ab4",24,14],["hall",5,6],["ab1",10,6],["rasg",16,5],["hall",22,6],["food",28,6],["gym",5,12],["store",11,12],["cafe",17,12],["pool",5,18],["hyper",12,18],["food",31,13],["club",14,24],["ab1",22,24],["hall",28,22],["innov",5,24],["hyper",32,19],["store",28,28],["busyard",7,29]].map(([n,e,t])=>({type:n,x:e,y:t,lvl:n==="ab4"?4:2})).concat(Array.from({length:9},(n,e)=>({type:"wall",x:12+e,y:22,lvl:3})),Array.from({length:7},(n,e)=>({type:"wall",x:22+e,y:21,lvl:3})));function V1(n,e){let t=new Set(Hi),i=(c,h)=>Hi.reduce((f,u)=>{let d=Math.hypot(u%ft+.5-c,(u/ft|0)+.5-h);return d<f[0]?[d,u]:f},[1e9,0])[1],s=i(...n),r=i(...e),a=new Map([[s,-1]]),o=[s];for(let c of o){if(c===r)break;let h=c%ft;for(let f of[h<ft-1?c+1:-1,h?c-1:-1,c+ft,c-ft])t.has(f)&&!a.has(f)&&(a.set(f,c),o.push(f))}let l=[];for(let c=r;c>=0&&c!==void 0;c=a.get(c))l.unshift([c%ft+.5,(c/ft|0)+.5]);return l}var ac=(n,e)=>{e=Math.max(0,Math.min(n.length-1.001,e));let t=e|0,i=e-t,s=n[t],r=n[t+1]||s;return[s[0]+(r[0]-s[0])*i,s[1]+(r[1]-s[1])*i]};function Yw(n,e){if(Qe){for(let t of Qe.cars){t.v+=(t.want-t.v)*Math.min(1,n*3),t.d=Math.min(t.path.length-1,t.d+t.v*n);let i=ac(t.path,t.d+.55),s=ac(t.path,t.d-.55),r=(i[0]+s[0])/2,a=(i[1]+s[1])/2,o=Math.atan2(i[0]-s[0],i[1]-s[1])-t.yaw;(i[0]!==s[0]||i[1]!==s[1])&&(t.yaw+=Math.atan2(Math.sin(o),Math.cos(o))*Math.min(1,n*14)),t.x=r,t.z=a,t.a.m.position.set(r,Math.abs(Math.sin(e*17+t.path.length))*.025*Math.min(1,t.v),a),t.a.m.rotation.y=t.yaw,t.v>2&&Math.random()<n*22&&hn(r-Math.sin(t.yaw)*1.1,.15,a-Math.cos(t.yaw)*1.1,{s:.16,s1:.6,d:.6,a:.45,vy:.4,c:"#cfc6d6"})}if(Qe.follow){let t=Qe.follow;De.tx=t.x,De.tz=t.z}if(Qe.prize){let t=Qe.prize;t.t+=n;let i=Math.min(1,t.t/.9),s=t.to,r=t.a.m;r.rotation.y=t.t*3,s?(t.k=Math.min(1,t.k+n/1.1),r.position.set(t.x+(s.x-t.x)*t.k,2.6*(1-t.k)+.8+Math.sin(t.k*Math.PI)*1.4,t.z+(s.z-t.z)*t.k),r.scale.setScalar(1.7*(1-t.k*.7))):(r.position.y=.4+2.2*(1-(1-i)**3)+Math.sin(t.t*2.5)*.12,Math.random()<n*16&&Wt(t.x+(Math.random()-.5)*1.4,r.position.y+Math.random()*1.6,t.z+(Math.random()-.5)*1.4,{s:.07,d:.5,vy:.5,c:"#ffe14a"}))}}}function wx(){if(Qe){for(let n of Qe.cars)n.a.gone();Qe.prize?.a.gone(),Qe=null,O.story=1,Mr=!0,ht("#hand").hidden=!0,fi(),rc()}}async function Sx(){let n={cars:[],line:null};Qe=n,Je=st=Ne=null;let e=()=>{if(Qe!==n)throw n},t=async f=>{for(await new Promise(u=>setTimeout(u,f));bu;)await new Promise(u=>setTimeout(u,150));e()},i=async(f,u=25)=>{let d=Lt()+u*1e3;for(;!f()&&Lt()<d;)await t(50);e()},s=async f=>{n.line=f,n.next=null,Rt(),ze(520,.05),await t(250),await new Promise(u=>n.next=u),e(),n.line=null,Rt(),ze(400,.04),await t(180)};gx({n:1,map:G1,sim:new ma(G1,{captain:1,shadman:1,student_f:6,robot:3},2,{noCrew:!0,calm:!0})});let r=ne.sim,a=r.b.find(f=>f.type==="club");a.hp=a.max*=.55,ne.brought={student_f:6,robot:3};let o=V1([5,5],[16,28]),l=(f,u,d,p)=>{let y={a:Jl(f,u,.8),path:o,d,v:p,want:p,yaw:0,x:0,z:0};return n.cars.push(y),y},c=l("bus",1,7,3.4),h=[l("car",5,3.6,3.5),l("car",5,.8,3.5)];for(let f of n.cars){let u=ac(o,f.d),d=ac(o,f.d+1);f.yaw=Math.atan2(d[0]-u[0],d[1]-u[1])}try{let f=ac(o,7);Object.assign(De,{tx:f[0],tz:f[1],x:f[0]+4,z:f[1]+4,tzoom:innerWidth<640?1.25:1.7,zoom:.6,glide:2.2}),n.follow=c,await t(1900);for(let _ of n.cars)_.want=.5;await s("Hold on tight! Their security cars are right behind us!"),c.want=4.6,h.forEach(_=>_.want=4.4),await t(2300);for(let _ of n.cars)_.want=.5;await s("Remember why we came. The Grand Faculty took our Golden Daffodil. Tonight we bring it home!"),c.want=5,h.forEach(_=>_.want=4),await i(()=>c.d>o.length-5,20),c.want=2,await i(()=>c.d>=o.length-1.2,8),c.want=0;let u=o.length-5;await i(()=>h[0].d>u,6),h[0].want=0,await i(()=>h[1].d>u-2.4,6),h[1].want=0,await t(500);let d=[];for(let _ of h)for(let w of[-.9,.9]){let v=r.freeNear(_.x+w,_.z+.6);if(v){let m=r.spawn("student_m",{side:1,...v});m.hp=m.max*=.6,d.push(m)}}n.follow=null;let p=d.reduce((_,w)=>_+w.x,0)/d.length,y=d.reduce((_,w)=>_+w.y,0)/d.length;De.tx=(p+c.x)/2,De.tz=(y+c.z)/2,await s("Their guards jumped out! Tap the ground here to send in our throwers.");let g=r.freeNear(c.x+1,c.z+2.2)||{x:c.x,y:c.z+2};n.cards=["student_f"],Nn="student_f",n.at=[g.x,g.y];let x=(_,w)=>(v,m)=>{for(let M=0;M<w;M++)for(let I=0;I<14;I++){let R=M*1.05+I*.7,N=.5+I*.15;if(r.deploy(_,v+Math.cos(R)*N,m+Math.sin(R)*N))break}},b=()=>new Promise(_=>n.tap=(w,v)=>{n.tap=n.at=null,_([w,v])});Rt(),x("student_f",6)(...await b()),e(),Rt(),await i(()=>!r.units.some(_=>_.side===1),22),r.units=r.units.filter(_=>_.side!==1),await t(500),De.tx=a.cx,De.tz=a.cy+1.5,await s("Great throws! The Golden Daffodil is inside this hall. SHADMAN, lead the robots in!");let S=r.freeNear(a.cx,a.cy+4.4)||{x:a.cx,y:a.cy+4.4};n.cards=["robot"],Nn="robot",n.at=[S.x,S.y],Rt();{let _=await b();x("shadman",1)(..._),x("robot",3)(..._)}e(),n.cards=null,Rt(),r.order(a),await i(()=>a.hp<=0,22),a.hp>0&&(a.hp=0,r.events.push({k:"fall",i:a.i,type:a.type,x:a.cx,y:a.cy,w:a.w,d:a.d})),await t(700),ne.done=!0,n.prize={a:Jl("trophy",1,1.7),x:a.cx,z:a.cy,t:0,k:0},n.prize.a.m.position.set(a.cx,.4,a.cy),[523,659,784,1047].forEach((_,w)=>ze(_,.3,"triangle",.07,_,w*.12)),De.tzoom*=1.15,await t(1700),await s("We have it! The Golden Daffodil is ours again. Everyone, back on the bus!"),n.prize.to=c,await t(1200),n.prize.a.gone(),n.prize=null,r.units=[],Pn(c.x,1,c.z,26,{v:3,up:5,g:7,s:.1,d:1,c:["#ffc42e","#fff"]}),c.path=V1([c.x,c.z],[20,39]),c.d=0,c.v=0,c.want=6.5,De.tzoom/=1.15,n.follow=c,await t(2600),wx(),await new Promise(_=>setTimeout(_,1500)),Mr=!0,Rt()}catch(f){if(f!==n)throw f}}var gn=[],W1=["phone","look","phone","stretch","wave","look"],oc=[];function nc(n,e){let t=[];for(let l=0;l<16;l++)t.push("s"+l%4);t.push("captain","shadman",...pa.filter(Zi));for(let l in O.army)for(let c=0;c<Math.min(8,O.army[l]);c++)t.push(l);let i=Hi,s=Math.random;if(!i.length)return;let r=nc.set?.src===i?null:new Set(Dn("wall").map(l=>l.y*ft+l.x)),a=nc.set?.src===i?nc.set.s:(nc.set={src:i,s:new Set(i.filter(l=>!r.has(l)))}).s,o=[...a];o.length&&(gn.length=Math.min(gn.length,t.length),oc.length=0,t.forEach((l,c)=>{let h=gn[c],f=l!=="drone"&&l!=="robot",u=l==="mysha",d=u?gn[17]:c<16&&c%4===1?gn[c-1]:null;if(!h||!a.has(h.a)||!a.has(h.b)){let $=o[s()*o.length|0];h=gn[c]={type:l,r:Mi(),a:$,b:$,q:1,v:.5+s()*.65,yaw:s()*6,off:.1+s()*.26,rest:0,go:1,busy:s()<.16,sp:0},f&&s()<.08&&(h.v=2.1)}if(d&&a.has(d.a)){let $=Math.sin(d.yaw),D=Math.cos(d.yaw),H=u?.82:.58,X=d.x+D*H-$*.06,K=d.z-$*H-D*.06;h.pal=d,(h.x===void 0||Math.hypot(X-h.x,K-h.z)>5)&&(h.x=X,h.z=K);let oe=1-Math.exp(-n*4),Te=h.x,Ye=h.z;h.x+=(X-h.x)*oe,h.z+=(K-h.z)*oe,h.sp+=(Math.hypot(h.x-Te,h.z-Ye)/Math.max(n,.001)-h.sp)*Math.min(1,n*8),h.a=d.a,h.b=d.b;let G=d.rest>0,ie=G?Math.atan2(d.x-h.x,d.z-h.z):d.yaw,ye=ie-h.yaw;h.yaw+=Math.atan2(Math.sin(ye),Math.cos(ye))*Math.min(1,n*6),G&&(d.look=Math.atan2(h.x-d.x,h.z-d.z));let Ae=Math.sin(e*.55+c)>0,ve=Math.sin(e*.9+c*2)>.75;return u&&d.rest>0&&d.act==="wave"?(h.say="wave",d.say="wave",Si(l,h.x,h.z,h.yaw,0,1,{r:h.r,t:e,dt:n,speed:h.sp,state:"wave",tier:1})):(h.say=ve?"laugh":Ae?"chat":"listen",d.say=G?ve?"laugh":Ae?"listen":"chat":"",G&&!ve&&oc.push(Ae?h:d),Si(l,h.x,h.z,h.yaw,0,1,{r:h.r,t:e,dt:n,speed:h.sp,state:G?h.say:"",tier:1}))}if(h.rest>0?(h.rest-=n,h.go+=(0-h.go)*Math.min(1,n*7),h.rest<=0&&(h.act="",h.say="",h.look=void 0)):h.go+=(1-h.go)*Math.min(1,n*3),h.q+=n*h.v*h.go,h.q>=1){let $=h.b%ft,D=h.b/ft|0,H=[[1,0],[-1,0],[0,1],[0,-1]].filter(([K,oe])=>$+K>=0&&$+K<ft).map(([K,oe])=>(D+oe)*ft+$+K).filter(K=>a.has(K)),X=H.filter(K=>K!==h.a);if(h.q-=1,h.q>1&&(h.q=0),h.a=h.b,h.b=(X.length?X:H)[s()*(X.length||H.length)|0]??h.a,f&&!h.rest&&h.v<2&&s()<.13){h.rest=2.5+s()*4.5,h.act=W1[s()*W1.length|0];let K=gn.find(oe=>oe&&oe!==h&&!(oe.rest>0)&&oe.v<2&&oe.x!==void 0&&h.x!==void 0&&!(c<16&&c%4===0)&&Math.hypot(oe.x-h.x,oe.z-h.z)<1.5&&!["drone","robot"].includes(t[gn.indexOf(oe)])&&gn.indexOf(oe)%4>1);K&&(K.rest=h.rest,h.look=Math.atan2(K.x-h.x,K.z-h.z),K.look=h.look+Math.PI,h.act="chat",K.act="listen")}h.rest<0&&(h.rest=0)}let p=h.a%ft+.5,y=(h.a/ft|0)+.5,g=h.b%ft+.5,x=(h.b/ft|0)+.5,b=g-p,S=x-y,_=p+b*h.q-S*h.off,w=y+S*h.q+b*h.off;h.x===void 0&&(h.x=_,h.z=w);let v=1-Math.exp(-n*(3+h.v*2)),m=h.x,M=h.z;h.x+=(_-h.x)*v,h.z+=(w-h.z)*v;let I=h.x-m,R=h.z-M,N=Math.hypot(I,R)/Math.max(n,.001);h.sp+=(N-h.sp)*Math.min(1,n*8);let F=h.yaw,L=h.rest>0&&h.look!==void 0?h.look:h.sp>.12?Math.atan2(I,R):h.yaw,k=L-h.yaw;h.yaw+=Math.atan2(Math.sin(k),Math.cos(k))*Math.min(1,n*6);let W=h.rest>0&&h.sp<.3;W&&h.act==="chat"&&oc.push(h),h.type=l,Si(l,h.x,h.z,h.yaw,l==="drone"?1.7:0,1,{r:h.r,t:e,dt:n,speed:h.sp,turn:(h.yaw-F)/Math.max(.001,n),state:f?W?h.say||h.act||"":h.busy?"phone":"":"",tier:vt[l]&&!vt[l].hero?ua(l):1})}))}var Hs=[],nm=0;function Zw(n){for(let e=Hs.length-1;e>=0;e--)(Hs[e].end<n||!gn.includes(Hs[e].w))&&Hs.splice(e,1);if(!(n<nm)){nm=n+.4;for(let e of gn){if(!e||!gs[e.type]||e.x===void 0||e.hailed>n||Hs.length>3)continue;let t=gn.find((r,a)=>r&&a%4!==1&&!(r.hailT>n)&&!gs[r.type]&&!["drone","robot","captain"].includes(r.type)&&r.x!==void 0&&Math.hypot(r.x-e.x,r.z-e.z)<1.9);if(!t)continue;let i=vt[e.type].name[0]+vt[e.type].name.slice(1).toLowerCase(),s=Math.atan2(e.x-t.x,e.z-t.z);t.hailT=n+26,e.hailed=n+(e.type==="shadman"?5:11),t.rest=2.6,t.act=t.say="wave",t.look=s,Hs.push({w:t,s:`Salam, ${i} ${e.type==="mysha"?"apu":"vai"}!`,at:n,end:n+2.6}),e.pal||(e.rest=2.9,e.act=e.say="wave",e.look=s+Math.PI),Hs.push({w:e,s:"Walaikum salam!",at:n+1.1,end:n+3}),nm=n+1.2;return}}}function $1(n,e,t,i,s){let r=16*i;ce.globalAlpha=s,ce.font=`700 ${r}px "Barlow Condensed","Arial Narrow",sans-serif`,ce.textAlign="center";let a=ce.measureText(t).width/2+9*i,o=r+10*i;ce.fillStyle="#1b1524",ce.beginPath(),ce.roundRect(n-a-2,e-o-9*i,a*2+4,o+4,9*i),ce.fill(),ce.fillStyle="#fff",ce.beginPath(),ce.roundRect(n-a,e-o-7*i,a*2,o,7*i),ce.moveTo(n-5*i,e-8*i),ce.lineTo(n,e),ce.lineTo(n+5*i,e-8*i),ce.fill(),ce.fillStyle="#2a1636",ce.fillText(t,n,e-13*i),ce.globalAlpha=1}var Su=new Map;function Jw(n,e){for(let t of O.buildings){let i=Qp[t.type];if(!i||!t.lvl||t.until||Ne?.id===t.id)continue;let s=Su.get(t.id);s||Su.set(t.id,s=new lu(t.type)),s.update(n,e);let r=ot[t.type],a=t.x+r.w/2,o=t.y+r.d/2;for(let l of s.p)Si(l.keeper?"keep"+l.s:i.side+l.s,a+l.x,o+l.z,l.yaw,.055,.8,{r:l.r,t:e,dt:n,speed:l.speed||0,state:s.state(l),floor:.06});Op(i.ball,a+s.b.x,.06+s.b.y,o+s.b.z,s.b.roll,Math.atan2(s.b.vx,s.b.vz))}}function ym(){let n=!1,e=Lt();for(let t of O.buildings)t.until&&e>=t.until&&(t.last=t.until,t.until=0,t.lvl++,n=!0,bt==="home"&&($s(t.id),am(t)),St(`${ot[t.type].name} ${t.lvl===1?"complete!":`level ${t.lvl} complete!`}`),bt==="home"&&Yi.push({p:[t.x+ot[t.type].w/2,us(t.type,t.lvl)*.6,t.y+ot[t.type].d/2],s:t.lvl===1?"NEW!":"LEVEL UP",t:0,big:1}),ze(440,.25,"triangle",.06,880));for(;O.queue.length&&e>=O.trainEnd;){let t=O.queue.shift();O.army[t]=(O.army[t]||0)+1,O.trained++,n=!0,Kn("unit:trained",{type:t,tier:ua(t)}),O.queue.length&&(O.trainEnd+=uc(O.queue[0]))}n&&bt==="home"&&fi()}var Tu,Eu,lc;function Tx(){sx(),Tu=innerWidth,Eu=innerHeight,lc=Math.min(2,devicePixelRatio||1),im.width=Tu*lc,im.height=Eu*lc,qp()}function mu(n,e,t,i,s){ce.fillStyle="#000c",ce.fillRect(n-t/2-2,e-2,t+4,9),ce.fillStyle="#4a424e",ce.fillRect(n-t/2,e,t,5),ce.fillStyle=s,ce.fillRect(n-t/2,e,t*Math.max(0,i),5),ce.fillStyle="#fff6",ce.fillRect(n-t/2,e,t*Math.max(0,i),2)}function gu(n,e,t,i="#fff",s=19){ce.font=`700 ${s}px "Barlow Condensed","Arial Narrow",sans-serif`,ce.textAlign="center",ce.lineWidth=4,ce.lineJoin="round",ce.strokeStyle="#000",ce.strokeText(n,e,t),ce.fillStyle=i,ce.fillText(n,e,t)}function Kw(n,e,t,i){let s=vt[i].name,r=17*t;ce.font=`800 ${r}px "Barlow Condensed","Arial Narrow",sans-serif`,ce.textAlign="center";let a=ce.measureText(s).width/2+8*t;ce.fillStyle="#1b1524",ce.beginPath(),ce.roundRect(n-a-2,e-r-5*t,a*2+4,r+10*t,6*t),ce.fill(),ce.fillStyle=vt[i].color,ce.beginPath(),ce.roundRect(n-a,e-r-3*t,a*2,r+6*t,5*t),ce.fill(),ce.fillStyle="#2a1408",ce.fillText(s,n,e-2*t)}function jw(n,e,t){if(ce.setTransform(lc,0,0,lc,0,0),ce.clearRect(0,0,Tu,Eu),bt==="class"){for(let s of ui?.says||[]){let[r,a]=Ln(jt+s.p.x,s.p===hi?2.15:1.85,jt+s.p.z);$1(Math.max(120,Math.min(Tu-120,r)),Math.max(44,a),s.s,Math.min(1.35,Math.max(1,Eu/640)),Math.min(1,(ui.at-s.at)*6,(s.end-ui.at)*5))}return}let i=Math.min(1.3,Math.max(.7,De.zoom));if(bt==="battle"){let s=ne.sim;for(let r of s.b)if(r.hp>0&&r.hp<r.max&&(r.type!=="wall"||s.t-r.hit<1.5)){let[a,o]=Ln(r.cx,us(r.type,r.lvl,!ne.drill)+.3,r.cy),l=r.type==="ab4";mu(a,o,(r.type==="wall"?18:l?92:46)*i,r.hp/r.max,ne.drill?"#5fd33a":"#ffb52a"),l&&gu(Yt(Math.ceil(r.hp)),a,o-6,"#fff",17)}for(let r of s.b)if(r.silT>s.t&&r.hp>0){let[a,o]=Ln(r.cx,us(r.type,r.lvl,!ne.drill)+.3,r.cy);gu("Silenced",a,o-8,"#d9a6ff",16)}for(let r of s.units)if(r.side!==2&&(r.hp<r.max||r.d.hero||r.shield>0)){let a=r.d.air?2.4:r.type==="robot"?2.2:1.5,[o,l]=Ln(r.rx,a,r.rz),c=r.side===0!=!!ne.drill,h=(r.d.hero||r.d.weight==="heavy"?30:18)*i;mu(o,l,h,r.hp/r.max,c?"#5fd33a":"#ff5a4a"),r.shield>0&&r.shieldT>s.t&&mu(o,l-7,h,r.shield/(r.max*.6),"#6fd0ff")}}else for(let s of oc.slice(0,6)){let[r,a]=Ln(s.x,1.5,s.z),o=i*.8;ce.fillStyle="#1b1524",ce.beginPath(),ce.roundRect(r-17*o,a-23*o,34*o,20*o,9*o),ce.fill(),ce.fillStyle="#fff",ce.beginPath(),ce.roundRect(r-15*o,a-21*o,30*o,16*o,7*o),ce.moveTo(r-4*o,a-6*o),ce.lineTo(r,a),ce.lineTo(r+4*o,a-6*o),ce.fill(),ce.fillStyle="#6a4a86";for(let l=0;l<3;l++)ce.beginPath(),ce.arc(r+(l-1)*8*o,a-(13+Math.max(0,Math.sin(e*6-l*.8))*3)*o,2.4*o,0,7),ce.fill()}for(let s of bt==="battle"?ne.sim.units:gn)if(pm.get(s.type)>performance.now()&&(s.rx??s.x)!==void 0){let[r,a]=Ln(s.rx??s.x,1.85,s.rz??s.z);Kw(r,a-4,Math.min(1.15,i),s.type)}if(bt==="home"){for(let s of Hs)if(e>=s.at){let[r,a]=Ln(s.w.x,gs[s.w.type]?1.75:1.45,s.w.z);$1(r,a-(gs[s.w.type]?34*Math.min(1.2,i):0),s.s,Math.max(.8,Math.min(1.2,i)),Math.min(1,(e-s.at)*6,(s.end-e)*5))}}if(bt!=="battle")for(let s of O.buildings){if(Ne?.id===s.id)continue;let r=ot[s.type];if(!s.until&&!r.makes)continue;let[a,o]=Ln(s.x+r.w/2,(s.lvl?us(s.type,s.lvl):1.7)+.5,s.y+r.d/2);if(s.until)mu(a,o,64,1-(s.until-Lt())/(s.span||$e.time(s.type,s.lvl+1)*1e3),"#5fd33a"),gu(Co(Math.max(0,(s.until-Lt())/1e3)),a,o-7);else if(um(s)>$e.holds(s.type,s.lvl)*.04){let c=o-16+Math.sin(e*3+s.id)*3;ce.fillStyle="#000a",ce.beginPath(),ce.arc(a,c+2,23,0,7),ce.fill();let h=ce.createLinearGradient(0,c-21,0,c+21);h.addColorStop(0,"#fff"),h.addColorStop(1,"#e3d3ea"),ce.fillStyle=h,ce.beginPath(),ce.arc(a,c,21,0,7),ce.moveTo(a-6,c+21-2),ce.lineTo(a,c+21+9),ce.lineTo(a+6,c+21-2),ce.fill(),To[r.makes].complete&&ce.drawImage(To[r.makes],a-15,c-15,30,30)}}Yi=Yi.filter(s=>(s.t+=s.big?n*.65:n)<1.5);for(let s of Yi){let[r,a]=Ln(...s.p);if(ce.globalAlpha=Math.min(1,(1.5-s.t)*2),s.big){let o=Math.min(1,s.t*5),l=46*(o+Math.sin(o*Math.PI)*.4);ce.font=`800 ${l}px "Barlow Condensed",sans-serif`,ce.textAlign="center",ce.lineWidth=9,ce.lineJoin="round",ce.strokeStyle="#4a1c00",ce.strokeText(s.s,r,a-s.t*26);let c=ce.createLinearGradient(0,a-40,0,a);c.addColorStop(0,"#fff6b8"),c.addColorStop(.5,"#ffd21f"),c.addColorStop(1,"#f08a12"),ce.fillStyle=c,ce.fillText(s.s,r,a-s.t*26);continue}gu(s.s,r,a-s.t*42,"#ffe27a",25),s.r&&ce.drawImage(To[s.r],r+18,a-s.t*42-23,28,28)}ce.globalAlpha=1,zw(n)}var X1=new WeakMap,q1=["look","phone","wave","chat","listen","look"];function Qw(n,e){if(Qe)return;let t=ne?.sim;for(let i of t?t.b:O.buildings){let s=ot[i.type];if(!s.crew||!i.lvl||t?i.hp<=0||!i.crew:i.until||Ne?.id===i.id)continue;let r=t?i.crew:$e.crew(i.type,i.lvl),a=s.crew.who;if(!r)continue;let o=X1.get(i);o||X1.set(i,o=[]);let l=hp(i.type,i.lvl),c=i.x+s.w/2,h=i.y+s.d/2,f=t&&i.silT>t.t;for(let u=0;u<r&&u<l.length;u++){let d=o[u]||={r:Mi(),yaw:.8+Math.sin(u*9+i.x)*.9},[p,y,g]=l[u],x=c+p,b=h+g,S=t&&i.hands?.[u],_=S?.to?.hp>0&&!ne.done?S.to:null,w=_?Math.atan2(_.x-x,_.y-b):.8+Math.sin(u*9+i.x)*.9+Math.sin(e*.3+u*2)*.4,v=Math.atan2(Math.sin(w-d.yaw),Math.cos(w-d.yaw));d.yaw+=v*Math.min(1,n*9),Si(a?a[u%a.length]:"s"+(u+i.x)%4,x,b,d.yaw,y,t?1.12:.9,{r:d.r,t:e,dt:n,speed:0,throws:1,bat:s.crew.bat,floor:y,state:f?"daze":ne?.done?ne.drill===t.percent<50?"cheer":"sad":_||a?.[0]==="batsman"?"":q1[(Math.floor(e/6+u*1.7+i.x)+u)%q1.length],hit:_&&!f?1-Math.min(1,Math.max(0,S.cd)/i.def.cd):-1,shots:S?.n||0,tier:1})}}}var Y1=performance.now(),Z1=0;function Ex(n){requestAnimationFrame(Ex);let e=Math.min(.1,Math.max(0,(n-Y1)/1e3));if(Y1=n,bu)return;let t=n/1e3,i=1;if(ne){let s=ne.sim;if(ne.reach&&(ne.reach.end<n||ne.reach.b.hp<=0||ne.done)&&(ne.reach=null,vx()),!ne.done){!ne.drill&&!Qe&&gt&&!gt.moved&&!gt.turn&&Nn!=="bus"&&n-gt.at>300+gt.n*90&&(bx(gt.x+(gt.n%3-1)*12,gt.y+gt.n%2*12,!1),gt.n++);for(let a of ne.drops)a.at-=e;if(ne.drops=ne.drops.filter(a=>{if(a.at>0)return!0;for(let o=0;o<12;o++){let l=Math.random()*6.28,c=.5+Math.random()*1.3;if(s.deploy(a.t,a.x+Math.cos(l)*c,a.y+Math.sin(l)*c))return!1}return s.deploy(a.t,a.x,a.y),!1}),ne.drill||s.raiders.length||s.t)for(ne.acc+=e;ne.acc>=.05&&!s.over;){if(ne.acc-=.05,ne.wave)for(;ne.wave.length&&ne.wave[0].at<=s.t;){let a=ne.wave.shift();s.deploy(a.t,...a.p)||s.army[a.t]--}for(let a of s.units)a.px=a.x,a.py=a.y;s.step(.05)}qw(s.events.splice(0)),s.over&&!Qe&&_x(),Kl(s.focus?.hp>0?s.focus:null,t);for(let a of s.b)if(a.hp>0&&a.hp<a.max*.7&&a.type!=="wall"){let o=a.hp/a.max,l=Math.min(us(a.type,a.lvl,!ne.drill),3),c=a.cx+Math.sin(a.i*3)*a.w*.25,h=a.cy+Math.cos(a.i*5)*a.d*.25;Math.random()<e*(o<.35?11:5)&&hn(c,l*.8,h,{s:.25,s1:o<.35?1.3:.9,d:1.7,vx:.5,vy:1.3,a:o<.35?.75:.45,c:"#2a2432",c1:"#6a6272"}),o<.4&&Math.random()<e*14&&hn(c+(Math.random()-.5)*.7,l*.75,h+(Math.random()-.5)*.7,{s:.32,s1:.12,d:.5,vy:1.5,a:.95,glow:.9,c:"#ffc94a",c1:"#e8461a"})}}i=ne.done?1:Math.min(1,ne.acc/.05);let r=s.boost>1;for(let a of s.units){a.rx=a.px===void 0?a.x:a.px+(a.x-a.px)*i,a.rz=a.py===void 0?a.y:a.py+(a.y-a.py)*i;let o=a.yaw-(a.ry??a.yaw);o=Math.atan2(Math.sin(o),Math.cos(o)),a.ry=(a.ry??a.yaw)+o*Math.min(1,e*12);let l=a.rig||=Object.assign(Mi(),{born:a.side===0&&s.t>0&&!a.d.air?0:9}),c=a.px===void 0||ne.done||s.over?0:Math.hypot(a.x-a.px,a.y-a.py)/.05;a.sp=(a.sp||0)+(c-(a.sp||0))*Math.min(1,e*14);let h=s.t-(a.busy??-9)<.15&&a.state!=="cling",f=a.stunT>s.t,u=ne.done&&a.side!==2&&(Qe?!a.side:a.side===0==(s.flowers>0&&(!ne.drill||s.percent>=50)));a.hitT>(a.seen??-1)&&(a.seen=a.hitT,l.hurt=Math.min(1,l.hurt+.7));let d=u?"cheer":s.t-(a.slamAt??-9)<.45?"slam":s.t-(a.ultAt??-9)<1?"castup":s.t-(a.castAt??-9)<.5?{kick:"kick",shield:"castup",heal:"castup"}[a.d.skill.kind]||"cast":s.t-(a.zapT??-9)<.4&&!a.d.steady?"zap":a.state==="cling"?"cling":f?"daze":a.state==="rage"?"panic":a.state==="warn"?"warn":a.state==="pacify"||a.state==="intervene"&&s.t-(a.pushT??-9)<.4?"push":ne.done&&a.side!==2?"sad":a.side===1&&a.sp<.15&&a.state==="idle"&&a.act||"";{let p=ne.done?1:1-Math.exp(-e*22);a.sx=(a.sx??a.rx)+(a.rx-(a.sx??a.rx))*p,a.sz=(a.sz??a.rz)+(a.rz-(a.sz??a.rz))*p,a.rx=a.sx,a.rz=a.sz}if(Si(a.type,a.rx,a.rz,a.ry,a.d.air?a.d.altitude:0,1.3,{r:l,t,dt:e,speed:a.sp,state:d,hit:h&&!ne.done?1-Math.min(1,Math.max(0,a.cd)/a.rate):-1,shots:a.shots||0,turn:o*6,jam:f||a.disT>s.t,tier:a.tier,team:a.side===2?2:a.side===0!=!!ne.drill?0:1}),f&&Math.random()<e*7&&Wt(a.rx+(Math.random()-.5)*.5,a.d.air?2.2:1.5,a.rz,{vy:.5,s:.07,d:.5,c:"#ffe14a"}),a.shield>0&&a.shieldT>s.t){let p=t*6+Math.random();Wt(a.rx+Math.cos(p)*.6,.3+Math.random(),a.rz+Math.sin(p)*.6,{s:.07,d:.3,c:"#6fd0ff"})}a.markT>s.t&&Math.random()<e*6&&Wt(a.rx,a.d.air?2.3:1.7,a.rz,{s:.09,d:.25,c:"#35e0ff"}),r&&!a.side&&Math.random()<e*5&&Wt(a.rx,.3,a.rz,{vy:1.6,s:.08,d:.5,c:"#ffd43b"})}}else ui?Gw(e,t):(nc(e,t),Zw(t),Jw(e,t),ox(e));(bt==="battle"||bt==="home")&&Qw(e,t),Yw(e,t),nu(e),Yp(e,t),Qe&&hx(),jw(e,t,i),n-Z1>200&&(Z1=n,ym(),bt==="battle"?Io():Rt())}addEventListener("resize",Tx);addEventListener("pagehide",()=>{xx(),fi()});setInterval(()=>{bt==="battle"&&!ne.drill&&(xx(),fi())},2e3);ux();if(O.cut&&!Ti){let n=O.cut.n,e=yx(O.cut);setTimeout(()=>St(`Your raid on ${Ue.rivals[n-1]} was cut off. You kept ${Yt(e.a)} ideas and ${Yt(e.c)} cha.`),2500)}Tx();$s();xm();Rt();requestAnimationFrame(Ex);requestAnimationFrame(()=>{mx(),Ei.begin(()=>{!Ti&&!O.story&&O.done.length<2&&!fc()&&Sx()}),setTimeout(()=>ht("#load").classList.remove("on"),1100)});["localhost","127.0.0.1"].includes(location.hostname)&&(window.dev={account:Ei,cloud:mm,greets:Hs,get lesson(){return ui},plan:gm,steps:cx,matches:Su,get walkers(){return gn},get story(){return Qe},get S(){return O},set S(n){O=n,$s(),Rt()},get battle(){return ne},ACT:Po,ui:Rt,W3:iu,save:fi,sync:$s,tick:ym,on:km,get placing(){return Ne}});})();
/*! Bundled license information:

three/build/three.core.js:
three/build/three.module.js:
  (**
   * @license
   * Copyright 2010-2026 Three.js Authors
   * SPDX-License-Identifier: MIT
   *)
*/
