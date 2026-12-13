/* Editorial-only team identifiers.
 * Actual wordmarks are linked from individually reviewed Wikimedia Commons
 * file pages marked PD-textlogo. Trademark rights remain separate.
 * Where modern logos are not independently cleared, use project monograms.
 * No marks are copied into the repository or used for site branding.
 */
(function(root,factory){
 const api=factory();
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 if(root)root.F1TeamLogos=api;
})(typeof window!=="undefined"?window:null,function(){
 "use strict";
 function logo(from,to,label,file){
  return {from,to,label,file,
   source:"https://commons.wikimedia.org/wiki/File:"+file,
   copyright:"PD-textlogo",trademark:true};
 }
 const entries=Object.freeze({
   mercedes:[
     logo(2026,2026,"Mercedes", "Mercedes-AMG_Petronas_F1_Team_logo_(2026).svg"),
     logo(2016,2025,"Mercedes", "Mercedes_AMG_Petronas_F1_Logo.svg")
   ],
   mclaren:[
     logo(2026,2026,"McLaren", "McLaren_logo_(2026).svg"),
     logo(2021,2025,"McLaren", "McLaren_Racing_logo.png"),
     logo(2018,2020,"McLaren", "McLaren_2018_logo.svg")
   ],
   ferrari:[
     logo(2016,2026,"Ferrari", "Ferrari_wordmark.svg")
   ],
   alpine:[
     logo(2021,2026,"Alpine", "Alpine_F1_Team_Logo.svg")
   ],
   "aston-martin":[
     logo(2021,2026,"Aston Martin", "Aston_Martin_wordmark.svg")
   ],
   haas:[
     logo(2026,2026,"Haas", "TGR_Haas_F1_Team_Logo_(2026).svg"),
     logo(2022,2025,"Haas", "Haas_F1_Team_Logo.svg")
   ],
   williams:[
     logo(2026,2026,"Williams", "Atlassian_Williams_F1_Team_horizontal_logo.svg"),
     logo(2025,2025,"Williams", "Williams_racing2025logo.jpg")
   ],
   "kick-sauber":[
     logo(2024,2025,"Kick Sauber", "Stake_F1_Team_logo.png")
   ],
   audi:[
     logo(2026,2026,"Audi", "Audif1.com_logo17_(cropped).svg")
   ],
   cadillac:[
     logo(2026,2026,"Cadillac", "Cadillac_Wordmark_2021.svg")
   ],
   "racing-point":[
     logo(2019,2020,"Racing Point", "BWT_Racing_Point_Logo.svg")
   ],
   "alfa-romeo":[
     logo(2023,2023,"Alfa Romeo", "Alfa_Romeo_F1_Team_Stake_Logo.svg")
   ]
 });
 function get(id,year){
  if(!Object.prototype.hasOwnProperty.call(entries,id))return null;
  return entries[id].find(x=>year>=x.from&&year<=x.to)||null;
 }
 function url(record){
  return record?"https://commons.wikimedia.org/wiki/Special:FilePath/"+
   encodeURIComponent(record.file):null;
 }
 function sources(){
  return Object.values(entries).flatMap(rows=>rows.map(x=>({
   team:x.label,source:x.source,license:x.copyright,
   years:x.from===x.to?String(x.from):x.from+"–"+x.to,
   trademark:x.trademark
  })));
 }
 return {get,url,sources};
});
