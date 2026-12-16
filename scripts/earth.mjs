// Build from the repository root with esbuild scripts/earth.mjs --bundle --minify --outfile=site/assets/earth.js
// Dependencies: d3-geo@3.1.2 topojson-client@3.1.0 world-atlas@2.0.2 esbuild@0.28.2. See site/assets/earth.txt.
import {geoOrthographic,geoPath,geoGraticule10,geoDistance,geoInterpolate} from 'd3-geo'
import {feature} from 'topojson-client'
import world from 'world-atlas/land-110m.json'
window.RaceGeo={geoOrthographic,geoPath,geoGraticule10,geoDistance,geoInterpolate,land:feature(world,world.objects.land)}
