// Signed longitudinal acceleration from recorded ground speed only.
// No lateral load, pedal force, crash force or accelerometer reading.
(function (root) {
  "use strict";
  const G=3.6*9.80665; // Change in km/h per second for one standard gravity
  const horizon=.5;
  function build(trace,timingOnly=false) {
    const none={series:[],drive:null,brake:null,at:()=>null};
    if(timingOnly || !Array.isArray(trace) || trace.length<3)return none;
    const series=[],v=[],bad=[];
    for(const row of trace) {
      const t=row?.[0]/1000, speed=row?.[1];
      if(!Number.isFinite(row?.[0]) || (series.length && t<=series.at(-1).t))return none;
      series.push({t,g:null});
      v.push(speed);
      bad.push(!Number.isFinite(speed) || speed<0 || speed>450);
    }
    // A frozen channel often resumes with one physically implausible jump.
    // Discard that transition and its preceding plateau before smoothing.
    // The 2 km/h allowance covers integer rounding in very short intervals.
    for(let i=1,held=0;i<v.length;i++){
      const dt=series[i].t-series[i-1].t;
      if(dt>horizon || bad[i] || !Number.isFinite(v[i-1])){held=i;continue;}
      const dv=v[i]-v[i-1];
      if(!dv)continue;
      if(dv<-(6.5*G*dt+2) || dv>2.3*G*dt+2){
        for(let j=held;j<=i;j++)bad[j]=true;
      }
      held=i;
    }

    // Local linear fit over up to half a second on each side of the sample.
    // Weight each point by its time support, avoiding bias from bursts of
    // closely spaced rows. Require evidence on both sides, never extrapolate.
    let drive=null,brake=null;
    for(let i=1;i<v.length-1;i++){
      if(bad[i])continue;
      const {t}=series[i];
      let lo=i,hi=i;
      while(lo>0 && !bad[lo-1] && t-series[lo-1].t<=horizon+1e-9)lo--;
      while(hi+1<v.length && !bad[hi+1] && series[hi+1].t-t<=horizon+1e-9)hi++;
      if(t-series[lo].t<.2-1e-9 || series[hi].t-t<.2-1e-9)continue;
      let w=0,x=0,y=0,xx=0,xy=0;
      for(let j=lo;j<=hi;j++){
        const span=series[Math.min(j+1,hi)].t-series[Math.max(j-1,lo)].t;
        const dt=series[j].t-t, dv=v[j]-v[i];
        w+=span;x+=span*dt;y+=span*dv;
        xx+=span*dt*dt;xy+=span*dt*dv;
      }
      const g=(w*xy-x*y)/((w*xx-x*x)*G);
      // These are screening thresholds for this lap viewer. Reject an
      // outlier instead of clipping it and showing the cutoff as a peak.
      if(!Number.isFinite(g) || g< -6.5 || g>2.3)continue;
      series[i].g=g;
      if(g<(brake?.g??0))brake=series[i];
      if(g>(drive?.g??0))drive=series[i];
    }
    function at(t){
      if(!Number.isFinite(t)||t<series[0].t||t>series.at(-1).t)return null;
      let lo=0,hi=series.length-1;
      while(hi-lo>1){
        const mid=(lo+hi)>>>1;
        if(series[mid].t>t)hi=mid;else lo=mid;
      }
      const a=series[lo],b=series[hi];
      if(t===a.t)return a.g;
      if(t===b.t)return b.g;
      if(a.g===null||b.g===null||b.t-a.t>horizon)return null;
      return a.g+(b.g-a.g)*(t-a.t)/(b.t-a.t);
    }
    return {at,series,brake,drive};
  }
  root.LapLoads={build};
})(globalThis);

// Separate, published braking examples. These are never used in the replay calculation.
if(typeof window!=="undefined")window.BrakingGuide={
 "0": [
  2025,
  "Turn 1",
  4.2,
  "https://www.brembo.com/en/motorsport/formula1/2025/facts-formula1-gp-bahrein",
  false
 ],
 "1": [
  2025,
  "Turn 1",
  4.4,
  "https://www.brembo.com/en/motorsport/formula1/2025/facts-formula1-gp-saudi-arabia",
  false
 ],
 "2": [
  2025,
  "Turn 11",
  4.8,
  "https://www.brembo.com/en/motorsport/formula1/2025/facts-formula1-gp-australia",
  false
 ],
 "4": [
  2025,
  "Turn 14",
  4.7,
  "https://www.brembo.com/en/motorsport/formula1/2025/facts-formula1-gp-cina",
  false
 ],
 "6": [
  2025,
  "Turn 10",
  5,
  "https://www.brembo.com/en/motorsport/formula1/2025/facts-formula1-gp-canada",
  false
 ],
 "7": [
  2025,
  "Turn 10",
  4.5,
  "https://www.brembo.com/en/motorsport/formula1/2025/facts-formula1-gp-monaco",
  false
 ],
 "9": [
  2025,
  "Turn 3",
  4.5,
  "https://www.brembo.com/en/motorsport/formula1/2025/facts-formula1-gp-uk",
  false
 ],
 "10": [
  2025,
  "Turn 3",
  4.6,
  "https://www.brembo.com/en/motorsport/formula1/2025/facts-formula1-gp-austria",
  false
 ],
 "11": [
  2025,
  "Turn 5",
  4.7,
  "https://www.brembo.com/en/motorsport/formula1/2025/facts-formula1-gp-belgium",
  false
 ],
 "12": [
  2025,
  "Turn 1",
  4.4,
  "https://www.brembo.com/en/motorsport/formula1/2025/facts-formula1-gp-hungary",
  false
 ],
 "13": [
  2025,
  "Turn 1",
  4.7,
  "https://www.brembo.com/en/motorsport/formula1/2025/facts-formula1-gp-monza",
  false
 ],
 "15": [
  2025,
  "Turn 1",
  5,
  "https://www.brembo.com/en/motorsport/formula1/2025/facts-formula1-gp-baku",
  false
 ],
 "17": [
  2025,
  "Turn 7",
  4.9,
  "https://www.brembo.com/en/motorsport/formula1/2025/facts-formula1-gp-singapore",
  false
 ],
 "18": [
  2025,
  "Turn 12",
  4.2,
  "https://www.brembo.com/en/motorsport/formula1/2026/facts-austin-2026",
  false
 ],
 "19": [
  2025,
  "Turn 4",
  4.1,
  "https://www.brembo.com/en/motorsport/formula1/2026/facts-messico-2026",
  false
 ],
 "20": [
  2025,
  "Turn 12",
  4.7,
  "https://www.brembo.com/en/motorsport/formula1/2026/facts-brazil-2026",
  false
 ],
 "21": [
  2025,
  "Turn 1",
  4.3,
  "https://www.brembo.com/en/motorsport/formula1/2026/facts-las-vegas-2026",
  false
 ],
 "22": [
  2025,
  "Turn 16",
  4.1,
  "https://www.brembo.com/en/motorsport/formula1/2026/facts-qatar-2026",
  false
 ],
 "23": [
  2025,
  "Turn 16",
  4.6,
  "https://www.brembo.com/en/motorsport/formula1/2026/facts-abu-dhabi-2026",
  false
 ],
 "24": [
  2025,
  "Turn 17",
  4.1,
  "https://www.brembo.com/en/motorsport/formula1/2025/facts-formula1-gp-imola",
  false
 ],
 "25": [
  2025,
  "Turn 10",
  4,
  "https://www.brembo.com/en/motorsport/formula1/2026/facts-spain-2026",
  false
 ],
 "26": [
  2025,
  "Turn 1",
  4.7,
  "https://www.brembo.com/en/motorsport/formula1/2025/facts-formula1-gp-dutch",
  false
 ],
 "3": [
  2025,
  "Turn 16",
  4.5,
  "https://www.brembo.com/en/motorsport/formula1/2025/facts-formula1-gp-japan",
  false
 ],
 "5": [
  2025,
  "Turn 17",
  4.6,
  "https://www.brembo.com/en/motorsport/formula1/2025/facts-formula1-gp-miami",
  false
 ],
 "14": [
  2026,
  "Turn 1",
  4.3,
  "https://www.brembo.com/en/motorsport/formula1/2026/facts-madrid-2026",
  true
 ],
 "27": [
  2026,
  "Turn 15",
  4.7,
  "https://www.brembo.com/en/motorsport/formula1/2026/facts-bahrein-2026",
  true
 ]
};
