/* Limited, auditable Commons logos for editorial team identification only.
 * Each source file was checked for Commons PD-textlogo copyright status.
 * Trademark use is not licensed by that classification. Non-covered teams
 * intentionally use original first-letter badges rather than guessed assets.
 * Files are loaded from Commons, not copied into the MIT code repository.
 */
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined" && module.exports)module.exports=api;
  if(root)root.F1TeamLogos=api;
})(typeof window!=="undefined"?window:null,function(){
  "use strict";
  const entries=Object.freeze({
    mercedes:[
      {from:2026,to:2026,label:"Mercedes-AMG Petronas F1 Team 2026 wordmark",
       file:"Mercedes-AMG_Petronas_F1_Team_logo_(2026).svg",
       source:"https://commons.wikimedia.org/wiki/File:Mercedes-AMG_Petronas_F1_Team_logo_(2026).svg",
       copyright:"PD-textlogo",trademark:true},
      {from:2016,to:2025,label:"Mercedes AMG Petronas F1 wordmark",
       file:"Mercedes_AMG_Petronas_F1_Logo.svg",
       source:"https://commons.wikimedia.org/wiki/File:Mercedes_AMG_Petronas_F1_Logo.svg",
       copyright:"PD-textlogo",trademark:true},
    ],
    mclaren:[
      {from:2021,to:2025,label:"McLaren Racing wordmark",
       file:"McLaren_Racing_logo.png",
       source:"https://commons.wikimedia.org/wiki/File:McLaren_Racing_logo.png",
       copyright:"PD-textlogo",trademark:true},
    ],
    haas:[
      {from:2022,to:2025,label:"Haas F1 Team wordmark",
       file:"Haas_F1_Team_Logo.svg",
       source:"https://commons.wikimedia.org/wiki/File:Haas_F1_Team_Logo.svg",
       copyright:"PD-textlogo",trademark:true},
    ],
    williams:[
      {from:2025,to:2025,label:"Williams Racing 2025 wordmark",
       file:"Williams_racing2025logo.jpg",
       source:"https://commons.wikimedia.org/wiki/File:Williams_racing2025logo.jpg",
       copyright:"PD-textlogo",trademark:true},
    ],
  });
  function get(id,year){
    if(!Object.prototype.hasOwnProperty.call(entries,id))return null;
    return entries[id].find(record=>year>=record.from && year<=record.to)||null;
  }
  function url(record){
    if(!record)return null;
    // The URL is fixed per trusted manifest record: no API values can select
    // an arbitrary file path or remote host.
    return "https://commons.wikimedia.org/wiki/Special:FilePath/"+encodeURIComponent(record.file);
  }
  function sources(){
    return Object.entries(entries).flatMap(([team,records])=>records.map(x=>({
      team,source:x.source,license:x.copyright,years:x.from+"–"+x.to,trademark:x.trademark
    })));
  }
  return {get,url,sources};
});
