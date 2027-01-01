// Race venues by calendar year. Multiple seasons point to one layout ID.
// The reference replay below a map can come from a different season.
window.CircuitList=(()=>{
  const names=["Sakhir · Bahrain", "Jeddah", "Melbourne", "Suzuka", "Shanghai", "Miami", "Montréal", "Monaco", "Portimão", "Silverstone", "Spielberg", "Spa", "Hungaroring", "Monza", "Madrid · Spain", "Baku", "Istanbul", "Singapore", "Austin", "Mexico City", "São Paulo", "Las Vegas", "Lusail", "Yas Marina", "Imola", "Barcelona-Catalunya", "Zandvoort", "Sepang · Malaysia"];
  const seasons={"2023": [0, 1, 2, 15, 5, 7, 25, 6, 10, 9, 12, 11, 26, 13, 17, 3, 22, 18, 19, 20, 21, 23], "2024": [0, 1, 2, 3, 4, 5, 24, 7, 6, 25, 10, 9, 12, 11, 26, 13, 15, 17, 18, 19, 20, 21, 22, 23], "2025": [2, 4, 3, 0, 1, 5, 24, 7, 25, 6, 10, 9, 11, 12, 26, 13, 15, 17, 18, 19, 20, 21, 22, 23], "2026": [2, 4, 3, 5, 6, 7, 25, 10, 9, 11, 12, 26, 13, 14, 15, 27, 17, 18, 19, 20, 21, 22, 23], "2027": [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]};
  const latest=names.map((_,id)=>Object.keys(seasons).filter(y=>seasons[y].includes(id)).pop());
  function fill(select,id,year){
    select.replaceChildren();
    function group(label,ids){
      const g=document.createElement("optgroup");
      g.label=label;
      for(const i of ids){
        const item=year ? names[i] : names[i]+" · "+latest[i];
        g.append(new Option(item,i));
      }
      select.append(g);
    }
    if(year && seasons[year])group(year+" season",seasons[year]);
    else{
      group("2027 calendar",seasons[2027]);
      group("Other venues since 2023",[25,24,27,26]);
    }
    if(!year || seasons[year]?.includes(id))select.value=id;
  }
  function filter(){
    const el=document.createElement("select");
    el.setAttribute("aria-label","Filter circuits by season");
    el.add(new Option("All 28",""));
    for(const year of Object.keys(seasons).reverse())el.add(new Option(year,year));
    return el;
  }
  return {fill,filter,names,seasons,latest};
})();
