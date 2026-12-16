export function strategicRoadmap(inv,collectifs=[],resources={}) {
  const actions=[];
  const cat=inv?.catalogue?.cartes||[];
  const modes=['gainPve','gainPvp','gainTour','gainRaid'];
  const norm=(k,v)=>Number.isFinite(v)?(k==='gainTour'?v/4:v):0;
  const strength=x=>Math.max(0,...modes.map(k=>norm(k,x?.[k])));
  for(const c of cat){
    if(!c.possedee&&c.mesuree&&strength(c)>3)actions.push({type:'carte',id:c.id,label:'Obtenir '+c.carte,score:strength(c),cost:null,condition:'Vérifier sa disponibilité et son coût'});
    if(c.possedee&&c.duplicate&&strength(c)>3)actions.push({type:'doublon',id:c.id,label:'Améliorer '+c.carte,score:strength(c),cost:null,condition:'Vérifier les copies nécessaires'});
    if(c.projection&&strength(c.projection)>3)actions.push({type:'eveil',id:c.id,label:'Préparer '+c.carte,score:strength(c.projection),cost:null,condition:'Projection : vérifier les conditions et ressources d’éveil'});
  }
  for(const c of collectifs)if(strength(c)>3)actions.push({type:'collectif',id:c.ajouter,label:'Collectif '+c.nom,score:strength(c),cost:null,condition:c.manquantes?.length?'Carte manquante':'Cartes déjà possédées'});
  actions.sort((a,b)=>b.score-a.score||a.label.localeCompare(b.label));
  return {actions:actions.slice(0,20),resources:{gemmes:Number.isFinite(resources.ki)?resources.ki:null,tickets:Number.isFinite(resources.tickets)?resources.tickets:null,ticketsLR:Number.isFinite(resources.ticketsLR)?resources.ticketsLR:null},gemmes:'garder',raison:'Aucune dépense automatique : coûts, taux et conditions à confirmer.',partial:!inv?.catalogue||inv.coverage?.attempted!==inv.coverage?.total||inv.catalogue.cartes.some(c=>!c.mesuree&&!c.projectionMesuree)};
}
