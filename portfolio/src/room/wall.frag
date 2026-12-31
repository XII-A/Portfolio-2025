in vec2 uv;
out vec4 color;
uniform float drift;

// Nine Cycles poses in a 3x3 atlas. Each tile contains the change in
// illumination on the plaster, followed by the narrow strip of moving linen.
vec3 samplePose(float index, float offset) {
    vec2 tile = vec2(mod(index, 3.), floor(index / 3.)) * vec2(368., 672.);
    float x = uv.x * frame.x;
    float y = clamp(uv.y * 672., .5, 671.5);
    if (x < 512.) {
        vec2 p = vec2(clamp(.5 * x, .5, 255.5), y);
        vec3 delta = textureLod(reveal, (tile + p) / vec2(1104., 2016.), 0.).rgb - 128./255.;
        return textureLod(morning, uv, 0.).rgb + delta;
    }
    // Register the bright hem between samples. Its travel increases with
    // distance from the rail, from one to three source pixels per pose.
    x += offset * (.6 + 3.5 * uv.y);
    vec2 p = vec2(clamp(x - 256., 256.5, 367.5), y);
    return textureLod(reveal, (tile + p) / vec2(1104., 2016.), 0.).rgb;
}

void main() {
    // The folds follow the gust a little after the leaves on the left.
    float pose = 4. + mix(breeze, drift, smoothstep(.39, .61, uv.x));
    float lo = floor(pose);
    float f = fract(pose);
    color = vec4(mix(samplePose(lo, f), samplePose(lo + 1., f - 1.), f), 1.);
}
