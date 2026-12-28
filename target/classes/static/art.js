function art(type, p) {
  const R = (x,y,w,h,f,r=0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`;
  const P = (d,f,s='none',w=0) => `<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
  const C = (x,y,r,f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
  const G = (id,a,b) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const tree = (x,y) => R(x-3,y-22,6,22,'#6b4423') + C(x,y-32,15,'#2f7d3a') + C(x-9,y-24,10,'#3c9447') + C(x+9,y-25,11,'#266b30');
  const wheel = x => C(x,150,23,'#171a20') + C(x,150,13,'url(#metal)') + P(`M${x-12} 150h24M${x} 138v24`,'none','#555d68',2) + C(x,150,4,'#2b2f36');
  const win = (x,y) => R(x,y,34,28,'#fff') + R(x+3,y+3,28,22,'url(#glass)') + P(`M${x+17} ${y+3}v22M${x+3} ${y+14}h28`,'none','#fff',2);
  const brick = () => { let s = R(68,90,164,72,'#b5563b'); for (let y=99;y<162;y+=9) s += P(`M68 ${y}h164`,'none','#e3b8a5',1); return s; };

  const stages = {
    House: [
      R(56,160,188,14,'#8b8f96',2) + P('M56 167h188M90 160v14M130 160v14M170 160v14M210 160v14','none','#6d7178',1),
      brick() + R(68,88,164,5,'#7a7f87'),
      P('M50 93L150 32L250 93Z','url(#roof)','#5c1f17',2) + P('M75 84h150M95 72h110M115 60h70M133 49h34','none','#5c1f17',1) + R(196,42,16,34,'#8d4632'),
      R(68,90,164,70,'#f1dfc0') + win(84,104) + win(182,104) + R(135,110,30,50,'#6b3f22',2) + C(159,136,2,'#e8c15a') + R(128,160,44,6,'#a8adb4')
    ],
    Land: [
      P('M30 168L85 95H230L278 168Z','url(#soil)'),
      P('M55 152h204M70 135h178M80 120h152M90 107h136','none','#6e4a26',2),
      [30,60,92,124,156,188,220,250,276].map(x => R(x,148,5,24,'#8a5a2b',1)).join('') + P('M30 154h250M30 164h250','none','#a9743c',3),
      tree(92,122) + tree(225,118) + R(155,100,4,42,'#5b6068') + R(130,86,54,24,'#fff',3) + `<text x="157" y="102" font-size="10" text-anchor="middle" fill="#101D35">MY LAND</text>`
    ],
    Vehicle: [
      wheel(88) + wheel(220),
      R(55,142,200,10,'#3a3f47',4) + R(116,136,70,8,'#555c66'),
      P('M32 150V124Q34 112 58 108L96 103L122 76Q128 70 140 70H190Q202 70 210 80L232 104L268 112Q280 116 280 130V150H247A27 27 0 0 0 193 150H115A27 27 0 0 0 61 150Z','url(#paint)','#5d0f14',1.5),
      P('M106 103L128 80Q132 76 140 76H158V103ZM165 76H189Q197 76 203 83L221 103H165Z','url(#glass)','#20252d',2) + P('M162 103v42','none','#7d1a20',1.5) + R(142,112,14,3,'#ddd',1) + R(174,112,14,3,'#ddd',1) + R(268,117,11,8,'#ffe58a',3) + R(33,118,8,10,'#ff6b5e',2)
    ],
    Education: [
      R(50,158,200,12,'#8a5a2b',2) + R(70,142,90,16,'#2e5aac',2) + R(76,128,82,14,'#b23a48',2) + R(68,114,88,14,'#2f7d5b',2) + P('M80 120h60M86 135h52M80 150h64','none','#f3e6c4',2),
      P('M168 158V124q22-10 44 0q22-10 44 0v34q-22-10-44 0q-22-10-44 0Z','#fdf8ec','#2e5aac',2) + P('M212 124v34M176 132h28M176 140h28M220 132h28M220 140h28','none','#8a93a6',1.5),
      P('M78 66L140 42L202 66L140 90Z','url(#cap)') + P('M110 80v22q30 16 60 0V80l-30 12Z','#1c2740') + P('M202 66v34','none','#C9A44C',3) + C(202,103,6,'#C9A44C'),
      R(188,36,86,62,'#fdf6e3',3) + P('M200 50h62M200 61h62M200 72h40','none','#8a7a55',2) + C(255,85,9,'#C9A44C') + P('M251 92l-4 16 8-6 8 6-4-16','#b23a48') + P('M45 40l5 12 13 1-10 8 4 13-12-7-12 7 4-13-10-8 13-1Z','#f2c94c')
    ],
    Other: [0,1,2,3].map(i => R(60+i*50,135-i*30,36,35+i*30,'url(#cap)',3))
  };
  const level = p >= 100 ? 'Completed' : 'Level ' + (1 + Math.floor(p/25)) + ' of 4';
  const body = stages[type].map((s,i) => `<g opacity="${Math.max(.08, Math.min(1, (p - i*25) / 25))}">${s}</g>`).join('');
  return `<svg viewBox="0 0 300 195" role="img" aria-label="${type}: ${level}"><defs>${
    G('sky','#8ec9f0','#e8f5fd') + G('grass','#7cbf5a','#4d8f38') + G('soil','#c79a63','#94673a') + G('roof','#c4503a','#862c20') +
    G('glass','#bfe6ff','#4f86b8') + G('paint','#ef4b50','#9c141c') + G('metal','#f4f6f8','#8d96a3') + G('cap','#35496f','#101D35')
  }</defs>${R(0,0,300,195,'url(#sky)',10)}${C(268,24,13,'#ffd75e')}${R(0,168,300,27,'url(#grass)')}${body}${
    R(8,176,84,15,'#101D35',7)}<text x="50" y="187" font-size="10" text-anchor="middle" fill="#fff">${level}</text></svg>`;
}
