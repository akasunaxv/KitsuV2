// Local conversational retrieval: no generative model, no network and no invented strategy.
const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const modeNames={arena:'Arène',campaign:'Campagne',tower:'Tour',raid:'Raids'};
const statuses={missing:'aucun rapport',legacy:'ancien rapport isolé',stale:'rapport à actualiser',mismatch:'périmètre incompatible',unverified:'simulation non validée'};
const result=(answer,links=[],kind='information')=>({answer,links:links.slice(0,8),kind,learningReady:false,source:'local-brain-retrieval'});
export function answerBrain(question,{graph,motors,mechanics,patchChange,knowledge}={}){
 const q=norm(question).slice(0,300);
 if(!q)return result('Pose-moi une question sur une carte, un passif, un module, un collectif, un patch ou l’état des moteurs.');
 if(!graph||!motors)return result('Le catalogue natif est indisponible.');
 // Spending and best-team decisions remain explicitly gated, even if a named card is present.
 if(/\b(meilleur|meilleure|meilleurs|meilleures|invoquer|invocation|gemmes|banniere|pack|investir|counter|contre pick|composition optimale|winrate|win rate)\b/.test(q))
  return result('Je ne peux pas certifier un meilleur trio ou une dépense sur ce patch. Les moteurs actuels produisent des simulations, mais leur fiabilité indépendante reste à établir. Je conserve les résultats en dehors de mon apprentissage. '+motors.motors.map(m=>modeNames[m.mode]+' : '+(statuses[m.state]||m.state)).join(' ; ')+'.',[],'blocked');
 if(/\b(patch|mise a jour|changement|nouveautes)\b/.test(q)){
  if(!patchChange||patchChange.patch!==graph.version)return result('Patch actif : '+graph.version+'. Aucun comparatif du catalogue global n’est encore disponible.');
  if(patchChange.state==='first')return result('Patch actif : '+graph.version+'. Première référence native enregistrée ; aucune comparaison historique disponible.');
  return result('Patch '+patchChange.previous+' → '+patchChange.patch+' : '+patchChange.added+' entrées ajoutées, '+patchChange.removed+' retirées, '+patchChange.changed+' modifiées. '+(patchChange.invalidates?'Les analyses précédentes doivent être revérifiées.':'Aucun changement déclaré détecté.'));
 }
 if(/\b(etat|statut|fiabilite|moteurs?|apprentissage|memoire|erreurs?|pv pvp|multiplicateur)\b/.test(q))
  return result('Patch '+graph.version+'. '+motors.motors.map(m=>modeNames[m.mode]+' : '+(statuses[m.state]||m.state)).join(' ; ')+'. '+(knowledge?.contradictions?.length||0)+' contradictions natives, '+(knowledge?.quarantinedObservations||0)+' observations contradictoires isolées. Apprentissage autonome désactivé : validation indépendante nécessaire.');
 const nodes=graph.nodes||[];
 const terms=q.replace(/[?!.,;:]/g,' ').split(/\s+/).filter(t=>t.length>=2);
 const ranked=nodes.map(n=>{const name=norm(n.name),key=norm(n.key);if(!name)return null;
  const exact=q===name||q===key,contains=name.length>=3&&(' '+q+' ').includes(' '+name+' ');
  const all=terms.length>0&&terms.every(t=>name.includes(t));
  return exact||contains||all?{n,score:exact?10000:contains?100+name.length:10}:null;
 }).filter(Boolean).sort((a,b)=>b.score-a.score||a.n.key.localeCompare(b.n.key));
 if(!ranked.length)return result('Je ne trouve pas cette connaissance dans le catalogue '+(graph.rosterMode==='owned'?'personnel':'global')+'. Essaie le nom exact de la carte, du module ou du collectif.');
 const first=ranked[0];
 const tied=ranked.filter(x=>x.score===first.score);
 if(tied.length>1)return result('Plusieurs entrées correspondent. Sélectionne la bonne variante dans le graphe.',tied.map(x=>({key:x.n.key,name:x.n.name})));
 const n=first.n;
 if(knowledge?.contradictions?.some(x=>x.subject===n.key))return result('Des définitions contradictoires ont été détectées pour '+n.name+'. Elles sont isolées ; je ne peux pas confirmer ces données.',[{key:n.key,name:n.name}],'blocked');
 const parts=[n.name+(n.rarity?' · '+n.rarity:'')];
 if(n.kind==='card'){
  if(n.abilities?.length)parts.push('Capacités déclarées : '+n.abilities.slice(0,6).map(a=>a.name+(a.description?' — '+a.description:' (description absente)')).join(' ; '));
  if(n.collectives?.length)parts.push('Collectifs déclarés : '+n.collectives.slice(0,8).map(l=>l.name).join(', ')+'.');
  if(n.modules?.length)parts.push('Modules équipés : '+n.modules.map(m=>m.name).join(', ')+'.');
 }else if(n.kind==='module'){
  const grades=mechanics?.modules?.filter(m=>m.id===n.id)||[];
  for(const m of grades)parts.push('Grade '+m.grade+' : '+(m.passive||m.description||'description absente')+'.');
 }else if(n.kind==='collective')parts.push('Bonus déclaré : '+(n.stat||'statistique inconnue')+' '+(n.pct??'?')+' %.');
 else if(n.description)parts.push(n.description);
 parts.push('Déclaration du catalogue natif ; efficacité en combat non certifiée.');
 return result(parts.join('\n'),[{key:n.key,name:n.name}]);
}
