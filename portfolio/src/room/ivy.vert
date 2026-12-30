layout(location=0) in vec4 rest;
layout(location=1) in vec4 stem;
layout(location=2) in vec4 blade;
out vec3 photo;
out float shade;

vec3 turn(vec3 v,vec3 axis,float angle){
    float c=cos(angle);
    return c*v+sin(angle)*cross(axis,v)+(1.-c)*dot(axis,v)*axis;
}

void main(){
    float seed=blade.x;
    float wind=(.22+.78*breeze);
    float flutter=sin(time*(2.42+.2*seed)+seed)+.44*sin(time*5.1-seed);
    float response=blade.y*rest.w*smoothstep(0.,.84,time);
    float swing=response*(.113*breeze+.045*wind*flutter)*sign(stem.w);
    float twist=response*(.21*breeze+.17*wind*sin(time*2.7+seed))*sign(blade.z);
    vec3 pivot=vec3(stem.xy,0.);
    vec3 axis=vec3(stem.zw,0.);
    vec3 side=vec3(-axis.y,axis.x,0.);
    vec3 v=rest.xyz-pivot;
    float tip=clamp(dot(v,axis)/blade.w,0.,1.);
    float nod=response*(.095*breeze+.082*wind*sin(time*3.6+seed-tip*.91));
    v=turn(v,axis,twist);
    v=turn(v,side,nod);
    gl_Position=project(pivot+turn(v,vec3(0.,0.,1.),swing));
    photo=reference(rest.xyz);
    shade=1.+(.12*twist+.28*nod)*(.6+.4*tip);
}
