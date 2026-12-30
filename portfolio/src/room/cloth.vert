layout(location=0) in vec3 position;
layout(location=1) in vec3 rest;
layout(location=2) in float lightChange;
out vec3 photo;
out float shade;
void main(){
    gl_Position=project(position);
    photo=reference(rest);
    shade=lightChange;
}
