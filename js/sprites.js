'use strict';
/* Пиксельные спрайты и фоны: рисуются попиксельно на canvas (стиль конца 90-х). */

const Sprites = (() => {
  const defs = {
    slime: {
      pal: {k: '#22331d', g: '#6fae4e', G: '#8fd466', w: '#ffffff', d: '#4d7a36'},
      rows: [
        '................',
        '.....kkkkkk.....',
        '....kGGGGGGGk...',
        '...kGGGGGGGGGk..',
        '..kGgGGGGGGGGGk.',
        '..kGGwkGGwkGGGk.',
        '..kGGwkGGwkGGGk.',
        '.kGGGGGGGGGGGGGk',
        '.kGGGGkkkkkGGGGk',
        '.kGGGGGGGGGGGGGk',
        '.kGgGGGGGGGGgGGk',
        '.kGGGGGGGGGGGGGk',
        '..kGGGGGGGGGGGk.',
        '..kkGGGGGGGGGkk.',
        '...kkkkkkkkkkk..',
        '................'
      ]
    },
    wolf: {
      pal: {k: '#1c1c28', G: '#7c7c94', g: '#a8a8c0', w: '#ffffff', r: '#e8543f', t: '#5c5c74'},
      rows: [
        '................',
        '...........kk...',
        '..........kGGk..',
        '..kkkkkkkkGGGkk.',
        '.kGGGGGGGGGGwrkk',
        'kGGGGGGGGGGGGGGk',
        'kGgGGGGGGGGGGGGk',
        'kGGGGGGGGGGGGGk.',
        '.kGGGGGGGGGGGk..',
        '.kkGGGGGGGGGk...',
        '...kGGGGGGGk....',
        '...kGkGGGGk.....',
        '...kGk.kGGk.....',
        '...kGk..kGk.....',
        '...kk....kk.....',
        '................'
      ]
    },
    skeleton: {
      pal: {k: '#241f30', w: '#e8e4d8', g: '#b0aa9c', r: '#ff4444', y: '#c8b878'},
      rows: [
        '................',
        '.....kkkkkk.....',
        '....kwwwwwwk....',
        '...kwwwwwwwwk...',
        '...kwkrwwkrwk...',
        '...kwwwwwwwwk...',
        '....kwwwwwwk....',
        '.....kwkkwk.....',
        '...kkwwwwwwkk...',
        '..kwwkywwkywwk..',
        '..kwwwwwwwwwwk..',
        '..kwkwwwwwwkwk..',
        '...kkwwwwwwkk...',
        '.....kwwwwk.....',
        '....kgk..kgk....',
        '....kk....kk....'
      ]
    },
    shadow: {
      pal: {k: '#0d0818', p: '#3b2456', P: '#5b3a86', y: '#ffe14d', w: '#b08ce0'},
      rows: [
        '......kkkk......',
        '....kkPPPPkk....',
        '...kPPPPPPPPk...',
        '..kPPkkkkkkPPk..',
        '..kPkwwwwwwkPk..',
        '..kPkywwwwykPk..',
        '..kPPwwkkwwPPk..',
        '..kPPwwwwwwPPk..',
        '.kPPkkwwwwkkPPk.',
        '.kPkwwkkkkwwPk..',
        '.kPkwwwwwwwwPk..',
        'kPPkwwwwwwwwkPPk',
        'kPPPPkwwwwkPPPPk',
        'kPPPPPkkkkPPPPPk',
        '.kkPPPPPPPPPPkk.',
        '...kkkkkkkkkk...'
      ]
    }
  };

  function drawRows(ctx, rows, pal, x, y, scale) {
    for (let ry = 0; ry < rows.length; ry++) {
      const row = rows[ry];
      for (let rx = 0; rx < row.length; rx++) {
        const col = pal[row[rx]];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x + rx * scale, y + ry * scale, scale, scale);
      }
    }
  }

  /* Человечки-генераторы: голова, волосы, глаза, плащ/броня, руки, ноги. */
  function human(ctx, x, y, scale, c) {
    const px = (dx, dy, w, h, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(x + dx * scale, y + dy * scale, w * scale, h * scale);
    };
    // тень под ногами
    px(3, 15, 10, 1, '#00000055');
    // волосы / капюшон
    px(4, 0, 8, 2, c.hair);
    px(3, 2, 10, 2, c.hair);
    // лицо
    px(4, 3, 8, 5, c.skin);
    px(5, 5, 2, 1, '#20202c');  // глаза
    px(9, 5, 2, 1, '#20202c');
    // капюшон сверху
    if (c.hood) { px(3, 1, 10, 3, c.hair); px(4, 4, 8, 1, '#00000066'); }
    // тело / плащ
    px(3, 8, 10, 6, c.cloth);
    px(2, 9, 1, 5, c.cloth2);   // левая рука
    px(13, 9, 1, 5, c.cloth2);  // правая рука
    px(5, 8, 6, 2, c.trim);     // пояс/символ
    // ноги
    px(5, 14, 2, 2, c.legs);
    px(9, 14, 2, 2, c.legs);
  }

  const humans = {
    hero:     {skin: '#f0c8a0', hair: '#5a3b22', cloth: '#3a5aa8', cloth2: '#2c4480', trim: '#d8d8e8', legs: '#2c2c40'},
    liara:    {skin: '#f4d4b8', hair: '#e8c860', cloth: '#7a3aaa', cloth2: '#5c2c84', trim: '#e8d870', legs: '#40245c'},
    king:     {skin: '#e8b890', hair: '#c8c8c8', cloth: '#a82828', cloth2: '#801c1c', trim: '#e8c840', legs: '#5c1818'},
    merchant: {skin: '#e0b088', hair: '#6c4420', cloth: '#8c6238', cloth2: '#6c4a28', trim: '#c8a040', legs: '#4c3418'},
    cultist:  {skin: '#40304c', hair: '#241634', cloth: '#2c1c44', cloth2: '#241634', trim: '#883848', legs: '#1c1028', hood: true}
  };

  function draw(ctx, name, x, y, scale = 3) {
    if (defs[name]) return drawRows(ctx, defs[name].rows, defs[name].pal, x, y, scale);
    if (humans[name]) return human(ctx, x, y, scale, humans[name]);
    if (name === 'heart') {
      const rows = [
        '................',
        '...oo......oo...',
        '..oYYo....oYYo..',
        '.oYYYYo..oYYYYo.',
        '.oYYYYYYYYYYYYo.',
        '.oYYwYYYYYYYYYo.',
        '.oYwYYYYYYYYYYo.',
        '.oYYYYYYYYYYYYo.',
        '..oYYYYYYYYYYo..',
        '...oYYYYYYYYo...',
        '....oYYYYYYo....',
        '.....oYYYYo.....',
        '......oYYo......',
        '.......oo.......',
        '................',
        '................'
      ];
      drawRows(ctx, rows, {o: '#c88428', Y: '#ffd44d', w: '#fff2b0'}, x, y, scale);
    }
  }

  function portrait(ctx, name, size) {
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#1a1430';
    ctx.fillRect(0, 0, size, size);
    draw(ctx, name, 0, 0, size / 16);
  }

  return {draw, portrait, human};
})();

const Bg = (() => {
  function grad(ctx, w, h, top, bottom) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }

  function trees(ctx, w, h, color, count, seed) {
    ctx.fillStyle = color;
    let s = seed;
    const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < count; i++) {
      const x = rnd() * w, base = h * (0.55 + rnd() * 0.3), th = 20 + rnd() * 30;
      ctx.fillRect(x - 2, base - th * 0.25, 4, th * 0.25);
      for (let t = 0; t < 3; t++) {
        const tw = th * (0.85 - t * 0.22);
        ctx.fillRect(x - tw / 2, base - th + t * th * 0.22, tw, th * 0.3);
      }
    }
  }

  function draw(ctx, type, w, h, t = 0) {
    switch (type) {
      case 'castle': {
        grad(ctx, w, h, '#2c2450', '#4c3a6c');
        // окно с рассветом (в левом верхнем углу — не мешает заголовку)
        ctx.fillStyle = '#f4c46c';
        ctx.fillRect(w * 0.05, h * 0.08, w * 0.13, h * 0.24);
        ctx.fillStyle = '#2c2450';
        ctx.fillRect(w * 0.105, h * 0.08, w * 0.012, h * 0.24);
        ctx.fillRect(w * 0.05, h * 0.185, w * 0.13, h * 0.015);
        // стены
        ctx.fillStyle = '#3c3258';
        for (let y = h * 0.52; y < h; y += 12) {
          for (let x = 0; x < w; x += 24) {
            ctx.fillRect(x + ((y / 12) % 2 ? 12 : 0), y, 22, 10);
          }
        }
        // ковёр с золотой каймой
        ctx.fillStyle = '#c8a040';
        ctx.fillRect(w * 0.33, h * 0.74, w * 0.34, h * 0.26);
        ctx.fillStyle = '#8c2838';
        ctx.fillRect(w * 0.35, h * 0.76, w * 0.30, h * 0.24);
        // факелы
        for (const fx of [w * 0.3, w * 0.7]) {
          ctx.fillStyle = '#6c5438';
          ctx.fillRect(fx, h * 0.42, 4, 18);
          ctx.fillStyle = t % 2 ? '#ffb838' : '#ff8828';
          ctx.fillRect(fx - 3, h * 0.35, 10, 13);
        }
        break;
      }
      case 'forest': {
        grad(ctx, w, h, '#1c3428', '#3c6440');
        ctx.fillStyle = '#e8e8c0';
        ctx.beginPath(); ctx.arc(w * 0.82, h * 0.16, 16, 0, Math.PI * 2); ctx.fill();
        trees(ctx, w, h, '#2c4c34', 14, 7);
        trees(ctx, w, h, '#1c3424', 10, 21);
        ctx.fillStyle = '#4c7448';
        ctx.fillRect(0, h * 0.86, w, h * 0.14);
        break;
      }
      case 'cave': {
        grad(ctx, w, h, '#181028', '#2c1c44');
        // сталактиты
        ctx.fillStyle = '#241638';
        for (let x = 0; x < w; x += 26) {
          const len = 22 + ((x * 7) % 28);
          ctx.beginPath();
          ctx.moveTo(x, 0); ctx.lineTo(x + 14, 0); ctx.lineTo(x + 7, len);
          ctx.closePath(); ctx.fill();
        }
        // кристаллы
        for (let i = 0; i < 5; i++) {
          const cx = (i * 137) % w, cy = h * 0.62 + ((i * 53) % (h * 0.25));
          ctx.fillStyle = i % 2 ? '#6ce0e8' : '#b06ce8';
          ctx.beginPath();
          ctx.moveTo(cx, cy - 26); ctx.lineTo(cx + 8, cy); ctx.lineTo(cx - 8, cy);
          ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = '#241638';
        ctx.fillRect(0, h * 0.88, w, h * 0.12);
        break;
      }
      case 'town': {
        grad(ctx, w, h, '#78b4e0', '#c8d8a0');
        ctx.fillStyle = '#6c9c50';
        ctx.fillRect(0, h * 0.62, w, h * 0.38);
        // дома
        for (let i = 0; i < 4; i++) {
          const x = 18 + i * (w / 4.2), y = h * 0.42 + (i % 2) * 16;
          ctx.fillStyle = '#c8a878'; ctx.fillRect(x, y, 52, 40);
          ctx.fillStyle = '#8c3c2c';
          ctx.beginPath();
          ctx.moveTo(x - 6, y); ctx.lineTo(x + 58, y); ctx.lineTo(x + 26, y - 22);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#5c3418'; ctx.fillRect(x + 20, y + 18, 12, 22);
        }
        // дорога
        ctx.fillStyle = '#b89c68';
        ctx.beginPath();
        ctx.moveTo(w * 0.36, h); ctx.lineTo(w * 0.64, h);
        ctx.lineTo(w * 0.54, h * 0.62); ctx.lineTo(w * 0.46, h * 0.62);
        ctx.closePath(); ctx.fill();
        break;
      }
      case 'sanctum': {
        grad(ctx, w, h, '#0c0818', '#241030');
        // портал
        for (let r = 54; r > 8; r -= 8) {
          ctx.fillStyle = r % 16 ? '#3c2458' : '#5b3a86';
          ctx.beginPath(); ctx.arc(w / 2, h * 0.46, r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = t % 2 ? '#ffe14d' : '#ffd44d';
        ctx.beginPath(); ctx.arc(w / 2, h * 0.46, 12, 0, Math.PI * 2); ctx.fill();
        // колонны
        ctx.fillStyle = '#2c1c44';
        ctx.fillRect(w * 0.08, h * 0.2, 22, h * 0.8);
        ctx.fillRect(w * 0.86, h * 0.2, 22, h * 0.8);
        ctx.fillStyle = '#3c2458';
        ctx.fillRect(0, h * 0.9, w, h * 0.1);
        break;
      }
      case 'map':
      default: {
        drawMap(ctx, null, null, t);
      }
    }
  }

  function drawMap(ctx, locations, activeId, t = 0) {
    const w = ctx.canvas.width, h = ctx.canvas.height;
    grad(ctx, w, h, '#2c5c8c', '#3c74a4');
    // континент
    ctx.fillStyle = '#7ca85c';
    ctx.beginPath();
    ctx.moveTo(w * 0.06, h * 0.28);
    ctx.quadraticCurveTo(w * 0.3, h * 0.06, w * 0.55, h * 0.16);
    ctx.quadraticCurveTo(w * 0.92, h * 0.24, w * 0.88, h * 0.62);
    ctx.quadraticCurveTo(w * 0.8, h * 0.94, w * 0.42, h * 0.9);
    ctx.quadraticCurveTo(w * 0.08, h * 0.82, w * 0.06, h * 0.28);
    ctx.closePath(); ctx.fill();
    // лес
    ctx.fillStyle = '#4c8440';
    for (let i = 0; i < 22; i++) {
      const x = 110 + ((i * 61) % 130), y = 55 + ((i * 37) % 85);
      ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
    }
    // горы
    ctx.fillStyle = '#8c8478';
    for (let i = 0; i < 6; i++) {
      const x = 172 + i * 21, y = 84 + (i % 2) * 12;
      ctx.beginPath();
      ctx.moveTo(x, y - 22); ctx.lineTo(x + 12, y + 8); ctx.lineTo(x - 12, y + 8);
      ctx.closePath(); ctx.fill();
    }
    // дороги
    ctx.strokeStyle = '#c8b478'; ctx.lineWidth = 3; ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(72, 46); ctx.lineTo(62, 122);
    ctx.moveTo(72, 46); ctx.lineTo(150, 78); ctx.lineTo(216, 128);
    ctx.moveTo(216, 128); ctx.lineTo(252, 52);
    ctx.stroke(); ctx.setLineDash([]);
    // локации
    if (locations) {
      for (const loc of locations) {
        const active = loc.id === activeId;
        ctx.fillStyle = active ? '#ffe14d' : '#e8e8e8';
        ctx.fillRect(loc.x - 5, loc.y - 5, 10, 10);
        ctx.fillStyle = active ? '#c8a028' : '#8c8c9c';
        ctx.fillRect(loc.x - 3, loc.y - 3, 6, 6);
        if (active) {
          ctx.strokeStyle = '#ffe14d';
          ctx.strokeRect(loc.x - 9 - (t % 2), loc.y - 9 - (t % 2), 18 + (t % 2) * 2, 18 + (t % 2) * 2);
        }
      }
    }
  }

  return {draw, drawMap};
})();
