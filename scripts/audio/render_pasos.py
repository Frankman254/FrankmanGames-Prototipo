"""Pasos del personaje sintetizados desde cero (AUD-PUL-01).

Seis superficies, varias variaciones cada una. Cada paso tiene dos fases, talón y planta (la
segunda, 25-45 ms después), y lo que suena encima según la superficie:
- hierba: briznas que crujen (granos finos) sobre un golpe sordo;
- camino: tierra con gravilla, granos más densos y graves;
- arena: hundimiento blando, siseo de granos y casi sin transitorio;
- madera: tablas con modos propios (síntesis modal) y algún crujido;
- piedra: chasquido duro con un poco de arenilla y un tañido corto;
- agua: chapoteo con burbujas y la ola que vuelve.

Determinista (semilla fija). Sin muestras ajenas: solo ruido, senos y filtros.
Salida: src/audio/sfx/pasos/footstep_<superficie>_<n>.wav, PCM 16 bits mono a 44,1 kHz,
con un bloque LIST/INFO (ISFT = este script) para que se sepa de dónde salen.

    work/claude-aud-libre/.venv/bin/python -I scripts/audio/render_pasos.py [--out DIR] [--n 6]
"""
from __future__ import annotations

import argparse
import struct
from pathlib import Path

import numpy as np
from scipy import signal

SR = 44100
ISFT = 'FrankmanGames scripts/audio/render_pasos.py'


# --- utilidades -------------------------------------------------------------------------------

def t_axis(seconds: float) -> np.ndarray:
    return np.arange(int(seconds * SR)) / SR


def env(n: int, attack: float, decay: float, curve: float = 1.0) -> np.ndarray:
    """Envolvente de ataque lineal y caída exponencial (en segundos)."""
    t = np.arange(n) / SR
    a = np.clip(t / max(attack, 1e-4), 0, 1)
    d = np.exp(-np.maximum(t - attack, 0) / max(decay, 1e-4)) ** curve
    return a * d


def bp(x: np.ndarray, lo: float, hi: float, order: int = 2) -> np.ndarray:
    sos = signal.butter(order, [lo, min(hi, SR / 2 - 100)], btype='band', fs=SR, output='sos')
    return signal.sosfilt(sos, x)


def lp(x: np.ndarray, f: float, order: int = 2) -> np.ndarray:
    return signal.sosfilt(signal.butter(order, f, btype='low', fs=SR, output='sos'), x)


def hp(x: np.ndarray, f: float, order: int = 2) -> np.ndarray:
    return signal.sosfilt(signal.butter(order, f, btype='high', fs=SR, output='sos'), x)


def place(buf: np.ndarray, x: np.ndarray, at: float, gain: float = 1.0) -> None:
    i = int(at * SR)
    if i >= len(buf):
        return
    n = min(len(x), len(buf) - i)
    buf[i:i + n] += x[:n] * gain


def thump(rng: np.random.Generator, f0: float, decay: float, gain: float) -> np.ndarray:
    """Golpe sordo del pie: seno grave con caída de tono más un soplo de ruido grave."""
    n = int((decay * 6 + 0.01) * SR)
    t = np.arange(n) / SR
    f = f0 * (1 + 0.6 * np.exp(-t / 0.008))
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, decay)
    air = lp(rng.standard_normal(n), f0 * 3) * env(n, 0.001, decay * 0.6) * 0.5
    return (body + air) * gain


def grains(rng: np.random.Generator, length: float, density: float, lo: float, hi: float,
           grain_ms: tuple[float, float], gain: float, shape: float = 1.0) -> np.ndarray:
    """Nube de granos: clics cortos de ruido filtrado, cada uno con su tono y su caída.

    `shape` > 1 concentra los granos al principio (el peso cae y se asienta)."""
    n = int(length * SR)
    out = np.zeros(n + int(0.03 * SR))
    count = max(1, int(rng.poisson(density * length)))
    for _ in range(count):
        at = (rng.random() ** shape) * length
        g_len = rng.uniform(*grain_ms) / 1000
        m = max(8, int(g_len * SR))
        centre = np.exp(rng.uniform(np.log(lo), np.log(hi)))
        g = bp(rng.standard_normal(m), centre / 1.5, centre * 1.5, 1) * env(m, 0.0003, g_len / 3)
        place(out, g, at, rng.uniform(0.3, 1.0))
    return out * gain


def modal(rng: np.random.Generator, freqs: list[float], decays: list[float], gains: list[float],
          detune: float, length: float) -> np.ndarray:
    """Síntesis modal: suma de senos amortiguados (tablas, losas)."""
    n = int(length * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for f, d, g in zip(freqs, decays, gains):
        f *= 1 + rng.uniform(-detune, detune)
        out += g * np.sin(2 * np.pi * f * t + rng.uniform(0, 2 * np.pi)) * np.exp(-t / d)
    return out * env(n, 0.0008, length)


def fade_tail(x: np.ndarray, ms: float = 12) -> np.ndarray:
    m = int(ms / 1000 * SR)
    x[-m:] *= np.linspace(1, 0, m)
    return x


# --- superficies ------------------------------------------------------------------------------

def grass(rng: np.random.Generator) -> np.ndarray:
    buf = np.zeros(int(0.32 * SR))
    toe = rng.uniform(0.028, 0.045)
    place(buf, thump(rng, rng.uniform(70, 95), 0.018, 0.55), 0.0)
    place(buf, thump(rng, rng.uniform(85, 110), 0.012, 0.3), toe)
    # Briznas: un crujido seco y brillante que se asienta.
    place(buf, grains(rng, 0.11, 900, 2200, 7500, (1.2, 4.0), 0.22, 1.6), 0.002)
    place(buf, grains(rng, 0.08, 700, 1800, 6000, (1.5, 4.5), 0.18, 1.8), toe)
    # Roce de hojas: ruido suave de banda media que se apaga.
    n = int(0.16 * SR)
    place(buf, bp(rng.standard_normal(n), 900, 3500) * env(n, 0.01, 0.05) * 0.08, 0.004)
    return buf


def path(rng: np.random.Generator) -> np.ndarray:
    buf = np.zeros(int(0.30 * SR))
    toe = rng.uniform(0.03, 0.042)
    place(buf, thump(rng, rng.uniform(80, 105), 0.016, 0.75), 0.0)
    place(buf, thump(rng, rng.uniform(95, 125), 0.011, 0.4), toe)
    # Tierra suelta y gravilla: granos más graves y apretados que en la hierba.
    place(buf, grains(rng, 0.07, 1500, 900, 4200, (0.8, 2.6), 0.30, 2.0), 0.001)
    place(buf, grains(rng, 0.06, 1200, 1100, 5000, (0.8, 2.2), 0.26, 2.2), toe)
    # Roce del pie que arrastra un poco.
    n = int(0.09 * SR)
    place(buf, bp(rng.standard_normal(n), 500, 2200) * env(n, 0.006, 0.03) * 0.12, toe + 0.004)
    return buf


def sand(rng: np.random.Generator) -> np.ndarray:
    buf = np.zeros(int(0.34 * SR))
    toe = rng.uniform(0.04, 0.06)
    # Hundimiento: sin chasquido, un empuje grave con ataque lento.
    n = int(0.12 * SR)
    sink = lp(rng.standard_normal(n), 380, 2) * env(n, 0.012, 0.035)
    place(buf, sink, 0.0, 0.9)
    place(buf, thump(rng, rng.uniform(60, 75), 0.02, 0.35), 0.004)
    # Siseo de granos que se apartan.
    n = int(0.15 * SR)
    hiss = bp(rng.standard_normal(n), 1500, 5500) * env(n, 0.018, 0.045)
    place(buf, hiss, 0.006, 0.10)
    place(buf, grains(rng, 0.12, 2600, 2500, 9000, (0.4, 1.2), 0.10, 1.3), 0.008)
    place(buf, lp(rng.standard_normal(n), 300) * env(n, 0.01, 0.03), toe, 0.45)
    place(buf, bp(rng.standard_normal(n), 1800, 6000) * env(n, 0.015, 0.04), toe + 0.004, 0.07)
    return buf


def wood(rng: np.random.Generator) -> np.ndarray:
    buf = np.zeros(int(0.42 * SR))
    toe = rng.uniform(0.035, 0.05)
    base = rng.uniform(0.92, 1.08)
    # Tabla hueca sobre el agua: modos graves y medios con caída distinta.
    freqs = [118 * base, 187 * base, 263 * base, 410 * base, 655 * base, 1040 * base]
    decays = [0.11, 0.08, 0.06, 0.04, 0.025, 0.015]
    gains = [0.55, 0.45, 0.35, 0.22, 0.14, 0.08]
    place(buf, modal(rng, freqs, decays, gains, 0.03, 0.35), 0.0, 0.8)
    place(buf, modal(rng, freqs, [d * 0.7 for d in decays], gains, 0.04, 0.25), toe, 0.45)
    # Clic de la suela contra la madera.
    n = int(0.01 * SR)
    click = hp(rng.standard_normal(n), 2500) * env(n, 0.0002, 0.0018)
    place(buf, click, 0.0, 0.35)
    place(buf, click * 0.7, toe, 0.25)
    place(buf, thump(rng, rng.uniform(70, 85), 0.02, 0.35), 0.0)
    # A veces, una tabla que cruje: barrido de tono con ruido modulado.
    if rng.random() < 0.5:
        n = int(rng.uniform(0.09, 0.16) * SR)
        tt = np.arange(n) / SR
        f = rng.uniform(380, 620) * (1 + 0.25 * np.sin(2 * np.pi * rng.uniform(6, 11) * tt))
        creak = signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) * (0.5 + 0.5 * rng.random(n))
        creak = bp(creak, 500, 2400) * env(n, 0.02, n / SR / 3)
        place(buf, creak, toe + rng.uniform(0.02, 0.05), 0.05)
    return buf


def stone(rng: np.random.Generator) -> np.ndarray:
    buf = np.zeros(int(0.28 * SR))
    toe = rng.uniform(0.028, 0.04)
    # Chasquido duro y corto.
    n = int(0.008 * SR)
    click = hp(rng.standard_normal(n), 3200, 2) * env(n, 0.0001, 0.0012)
    place(buf, click, 0.0, 0.55)
    place(buf, click * rng.uniform(0.6, 0.85), toe, 0.4)
    # Losa: un tañido corto y alto, sin cola larga.
    base = rng.uniform(0.9, 1.1)
    ring = modal(rng, [1350 * base, 2210 * base, 3480 * base], [0.018, 0.012, 0.008], [0.4, 0.3, 0.2], 0.05, 0.08)
    place(buf, ring, 0.0, 0.25)
    place(buf, thump(rng, rng.uniform(95, 120), 0.009, 0.55), 0.0)
    place(buf, thump(rng, rng.uniform(110, 140), 0.007, 0.3), toe)
    # Arenilla bajo la suela.
    place(buf, grains(rng, 0.05, 1100, 3000, 9000, (0.3, 1.0), 0.12, 2.5), toe + 0.002)
    return buf


def water(rng: np.random.Generator) -> np.ndarray:
    buf = np.zeros(int(0.5 * SR))
    toe = rng.uniform(0.05, 0.08)
    # Golpe en el agua: ruido de banda ancha con caída rápida.
    n = int(0.16 * SR)
    slap = bp(rng.standard_normal(n), 300, 4500) * env(n, 0.002, 0.03)
    place(buf, slap, 0.0, 0.45)
    # Burbujas: senos cortos con tono que sube (la cavidad que se cierra).
    for _ in range(int(rng.integers(7, 13))):
        m = int(rng.uniform(0.012, 0.035) * SR)
        tt = np.arange(m) / SR
        f0 = rng.uniform(450, 1500)
        f = f0 * (1 + rng.uniform(0.4, 1.2) * tt / tt[-1])
        bub = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(m, 0.0008, m / SR / 3)
        place(buf, bub, rng.uniform(0.01, 0.22), rng.uniform(0.05, 0.16))
    # La ola que vuelve: siseo grave y lento.
    n = int(0.3 * SR)
    wash = lp(bp(rng.standard_normal(n), 200, 2500), 1800) * env(n, 0.05, 0.08)
    place(buf, wash, toe, 0.22)
    place(buf, thump(rng, rng.uniform(65, 80), 0.025, 0.3), 0.0)
    return buf


SURFACES = {
    'grass': grass,
    'path': path,
    'sand': sand,
    'wood': wood,
    'stone': stone,
    'water': water,
}

# Nivel RMS de destino de cada superficie (dBFS sobre la parte con señal). El volumen final se
# ajusta en data/audio/sfx.json (gain); aquí solo se igualan entre sí y con los efectos.
TARGET_RMS = {'grass': -18, 'path': -16.5, 'sand': -19, 'wood': -16, 'stone': -16.5, 'water': -17}


def finish(x: np.ndarray, surface: str) -> np.ndarray:
    x = hp(x, 45, 2)  # sin DC ni retumbo inaudible
    x = fade_tail(x)
    active = np.abs(x) > np.abs(x).max() * 0.05
    rms = np.sqrt(np.mean(x[active] ** 2)) if active.any() else 1e-9
    x *= 10 ** (TARGET_RMS[surface] / 20) / rms
    peak = np.abs(x).max()
    if peak > 0.7:  # techo de -3 dBFS con saturación suave en vez de recorte
        x = np.tanh(x / peak * 1.2) / np.tanh(1.2) * 0.7
    return x


# --- WAV con LIST/INFO ------------------------------------------------------------------------

def info_chunk(fields: dict[str, str]) -> bytes:
    body = b'INFO'
    for k, v in fields.items():
        raw = v.encode('latin-1') + b'\0'
        if len(raw) % 2:
            raw += b'\0'
        body += k.encode('ascii') + struct.pack('<I', len(raw)) + raw
    return b'LIST' + struct.pack('<I', len(body)) + body


def write_wav(path: Path, x: np.ndarray, name: str) -> None:
    pcm = (np.clip(x, -1, 1) * 32767).round().astype('<i2').tobytes()
    fmt = struct.pack('<HHIIHH', 1, 1, SR, SR * 2, 2, 16)
    chunks = b'fmt ' + struct.pack('<I', len(fmt)) + fmt
    chunks += info_chunk({'INAM': name, 'ISFT': ISFT})
    chunks += b'data' + struct.pack('<I', len(pcm)) + pcm
    path.write_bytes(b'RIFF' + struct.pack('<I', 4 + len(chunks)) + b'WAVE' + chunks)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default='src/audio/sfx/pasos')
    ap.add_argument('--n', type=int, default=6)
    args = ap.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    for si, (surface, fn) in enumerate(SURFACES.items()):
        for i in range(args.n):
            rng = np.random.default_rng(20261203 + si * 100 + i)
            x = finish(fn(rng), surface)
            name = f'footstep_{surface}_{i + 1:02d}'
            write_wav(out / f'{name}.wav', x, name)
        print(surface, args.n)


if __name__ == '__main__':
    main()
