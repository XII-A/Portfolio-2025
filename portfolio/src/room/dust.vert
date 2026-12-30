uniform float drift;
out float opacity;
out float softness;
float random(float n) { return fract(sin(n*53.918+1.711)*41217.143); }

void main(){
    float n=float(gl_VertexID);
    float z=random(n+5000.);
    float seed=random(n+4000.);
    float age=drift+62.*seed;
    float span=frame.x*(frame.x<frame.y?.94:.72);
    vec3 p=vec3(0.,0.,z*z*lens*.49);
    p.x=mod(random(n)*span-age*(4.+4.*seed),span)-.5*frame.x;
    p.y=mod(random(n+2000.)*frame.y+(time+seed*62.)*(1.+4.*seed),frame.y)-.5*frame.y;
    p.x+=14.*sin(seed*70.+time*(.41+seed*.15))-breeze*(1.+2.*z);
    p.y+=8.*cos(time*.45+seed*40.)+5.*sin(seed*86.+time*.62);
    gl_Position=project(p);
    vec2 screen=(gl_Position.xy/gl_Position.w*vec2(.5,-.5)+.5)*frame;
    // Motes glow briefly as they pass between a sunlit word and the window.
    float shaft=beams(screen).y*(frame.x<frame.y?2.4:1.72);
    float incident=onSurface(screen/frame).r;
    float sunlit=min(1.,max(shaft,incident*2.15));
    vec2 edge=vec2((p.x+.5*frame.x)/span,p.y/frame.y+.5);
    float within=smoothstep(0.,.08,min(min(edge.x,1.-edge.x),min(edge.y,1.-edge.y)));
    opacity=(.042+.49*sunlit)*within*(.67+.33*sin(time*.86+seed*123.));
    softness=smoothstep(.55,1.,z);
    gl_PointSize=max(1.3,pixels*(.95+1.8*random(n+330.)+softness*2.7));
    opacity*=1.-.83*softness;
}
