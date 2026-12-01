import {productHundredths, sortIdeas} from './sorting.js?v=20261201frontier';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeURL=value=>{try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.href:null;}catch{return null;}};
const exactID=query=>String(query||'').trim().match(/^(?:idea[-\s]?)?([a-z]\d{2,3}(?:-[a-z0-9]+)?)$/i)?.[1]?.toUpperCase();
const rankingViews = {
 feasibility: {key: 'feasibility', label: 'Feasibility', maximum: 25},
 originality: {key: 'surprise', label: 'Conceptual surprise', maximum: 10},
 startup: {key: 'startup', label: 'Startup potential', maximum: 100},
};
const pool=(view,data)=>data?.[rankingViews[view].key]||[];
const canonicalID=row=>row.idea_id||row.id;
const isNumber=value=>value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value));
const displayNumber=value=>isNumber(value)?String(Number(value)):'Unscored';
const scoreValue=(view,row)=>view==='startup'?row.total:row.score;
const dateLabel=value=>{const d=new Date(`${value}T12:00:00Z`);return Number.isNaN(d.valueOf())?String(value||''):new Intl.DateTimeFormat('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'}).format(d);};

function ideaHref(ideaId,assessmentId,view,baseURL){
 const u=new URL(baseURL||'https://sunayjoshi.github.io/ideas/');
 u.searchParams.set('view',view);u.searchParams.delete('assessment');
 if(assessmentId&&assessmentId!==ideaId)u.searchParams.set('assessment',assessmentId);
 u.hash=ideaId;return u.pathname+u.search+u.hash;
}

export const isRankingView=view=>Object.hasOwn(rankingViews,view);

// Assign competition ranks once across all ideas. Filters retain these ranks.
export function buildFeasibilityRanking(ideas) {
 const ranked = [];
 let previousProduct = null, rank = 0;
 for (const idea of sortIdeas(ideas, 'product')) {
  const product = productHundredths(idea);
  if (product === null) break;
  if (product !== previousProduct) rank = ranked.length + 1;
  ranked.push({...idea, score: product / 100, rank, why: idea.rated_version || idea.scope});
  previousProduct = product;
 }
 return ranked;
}
export const supplementalID=(query,data)=>{const id=exactID(query);return data?.supplemental?.[id]?id:null;};
export const canonicalSearch=(query,data)=>data?.supplemental?.[supplementalID(query,data)]?.idea_id||query;
export const canonicalIdeaID=(id,data)=>data?.supplemental?.[id]?.idea_id||id;

export function selectRankings(view,data,selected,query=''){
 const visible=new Set(selected.map(row=>row.id));
 const all=pool(view,data).filter(row=>isNumber(scoreValue(view,row))),specific=view==='feasibility'?null:supplementalID(query,data);
 const entries=all.filter(row=>visible.has(canonicalID(row))&&(!specific||row.id===specific)).sort((a,b)=>a.rank-b.rank||(view==='feasibility'?a.order-b.order:a.id.localeCompare(b.id)));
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
 return refs.length?`<ul class="ranking-sources">${refs.map(source=>{
  const checked=[source.checked_level?String(source.checked_level).replace(/_/g,' '):'',source.checked_at?dateLabel(source.checked_at):''].filter(Boolean).join(' · ');
  return `<li><a href="${esc(safeURL(source.url))}" target="_blank" rel="noopener noreferrer">${esc(source.label||new URL(source.url).hostname)}</a>${checked?`<p>Evidence review: ${esc(checked)}.</p>`:''}${source.supports?`<p><strong>Supports:</strong> ${esc(source.supports)}</p>`:''}${source.does_not_establish?`<p><strong>Does not establish:</strong> ${esc(source.does_not_establish)}</p>`:''}</li>`;
 }).join('')}</ul>`:'';
}

function breakdownHTML(row,view){
 const startup=view==='startup';
 const components=startup?row:(row.components||{}),maximum=startup?10:4;
 const fields=startup?[['demand','Hypothesized buyer value','40%'],['product','Pilot readiness','35%'],['edge','Potential advantage','25%']]:[['departure','Departure from baseline','50%'],['consequence','Unexpected consequence','50%']];
 const cellStyle='text-align:left;vertical-align:top;padding:7px 6px;border-bottom:1px solid var(--line,#ddd)';
 const rows=fields.map(([key,label,weight])=>`<tr><th scope="row" style="${cellStyle}">${label}</th><td style="${cellStyle};white-space:nowrap">${displayNumber(components[key])}${isNumber(components[key])?` / ${maximum}`:''}</td><td style="${cellStyle}">${weight}</td><td style="${cellStyle}">${esc(row.component_reasons?.[key]||'No component rationale recorded.')}</td></tr>`).join('');
 const formula=startup?'T = 4 × buyer value + 3.5 × pilot readiness + 2.5 × potential advantage. Each input is an integer from 1 to 10.':'S = round(1 + 9 × (departure + consequence) / 8, 1). Each input is an integer from 0 to 4; the two components receive equal weight.';
 return `<div style="overflow-x:auto" role="region" aria-label="Score component inputs" tabindex="0"><table style="width:100%;border-collapse:collapse"><thead><tr>${['Component','Input','Weight','Reason'].map(label=>`<th scope="col" style="${cellStyle}">${label}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div><p class="ranking-formula">${formula}</p>`;
}

function evidenceHTML(row,view){
 if (view === 'feasibility') {
  return `<p><strong>Feasibility.</strong> ${esc(row.feasibility_reason)}</p><p><strong>Impact.</strong> ${esc(row.impact_reason)}</p><p><strong>First check.</strong> ${esc(row.gate)}</p><p><a href="./methodology.html">Research scoring method and component weights</a></p>`;
 }
 const sourceURL=safeURL(row.source_url),sourceLabel=row.source_location||'Source idea';
 const evidenceLabels={source_and_assessor_judgment:'Source text and assessor judgment',targeted_external_check:'Source text, assessor judgment, and a targeted external check'};
 const evidenceLabel=evidenceLabels[row.evidence_status]||'Evidence status not recorded';
 const missing=Array.isArray(row.missing_evidence)?row.missing_evidence:row.missing_evidence?[row.missing_evidence]:[];
 const assessed=row.assessment_date||row.date;
 const provenance=[row.evaluator?`Evaluator: ${row.evaluator}`:'',row.assessment_version?`Rubric: ${row.assessment_version}`:'',assessed?`Assessed: ${dateLabel(assessed)}`:''].filter(Boolean).join(' · ');
 const sensitivity=row.weight_sensitivity;
 const rankRange=sensitivity&&isNumber(sensitivity.min_rank)&&isNumber(sensitivity.max_rank)?`${displayNumber(sensitivity.min_rank)}${sensitivity.min_rank!==sensitivity.max_rank?'–'+displayNumber(sensitivity.max_rank):''}`:null;
 const scope=view==='startup'?row.evaluated_scope:row.baseline;
 return `${scope?`<p><strong>${view==='startup'?'Evaluated buyer and product':'Comparison baseline'}:</strong> ${esc(scope)}</p>`:''}${breakdownHTML(row,view)}<p><strong>Evidence basis:</strong> ${esc(evidenceLabel)}. Component values are subjective judgments; a checked reference does not establish customer validation or exhaustive novelty.</p>${row.source_excerpt?`<p><strong>Source excerpt</strong>${sourceURL?` · <a href="${esc(sourceURL)}" target="_blank" rel="noopener noreferrer">${esc(sourceLabel)}</a>`:` · ${esc(sourceLabel)}`}</p><blockquote style="margin:8px 0;padding-left:12px;border-left:2px solid var(--line,#ddd)">${esc(row.source_excerpt)}</blockquote>`:sourceURL?`<p><a href="${esc(sourceURL)}" target="_blank" rel="noopener noreferrer">${esc(sourceLabel)}</a></p>`:''}${sourcesHTML(row.sources)}${missing.length?`<p><strong>Missing evidence</strong></p><ul>${missing.map(item=>`<li>${esc(item)}</li>`).join('')}</ul>`:''}${rankRange?`<p><strong>Weight sensitivity:</strong> rank ${rankRange} under the documented weight variations. This is not an uncertainty interval.</p>`:''}${isNumber(row.prior_score)?`<p><strong>Previous score:</strong> ${displayNumber(row.prior_score)}${view==='startup'?' / 100':' / 10'}.</p>`:''}${row.change_reason?`<p><strong>Change record:</strong> ${esc(row.change_reason)}</p>`:''}${provenance?`<p class="source-note">${esc(provenance)}</p>`:''}<p><a href="./methodology.html">Full methodology, anchors, and reproducible calculations</a></p>`;
}

function rowHTML(row,view,rankCounts,data,baseURL){
 const canonical=canonicalID(row),supplemental=row.id!==canonical;
 const rank=(rankCounts.get(row.rank)>1?'=':'')+row.rank;
 const value=scoreValue(view,row);
 const {maximum,label}=rankingViews[view];
 const detail=`<details class="ranking-detail"><summary>Score inputs &amp; evidence</summary>${evidenceHTML(row,view)}</details>`;
 return `<article class="ranking-row" data-assessment-id="${esc(row.id)}"><span class="ranking-position" aria-label="Global rank ${esc(rank)}">${esc(rank)}</span><div class="ranking-content"><h3><a href="${esc(ideaHref(canonical,row.id,view,baseURL))}" data-idea="${esc(canonical)}" data-assessment="${esc(row.id)}"><span class="idea-id">${esc(canonical)}</span><span>${esc(row.title)}</span></a></h3>${supplemental?`<p class="ranking-variant">Exposition claim from ${esc(canonical)}</p>`:''}<p class="ranking-rationale">${esc(row.why)}</p>${detail}</div><span class="score ranking-score" aria-label="${label}: ${displayNumber(value)} out of ${maximum}">${displayNumber(value)}<small>/${maximum}</small></span></article>`;
}

export function rankingMethodHTML(view,data){
 const common='<p>Components follow a fixed rubric and retain their recorded reasons and evidence. They are subjective judgments, not measured probabilities or customer validation. Global competition rank is 1 + the number of higher scores; ties share a rank, and filters preserve it. Missing inputs are not zero.</p><p><a href="./methodology.html">Full methodology, scoring anchors, input data, and calculation code</a></p>';
 if(view==='feasibility')return `<p>The score is the product of the published feasibility and impact scores, each on a scale from 1 to 5. Feasibility asks whether the proposed paper can be completed in twelve weeks. Impact asks what that result would contribute. Products range from 1 to 25.</p>${common}`;
 if(view==='startup')return `<p><strong>T = 4 × buyer value + 3.5 × pilot readiness + 2.5 × potential advantage.</strong> Inputs are integers from 1 to 10; the score ranges from 10 to 100. Weights are 40%, 35%, and 25%.</p>${common}`;
 return `<p>Originality means <strong>conceptual surprise</strong>, scored as <strong>S = round(1 + 9 × (departure + consequence) / 8, 1)</strong>. Departure from a named baseline and unexpected consequence are integer judgments from 0 to 4. This is not exhaustive novelty clearance; small decimal differences are weak evidence.</p>${common}`;
}

export function renderRankings(view,data,selected,query='',baseURL=''){
 if(!data?.[rankingViews[view].key])return {html:'<p class="load-error">The rankings could not load. Please reload this page; the other views remain available.</p>',count:0,loaded:false};
 const {entries,unscored,rankCounts}=selectRankings(view,data,selected,query);
 const {label,maximum}=rankingViews[view];
 const title=`${label} /${maximum}`;
 const updated=view==='feasibility'?data.feasibilityUpdated:data.updated;
 const countLabel=`${entries.length} ${entries.length===1?'ranked assessment':'ranked assessments'}${unscored.length?` · ${unscored.length} unscored ${unscored.length===1?'note':'notes'}`:''}`;
 const notes=unscored.length?`<details class="ranking-unscored"${entries.length?'':' open'}><summary>${unscored.length} unscored ${unscored.length===1?'note':'notes'}</summary><p>These entries have no complete assessment under this rubric. Unscored does not mean zero.</p><ul>${unscored.map(row=>`<li><a href="${esc(ideaHref(row.id,null,view,baseURL))}" data-idea="${esc(row.id)}"><span class="idea-id">${esc(row.id)}</span> ${esc(row.title)}</a></li>`).join('')}</ul></details>`:'';
 const html=`<div class="ranking-intro"><p><strong>AI assessments</strong> · ${title}<span class="ranking-updated">Updated ${esc(dateLabel(updated))}</span></p><details class="ranking-method"><summary>How this ranking works</summary>${rankingMethodHTML(view,data)}</details></div><p class="ranking-count">${countLabel} · global ranks</p><div class="ranking-columns" aria-hidden="true"><span>RANK</span><span>IDEA</span><span>SCORE</span></div><div class="ranking-list">${entries.map(row=>rowHTML(row,view,rankCounts,data,baseURL)).join('')}</div>${notes}`;
 return {html,count:entries.length+unscored.length,countLabel,loaded:true};
}

export function rankingDialogScore(view,data,ideaId,assessmentId=null){
 const row=findRanking(view,data,ideaId,assessmentId);
 const label=view==='originality'?'Originality · conceptual surprise':rankingViews[view].label;
 if(!row||!isNumber(scoreValue(view,row)))return `<span class="score na">Unscored</span><span>${label} · AI assessment</span>`;
 const tied=pool(view,data).filter(other=>other.rank===row.rank).length>1;
 const {maximum}=rankingViews[view],value=scoreValue(view,row);
 return `<span class="score ranking-score">${displayNumber(value)}<small>/${maximum}</small></span><span>${label} · Rank ${tied?'=':''}${row.rank}<br>AI assessment${row.id!==ideaId?` · Exposition claim from ${esc(ideaId)}`:''}</span>`;
}

export function rankingDialogDetail(view,data,ideaId,assessmentId=null){
 const row=findRanking(view,data,ideaId,assessmentId);if(!row)return '';
 const supplemental=row.id!==ideaId?data?.supplemental?.[row.id]:null;
 return `<details class="ranking-dialog-detail"><summary>Score inputs &amp; evidence${supplemental?' · Exposition claim from '+esc(ideaId):''}</summary>${supplemental?`<p>${esc(supplemental.description)}</p>`:''}<p>${esc(row.why)}</p>${evidenceHTML(row,view)}</details>`;
}
