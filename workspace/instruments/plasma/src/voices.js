// name, listening cue, color, body, movement, upper structure, space, recommended
const voices = [
 ['Plasma 25','The original 22 Hz field with its higher odd harmonics held at a quarter.','#e8bb78','Anchor','Orbit','Plasma','Direct'],
 ['Still Current','A dark, slow swell. Listen for the fine line of light above the bass.','#ffab83','Silt','Undertow','Silk','Inlet',1],
 ['Ice Halo','Two near-unison banks drift apart, leaving a thin ring of glass.','#95ddff','Hollow','Thaw','Frost','Vault',1],
 ['Amber Tide','A soft fifth rises under a warm, bowed surface and subsides.','#efbf71','Fifth','Tide','Rosin','Cove',1],
 ['Far Lanterns','Isolated points of sound leave long trails above a nearly motionless floor.','#c1adff','Peat','Beacon','Chimes','Afterglow',1],
 ['Night Bloom','A low chord opens gradually into a vowel and closes again.','#f39aba','Velvet','Petal','Vowels','Canopy',1],
 ['Iron Rain','Uneven metal strikes scatter over a low, stiff string.','#c8d3d9','Wire','Rain','Alloy','Tin roof'],
 ['Binary Stars','Two centers in a 7:5 ratio trade their weight across the stereo field.','#80d7ee','Pair','Eclipse','Satellites','Orbit'],
 ['Paper Ash','A nearly weightless bass under quick fragments that break into dust.','#e1bc9e','Paper','Gust','Dust','Draft'],
 ['Fault Line','A pressure wave bends downward, fractures and recovers.','#ff806d','Plate','Fault','Splinters','Rift'],
 ['Choir of Nine','A nine-step octave brings a cluster of voices slowly into focus.','#b7a0ef','Nine','Converge','Choir','Chapel'],
 ['Kelp Forest','Dragging pitch bends pull a web of soft strings out of alignment.','#77dbbf','Roots','Sway','Fibres','Lagoon'],
 ['Wire Garden','A plucked lattice repeats in groups of three against five.','#ffc985','Zither','Cross rhythm','Plucks','Slap'],
 ['Red Shift','Bass and treble slide past each other in opposite directions.','#f39481','Slide','Doppler','Comets','Transit'],
 ['Cold Circuit','A stepped, syncopated gate cuts a narrow band of electric harmonics.','#a2f3c8','Square','Switch','Arc','Relay'],
 ['Chalk Moon','Soft mallet attacks ring out at the stretched intervals of a drum skin.','#ffcfab','Skin','Mallet','Ceramic','Kiln'],
 ['Glass Elevator','Octaves roll upward in sequence while the floor remains in place.','#94cbff','Lift','Ascent','Prism','Shaft'],
 ['Salt Flats','Almost no motion. A single high interference pattern crosses a bare drone.','#f5e3af','Bare','Still','Mirage','Horizon'],
 ['Swarm','Irregular swells throw a dense cloud of tiny detuned pitches into orbit.','#ce9cdc','Cluster','Flock','Insects','Cyclone'],
 ['Underground','Submerged impacts travel through a low, resonant tunnel.','#74b7d6','Cavern','Knock','Pipes','Tunnel'],
 ['Dying Sun','The field gathers force then breaks into a long, thinning tail.','#fd995d','Ember','Collapse','Cinders','Remnant']
];
// Body ratios and amplitudes. Negative amplitudes identify the adjustable odd group.
const bodies=[
 [[1,2,3,4,5,6,8],[1,.68,-.22,.27,-.066,.102,.067]],
 [[1,2,3,4,5,6,8],[.94,.73,-.11,.21,-.04,.08,.022]],
 [[1,2,3,4,6,8,12],[.78,.58,-.14,.35,.15,.08,.04]],
 [[1,2,3,4,4.5,6,8],[.9,.65,-.3,.21,.115,.155,.06]],
 [[1,2,3,4,5,6,8],[.87,.8,-.1,.13,-.04,.04,.018]],
 [[1,2,3,4,5,6,7.5],[.84,.55,-.32,.32,-.45,.096,.083]],
 [[1,2.005,3.04,4.15,5.31,6.81,9.43],[.55,.5,-.45,.23,-.21,.105,.07]],
 [[1,2,2.8,4,5.6,8,11.2],[.61,.53,.41,.21,.165,.07,.04]],
 [[2,4,6,8,12,14,16],[.34,.26,.12,.075,.056,.02,.015]],
 [[1,1.5,2,3,4.1,6,9],[.72,.52,.47,-.6,.17,.15,.054]],
 [[1,2,2.93947,4,5.03968,6.85795,8],[.46,.42,.27,.2,.19,.13,.052]],
 [[1,2,3,4,5.333,6,8],[.81,.49,-.38,.29,.12,.09,.04]],
 [[1,2,3,4,5,6,9],[.47,.52,-.7,.22,-.46,.108,.06]],
 [[1,2,3,4,6,8,10],[.72,.64,-.2,.21,.13,.088,.035]],
 [[1,2,3,4,5,7,9],[.44,.34,-1.38,.12,-.7,-.44,-.29]],
 [[1,2,3.187,4.271,4.6,5.83,6.31],[.67,.68,.238,.16,.078,.09,.056]],
 [[1,2,4,8,12,16,24],[.61,.52,.24,.13,.074,.045,.02]],
 [[1,2,3,4,5,6,8],[.89,.76,-.06,.085,0,0,0]],
 [[1,2,2.061,3.965,4,4.1,6.12],[.39,.31,.19,.13,.18,.125,.074]],
 [[1,1.5,2,2.5,3,4,6],[.89,.54,.55,.12,-.55,.16,.04]],
 [[1,2,3,4,5,6,7],[.79,.65,-.48,.26,-.34,.16,-.2]]
];
// Harmonic ratios, relative level, drift depth, spread. Negative ratios follow Odd harmonics.
const skins=[
 [[8,-9,10,12,16,18,20,24,-27,30,32,36,40,48,54,60,64],1,1,1],
 [[8,10,12,14,16,18,20,24,28,32],.85,.44,1.1],
 [[8,8.008,12,12.012,16,16.016,24,24.024,32,32.031,48,48.02],.73,.32,1.42],
 [[6,8,10,12,14,16,18,20,22,24,26,28,30,32],1.05,.85,.7],
 [[12,18,24,30,36,42,48,54,60,72,84,96],1.36,.28,1.8],
 [[8,10,12,14,16,18,20,22,24,26,28,30,32,34,36,38,40,42,44,46,48,50,52,54],1.15,.41,1.3],
 [[8.05,12.71,18.43,24.09,32.2,45.44,54.17,66.78,82.29,105.72,130.51,162.52],1.38,.84,1.58],
 [[8,11.2,12,16.8,16,22.4,24,33.6,32,44.8],1.13,.53,1.5],
 [Array.from({length:24},(_,i)=>12+(i*17.2721)%118),.69,3.1,1.6],
 [[5.15,7.4,8.18,10.6,14.42,18.3,23.67,31.2,43.1,64.8],1.08,3.6,1],
 [Array.from({length:18},(_,i)=>8*2**(i/9)),.83,.62,1.24],
 [[6,8,10.66,12,16,18,21.33,24,28,32,42.66],.99,1.54,1.33],
 [[8,10,12,15,16,18,20,24,27,30,32,36,40,48,54,64],1.5,.36,1.3],
 [[6,8,10,12,16,24,32,48,64],1.16,1,1.08],
 [[7,11,13,17,19,23,29,31,37,41,43,47,53,59,61,67],.94,2.1,.94],
 [[7.18,11.44,15.34,16.51,20.95,22.1,25.4,29.9,33.1,38.6],1.48,.32,1.35],
 [[8,12,16,24,32,48,64,96,128],1.22,.44,1.18],
 [[12,12.024,24,24.002],.93,.06,.4],
 [Array.from({length:26},(_,i)=>[8,12,16,24,32,48][i%6]*(1+.01*Math.sin(i*13.41))),.71,2.6,1.78],
 [[4,6,8,10,12,14,16,20,24,32],1.3,1.06,.81],
 [[8,12,16,24,32,48,64,72,80,88,96,112],1.15,1.41,1.47]
];
// Stereo width, pan excursion, pan period, cross delay in seconds, return, feedback, damping
const rooms=[
 [1,0,1,0,0,0,1],[1.1,.08,24,.39,.15,.38,.06],[1.42,.14,19,.67,.24,.57,.24],
 [.95,.08,22,.32,.18,.34,.09],[1.32,.2,26,1.31,.38,.72,.2],[1.24,.15,14,.55,.28,.51,.14],
 [1.5,.17,4,.094,.29,.4,.65],[1.52,.65,8,.75,.23,.46,.19],[1.85,.56,3,.146,.33,.45,.41],
 [.75,.32,7,.293,.38,.59,.044],[1.26,.18,22,.84,.39,.66,.12],[1.25,.48,15,.47,.27,.5,.08],
 [1.16,.22,6,.375,.38,.35,.54],[1.13,.69,11,.58,.27,.56,.21],[1.22,.4,2,.1875,.34,.4,.64],
 [.68,.08,9,.23,.2,.37,.29],[1.34,.42,12,.92,.35,.64,.28],[1.65,.04,30,1.49,.13,.28,.08],
 [1.7,.69,1.8,.228,.31,.48,.2],[.93,.29,8,.88,.48,.71,.04],[1.36,.33,18,1.63,.46,.78,.11]
];
const patchFor=id=>({id,source:[id,id,id,id],amount:[0,0,0,0],depth:[100,100,100,100],odd:25,speed:6});
