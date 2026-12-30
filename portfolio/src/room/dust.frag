in float opacity;
in float softness;
out vec4 color;
void main(){
    float r=length(gl_PointCoord-.5);
    float alpha=(1.-smoothstep((1.-softness)*.13,.5,r))*opacity;
    color=vec4(vec3(1.,.845,.61)*alpha,alpha);
}
