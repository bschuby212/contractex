"use strict";
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
/* ---------- sample data (invented) ---------- */
const P="Alder Creek,Birch Hollow,Cedar Point,Dunmore,Eastvale,Fern Ridge,Granite Falls,Harbor Point,Iron Lake,Juniper,Kestrel Valley,Larkspur,Maple Grove,North Fork,Oak Prairie,Pine Bluff,Quarry Hill,Red Mesa,Silver Lake,Tamarack,Union Bay,Vista Ridge,Willow Bend,Yarrow,Zephyr Hills,Bell River,Copper Canyon,Drift Bay,Elk Meadow,Fox Run,Glen Arbor,High Plains,Indigo Bay,Jasper,Kingsford,Lone Tree,Mill Pond,Nettle Creek,Orchard Park,Stonebridge".split(","),
T="Medical Center,Regional Hospital,Health System,Community Hospital,Surgical Center,Memorial Hospital,Physician Group,Children's Hospital".split(","),
C="Fairview OH,Lakeside MI,Ashton NE,Brookdale PA,Milton WI,Clayton MO,Weston KS,Salem IN".split(",");
const psa=new Map(),add=(m,n,c)=>psa.set(m,{mid:m,name:n,city:c}),recs=[];let N=312;
const D=["2026-11-22","2027-06-30","2027-12-31","2028-03-31"];
for(let i=0;i<N;i++){const k=(i*37)%320,n=P[k%40]+" "+T[Math.floor(k/40)],m=String(140211+i*173);add(m,n,C[i%8]);recs.push({id:i,line:i+1,cn:n,cm:m,ce:D[i%4]})}
const set=(l,o)=>Object.assign(recs[l-1],o);
add("123456","Bryan Health Limited","Ashton NE");add("118329","Baptist Health","Clayton MO");add("118940","Baptist Health Partners","Weston KS");add("136904","Cleveland Clinic","Fairview OH");
add("104418","Mercy Health","Lakeside MI");add("104652","Mercy Health Partners","Fairview OH");add("109077","Mercy Health Surgical Center","Milton WI");
set(4,{cn:"Bryan Health",cm:"123456",ce:"2026-11-22"});set(9,{cn:"Mercy Health",cm:"",ce:"2027-06-30"});set(15,{cn:"Baptist Health",cm:"118392",ce:"2027-12-31"});set(22,{cn:"Cleveland Clinic",cm:"136904",ce:""});set(63,{cn:"Bryan Health",cm:"123456",ce:"2028-03-31"});
set(29,{cm:recs[200].cm}); // points at the wrong member
set(41,{cm:"",ce:""});
for(let l=52,t=0;l<=N;l+=9,t++){if(l==63)continue;const r=recs[l-1],p=psa.get(r.cm);
 if(t%8==4)p.name=r.cn.split(" ").slice(0,2).join(" ")+" Health Network";else if(t%4==0)p.name=r.cn.replace("Medical Center","Med Ctr").replace("Hospital","Hosp")+(t%8?" Inc":" LLC");
 if(t%4==1)r.cm="";if(t%4==2)r.cm=r.cm.slice(0,4)+r.cm[5]+r.cm[4]+(r.cm[4]==r.cm[5]?"9":"");if(t%4==3)r.ce=""}
let pg=1,c=0;for(const r of recs){if(c>=(pg==1?26:32)){pg++;c=0}r.page=pg;c++;r.raw=r.cn;r.mid=r.cm;r.exp=r.ce;r.confirmed=false}
const pages=pg;
/* ---------- state ---------- */
const st={v:location.hash=="#b"?"b":"a",fld:{},filter:"attn",type:"",q:"",sel:null,last:null,kept:new Set(),draft:{},zoom:1};
const M=r=>psa.get(r.mid),dr=r=>st.draft[r.id]||(st.draft[r.id]={});
/* names that differ only by an abbreviation or a legal ending count as the same */
const ABBR={hosp:"hospital",med:"medical",ctr:"center",cntr:"center",reg:"regional",comm:"community",mem:"memorial",sys:"system",grp:"group",st:"saint"},LEGAL=new Set("llc inc incorporated ltd limited corp corporation co".split(" "));
const canon=n=>{const w=n.toLowerCase().replace(/&/g," and ").replace(/[.,]/g,"").split(/\s+/).filter(Boolean).map(x=>ABBR[x]||x);while(w.length>1&&LEGAL.has(w[w.length-1]))w.pop();return w.join(" ")},same=(a,b)=>canon(a)==canon(b);
function issues(r){const o=[],p=M(r);if(!r.mid)o.push("nomid");else if(!p)o.push("nf");else if(!r.confirmed&&!same(p.name,r.cn))o.push("name");if(!r.exp)o.push("noexp");return o}
const fd=s=>s?s.slice(5,7)+"/"+s.slice(8)+"/"+s.slice(0,4):"";
const exd=r=>{const d=st.draft[r.id];return !!d&&d.exp!=null&&d.exp!==r.exp},cnd=r=>{const d=st.draft[r.id];return !!d&&d.cn!=null&&d.cn!==r.cn},dirty=r=>exd(r)||cnd(r);
const TYPES={psa:["name"],mid:["nomid","nf"],exp:["noexp"]},has=(r,t)=>issues(r).some(i=>!t||TYPES[t].includes(i));
const visible=()=>{const q=st.q.trim().toLowerCase();if(q)return recs.filter(r=>r.cn.toLowerCase().includes(q)||r.mid.includes(q)||r.cm.includes(q)||(M(r)?.name||"").toLowerCase().includes(q));
 if(st.filter=="all")return recs;return recs.filter(r=>{return r.id===st.sel||st.kept.has(r.id)||has(r,st.type)})};
/* ---------- markup ---------- */
function diff(a,b){const w=new Set(a.toLowerCase().split(" "));return b.split(" ").map(x=>w.has(x.toLowerCase())?esc(x):`<mark>${esc(x)}</mark>`).join(" ")}
const GEN=new Set("health medical center hospital system regional community memorial group physician surgical inc llc limited partners".split(" "));
function find(r,q){q=q.trim().toLowerCase();const all=[...psa.values()];
 if(q&&q!=r.mid)return all.filter(p=>p.name.toLowerCase().includes(q)||p.mid.startsWith(q)).slice(0,6);
 const w=r.cn.toLowerCase().split(" ");return all.filter(p=>p.mid!=r.mid).map(p=>{let s=0;const t=p.name.toLowerCase().split(" ");w.forEach(x=>{if(t.includes(x))s+=GEN.has(x)?.3:2});return[s-t.length*.05,p]}).filter(x=>x[0]>1.5).sort((a,b)=>b[0]-a[0]).slice(0,5).map(x=>x[1])}
const badMid=i=>i.includes("nomid")||i.includes("nf");
const vCn=r=>`<span class="${issues(r).length?"nm":""}">${esc((st.draft[r.id]||{}).cn??r.cn)}</span>`;
const vPsa=r=>{const i=issues(r),p=M(r);return i.includes("name")?`<span class="warn">${diff(r.cn,p.name)}</span>`:p?esc(p.name):""};
const vMid=r=>badMid(issues(r))?`<span class="warn">${r.mid?r.mid+" not in PSA":"Missing"}</span>`:r.mid;
const vExp=r=>exd(r)?`${fd(st.draft[r.id].exp)||"Empty"} <span class="quiet">unsaved</span>`:r.exp?fd(r.exp):'<span class="warn">Missing</span>';
function popHtml(r,q){const now=!q&&M(r),f=[...(now?[now]:[]),...find(r,q)].slice(0,6);return f.map((p,i)=>`<button class="${i?"":"top"}" data-use="${p.mid}" data-r="${r.id}"><b>${p.name==r.cn?esc(p.name):diff(r.cn,p.name)}</b><small>${p.mid==r.mid?"Current":p.city}</small><span class="num">${p.mid}</span></button>`).join("")||`<p>${q?`No PSA member matches “${esc(q)}”.`:"No similar names. Type a name or MID."}</p>`}
/* ---------- AG Grid cell editors ---------- */
/* Date and contract name: Enter saves, Escape cancels, clicking away keeps an unsaved edit */
const mask=v=>{const d=v.replace(/\D/g,"").slice(0,8);return d.slice(0,2)+(d.length>2?"/"+d.slice(2,4):"")+(d.length>4?"/"+d.slice(4):"")};
const iso=v=>{const m=/^(\d\d)\/(\d\d)\/(\d{4})$/.exec(v);if(!m)return "";const t=new Date(Date.UTC(+m[3],m[1]-1,+m[2]));return t.getUTCMonth()==m[1]-1&&t.getUTCDate()==+m[2]?`${m[3]}-${m[1]}-${m[2]}`:""};
class FieldEditor{init(p){this.p=p;const k=this.k=p.k,r=p.data,E=k=="exp",e=this.e=document.createElement("input"),typed=p.eventKey&&p.eventKey.length==1?p.eventKey:null;e.className=E?"ed-date":"ed-text";e.autocomplete="off";e.setAttribute("aria-label",E?"Expiration date, month day year":"Contract name");
  if(E){e.placeholder="mm/dd/yyyy";e.inputMode="numeric"}this.typed=typed;const v=dr(r)[k]??r[k];e.value=typed!=null?(E?mask(typed):typed):E?fd(v):v;
  const keep=()=>{const v=E?iso(e.value):e.value.trim();if(v)dr(r)[k]=v;else if(st.draft[r.id])delete st.draft[r.id][k];return v};if(typed!=null)keep();
  e.oninput=()=>{if(E){e.value=mask(e.value);e.classList.remove("no")}keep()};
  e.onkeydown=x=>{if(x.key=="Enter"){x.stopPropagation();x.preventDefault();if(x.repeat)return;if(!keep()){e.classList.add("no");e.setAttribute("aria-invalid","true");return}const ch=E?exd(r):cnd(r);if(ch)act["save"+k](r);else delete st.draft[r.id];grid.stopEditing(true);if(ch)focusFirst()}else if(x.key=="Escape")delete st.draft[r.id];else if(x.key!="Tab")x.stopPropagation()}}
 getGui(){return this.e}afterGuiAttached(){this.e.focus({preventScroll:true});if(this.typed==null)this.e.select()}getValue(){return this.p.value}isCancelAfterEnd(){return true}destroy(){setTimeout(refresh)}}
/* MID and PSA name: both search PSA, choosing a member saves it */
class MemberEditor{init(p){const r=p.data,g=this.g=document.createElement("div");g.className="pop";g.innerHTML='<input placeholder="Search PSA by name or MID" aria-label="Search PSA by name or MID" autocomplete="off"><div></div>';const i=this.i=g.firstChild,l=g.lastChild,d=()=>{l.innerHTML=popHtml(r,i.value)};
  if(p.eventKey&&p.eventKey.length==1)i.value=p.eventKey;d();i.oninput=d;g.onkeydown=x=>{if(x.key=="ArrowDown"||x.key=="ArrowUp"){x.preventDefault();x.stopPropagation();const L=[i,...l.querySelectorAll("button")];L[Math.max(0,Math.min(L.length-1,L.indexOf(document.activeElement)+(x.key=="ArrowDown"?1:-1)))].focus()}else if(x.key=="Enter"&&document.activeElement===i){x.preventDefault();x.stopPropagation();if(!x.repeat)l.querySelector(".top")?.click()}else if(x.key!="Escape"&&x.key!="Tab")x.stopPropagation()}}
 getGui(){return this.g}afterGuiAttached(){this.i.focus({preventScroll:true})}getValue(){return null}isCancelAfterEnd(){return true}isPopup(){return true}}
const html=f=>p=>{const s=document.createElement("span");s.innerHTML=f(p.data);s.title=s.textContent;return s};
/* column filters: show only the exclusions with that type of issue */
function paint(b){const t=b.dataset.type,n=recs.filter(r=>has(r,t)).length,on=st.type==t&&st.filter=="attn"&&!st.q.trim();b.textContent=(b.dataset.label||"Only issues")+" "+n;b.setAttribute("aria-pressed",on);b.disabled=!n&&!on;b.title=on?"Show all types":`Show only ${{psa:"PSA name",mid:"MID",exp:"expiration"}[t]} issues`}
class Head{init(p){const g=this.g=document.createElement("div");g.className="head";g.innerHTML=`<span>${p.displayName}</span><div>${(p.types||[]).map(([t,l])=>`<button data-type="${t}" ${l?`data-label="${l}"`:""}></button>`).join("")}</div>`;g.querySelectorAll("button").forEach(paint)}getGui(){return this.g}refresh(){return false}}
const col=(id,name,f,o)=>({colId:id,headerName:name,cellRenderer:html(f),valueGetter:p=>f(p.data),headerComponent:Head,sortable:false,suppressMovable:true,resizable:true,...o});
const bad=t=>({bad:p=>t(issues(p.data))}),can=()=>performance.now()>lock,member={editable:can,cellClass:"ed",cellEditor:MemberEditor,cellEditorPopup:true};
const COLS=[
  col("cn","Contract name",vCn,{flex:1,minWidth:120}),
  col("psa","PSA name",vPsa,{flex:1,minWidth:120,headerComponentParams:{types:[["psa"]]},...member,cellClassRules:bad(i=>i.includes("name"))}),
  col("mid","MID",vMid,{width:150,headerComponentParams:{types:[["mid"]]},...member,cellClassRules:bad(badMid)}),
  col("exp","Expiration",vExp,{width:134,headerComponentParams:{types:[["exp"]]},editable:can,cellClass:"ed",cellEditor:FieldEditor,cellEditorParams:{k:"exp"},cellClassRules:bad(i=>i.includes("noexp"))})];
let lock=0;
/* version B: one cell per exclusion, holding whichever field needs fixing */
const LABEL={psa:"PSA name",mid:"MID",exp:"Expiration"},field=r=>{const i=issues(r);return st.type&&has(r,st.type)?st.type:badMid(i)?"mid":i.includes("name")?"psa":i.includes("noexp")?"exp":st.fld[r.id]};
const vField=r=>{const f=field(r),n=issues(r).length;return f?LABEL[f]+(n>1?` <span class="quiet">+${n-1}</span>`:""):""};
const vVal=r=>{const f=field(r);return f?`<span class="box ${issues(r).length?"bad":""}">${{psa:vPsa,mid:vMid,exp:vExp}[f](r)}</span>`:'<span class="quiet">No issues</span>'};
const COLB=[col("cn","Contract name",vCn,{flex:1,minWidth:120}),col("fld","Field to fix",vField,{width:100}),
 col("val","Value",vVal,{headerComponentParams:{types:[["psa","Name"],["mid","MID"],["exp","Date"]]},flex:1,minWidth:170,cellClass:"val",singleClickEdit:true,editable:p=>can()&&!!field(p.data),cellEditorSelector:p=>field(p.data)=="exp"?{component:FieldEditor,params:{k:"exp"}}:{component:MemberEditor,popup:true}})];
const cols=()=>st.v=="b"?COLB:COLS,layout=()=>{document.body.className=st.v;$(".work").style.setProperty("--d",st.v=="b"?"640px":"540px");document.querySelectorAll("[data-v]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.v==st.v))};
const grid=agGrid.createGrid($("#rows"),{theme:agGrid.themeQuartz.withParams({fontFamily:"Roboto, Arial, sans-serif",fontSize:13,rowHeight:32,headerHeight:62,cellHorizontalPadding:8,accentColor:"#1c3f2e",selectedRowBackgroundColor:"#dff2e7",rowHoverColor:"#f7faf8",headerBackgroundColor:"#ffffff",headerTextColor:"#5c6660",headerFontWeight:400,borderColor:"#e4e8e5",wrapperBorder:false,wrapperBorderRadius:0}),
 columnDefs:cols(),rowData:[],getRowId:p=>String(p.data.id),popupParent:document.body,animateRows:false,
 rowSelection:{mode:"singleRow",checkboxes:false,enableClickSelection:false},
 onCellFocused:e=>{if(e.rowIndex==null)return;const n=grid.getDisplayedRowAtIndex(e.rowIndex);if(n&&n.data.id!==st.sel)select(n.data.id,"grid")},
 overlayNoRowsTemplate:"<span>No exclusions to show.</span>"});
const refresh=()=>{grid.refreshCells({force:true});toolbar()};
function toolbar(){const V=visible(),n=recs.filter(r=>issues(r).length).length,L=st.last;document.querySelectorAll("#rows [data-type]").forEach(paint);
 $("#saved").innerHTML=L?`<span class="ok">${L.text}</span><button class="lk" data-undo>Undo</button>`:"";
 $("#filters").innerHTML=st.q.trim()?`<span class="note">${V.length} found in all ${N}</span>`:`<div class="seg" role="group" aria-label="Show"><button data-f="attn" aria-pressed="${st.filter=="attn"}">Needs attention (${n})</button><button data-f="all" aria-pressed="${st.filter=="all"}">All (${N})</button></div>`;
 marks()}
function render(){grid.setGridOption("rowData",visible());refresh()}
function step(d){const V=visible();if(!V.length)return null;if(st.sel==null)return d>0?V[0]:null;const pool=!st.q.trim()&&st.filter=="attn"?V.filter(r=>has(r,st.type)):V;
 return d>0?pool.find(r=>r.id>st.sel):[...pool].reverse().find(r=>r.id<st.sel)}
/* ---------- contract ---------- */
function drawDoc(){let h="";for(let p=1;p<=pages;p++){h+=`<article class="paper" data-p="${p}">${p==1?"<h2>EXHIBIT E</h2><h2>GRANDFATHERED AND PRE-EXISTING MEMBERS</h2><p>The Members listed below are excluded from this Agreement until the expiration date shown for each Member.</p>":""}<table><thead><tr><th>Line</th><th>Member Name</th><th>MID</th><th>Expiration</th></tr></thead><tbody>${recs.filter(r=>r.page==p).map(r=>`<tr data-id="${r.id}"><td>${r.line}</td><td>${esc(r.raw)}</td><td>${r.cm}</td><td>${fd(r.ce)}</td></tr>`).join("")}</tbody></table><footer>Exhibit E, page ${p} of ${pages}</footer></article>`}$("#pages").innerHTML=h}
function marks(){document.querySelectorAll("#pages tr[data-id]").forEach(t=>{const r=recs[t.dataset.id],i=issues(r),s=r.id===st.sel;t.className=(s?"sel ":"")+(i.length?"iss":"");t.children[1].className=s&&i.includes("name")?"hot":"";t.children[2].className=s&&(i.includes("nomid")||i.includes("nf"))?"hot":"";t.children[3].className=s&&i.includes("noexp")?"hot":""});docState()}
const tr=()=>$(`#pages tr[data-id="${st.sel}"]`);
function toSource(){const t=tr(),b=$("#pages");if(t)b.scrollTop+=t.getBoundingClientRect().top-b.getBoundingClientRect().top-b.clientHeight*.4;docState()}
let cur=1;function docState(){const b=$("#pages"),R=b.getBoundingClientRect(),mid=R.top+R.height*.4;cur=1;document.querySelectorAll(".paper").forEach(p=>{if(p.getBoundingClientRect().top<=mid)cur=+p.dataset.p});$("#pn").textContent=`Page ${cur} of ${pages}`;$("#pp").disabled=cur==1;$("#np").disabled=cur==pages;
 const t=tr(),k=$("#back");if(!t){k.hidden=true;return}const q=t.getBoundingClientRect();k.hidden=q.bottom>R.top+4&&q.top<R.bottom-4;k.textContent=`Back to line ${recs[st.sel].line}`}
function refilter(){const r=recs[st.sel],i=r?issues(r):[];if(st.filter=="attn"&&!(st.type?i.includes(st.type):i.length)){st.sel=null;const x=visible()[0];if(x)return select(x.id)}render();if(st.sel!=null)select(st.sel)}
const goPage=p=>{const b=$("#pages");b.scrollTop+=$(`.paper[data-p="${p}"]`).getBoundingClientRect().top-b.getBoundingClientRect().top-12;docState()};
/* ---------- selection: never changes a record ---------- */
const node=id=>grid.getRowNode(String(id));
function select(id,how){st.sel=id;if(!node(id))render();node(id).setSelected(true,true);if(how!="grid")grid.ensureNodeVisible(node(id),how=="step"?"middle":null);toolbar();if(how!="doc")toSource();else docState()}
/* ---------- saving: applied at once, reported in the toolbar, then on to the next flagged cell ---------- */
function focusFirst(){const r=recs[st.sel],n=r&&node(r.id);if(!n)return;const i=issues(r);grid.setFocusedCell(n.rowIndex,st.v=="b"?"val":badMid(i)?"mid":i.includes("name")?"psa":i.includes("noexp")?"exp":grid.getFocusedCell()?.column.getColId()||"cn")}
function save(r,apply,text,k){st.last={id:r.id,text,snap:{cn:r.cn,mid:r.mid,exp:r.exp,confirmed:r.confirmed}};st.fld[r.id]=st.v=="b"?field(r):k[0];apply();delete st.draft[r.id];st.kept.add(r.id);st.sel=r.id;refresh();grid.flashCells({rowNodes:[node(r.id)],columns:st.v=="b"?["val"]:k});
 const go=!issues(r).length&&st.filter=="attn"&&!st.q.trim()?step(1):null;if(go)select(go.id,"step");focusFirst();$("#live").textContent=`${text}, ${r.cn}`}
/* picking a member, including the current one, accepts its name */
const useMember=(r,m)=>save(r,()=>{r.mid=m;r.confirmed=psa.get(m).name!=r.cn},"PSA member saved",["psa","mid"]);
const act={savecn(r){const v=dr(r).cn.trim().replace(/\s+/g," ");save(r,()=>{r.cn=v;r.confirmed=false},"Contract name saved",["cn"])},saveexp(r){const v=dr(r).exp;save(r,()=>{r.exp=v},"Expiration saved",["exp"])}};
function refilter(){const r=recs[st.sel];st.kept.clear();if(st.filter=="attn"&&!(r&&has(r,st.type))){st.sel=null;const x=visible()[0];render();if(x)select(x.id);return}render();if(st.sel!=null)select(st.sel,"step")}
/* ---------- events ---------- */
document.addEventListener("click",e=>{const t=e.target.closest("button,tr[data-id]");if(!t||t.disabled)return;const d=t.dataset;
 if(d.v){grid.stopEditing(true);st.v=d.v;history.replaceState(null,"","#"+d.v);layout();grid.setGridOption("columnDefs",cols());refresh();select(st.sel);focusFirst();return}
 if(d.f){st.filter=d.f;st.type="";return refilter()}
 if(d.type){const on=st.type==d.type&&st.filter=="attn"&&!st.q.trim();grid.stopEditing(true);st.q=$("#q").value="";st.filter="attn";st.type=on?"":d.type;return refilter()}
 if(d.undo!=null){const L=st.last,r=recs[L.id];Object.assign(r,L.snap);st.last=null;refresh();select(r.id);focusFirst();$("#live").textContent="Change undone";return}
 if(d.use){if(e.detail)lock=performance.now()+300;grid.stopEditing(true);return useMember(recs[d.r],d.use)} // ignore the second half of a double click
 if(t.matches("tr")){select(+d.id,"doc");return}
 if(t.id=="back")toSource();if(t.id=="pp")goPage(cur-1);if(t.id=="np")goPage(cur+1);
 if(t.id=="zi"||t.id=="zo"){st.zoom=Math.min(2,Math.max(.75,st.zoom+(t.id=="zi"?.25:-.25)));document.querySelectorAll(".paper").forEach(p=>{p.style.zoom=st.zoom});$("#zv").textContent=st.zoom*100+"%";st.sel!=null?toSource():docState()}});
document.addEventListener("input",e=>{if(e.target.id=="q"){st.q=e.target.value;st.kept.clear();render();if(!st.q&&st.sel!=null)select(st.sel,"step")}});
$("#pages").addEventListener("scroll",docState);addEventListener("resize",docState);
{const s=$(".split"),w=$(".work"),set=x=>{w.style.setProperty("--d",Math.max(260,Math.min(w.clientWidth-600,x))+"px")};
 s.onpointerdown=e=>{s.setPointerCapture(e.pointerId);s.onpointermove=m=>set(m.clientX-w.getBoundingClientRect().left)};s.onpointerup=()=>{s.onpointermove=null;toSource()};
 s.onkeydown=e=>{const k={ArrowLeft:-40,ArrowRight:40}[e.key];if(k){e.stopPropagation();set($(".doc").clientWidth+k);toSource()}}}
layout();drawDoc();render();select(visible()[0].id);focusFirst();
