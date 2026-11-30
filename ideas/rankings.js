const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeURL=value=>{try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.href:null;}catch{return null;}};
const exactID=query=>String(query||'').trim().match(/^(?:idea[-\s]?)?([a-z]\d{2,3}(?:-[a-z0-9]+)?)$/i)?.[1]?.toUpperCase();
const pool=(view,data)=>data?.[view==='startup'?'startup':'surprise']||[];
const canonicalID=row=>row.idea_id||row.id;
const displayNumber=value=>Number.isFinite(Number(value))?String(Number(value)):'Unscored';
const dateLabel=value=>{const d=new Date(`${value}T12:00:00Z`);return Number.isNaN(d.valueOf())?String(value||''):new Intl.DateTimeFormat('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'}).format(d);};

function ideaHref(ideaId,assessmentId,view,baseURL){
 const u=new URL(baseURL||'https://sunayjoshi.github.io/ideas/');
 u.searchParams.set('view',view);u.searchParams.delete('assessment');
 if(assessmentId&&assessmentId!==ideaId)u.searchParams.set('assessment',assessmentId);
 u.hash=ideaId;return u.pathname+u.search+u.hash;
}

export const isRankingView=view=>view==='originality'||view==='startup';
export const supplementalID=(query,data)=>{const id=exactID(query);return data?.supplemental?.[id]?id:null;};
export const canonicalSearch=(query,data)=>data?.supplemental?.[supplementalID(query,data)]?.idea_id||query;
export const canonicalIdeaID=(id,data)=>data?.supplemental?.[id]?.idea_id||id;

export function selectRankings(view,data,selected,query=''){
 const visible=new Set(selected.map(row=>row.id));
 const all=pool(view,data),specific=supplementalID(query,data);
 const entries=all.filter(row=>visible.has(canonicalID(row))&&(!specific||row.id===specific)).sort((a,b)=>a.rank-b.rank||a.id.localeCompare(b.id));
 const scored=new Set(all.map(canonicalID));
 const unscored=specific?[]:selected.filter(row=>!scored.has(row.id)).sort((a,b)=>(a.order??0)-(b.order??0));
 const rankCounts=new Map();for(const row of all)rankCounts.set(row.rank,(rankCounts.get(row.rank)||0)+1);
 return {entries,unscored,rankCounts};
}

export function findRanking(view,data,ideaId,assessmentId=null){
 const entries=pool(view,data).filter(row=>canonicalID(row)===ideaId);
 return entries.find(row=>row.id===assessmentId)||entries.find(row=>row.id===ideaId)||entries[0]||null;
}

function sourcesHTML(sources=[]){
 const refs=sources.filter(source=>safeURL(source.url));
 return refs.length?`<ul class="ranking-sources">${refs.map(source=>`<li><a href="${esc(safeURL(source.url))}" target="_blank" rel="noopener noreferrer">${esc(source.label||new URL(source.url).hostname)}</a></li>`).join('')}</ul>`:'';
}

function breakdownHTML(row){
 return `<dl class="startup-components"><div><dt>Buyer demand <span>40%</span></dt><dd>${displayNumber(row.demand)}<small>/10</small></dd></div><div><dt>First product <span>35%</span></dt><dd>${displayNumber(row.product)}<small>/10</small></dd></div><div><dt>Competitive edge <span>25%</span></dt><dd>${displayNumber(row.edge)}<small>/10</small></dd></div></dl><p class="ranking-formula">Total = 4 × demand + 3.5 × first product + 2.5 × edge. Half-points are retained.</p>`;
}

function rowHTML(row,view,rankCounts,data,baseURL){
 const canonical=canonicalID(row),supplemental=row.id!==canonical;
 const rank=(rankCounts.get(row.rank)>1?'=':'')+row.rank;
 const value=view==='startup'?row.total:row.score;
 const maximum=view==='startup'?100:10;
 const sources=sourcesHTML(row.sources);
 const label=view==='startup'?'Startup potential':'Conceptual surprise';
 const detail=view==='startup'?`<details class="ranking-detail"><summary>Score breakdown${sources?' and sources':''}</summary>${breakdownHTML(row)}${sources}</details>`:sources?`<details class="ranking-detail"><summary>Sources</summary>${sources}</details>`:'';
 return `<article class="ranking-row" data-assessment-id="${esc(row.id)}"><span class="ranking-position" aria-label="Global rank ${esc(rank)}">${esc(rank)}</span><div class="ranking-content"><h3><a href="${esc(ideaHref(canonical,row.id,view,baseURL))}" data-idea="${esc(canonical)}" data-assessment="${esc(row.id)}"><span class="idea-id">${esc(canonical)}</span><span>${esc(row.title)}</span></a></h3>${supplemental?`<p class="ranking-variant">Exposition claim from ${esc(canonical)}</p>`:''}<p class="ranking-rationale">${esc(row.why)}</p>${detail}</div><span class="score ranking-score" aria-label="${label}: ${displayNumber(value)} out of ${maximum}">${displayNumber(value)}<small>/${maximum}</small></span></article>`;
}

export function rankingMethodHTML(view,data){
 const common='<p>Ranks use the complete assessment pool. Equal scores share a rank, and filters keep those global ranks. Unscored notes are listed separately. The exposition claim from N06 is assessed separately and links to the same source idea.</p>';
 if(view==='startup')return `<p>Startup potential combines buyer demand (40%), feasibility of a first product (35%), and durable competitive edge (25%), each scored out of 10. The weighted total is out of 100. These are judgments before customer validation; suggested commercial applications are provisional interpretations of the ideas.</p>${common}<p>${esc(data?.caveat||'AI assessments are provisional judgments, not evidence of commercial success.')}</p>`;
 return `<p>Originality here means <strong>conceptual surprise</strong>: how unexpected and illuminating the central connection or question is, scored out of 10. It does not establish that an idea is new in the literature; exhaustive novelty clearance has not been performed.</p>${common}<p>${esc(data?.caveat||'AI assessments are provisional judgments, not proof of novelty.')}</p>`;
}

export function renderRankings(view,data,selected,query='',baseURL=''){
 if(!data)return {html:'<p class="load-error">The rankings could not load. Please reload this page; the other views remain available.</p>',count:0,loaded:false};
 const {entries,unscored,rankCounts}=selectRankings(view,data,selected,query);
 const title=view==='startup'?'Startup potential /100':'Conceptual surprise /10';
 const countLabel=`${entries.length} ${entries.length===1?'ranked assessment':'ranked assessments'}${unscored.length?` · ${unscored.length} unscored ${unscored.length===1?'note':'notes'}`:''}`;
 const notes=unscored.length?`<details class="ranking-unscored"${entries.length?'':' open'}><summary>${unscored.length} unscored ${unscored.length===1?'note':'notes'}</summary><p>These entries do not yet specify a distinct proposal for this ranking. Unscored does not mean zero.</p><ul>${unscored.map(row=>`<li><a href="${esc(ideaHref(row.id,null,view,baseURL))}" data-idea="${esc(row.id)}"><span class="idea-id">${esc(row.id)}</span> ${esc(row.title)}</a></li>`).join('')}</ul></details>`:'';
 const html=`<div class="ranking-intro"><p><strong>AI assessments</strong> · ${title}<span class="ranking-updated">Updated ${esc(dateLabel(data.updated))}</span></p><details class="ranking-method"><summary>How this ranking works</summary>${rankingMethodHTML(view,data)}</details></div><p class="ranking-count">${countLabel} · global ranks</p><div class="ranking-columns" aria-hidden="true"><span>RANK</span><span>IDEA</span><span>SCORE</span></div><div class="ranking-list">${entries.map(row=>rowHTML(row,view,rankCounts,data,baseURL)).join('')}</div>${notes}`;
 return {html,count:entries.length+unscored.length,countLabel,loaded:true};
}

export function rankingDialogScore(view,data,ideaId,assessmentId=null){
 const row=findRanking(view,data,ideaId,assessmentId);
 const label=view==='startup'?'Startup potential':'Originality · conceptual surprise';
 if(!row)return `<span class="score na">Unscored</span><span>${label} · AI assessment</span>`;
 const tied=pool(view,data).filter(other=>other.rank===row.rank).length>1;
 const maximum=view==='startup'?100:10,value=view==='startup'?row.total:row.score;
 return `<span class="score ranking-score">${displayNumber(value)}<small>/${maximum}</small></span><span>${label} · Rank ${tied?'=':''}${row.rank}<br>AI assessment${row.id!==ideaId?` · Exposition claim from ${esc(ideaId)}`:''}</span>`;
}

export function rankingDialogDetail(view,data,ideaId,assessmentId=null){
 const row=findRanking(view,data,ideaId,assessmentId);if(!row)return '';
 const supplemental=row.id!==ideaId?data?.supplemental?.[row.id]:null;
 return `<details class="ranking-dialog-detail"><summary>${view==='startup'?'Startup':'Originality'} assessment${supplemental?' · Exposition claim from '+esc(ideaId):''}</summary>${supplemental?`<p>${esc(supplemental.description)}</p>`:''}<p>${esc(row.why)}</p>${view==='startup'?breakdownHTML(row):'<p>Conceptual surprise /10; this score does not establish novelty in the literature.</p>'}${sourcesHTML(row.sources)}</details>`;
}
