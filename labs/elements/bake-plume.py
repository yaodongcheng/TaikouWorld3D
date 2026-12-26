"""Offline 3D buoyant plume study. Writes straight-alpha sRGB frame sequences."""
from pathlib import Path
import argparse
import math
import torch as t
import torch.nn.functional as F
from PIL import Image


@t.no_grad()
def bake(root, device, angles):
    # Domain order is depth, height, width. Velocities are in voxels per step.
    n = 144
    t.manual_seed(1117)
    t.set_default_device(device)
    a = t.linspace(-1, 1, n)
    z, y, x = t.meshgrid(a, a, a, indexing='ij')
    grid = t.stack([x, y, z], -1)
    h = y + .37
    radius = (h.square()+x.square()+z.square()).sqrt()
    v = t.zeros(3, n, n, n)
    fuel = t.zeros_like(x)
    # Vary the directions, ignition energy and length of the jets.
    rng = t.Generator(device='cpu').manual_seed(113)
    for i in range(21):
        direction = t.randn(3, generator=rng, device='cpu')
        direction[1] = direction[1].abs()*.96+.13
        direction = (direction/direction.norm()).to(device)
        along = direction[0]*x+direction[1]*h+direction[2]*z
        d2 = (radius.square()-along.square()).clamp_min(0)
        width = .044+.015*(i % 4)
        mask = (-d2/width**2-((along-.15)/(.08+.015*(i % 5))).square()).exp()
        fuel += mask
        v += direction[:,None,None,None]*mask*(1.7+.42*(i % 5))
    fuel = (fuel+2.6*(-radius.square()/.017).exp()).clamp(0, 1.3)
    v = v.clamp(-5, 5)
    v[1] += fuel*1.5
    for k, scale in [(8,.84), (19,.56), (40,.39), (80,.2)]:
        v += scale*F.interpolate(t.randn(1,3,k,k,k), (n,n,n), mode='trilinear')[0]
    # Periodic spectral projection removes the divergent part of velocity.
    freq = t.fft.fftfreq(n)
    kz,ky,kx = t.meshgrid(freq, freq, t.fft.rfftfreq(n), indexing='ij')
    wave = t.stack((kx,ky,kz))
    inv = wave.square().sum(0).clamp_min(1e-8).reciprocal()
    swirl = F.interpolate(t.randn(1,3,13,13,13),(n,n,n),mode='trilinear')[0]
    state = t.cat([v, fuel[None], fuel[None]*.74])
    vignette = ((1-grid.abs().amax(-1))/.14).clamp(0,1)
    core = t.stack([x,h,z])/(radius+.02)
    expansion = (-((radius-.18)/.23).square()).exp()
    # Tilt the view down through the volume.
    cameras = {'': t.stack([x,.87*y+.493*z,.87*z-.493*y], -1)}
    if angles:
        for suffix, degrees in [('_low', 12), ('_high', 48)]:
            c, s = math.cos(math.radians(degrees)), math.sin(math.radians(degrees))
            cameras[suffix] = t.stack([x, c*y+s*z, c*z-s*y], -1)

    def sample(data, coords):
        return F.grid_sample(data[None], coords[None], align_corners=True)[0]

    def save(folder, frame, rgb, opacity):
        srgb = t.where(rgb<.0031308, rgb*12.92, 1.055*rgb.clamp_min(0)**(1/2.4)-.055)
        rgba = t.cat((srgb, opacity[None])).permute(1,2,0).flip(0)
        pixels = (rgba.clamp(0,1)*255+.5).byte().cpu().numpy()
        Image.fromarray(pixels).save(root/folder/f'{frame:04d}.png')

    def render(folder, frame, suffix, camera):
        heat, smoke = state[3:]*vignette
        smoke = (smoke-.051).clamp_min(0)*1.28
        light = (-.113*smoke.flip(1).cumsum(1).flip(1)-.036*smoke.cumsum(2)).exp()
        heat, smoke, light = sample(t.stack([heat,smoke,light]),camera*(.82 if folder == 'flare' else 1))
        if folder == 'flare':
            density = (heat-.22).clamp_min(0)*.27
            temp = ((heat-.22)*1.1).clamp(0,1)
            rgb = t.stack([.78+.22*temp,.009+.78*temp**2,.001+.47*temp**5])
        else:
            density = smoke*.077
            lum = .011+.36*light**2.1
            rgb = t.stack([lum*.84, lum*.93, lum*1.08])
        trans = (-density.flip(0).cumsum(0).flip(0)+density).exp()
        weight = trans*(1-(-density).exp())
        alpha = weight.sum(0)
        color = (weight*rgb).sum(1)/alpha.clamp_min(1e-6)
        edge = ((1-t.maximum(x[0].abs(), y[0].abs()))/.2).clamp(0,1)
        save(folder+suffix,frame,color,alpha*edge.square())

    for folder in ['flare','smoke']:
        for suffix in cameras:
            (root/(folder+suffix)).mkdir(parents=True)
    for step in range(108):
        velocity = state[:3]
        velocity += swirl*(.068 if step < 33 else .027)
        velocity[1] += .054*state[3]+.013*state[4]
        spectrum = t.fft.rfftn(velocity, dim=(-3,-2,-1))
        spectrum -= wave*((wave*spectrum).sum(0)*inv)
        velocity.copy_(t.fft.irfftn(spectrum,dim=(-3,-2,-1)))
        if step < 12:
            velocity += core*expansion*(.24*(1-step/12))
        shift = velocity.permute(1,2,3,0)*(2/(n-1))
        # Correct advection error with a reverse trace before resampling.
        adv = sample(state,grid-shift)
        corrected = state+.47*(state-sample(adv,grid+shift))
        state = sample(corrected,grid-shift)
        state[:3].clamp_(-6,6)
        state[:3] *= .968
        state[3] = (state[3]*.963-.0048).clamp(0,1.3)
        state[4] = (state[4]*.981+.009*state[3]).clamp(0,1.25)
        for suffix, camera in cameras.items():
            if step < 36:
                render('flare',step,suffix,camera)
            if step % 3 == 2:
                render('smoke',step//3,suffix,camera)
    print(root,flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('out', type=Path)
    parser.add_argument('--device', default='cuda')
    parser.add_argument('--angles', action='store_true')
    args = parser.parse_args()
    bake(args.out,args.device,args.angles)
