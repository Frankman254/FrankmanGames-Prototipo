"""Atlas PBR original de ladrillo erosionado y concreto para la Piedra de viaje."""

import struct
import zlib

import bpy
import numpy as np

SIZE = 1024
INSET = .006


def noise(x, y, frequency, seed):
    """Interpola una retícula periódica para evitar costuras en el concreto."""
    grid = np.random.default_rng(seed).random((frequency, frequency), dtype=np.float32)
    x, y = x * frequency, y * frequency
    ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
    dx, dy = x - ix, y - iy
    dx, dy = dx * dx * (3 - 2 * dx), dy * dy * (3 - 2 * dy)
    lo = grid[iy % frequency, ix % frequency] * (1 - dx) + grid[iy % frequency, (ix + 1) % frequency] * dx
    hi = grid[(iy + 1) % frequency, ix % frequency] * (1 - dx) + grid[(iy + 1) % frequency, (ix + 1) % frequency] * dx
    return lo * (1 - dy) + hi * dy


def brick(x, y):
    rows, columns = 24, 14
    rng = np.random.default_rng(26)
    row = np.floor(y * rows).astype(int)
    staggered = x * columns + (row % 2) * .5
    column = np.floor(staggered).astype(int)
    u, v = staggered % 1, y * rows % 1
    per_brick = rng.random((rows, columns, 6))[row % rows, column % columns]
    weather = noise(x, y, 26, 16)
    coarse = noise(x, y, 118, 4)
    grain = noise(x, y, 359, 93)
    chips = np.maximum(0, coarse - .47) ** 2 * .30 + (weather - .5) * .022
    edge = np.minimum(np.minimum(u, 1 - u) * 1.65, np.minimum(v, 1 - v))
    body = np.clip((edge - .019 - chips) / .054, 0, 1)
    body = body * body * (3 - 2 * body)
    slope = (per_brick[:, :, 1] - .5) * 1.40
    fracture = v - (.19 + per_brick[:, :, 2] * .55 + slope * (u - .5))
    fracture += .018 * np.sin(u * 43) + .075 * (coarse - .5)
    cracks = np.clip(1 - np.abs(fracture) / .023, 0, 1)
    cracks *= (per_brick[:, :, 3] > .62) * (u > .09) * (u < .93)
    branch = np.clip(1 - np.abs(fracture + (u - .51) * .55) / .017, 0, 1)
    cracks = np.maximum(cracks, branch * (per_brick[:, :, 3] > .86) * (u > .51) * (u < .83))
    pits = np.maximum(0, .23 - grain) * 2.6
    worn = body * (1 - .28 * cracks - .34 * pits)
    tone = .49 + (per_brick[:, :, 0] - .5) * .20 + (weather - .5) * .18
    tone += (grain - .5) * .068 - pits * .11 - cracks * .17
    value = .211 + (coarse - .5) * .060 + body * (tone - .211)
    shift = per_brick[:, :, 4] - .5
    color = np.stack((value + .010 + .036 * shift, value + .008, value + .025 - .027 * shift), axis=2)
    height = worn * .72 + coarse * .064 + grain * .032
    roughness = .96 - body * (.10 + coarse * .11)
    return color, height, roughness


def concrete(x, y):
    broad = noise(x, y, 7, 45)
    mottling = noise(x, y, 27, 35)
    runoff = noise(x, y * .27, 62, 65)
    aggregate = noise(x, y, 232, 10)
    grain = noise(x, y, 557, 74)
    pits = np.maximum(0, .30 - aggregate) ** 1.25
    value = .51 + (broad - .5) * .12 + (mottling - .5) * .10 + (runoff - .5) * .045
    value += (aggregate - .5) * .14 + (grain - .5) * .056 - pits * .40
    color = np.stack((value + .025, value + .016, value - .004), axis=2)
    height = broad * .10 + mottling * .11 + aggregate * .18 + grain * .048 - pits * .64
    roughness = .83 + (mottling - .5) * .18 + pits * .20
    return color, height, roughness


def write_png(path, pixels):
    pixels = np.uint8(np.clip(pixels, 0, 1) * 255 + .5)

    def chunk(kind, data):
        return struct.pack('!I', len(data)) + kind + data + struct.pack('!I', zlib.crc32(kind + data))

    raw = b''.join(b'\0' + row.tobytes() for row in reversed(pixels))
    header = struct.pack('!IIBBBBB', pixels.shape[1], pixels.shape[0], 8, 2, 0, 0, 0)
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) +
                     chunk(b'IDAT', zlib.compress(raw, 6)) + chunk(b'IEND', b''))


def make_atlases(destination):
    axis = np.clip((np.arange(SIZE, dtype=np.float32) / SIZE - INSET) / (1 - 2 * INSET), 0, 1)
    x, y = np.meshgrid(axis, axis)
    albedos, normals, surfaces = [], [], []
    for pattern, scale in ((brick, 2.1), (concrete, 2.9)):
        color, height, roughness = pattern(x, y)
        dy, dx = np.gradient(height)
        vector = np.stack((-dx * scale, -dy * scale, np.ones_like(height)), axis=2)
        vector /= np.linalg.norm(vector, axis=2, keepdims=True)
        albedos.append(color)
        normals.append(vector * .5 + .5)
        surfaces.append(np.stack((np.ones_like(height), roughness, np.zeros_like(height)), axis=2))

    names = ('piedra_albedo', 'piedra_normal', 'piedra_orm')
    images = []
    for name, tiles, colorspace in zip(names, (albedos, normals, surfaces), ('sRGB', 'Non-Color', 'Non-Color')):
        path = destination / f'{name}.png'
        write_png(path, np.concatenate(tiles, axis=1))
        image = bpy.data.images.load(str(path))
        image.colorspace_settings.name = colorspace
        image.pack()
        images.append(image)
    return images


def stone_material(destination):
    material = bpy.data.materials.new('Ladrillo gris erosionado y concreto macizo')
    material.use_nodes = True
    material.use_backface_culling = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader = nodes.get('Principled BSDF')
    shader.inputs['Specular IOR Level'].default_value = .32

    albedo, normal, surface = (nodes.new('ShaderNodeTexImage') for _ in range(3))
    for index, (node, image) in enumerate(zip((albedo, normal, surface), make_atlases(destination))):
        node.image = image
        node.extension = 'EXTEND'
        node.location = (-660, 300 - index * 290)
    normal_map = nodes.new('ShaderNodeNormalMap')
    normal_map.location = (-320, 10)
    channels = nodes.new('ShaderNodeSeparateColor')
    channels.location = (-320, -280)
    links.new(albedo.outputs['Color'], shader.inputs['Base Color'])
    links.new(normal.outputs['Color'], normal_map.inputs['Color'])
    links.new(normal_map.outputs['Normal'], shader.inputs['Normal'])
    links.new(surface.outputs['Color'], channels.inputs['Color'])
    links.new(channels.outputs['Green'], shader.inputs['Roughness'])
    links.new(channels.outputs['Blue'], shader.inputs['Metallic'])
    return material
