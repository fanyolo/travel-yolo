"""Bake a looping three-dimensional cloud field with directional sunlight.
Run once when retuning the density model. The application needs only the
resulting RG8 volume, with no Python dependencies at runtime.
"""
from pathlib import Path
import gzip
import numpy as np
from scipy.ndimage import zoom, gaussian_filter

N, H = 256, 48
rng = np.random.default_rng(53140)

def noise(n):
    m = max(2, round(n*H/N))
    a = rng.random((m,n,n),dtype=np.float32)-.5
    return zoom(a, (H/m,N/n,N/n), order=3, grid_mode=True, mode="grid-wrap")

def field():
    z = np.arange(H,dtype=np.float32)[:,None,None]/H
    # Correlated scales form the main banks and finer upper billows.
    shape = 1.05*noise(5) + .59*noise(11) + .34*noise(20)
    for n,k in [(36,.23),(70,.13),(135,.075)]:
        shape += k*(.32 - np.abs(noise(n))*1.65)
    shape += .06*noise(181)
    density = np.clip((shape + .46 - (z-.28)**2*2.8 - z*.19)*4.,0,1)
    density *= np.clip(z*16,0,1)*np.clip((.975-z)*20,0,1)
    # Trace a low sun toward the far side of the volume, with a soft penumbra.
    occlusion = np.zeros_like(density)
    for i in range(H-2,-1,-1):
        above = occlusion[i+1] + density[i+1]*.82
        occlusion[i] = gaussian_filter(np.roll(above, -6, axis=0), 1.1, mode="wrap")
    sun = np.exp(-occlusion*.38)
    light = .62*sun + .38*np.exp(-gaussian_filter(occlusion, (1.,3.,3.), mode="wrap")*.14)
    return (np.stack((density,light),axis=-1)*255).astype(np.uint8)

output = Path(__file__).resolve().parents[1]/'web'/'assets'/'sky.vol'
output.write_bytes(gzip.compress(field().tobytes(),compresslevel=7,mtime=0))
print(output, output.stat().st_size)
