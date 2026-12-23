#version 300 es
precision highp float;

uniform sampler2D source;
uniform int stock;
in vec2 uv;
out vec4 color;

// Printing and toning are done once, at print resolution. The shader in the
// live room deals with changing light, view angles and specular highlights.
float value(vec3 c) {return dot(c, vec3(.249,.642,.109));}
float noise(vec2 p) {
    vec3 n = fract(p.xyx*vec3(.1031,.1030,.0973));
    n += dot(n,n.yzx+33.33);
    return fract((n.x+n.y)*n.z);
}
float sampleAt(vec2 shift) {
    return value(texture(source,uv+shift/vec2(textureSize(source,0))).rgb);
}

vec3 printPhoto(vec3 base, float y) {
    vec2 u=vec2(1.18,0.);
    vec2 v=u.yx;
    vec2 gradient=vec2(
        sampleAt(u)-sampleAt(-u),
        sampleAt(v)-sampleAt(-v));
    float edge=smoothstep(.09,.38,length(gradient));
    float dots=step(.56, .5+.25*sin(gl_FragCoord.x*.99+gl_FragCoord.y*.58)+.25*sin(gl_FragCoord.y*.99-gl_FragCoord.x*.58));
    float halftone=dots*smoothstep(.03,.45,y)*(1.-smoothstep(.49,.84,y));
    float t=clamp((y-.055)*1.16,0.,1.);
    float levels=stock==0?10.:7.;
    float tone=mix(t,floor(t*levels+.5)/levels,.56);
    vec3 shadow=vec3(.055,.038,.103);
    vec3 lower=vec3(.186,.183,.275);
    vec3 upper=vec3(.797,.381,.302);
    vec3 highlight=vec3(1.,.881,.61);
    vec3 ink;
    if(stock==0) {
        // Warm the portrait only in the midtones. Keep the original light
        // from the window in the hair and the skin texture around the eyes.
        lower=vec3(.256,.152,.207);
        upper=vec3(.872,.506,.329);
        highlight=vec3(1.,.919,.723);
    } else if (stock==1) {
        lower=vec3(.081,.244,.316);
        upper=vec3(.38,.782,.76);
        highlight=vec3(.98,.913,.682);
    } else if (stock==2) {
        lower=vec3(.17,.183,.389);
        upper=vec3(.831,.165,.474);
        highlight=vec3(1.,.731,.531);
    } else if(stock==3) {
        shadow=vec3(.082,.059,.098);
        lower=vec3(.25,.183,.17);
        upper=vec3(.65,.51,.355);
        highlight=vec3(.955,.858,.66);
    }
    ink=mix(shadow,lower,clamp(tone/.32,0.,1.));
    ink=mix(ink,upper,clamp((tone-.32)/.33,0.,1.));
    ink=mix(ink,highlight,clamp((tone-.65)/.35,0.,1.));
    vec3 rgb=mix(ink,base,stock==0?.52:stock==3?.11:.3);
    if(stock==0) {
        // Cool the room behind the subject without retouching the portrait.
        float wall=smoothstep(.57,.79,y)*(1.-smoothstep(.05,.16,base.r-base.g));
        rgb=mix(rgb, vec3(.068,.29,.323)*(y+.49),wall*.93);
    }
    if(stock==1) rgb+=vec3(.07,.13,.138)*clamp(.59-y,0.,.5);
    if(stock==2) rgb+=vec3(.081,.023,.161)*(.7-y);
    float contour=stock==0?.33:.51;
    return mix(rgb,shadow,edge*contour)-halftone*(stock==0?.034:.063);
}

void main() {
    vec3 base=texture(source,uv).rgb;
    float y=value(base);
    float grain=noise(gl_FragCoord.xy)-.5;
    vec3 result;
    if(stock<=4){
        result=printPhoto(base,y)+grain*.038;
        result*=1.-.54*dot(uv-.5,uv-.5);
    } else if(stock==5) {
        result=base*vec3(1.,.949,.843)-.019+grain*.061;
    } else if(stock==6) {
        float relief=sampleAt(vec2(-.8,-.6))-sampleAt(vec2(.8,.6));
        float ochre=clamp(.59+(y-.642)*2.55+relief*.7+grain*.121,0.,1.);
        result=mix(vec3(.169,.057,.072),vec3(.70,.361,.159),ochre);
    } else if(stock==7) {
        result=vec3(.965,.936,.895)+vec3((y-.62)*.96+grain*.049);
    } else if(stock==8) {
        result=mix(vec3(.098,.045,.074),vec3(.7,.293,.121),clamp(y*2.17-.10,0.,1.))+grain*.055;
    } else {
        result=mix(vec3(.077,.044,.112),vec3(.42,.223,.30),clamp(y,0.,1.))+grain*.039;
    }
    color=vec4(result,1.);
}
