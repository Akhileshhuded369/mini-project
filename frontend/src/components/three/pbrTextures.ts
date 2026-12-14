import * as THREE from 'three';

function createNoiseCanvas(
  size: number,
  baseHex: string,
  accentHex: string,
  streakMode: 'grain' | 'strata' | 'fracture' | 'fields' = 'grain'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  if (streakMode === 'fields') {
    const plotColors = ['#244B35', '#2E5B3E', '#366846', '#4A6E40', '#6E5A3D'];
    const grid = 8;
    const cell = size / grid;
    for (let y = 0; y < grid; y++) {
      for (let x = 0; x < grid; x++) {
        ctx.fillStyle = plotColors[(x * 3 + y * 5) % plotColors.length];
        ctx.globalAlpha = 0.55;
        ctx.fillRect(x * cell + 2, y * cell + 2, cell - 4, cell - 4);
      }
    }
    ctx.globalAlpha = 0.25;
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = i % 2 === 0 ? accentHex : '#1b3a29';
      ctx.fillRect(Math.random() * size, Math.random() * size, 3, 2);
    }
  } else if (streakMode === 'strata') {
    for (let y = 0; y < size; y += 4) {
      ctx.fillStyle = y % 12 === 0 ? accentHex : baseHex;
      ctx.globalAlpha = 0.22 + Math.random() * 0.2;
      ctx.fillRect(0, y, size, 2 + Math.random() * 3);
    }
  } else if (streakMode === 'fracture') {
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 45; i++) {
      ctx.globalAlpha = 0.25 + Math.random() * 0.35;
      ctx.beginPath();
      let x = Math.random() * size;
      let y = Math.random() * size;
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (Math.random() - 0.5) * 48;
        y += (Math.random() - 0.3) * 36;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < 3500; i++) {
      ctx.fillStyle = i % 2 === 0 ? accentHex : '#1f1710';
      ctx.globalAlpha = 0.14;
      ctx.fillRect(Math.random() * size, Math.random() * size, 2 + Math.random() * 3, 2 + Math.random() * 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPBRTextureSet() {
  const terrainTex = createNoiseCanvas(512, '#244B35', '#806044', 'fields');
  terrainTex.repeat.set(4, 4);

  const topsoilTex = createNoiseCanvas(256, '#5A402C', '#806044', 'grain');
  topsoilTex.repeat.set(3, 2);

  const clayTex = createNoiseCanvas(256, '#806044', '#A47E58', 'strata');
  clayTex.repeat.set(2, 2);

  const weatheredTex = createNoiseCanvas(256, '#6B6257', '#8F8476', 'strata');
  weatheredTex.repeat.set(2, 2);

  const bedrockTex = createNoiseCanvas(256, '#2D3748', '#64748B', 'fracture');
  bedrockTex.repeat.set(2, 2);

  return { terrainTex, topsoilTex, clayTex, weatheredTex, bedrockTex };
}

