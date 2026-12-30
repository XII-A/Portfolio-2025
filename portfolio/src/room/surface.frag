in vec3 photo;
in float shade;
out vec4 color;
void main(){
    vec2 uv=photo.xy/photo.z;
    vec3 still=texture(morning,uv).rgb;
    vec4 layer=layerAt(uv);
    vec3 base=behind(layer,still);
    // Subtract the light behind this point at rest. Premultiplied blending
    // restores the light coming through the linen at its new position.
    float density=clamp((layer.a*255.-32.)/210.,0.,1.);
    vec3 ratio=(still+.004)/(base+.004);
    float transmission=min(1.-density,min(ratio.r,min(ratio.g,ratio.b)));
    vec3 pigment=still-transmission*base;
    vec2 p=vec2(gl_FragCoord.x/pixels,frame.y-gl_FragCoord.y/pixels);
    color=vec4(daylight(p,pigment*shade,1.-transmission),1.-transmission);
}
