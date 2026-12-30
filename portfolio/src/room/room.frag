in vec2 uv;
out vec4 color;
void main(){
    vec2 p=uv*frame;
    vec3 base=texture(morning,uv).rgb;
    vec4 layer=layerAt(uv);
    base=behind(layer,base);
    // The shaded strip between the curtains holds the differences between
    // four actual shadow renders. The room texture and the grain never slide.
    vec4 sill=frame.x<frame.y ? vec4(316.,335.,540.,410.) : vec4(958.,634.,1240.,751.);
    if(all(greaterThan(p,sill.xy)) && all(lessThan(p,sill.zw))){
        float pose=smoothstep(0.,.84,time)*clamp(.13+.79*breeze+.075*sin(time*2.7+2.8),0.,1.);
        vec3 weights=clamp(3.*pose-vec3(0.,1.,2.),0.,1.);
        float delta=dot(weights,layer.rgb-128./255.);
        base+=vec3(.75,.69,.58)*delta;
    }
    // The lower fold also catches part of the sun on the portrait floor.
    // One sample to the right and two to the left, 15 mm (4.5 px) apart.
    if(frame.x<frame.y && p.x<224. && p.y>692. && p.y<936.){
        vec2 local=clamp(p-vec2(0.,692.),vec2(.5),vec2(223.5,243.5));
        vec2 tile=(vec2(320.,48.)+local)/vec2(765.,1080.);
        vec3 changes=textureLod(reveal,tile,0.).rgb-128./255.;
        float pose=clamp(-apertures[2].x/4.5,-1.,2.);
        vec3 weights=max(1.-abs(pose-vec3(-1.,1.,2.)),0.);
        base+=vec3(.85,.74,.58)*dot(weights,changes);
    }
    color=vec4(daylight(p,base,1.),1.);
}
