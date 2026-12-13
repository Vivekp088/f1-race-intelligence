/* Season-aware editorial constructor marks.
   Display authentic source-listed marks, not synthetic team logos.
   Commons PD-textlogo/CC0 status covers copyright ONLY, not trademarks.
   Selected SVGs are unmodified remote files; exceptional PNGs are identified
   honestly when no verified, correctly dated team SVG is available.
   A manufacturer brand mark is identified separately from an F1 team lockup.
 */
(function(root,factory){
 const api=factory();
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 if(root)root.F1TeamLogos=api;
})(typeof window!=="undefined"?window:null,function(){
 "use strict";
 const root="https://commons.wikimedia.org/wiki/File:";
 function record(from,to,label,file,{license="PD-textlogo",shape="wide",scope="team"}={}){
  return Object.freeze({
   from,to,label,file,license,shape,scope,
   format:file.toLowerCase().endsWith(".svg")?"SVG":
    file.toLowerCase().endsWith(".png")?"PNG":"JPG",
   source:root+file,trademark:true
  });
 }
 const records=Object.freeze({
  mercedes:[
   record(2026,2026,"Mercedes-AMG Petronas F1 2026",
     "Mercedes-AMG_Petronas_F1_Team_logo_(2026).svg",{shape:"portrait"}),
   record(2020,2025,"Mercedes-AMG Petronas",
     "Mercedes_AMG_Petronas_F1_Logo.svg")
  ],
  mclaren:[
   record(2026,2026,"McLaren 2026",
     "McLaren_wordmark_(2026).svg"),
   record(2021,2025,"McLaren 2021–2025",
     "Mclaren_Logo_2021.svg"),
   record(2018,2020,"McLaren 2018–2020","McLaren_2018_logo.svg")
  ],
  ferrari:[
   record(2016,2026,"Ferrari",
     "Ferrari_wordmark.svg",{scope:"manufacturer brand"})
  ],
  "red-bull":[
   record(2016,2026,"Red Bull",
     "Logo_of_Red_bull.svg",{scope:"corporate brand, not Oracle Red Bull Racing team lockup"})
  ],
  haas:[
   record(2026,2026,"TGR Haas F1 Team 2026",
     "TGR_Haas_F1_Team_Logo_(2026).svg",{shape:"portrait"}),
   record(2023,2025,"MoneyGram Haas F1 Team",
     "MoneyGram_Haas_F1_Team_Logo.svg"),
   record(2022,2022,"Haas F1 Team",
     "Haas_F1_Team_Logo.svg"),
   record(2021,2021,"Uralkali Haas F1 Team",
     "Uralkali_Haas_F1_Team_Logo.svg"),
   // The late-2019 logo reverted after Rich Energy's mid-year departure.
   record(2019,2020,"Haas F1 Team — end-of-season identity",
     "Haas_F1_Team_Logo.svg"),
   record(2016,2018,"Haas F1 Team",
     "Haas_F1_Team_logo.png",{license:"PD-textlogo",shape:"wide"})
  ],
  williams:[
   record(2026,2026,"Atlassian Williams F1 Team 2026",
     "Atlassian_Williams_F1_Team_horizontal_logo.svg"),
   record(2025,2025,"Williams Racing 2025",
     "Williams_racing2025logo.jpg",{license:"PD-textlogo"}),
   record(2022,2024,"Williams Racing 2022–2024",
     "Williams_Racing_2022_logo.svg"),
   record(2020,2021,"Williams Racing 2020–2021",
     "Williams_Racing_2020_logo.png",{license:"PD-textlogo"})
  ],
  alpine:[
   record(2021,2026,"BWT Alpine F1 Team / Alpine emblem",
     "Alpine_F1_Team_Logo.svg",{shape:"portrait"})
  ],
  "aston-martin":[
   record(2021,2026,"Aston Martin",
     "Aston_Martin_wordmark.svg",{scope:"manufacturer brand, not F1 sponsor lockup"})
  ],
  "kick-sauber":[
   record(2024,2025,"Stake F1 Team Kick Sauber — final team identity",
     "Logo_of_Stake_F1_Team_Kick_Sauber.png",{license:"CC0",shape:"portrait"})
  ],
  sauber:[
   record(2016,2018,"Sauber F1 Team",
     "Sauber_F1_Team_logo.svg")
  ],
  "alfa-romeo":[
   record(2023,2023,"Alfa Romeo F1 Team Stake",
     "Alfa_Romeo_F1_Team_Stake_Logo.svg")
  ],
  audi:[
   record(2026,2026,"Audi Revolut F1 Team",
     "Audif1.com_logo17_(cropped).svg",{shape:"portrait"})
  ],
  cadillac:[
   record(2026,2026,"Cadillac Formula 1 Team",
     "Cadillac_Formula_1_Team_logo.png",{license:"PD-textlogo",shape:"portrait"})
  ],
  "racing-point":[
   record(2019,2020,"BWT Racing Point F1 Team",
     "BWT_Racing_Point_Logo.svg",{shape:"portrait"}),
   record(2018,2018,"Racing Point",
     "Racing_Point.svg")
  ],
  "force-india":[
   record(2016,2018,"Force India",
     "Force_India_F1_Team_logo.svg")
  ]
 });
 const aliases=Object.freeze({
  red_bull:"red-bull",redbull:"red-bull","red-bull-racing":"red-bull",
  aston_martin:"aston-martin",kick_sauber:"kick-sauber",
  alfa_romeo:"alfa-romeo",racing_point:"racing-point",
  force_india:"force-india",alphatauri:"alpha-tauri",
  "alpha-tauri":"alpha-tauri",toro_rosso:"toro-rosso",
  racing_bulls:"racing-bulls"
 });
 function normalize(id) {
  const key=String(id||"").trim().toLowerCase().replace(/\s+/g,"-");
  return aliases[key]||key;
 }
 function get(id,year){
  const key=normalize(id);
  const choices=Object.prototype.hasOwnProperty.call(records,key)?records[key]:null;
  return choices?.find(x=>Number.isInteger(Number(year))&&year>=x.from&&year<=x.to)||null;
 }
 function url(entry){
  return entry?"https://commons.wikimedia.org/wiki/Special:FilePath/"+
   encodeURIComponent(entry.file):null;
 }
 function sources(year){
  const selected=Number(year);
  return Object.entries(records).flatMap(([team,entries])=>entries
   .filter(x=>!Number.isInteger(selected)||selected<x.from||selected>x.to?false:true)
   .map(x=>({...x,team})))
   .sort((a,b)=>a.label.localeCompare(b.label));
 }
 return {get,url,sources,normalize};
});
