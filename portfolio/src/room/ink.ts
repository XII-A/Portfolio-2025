// The GLB's vertex colors are the printed mid-tones. Keep the ink, the
// tungsten lamp and light from the window in distinct, flat color bands.
export const inkVertex = /* glsl */ `
    varying vec3 vNormal;
    varying vec3 vInk;
    varying vec3 vPosition;
    varying vec3 vLocal;
    void main(){
        vec4 p = modelViewMatrix * vec4(position,1.);
        vNormal = normalize(normalMatrix * normal);
        vInk = color.rgb;
        vPosition = p.xyz;
        vLocal = position;
        gl_Position = projectionMatrix * p;
    }
`

export const inkFragment = /* glsl */ `
    uniform float uLight;
    uniform float uScale;
    uniform float uKind;
    varying vec3 vNormal;
    varying vec3 vInk;
    varying vec3 vPosition;
    varying vec3 vLocal;

    void main(){
        vec3 n = normalize(vNormal);
        vec3 view = normalize(-vPosition);
        vec3 warm = normalize(vec3(.62,.82,.26));
        vec3 cold = normalize(vec3(.89,.32,-.08));
        float key = dot(n, warm);
        float edge = max(0., dot(view,n));
        float x = vPosition.x/uScale;
        float isLeft = 1.-smoothstep(-460.,-120.,x);
        float glow = isLeft*uLight;
        float band = smoothstep(-.15,-.11,key)*.27+
                     smoothstep(.54,.58,key)*.33+
                     smoothstep(.91,.94,key)*.24;
        float spec = dot(n, normalize(view+warm));
        vec3 under = vec3(.33,.24,.42);
        vec3 primary = mix(vec3(.73,.41,.53),vec3(1.25,.92,.64),glow);
        vec3 col = vInk*(under+primary*band);
        float rim = smoothstep(.53,.88,dot(n,cold));
        vec3 reflected = mix(vec3(.94,.16,.55),vec3(1.,.51,.11),glow);
        col += reflected*(.27*rim+.47*step(.92,dot(n,cold)));
        col += mix(vec3(.39,.19,.47),vec3(.97,.6,.24),glow)*(.46*step(.92,spec)+.58*step(.985,spec));
        col += vec3(.13,.19,.35)*step(.84,dot(n,normalize(vec3(-.72,.53,.35))))*(1.-glow*.62);
        // Warm light pouring onto the writing surface.
        if(uKind==1.){
            float d = length((vLocal.xz-vec2(-475.,-50.))*vec2(.84,1.29));
            float pool = uLight * (1.-smoothstep(5.,496.,d));
            col = vInk*vec3(.57,.4,.66) + vec3(.65,.29,.09)*pool;
            col += vec3(.25,.03,.13)*smoothstep(170.,850.,vLocal.x);
        }
        if(vInk.r>.97 && vInk.g>.85){
            float bulb = uKind==2. ? uLight : 1.;
            col=mix(vec3(.26,.14,.24),vec3(1.,.80,.38)+.33*step(.95,vInk.g),bulb);
        }
        if(uKind==3.){
            col=mix(vec3(.31,.02,.08),vec3(.92,.07,.1),smoothstep(-.05,.05,key));
            col+=vec3(.13,.22,.08)*step(.7,key)+vec3(.8,.82,.71)*step(.911,spec);
        }
        if(uKind==4.){
            col=mix(vec3(.35,.014,.047),vec3(.908,.114,.129),smoothstep(-.65,.25,n.y+n.z*.45));
            col+=vec3(.075,.19,.11)*step(.76,key);
        }
        if(uKind==5.){
            float pool=uLight*(1.-smoothstep(30.,361.,abs(vLocal.y-242.)));
            col=vInk*(vec3(.47,.33,.62)+.19*band+.11*max(n.z,0.));
            col+=vec3(.34,.08,.14)*rim;
            col+=vec3(.23,.087,.026)*pool;
            col*=.7+.24*smoothstep(-70.,-10.,vLocal.z);
        }
        if(uKind==6.){
            col=vInk*vec3(.51,.42,.75);
            col+=vec3(.11,.082,.22)*step(.41,n.y);
            col+=vec3(.175,.03,.075)*step(.4,-n.y);
            col*=.56+.46*smoothstep(.08,.89,edge);
        }
        // Cross hatching is restricted to the half-tones.
        vec2 pixel = gl_FragCoord.xy;
        float hatch = step(.72,fract((pixel.y-pixel.x*.83)*.25))*(1.-step(.08,key));
        float grain = fract(sin(dot(floor(pixel),vec2(41.31,23.53)))*4328.7);
        col *= 1.0 - hatch*.27;
        col += (grain-.5)*.049;
        if(uKind!=1. && uKind!=4.) col *= .48+.52*smoothstep(.03,.2,edge);
        gl_FragColor = vec4(max(col,vec3(.038,.022,.061)),1.);
    }
`

export const outlineVertex = /* glsl */ `
    uniform float uWeight;
    void main(){
        vec3 p = position + normal*uWeight;
        gl_Position=projectionMatrix * modelViewMatrix * vec4(p,1.);
    }
`

export const outlineFragment = /* glsl */ `
    void main(){ gl_FragColor=vec4(.038,.018,.057,1.); }
`
