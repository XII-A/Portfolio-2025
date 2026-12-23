"""Build the office props with Blender 5 (run with --background --factory-startup).

Each prop has its own local pivot for responsive placement. Blender Z is up,
the viewer looks along +Y. Colors are stored per vertex for the ink shader.
"""
import math
import random
from contextlib import contextmanager
from pathlib import Path

import bpy
from mathutils import Euler, Matrix, Vector

ROOT = Path(__file__).resolve().parents[1]
R = random.Random(17)
TAU = math.tau
INK = "100b1c"
BRASS = "b5592b"
GOLD = "fba747"
STEEL = "61537c"
BAKELITE = "32203b"
LACQUER = "343447"
PAPER = "dfaa79"
LIGHT = "fffadc"
bpy.ops.wm.read_factory_settings(use_empty=True)


def color(code):
    return [int(code[i:i + 2], 16) / 255 for i in (0, 2, 4)] + [1]


class Prop:
    def __init__(self):
        self.points, self.faces, self.colors, self.smooth = [], [], [], []
        self.transform = Matrix.Identity(4)

    @contextmanager
    def frame(self, center, angles=(0, 0, 0), axis=None):
        previous = self.transform
        rotation = (Vector((0, 0, 1)).rotation_difference(Vector(axis)) if axis
                    else Euler(tuple(math.radians(n) for n in angles)))
        self.transform = previous @ Matrix.Translation(center) @ rotation.to_matrix().to_4x4()
        yield
        self.transform = previous

    def section(self, vertices, faces, tint, smooth):
        start = len(self.points)
        self.points.extend(self.transform @ Vector(v) for v in vertices)
        self.colors.extend(color(tint) * len(vertices))
        self.faces.extend(tuple(start + i for i in face) for face in faces)
        self.smooth.extend([smooth] * len(faces))

    def loft(self, rings, tint, smooth=True, caps=True):
        sides = len(rings[0])
        last = (len(rings) - 1) * sides
        faces = []
        for row in range(0, last, sides):
            for j in range(sides):
                a = row + j
                b = row + (j + 1) % sides
                faces.append((a, b, b + sides, a + sides))
        self.section([v for ring in rings for v in ring], faces, tint, smooth)
        if caps:
            self.section(list(reversed(rings[0])), [range(sides)], tint, False)
            self.section(rings[-1], [range(sides)], tint, False)

    def turn(self, profile, tint, sides=32, caps=True, smooth=True):
        """Lathe a list of (height, radius) pairs about the local Z axis."""
        ring = [(math.cos(TAU*i/sides), math.sin(TAU*i/sides)) for i in range(sides)]
        self.loft([[(x*r, y*r, h) for x, y in ring] for h, r in profile], tint, smooth, caps)

    def cylinder(self, a, b, r, tint, r2=None, sides=12):
        v = Vector(b) - Vector(a)
        with self.frame(a, axis=v):
            self.turn([(0, r), (v.length, r if r2 is None else r2)], tint, sides)

    def wire(self, path, r, tint, sides=6):
        """A continuous, parallel-transported cable, including tight bends."""
        path = list(map(Vector, path))
        rings = []
        normal = None
        for i, p in enumerate(path):
            tangent = (path[min(i+1, len(path)-1)] - path[max(i-1, 0)]).normalized()
            if normal is None:
                normal = tangent.orthogonal().normalized()
            cross = tangent.cross(normal).normalized()
            normal = cross.cross(tangent)
            rings.append([p + normal * (r*math.cos(TAU*j/sides)) +
                          cross * (r*math.sin(TAU*j/sides)) for j in range(sides)])
        self.loft(rings, tint, True, False)

    def block(self, pos, size, tint, bevel=0):
        x, y, z = (s/2 for s in size)
        with self.frame(pos):
            if bevel == 0:
                self.loft([[(-x,-y,h), (x,-y,h), (x,y,h), (-x,y,h)]
                           for h in (-z, z)], tint, False)
                return
            b = min(bevel, z*0.7, x*0.7, y*0.7)
            rings = []
            for h, inset in [(-z,b*.6),(-z+b,0),(z-b,0),(z,b*.6)]:
                u, v = x-inset, y-inset
                k = b-inset
                rings.append([(-u+k,-v,h), (u-k,-v,h), (u,-v+k,h), (u,v-k,h),
                              (u-k,v,h), (-u+k,v,h), (-u,v-k,h), (-u,-v+k,h)])
            self.loft(rings, tint, False)

    def finish(self, name):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.points, [], self.faces)
        mesh.polygons.foreach_set("use_smooth", self.smooth)
        attr = mesh.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
        attr.data.foreach_set("color", self.colors)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj


def make_lamp():
    p = Prop()
    p.turn([(0,62),(3,71),(9,71),(13,66),(20,51),(24,31),(24,16)], LACQUER, 44)
    p.turn([(8,72),(11,72),(12,69)], BRASS, 44)
    p.turn([(24,20),(27,21),(30,13),(57,13),(59,15)], BRASS)
    p.turn([(32,14),(35,14)], INK)
    with p.frame((37,-24,19)):
        p.turn([(0,8),(5,8),(6,5)], INK, 14)
        p.turn([(6,5),(12,5),(13,4)], "df332d", 14)
    a,b,c = [(0,0,62),(-81,2,204),(21,0,350)]
    for start, end, span in [(a,b,10), (b,c,9)]:
        with p.frame(start,axis=Vector(end)-Vector(start)):
            length = (Vector(end)-Vector(start)).length
            for side in [-span,span]:
                p.block((side,0,length/2),(7,11,length), LACQUER, 1.3)
                p.block((side+3.6,-4,length/2),(1,1,length-18), BRASS)
            p.block((0,0,34),(span*2,5,5), STEEL, 1)
            p.wire([(5*math.cos(i*.93),5*math.sin(i*.93)-1,34+i*.88)
                    for i in range(79)], 1.4, "a77e68", 5)
            p.cylinder((0,0,103),(0,0,length-2),1.8,INK)
    for j,(x,y,z) in enumerate([a,b,c]):
        radius = [19,18,14][j]
        with p.frame((x,y+12,z),(90,0,0)):
            p.turn([(0,radius-2),(2,radius),(22,radius),(25,radius-3)], BAKELITE, 22)
            p.turn([(25,radius-5),(28,radius-5),(30,5)], BRASS, 22)
            p.turn([(30,5),(32,5)], GOLD, 8)
            p.block((0,0,32),(8,1.7,1), INK)
    # Flexible cable and pivot connecting the sprung arms to the flared shade.
    p.wire([(0,10,20),(-21,10,66),(-67,13,106),(-97,11,159),(-102,10,212),
            (-96,10,239),(-53,10,277),(-8,10,339),(29,8,375),(48,5,371),(55,3,355)], 3.2, INK)
    p.cylinder(c,(55,0,345),11,BAKELITE)
    with p.frame((46,0,358),axis=(.61,-.38,-.76)):
        p.turn([(-14,15),(-12,18),(0,19),(4,25),(31,27)], LACQUER)
        for h in (0,6,22,29):
            p.turn([(h,28),(h+2.4,28)], BRASS)
        p.turn([(30,29),(36,35),(44,45),(58,57),(86,71),(102,84),(107,87)], LACQUER, 40, False)
        p.turn([(107,87),(110,86),(110,80),(107,79)], GOLD, 40, False)
        p.turn([(107,80),(92,70),(58,54),(43,39),(35,26)], "ffe79b", 40, False)
        p.turn([(42,15),(58,17),(69,22),(82,29),(95,30),(107,24),(115,12),(117,2)], LIGHT)
        p.turn([(98,82),(100,83)], INK, 40, False)
    p.finish("Lamp")


def make_phone():
    p = Prop()
    p.block((0,0,9),(190,157,18),INK,7)
    p.block((0,0,23),(197,160,28),BAKELITE,11)
    p.block((0,0,35),(181,147,9),"482744",4)
    # Sloping bakelite body, with a brass rotary dial and individual finger holes.
    rings = []
    for z,w,front,back,r in [(23,94,-75,73,14),(37,91,-71,72,12),
                             (98,68,4,62,9),(103,66,8,60,8)]:
        rings.append([(-w+r,front,z),(w-r,front,z),(w,front+r,z),(w,back-r,z),
                      (w-r,back,z),(-w+r,back,z),(-w,back-r,z),(-w,front+r,z)])
    p.loft(rings, BAKELITE, False)
    with p.frame((0,-32,70),(39,0,0)):
        p.turn([(-3,51),(1,53),(6,52),(8,48)], INK, 40)
        p.turn([(8,47),(10,48),(12,45)], BRASS, 40)
        p.turn([(12,27),(13,27),(14,22)], INK)
        p.turn([(14,20),(14.7,20)], PAPER)
        p.block((0,0,15),(26,5,.8),"431f24")
        for i in range(10):
            t = -0.52+i*0.545
            with p.frame((36*math.cos(t),36*math.sin(t),12)):
                p.turn([(0,7.6),(1,7.6)],"e18d49", 14)
                p.turn([(1,6),(1.4,6)],INK,14)
        p.block((41,-22,15),(26,7,7),STEEL,2)
    for side in [-1,1]:
        for y in [14,52]:
            p.block((side*51,y,113),(18,11,31),BAKELITE,4)
        with p.frame((side*93,31,94),(0,-side*16,0)):
            p.turn([(0,27),(3,33),(10,33),(14,31),(34,24),(52,24),(59,20),(61,14)], LACQUER, 26)
            p.turn([(8,34),(11,34)],"784254",26)
            p.turn([(18,31),(20,30)],INK,26)
    handle = []
    for i in range(13):
        x = i/6-1
        w = 12+10*abs(x)**4
        h = 148-10*x**2
        handle.append([(x*87,31+w*math.cos(TAU*k/10),h+.82*w*math.sin(TAU*k/10))
                       for k in range(10)])
    p.loft(handle,LACQUER,True)
    p.wire([(108,29,140),(129,26,150),(143,20,146),(148,10,126),(146,1,106),
            (136,-8,68),(131,-19,30),(130,-26,12)],4,INK)
    p.wire([(130-i*1.1,-26-i*.88+6.5*math.cos(i*.92),10+6.5*math.sin(i*.92))
            for i in range(161)],2.8,BAKELITE)
    p.finish("Phone")


def make_books():
    p = Prop()
    for z,w,h,angle,tint in [(0,258,39,-4,"642036"),(40,237,48,4,"2f4858"),
                             (89,245,27,-9,"693248"),(117,208,40,-2,"79392c")]:
        with p.frame((0,0,z),(0,0,angle)):
            for k in [3,h-3]:
                p.block((0,0,k),(w,158,6),tint,2)
            p.block((0,0,h/2),(w-11,147,h-9),PAPER,2)
            for k in range(9,int(h)-6,4):
                p.block((R.uniform(-20,20),-73.7,k),(w*.65,1,.9),"965e50")
            # Alternate between the page edge and a raised, gilt book spine.
            if z!=89:
                p.block((0,-72,h/2),(w-1,21,h),tint,9)
                for x in [-w/2+17,-w/2+25,w/2-25,w/2-17]:
                    p.block((x,-82,h/2),(4,3,h-7),BRASS,1)
                p.block((0,-83,h/2),(78,2,h*.46),INK)
                for y in [h*.42,h*.58]:
                    p.block((0,-84,y),(56,1.1,2),BRASS)
    p.finish("Books")


def make_mug():
    p = Prop()
    p.turn([(0,33),(3,40),(12,41),(89,44),(93,43),(93,38),(25,36)],"e5a869",40,False)
    p.turn([(89,45),(93,45),(95,43),(95,38),(90,38)],BAKELITE,40,False)
    p.turn([(81,39),(83,39)],"251125",36)
    p.turn([(10,42),(14,42)],"954432")
    p.wire([(39+29*math.cos(k*math.pi/14),0,52+29*math.sin(k*math.pi/14))
            for k in range(-8,9)],7,"d99051",9)
    with p.frame((0,-42,51),(90,0,0)):
        for side in (-1,1):
            p.wire([(side*10,-9,-.3),(side*20,0,-2.5),(side*10,9,-.3)],2.6,BAKELITE)
        p.wire([(-4,-14,1),(4,14,1)],2.5,BAKELITE)
    p.finish("Mug")


def make_files():
    p = Prop()
    for i in range(4):
        with p.frame((R.uniform(-15,15),R.uniform(-12,12),i*7),(0,0,R.uniform(-9,9))):
            p.block((0,0,1),(247,168,2),"994732")
            p.block((1,1,4),(235,160,5),PAPER)
            p.block((0,-3,7),(247,162,2),"cc7849")
            p.block((-63,84,7),(88,20,2),"cc7849")
    with p.frame((0,0,32),(0,0,11)):
        p.block((0,0,0),(180,153,1),PAPER)
        p.block((-54,32,.8),(42,54,.6),INK)
        for j in range(7):
            p.block((24,56-j*8,.8),(R.randint(37,91),2,.6),"684238")
        for j in range(6):
            p.block((-4,-8-j*10,.8),(R.randint(72,150),3,.6),"683b34")
    with p.frame((70,30,42),(0,0,31)):
        p.cylinder((-65,0,0),(65,0,0),5,INK)
        p.cylinder((-72,0,0),(-65,0,0),1.5,GOLD,5)
        p.cylinder((14,0,0),(19,0,0),5.5,BRASS)
        p.block((46,0,5),(40,3,1.5),GOLD)
    p.finish("Files")


def make_picture_light():
    p = Prop()
    for x in [-131,131]:
        p.block((x,7,-5),(18,28,50),BAKELITE,4)
        p.cylinder((x,4,12),(x,-47,20),6,BRASS)
        p.cylinder((x,-47,20),(x,-56,0),6,LACQUER)
    with p.frame((-198,-55,0),(0,90,0)):
        p.turn([(0,7),(2,15),(9,21),(387,21),(394,15),(396,7)],LACQUER)
        for t in [9,17,375,383]:
            p.turn([(t,22),(t+4,22)],BRASS)
    p.block((0,-62,-13),(377,39,14),BRASS,5)
    p.block((0,-68,-17),(361,35,13),LIGHT,5)
    p.block((0,-81,-7),(376,5,16),BAKELITE,2)
    p.finish("PictureLight")


def make_desk():
    p = Prop()
    p.block((0,0,-31),(2000,660,54),"502035",10)
    for i in range(7):
        y = 89*(i-3)
        p.block((0,y,-6),(1998,88,12),R.choice(["662e36","542034","562239"]),2)
        for j in range(20):
            x,dy = R.uniform(-950,950), y+R.uniform(-41,41)
            p.block((x,dy,.12),(R.uniform(28,294),R.uniform(.4,2.4),.2),
                    R.choice(["411932","9f493c","361328"]))
    p.finish("Desk")


def make_bookcase():
    # Pivot sits at the inside edge of the cabinet, level with the desktop.
    p = Prop()
    oak, ledge, gilt = "49253a", "763c3a", "d9985c"
    p.block((-256, 85, 430), (512, 15, 1230), "140d22")
    for x in [-504,-10]:
        p.block((x, 40, 430), (20, 98, 1230), oak)
        p.block((x, -11, 430), (27, 5, 1230), ledge)
        p.block((x+6, -14, 430), (2, 1, 1230), gilt)
        p.block((x-6, -14, 430), (2, 1, 1230), INK)
    levels = [-149, 2, 163, 324, 489, 660, 821, 988]
    for z in levels:
        p.block((-257,34,z),(480,101,17), oak)
        p.block((-257,-14,z+5),(478,10,8), ledge)
        p.block((-257,-19,z+6),(478,1,1.5), gilt)
        p.block((-257,-19,z-4),(478,3,4), INK)
    palette = ["493158","72515c","57283c","264050","984346","4b354d","775153","493a4f","3e5058"]
    for row,z in enumerate(levels[1:-1]):
        x = -28
        # Alternating files and hardcovers, a few horizontal books and boxes.
        if row in (1, 4):
            for j in range(4):
                length = R.uniform(119,154)
                with p.frame((x-91+R.uniform(-9,11),36,z+17+19*j),(0,0,R.uniform(-4,4))):
                    p.block((0,0,0),(length,73,18),R.choice(palette))
                    p.block((0,-37,0),(length-15,1,13),"cb9972")
                    p.block((0,-38,2),(length-18,1,.95),"704e4e")
            x -= 188
        if row == 2:
            for j in range(2):
                with p.frame((x-82,40,z+43+j*68),(0,0,R.uniform(-3,3))):
                    p.block((0,0,0),(151,86,63),"6a4a56")
                    p.block((0,-1,26),(155,90,12),"8f615c")
                    p.block((0,-44,0),(51,4,21),gilt)
                    p.block((0,-47,0),(44,4,16),"281628")
                    p.block((0,-49,0),(32,2,8),"b68c69")
            x -= 180
        group=0
        while x > -460:
            w,h = R.uniform(17,34),R.uniform(96,138)
            if group==0:
                shade = R.choice(palette)
                group=R.randint(1,3)
            group-=1
            with p.frame((x-w*.5,R.uniform(25,38),z+9)):
                p.block((0,0,h/2),(w,63,h),shade)
                p.block((0,-32,h/2),(w-3,3,h-2),shade)
                p.block((0,-34,h*.73),(w-5,1,18),"261528")
                p.block((0,-35,h*.74),(w-10,1,2),gilt)
                p.block((0,-35,h*.70),(w-12,1,1),gilt)
                for band in [8,13,h-9]:
                    p.block((0,-34,band),(w-2,1.5,2.15),gilt)
            x-=w+1.7
    p.finish("Cabinet")


def make_window():
    p=Prop()
    wood, trim, side = "31233e", "704367", "bc4e71"
    for x in (9, 321, 584):
        p.block((x,27,433),(18,52,1220),wood)
        p.block((x-6,-2,433),(3,5,1220),trim)
        p.block((x+6,-1,433),(2,4,1220),side)
    p.block((298,35,146),(576,41,15),wood)
    p.block((298,13,149),(576,5,3),trim)
    p.block((300,15,10),(615,88,22),wood)
    p.block((300,-32,11),(615,9,8),trim)
    # Each louvre has a rolled lip. Narrow gaps let the city shine through.
    for i in range(23):
        height=372+i*27
        with p.frame((294,-12,height),(0,-2.8,0)):
            with p.frame((0,0,0),(-43,0,0)):
                p.block((0,0,0),(555,29,3.2),trim)
                p.block((0,-14,0),(555,3.6,5),wood)
                p.block((0,13.8,0),(555,1.2,4),side)
    with p.frame((294,-19,363),(0,-2.8,0)):
        p.block((0,0,0),(560,23,13),wood)
        p.block((0,-12,2),(560,3,3),side)
    for x in [64,510]:
        p.cylinder((x,-25,343+x*.05),(x,-25,999),1.9,INK, sides=6)
    for x,drop in [(38,228),(46,246)]:
        p.cylinder((x,-32,drop),(x,-32,942),1.25,"b68260",sides=6)
        with p.frame((x,-32,drop)):
            p.turn([(-6,3.9),(-4,5),(6,2)],BRASS,9)
    p.finish("Window")


make_lamp()
make_phone()
make_books()
make_mug()
make_files()
make_picture_light()
make_desk()
make_bookcase()
make_window()
model_path = ROOT / "art-source" / "desk.source.glb"
bpy.ops.export_scene.gltf(filepath=str(model_path), export_format="GLB",
                          export_vertex_color="ACTIVE", export_animations=False,
                          export_texcoords=False, export_materials="NONE",
                          export_cameras=False, export_yup=True)
print("Saved", model_path, "with", sum(len(o.data.polygons) for o in bpy.context.scene.objects), "faces")
