(() => {
  const filter=document.getElementById("eraFilter");
  if(!filter) return;
  const cards=[...document.querySelectorAll("[data-field]")];
  function update(){
    let count=0;
    for(const entry of cards){
      entry.hidden=!!filter.value && entry.dataset.field!==filter.value;
      if(!entry.hidden) count++;
    }
    document.getElementById("eraCount").textContent=count+" rule changes";
  }
  filter.addEventListener("change",update);
  function jump(){
    const target=cards.find(c=>"#"+c.id===location.hash);
    if(!target) return;
    if(target.hidden) {filter.value="";update()}
    target.scrollIntoView({block:"start"});
  }
  filter.parentElement.hidden=false;
  update();
  addEventListener("hashchange",jump);
  if(location.hash) requestAnimationFrame(jump);
})();
