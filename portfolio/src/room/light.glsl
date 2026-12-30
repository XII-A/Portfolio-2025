// Camera-space light shared by the wall, curtain and floating dust.
precision highp float;
uniform sampler2D morning;
uniform sampler2D reveal;
uniform sampler2D sunprint;
uniform float time;
uniform float breeze;
uniform float pixels;
uniform vec2 frame;
uniform float lens;
uniform float spill;
uniform vec2 apertures[3];

// Distance from the window magnifies the movement projected onto the wall.
const float shadowTravel = 1.45;

vec4 project(vec3 p) {
    return vec4(p.xy * vec2(2.,-2.) / frame, 0., 1.-p.z/lens);
}

// Project back into the original photograph, keeping perspective correct
// even where two vertices on a fold have different camera depths.
vec3 reference(vec3 rest){
    vec4 p=project(rest);
    return vec3(p.xy*vec2(.5,-.5)+.5*p.w,p.w);
}

vec4 layerAt(vec2 uv){
    vec2 coords=frame.x<frame.y ? (uv-vec2(.15,0.))/vec2(.85,.75) : (uv-vec2(.4,0.))/vec2(.6,1.);
    return texture(reveal,coords);
}

vec3 behind(vec4 layer,vec3 still){
    return mix(still,layer.rgb,smoothstep(.13,.26,layer.a));
}

// Irradiance in the air at rest, with the fold turned toward the sun, and
// with it turned away. These small maps contain no wall or window texture.
vec3 scatter(vec2 p){
    bool tall=frame.x<frame.y;
    vec2 uv=clamp(p/(tall ? vec2(420.,960.) : vec2(900.)),0.,1.);
    vec2 tile=tall ? (vec2(354.5,650.5)+uv*vec2(199.,399.))/vec2(765.,1080.)
                   : (vec2(452.5,275.5)+uv*vec2(255.))/vec2(1200.,1125.);
    return textureLod(reveal,tile,0.).rgb;
}

// Follow the perspective of each shaft across the plaster or down to the floor.
// The sun stays still. The near fold casts a moving penumbra across the air.
vec2 beams(vec2 p) {
    bool tall=frame.x<frame.y;
    if (tall ? (p.y<215. || p.x>410.) : p.x>770.) return vec2(0.);
    vec3 center=tall ? vec3(300.,381.,474.)-p.y*vec3(.36,.38,.39)
                     : vec3(548.,803.,1186.)-p.x*vec3(.615,.765,.958);
    float transverse=tall ? p.x : p.y;
    vec2 fold=mix(apertures[0],apertures[1],smoothstep(center.x,center.y,transverse));
    fold=mix(fold,apertures[2],smoothstep(center.y,center.z,transverse));
    float distanceFromGlass=tall ? smoothstep(235.,780.,p.y) : 1.-smoothstep(80.,740.,p.x);
    float edge=tall ? smoothstep(215.,450.,p.y)*(1.-smoothstep(730.,890.,p.y))
                    : 1.-smoothstep(672.,762.,p.x);
    float shift=fold.x*mix(.76,1.42,distanceFromGlass)*shadowTravel;
    vec2 local=p-(tall ? vec2(shift,0.) : vec2(0.,shift));
    vec3 field=scatter(local);
    float incident=mix(field.r,fold.y>0. ? field.g : field.b,abs(fold.y));
    // The nearer pleat cuts into just one shaft. Project its edge outward
    // from the glass, broadening the penumbra as it crosses the room.
    float reach=tall ? clamp((p.y-330.)/480.,0.,1.) : clamp((730.-p.x)/660.,0.,1.);
    float seam=tall ? center.y+14. : center.x+16.+24.*reach;
    float blur=tall ? 8.+13.*reach : 13.+36.*reach;
    float hem=tall ? apertures[1].x : apertures[0].x;
    float travel=hem*(.8+reach*(tall ? 3.5 : 6.))*shadowTravel;
    float opening=transverse-seam;
    float cut=smoothstep(-blur,blur,opening-travel)-smoothstep(-blur,blur,opening);
    float rim=1.-smoothstep(.0,1.5*blur,abs(opening-travel+blur));
    float falloff=smoothstep(0.,.34,reach);
    incident*=1.+falloff*(.27*rim-.56*cut);
    return edge*vec2(scatter(p).r,incident);
}

// Direct light on the reading surface. Keep the sill and sash fixed while
// the linen and ivy interrupt the light through individual panes.
vec3 onSurface(vec2 uv) {
    bool tall=frame.x<frame.y;
    if(tall ? uv.y<.52 : uv.x>.47) return vec3(0.);
    vec3 rest=textureLod(sunprint,uv,0.).rgb;
    vec2 offset=tall ? vec2(0.,-.5) : vec2(.5,0.);
    vec3 change=textureLod(sunprint,uv+offset,0.).rgb-128./255.;
    float leaf=.13+.79*breeze+.075*sin(time*2.7+2.8);
    float cloth=clamp(-apertures[1].x/(tall?8.:12.),0.,1.);
    float fabric=tall ? 1.-smoothstep(.08,.42,uv.x) : 1.-smoothstep(.14,.25,uv.x);
    float pose=smoothstep(0.,.84,time)*clamp(mix(leaf,cloth,fabric),0.,1.);
    // The last Blender pose is twice the nominal deflection.
    float delta=.5*dot(change,clamp(1.5*pose*shadowTravel-vec3(0.,1.,2.),0.,1.));
    return max(vec3(0.),rest+vec3(1.,.747,.482)*delta);
}

vec3 daylight(vec2 p,vec3 base,float coverage) {
    vec2 sun=beams(p);
    float light=(sun.y-sun.x)*(frame.x<frame.y?.56:.47)+.026*sun.x;
    base+=vec3(1.,.824,.56)*light*coverage;
    vec2 uv=p/frame;
    float nearWindow=frame.x<frame.y ? 1.-smoothstep(.28,.78,uv.y) : smoothstep(.42,.56,uv.x);
    return base*(1.+nearWindow*spill)+onSurface(uv)*coverage;
}
